export type {
  Signal,
  Direction,
  Timeframe,
  SpecialistId,
  SpecialistStatus,
  Evidence,
  SpecialistResult,
  Candle,
  ChartExtraction,
  IndicatorSnapshot,
  ConsensusResult,
  EngineStage,
  AnalysisResult,
  CandlePattern,
  Indicator,
  BacktestStats,
  ChartPlatform,
  ChartPlatformSelection,
  RecognitionMode,
  ColorRecognitionOptions,
  VisualIndicatorRecognition,
  RecognizedIndicatorLine,
  IndicatorRecognitionStatus,
  LegendEntry,
  LegendMap,
  DetectedPanel,
  DataIntegrityReport,
  IntegrityCheck,
  IntegritySeverity,
  IntegrityAction,
  ModuleReadiness,
  DataAnomaly,
  ExtractionFingerprint,
  RiskCategory,
  RiskProfile,
  RiskItem,
  ConfirmationChecklistItem,
  NextCandleScenario,
  NextCandleHorizon,
  NextCandleProjection,
  NextCandleChronology,
  CandleChronologyItem,
  CandleChronologyPattern,
  ConfluenceFactor,
  ConfluenceSummary,
  DiagnosticSnapshot,
  DecisionFamily,
  DecisionFamilyScore,
  DecisionCap,
  DecisionAudit,
  UserContext,
  ExecutionProfile,
  BlockCode,
  CapCode,
  AnalysisSnapshot,
} from './lib/engine/types'

export { RESULT_SCHEMA_VERSION } from './lib/engine/types'

// Tipos dos módulos ampliados (v3.13.0): enciclopédia de padrões, estrutura avançada,
// divergências e ensemble multiestratégia. Exportados para uso opcional por UI/testes.
export type {
  PatternCatalogEntry,
  EncyclopediaCategory,
  EncyclopediaPatternMatch,
  EncyclopediaContext,
} from './lib/engine/candleEncyclopedia'
export type {
  AdvancedStructureResult,
  SwingPoint,
  StructureBreakEvent,
  LiquiditySweep,
  SRZone,
  TrendlineInfo,
  SupplyDemandBox,
} from './lib/engine/advancedStructure'
export type {
  DivergenceResult,
  DivergenceEvent,
  DivergenceKind,
  DivergenceIndicator,
  IndicatorDivergence,
} from './lib/engine/divergence'
export type {
  StrategyEnsembleResult,
  StrategyEnsembleInput,
  EnsembleStrategyVote,
  ExhaustionFeatures,
  FadeTier,
} from './lib/engine/strategyEnsemble'

export type Outcome = 'pending' | 'win' | 'loss'

export interface HistoryEntry {
  id: string
  createdAt: string
  asset: string
  signal: import('./lib/engine/types').Signal
  confidence: number
  trend: string
  support: string
  resistance: string
  riskReward: string
  outcome: Outcome
  profitLossValue: string
  notes: string
  imageUrl: string
  // New optional fields (backward compatible)
  direction?: import('./lib/engine/types').Direction
  timeframe?: import('./lib/engine/types').Timeframe
  setupQuality?: number
  statisticalProbability?: number | null
  marketType?: 'standard' | 'otc' | 'unknown'
  imageQuality?: number
  candlesDetected?: number
  blockReasons?: string[]
  engineVersion?: string
  schemaVersion?: string
  /** 21.1: metadados enriquecidos do trade/auditoria */
  signalTime?: string
  entryTime?: string
  expirationTime?: string
  expirationSeconds?: number | null
  entryPrice?: number | null
  exitPrice?: number | null
  payoutPercent?: number | null
  netResult?: number | null
  resultUnit?: 'R' | 'currency' | 'percent' | 'points'
  signalReason?: string
  confluenceScore?: number | null
  regime?: string | null
  setupName?: string | null
  stopLoss?: number | null
  takeProfit?: number | null
  mae?: number | null
  mfe?: number | null
  /** 21.3: direção efetivamente prevista (para acerto direcional) */
  predictedDirection?: import('./lib/engine/types').Direction
  /** 21.3: direção real resolvida (quando informada) */
  actualDirection?: import('./lib/engine/types').Direction | 'DOJI' | null
  /** 21.3: separação explícita */
  directionalHit?: boolean | null
  financialHit?: boolean | null
}

// Tipos do subsistema multi-motor (camada aditiva em `AnalysisResult.multiEngine`).
export type {
  MultiEngineAnalysis,
  MultiEngineInput,
  MultiEngineConsensusData,
  EngineId,
  EngineStatus,
  EngineResult,
  EngineOutput,
  EngineEvidence,
  BiasDirection,
  LegacyEngineSummary,
  ImageQualityReport,
  ImagePixelMetrics,
  CandlestickEngineData,
  CandlestickPatternFinding,
  TrendEngineData,
  PriceActionEngineData,
  SupportResistanceEngineData,
  ChartPatternEngineData,
  IndicatorData,
  MovingAverageAnalysisData,
  VolumeEngineData,
  ReversalEngineData,
  StrategyEngineData,
  VolatilityRiskData,
  NextM1PredictionData,
  NextM1Component,
  ConsensusVote,
  MarketOverview,
} from './lib/multiEngine/types'
