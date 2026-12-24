import type {
  BiasDirection,
  EngineOutput,
  EngineResult,
  LevelZone,
  SupportResistanceEngineData,
  SupplyDemandZoneSummary,
} from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

function toZone(zone: { kind: 'support' | 'resistance'; price: number; top: number; bottom: number; touches: number; strength: number; lastTouchIndex: number; detail: string }, lastClose: number, atr: number): LevelZone {
  const distance = Math.abs(lastClose - zone.price)
  return {
    kind: zone.kind,
    price: round(zone.price, 8),
    top: round(zone.top, 8),
    bottom: round(zone.bottom, 8),
    touches: zone.touches,
    strength: round(zone.strength, 2),
    lastTouchIndex: zone.lastTouchIndex,
    distance: round(distance, 8),
    distanceInAtr: atr > 0 ? round(distance / atr, 2) : null,
    detail: zone.detail,
  }
}

export function analyzeSupportResistanceEngine(ctx: SharedContext): EngineResult<SupportResistanceEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const last = ctx.lastClosed
  const limitations = [
    'Zonas de suporte/resistência derivadas de swings e toques nos candles extraídos (escala de pixel normalizada).',
    'Força da zona e risco de rompimento são heurísticos internos; não há probabilidade calibrada.',
    'Sem OCR de eixo: níveis são relativos à escala extraída, não preços absolutos da corretora.',
  ]
  const usedData = ['candles fechados', 'swings e zonas avançadas', 'estrutura legada (S/R)', 'ATRproxy (range médio)']

  if (candles.length < CONFIG.minCandlesForAnalysis || !ctx.advanced || !last) {
    const data: SupportResistanceEngineData = {
      supportZones: [],
      resistanceZones: [],
      nearestSupport: null,
      nearestResistance: null,
      supplyZones: [],
      demandZones: [],
      trendlines: [],
      channels: [],
      fibonacci: null,
      measuredMove: null,
      breakoutRisk: 'alto',
      notes: ['Candles fechados insuficientes para mapear suporte/resistência.'],
    }
    const output: EngineOutput<SupportResistanceEngineData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados: nenhum nível é estimado.'],
      warnings: ['Série fechada insuficiente para suporte/resistência.'],
      evidence: [],
    }
    return engineResult('supportResistance', startedAt, output)
  }

  const adv = ctx.advanced!
  const lastClose = last.close
  const atr = Math.max(ctx.averageRange, 0.0001)
  const structure = ctx.structure

  const supportZones: LevelZone[] = []
  const resistanceZones: LevelZone[] = []
  const seen = new Set<string>()
  for (const z of adv.zones || []) {
    const key = `${z.kind}:${round(z.price, 5)}`
    if (seen.has(key)) continue
    seen.add(key)
    const mapped = toZone(z, lastClose, atr)
    if (z.kind === 'support') supportZones.push(mapped)
    else resistanceZones.push(mapped)
  }
  // Fallback explícito: níveis legados da estrutura quando o módulo avançado não achou clusters.
  const addLegacy = (kind: 'support' | 'resistance', price: number | null, label: string) => {
    if (price === null || !Number.isFinite(price)) return
    const already = kind === 'support' ? supportZones : resistanceZones
    if (already.some((z) => Math.abs(z.price - price) <= atr * 0.25)) return
    const mapped: LevelZone = {
      kind,
      price: round(price, 8),
      top: round(price + atr * 0.15, 8),
      bottom: round(price - atr * 0.15, 8),
      touches: 1,
      strength: 0.35,
      lastTouchIndex: last.index,
      distance: round(Math.abs(lastClose - price), 8),
      distanceInAtr: round(Math.abs(lastClose - price) / atr, 2),
      detail: `${label} (nível legado da estrutura; sem cluster de toques no módulo avançado).`,
    }
    already.push(mapped)
  }
  if (structure) {
    addLegacy('support', structure.support, 'Suporte legado')
    addLegacy('resistance', structure.resistance, 'Resistência legada')
  }

  const sortByDistance = (a: LevelZone, b: LevelZone) => a.distance - b.distance
  supportZones.sort(sortByDistance)
  resistanceZones.sort(sortByDistance)

  const nearestSupport = supportZones.find((z) => z.price <= lastClose + atr * 0.1) ?? supportZones[0] ?? null
  const nearestResistance = resistanceZones.find((z) => z.price >= lastClose - atr * 0.1) ?? resistanceZones[0] ?? null

  const supplyZones: SupplyDemandZoneSummary[] = (adv.supplyDemand || [])
    .filter((z) => z.kind === 'supply')
    .map((z) => ({ kind: z.kind, top: round(z.top, 8), bottom: round(z.bottom, 8), index: z.index, strength: round(z.strength, 2), detail: z.detail }))
  const demandZones: SupplyDemandZoneSummary[] = (adv.supplyDemand || [])
    .filter((z) => z.kind === 'demand')
    .map((z) => ({ kind: z.kind, top: round(z.top, 8), bottom: round(z.bottom, 8), index: z.index, strength: round(z.strength, 2), detail: z.detail }))

  const trendlines = (adv.trendlines || []).map((t) => ({
    kind: t.kind,
    direction: t.direction,
    touches: t.touches,
    slope: round(t.slope, 8),
    valueAtLast: round(t.valueAtLast, 8),
    broken: t.broken,
    detail: t.detail,
  }))
  const channels = trendlines.filter((t) => t.kind.includes('channel')).map((t) => ({ kind: t.kind, direction: t.direction, detail: t.detail }))

  const fib = adv.fibonacci
    ? {
        swingHigh: round(adv.fibonacci.swingHigh, 8),
        swingLow: round(adv.fibonacci.swingLow, 8),
        retracement: round(adv.fibonacci.retracement, 2),
        zone: adv.fibonacci.zone,
        levels: Object.fromEntries(Object.entries(adv.fibonacci.levels || {}).map(([k, v]) => [k, round(Number(v), 8)])),
      }
    : null
  const measuredMove = adv.measuredMove
    ? { direction: adv.measuredMove.direction, target: round(adv.measuredMove.target, 8), detail: adv.measuredMove.detail }
    : null

  const distToSupport = nearestSupport?.distanceInAtr ?? null
  const distToResistance = nearestResistance?.distanceInAtr ?? null
  const minDist = Math.min(distToSupport ?? 99, distToResistance ?? 99)
  const nearZoneTouches = Math.max(
    nearestSupport && distToSupport !== null && distToSupport <= 0.6 ? nearestSupport.touches : 0,
    nearestResistance && distToResistance !== null && distToResistance <= 0.6 ? nearestResistance.touches : 0,
  )
  let breakoutRisk: SupportResistanceEngineData['breakoutRisk'] = 'baixo'
  if ((minDist <= 0.35 && nearZoneTouches >= 2) || minDist <= 0.15) breakoutRisk = 'alto'
  else if (minDist <= 0.85) breakoutRisk = 'moderado'

  const range = Math.max(last.range, 0.0001)
  const lowerWickPct = last.lowerWick / range
  const upperWickPct = last.upperWick / range
  let score = clamp((adv.score / 2.5) * 60, -60, 60)
  if (nearestSupport && distToSupport !== null && distToSupport <= 0.6) {
    score += lowerWickPct >= 0.3 ? 16 : 5
  }
  if (nearestResistance && distToResistance !== null && distToResistance <= 0.6) {
    score -= upperWickPct >= 0.3 ? 16 : 5
  }
  if (structure?.zoneSignal) score += (structure.zoneSignal.direction === 'CALL' ? 1 : -1) * 8
  score = Math.round(clamp(score, -100, 100))
  const bias: BiasDirection = score >= 12 ? 'bullish' : score <= -12 ? 'bearish' : 'neutral'

  const notes = uniqStrings([
    ...adv.reasons.slice(0, 4),
    ...(breakoutRisk === 'alto' ? ['Preço próximo de zona relevante: risco de rompimento/rejeição elevado; aguardar confirmação.'] : []),
    ...(supportZones.length === 0 ? ['Nenhum cluster de suporte com toques suficientes; nível legado de estrutura usado como referência.'] : []),
    ...(resistanceZones.length === 0 ? ['Nenhum cluster de resistência com toques suficientes; nível legado de estrutura usado como referência.'] : []),
    'Níveis em escala visual normalizada (sem calibração de eixo por OCR).',
  ], 10)

  const data: SupportResistanceEngineData = {
    supportZones: supportZones.slice(0, 6),
    resistanceZones: resistanceZones.slice(0, 6),
    nearestSupport,
    nearestResistance,
    supplyZones: supplyZones.slice(0, 5),
    demandZones: demandZones.slice(0, 5),
    trendlines: trendlines.slice(0, 8),
    channels,
    fibonacci: fib,
    measuredMove,
    breakoutRisk,
    notes,
  }

  const evidence: EngineOutput<SupportResistanceEngineData>['evidence'] = [
    { label: 'Zonas mapeadas', value: `${supportZones.length} suporte(s) · ${resistanceZones.length} resistência(s)` },
    ...(nearestSupport ? [{ label: 'Suporte mais próximo', value: `${round(nearestSupport.price, 5)} (${nearestSupport.distanceInAtr ?? 'N/D'} ATR)` }] : []),
    ...(nearestResistance ? [{ label: 'Resistência mais próxima', value: `${round(nearestResistance.price, 5)} (${nearestResistance.distanceInAtr ?? 'N/D'} ATR)` }] : []),
    { label: 'Risco de rompimento', value: breakoutRisk },
    ...(trendlines.length > 0 ? [{ label: 'Trendlines', value: trendlines.map((t) => `${t.kind}${t.broken ? ' (rompida)' : ''}`).join(', ') }] : []),
    ...(fib ? [{ label: 'Fibonacci', value: `${fib.zone} (${fib.retracement}%)` }] : []),
  ]

  const confidence = clamp(Math.round(35 + Math.min(30, (supportZones.length + resistanceZones.length) * 6) + (adv.zones.length > 0 ? 15 : 0) - (breakoutRisk === 'alto' ? 10 : 0)), 0, 85)
  const output: EngineOutput<SupportResistanceEngineData> = {
    status: breakoutRisk === 'alto' || candles.length < 20 ? 'partial' : 'success',
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings: uniqStrings([
      ...(breakoutRisk === 'alto' ? ['Preço colado em zona relevante: risco de rompimento alto.'] : []),
      ...(adv.zones.length === 0 ? ['Sem clusters de toques; níveis legados usados com força reduzida.'] : []),
    ], 5),
    evidence,
  }
  return engineResult('supportResistance', startedAt, output)
}
