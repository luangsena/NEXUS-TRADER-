/**
 * Contratos do subsistema multi-motor NEXUS TRADER.
 *
 * Regras de honestidade embutidas nos tipos:
 * - `confidence` / `confidenceInternal` / `biasScore` são heurísticos internos, NÃO probabilidades.
 * - `calibratedProbability` e `historicalWinRate` só podem ser preenchidos após calibração
 *   estatística externa validada; o multi-motor atual os mantém `null`.
 * - Motores podem retornar `insufficient_data`, `unavailable`, `error` ou `timeout`.
 */
import type {
  AnalysisResult,
  Candle,
  ChartExtraction,
  Direction,
  Timeframe,
  VisualIndicatorRecognition,
} from '../engine/types'

export const MULTI_ENGINE_MODEL_VERSION = '1.0.0-multi-motor-m1'
export const MULTI_ENGINE_CONFIG_VERSION = 'm1-2026.12-v1'

export type EngineStatus =
  | 'success'
  | 'partial'
  | 'insufficient_data'
  | 'unavailable'
  | 'error'
  | 'timeout'

/** Direção normalizada (independente de CALL/PUT do contrato legado). */
export type BiasDirection = 'bullish' | 'bearish' | 'neutral' | 'no_edge'

export type EngineId =
  | 'imageQuality'
  | 'candlesticks'
  | 'trendRegime'
  | 'priceAction'
  | 'supportResistance'
  | 'chartPatterns'
  | 'indicators'
  | 'movingAverages'
  | 'volume'
  | 'reversalExhaustion'
  | 'strategies'
  | 'volatilityRisk'
  | 'nextM1'
  | 'consensus'

export interface EngineEvidence {
  label: string
  value: string
  detail?: string
}

export interface EngineMeta {
  engineId: EngineId
  engineName: string
  engineVersion: string
  status: EngineStatus
  durationMs: number
  /** 0-100: qualidade/completude dos dados efetivamente usados. */
  dataQuality: number
  usedData: string[]
  unavailableData: string[]
  limitations: string[]
  warnings: string[]
  evidence: EngineEvidence[]
  /** Viés normalizado; `no_edge` significa abstenção. */
  bias: BiasDirection
  /** -100..+100 (positivo = alta). Heurístico interno. */
  biasScore: number
  /** 0-100: convicção interna heurística; NÃO é probabilidade de acerto. */
  confidence: number
  /** Mensagem de erro quando status=error/timeout. */
  error?: string
}

export interface EngineResult<T> extends EngineMeta {
  data: T | null
}

export interface EngineOutput<T> {
  status: EngineStatus
  data: T | null
  bias: BiasDirection
  biasScore: number
  confidence: number
  dataQuality: number
  usedData: string[]
  unavailableData?: string[]
  limitations?: string[]
  warnings?: string[]
  evidence?: EngineEvidence[]
  error?: string
}

// ---------------------------------------------------------------------------
// Qualidade da imagem e extração
// ---------------------------------------------------------------------------

export interface ImagePixelMetrics {
  width: number
  height: number
  sampledPixels: number
  /** Luminância média (0-255). */
  brightness: number
  /** Desvio padrão da luminância (0-255). */
  contrast: number
  /** 0-100: nitidez/energia de bordas (proxy mensurável). */
  sharpnessScore: number
  /** 0-100: ruído/alta frequência (proxy; quanto maior, mais ruído). */
  noiseScore: number
  /** Fração de pixels escuros (lum < 45). */
  darkFraction: number
  /** Fração de pixels claros (lum > 210). */
  brightFraction: number
  /** 0-100: energia média de alta frequência (0-255). */
  hfEnergy: number
  /** 0-1: fração de pixels com cor significante. */
  colorFraction: number
  computedAt: string
}

export type ImageQualityGrade = 'Excelente' | 'Boa' | 'Limitada' | 'Insuficiente'

export interface VisibleChartArea {
  x: number
  y: number
  width: number
  height: number
}

export interface ImageQualityReport {
  imageQualityScore: number
  grade: ImageQualityGrade
  canAnalyze: boolean
  imageWarnings: string[]
  visibleChartArea: VisibleChartArea | null
  estimatedCandleCount: number
  /** 0-100: visibilidade estimada dos candles. */
  candleVisibility: number
  candleVisibilityLabel: 'boa' | 'parcial' | 'ruim' | 'desconhecida'
  priceAxisVisibility: 'estimada' | 'nao_legivel_sem_ocr' | 'desconhecida'
  timeAxisVisibility: 'parcial' | 'nao_legivel_sem_ocr' | 'desconhecida'
  extractionLimitations: string[]
  metrics: ImagePixelMetrics | null
  extractionMethod: 'pixel-geometry' | 'precomputed'
  calibrationStatus: 'pixel-normalized' | 'axis-estimated'
  detectedFormingCandle: boolean
  candleCount: number
  resolution: { width: number; height: number }
  notes: string[]
}

// ---------------------------------------------------------------------------
// Candlesticks
// ---------------------------------------------------------------------------

export type CandlestickPatternType =
  | 'reversal_bullish'
  | 'reversal_bearish'
  | 'continuation_bullish'
  | 'continuation_bearish'
  | 'indecision'
  | 'gap'
  | 'other'

export interface CandlestickPatternFinding {
  id: string
  patternName: string
  patternNamePt: string
  patternType: CandlestickPatternType
  direction: Direction
  directionBias: BiasDirection
  candleIndexes: number[]
  candleCount: number
  context: string
  geometricEvidence: string
  confirmationStatus: 'confirmed' | 'provisional'
  invalidationConditions: string
  strengthScore: number
  qualityTier: 'A' | 'B' | 'C'
  score: number
  reliabilityInternal: number
  limitations: string[]
  location: {
    nearSupport?: boolean
    nearResistance?: boolean
    inSupplyZone?: boolean
    inDemandZone?: boolean
  }
}

export interface CandlestickEngineData {
  findings: CandlestickPatternFinding[]
  totalDetected: number
  confirmedCount: number
  provisionalCount: number
  netDirection: BiasDirection
  netScore: number
  correlatedWarning: string
  usedCandleCount: number
}

// ---------------------------------------------------------------------------
// Tendência / regime
// ---------------------------------------------------------------------------

export type DominantTrend = 'ALTA' | 'BAIXA' | 'LATERAL' | 'INDEFINIDA'

export interface SwingSummary {
  index: number
  price: number
  type: 'high' | 'low'
  label: string
}

export interface TrendEngineData {
  dominantTrend: DominantTrend
  recentTrend: DominantTrend
  marketRegime: string
  regimeLabel: string
  regimeAvoid: boolean
  regimeChopStrong: boolean
  trendStrength: number
  structureTrend: 'ALTA' | 'BAIXA' | 'LATERAL'
  structureScore: number
  legacyTrendLabel: string
  legacyTrendDirection: Direction
  marketCondition: string
  adx14: number | null
  atrPct: number | null
  swings: SwingSummary[]
  bos: Array<{ index: number; kind: string; direction: Direction; price: number; detail: string }>
  choch: Array<{ index: number; kind: string; direction: Direction; price: number; detail: string }>
  regimeReasons: string[]
  summary: string
}

// ---------------------------------------------------------------------------
// Price action
// ---------------------------------------------------------------------------

export interface PriceActionEvent {
  type:
    | 'impulso_comprador'
    | 'impulso_vendedor'
    | 'correcao_alta'
    | 'correcao_baixa'
    | 'pullback'
    | 'rompimento_alta'
    | 'rompimento_baixa'
    | 'falso_rompimento'
    | 'varredura_liquidez'
    | 'rejeicao_suporte'
    | 'rejeicao_resistencia'
    | 'compressao'
    | 'expansao'
    | 'falha_continuidade'
  index: number
  direction: BiasDirection
  strength: number
  detail: string
}

export interface PriceActionEngineData {
  events: PriceActionEvent[]
  impulses: PriceActionEvent[]
  sweeps: Array<{ index: number; side: 'high' | 'low'; reclaim: boolean; direction: Direction; detail: string }>
  breaks: Array<{ index: number; kind: string; direction: Direction; price: number; detail: string }>
  rejection: { side: 'support' | 'resistance' | null; detail: string }
  compression: boolean
  expansion: boolean
  legacyDirection: Direction
  legacyConfidence: number
  legacySummary: string
  scoreNet: number
}

// ---------------------------------------------------------------------------
// Suporte / resistência e zonas
// ---------------------------------------------------------------------------

export interface LevelZone {
  kind: 'support' | 'resistance'
  price: number
  top: number
  bottom: number
  touches: number
  strength: number
  lastTouchIndex: number
  distance: number
  distanceInAtr: number | null
  detail: string
}

export interface SupplyDemandZoneSummary {
  kind: 'supply' | 'demand'
  top: number
  bottom: number
  index: number
  strength: number
  detail: string
}

export interface SupportResistanceEngineData {
  supportZones: LevelZone[]
  resistanceZones: LevelZone[]
  nearestSupport: LevelZone | null
  nearestResistance: LevelZone | null
  supplyZones: SupplyDemandZoneSummary[]
  demandZones: SupplyDemandZoneSummary[]
  trendlines: Array<{ kind: string; direction: Direction; touches: number; slope: number; valueAtLast: number; broken: boolean; detail: string }>
  channels: Array<{ kind: string; direction: Direction; detail: string }>
  fibonacci: { swingHigh: number; swingLow: number; retracement: number; zone: string; levels: Record<string, number> } | null
  measuredMove: { direction: Direction; target: number; detail: string } | null
  breakoutRisk: 'baixo' | 'moderado' | 'alto'
  notes: string[]
}

// ---------------------------------------------------------------------------
// Padrões gráficos
// ---------------------------------------------------------------------------

export interface ChartPatternFinding {
  id: string
  patternName: string
  patternNamePt: string
  family:
    | 'reversal'
    | 'continuation'
    | 'bilateral'
    | 'triangle'
    | 'wedge'
    | 'flag_pennant'
    | 'channel_rectangle'
    | 'rounding'
    | 'cup_handle'
    | 'head_shoulders'
    | 'other'
  directionBias: BiasDirection
  patternType: 'reversal' | 'continuation' | 'bilateral'
  confirmed: boolean
  confirmationStatus: 'confirmed' | 'forming'
  candleIndexes: number[]
  geometry: string
  necklineOrBreakout: number | null
  invalidation: string
  strengthScore: number
  source: 'legacy' | 'geometry'
  limitations: string[]
}

export interface ChartPatternEngineData {
  patterns: ChartPatternFinding[]
  confirmedPatterns: ChartPatternFinding[]
  formingPatterns: ChartPatternFinding[]
  supportResistance: { support: number | null; resistance: number | null }
  netDirection: BiasDirection
  netScore: number
  limitations: string[]
}

// ---------------------------------------------------------------------------
// Indicadores técnicos
// ---------------------------------------------------------------------------

export type IndicatorSignal = 'bullish' | 'bearish' | 'neutral' | 'indisponivel'

export interface IndicatorReading {
  id: string
  name: string
  value: number | null
  previous: number | null
  available: boolean
  zone: string
  signal: IndicatorSignal
  strength: number
  group: 'trend' | 'momentum' | 'volatility' | 'volume' | 'oscillator'
  formula: string
  limitations: string[]
}

export interface IndicatorData {
  readings: IndicatorReading[]
  rsi14: number | null
  rsi7: number | null
  macd: { line: number | null; signal: number | null; histogram: number | null; prevHistogram: number | null }
  bollinger: { upper: number | null; middle: number | null; lower: number | null; bandwidth: number | null; percentB: number | null; period: number; stdDev: number }
  atr14: number | null
  atrPct: number | null
  adx14: number | null
  stochastic: { k: number | null; d: number | null; zone: string }
  cci20: number | null
  williamsR: number | null
  momentum10: number | null
  roc5: number | null
  vwap: number | null
  obv: number | null
  volumeAvailable: boolean
  confluenceScore: number
  groupedBias: { trend: number; momentum: number; oscillator: number; volatility: number; volume: number }
  redundancyNotes: string[]
  summary: string
}

// ---------------------------------------------------------------------------
// Médias móveis
// ---------------------------------------------------------------------------

export interface MovingAverageRow {
  id: string
  type: 'SMA' | 'EMA'
  period: number
  value: number | null
  previous: number | null
  slope: number | null
  slopeDirection: 'up' | 'down' | 'flat' | 'unknown'
  priceRelation: 'above' | 'below' | 'equal' | 'unknown'
  available: boolean
}

export interface VisualMovingAverageLine {
  name: string
  indicator: string
  status: string
  quality: number
  legendText: string | null
  notes: string[]
}

export interface MovingAverageAnalysisData {
  rows: MovingAverageRow[]
  alignment: {
    priceAboveEma20: boolean | null
    priceAboveEma50: boolean | null
    priceAboveEma100: boolean | null
    ema20AboveEma50: boolean | null
    ema50AboveEma100: boolean | null
    order: 'bullish' | 'bearish' | 'mixed' | 'unknown'
  }
  crosses: Array<{ pair: string; type: 'bullish' | 'bearish'; barsAgo: number; reliability: 'normal' | 'baixa_em_lateral' }>
  visualLines: VisualMovingAverageLine[]
  legendEntries: Array<{ text: string; indicator: string; confidence: number; source: string }>
  slopeSummary: string
  summary: string
}

// ---------------------------------------------------------------------------
// Volume
// ---------------------------------------------------------------------------

export interface VolumeEngineData {
  available: boolean
  source: 'provided' | 'none'
  barsAnalyzed: number
  lastVolume: number | null
  averageVolume20: number | null
  relativeVolume: number | null
  volumeTrend: 'crescente' | 'decrescente' | 'estavel' | 'desconhecida'
  spikes: Array<{ index: number; ratio: number; direction: Direction }>
  upDownVolumeRatio: number | null
  obvSlope: 'crescente' | 'decrescente' | 'estavel' | 'desconhecida'
  priceVolumeDivergence: string | null
  accumulationDistribution: 'acumulacao' | 'distribuicao' | 'indefinido'
  visualDetection: { detected: boolean; barsDetected: number; dominantColor: string; status: string }
  notes: string[]
}

// ---------------------------------------------------------------------------
// Reversão / exaustão / continuação
// ---------------------------------------------------------------------------

export type ReversalScenario =
  | 'reversao_alta'
  | 'reversao_baixa'
  | 'continuacao_alta'
  | 'continuacao_baixa'
  | 'exaustao_compradora'
  | 'exaustao_vendedora'
  | 'indecisao'
  | 'sem_vantagem'

export interface ReversalEngineData {
  scenario: ReversalScenario
  reversalUpScore: number
  reversalDownScore: number
  continuationUpScore: number
  continuationDownScore: number
  exhaustionBuyersScore: number
  exhaustionSellersScore: number
  indecisionScore: number
  evidenceForReversalUp: string[]
  evidenceForReversalDown: string[]
  evidenceForContinuationUp: string[]
  evidenceForContinuationDown: string[]
  singlePatternOnly: boolean
  fadeTier: string
  fadeDirection: Direction
  summary: string
}

// ---------------------------------------------------------------------------
// Estratégias
// ---------------------------------------------------------------------------

export interface StrategyEvaluation {
  id: string
  label: string
  category: string
  direction: Direction
  bias: BiasDirection
  active: boolean
  strength: number
  weight: number
  contribution: number
  detail: string
  invalidation: string
}

export interface StrategyEngineData {
  strategies: StrategyEvaluation[]
  activeStrategies: number
  consensusDirection: Direction
  consensusScore: number
  consensusConfidence: number
  agreement: number
  fadeTier: string
  fadeDirection: Direction
  fadeScore: number
  fadeOverride: boolean
  fadeReasons: string[]
  waitGate: boolean
  waitReasons: string[]
  reasons: string[]
  limitations: string[]
}

// ---------------------------------------------------------------------------
// Volatilidade e risco
// ---------------------------------------------------------------------------

export interface VolatilityRiskData {
  atr14: number | null
  atrPct: number | null
  realizedVolatility: number | null
  bollingerBandwidth: number | null
  rangeExpansion: number | null
  volatilityState: 'alta' | 'normal' | 'baixa' | 'indefinida'
  riskLevel: 'baixo' | 'moderado' | 'alto' | 'extremo'
  riskNotes: string[]
  confidenceCap: number | null
  suggestedCaution: boolean
}

// ---------------------------------------------------------------------------
// Previsão M1
// ---------------------------------------------------------------------------

export interface NextM1Component {
  id: string
  label: string
  weight: number
  available: boolean
  score: number
  contribution: number
  reasons: string[]
}

export interface NextM1PredictionData {
  predictedDirection: 'bullish' | 'bearish' | 'neutral' | 'no_edge'
  legacyDirection: Direction
  /** Probabilidades internas NÃO calibradas (0-1); null quando abstido. */
  probabilityUp: number | null
  probabilityDown: number | null
  probabilityNeutral: number | null
  calibrationStatus: 'uncalibrated_heuristic'
  probabilityNote: string
  confidenceScore: number
  score: number
  components: NextM1Component[]
  evidenceForUp: string[]
  evidenceForDown: string[]
  conflictingEvidence: string[]
  marketRegime: string
  nearbyLevels: {
    support: { price: number; distance: number; distanceInAtr: number | null } | null
    resistance: { price: number; distance: number; distanceInAtr: number | null } | null
  }
  volatilityState: string
  dataQuality: number
  reasonsForAbstention: string[]
  expectedHorizon: 'próximo candle M1'
  targetDefinition: string
  formingCandlePresent: boolean
  evaluationBasis: string
  modelVersion: string
}

// ---------------------------------------------------------------------------
// Consenso multi-motor
// ---------------------------------------------------------------------------

export interface ConsensusVote {
  source: string
  family: string
  direction: BiasDirection
  rawBiasScore: number
  confidence: number
  dataQuality: number
  status: EngineStatus
  weight: number
  signedContribution: number
  cappedContribution: number
  included: boolean
  note: string
}

export interface MultiEngineConsensusData {
  direction: BiasDirection
  action: 'CALL' | 'PUT' | 'WAIT'
  score: number
  confidenceInternal: number
  agreement: number
  alignedWeight: number
  opposedWeight: number
  neutralWeight: number
  votes: ConsensusVote[]
  familyScores: Record<string, number>
  familyCaps: Record<string, number>
  conflicts: string[]
  abstentionReasons: string[]
  factorsForUp: string[]
  factorsForDown: string[]
  explanation: string
  calibratedProbability: null
  historicalWinRate: null
  reliability: { level: 'nao_validada' | 'baixa' | 'moderada'; notes: string[] }
  weightsVersion: string
  legacyPreserved: boolean
}

export interface LegacyEngineSummary {
  present: boolean
  engineVersion: string | null
  schemaVersion: string | null
  signal: string | null
  direction: Direction | null
  consensusDirection: Direction | null
  setupQuality: number | null
  blocked: boolean
  blockReasons: string[]
  nextCandleDirection: Direction | null
  nextCandleBias: Direction | null
  nextCandleConfidence: number | null
  nextCandleTriggerStatus: string | null
  dataIntegrityAction: string | null
  summary: string
}

// ---------------------------------------------------------------------------
// Resultado consolidado
// ---------------------------------------------------------------------------

export interface MarketOverview {
  lastClose: number | null
  lastClosedCandleIndex: number | null
  formingCandleIndex: number | null
  candleCount: number
  closedCandleCount: number
  timeframe: Timeframe
  priceScale: 'pixel-normalized' | 'axis-estimated'
  change5: number | null
  change20: number | null
  change5InAtr: number | null
  support: number | null
  resistance: number | null
  trendLabel: string
  regimeLabel: string
  volatilityState: string
  volumeAvailable: boolean
}

export interface MultiEngineInput {
  extraction: ChartExtraction
  candles?: Candle[]
  visualRecognition?: VisualIndicatorRecognition | null
  realVolumes?: number[]
  legacyResult?: AnalysisResult | null
  analysisTime?: Date
  timeoutMs?: number
}

export interface MultiEngineAnalysis {
  analysisId: string
  generatedAt: string
  modelVersion: string
  configVersion: string
  timeframe: Timeframe
  imageQuality: EngineResult<ImageQualityReport>
  extractionSummary: {
    candleCount: number
    closedCandleCount: number
    formingCandleIndex: number | null
    scale: 'pixel-normalized' | 'axis-estimated'
    chartAreaFound: boolean
    notes: string[]
  }
  legacyEngineResult: LegacyEngineSummary
  marketOverview: MarketOverview
  dominantTrend: DominantTrend
  recentTrend: DominantTrend
  marketRegime: string
  candlestickPatterns: EngineResult<CandlestickEngineData>
  chartPatterns: EngineResult<ChartPatternEngineData>
  supportZones: LevelZone[]
  resistanceZones: LevelZone[]
  movingAverageAnalysis: EngineResult<MovingAverageAnalysisData>
  indicatorAnalysis: EngineResult<IndicatorData>
  volumeAnalysis: EngineResult<VolumeEngineData>
  priceActionAnalysis: EngineResult<PriceActionEngineData>
  reversalOrContinuation: EngineResult<ReversalEngineData>
  strategies: EngineResult<StrategyEngineData>
  volatilityRisk: EngineResult<VolatilityRiskData>
  trendAnalysis: EngineResult<TrendEngineData>
  supportResistance: EngineResult<SupportResistanceEngineData>
  nextM1Prediction: EngineResult<NextM1PredictionData>
  consensus: EngineResult<MultiEngineConsensusData>
  enginesResults: Record<string, EngineResult<unknown>>
  engineStatuses: Array<{
    engineId: EngineId
    status: EngineStatus
    durationMs: number
    dataQuality: number
    bias: BiasDirection
    error?: string
  }>
  confidence: number
  confidenceNote: string
  limitations: string[]
  warnings: string[]
  calibratedProbability: null
  historicalWinRate: null
}
