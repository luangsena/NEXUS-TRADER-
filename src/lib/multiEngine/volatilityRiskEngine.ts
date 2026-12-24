import { atr, bollingerBands, lastValue } from '../engine/ta'
import type { EngineOutput, EngineResult, VolatilityRiskData } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

function stdDev(values: number[]): number {
  if (values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

export function analyzeVolatilityRiskEngine(ctx: SharedContext): EngineResult<VolatilityRiskData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const n = candles.length
  const tfKey = (['M1', 'M2', 'M5', 'M15', 'M30'] as const).find((k) => k === ctx.timeframe) ?? 'UNKNOWN'
  const thresholds = CONFIG.volatility
  const high = thresholds.atrPctHigh[tfKey as keyof typeof thresholds.atrPctHigh] ?? thresholds.atrPctHigh.UNKNOWN
  const low = thresholds.atrPctLow[tfKey as keyof typeof thresholds.atrPctLow] ?? thresholds.atrPctLow.UNKNOWN
  const riskNotes: string[] = [
    `Limiares de ATR% para ${tfKey}: alta >= ${high}%, baixa <= ${low}% (config versionada).`,
    'Volatilidade não indica direção; eleva o risco de stop/entrada e reduz a confiabilidade de leituras curtas.',
  ]

  if (n < CONFIG.minCandlesForAnalysis) {
    const data: VolatilityRiskData = {
      atr14: null, atrPct: null, realizedVolatility: null, bollingerBandwidth: null, rangeExpansion: null,
      volatilityState: 'indefinida', riskLevel: 'alto',
      riskNotes: uniqStrings([...riskNotes, 'Menos de 5 candles fechados: volatilidade não mensurável; risco de leitura alto.'], 6),
      confidenceCap: 30, suggestedCaution: true,
    }
    const output: EngineOutput<VolatilityRiskData> = {
      status: 'insufficient_data', data, bias: 'no_edge', biasScore: 0, confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData: ['candles fechados'],
      unavailableData: ['mínimo de 5 candles fechados'],
      limitations: ['Sem candles suficientes não há medida de volatilidade.', 'Nível de risco "alto" é postura conservadora por falta de dados, não uma medida de ATR.'],
      warnings: ['Volatilidade indisponível: dados insuficientes.'],
      evidence: [],
    }
    return engineResult('volatilityRisk', startedAt, output)
  }

  const { closes, highs, lows } = ctx.derived
  const last = candles[n - 1]
  const atrArr = atr(highs, lows, closes, 14)
  const atr14 = lastValue(atrArr)
  const atrPct = atr14 !== null && Math.abs(last.close) > 0 ? (atr14 / Math.abs(last.close)) * 100 : null
  const returns20 = ctx.derived.returns.slice(-20).filter((r) => Number.isFinite(r))
  const realizedVolatility = returns20.length >= 5 ? stdDev(returns20) * 100 : null
  const bbArr = bollingerBands(closes, 20, 2)
  const bbLast = bbArr[n - 1] ?? null
  const bollingerBandwidth = bbLast?.bandwidth ?? null
  const prevRanges = candles.slice(Math.max(0, n - 15), -1)
  const prevAvgRange = prevRanges.length > 0 ? prevRanges.reduce((a, c) => a + c.range, 0) / prevRanges.length : ctx.averageRange
  const rangeExpansion = prevAvgRange > 0 ? last.range / prevAvgRange : null

  let volatilityState: VolatilityRiskData['volatilityState'] = 'indefinida'
  if (atrPct !== null) {
    if (atrPct >= high) volatilityState = 'alta'
    else if (atrPct <= low && (rangeExpansion === null || rangeExpansion < 1.25)) volatilityState = 'baixa'
    else volatilityState = 'normal'
  }

  let riskLevel: VolatilityRiskData['riskLevel'] = 'baixo'
  if (atrPct !== null) {
    if (atrPct >= high * 1.6 || (rangeExpansion !== null && rangeExpansion >= 2.6)) riskLevel = 'extremo'
    else if (atrPct >= high || (rangeExpansion !== null && rangeExpansion >= 1.8)) riskLevel = 'alto'
    else if (atrPct >= low * 1.5 || (rangeExpansion !== null && rangeExpansion >= 1.25)) riskLevel = 'moderado'
  } else {
    riskLevel = 'moderado'
  }
  if (n < 20) {
    riskNotes.push('Menos de 20 candles: ATR/Bollinger menos estáveis; risco efetivo incerto.')
    if (riskLevel === 'baixo') riskLevel = 'moderado'
  }
  if (ctx.formingCandle) riskNotes.push('Candle em formação excluído: a volatilidade do candle corrente pode mudar até o fechamento.')
  if (ctx.pixelMetrics && ctx.pixelMetrics.noiseScore > 70) {
    riskNotes.push('Ruído de imagem elevado pode inflar ranges extraídos e a volatilidade medida.')
  }

  let cap = 100
  if (volatilityState === 'alta') cap -= 18
  if (riskLevel === 'alto') cap -= 10
  if (riskLevel === 'extremo') cap -= 24
  if (rangeExpansion !== null && rangeExpansion >= 1.8) cap -= 8
  if (n < 20) cap -= 12
  if (ctx.baseDataQuality < 50) cap -= 10
  if (ctx.formingCandle) cap -= 4
  cap = Math.round(clamp(cap, 35, 100))

  const suggestedCaution = riskLevel === 'alto' || riskLevel === 'extremo' || volatilityState === 'alta' || (rangeExpansion !== null && rangeExpansion >= 1.8)
  if (suggestedCaution) riskNotes.push('Cautela sugerida: evitar entradas imediatas em candle de expansão; aguardar fechamento/confirmação.')

  const data: VolatilityRiskData = {
    atr14: atr14 === null ? null : round(atr14, 8),
    atrPct: atrPct === null ? null : round(atrPct, 4),
    realizedVolatility: realizedVolatility === null ? null : round(realizedVolatility, 4),
    bollingerBandwidth: bollingerBandwidth === null ? null : round(bollingerBandwidth, 4),
    rangeExpansion: rangeExpansion === null ? null : round(rangeExpansion, 2),
    volatilityState,
    riskLevel,
    riskNotes: uniqStrings(riskNotes, 10),
    confidenceCap: cap,
    suggestedCaution,
  }

  const evidence: EngineOutput<VolatilityRiskData>['evidence'] = [
    { label: 'ATR 14 / ATR%', value: `${atr14 === null ? 'N/D' : round(atr14, 5)} / ${atrPct === null ? 'N/D' : round(atrPct, 3) + '%'}` },
    { label: 'Estado de volatilidade', value: `${volatilityState} (limiares ${low}%–${high}% em ${tfKey})` },
    { label: 'Expansão do range atual', value: rangeExpansion === null ? 'N/D' : `${round(rangeExpansion, 2)}x a média recente` },
    { label: 'Volatilidade realizada (20)', value: realizedVolatility === null ? 'N/D' : `${round(realizedVolatility, 3)}% por barra` },
    { label: 'Bollinger bandwidth', value: bollingerBandwidth === null ? 'N/D' : `${round(bollingerBandwidth, 2)}%` },
    { label: 'Nível de risco / teto de confiança', value: `${riskLevel} / ${cap}` },
  ]

  const confidence = clamp(Math.round(45 + (atr14 !== null ? 20 : 0) + (n >= 20 ? 12 : 0) - (riskLevel === 'extremo' ? 10 : 0)), 0, 82)
  const output: EngineOutput<VolatilityRiskData> = {
    status: n < 20 || atr14 === null ? 'partial' : 'success',
    data,
    bias: 'neutral',
    biasScore: 0,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.8), 0, 100), 0),
    usedData: ['candles fechados', 'ATR 14', 'retornos realizados', 'Bollinger bandwidth', 'expansão de range'],
    unavailableData: uniqStrings([
      ...(atr14 === null ? ['ATR 14'] : []),
      ...(realizedVolatility === null ? ['retornos suficientes para volatilidade realizada'] : []),
      ...(bollingerBandwidth === null ? ['Bollinger 20 (>=20 candles)'] : []),
      ...(ctx.formingCandle ? ['fechamento do candle em formação'] : []),
    ], 4),
    limitations: [
      'Motor de volatilidade/risco não emite direção (viés neutro por definição).',
      'Limiares ATR% são heurísticos versionados por timeframe e não calibrados por ativo.',
      'Volatilidade realizada usa retornos em escala de pixel normalizada (sem preço absoluto).',
    ],
    warnings: uniqStrings([
      ...(suggestedCaution ? [`Cautela: risco ${riskLevel}, volatilidade ${volatilityState}${rangeExpansion !== null && rangeExpansion >= 1.8 ? `, range ${round(rangeExpansion, 2)}x` : ''}.`] : []),
      ...(n < 20 ? ['Menos de 20 candles: medida de volatilidade menos confiável.'] : []),
    ], 5),
    evidence,
  }
  return engineResult('volatilityRisk', startedAt, output)
}
