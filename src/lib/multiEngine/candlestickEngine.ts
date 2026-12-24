import type { BiasDirection, CandlestickEngineData, CandlestickPatternFinding, EngineOutput, EngineResult } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'
import type { EncyclopediaCategory } from '../engine/candleEncyclopedia'

function biasOfDirection(dir: string): BiasDirection {
  if (dir === 'CALL') return 'bullish'
  if (dir === 'PUT') return 'bearish'
  return 'neutral'
}

function mapCategory(category: EncyclopediaCategory): CandlestickPatternFinding['patternType'] {
  return category
}

export function analyzeCandlesticksEngine(ctx: SharedContext): EngineResult<CandlestickEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const usedData = ['candles fechados', 'regras geométricas (101 padrões)', 'contexto de estrutura/S-R']
  const limitations = [
    'Detecção geométrica por regras sobre candles extraídos por pixel; não há OCR nem feed da corretora.',
    'Score/confiabilidade são heurísticos internos e NÃO representam probabilidade de acerto.',
    'Candle atual em formação é excluído da decisão; padrões que dependem dele ficam provisórios.',
  ]
  if (candles.length < CONFIG.minCandlesForAnalysis) {
    const data: CandlestickEngineData = {
      findings: [],
      totalDetected: 0,
      confirmedCount: 0,
      provisionalCount: 0,
      netDirection: 'no_edge',
      netScore: 0,
      correlatedWarning: 'Candles fechados insuficientes para leitura de candlesticks.',
      usedCandleCount: candles.length,
    }
    const output: EngineOutput<CandlestickEngineData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados: padrões não são avaliados.'],
      warnings: ['Série fechada insuficiente para o motor de candlesticks.'],
      evidence: [],
    }
    return engineResult('candlesticks', startedAt, output)
  }

  const matches = ctx.encyclopedia
  const advanced = ctx.advanced
  const last = candles[candles.length - 1]
  const atr = Math.max(ctx.averageRange, 0.0001)
  const nearSupport = !!(advanced?.nearestSupport && Math.abs(last.low - advanced.nearestSupport.price) <= atr * 1.1)
  const nearResistance = !!(advanced?.nearestResistance && Math.abs(last.high - advanced.nearestResistance.price) <= atr * 1.1)
  const inSupply = !!advanced?.supplyDemand.some((z) => z.kind === 'supply' && last.close >= z.bottom && last.close <= z.top)
  const inDemand = !!advanced?.supplyDemand.some((z) => z.kind === 'demand' && last.close >= z.bottom && last.close <= z.top)
  const trendLabel = advanced?.trend ?? 'LATERAL'

  const findings: CandlestickPatternFinding[] = []
  for (const m of matches) {
    const count = Math.max(1, Math.min(m.candleCount, candles.length))
    const start = candles.length - count
    const candleIndexes = candles.slice(start).map((c) => c.index)
    const patternType = mapCategory(m.category)
    const provisional = !m.confirmed
    const patternLimitations: string[] = ['Regra geométrica determinística; confiabilidade interna não é probabilidade.']
    if (provisional) patternLimitations.push('Padrão provisório: aguarda confirmação em candle fechado posterior.')
    if (m.candleCount > 1) patternLimitations.push(`Envolve ${m.candleCount} candles; parte do desenho pode incluir o candle mais recente fechado.`)
    findings.push({
      id: m.id,
      patternName: m.name,
      patternNamePt: m.namePt,
      patternType,
      direction: m.direction,
      directionBias: biasOfDirection(m.direction),
      candleIndexes,
      candleCount: m.candleCount,
      context: `Contexto: tendência estrutural ${trendLabel}; ${provisional ? 'sem confirmação' : 'confirmado por fechamento'}${nearSupport ? '; próximo ao suporte' : ''}${nearResistance ? '; próximo à resistência' : ''}.`,
      geometricEvidence: m.detail,
      confirmationStatus: provisional ? 'provisional' : 'confirmed',
      invalidationConditions: m.invalidation || 'Fechamento que contrarie a direção do padrão invalida a leitura.',
      strengthScore: round(m.strength, 3),
      qualityTier: m.quality,
      score: round(m.score, 2),
      reliabilityInternal: round(m.reliability, 1),
      limitations: patternLimitations,
      location: { nearSupport, nearResistance, inSupplyZone: inSupply, inDemandZone: inDemand },
    })
  }
  findings.sort((a, b) => b.score - a.score)
  const capped = findings.slice(0, CONFIG.maxFindings)

  const confirmed = capped.filter((f) => f.confirmationStatus === 'confirmed').length
  const provisional = capped.length - confirmed
  const directional = capped.filter((f) => f.directionBias === 'bullish' || f.directionBias === 'bearish')
  let signedSum = 0
  for (const f of directional) signedSum += (f.directionBias === 'bullish' ? 1 : -1) * f.strengthScore
  const directionalCount = directional.length
  // Saturação: um único padrão não deve gerar score máximo; convergência de padrões aumenta convicção.
  const netScore = directionalCount === 0
    ? 0
    : Math.round(clamp((signedSum / Math.max(1, directionalCount)) * 60 * Math.min(1, 0.45 + directionalCount * 0.18) + (confirmed > 0 ? Math.sign(signedSum) * Math.min(12, confirmed * 4) : 0), -100, 100))
  const netDirection: BiasDirection = netScore > 12 ? 'bullish' : netScore < -12 ? 'bearish' : 'neutral'

  // Padrões que compartilham o mesmo último candle/janela são correlacionados.
  const overlapping = capped.filter((f) => f.candleIndexes.includes(last.index)).length
  const correlatedWarning = overlapping > 1
    ? `${overlapping} padrões compartilham o mesmo candle/região recente; são evidências correlacionadas e não devem ser somadas como confirmações independentes.`
    : capped.length === 0
      ? 'Nenhum padrão catalogado detectado nos candles fechados recentes.'
      : 'Sem sobreposição relevante de padrões no mesmo candle.'

  const data: CandlestickEngineData = {
    findings: capped,
    totalDetected: matches.length,
    confirmedCount: confirmed,
    provisionalCount: provisional,
    netDirection,
    netScore,
    correlatedWarning,
    usedCandleCount: candles.length,
  }

  const top = capped.slice(0, 4)
  const evidence: EngineOutput<CandlestickEngineData>['evidence'] = [
    { label: 'Padrões detectados', value: `${capped.length} (${confirmed} confirmados, ${provisional} provisórios)` },
    { label: 'Saldo direcional (interno)', value: `${netScore > 0 ? '+' : ''}${netScore}` },
    ...top.map((f) => ({ label: f.patternNamePt, value: `${f.direction} · força ${f.strengthScore.toFixed(2)} · ${f.confirmationStatus}` })),
  ]

  const avgReliability = capped.length > 0 ? capped.reduce((a, f) => a + f.reliabilityInternal, 0) / capped.length : 0
  const confidence = capped.length === 0
    ? 30
    : clamp(round(avgReliability * 0.55 + Math.min(28, capped.length * 5) + confirmed * 3 - provisional * 2, 0), 0, 86)

  const hasData = capped.length > 0
  const output: EngineOutput<CandlestickEngineData> = {
    status: hasData ? (provisional > 0 ? 'partial' : 'success') : 'partial',
    data,
    bias: hasData ? netDirection : 'neutral',
    biasScore: hasData ? netScore : 0,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings: uniqStrings([
      ...(provisional > 0 ? ['Há padrões provisórios; confirmação depende do próximo fechamento.'] : []),
      ...(overlapping > 2 ? [correlatedWarning] : []),
    ], 6),
    evidence,
  }
  return engineResult('candlesticks', startedAt, output)
}
