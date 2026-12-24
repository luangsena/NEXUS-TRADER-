import { analyzePriceAction } from '../engine/priceAction'
import type { BiasDirection, EngineOutput, EngineResult, PriceActionEngineData, PriceActionEvent } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, signedFromDirection, uniqStrings } from './utils'

function eventTypeWeight(type: PriceActionEvent['type']): number {
  switch (type) {
    case 'rompimento_alta':
    case 'rompimento_baixa':
      return 1.15
    case 'varredura_liquidez':
      return 1.0
    case 'rejeicao_suporte':
    case 'rejeicao_resistencia':
      return 0.95
    case 'impulso_comprador':
    case 'impulso_vendedor':
      return 0.9
    case 'falso_rompimento':
      return 0.85
    case 'falha_continuidade':
      return 0.8
    default:
      return 0.55
  }
}

export function analyzePriceActionEngine(ctx: SharedContext): EngineResult<PriceActionEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const last = ctx.lastClosed
  const limitations = [
    'Eventos de price action derivados de geometria dos candles fechados (corpo, pavios, rompimentos e sweeps).',
    'Rótulos como impulso/pullback são heurísticos e não garantem continuação.',
    'Candle em formação é excluído da decisão.',
  ]
  const usedData = ['candles fechados', 'price action legado', 'estrutura avançada (BOS/CHoCH/sweeps)', 'ATRproxy (range médio)']

  if (candles.length < CONFIG.minCandlesForAnalysis || !last) {
    const data: PriceActionEngineData = {
      events: [],
      impulses: [],
      sweeps: [],
      breaks: [],
      rejection: { side: null, detail: 'Dados insuficientes.' },
      compression: false,
      expansion: false,
      legacyDirection: 'WAIT',
      legacyConfidence: 0,
      legacySummary: 'Candles fechados insuficientes para price action.',
      scoreNet: 0,
    }
    const output: EngineOutput<PriceActionEngineData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados.'],
      warnings: ['Série fechada insuficiente para price action.'],
      evidence: [],
    }
    return engineResult('priceAction', startedAt, output)
  }

  const numeric = candles.slice(0, -1)
  const avgRange = Math.max(numeric.slice(-14).reduce((a, c) => a + c.range, 0) / Math.max(1, Math.min(14, numeric.length)), 0.0001)
  const avgBody = Math.max(numeric.slice(-14).reduce((a, c) => a + c.body, 0) / Math.max(1, Math.min(14, numeric.length)), 0.0001)
  const atr = Math.max(ctx.averageRange, avgRange, 0.0001)
  const events: PriceActionEvent[] = []
  const addEvent = (type: PriceActionEvent['type'], direction: BiasDirection, strength: number, detail: string, index = last.index) => {
    events.push({ type, index, direction, strength: round(clamp(strength, 0, 1), 2), detail })
  }

  const lastRange = Math.max(last.range, 0.0001)
  const bodyPct = last.body / lastRange
  const lowerWickPct = last.lowerWick / lastRange
  const upperWickPct = last.upperWick / lastRange
  const bull = last.close > last.open
  const bear = last.close < last.open

  if (last.body >= avgBody * 1.5 && bodyPct >= 0.5) {
    addEvent(
      bull ? 'impulso_comprador' : bear ? 'impulso_vendedor' : 'compressao',
      bull ? 'bullish' : bear ? 'bearish' : 'neutral',
      clamp(last.body / (avgBody * 2.5), 0.35, 1),
      `Corpo ${(last.body / avgBody).toFixed(1)}x a média recente e ${(bodyPct * 100).toFixed(0)}% do range.`,
    )
  }
  const recent5 = candles.slice(-5)
  const recent5AvgRange = recent5.reduce((a, c) => a + c.range, 0) / Math.max(1, recent5.length)
  const prevRangeWindow = candles.slice(-20, -5)
  const prevAvgRange = prevRangeWindow.length > 0 ? prevRangeWindow.reduce((a, c) => a + c.range, 0) / prevRangeWindow.length : avgRange
  const compression = recent5.length >= 5 && recent5AvgRange < prevAvgRange * 0.72
  const expansion = last.range > avgRange * 1.45
  if (compression) addEvent('compressao', 'neutral', 0.4, `Ranges dos últimos 5 candles ${(recent5AvgRange / Math.max(prevAvgRange, 0.0001)).toFixed(2)}x a média anterior (compressão).`)
  if (expansion) addEvent('expansao', bull ? 'bullish' : bear ? 'bearish' : 'neutral', 0.6, `Range atual ${(last.range / avgRange).toFixed(2)}x o range médio recente (expansão).`)

  const lookback = candles.slice(-12, -1)
  if (lookback.length >= 5) {
    const priorHigh = Math.max(...lookback.map((c) => c.high))
    const priorLow = Math.min(...lookback.map((c) => c.low))
    const tol = atr * 0.15
    if (last.close > priorHigh + tol && bull) {
      addEvent('rompimento_alta', 'bullish', clamp((last.close - priorHigh) / atr, 0.45, 1), `Fechamento acima da máxima dos ${lookback.length} candles anteriores (${round(priorHigh, 5)}).`)
    } else if (last.close < priorLow - tol && bear) {
      addEvent('rompimento_baixa', 'bearish', clamp((priorLow - last.close) / atr, 0.45, 1), `Fechamento abaixo da mínima dos ${lookback.length} candles anteriores (${round(priorLow, 5)}).`)
    } else if (last.high > priorHigh && last.close < priorHigh) {
      addEvent('falso_rompimento', 'bearish', 0.55, `Pavio superior rompeu ${round(priorHigh, 5)} mas o fechamento voltou para dentro do range (falso rompimento de alta).`)
    } else if (last.low < priorLow && last.close > priorLow) {
      addEvent('falso_rompimento', 'bullish', 0.55, `Pavio inferior rompeu ${round(priorLow, 5)} mas o fechamento voltou para dentro do range (falso rompimento de baixa).`)
    }
  }

  const adv = ctx.advanced
  const sweeps = (adv?.sweeps || []).slice(-5).map((s) => ({ index: s.index, side: s.side, reclaim: s.reclaim, direction: s.direction, detail: s.detail }))
  for (const s of sweeps.slice(-3)) {
    addEvent('varredura_liquidez', s.direction === 'CALL' ? 'bullish' : 'bearish', s.reclaim ? 0.7 : 0.45, `${s.side === 'high' ? 'Varredura de máxima' : 'Varredura de mínima'} ${s.reclaim ? 'com recuperação' : 'sem recuperação'} — ${s.detail}`, s.index)
  }
  const breaks = (adv?.bos || []).slice(-4).map((b) => ({ index: b.index, kind: b.kind as string, direction: b.direction, price: round(b.price, 8), detail: b.detail }))

  // Rejeições em zonas próximas (suporte/resistência).
  let rejection: PriceActionEngineData['rejection'] = { side: null, detail: 'Sem rejeição relevante em suporte/resistência próxima.' }
  if (adv?.nearestSupport && Math.abs(last.low - adv.nearestSupport.price) <= atr * 0.7 && lowerWickPct >= 0.3) {
    rejection = { side: 'support', detail: `Pavio inferior ${(lowerWickPct * 100).toFixed(0)}% do range testou suporte em ${round(adv.nearestSupport.price, 5)}.` }
    addEvent('rejeicao_suporte', 'bullish', clamp(lowerWickPct * 1.4, 0.35, 1), rejection.detail)
  } else if (adv?.nearestResistance && Math.abs(last.high - adv.nearestResistance.price) <= atr * 0.7 && upperWickPct >= 0.3) {
    rejection = { side: 'resistance', detail: `Pavio superior ${(upperWickPct * 100).toFixed(0)}% do range testou resistência em ${round(adv.nearestResistance.price, 5)}.` }
    addEvent('rejeicao_resistencia', 'bearish', clamp(upperWickPct * 1.4, 0.35, 1), rejection.detail)
  }

  // Pullback dentro de tendência estrutural (sem confirmar reversão).
  if (adv && adv.trend === 'ALTA' && bear) {
    const lo10 = Math.min(...candles.slice(-10).map((c) => c.low))
    const hi10 = Math.max(...candles.slice(-10).map((c) => c.high))
    const mid = (lo10 + hi10) / 2
    if (last.close > mid) addEvent('pullback', 'bullish', 0.4, 'Candle de correção dentro de estrutura de alta, mantendo fechamento acima do meio do range recente (pullback, não reversão confirmada).')
  } else if (adv && adv.trend === 'BAIXA' && bull) {
    const lo10 = Math.min(...candles.slice(-10).map((c) => c.low))
    const hi10 = Math.max(...candles.slice(-10).map((c) => c.high))
    const mid = (lo10 + hi10) / 2
    if (last.close < mid) addEvent('pullback', 'bearish', 0.4, 'Candle de correção dentro de estrutura de baixa, mantendo fechamento abaixo do meio do range recente (pullback, não reversão confirmada).')
  }

  let legacy: any
  try {
    legacy = analyzePriceAction(candles, ctx.visualRecognition)
  } catch (err) {
    legacy = {
      status: 'error',
      direction: 'WAIT',
      technicalConfidence: 0,
      justification: `Price action legado indisponível: ${err instanceof Error ? err.message : String(err)}`,
      name: 'Price action legado indisponível',
    }
  }
  const legacyDirection = legacy.direction
  const legacyConfidence = legacy.technicalConfidence
  const legacySummary = legacy.justification || legacy.name

  const impulses = events.filter((e) => e.type === 'impulso_comprador' || e.type === 'impulso_vendedor')
  const eventSigned = events.reduce((acc, e) => {
    const sign = e.direction === 'bullish' ? 1 : e.direction === 'bearish' ? -1 : 0
    return acc + sign * e.strength * eventTypeWeight(e.type)
  }, 0)
  const eventNorm = clamp(eventSigned / 2.2, -1, 1)
  const legacySigned = signedFromDirection(legacyDirection, clamp(legacyConfidence / 100, 0, 1))
  const advSigned = adv ? clamp(adv.score / 2.5, -1, 1) : 0
  const combined = clamp(legacySigned * 0.35 + advSigned * 0.35 + eventNorm * 0.3, -1, 1)
  const scoreNet = Math.round(combined * 100)
  const bias: BiasDirection = scoreNet >= 12 ? 'bullish' : scoreNet <= -12 ? 'bearish' : 'neutral'

  const data: PriceActionEngineData = {
    events: events.slice(0, CONFIG.maxFindings),
    impulses: impulses.slice(0, 6),
    sweeps,
    breaks,
    rejection,
    compression,
    expansion,
    legacyDirection,
    legacyConfidence: round(legacyConfidence, 0),
    legacySummary,
    scoreNet,
  }

  const directionalCount = events.filter((e) => e.direction !== 'neutral').length
  const confidence = clamp(
    Math.round(
      (legacy.status === 'ok' ? legacyConfidence * 0.45 : 15) +
      Math.min(24, directionalCount * 6) +
      (adv ? Math.min(18, Math.abs(adv.score) * 8) : 0) +
      (compression ? -6 : 0),
    ),
    0,
    88,
  )

  const evidence: EngineOutput<PriceActionEngineData>['evidence'] = [
    { label: 'Eventos de price action', value: `${events.length} (${directionalCount} direcionais)` },
    { label: 'Price action legado', value: `${legacyDirection} · confiança interna ${legacyConfidence}` },
    ...(adv ? [{ label: 'Estrutura avançada', value: `${adv.trend} · score ${round(adv.score, 2)}` }] : []),
    ...events.slice(0, 4).map((e) => ({ label: e.type, value: `${e.direction} · força ${e.strength}` })),
  ]

  const output: EngineOutput<PriceActionEngineData> = {
    status: directionalCount === 0 || compression ? 'partial' : 'success',
    data,
    bias,
    biasScore: scoreNet,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings: uniqStrings([
      ...(compression ? ['Compressão de range: rompimentos podem falhar sem expansão de volatilidade.'] : []),
      ...(legacy.status !== 'ok' ? [`Price action legado: ${legacy.justification}`] : []),
    ], 5),
    evidence,
  }
  return engineResult('priceAction', startedAt, output)
}
