import type { AnalysisResult } from '../engine/types'
import { CONFIG } from './config'
import type {
  BiasDirection,
  CandlestickEngineData,
  ChartPatternEngineData,
  EngineOutput,
  EngineResult,
  ImageQualityReport,
  IndicatorData,
  LegacyEngineSummary,
  MovingAverageAnalysisData,
  MultiEngineConsensusData,
  NextM1PredictionData,
  PriceActionEngineData,
  ReversalEngineData,
  StrategyEngineData,
  SupportResistanceEngineData,
  TrendEngineData,
  VolatilityRiskData,
  VolumeEngineData,
  ConsensusVote,
  EngineStatus,
} from './types'
import type { SharedContext } from './sharedContext'
import { clamp, engineResult, round, uniqStrings } from './utils'

export interface ConsensusInputs {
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
  nextM1: EngineResult<NextM1PredictionData>
}

/**
 * Opções SOMENTE para estudos offline de ablação (benchmark). O pipeline de
 * produção chama `analyzeConsensusEngine` sem o terceiro argumento, mantendo
 * pesos, gates e comportamento originais intactos.
 */
export interface ConsensusAblationOptions {
  /** Fontes de voto removidas do cálculo (ex.: ['legacy']). */
  excludeSources?: string[]
  /** Substitui o gate `minConfidenceForAction` apenas nesta chamada; null desativa (0). */
  minConfidenceForAction?: number | null
  /** Remove o veto duro legado NO_TRADE apenas nesta chamada (sensibilidade offline). */
  ignoreLegacyNoTradeVeto?: boolean
}

export function buildLegacyEngineSummary(ctx: SharedContext): LegacyEngineSummary {
  const lr: AnalysisResult | null = ctx.legacyResult
  if (!lr) {
    return {
      present: false,
      engineVersion: null,
      schemaVersion: null,
      signal: null,
      direction: null,
      consensusDirection: null,
      setupQuality: null,
      blocked: false,
      blockReasons: [],
      nextCandleDirection: null,
      nextCandleBias: null,
      nextCandleConfidence: null,
      nextCandleTriggerStatus: null,
      dataIntegrityAction: null,
      summary: 'Resultado legado ausente nesta execução.',
    }
  }
  const c = lr.consensus
  const proj = lr.nextCandleProjection
  const blockReasons = uniqStrings([
    ...(c?.blockReasons ?? []),
    ...(lr.dataIntegrity?.recommendedAction === 'NO_TRADE' ? [`Integridade dos dados: NO_TRADE (${lr.dataIntegrity.status ?? 'bloqueado'}).`] : []),
  ], 8)
  const blocked = !!(c?.blocked || c?.noTrade || lr.dataIntegrity?.recommendedAction === 'NO_TRADE' || blockReasons.length > 0)
  const summary = `Legado ${lr.direction} · sinal ${lr.signal} · qualidade ${c?.setupQuality ?? lr.setupQualityScore ?? 'N/D'}${blocked ? ` · bloqueado (${blockReasons[0] ?? 'sem gatilho'})` : ''}; projeção próximo candle ${proj?.direction ?? 'N/D'}${proj?.triggerStatus ? ` (${proj.triggerStatus})` : ''}.`
  return {
    present: true,
    engineVersion: lr.engineVersion ?? null,
    schemaVersion: lr.schemaVersion ?? null,
    signal: lr.signal ?? null,
    direction: lr.direction ?? null,
    consensusDirection: c?.direction ?? null,
    setupQuality: typeof (c?.setupQuality ?? lr.setupQualityScore) === 'number' ? round(Number(c?.setupQuality ?? lr.setupQualityScore), 0) : null,
    blocked,
    blockReasons,
    nextCandleDirection: proj?.direction ?? null,
    nextCandleBias: proj?.bias ?? null,
    nextCandleConfidence: typeof proj?.confidence === 'number' ? round(proj.confidence, 0) : null,
    nextCandleTriggerStatus: proj?.triggerStatus ?? null,
    dataIntegrityAction: lr.dataIntegrity?.recommendedAction ?? null,
    summary,
  }
}

interface RawVote {
  source: string
  family: string
  bias: BiasDirection
  rawBiasScore: number
  confidence: number
  dataQuality: number
  status: EngineStatus
  weight: number
  included: boolean
  note: string
}

function confidenceFactor(confidence: number): number {
  return 0.4 + 0.6 * clamp(confidence / 100, 0, 1)
}
function qualityFactor(dataQuality: number): number {
  return 0.35 + 0.65 * clamp(dataQuality / 100, 0, 1)
}

function rawVoteFromEngine(source: string, res: EngineResult<unknown>): RawVote {
  const family = (CONFIG.consensusFamilies as Record<string, string>)[source] ?? 'other'
  const weight = (CONFIG.consensusWeights as Record<string, number>)[source] ?? 0
  const usable = res.data !== null && (res.status === 'success' || res.status === 'partial')
  const bias: BiasDirection = usable ? res.bias : 'no_edge'
  const included = usable && weight > 0
  let note = `Status ${res.status}`
  if (res.status === 'insufficient_data' || res.status === 'unavailable') note = `${res.status}: ${res.limitations[0] ?? 'sem dados suficientes'}`
  else if (res.status === 'error' || res.status === 'timeout') note = `${res.status}: ${res.error ?? res.limitations[0] ?? 'falha isolada'}`
  else if (bias === 'neutral' || bias === 'no_edge') note = `${res.status}: sem direção (${res.bias.toUpperCase()}) — não soma direção`
  return {
    source,
    family,
    bias,
    rawBiasScore: Math.round(res.biasScore),
    confidence: Math.round(res.confidence),
    dataQuality: Math.round(res.dataQuality),
    status: res.status,
    weight,
    included,
    note,
  }
}

function legacyVote(ctx: SharedContext, legacy: LegacyEngineSummary): RawVote {
  const weight = CONFIG.consensusWeights.legacy
  if (!legacy.present) {
    return {
      source: 'legacy', family: 'legacy', bias: 'no_edge', rawBiasScore: 0, confidence: 0, dataQuality: 0, status: 'unavailable', weight, included: false,
      note: 'Resultado legado ausente.',
    }
  }
  const dir = legacy.consensusDirection
  const noTrade = legacy.dataIntegrityAction === 'NO_TRADE'
  const blocked = legacy.blocked
  const usable = !blocked && (dir === 'CALL' || dir === 'PUT') && legacy.setupQuality !== null
  const bias: BiasDirection = usable ? (dir === 'CALL' ? 'bullish' : 'bearish') : 'neutral'
  const q = legacy.setupQuality ?? 0
  const rawBiasScore = usable ? (dir === 'CALL' ? q : -q) : 0
  const note = noTrade
    ? `Bloqueio legado NO_TRADE preservado: ${legacy.blockReasons[0] ?? 'integridade dos dados'}.`
    : blocked
      ? `Legado bloqueado (${legacy.blockReasons[0] ?? 'sem gatilho/confirmação'}); não vota direção.`
      : usable
        ? `Consenso legado ${dir} com qualidade interna ${q}; projeção próximo candle ${legacy.nextCandleDirection ?? 'N/D'}.`
        : `Legado em ${legacy.direction ?? 'WAIT'} sem gatilho direcional; projeção ${legacy.nextCandleDirection ?? 'N/D'} (viés ${legacy.nextCandleBias ?? 'N/D'}) não alterada.`
  return {
    source: 'legacy',
    family: 'legacy',
    bias,
    rawBiasScore,
    confidence: q,
    dataQuality: Math.round(ctx.extraction.qualityScore),
    status: blocked ? 'partial' : 'success',
    weight,
    included: true,
    note,
  }
}

export function analyzeConsensusEngine(
  ctx: SharedContext,
  inputs: ConsensusInputs,
  ablation?: ConsensusAblationOptions,
): EngineResult<MultiEngineConsensusData> {
  const startedAt = Date.now()
  const legacy = buildLegacyEngineSummary(ctx)
  const rawVotes: RawVote[] = [legacyVote(ctx, legacy)]

  const engineEntries: Array<[string, EngineResult<unknown>]> = [
    ['trendRegime', inputs.trendRegime],
    ['movingAverages', inputs.movingAverages],
    ['priceAction', inputs.priceAction],
    ['supportResistance', inputs.supportResistance],
    ['chartPatterns', inputs.chartPatterns],
    ['candlesticks', inputs.candlesticks],
    ['indicators', inputs.indicators],
    ['reversalExhaustion', inputs.reversalExhaustion],
    ['strategies', inputs.strategies],
    ['volume', inputs.volume],
    ['volatilityRisk', inputs.volatilityRisk],
  ]
  for (const [source, res] of engineEntries) rawVotes.push(rawVoteFromEngine(source, res))

  // Ablação offline: remove fontes de voto inteiras antes do cálculo (o pipeline
  // de produção não informa `ablation`, portanto `activeVotes === rawVotes`).
  const excludedSources = new Set((ablation?.excludeSources ?? []).map((s) => String(s)))
  const activeVotes: RawVote[] = excludedSources.size > 0 ? rawVotes.filter((v) => !excludedSources.has(v.source)) : rawVotes

  // Contribuições antes/depois do teto por família.
  interface WorkingVote extends RawVote {
    directionSign: -1 | 0 | 1
    reliability: number
    signedContribution: number
    cappedContribution: number
  }
  const working: WorkingVote[] = activeVotes.map((v) => {
    const sign: -1 | 0 | 1 = v.bias === 'bullish' ? 1 : v.bias === 'bearish' ? -1 : 0
    const magnitude = clamp(Math.abs(v.rawBiasScore) / 100, 0, 1)
    const reliability = confidenceFactor(v.confidence) * qualityFactor(v.dataQuality)
    const signedContribution = v.included && sign !== 0 ? sign * magnitude * v.weight * reliability : 0
    return { ...v, directionSign: sign, reliability, signedContribution, cappedContribution: 0 }
  })

  const familyRawAbs: Record<string, number> = {}
  for (const v of working) {
    if (!v.included) continue
    familyRawAbs[v.family] = (familyRawAbs[v.family] ?? 0) + Math.abs(v.signedContribution)
  }
  const familyScores: Record<string, number> = {}
  const familyCaps: Record<string, number> = {}
  for (const v of working) {
    if (!v.included) continue
    const cap = (CONFIG.consensusFamilyCaps as Record<string, number>)[v.family] ?? 1
    familyCaps[v.family] = cap
    const rawAbs = familyRawAbs[v.family] ?? 0
    const scale = rawAbs > cap ? cap / rawAbs : 1
    v.cappedContribution = v.signedContribution * scale
    familyScores[v.family] = (familyScores[v.family] ?? 0) + v.cappedContribution
  }
  for (const f of Object.keys(familyScores)) familyScores[f] = round(familyScores[f], 4)

  const included = working.filter((v) => v.included)
  const totalIncludedWeight = included.reduce((a, v) => a + v.weight, 0)
  const cappedSum = included.reduce((a, v) => a + v.cappedContribution, 0)
  const normalizedScore = totalIncludedWeight > 0 ? (cappedSum / totalIncludedWeight) * 100 : 0
  const score = Math.round(clamp(normalizedScore, -100, 100))
  const absScore = Math.abs(score)

  const bullVotes = included.filter((v) => v.bias === 'bullish')
  const bearVotes = included.filter((v) => v.bias === 'bearish')
  const neutralVotes = included.filter((v) => v.bias === 'neutral' || v.bias === 'no_edge')
  const bullWeight = bullVotes.reduce((a, v) => a + v.weight, 0)
  const bearWeight = bearVotes.reduce((a, v) => a + v.weight, 0)
  const neutralWeight = neutralVotes.reduce((a, v) => a + v.weight, 0)
  const directionalWeight = bullWeight + bearWeight
  const supportSide: 'bullish' | 'bearish' = cappedSum >= 0 ? 'bullish' : 'bearish'
  const alignedWeight = supportSide === 'bullish' ? bullWeight : bearWeight
  const opposedWeight = supportSide === 'bullish' ? bearWeight : bullWeight
  // Concordância ponderada pelas contribuições efetivas (já com confiabilidade, qualidade e teto de família).
  let supportingContribution = 0
  let opposingContribution = 0
  for (const v of included) {
    if (v.bias !== 'bullish' && v.bias !== 'bearish') continue
    if (v.bias === supportSide) supportingContribution += Math.abs(v.cappedContribution)
    else opposingContribution += Math.abs(v.cappedContribution)
  }
  const directionalContribution = supportingContribution + opposingContribution
  const agreement = directionalContribution > 0 ? supportingContribution / directionalContribution : 0
  const oppositionShare = directionalContribution > 0 ? opposingContribution / directionalContribution : 0

  const regimeMeta: any = ctx.regime?.result.meta ?? {}
  const regimeLabel = String(regimeMeta.regimeLabel ?? '')
  const regimeChopStrong = !!regimeMeta.chopStrong || /chop|lateral|consolida|range/i.test(regimeLabel)
  const nextM1NoEdge = inputs.nextM1.status === 'insufficient_data' || inputs.nextM1.status === 'error' || inputs.nextM1.status === 'timeout' || inputs.nextM1.data?.predictedDirection === 'no_edge'

  const weightedQuality = included.length > 0
    ? included.reduce((a, v) => a + v.weight * v.dataQuality, 0) / Math.max(0.0001, included.reduce((a, v) => a + v.weight, 0))
    : 0

  // Famílias alinhadas ao sinal (exclui família neutra).
  const alignedFamilies = Object.entries(familyScores)
    .filter(([family, val]) => family !== 'risk' && Math.abs(val) >= 0.06 && (val > 0) === (supportSide === 'bullish'))
    .map(([family]) => family)

  const abstentionReasons: string[] = []
  const conflicts: string[] = []

  // Gate de confiança mínima (produção: CONFIG.consensusThresholds.minConfidenceForAction).
  const minConfidenceForAction = ablation?.minConfidenceForAction === undefined
    ? CONFIG.consensusThresholds.minConfidenceForAction
    : ablation.minConfidenceForAction === null
      ? 0
      : clamp(Number.isFinite(ablation.minConfidenceForAction) ? Number(ablation.minConfidenceForAction) : 0, 0, 100)

  // 1) Bloqueio duro legado (integridade) e qualidade de imagem.
  if (legacy.dataIntegrityAction === 'NO_TRADE' && !ablation?.ignoreLegacyNoTradeVeto) {
    abstentionReasons.push('Bloqueio legado NO_TRADE (integridade dos dados) preservado.')
  }
  if (!ctx.extraction.ok || inputs.imageQuality.data?.canAnalyze === false || inputs.imageQuality.status === 'insufficient_data') {
    abstentionReasons.push('Imagem/extração não aprovada para análise (qualidade insuficiente).')
  }
  if (ctx.closedCount < CONFIG.minClosedCandlesForDecision) {
    abstentionReasons.push(`Candles fechados insuficientes (${ctx.closedCount} < ${CONFIG.minClosedCandlesForDecision}).`)
  }
  if (included.length === 0 || directionalWeight === 0) {
    abstentionReasons.push('Nenhum motor com viés direcional utilizável.')
  } else if (weightedQuality < CONFIG.consensusThresholds.minDataQuality) {
    abstentionReasons.push(`Qualidade média dos dados abaixo do mínimo (${weightedQuality.toFixed(0)} < ${CONFIG.consensusThresholds.minDataQuality}).`)
  }
  const baseThreshold = CONFIG.consensusThresholds.minNormalizedScore * 100
  // Em regime lateral/chop, exigir mais evidência (não forçar sinal em ruído).
  const threshold = regimeChopStrong ? baseThreshold * 1.75 : baseThreshold
  if (absScore < threshold) {
    abstentionReasons.push(`Score absoluto ${absScore.toFixed(0)} abaixo do mínimo ${threshold.toFixed(0)}${regimeChopStrong ? ' (regime lateral/chop exige mais evidência)' : ''}.`)
  } else if (regimeChopStrong) {
    conflicts.push(`Regime lateral/chop: score ${score > 0 ? '+' : ''}${score} passou do mínimo reforçado ${threshold.toFixed(0)}, mas a convicção é limitada.`)
  }
  if (directionalContribution > 0 && agreement < CONFIG.consensusThresholds.minAgreement) {
    abstentionReasons.push(`Concordância direcional insuficiente (${(agreement * 100).toFixed(0)}% < ${Math.round(CONFIG.consensusThresholds.minAgreement * 100)}%).`)
  }
  if (alignedFamilies.length < CONFIG.consensusThresholds.minAlignedFamilies) {
    abstentionReasons.push(`Famílias independentes alinhadas insuficientes (${alignedFamilies.length} < ${CONFIG.consensusThresholds.minAlignedFamilies}).`)
  }
  if (oppositionShare > CONFIG.consensusThresholds.conflictRatioBlock) {
    abstentionReasons.push(`Oposição relevante entre motores (${(oppositionShare * 100).toFixed(0)}% de peso contrário ao sinal).`)
  }

  // Conflitos entre famílias (transparência).
  const famEntries = Object.entries(familyScores).filter(([f]) => f !== 'risk')
  const posFam = famEntries.filter(([, v]) => v > 0.04).sort((a, b) => b[1] - a[1])
  const negFam = famEntries.filter(([, v]) => v < -0.04).sort((a, b) => a[1] - b[1])
  if (posFam.length > 0 && negFam.length > 0) {
    conflicts.push(`Famílias divergem: ${posFam.slice(0, 2).map(([f, v]) => `${f} +${v.toFixed(2)}`).join(', ')} vs ${negFam.slice(0, 2).map(([f, v]) => `${f} ${v.toFixed(2)}`).join(', ')}.`)
  }
  if (legacy.blocked && legacy.dataIntegrityAction !== 'NO_TRADE') {
    conflicts.push(`Resultado legado bloqueado (${legacy.blockReasons[0] ?? 'sem gatilho'}); preservado sem alteração.`)
  }
  if (legacy.present && legacy.consensusDirection && legacy.consensusDirection !== 'WAIT') {
    const legacySide = legacy.consensusDirection === 'CALL' ? 'bullish' : 'bearish'
    if (legacySide !== supportSide && absScore >= threshold) {
      conflicts.push(`Consenso legado (${legacy.consensusDirection}) difere do lado do consenso multi-motor (${supportSide === 'bullish' ? 'CALL' : 'PUT'}).`)
    }
  }
  for (const c of inputs.nextM1.data?.conflictingEvidence ?? []) conflicts.push(`M1: ${c}`)
  if (nextM1NoEdge) {
    const m1Reason = inputs.nextM1.data?.reasonsForAbstention?.[0] ?? inputs.nextM1.error ?? 'sem vantagem/insuficiência'
    conflicts.push(`Previsão M1 absteve-se (${m1Reason}).`)
  }
  const conflictList = uniqStrings(conflicts, 10)

  let action: MultiEngineConsensusData['action'] = abstentionReasons.length === 0
    ? (supportSide === 'bullish' ? 'CALL' : 'PUT')
    : 'WAIT'
  let direction: BiasDirection = action !== 'WAIT'
    ? (action === 'CALL' ? 'bullish' : 'bearish')
    : weightedQuality <= 0 || directionalWeight === 0 || ctx.closedCount < CONFIG.minClosedCandlesForDecision
      ? 'no_edge'
      : 'neutral'

  // Confiança interna (heurística, NÃO probabilidade).
  // Limitada pela magnitude do score, pelo regime, pela previsão M1 e pelo teto de risco/volatilidade.
  let confidenceInternal = Math.round(clamp(
    absScore * 0.42 + agreement * 24 + Math.min(18, alignedFamilies.length * 4) + (weightedQuality / 100) * 14 + Math.min(6, included.length * 0.6),
    0, 88,
  ))
  confidenceInternal = Math.min(confidenceInternal, Math.round(22 + absScore * 1.65))
  if (regimeChopStrong) confidenceInternal = Math.min(confidenceInternal - 8, 45)
  if (nextM1NoEdge) confidenceInternal = Math.min(confidenceInternal - 8, 50)
  const riskCap = inputs.volatilityRisk?.data?.confidenceCap
  if (typeof riskCap === 'number' && Number.isFinite(riskCap)) confidenceInternal = Math.min(confidenceInternal, riskCap)
  confidenceInternal = Math.round(clamp(confidenceInternal, 0, 100))
  // Gate de convicção mínima: não emitir CALL/PUT com confiança interna fraca.
  if (action !== 'WAIT' && confidenceInternal < minConfidenceForAction) {
    abstentionReasons.push(`Confiança interna insuficiente para ação direcional (${confidenceInternal} < ${minConfidenceForAction}).`)
    const noEdge = weightedQuality <= 0 || directionalWeight === 0 || ctx.closedCount < CONFIG.minClosedCandlesForDecision
    action = 'WAIT'
    direction = noEdge ? 'no_edge' : 'neutral'
  }
  if (action === 'WAIT') confidenceInternal = Math.min(confidenceInternal, 38)

  // Votos finais.
  const votes: ConsensusVote[] = working.map((v) => ({
    source: v.source,
    family: v.family,
    direction: v.bias,
    rawBiasScore: v.rawBiasScore,
    confidence: v.confidence,
    dataQuality: v.dataQuality,
    status: v.status,
    weight: v.weight,
    signedContribution: round(v.signedContribution, 4),
    cappedContribution: round(v.cappedContribution, 4),
    included: v.included,
    note: v.note,
  }))

  const factorText = (v: WorkingVote) => `${v.source}: ${v.bias === 'bullish' ? 'alta' : v.bias === 'bearish' ? 'baixa' : 'neutro'} (score ${v.rawBiasScore > 0 ? '+' : ''}${v.rawBiasScore}, confiança interna ${v.confidence}, contrib. ${v.cappedContribution >= 0 ? '+' : ''}${v.cappedContribution.toFixed(2)})`
  const factorsForUp = working.filter((v) => v.included && v.bias === 'bullish').sort((a, b) => b.cappedContribution - a.cappedContribution).slice(0, 6).map(factorText)
  const factorsForDown = working.filter((v) => v.included && v.bias === 'bearish').sort((a, b) => a.cappedContribution - b.cappedContribution).slice(0, 6).map(factorText)

  const reliabilityNotes = [
    `Pesos e tetos por família versionados (${CONFIG.version}); nextM1 não vota no consenso (evita dupla contagem e circularidade).`,
    'Concordância (ponderada por contribuição), score e confiança interna são heurísticos; NÃO são probabilidade calibrada nem taxa histórica de acerto.',
    'Fatores de confiabilidade combinam confiança interna e qualidade de dados de cada motor; famílias limitam redundância (ex.: RSI+Momentum+MACD).',
    'Resultado legado permanece intacto e é considerado como voto/gate de segurança (NO_TRADE).',
  ]

  const explanation = action === 'WAIT'
    ? `Consenso multi-motor em WAIT/abstenção (direção ${direction}, score ${score}). Motivos: ${abstentionReasons.slice(0, 3).join(' ')}`
    : `Consenso multi-motor ${action} (${direction}) com score interno ${score > 0 ? '+' : ''}${score} e confiança interna ${confidenceInternal}/100 (NÃO é probabilidade). ${alignedFamilies.length} família(s) alinhada(s): ${alignedFamilies.join(', ')}; concordância ${(agreement * 100).toFixed(0)}%; oposição ${(oppositionShare * 100).toFixed(0)}%.`

  const data: MultiEngineConsensusData = {
    direction,
    action,
    score,
    confidenceInternal,
    agreement: round(agreement, 3),
    alignedWeight: round(alignedWeight, 3),
    opposedWeight: round(opposedWeight, 3),
    neutralWeight: round(neutralWeight, 3),
    votes,
    familyScores,
    familyCaps,
    conflicts: conflictList,
    abstentionReasons: uniqStrings(abstentionReasons, 8),
    factorsForUp,
    factorsForDown,
    explanation,
    calibratedProbability: null,
    historicalWinRate: null,
    reliability: {
      level: 'nao_validada',
      notes: reliabilityNotes,
    },
    weightsVersion: CONFIG.version,
    legacyPreserved: true,
  }

  const evidence: EngineOutput<MultiEngineConsensusData>['evidence'] = [
    { label: 'Ação multi-motor', value: `${action} (${direction}) · score interno ${score > 0 ? '+' : ''}${score}` },
    { label: 'Confiança interna', value: `${confidenceInternal}/100 (heurística, não calibrada)` },
    { label: 'Concordância / oposição', value: `${(agreement * 100).toFixed(0)}% / ${(oppositionShare * 100).toFixed(0)}%` },
    { label: 'Famílias alinhadas', value: alignedFamilies.length > 0 ? alignedFamilies.join(', ') : 'nenhuma' },
    { label: 'Legado preservado', value: legacy.present ? `${legacy.direction ?? 'N/D'} · ${legacy.blocked ? 'bloqueado' : 'não bloqueado'}` : 'ausente' },
    ...(data.abstentionReasons.length > 0 ? [{ label: 'Abstenção', value: data.abstentionReasons[0] }] : []),
  ]

  const warnings = uniqStrings([
    ...data.abstentionReasons.slice(0, 3).map((r) => `WAIT: ${r}`),
    ...(data.conflicts.length > 0 ? [data.conflicts[0]] : []),
    'Probabilidade calibrada e taxa histórica permanecem nulas (nenhum modelo validado).',
  ], 6)

  const status: EngineOutput<MultiEngineConsensusData>['status'] =
    included.length === 0 ? 'insufficient_data' : action === 'WAIT' ? 'partial' : data.conflicts.length > 1 ? 'partial' : 'success'

  const output: EngineOutput<MultiEngineConsensusData> = {
    status,
    data,
    bias: direction,
    biasScore: action === 'WAIT' ? 0 : score,
    confidence: confidenceInternal,
    dataQuality: Math.round(clamp(weightedQuality, 0, 100)),
    usedData: ['votos dos motores', 'resultado legado', 'qualidade da imagem', 'pesos/tetos por família'],
    unavailableData: ['probabilidade calibrada (nenhum modelo validado)', 'taxa histórica de acerto'],
    limitations: [
      'Consenso multi-motor é uma camada adicional consultiva; não altera o resultado legado nem garante acerto.',
      'Probabilidades calibradas e win rate histórico são nulos até validação estatística externa.',
      'Pesos e tetos são heurísticos versionados, não ajustados por backtest validado nesta entrega.',
    ],
    warnings,
    evidence,
  }
  return engineResult('consensus', startedAt, output)
}
