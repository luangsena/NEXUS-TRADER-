import type { EngineId } from './types'
import { MULTI_ENGINE_CONFIG_VERSION } from './types'

export const CONFIG = {
  version: MULTI_ENGINE_CONFIG_VERSION,
  minCandlesForAnalysis: 5,
  minClosedCandlesForDecision: 5,
  minCandlesForIndicators: 20,
  defaultTimeoutMs: 2500,
  maxFindings: 20,
  maxPatterns: 19,
  maxEvidence: 8,
  engineVersions: {
    imageQuality: '1.0.0',
    candlesticks: '1.0.0',
    trendRegime: '1.0.0',
    priceAction: '1.0.0',
    supportResistance: '1.0.0',
    chartPatterns: '1.1.0',
    indicators: '1.0.0',
    movingAverages: '1.0.0',
    volume: '1.0.0',
    reversalExhaustion: '1.0.0',
    strategies: '1.0.0',
    volatilityRisk: '1.0.0',
    nextM1: '1.0.0',
    consensus: '1.0.0',
  } satisfies Record<EngineId, string>,
  engineNames: {
    imageQuality: 'Validação e qualidade da imagem',
    candlesticks: 'Motor de candlesticks',
    trendRegime: 'Motor de tendência e regime',
    priceAction: 'Motor de price action e estrutura',
    supportResistance: 'Motor de suporte, resistência e zonas',
    chartPatterns: 'Motor de padrões gráficos',
    indicators: 'Motor de indicadores técnicos',
    movingAverages: 'Motor de médias móveis',
    volume: 'Motor de volume e pressão',
    reversalExhaustion: 'Motor de reversão, exaustão e continuação',
    strategies: 'Motor de estratégias',
    volatilityRisk: 'Motor de volatilidade e risco',
    nextM1: 'Motor de previsão do próximo candle M1',
    consensus: 'Motor de consenso e confiabilidade',
  } satisfies Record<EngineId, string>,
  /**
   * Pesos-base do consenso multi-motor (configuráveis/versionados).
   * `nextM1` NÃO vota: é derivado dos demais motores (evita dupla contagem).
   * `volatilityRisk` tem viés neutro por definição (só dilui levemente o denominador).
   */
  consensusWeights: {
    legacy: 1.6,
    strategies: 1.1,
    trendRegime: 1.0,
    movingAverages: 0.7,
    priceAction: 0.9,
    supportResistance: 0.6,
    chartPatterns: 0.7,
    candlesticks: 0.8,
    indicators: 0.8,
    reversalExhaustion: 0.9,
    volume: 0.4,
    volatilityRisk: 0.2,
  } satisfies Record<string, number>,
  consensusFamilies: {
    legacy: 'legacy',
    strategies: 'strategies',
    trendRegime: 'trend',
    movingAverages: 'trend',
    priceAction: 'structure',
    supportResistance: 'structure',
    chartPatterns: 'structure',
    candlesticks: 'candles',
    indicators: 'momentum',
    reversalExhaustion: 'reversal',
    volume: 'volume',
    volatilityRisk: 'risk',
  } satisfies Record<string, string>,
  /** Teto de contribuição somada por família (evita redundância). */
  consensusFamilyCaps: {
    legacy: 1.8,
    strategies: 1.2,
    trend: 1.2,
    structure: 1.3,
    candles: 0.8,
    momentum: 0.8,
    reversal: 0.9,
    volume: 0.4,
    risk: 0.2,
  } satisfies Record<string, number>,
  consensusThresholds: {
    minNormalizedScore: 0.1,
    minAgreement: 0.52,
    minAlignedFamilies: 2,
    conflictRatioBlock: 0.62,
    minDataQuality: 32,
    /** Confiança interna mínima para emitir CALL/PUT; abaixo disso o consenso abstém (WAIT). */
    minConfidenceForAction: 40,
  },
  imageQuality: {
    minImageDimension: 320,
    minPixelCount: 180000,
    excellent: 80,
    good: 60,
    limited: 40,
  },
  volatility: {
    atrPctHigh: { M1: 0.18, M2: 0.22, M5: 0.35, M15: 0.55, M30: 0.7, UNKNOWN: 0.35 },
    atrPctLow: { M1: 0.035, M2: 0.045, M5: 0.07, M15: 0.1, M30: 0.12, UNKNOWN: 0.07 },
  },
  nextM1: {
    minScoreToSignal: 0.1,
    minScoreOutsideLateral: 0.14,
    /** Confiança interna mínima (0-100, heurística) para emitir direção; abaixo disso abstém. */
    minConfidenceToSignal: 35,
    lowConfidenceScore: 0.2,
    formingCandlePenalty: 7,
    highVolatilityPenalty: 6,
    conflictPenalty: 10,
  },
} as const

export type MultiEngineConfig = typeof CONFIG
