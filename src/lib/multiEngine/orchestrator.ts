import type {
  AnalysisResult,
  Candle,
  ChartExtraction,
  Timeframe,
  VisualIndicatorRecognition,
} from '../engine/types'
import { CONFIG } from './config'
import { buildSharedContext, type SharedContext } from './sharedContext'
import { analyzeImageQuality } from './imageQuality'
import { analyzeCandlesticksEngine } from './candlestickEngine'
import { analyzeTrendEngine } from './trendEngine'
import { analyzePriceActionEngine } from './priceActionEngine'
import { analyzeSupportResistanceEngine } from './supportResistanceEngine'
import { analyzeChartPatternEngine } from './chartPatternEngine'
import { analyzeIndicatorsEngine } from './indicatorEngine'
import { analyzeMovingAveragesEngine } from './movingAverageEngine'
import { analyzeVolumeEngine } from './volumeEngine'
import { analyzeReversalEngine } from './reversalEngine'
import { analyzeStrategiesEngine } from './strategyEngine'
import { analyzeVolatilityRiskEngine } from './volatilityRiskEngine'
import { analyzeNextM1Engine } from './nextM1Engine'
import { analyzeConsensusEngine, buildLegacyEngineSummary } from './consensusEngine'
import type {
  CandlestickEngineData,
  ChartPatternEngineData,
  EngineId,
  EngineResult,
  EngineStatus,
  ImageQualityReport,
  IndicatorData,
  MovingAverageAnalysisData,
  MultiEngineAnalysis,
  MultiEngineInput,
  NextM1PredictionData,
  PriceActionEngineData,
  ReversalEngineData,
  StrategyEngineData,
  SupportResistanceEngineData,
  TrendEngineData,
  VolatilityRiskData,
  VolumeEngineData,
} from './types'
import { MULTI_ENGINE_MODEL_VERSION } from './types'
import {
  engineResultFromUnknown,
  failedEngineResult,
  makeAnalysisId,
  runWithTimeout,
  safePctChange,
  uniqStrings,
} from './utils'

export type EngineRunner = (ctx: SharedContext) => EngineResult<unknown> | Promise<EngineResult<unknown>>

export interface MultiEngineRunOptions {
  /** Timeout padrão por motor (ms). */
  timeoutMs?: number
  /** Timeout específico por motor (ms). */
  engineTimeoutMs?: Partial<Record<EngineId, number>>
  /** Injeção para testes de resiliência (erro/timeout isolado). */
  overrides?: Partial<Record<EngineId, EngineRunner>>
}

let analysisCounter = 0

async function runEngine<T>(
  engineId: EngineId,
  ctx: SharedContext,
  fn: (ctx: SharedContext) => EngineResult<T>,
  options: MultiEngineRunOptions,
  override?: EngineRunner,
): Promise<EngineResult<T>> {
  const startedAt = Date.now()
  const timeoutMs = options.engineTimeoutMs?.[engineId] ?? options.timeoutMs ?? CONFIG.defaultTimeoutMs
  try {
    const runner = override ?? (fn as unknown as EngineRunner)
    const res = await runWithTimeout(() => runner(ctx), timeoutMs, CONFIG.engineNames[engineId])
    if (!res || typeof res !== 'object' || typeof (res as any).status !== 'string' || typeof (res as any).engineId !== 'string') {
      throw new Error('Motor retornou resultado inválido.')
    }
    return res as EngineResult<T>
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const isTimeout = (err && typeof err === 'object' && (err as any).name === 'TimeoutError') || /excedeu o tempo limite/i.test(message)
    const status: Extract<EngineStatus, 'error' | 'timeout'> = isTimeout ? 'timeout' : 'error'
    const fallback = failedEngineResult<T>(engineId, startedAt, status, `${isTimeout ? 'Timeout' : 'Erro'}: ${message}`, 0)
    return fallback
  }
}

function extractionSummaryOf(ctx: SharedContext): MultiEngineAnalysis['extractionSummary'] {
  return {
    candleCount: ctx.allCandles.length,
    closedCandleCount: ctx.closedCount,
    formingCandleIndex: ctx.formingCandle ? ctx.formingCandle.index : null,
    scale: ctx.extraction.scale,
    chartAreaFound: !!ctx.extraction.chartArea,
    notes: uniqStrings([
      ...(ctx.extraction.notes || []),
      ...ctx.volumesNotes,
      ...(ctx.formingCandle ? ['Candle em formação identificado e excluído da série de decisão.'] : ['Nenhum candle em formação identificado; todos os candles visíveis tratados como fechados.']),
    ], 12),
  }
}

function marketOverviewOf(ctx: SharedContext, inputs: {
  trend: EngineResult<TrendEngineData>
  supportResistance: EngineResult<SupportResistanceEngineData>
  volatilityRisk: EngineResult<VolatilityRiskData>
  volume: EngineResult<VolumeEngineData>
}): MultiEngineAnalysis['marketOverview'] {
  const closes = ctx.derived.closes
  const n = closes.length
  const last = n > 0 ? closes[n - 1] : null
  const c5 = n >= 6 ? closes[n - 6] : null
  const c20 = n >= 21 ? closes[n - 21] : null
  const change5 = last !== null && c5 !== null ? safePctChange(last, c5) : null
  const change20 = last !== null && c20 !== null ? safePctChange(last, c20) : null
  const change5InAtr = last !== null && c5 !== null && ctx.averageRange > 0 ? (last - c5) / ctx.averageRange : null
  const sr = inputs.supportResistance.data
  const support = sr?.nearestSupport?.price ?? ctx.structure?.support ?? null
  const resistance = sr?.nearestResistance?.price ?? ctx.structure?.resistance ?? null
  const lastClosed = ctx.lastClosed
  return {
    lastClose: last,
    lastClosedCandleIndex: lastClosed ? lastClosed.index : null,
    formingCandleIndex: ctx.formingCandle ? ctx.formingCandle.index : null,
    candleCount: ctx.allCandles.length,
    closedCandleCount: ctx.closedCount,
    timeframe: ctx.timeframe,
    priceScale: ctx.extraction.scale,
    change5: change5 === null ? null : Math.round(change5 * 100) / 100,
    change20: change20 === null ? null : Math.round(change20 * 100) / 100,
    change5InAtr: change5InAtr === null ? null : Math.round(change5InAtr * 100) / 100,
    support: support === null ? null : Math.round(support * 1e8) / 1e8,
    resistance: resistance === null ? null : Math.round(resistance * 1e8) / 1e8,
    trendLabel: inputs.trend.data?.dominantTrend ?? 'INDEFINIDA',
    regimeLabel: inputs.trend.data?.regimeLabel ?? String((ctx.regime?.result.meta as any)?.regimeLabel ?? 'Regime não classificado'),
    volatilityState: inputs.volatilityRisk.data?.volatilityState ?? 'indefinida',
    volumeAvailable: !!inputs.volume.data?.available,
  }
}

/**
 * Orquestrador multi-motor: contexto compartilhado -> motores independentes em paralelo
 * (com timeout/isolamento) -> previsão M1 -> consenso multi-motor. O resultado legado
 * nunca é alterado; esta camada é apenas anexada a `AnalysisResult.multiEngine`.
 */
export async function runMultiEngineAnalysis(
  input: MultiEngineInput,
  runOptions: MultiEngineRunOptions = {},
): Promise<MultiEngineAnalysis> {
  const analysisTime = input.analysisTime ?? new Date()
  const ctx = buildSharedContext({ ...input, analysisTime })
  const overrides = runOptions.overrides ?? {}
  const run = <T>(id: EngineId, fn: (c: SharedContext) => EngineResult<T>) =>
    runEngine<T>(id, ctx, fn, runOptions, overrides[id])

  // Motores independentes executam em paralelo (Promise.allSettled + isolamento por motor).
  const [
    imageQuality,
    candlesticks,
    trendRegime,
    priceAction,
    supportResistance,
    chartPatterns,
    indicators,
    movingAverages,
    volume,
    reversalExhaustion,
    strategies,
    volatilityRisk,
  ] = await Promise.all([
    run('imageQuality', (c) => analyzeImageQuality({ extraction: c.extraction, pixelMetrics: c.pixelMetrics })),
    run('candlesticks', analyzeCandlesticksEngine),
    run('trendRegime', analyzeTrendEngine),
    run('priceAction', analyzePriceActionEngine),
    run('supportResistance', analyzeSupportResistanceEngine),
    run('chartPatterns', analyzeChartPatternEngine),
    run('indicators', analyzeIndicatorsEngine),
    run('movingAverages', analyzeMovingAveragesEngine),
    run('volume', analyzeVolumeEngine),
    run('reversalExhaustion', analyzeReversalEngine),
    run('strategies', analyzeStrategiesEngine),
    run('volatilityRisk', analyzeVolatilityRiskEngine),
  ])

  const engineInputs = {
    imageQuality,
    candlesticks,
    trendRegime,
    priceAction,
    supportResistance,
    chartPatterns,
    indicators,
    movingAverages,
    volume,
    reversalExhaustion,
    strategies,
    volatilityRisk,
  }

  const nextM1 = await run('nextM1', (c) => analyzeNextM1Engine(c, engineInputs))

  const consensus = await run('consensus', (c) => analyzeConsensusEngine(c, { ...engineInputs, nextM1 }))

  const allResults: Array<[EngineId, EngineResult<unknown>]> = [
    ['imageQuality', imageQuality],
    ['candlesticks', candlesticks],
    ['trendRegime', trendRegime],
    ['priceAction', priceAction],
    ['supportResistance', supportResistance],
    ['chartPatterns', chartPatterns],
    ['indicators', indicators],
    ['movingAverages', movingAverages],
    ['volume', volume],
    ['reversalExhaustion', reversalExhaustion],
    ['strategies', strategies],
    ['volatilityRisk', volatilityRisk],
    ['nextM1', nextM1],
    ['consensus', consensus],
  ]

  const enginesResults: Record<string, EngineResult<unknown>> = {}
  for (const [id, res] of allResults) enginesResults[id] = res

  const engineStatuses = allResults.map(([id, res]) => ({
    engineId: id,
    status: res.status,
    durationMs: res.durationMs,
    dataQuality: res.dataQuality,
    bias: res.bias,
    ...(res.error ? { error: res.error } : {}),
  }))

  const failures = allResults.filter(([, r]) => r.status === 'error' || r.status === 'timeout')
  const warnings = uniqStrings([
    ...allResults.flatMap(([, r]) => r.warnings || []),
    ...failures.map(([id, r]) => `Motor ${id}: ${r.status} — ${r.error ?? r.limitations[0] ?? 'falha isolada'}`),
    ...(ctx.formingCandle ? ['Candle em formação presente: leituras do candle atual são provisórias e ele foi excluído da decisão dos novos motores.'] : []),
    ...(ctx.extraction.timeframe === 'UNKNOWN' ? ['Timeframe não identificado na extração: confiança reduzida.'] : []),
  ], 24)

  const limitations = uniqStrings([
    'Camada multi-motor adicional e consultiva; não altera direção/consenso legados nem garante resultados.',
    'Sem OCR/feed ao vivo: eixos, segundos restantes e preços absolutos não são lidos; escala em pixels normalizada.',
    'Confiança/score são heurísticos internos; probabilidade calibrada e win rate histórico permanecem nulos.',
    'Previsão M1 é para o próximo candle M1 com base nos candles fechados visíveis; não há validação estatística out-of-sample nesta entrega.',
    ...(failures.length > 0 ? [`${failures.length} motor(es) falharam ou expiraram; resultado agregado mantido com degradação explícita.`] : []),
  ], 12)

  const generatedAt = analysisTime.toISOString()
  const seed = `${analysisTime.getTime()}:${ctx.extraction.imageWidth}x${ctx.extraction.imageHeight}:${ctx.allCandles.length}:${ctx.timeframe}:${ctx.lastClosed?.close ?? 'na'}:${++analysisCounter}`
  const analysisId = makeAnalysisId(analysisTime, seed)

  const analysis: MultiEngineAnalysis = {
    analysisId,
    generatedAt,
    modelVersion: MULTI_ENGINE_MODEL_VERSION,
    configVersion: CONFIG.version,
    timeframe: ctx.timeframe,
    imageQuality,
    extractionSummary: extractionSummaryOf(ctx),
    legacyEngineResult: buildLegacyEngineSummary(ctx),
    marketOverview: marketOverviewOf(ctx, { trend: trendRegime, supportResistance, volatilityRisk, volume }),
    dominantTrend: trendRegime.data?.dominantTrend ?? 'INDEFINIDA',
    recentTrend: trendRegime.data?.recentTrend ?? 'INDEFINIDA',
    marketRegime: trendRegime.data?.marketRegime ?? 'INDISPONÍVEL',
    candlestickPatterns: candlesticks,
    chartPatterns,
    supportZones: supportResistance.data?.supportZones ?? [],
    resistanceZones: supportResistance.data?.resistanceZones ?? [],
    movingAverageAnalysis: movingAverages,
    indicatorAnalysis: indicators,
    volumeAnalysis: volume,
    priceActionAnalysis: priceAction,
    reversalOrContinuation: reversalExhaustion,
    strategies,
    volatilityRisk,
    trendAnalysis: trendRegime,
    supportResistance,
    nextM1Prediction: nextM1,
    consensus,
    enginesResults,
    engineStatuses,
    confidence: consensus.confidence,
    confidenceNote: 'Confiança interna heurística do consenso multi-motor (0-100). NÃO é probabilidade calibrada nem taxa histórica de acerto.',
    limitations,
    warnings,
    calibratedProbability: null,
    historicalWinRate: null,
  }
  return analysis
}

/** Wrapper de conveniência para o pipeline principal (evita import circular de tipos). */
export interface MultiEngineAttachInput {
  extraction: ChartExtraction
  candles: Candle[]
  visualRecognition?: VisualIndicatorRecognition | null
  realVolumes?: number[]
  legacyResult: AnalysisResult
  analysisTime?: Date
  timeoutMs?: number
}

export async function attachMultiEngineToResult(input: MultiEngineAttachInput): Promise<MultiEngineAnalysis> {
  return runMultiEngineAnalysis({
    extraction: input.extraction,
    candles: input.candles,
    visualRecognition: input.visualRecognition,
    realVolumes: input.realVolumes,
    legacyResult: input.legacyResult,
    analysisTime: input.analysisTime,
    timeoutMs: input.timeoutMs,
  })
}

// Reexport para uso opcional em testes.
export { engineResultFromUnknown }
export type { SharedContext, Timeframe }
