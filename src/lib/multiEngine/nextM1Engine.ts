import { CONFIG } from './config'
import { MULTI_ENGINE_MODEL_VERSION } from './types'
import type {
  CandlestickEngineData,
  ChartPatternEngineData,
  EngineResult,
  EngineOutput,
  ImageQualityReport,
  IndicatorData,
  MovingAverageAnalysisData,
  NextM1Component,
  NextM1PredictionData,
  PriceActionEngineData,
  ReversalEngineData,
  StrategyEngineData,
  SupportResistanceEngineData,
  TrendEngineData,
  VolatilityRiskData,
  VolumeEngineData,
} from './types'
import type { SharedContext } from './sharedContext'
import { clamp, engineResult, round, uniqStrings } from './utils'

export interface NextM1Inputs {
  imageQuality: EngineResult<ImageQualityReport>
  candlesticks: EngineResult<CandlestickEngineData>
  trendRegime: EngineResult<TrendEngineData>
  priceAction: EngineResult<PriceActionEngineData>
  supportResistance: EngineResult<SupportResistanceEngineData>
  chartPatterns: EngineResult<ChartPatternEngineData>
  indicators: EngineResult<IndicatorData>
  movingAverages: EngineResult<MovingAverageAnalysisData>
  volume: EngineResult<VolumeEngineData>
  reversalExhaustion: EngineResult<ReversalEngineData>
  strategies: EngineResult<StrategyEngineData>
  volatilityRisk: EngineResult<VolatilityRiskData>
}

interface WeightedComponent {
  id: string
  label: string
  weight: number
  available: boolean
  score: number
  reasons: string[]
}

const WEIGHTS: Record<string, number> = {
  trendRegime: 0.17,
  movingAverages: 0.11,
  indicators: 0.13,
  candlesticks: 0.12,
  priceAction: 0.14,
  supportResistance: 0.10,
  chartPatterns: 0.08,
  strategies: 0.09,
  reversalExhaustion: 0.05,
  volume: 0.01,
}

function evidenceReasons(res: EngineResult<unknown> | null | undefined, max = 2): string[] {
  if (!res) return []
  const out: string[] = []
  for (const e of res.evidence || []) {
    const text = `${e.label}: ${e.value}`
    if (!out.includes(text)) out.push(text)
    if (out.length >= max) break
  }
  return out
}

function buildComponent(
  id: keyof typeof WEIGHTS,
  label: string,
  res: EngineResult<{ summary?: string } & Record<string, unknown>> | null | undefined,
  score: number | null,
  extraReasons: string[] = [],
): WeightedComponent {
  const usable = !!res && res.data !== null && (res.status === 'success' || res.status === 'partial') && score !== null && Number.isFinite(score)
  return {
    id,
    label,
    weight: WEIGHTS[id],
    available: usable,
    score: usable ? Math.round(clamp(score as number, -100, 100)) : 0,
    reasons: uniqStrings([
      ...extraReasons,
      ...(usable && typeof (res?.data as any)?.summary === 'string' ? [(res!.data as any).summary] : []),
      ...evidenceReasons(res, 2),
      ...(res ? res.warnings.slice(0, 1) : []),
    ], 5),
  }
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x))
}

export function analyzeNextM1Engine(ctx: SharedContext, inputs: NextM1Inputs): EngineResult<NextM1PredictionData> {
  const startedAt = Date.now()
  const n = ctx.candles.length
  const limitations = [
    'Previsão do próximo candle M1 é heurística interna baseada em candles fechados; NÃO é probabilidade calibrada nem garantia.',
    'Os valores de probabilityUp/Down/Neutral são pseudo-probabilidades NÃO calibradas (logística sobre score interno) e ficam nulos quando o motor se abstém.',
    'Sem feed ao vivo/OCR: o timeframe e a escala vêm da extração/contexto; o candle em formação não é tratado como fechado.',
    'Abstenção (no_edge/neutral) é saída válida quando não há evidência suficiente ou há conflito relevante.',
  ]
  const usedData = ['candles fechados', 'motores: tendência/regime, médias, indicadores, candlesticks, price action, S/R, figuras, estratégias, reversão, volume', 'qualidade da imagem']
  const unavailableData: string[] = []
  if (!ctx.volumes) unavailableData.push('volume real (componente de volume sem peso efetivo)')
  if (ctx.timeframe !== 'M1') unavailableData.push(`timeframe M1 (gráfico em ${ctx.timeframe}; projeção reduzida)`)
  if (ctx.formingCandle) unavailableData.push('fechamento do candle em formação')
  limitations.push('Sem OCR, segundos restantes até o fechamento do candle M1 não são conhecidos; a projeção não usa temporização intra-candle.')

  const imageRes = inputs.imageQuality
  const qualityReport = imageRes.data
  const canAnalyze = ctx.extraction.ok && !!qualityReport?.canAnalyze && imageRes.status !== 'insufficient_data' && imageRes.status !== 'error' && imageRes.status !== 'timeout'
  const last = ctx.lastClosed

  const volRisk = inputs.volatilityRisk?.data ?? null
  const volatilityState = volRisk?.volatilityState ?? 'indefinida'
  const volCap = typeof volRisk?.confidenceCap === 'number' ? volRisk.confidenceCap : null

  const sr = inputs.supportResistance?.data ?? null
  const nearbyLevels = {
    support: sr?.nearestSupport && last
      ? {
          price: sr.nearestSupport.price,
          distance: round(Math.abs(last.close - sr.nearestSupport.price), 8),
          distanceInAtr: sr.nearestSupport.distanceInAtr ?? (ctx.averageRange > 0 ? round(Math.abs(last.close - sr.nearestSupport.price) / ctx.averageRange, 2) : null),
        }
      : null,
    resistance: sr?.nearestResistance && last
      ? {
          price: sr.nearestResistance.price,
          distance: round(Math.abs(sr.nearestResistance.price - last.close), 8),
          distanceInAtr: sr.nearestResistance.distanceInAtr ?? (ctx.averageRange > 0 ? round(Math.abs(sr.nearestResistance.price - last.close) / ctx.averageRange, 2) : null),
        }
      : null,
  }
  const regimeLabel = String((ctx.regime?.result.meta as any)?.regimeLabel ?? (inputs.trendRegime.data?.regimeLabel ?? 'Regime não classificado'))
  const regimeChopStrong = !!inputs.trendRegime.data?.regimeChopStrong || /lateral|chop|consola|range/i.test(regimeLabel)
  const targetDefinition = 'Direção do próximo candle M1 (fechamento vs abertura) com base nos candles fechados visíveis; não é previsão de preço absoluto nem de payout.'
  const evaluationBasis = `${n} candle(s) fechado(s) em ${ctx.timeframe}${ctx.formingCandle ? '; candle em formação excluído da decisão' : '; nenhum candle em formação identificado'}${ctx.timeframe !== 'M1' ? `; timeframe do gráfico diferente de M1 (${ctx.timeframe})` : ''}.`
  const modelVersion = `${MULTI_ENGINE_MODEL_VERSION}:nextM1@${CONFIG.engineVersions.nextM1}`

  const componentsRaw: WeightedComponent[] = [
    buildComponent('trendRegime', 'Tendência e regime', inputs.trendRegime as any, inputs.trendRegime?.data ? inputs.trendRegime.biasScore : null),
    buildComponent('movingAverages', 'Médias móveis', inputs.movingAverages as any, inputs.movingAverages?.data ? inputs.movingAverages.biasScore : null),
    buildComponent('indicators', 'Indicadores técnicos', inputs.indicators as any, inputs.indicators?.data ? inputs.indicators.biasScore : null),
    buildComponent('candlesticks', 'Candlesticks', inputs.candlesticks as any, inputs.candlesticks?.data ? inputs.candlesticks.biasScore : null),
    buildComponent('priceAction', 'Price action / estrutura', inputs.priceAction as any, inputs.priceAction?.data ? inputs.priceAction.biasScore : null),
    buildComponent('supportResistance', 'Suporte / resistência', inputs.supportResistance as any, inputs.supportResistance?.data ? inputs.supportResistance.biasScore : null, sr?.breakoutRisk === 'alto' ? ['Risco de rompimento alto nas zonas próximas.'] : []),
    buildComponent('chartPatterns', 'Figuras gráficas', inputs.chartPatterns as any, inputs.chartPatterns?.data ? inputs.chartPatterns.biasScore : null),
    buildComponent('strategies', 'Estratégias (ensemble)', inputs.strategies as any, inputs.strategies?.data ? inputs.strategies.biasScore : null, inputs.strategies?.data?.waitGate ? [`Gate de espera: ${inputs.strategies.data.waitReasons[0] ?? 'sem gatilho'}`] : []),
    buildComponent('reversalExhaustion', 'Reversão / exaustão / continuação', inputs.reversalExhaustion as any, inputs.reversalExhaustion?.data ? inputs.reversalExhaustion.biasScore : null),
    buildComponent('volume', 'Volume (real)', inputs.volume as any, inputs.volume?.data?.available ? inputs.volume.biasScore : null),
  ]

  const availableWeight = componentsRaw.filter((c) => c.available).reduce((a, c) => a + c.weight, 0)
  const weightedSum = componentsRaw.filter((c) => c.available).reduce((a, c) => a + (c.score / 100) * c.weight, 0)
  const rawScore = availableWeight > 0 ? (weightedSum / availableWeight) * 100 : 0

  // Conflito entre componentes direcionais (peso a favor x contra).
  const directional = componentsRaw.filter((c) => c.available && Math.abs(c.score) >= 8)
  const bullWeight = directional.filter((c) => c.score > 0).reduce((a, c) => a + c.weight, 0)
  const bearWeight = directional.filter((c) => c.score < 0).reduce((a, c) => a + c.weight, 0)
  const totalDirWeight = bullWeight + bearWeight
  const conflictRatio = totalDirWeight > 0 ? Math.min(bullWeight, bearWeight) / totalDirWeight : 0
  const dominantSign = rawScore >= 0 ? 1 : -1
  const alignedWeight = directional.filter((c) => Math.sign(c.score) === dominantSign).reduce((a, c) => a + c.weight, 0)
  const opposedWeight = totalDirWeight - alignedWeight
  const agreement = totalDirWeight > 0 ? alignedWeight / totalDirWeight : 0

  const reasonsForAbstention: string[] = []
  let abstain = false
  if (!canAnalyze) {
    abstain = true
    reasonsForAbstention.push('Imagem/extração não aprovada para análise (qualidade insuficiente ou extração inválida).')
  }
  if (n < CONFIG.minClosedCandlesForDecision) {
    abstain = true
    reasonsForAbstention.push(`Candles fechados insuficientes (${n} < ${CONFIG.minClosedCandlesForDecision}).`)
  }
  if (ctx.baseDataQuality < CONFIG.consensusThresholds.minDataQuality) {
    abstain = true
    reasonsForAbstention.push(`Qualidade de dados abaixo do mínimo (${ctx.baseDataQuality} < ${CONFIG.consensusThresholds.minDataQuality}).`)
  }
  if (availableWeight <= 0) {
    abstain = true
    reasonsForAbstention.push('Nenhum motor componente produziu leitura utilizável.')
  }

  const thresholdNorm = regimeChopStrong ? CONFIG.nextM1.minScoreOutsideLateral : CONFIG.nextM1.minScoreToSignal
  const threshold = thresholdNorm * 100
  const absScore = Math.abs(rawScore)

  let predictedDirection: NextM1PredictionData['predictedDirection'] = 'no_edge'
  let score = 0
  if (abstain) {
    predictedDirection = 'no_edge'
    score = 0
  } else if (conflictRatio > 0.5) {
    if (conflictRatio > 0.62 || absScore < threshold * 0.75) {
      predictedDirection = 'no_edge'
      score = 0
      reasonsForAbstention.push(`Conflito entre componentes equilibrado (${(conflictRatio * 100).toFixed(0)}% de peso em oposição) sem vantagem clara.`)
    } else {
      predictedDirection = 'neutral'
      score = Math.round(rawScore)
      reasonsForAbstention.push(`Conflito relevante entre componentes (${(conflictRatio * 100).toFixed(0)}% de peso em oposição): leitura neutra, sem ação.`)
    }
  } else if (absScore < threshold) {
    predictedDirection = 'no_edge'
    score = 0
    reasonsForAbstention.push(`Score interno ${absScore.toFixed(1)} abaixo do mínimo ${threshold.toFixed(0)} (${regimeChopStrong ? 'regime lateral exige mais evidência' : 'sem vantagem suficiente'}).`)
  } else {
    predictedDirection = rawScore > 0 ? 'bullish' : 'bearish'
    score = Math.round(rawScore)
  }

  if (predictedDirection === 'no_edge' || predictedDirection === 'neutral') {
    if (reasonsForAbstention.length === 0) reasonsForAbstention.push('Sem vantagem direcional suficiente; abstenção.')
  }

  const penalties: string[] = []
  let penaltyPoints = 0
  if (ctx.formingCandle) { penaltyPoints += CONFIG.nextM1.formingCandlePenalty; penalties.push(`Candle em formação excluído (-${CONFIG.nextM1.formingCandlePenalty})`) }
  if (ctx.timeframe !== 'M1') { penaltyPoints += 8; penalties.push('Timeframe do gráfico diferente de M1 (-8)') }
  if (ctx.candles.length < 20) { penaltyPoints += 8; penalties.push('Menos de 20 candles fechados (-8)') }
  if (volatilityState === 'alta') { penaltyPoints += CONFIG.nextM1.highVolatilityPenalty; penalties.push(`Volatilidade alta (-${CONFIG.nextM1.highVolatilityPenalty})`) }
  if (volRisk?.riskLevel === 'extremo') { penaltyPoints += 10; penalties.push('Risco extremo de volatilidade (-10)') }
  if (conflictRatio > 0.35) { penaltyPoints += CONFIG.nextM1.conflictPenalty; penalties.push(`Conflito entre componentes (-${CONFIG.nextM1.conflictPenalty})`) }
  if (sr?.breakoutRisk === 'alto') { penaltyPoints += 6; penalties.push('Preço próximo de zona relevante com risco de rompimento (-6)') }
  if (ctx.pixelMetrics && ctx.pixelMetrics.noiseScore > 70) { penaltyPoints += 5; penalties.push('Ruído elevado na imagem (-5)') }

  const baseConfidence = clamp(
    absScore * 0.5 + agreement * 28 + (ctx.baseDataQuality / 100) * 18 + (availableWeight * 6),
    0, 100,
  )
  let rawConfidence = Math.round(clamp(baseConfidence - penaltyPoints, 0, 85))
  if (volCap !== null) rawConfidence = Math.min(rawConfidence, volCap)

  // Portão de confiança interna: score direcional com convicção insuficiente não vira sinal.
  const minConfidence = CONFIG.nextM1.minConfidenceToSignal
  if ((predictedDirection === 'bullish' || predictedDirection === 'bearish') && rawConfidence < minConfidence) {
    reasonsForAbstention.push(`Confiança interna insuficiente (${rawConfidence} < ${minConfidence}) para sinal direcional; abstenção.`)
    predictedDirection = 'no_edge'
    score = 0
  }

  let confidenceScore = rawConfidence
  if (predictedDirection === 'no_edge') confidenceScore = Math.min(confidenceScore, 18)
  else if (predictedDirection === 'neutral') confidenceScore = Math.min(confidenceScore, 35)
  confidenceScore = Math.round(clamp(confidenceScore, 0, 100))

  const componentOut: NextM1Component[] = componentsRaw.map((c) => ({
    id: c.id,
    label: c.label,
    weight: c.weight,
    available: c.available,
    score: c.score,
    contribution: c.available && availableWeight > 0 ? round((c.score / 100) * (c.weight / availableWeight) * 100, 2) : 0,
    reasons: c.reasons,
  }))

  const directionBias = predictedDirection === 'bullish' ? 1 : predictedDirection === 'bearish' ? -1 : 0
  const evidenceForUp: string[] = []
  const evidenceForDown: string[] = []
  for (const c of componentsRaw) {
    if (!c.available || Math.abs(c.score) < 8) continue
    const text = `${c.label}: ${c.score > 0 ? '+' : ''}${c.score} (${c.reasons[0] ?? 'sem detalhe'})`
    if (c.score > 0) evidenceForUp.push(text)
    else evidenceForDown.push(text)
  }
  const conflictingEvidence: string[] = []
  if (directionBias !== 0) {
    for (const c of componentsRaw) {
      if (c.available && Math.abs(c.score) >= 15 && Math.sign(c.score) === -directionBias) {
        conflictingEvidence.push(`${c.label} contradiz a direção (${c.score > 0 ? '+' : ''}${c.score}).`)
      }
    }
  } else {
    if (evidenceForUp.length > 0 && evidenceForDown.length > 0) {
      conflictingEvidence.push(`Componentes divididos: ${evidenceForUp.length} com viés de alta e ${evidenceForDown.length} com viés de baixa.`)
    }
  }
  if (sr?.breakoutRisk === 'alto') conflictingEvidence.push('Risco de rompimento alto: preço próximo de zona de suporte/resistência.')
  if (inputs.strategies?.data?.waitGate) conflictingEvidence.push(`Ensemble de estratégias em espera: ${inputs.strategies.data.waitReasons[0] ?? 'sem gatilho'}.`)
  if (inputs.trendRegime?.data && inputs.trendRegime.data.regimeChopStrong) conflictingEvidence.push('Regime lateral/chop reduz a confiabilidade direcional.')

  // Pseudo-probabilidades internas NÃO calibradas; nulas em abstenção (no_edge).
  let probabilityUp: number | null = null
  let probabilityDown: number | null = null
  let probabilityNeutral: number | null = null
  if (predictedDirection !== 'no_edge') {
    const p = sigmoid(score / 22)
    const neutralMass = predictedDirection === 'neutral'
      ? clamp(0.35 + (threshold - absScore) / 120, 0.3, 0.5)
      : clamp(0.14 - absScore / 100 * 0.05, 0.08, 0.14)
    const remaining = 1 - neutralMass
    probabilityUp = round(remaining * p, 4)
    probabilityDown = round(remaining * (1 - p), 4)
    probabilityNeutral = round(1 - probabilityUp - probabilityDown, 4)
  }

  const dataQuality = Math.round(clamp(
    ctx.baseDataQuality * (0.65 + 0.35 * Math.min(1, availableWeight / 0.7)) - (n < 20 ? 8 : 0),
    0, 100,
  ))

  const data: NextM1PredictionData = {
    predictedDirection,
    legacyDirection: predictedDirection === 'bullish' ? 'CALL' : predictedDirection === 'bearish' ? 'PUT' : 'WAIT',
    probabilityUp,
    probabilityDown,
    probabilityNeutral,
    calibrationStatus: 'uncalibrated_heuristic',
    probabilityNote: 'Pseudo-probabilidades internas NÃO calibradas (logística sobre score heurístico); não representam taxa de acerto real nem foram validadas out-of-sample. Nulas quando há abstenção (no_edge).',
    confidenceScore,
    score: predictedDirection === 'no_edge' ? 0 : score,
    components: componentOut,
    evidenceForUp: evidenceForUp.slice(0, 8),
    evidenceForDown: evidenceForDown.slice(0, 8),
    conflictingEvidence: uniqStrings(conflictingEvidence, 8),
    marketRegime: regimeLabel,
    nearbyLevels,
    volatilityState,
    dataQuality,
    reasonsForAbstention: uniqStrings(reasonsForAbstention, 6),
    expectedHorizon: 'próximo candle M1',
    targetDefinition,
    formingCandlePresent: !!ctx.formingCandle,
    evaluationBasis,
    modelVersion,
  }

  const bias = predictedDirection === 'bullish' ? 'bullish' : predictedDirection === 'bearish' ? 'bearish' : predictedDirection === 'neutral' ? 'neutral' : 'no_edge'
  const status: EngineOutput<NextM1PredictionData>['status'] = !canAnalyze || n < CONFIG.minClosedCandlesForDecision
    ? 'insufficient_data'
    : predictedDirection === 'bullish' || predictedDirection === 'bearish'
      ? (ctx.formingCandle || ctx.timeframe !== 'M1' || conflictRatio > 0.3 ? 'partial' : 'success')
      : 'partial'

  const evidence: EngineOutput<NextM1PredictionData>['evidence'] = [
    { label: 'Direção prevista (M1)', value: `${predictedDirection} (legado ${data.legacyDirection})` },
    { label: 'Score interno', value: `${score > 0 ? '+' : ''}${score} (limiar ${threshold.toFixed(0)}; não é probabilidade)` },
    { label: 'Componentes disponíveis', value: `${componentsRaw.filter((c) => c.available).length}/${componentsRaw.length} · peso disponível ${round(availableWeight, 2)}` },
    { label: 'Concordância / conflito', value: `${(agreement * 100).toFixed(0)}% alinhado · ${(conflictRatio * 100).toFixed(0)}% em oposição` },
    { label: 'Confiança interna', value: `${confidenceScore}/100 (heurística, não calibrada)` },
    ...(penalties.length > 0 ? [{ label: 'Penalizações aplicadas', value: penalties.join('; ') }] : []),
    ...(reasonsForAbstention.length > 0 ? [{ label: 'Abstenção', value: reasonsForAbstention.join(' ') }] : []),
    ...(probabilityUp !== null ? [{ label: 'Pseudo-probabilidades (NÃO calibradas)', value: `alta ${probabilityUp}, baixa ${probabilityDown}, neutro ${probabilityNeutral}` }] : [{ label: 'Pseudo-probabilidades', value: 'nulas (abstenção)' }]),
  ]

  const warnings = uniqStrings([
    ...(predictedDirection === 'no_edge' ? ['Motor M1 absteve-se: sem vantagem direcional suficiente.'] : []),
    ...(predictedDirection === 'neutral' ? ['Conflito entre componentes: leitura neutra, sem ação.'] : []),
    ...(ctx.timeframe !== 'M1' ? [`Gráfico em ${ctx.timeframe}: projeção para M1 é aproximação com confiança reduzida.`] : []),
    ...(ctx.formingCandle ? ['Candle em formação presente: confiança penalizada; leitura do candle atual é provisória.'] : []),
    ...(regimeChopStrong ? ['Regime lateral/chop: limiar de sinal mais exigente.'] : []),
  ], 6)

  const output: EngineOutput<NextM1PredictionData> = {
    status,
    data,
    bias,
    biasScore: predictedDirection === 'bullish' ? score : predictedDirection === 'bearish' ? score : 0,
    confidence: confidenceScore,
    dataQuality,
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings(unavailableData, 5),
    limitations: [
      ...limitations,
      ...(ctx.timeframe !== 'M1' ? [`Timeframe do gráfico é ${ctx.timeframe}; a previsão M1 não usa candles M1 reais.`] : []),
      ...(ctx.formingCandle ? ['Candle em formação não foi considerado fechado; a projeção não sabe se ele fechará na direção atual.'] : []),
    ],
    warnings,
    evidence,
  }
  return engineResult('nextM1', startedAt, output)
}
