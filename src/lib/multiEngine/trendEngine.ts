import type { BiasDirection, DominantTrend, EngineOutput, EngineResult, TrendEngineData, SwingSummary } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, signedFromDirection, uniqStrings } from './utils'

function shortTermTrend(ctx: SharedContext): DominantTrend {
  const closes = ctx.derived.closes
  const n = closes.length
  if (n < 5) return 'INDEFINIDA'
  const look = Math.min(10, n - 1)
  const change = closes[n - 1] - closes[n - 1 - look]
  const moveR = ctx.averageRange > 0 ? change / ctx.averageRange : 0
  if (moveR > 0.8) return 'ALTA'
  if (moveR < -0.8) return 'BAIXA'
  return 'LATERAL'
}

function combineTrend(structure: 'ALTA' | 'BAIXA' | 'LATERAL', legacyDir: string, legacyLabel: string): DominantTrend {
  if (structure === 'ALTA' || structure === 'BAIXA') return structure
  const label = legacyLabel.toLowerCase()
  const saysUp = /alta/.test(label) && !/lateral/.test(label)
  const saysDown = /baixa/.test(label) && !/lateral/.test(label)
  if (legacyDir === 'CALL' && saysUp) return 'ALTA'
  if (legacyDir === 'PUT' && saysDown) return 'BAIXA'
  return 'LATERAL'
}

export function analyzeTrendEngine(ctx: SharedContext): EngineResult<TrendEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const limitations = [
    'Tendência/regime calculados sobre candles fechados em escala de pixel normalizada; sem eixo de preço calibrado por OCR.',
    'Força e score são heurísticos internos, não probabilidades.',
    'Regime lateral/chop reduz a confiança direcional por desenho.',
  ]
  const usedData = ['candles fechados', 'estrutura avançada (swings/BOS/CHoCH)', 'regime (ADX/ATR/ER)', 'tendência legada (EMA/slope)']

  if (candles.length < CONFIG.minCandlesForAnalysis || !ctx.regime || !ctx.trend || !ctx.advanced) {
    const data: TrendEngineData = {
      dominantTrend: 'INDEFINIDA',
      recentTrend: 'INDEFINIDA',
      marketRegime: 'INDISPONÍVEL',
      regimeLabel: 'Dados insuficientes',
      regimeAvoid: false,
      regimeChopStrong: false,
      trendStrength: 0,
      structureTrend: 'LATERAL',
      structureScore: 0,
      legacyTrendLabel: 'N/D',
      legacyTrendDirection: 'WAIT',
      marketCondition: 'RANGE',
      adx14: null,
      atrPct: null,
      swings: [],
      bos: [],
      choch: [],
      regimeReasons: [],
      summary: 'Candles fechados insuficientes para classificar tendência/regime.',
    }
    const output: EngineOutput<TrendEngineData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados: tendência/regime indisponíveis.'],
      warnings: ['Série fechada insuficiente para tendência/regime.'],
      evidence: [],
    }
    return engineResult('trendRegime', startedAt, output)
  }

  const adv = ctx.advanced!
  const trendRes = ctx.trend!
  const regimeRes = ctx.regime!
  const trendMeta: any = trendRes.result.meta ?? {}
  const regimeMeta: any = regimeRes.result.meta ?? {}
  const legacyTrendLabel = String(trendMeta.trendLabel ?? trendRes.result.justification ?? 'N/D')
  const legacyTrendDirection = trendRes.result.direction
  const regimeLabel = String(regimeMeta.regimeLabel ?? regimeRes.result.justification ?? 'Regime não classificado')
  const regimeAvoid = !!regimeMeta.avoid || /evitar|bloque|lateral|chop/i.test(regimeLabel)
  const regimeChopStrong = !!regimeMeta.chopStrong || /chop|lateral/i.test(regimeLabel)
  const dominantTrend = combineTrend(adv.trend, legacyTrendDirection, legacyTrendLabel)
  const recentTrend = shortTermTrend(ctx)
  const adx14 = typeof regimeMeta.adx14 === 'number' ? regimeMeta.adx14 : (regimeRes.adx14 ?? null)
  const atrPct = typeof regimeMeta.atrPct === 'number' ? regimeMeta.atrPct : null
  const marketCondition = String(trendMeta.marketCondition ?? 'RANGE')

  const legacySigned = signedFromDirection(legacyTrendDirection, clamp(trendRes.result.technicalConfidence / 100, 0, 1))
  const structureNorm = clamp(adv.score / 2.5, -1, 1)
  let biasScore = (structureNorm * 0.7 + legacySigned * 0.3) * 100
  // Regime lateral/choppy limita a convicção direcional (sem inventar sinal).
  if (regimeChopStrong) biasScore *= 0.45
  else if (adx14 !== null && adx14 < 18) biasScore *= 0.65
  biasScore = Math.round(clamp(biasScore, -100, 100))
  const bias: BiasDirection = biasScore >= 15 ? 'bullish' : biasScore <= -15 ? 'bearish' : 'neutral'

  const trendStrength = Math.round(clamp(
    (adv.trendStrength * 0.65 + clamp(trendRes.result.technicalConfidence / 100, 0, 1) * 0.35) * 100 * (regimeChopStrong ? 0.6 : 1),
    0, 100,
  ))

  const swings: SwingSummary[] = (adv.swings || []).slice(-12).map((s) => ({
    index: s.index,
    price: round(s.price, 8),
    type: s.type,
    label: s.label,
  }))
  const bos = (adv.bos || []).map((b) => ({ index: b.index, kind: b.kind, direction: b.direction, price: round(b.price, 8), detail: b.detail }))
  const choch = bos.filter((b) => b.kind.startsWith('CHoCH'))

  const reasons = uniqStrings([
    ...adv.reasons.slice(0, 4),
    ...(regimeRes.result.evidences || []).slice(0, 3).map((e) => `${e.label}: ${e.value}`),
    ...(trendRes.result.evidences || []).slice(0, 3).map((e) => `${e.label}: ${e.value}`),
    ...(regimeChopStrong ? ['Regime lateral/chop detectado: convicção direcional reduzida.'] : []),
  ], 10)

  const data: TrendEngineData = {
    dominantTrend,
    recentTrend,
    marketRegime: marketCondition,
    regimeLabel,
    regimeAvoid,
    regimeChopStrong,
    trendStrength,
    structureTrend: adv.trend,
    structureScore: round(adv.score, 2),
    legacyTrendLabel,
    legacyTrendDirection,
    marketCondition,
    adx14: adx14 === null ? null : round(adx14, 2),
    atrPct: atrPct === null ? null : round(atrPct, 4),
    swings,
    bos,
    choch,
    regimeReasons: reasons,
    summary: `Tendência dominante ${dominantTrend} (força interna ${trendStrength}/100); recente ${recentTrend}; regime: ${regimeLabel}${choch.length > 0 ? `; ${choch.length} CHoCH recente(s)` : ''}.`,
  }

  const confidence = clamp(Math.round(trendStrength * 0.7 + Math.abs(biasScore) * 0.3), 0, 92)
  const evidence: EngineOutput<TrendEngineData>['evidence'] = [
    { label: 'Tendência dominante', value: `${dominantTrend} · estrutura ${adv.trend} (score ${round(adv.score, 2)})` },
    { label: 'Tendência recente (10 candles)', value: recentTrend },
    { label: 'Regime', value: regimeLabel },
    { label: 'Força interna', value: `${trendStrength}/100` },
    ...(adx14 !== null ? [{ label: 'ADX 14', value: round(adx14, 2).toFixed(2) }] : []),
    ...(bos.length > 0 ? [{ label: 'Último BOS/CHoCH', value: `${bos[bos.length - 1].kind} @ ${round(bos[bos.length - 1].price, 5)}` }] : []),
  ]

  const warnings = uniqStrings([
    ...(regimeChopStrong ? ['Regime lateral/chop: sinais direcionais exigem confirmação adicional.'] : []),
    ...(adv.trend === 'LATERAL' && legacyTrendDirection !== 'WAIT' ? ['Estrutura avançada lateral em contraste com tendência legada; conflito registrado.'] : []),
    ...(candles.length < 20 ? ['Menos de 20 candles fechados: EMAs longas e ADX podem estar limitados.'] : []),
  ], 6)

  const output: EngineOutput<TrendEngineData> = {
    status: regimeChopStrong || candles.length < 20 ? 'partial' : 'success',
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings,
    evidence,
  }
  return engineResult('trendRegime', startedAt, output)
}
