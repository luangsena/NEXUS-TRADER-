import type {
  AnalysisResult,
  Candle,
  ChartExtraction,
  Timeframe,
  VisualIndicatorRecognition,
} from '../engine/types'
import { buildDerivedSeriesCache, type DerivedSeriesCache } from '../engine/ta'
import { analyzeAdvancedStructure, type AdvancedStructureResult } from '../engine/advancedStructure'
import { analyzeDivergences, type DivergenceResult } from '../engine/divergence'
import { detectEncyclopediaPatterns, type EncyclopediaPatternMatch } from '../engine/candleEncyclopedia'
import { analyzeRegime, type RegimeAnalysis } from '../engine/regime'
import { analyzeTrend, type TrendAnalysis } from '../engine/trend'
import { analyzeStructure, type StructureAnalysis } from '../engine/structure'
import { CONFIG } from './config'
import type { ImagePixelMetrics, MultiEngineInput } from './types'
import { round, uniqStrings } from './utils'

export interface SharedContext {
  analysisTime: Date
  timeframe: Timeframe
  extraction: ChartExtraction
  visualRecognition: VisualIndicatorRecognition | null
  legacyResult: AnalysisResult | null
  /** Série completa recebida (inclui candle em formação, se houver). */
  allCandles: Candle[]
  /** Série usada para decisão: apenas candles fechados. */
  candles: Candle[]
  formingCandle: Candle | null
  formingPosition: number | null
  lastClosed: Candle | null
  closedCount: number
  pixelMetrics: ImagePixelMetrics | null
  /** Volumes reais alinhados aos candles fechados (ou null quando ausentes/inválidos). */
  volumes: number[] | null
  realVolumesProvided: boolean
  volumesNotes: string[]
  derived: DerivedSeriesCache
  advanced: AdvancedStructureResult | null
  divergence: DivergenceResult | null
  encyclopedia: EncyclopediaPatternMatch[]
  regime: RegimeAnalysis | null
  trend: TrendAnalysis | null
  structure: StructureAnalysis | null
  baseDataQuality: number
  averageRange: number
}

function resolveForming(all: Candle[], extraction: ChartExtraction): { position: number | null; candle: Candle | null } {
  const n = all.length
  if (n === 0) return { position: null, candle: null }
  const meta = extraction.visionMeta
  if (meta?.formingCandleDetected) {
    const idx = meta.formingCandleIndex ?? meta.chronology?.currentCandleIndex ?? null
    if (typeof idx === 'number' && Number.isFinite(idx)) {
      let pos = all.findIndex((c) => c.index === idx)
      if (pos < 0 && idx >= 0 && idx < n) pos = Math.floor(idx)
      if (pos >= 0) return { position: pos, candle: all[pos] }
    }
  }
  const last = all[n - 1]
  if (last && last.possiblyForming) return { position: n - 1, candle: last }
  return { position: null, candle: null }
}

function computeBaseDataQuality(input: {
  extraction: ChartExtraction
  closedCount: number
  pixelMetrics: ImagePixelMetrics | null
  volumeProvided: boolean
}): number {
  const { extraction, closedCount, pixelMetrics } = input
  let q = Number.isFinite(extraction.qualityScore) ? extraction.qualityScore : 40
  if (!extraction.ok) q = Math.min(q, 35)
  if (closedCount < CONFIG.minCandlesForAnalysis) q = Math.min(q, 20)
  else if (closedCount < 10) q -= 10
  else if (closedCount < 20) q -= 4
  if (pixelMetrics) {
    if (pixelMetrics.sharpnessScore < 12) q -= 10
    else if (pixelMetrics.sharpnessScore < 25) q -= 4
    if (pixelMetrics.noiseScore > 80) q -= 10
    else if (pixelMetrics.noiseScore > 58) q -= 5
    if (pixelMetrics.contrast < 10) q -= 6
  }
  if (extraction.timeframe === 'UNKNOWN') q -= 4
  return Math.round(Math.max(0, Math.min(100, q)))
}

/**
 * Constrói o contexto compartilhado (extração normalizada + séries fechadas).
 * Engines individuais não alteram este objeto; cada uma produz seu próprio laudo.
 */
export function buildSharedContext(input: MultiEngineInput): SharedContext {
  const extraction = input.extraction
  const allCandles = Array.isArray(input.candles) && input.candles.length > 0
    ? input.candles
    : Array.isArray(extraction.candles) ? extraction.candles : []
  const { position, candle } = resolveForming(allCandles, extraction)
  const closed = position === null ? allCandles : allCandles.filter((_, i) => i !== position)
  const candles = closed.slice()
  const lastClosed = candles.length > 0 ? candles[candles.length - 1] : null
  const timeframe: Timeframe = extraction.timeframe ?? 'UNKNOWN'
  const visual = input.visualRecognition ?? null
  const pixelMetrics = extraction.imageQualityMetrics ?? null
  const notes: string[] = []

  const rawVolumes = input.realVolumes
  let volumes: number[] | null = null
  let realVolumesProvided = false
  if (Array.isArray(rawVolumes) && rawVolumes.length === allCandles.length && rawVolumes.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) {
    realVolumesProvided = true
    volumes = position === null ? rawVolumes.slice() : rawVolumes.filter((_, i) => i !== position)
    notes.push('Volume real fornecido pela fonte (alinhado aos candles fechados).')
  } else if (Array.isArray(rawVolumes) && rawVolumes.length > 0) {
    notes.push('Volume real ignorado: quantidade/valores não correspondem aos candles extraídos.')
  } else {
    notes.push('Volume real não fornecido: motor de volume não estima volume a partir de range (proxy não é usado como volume real).')
  }

  const derived = buildDerivedSeriesCache(candles)
  const enoughForLegacy = candles.length >= CONFIG.minCandlesForAnalysis
  const safeLegacy = <T>(label: string, fallback: T, fn: () => T): T => {
    try {
      return fn()
    } catch (err) {
      notes.push(`Módulo legado ${label} falhou no contexto compartilhado: ${err instanceof Error ? err.message : String(err)}`)
      return fallback
    }
  }
  const regime = enoughForLegacy ? safeLegacy('regime', null, () => analyzeRegime(candles, { timeframe })) : null
  const regimeMeta: any = regime?.result?.meta ?? {}
  const regimeContext = {
    timeframe,
    regimeLabel: String(regimeMeta?.regimeLabel ?? ''),
    regimeAvoid: !!regimeMeta?.avoid,
    regimeChopStrong: !!regimeMeta?.chopStrong,
    adx14: typeof regimeMeta?.adx14 === 'number' ? regimeMeta.adx14 : null,
    atrPct: typeof regimeMeta?.atrPct === 'number' ? regimeMeta.atrPct : null,
  }
  const advanced = enoughForLegacy ? safeLegacy('estrutura avançada', null, () => analyzeAdvancedStructure(candles)) : null
  const divergence = enoughForLegacy ? safeLegacy('divergências', null, () => analyzeDivergences(candles)) : null
  const trend = enoughForLegacy ? safeLegacy('tendência', null, () => analyzeTrend(candles, visual, regimeContext)) : null
  const structure = enoughForLegacy
    ? safeLegacy('estrutura', null, () => analyzeStructure(candles, visual, { scale: extraction.scale, timeframe }))
    : null

  // Contexto para a enciclopédia de candles (localização + tendência anterior).
  const last = lastClosed
  const avgRange = candles.length > 0
    ? candles.slice(-14).reduce((acc, c) => acc + c.range, 0) / Math.min(14, candles.length)
    : 0.0001
  const atr = avgRange > 0 ? avgRange : 0.0001
  let encyclopedia: EncyclopediaPatternMatch[] = []
  if (candles.length >= 1) {
    const nearSupport = !!(advanced?.nearestSupport && last && Math.abs(last.low - advanced.nearestSupport.price) <= atr * 1.1)
    const nearResistance = !!(advanced?.nearestResistance && last && Math.abs(advanced.nearestResistance.price - last.high) <= atr * 1.1)
    const inDemandZone = !!advanced?.supplyDemand?.some((z) => z.kind === 'demand' && last && last.close >= z.bottom && last.close <= z.top)
    const inSupplyZone = !!advanced?.supplyDemand?.some((z) => z.kind === 'supply' && last && last.close >= z.bottom && last.close <= z.top)
    encyclopedia = safeLegacy('enciclopédia de candles', [], () => detectEncyclopediaPatterns(candles, {
      nearSupport,
      nearResistance,
      inDemandZone,
      inSupplyZone,
      trendUp: advanced?.trend === 'ALTA',
      trendDown: advanced?.trend === 'BAIXA',
    }))
  }

  const baseDataQuality = computeBaseDataQuality({
    extraction,
    closedCount: candles.length,
    pixelMetrics,
    volumeProvided: volumes !== null,
  })

  return {
    analysisTime: input.analysisTime ?? new Date(),
    timeframe,
    extraction,
    visualRecognition: visual,
    legacyResult: input.legacyResult ?? null,
    allCandles,
    candles,
    formingCandle: candle,
    formingPosition: position,
    lastClosed,
    closedCount: candles.length,
    pixelMetrics,
    volumes,
    realVolumesProvided,
    volumesNotes: uniqStrings(notes, 10),
    derived,
    advanced,
    divergence,
    encyclopedia,
    regime,
    trend,
    structure,
    baseDataQuality,
    averageRange: round(avgRange, 8),
  }
}
