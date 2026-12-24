import { bollingerBands, lastValue, rsi } from '../engine/ta'
import { evaluateStrategyEnsemble } from '../engine/strategyEnsemble'
import type { BiasDirection, EngineOutput, EngineResult, StrategyEngineData, StrategyEvaluation } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, directionToBias, engineResult, round, uniqStrings } from './utils'

function invalidationForCategory(category: string): string {
  switch (category) {
    case 'trend':
      return 'Perda da estrutura de topos/fundos ou fechamento contra a média de referência invalida o voto.'
    case 'meanReversion':
      return 'Continuação do movimento contra a exaustão (novo extremo sem reversão) invalida o voto de reversão.'
    case 'structure':
      return 'Rompimento/retorno para dentro da zona ou nível que gerou o sinal invalida o voto.'
    case 'momentum':
      return 'Cruzamento contrário do oscilador ou perda do nível de referência invalida o voto.'
    case 'pattern':
      return 'Fechamento contra a direção do padrão invalida o gatilho.'
    case 'volume':
      return 'Volume não confirmar o rompimento (ou ausência de volume real) invalida o voto.'
    case 'volatility':
      return 'Compressão/expansão mudar de regime invalida a leitura.'
    default:
      return 'Fechamento contrário ou perda do gatilho invalida a estratégia.'
  }
}

export function analyzeStrategiesEngine(ctx: SharedContext): EngineResult<StrategyEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const n = candles.length
  const limitations = [
    'Ensemble de estratégias heurístico com pesos fixos versionados; não é modelo preditivo validado.',
    'Consenso e concordância internos NÃO são probabilidade de acerto nem taxa histórica.',
    'Estratégias de reversão/exaustão exigem confirmação; espera (waitGate) é uma saída válida.',
    'Volume real ausente impede estratégias de volume (não há proxy).',
  ]
  const usedData = ['candles fechados', 'estrutura avançada', 'divergências', 'enciclopédia de padrões', 'RSI/Bollinger matemáticos', 'regime/ADX']
  if (n < CONFIG.minCandlesForAnalysis) {
    const data: StrategyEngineData = {
      strategies: [], activeStrategies: 0, consensusDirection: 'WAIT', consensusScore: 0, consensusConfidence: 0,
      agreement: 0, fadeTier: 'none', fadeDirection: 'WAIT', fadeScore: 0, fadeOverride: false,
      fadeReasons: [], waitGate: true, waitReasons: ['Candles fechados insuficientes.'],
      reasons: ['Menos de 5 candles fechados.'], limitations: [...limitations, 'Série fechada insuficiente.'],
    }
    const output: EngineOutput<StrategyEngineData> = {
      status: 'insufficient_data', data, bias: 'no_edge', biasScore: 0, confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0), usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: data.limitations, warnings: ['Série fechada insuficiente para estratégias.'], evidence: [],
    }
    return engineResult('strategies', startedAt, output)
  }

  const closes = ctx.derived.closes
  const regimeMeta: any = ctx.regime?.result.meta ?? {}
  const rsi14 = lastValue(rsi(closes, 14))
  const bb = bollingerBands(closes, 20, 2)[n - 1] ?? null
  const patternScoreCall = ctx.encyclopedia.filter((p) => p.direction === 'CALL').reduce((a, p) => a + p.score, 0)
  const patternScorePut = ctx.encyclopedia.filter((p) => p.direction === 'PUT').reduce((a, p) => a + p.score, 0)
  const trendDir = ctx.trend?.result.direction
  const emaBias = trendDir === 'CALL' || trendDir === 'PUT' ? trendDir : null

  const ensemble = evaluateStrategyEnsemble({
    candles,
    timeframe: ctx.timeframe,
    advancedStructure: ctx.advanced ?? undefined,
    divergences: ctx.divergence ?? undefined,
    encyclopedia: ctx.encyclopedia,
    patternScoreCall,
    patternScorePut,
    structureDirection: ctx.advanced?.bias ?? 'WAIT',
    zoneSignalDirection: ctx.structure?.zoneSignal?.direction ?? null,
    emaBias,
    rsiBias: rsi14 === null ? null : rsi14 >= 55 ? 'CALL' : rsi14 <= 45 ? 'PUT' : 'WAIT',
    bollingerBias: bb ? (bb.percentB >= 0.5 ? 'CALL' : 'PUT') : null,
    regimeLabel: String(regimeMeta.regimeLabel ?? ''),
    adx14: typeof regimeMeta.adx14 === 'number' ? regimeMeta.adx14 : null,
  })

  const strategies: StrategyEvaluation[] = ensemble.strategies.map((s) => {
    const bias = directionToBias(s.direction)
    const sign = bias === 'bullish' ? 1 : bias === 'bearish' ? -1 : 0
    return {
      id: s.id,
      label: s.label,
      category: s.category,
      direction: s.direction,
      bias,
      active: s.active,
      strength: round(clamp(s.strength, 0, 1), 3),
      weight: round(s.weight, 3),
      contribution: s.active ? round(sign * clamp(s.strength, 0, 1) * s.weight, 3) : 0,
      detail: s.detail,
      invalidation: invalidationForCategory(s.category),
    }
  })
  const activeStrategies = strategies.filter((s) => s.active).length

  const consensusDirection = ensemble.consensusDirection
  const directional = consensusDirection === 'CALL' || consensusDirection === 'PUT'
  const bias: BiasDirection = ensemble.waitGate || !directional ? 'neutral' : directionToBias(consensusDirection)
  const biasScore = bias === 'bullish' ? Math.round(ensemble.consensusConfidence) : bias === 'bearish' ? -Math.round(ensemble.consensusConfidence) : 0

  const data: StrategyEngineData = {
    strategies,
    activeStrategies,
    consensusDirection,
    consensusScore: round(ensemble.consensusScore, 3),
    consensusConfidence: round(ensemble.consensusConfidence, 0),
    agreement: round(ensemble.agreement, 3),
    fadeTier: ensemble.fadeTier,
    fadeDirection: ensemble.fadeDirection,
    fadeScore: round(ensemble.fadeScore, 0),
    fadeOverride: ensemble.fadeOverride,
    fadeReasons: ensemble.fadeReasons,
    waitGate: ensemble.waitGate,
    waitReasons: ensemble.waitReasons,
    reasons: ensemble.reasons,
    limitations,
  }

  const confidence = ensemble.waitGate ? Math.min(40, ensemble.consensusConfidence) : ensemble.consensusConfidence
  const evidence: EngineOutput<StrategyEngineData>['evidence'] = [
    { label: 'Estratégias ativas', value: `${activeStrategies}/${strategies.length}` },
    { label: 'Consenso do ensemble', value: `${consensusDirection} · confiança interna ${round(ensemble.consensusConfidence, 0)} · concordância ${round(ensemble.agreement, 2)}` },
    { label: 'Gate de espera', value: ensemble.waitGate ? `WAIT (${ensemble.waitReasons[0] ?? 'sem gatilho'})` : 'liberado' },
    { label: 'Exaustão/fade', value: `${ensemble.fadeTier} ${ensemble.fadeDirection}${ensemble.fadeOverride ? ' (override)' : ''}` },
    ...ensemble.evidences.slice(0, 4).map((e) => ({ label: e.label, value: e.value })),
  ]

  const status: EngineOutput<StrategyEngineData>['status'] = ensemble.waitGate || !directional ? 'partial' : 'success'
  const output: EngineOutput<StrategyEngineData> = {
    status,
    data,
    bias,
    biasScore,
    confidence: clamp(Math.round(confidence), 0, 88),
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...(!ctx.volumes ? ['volume real (estratégias de volume)'] : []),
      ...(ctx.formingCandle ? ['fechamento do candle em formação'] : []),
    ], 4),
    limitations,
    warnings: uniqStrings([
      ...(ensemble.waitGate ? ['Gate de espera ativo: ensemble não libera sinal direcional.'] : []),
      ...(ensemble.fadeOverride ? ['Override de exaustão aplicado pelo ensemble; confirmação adicional necessária.'] : []),
      ...(n < 35 ? ['Menos de 35 candles: parte das estratégias pode estar limitada.'] : []),
    ], 5),
    evidence,
  }
  return engineResult('strategies', startedAt, output)
}
