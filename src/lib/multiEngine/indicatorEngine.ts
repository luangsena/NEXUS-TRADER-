import {
  adx,
  atr,
  atrPercent,
  bollingerBands,
  cci,
  lastValue,
  macd,
  momentum,
  prevValue,
  roc,
  rsi,
  stochastic,
  williamsR,
} from '../engine/ta'
import type { BiasDirection, EngineOutput, EngineResult, IndicatorData, IndicatorReading, IndicatorSignal } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

function makeReading(partial: Partial<IndicatorReading> & Pick<IndicatorReading, 'id' | 'name' | 'group' | 'formula'>): IndicatorReading {
  const available = !!partial.available
  return {
    id: partial.id,
    name: partial.name,
    value: available && partial.value !== undefined ? partial.value : null,
    previous: available && partial.previous !== undefined ? partial.previous : null,
    available,
    zone: partial.zone ?? (available ? 'n/d' : 'indisponível'),
    signal: available ? (partial.signal ?? 'neutral') : 'indisponivel',
    strength: available ? round(clamp(partial.strength ?? 0, 0, 1), 2) : 0,
    group: partial.group,
    formula: partial.formula,
    limitations: partial.limitations ?? [],
  }
}

export function analyzeIndicatorsEngine(ctx: SharedContext): EngineResult<IndicatorData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const n = candles.length
  const limitations = [
    'Indicadores calculados matematicamente sobre candles fechados extraídos por pixel; não são leituras de indicadores da corretora.',
    'Sinais e forças são heurísticos internos e não probabilidades calibradas.',
    'RSI/MACD/Estocástico/Bollinger podem divergir do painel visual da IQ Option por diferenças de período/fonte.',
    'VWAP/OBV só são calculados com volume real fornecido; proxy de range não é rotulado como volume.',
  ]
  const usedData = ['candles fechados (OHLC)', 'funções matemáticas TA (SMA/EMA/RSI/MACD/Bollinger/ATR/ADX/Stoch/CCI/W%R/ROC/Momentum)']
  if (ctx.volumes) usedData.push('volume real fornecido')

  if (n < CONFIG.minCandlesForAnalysis) {
    const empty: IndicatorData = {
      readings: [],
      rsi14: null, rsi7: null,
      macd: { line: null, signal: null, histogram: null, prevHistogram: null },
      bollinger: { upper: null, middle: null, lower: null, bandwidth: null, percentB: null, period: 20, stdDev: 2 },
      atr14: null, atrPct: null, adx14: null,
      stochastic: { k: null, d: null, zone: 'indisponível' },
      cci20: null, williamsR: null, momentum10: null, roc5: null, vwap: null, obv: null,
      volumeAvailable: false,
      confluenceScore: 0,
      groupedBias: { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 },
      redundancyNotes: ['Candles fechados insuficientes para indicadores.'],
      summary: 'Indicadores indisponíveis: menos de 5 candles fechados.',
    }
    const output: EngineOutput<IndicatorData> = {
      status: 'insufficient_data',
      data: empty,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados.'],
      warnings: ['Série fechada insuficiente para indicadores.'],
      evidence: [],
    }
    return engineResult('indicators', startedAt, output)
  }

  const d = ctx.derived
  const { closes, highs, lows } = d
  const volumes = ctx.volumes && ctx.volumes.length === n ? ctx.volumes : null
  const last = candles[n - 1]

  const rsi14Arr = rsi(closes, 14)
  const rsi7Arr = rsi(closes, 7)
  const rsi14 = lastValue(rsi14Arr)
  const rsi14Prev = prevValue(rsi14Arr, 1)
  const rsi7 = lastValue(rsi7Arr)
  const rsi7Prev = prevValue(rsi7Arr, 1)

  const macdArr = macd(closes, 12, 26, 9)
  const macdLast = macdArr[n - 1] ?? null
  const macdPrev = macdArr[n - 2] ?? null
  const bbArr = bollingerBands(closes, 20, 2)
  const bb = bbArr[n - 1] ?? null
  const bbPrev = bbArr[n - 2] ?? null
  const atrArr = atr(highs, lows, closes, 14)
  const atr14 = lastValue(atrArr)
  const atrPctArr = atrPercent(atrArr, closes)
  const atrPct = lastValue(atrPctArr)
  const adxArr = adx(highs, lows, closes, 14)
  const adx14 = lastValue(adxArr)
  const stochArr = stochastic(highs, lows, closes, 14, 3, 3)
  const stoch = stochArr[n - 1] ?? null
  const stochPrev = stochArr[n - 2] ?? null
  const cciArr = cci(highs, lows, closes, 20)
  const cci20 = lastValue(cciArr)
  const cciPrev = prevValue(cciArr, 1)
  const wrArr = williamsR(highs, lows, closes, 14)
  const wr = lastValue(wrArr)
  const wrPrev = prevValue(wrArr, 1)
  const rocArr = roc(closes, 5)
  const roc5 = lastValue(rocArr)
  const rocPrev = prevValue(rocArr, 1)
  const momArr = momentum(closes, 10)
  const mom10 = lastValue(momArr)
  const momPrev = prevValue(momArr, 1)

  // VWAP/OBV reais apenas com volume real; caso contrário ficam indisponíveis (sem proxy).
  let vwap: number | null = null
  let vwapPrev: number | null = null
  let obv: number | null = null
  let obvPrev: number | null = null
  let obvSlopeUp = false
  if (volumes) {
    const calcVwap = (end: number, period = 20) => {
      const start = Math.max(0, end - period + 1)
      let pv = 0
      let vv = 0
      for (let i = start; i <= end; i++) {
        const tp = (highs[i] + lows[i] + closes[i]) / 3
        pv += tp * volumes[i]
        vv += volumes[i]
      }
      return vv > 0 ? pv / vv : null
    }
    vwap = calcVwap(n - 1)
    vwapPrev = n >= 21 ? calcVwap(n - 2) : vwap
    let acc = 0
    const obvSeries: number[] = [0]
    for (let i = 1; i < n; i++) {
      if (closes[i] > closes[i - 1]) acc += volumes[i]
      else if (closes[i] < closes[i - 1]) acc -= volumes[i]
      obvSeries.push(acc)
    }
    obv = obvSeries[n - 1]
    obvPrev = n >= 2 ? obvSeries[n - 2] : null
    obvSlopeUp = obvPrev !== null && obv !== null ? obv >= obvPrev : false
  }

  const readings: IndicatorReading[] = []
  const push = (r: IndicatorReading) => readings.push(r)

  const rsiZone = (v: number | null) => (v === null ? 'indisponível' : v >= 70 ? 'sobrecompra' : v <= 30 ? 'sobrevenda' : v >= 55 ? 'força compradora' : v <= 45 ? 'força vendedora' : 'neutro')
  const rsiSignal = (v: number | null): IndicatorSignal => {
    if (v === null) return 'indisponivel'
    if (v >= 70) return 'bearish' // exaustão/sobrecompra: leitura de reversão cautelosa
    if (v > 55) return 'bullish'
    if (v <= 30) return 'bullish' // sobrevenda
    if (v < 45) return 'bearish'
    return 'neutral'
  }
  const rsiStrength = (v: number | null): number => {
    if (v === null) return 0
    if (v >= 70) return clamp(0.35 + (v - 70) / 60, 0.35, 0.75)
    if (v <= 30) return clamp(0.35 + (30 - v) / 60, 0.35, 0.75)
    return clamp(Math.abs(v - 50) / 24, 0.15, 0.9)
  }

  push(makeReading({
    id: 'rsi14', name: 'RSI 14', group: 'momentum', formula: 'RSI = 100 - 100/(1 + médiaGanhos/médiaPerdas), Wilder 14',
    value: rsi14, previous: rsi14Prev, available: rsi14 !== null,
    zone: rsiZone(rsi14), signal: rsiSignal(rsi14), strength: rsiStrength(rsi14),
    limitations: ['Sobrecompra/sobrevenda podem persistir em tendências fortes; leitura isolada não confirma reversão.'],
  }))
  push(makeReading({
    id: 'rsi7', name: 'RSI 7', group: 'momentum', formula: 'RSI curto período 7',
    value: rsi7, previous: rsi7Prev, available: rsi7 !== null,
    zone: rsiZone(rsi7), signal: rsiSignal(rsi7), strength: rsiStrength(rsi7),
    limitations: ['Mais sensível a ruído; usar como contexto, não confirmação isolada.'],
  }))

  const histScale = Math.max(atr14 ?? 0, 0.0001)
  const hist = macdLast?.histogram ?? null
  const prevHist = macdPrev?.histogram ?? null
  const macdSignal = hist === null ? 'indisponivel' : hist > 0 ? 'bullish' : hist < 0 ? 'bearish' : 'neutral'
  const macdStrength = hist === null ? 0 : clamp(Math.abs(hist) / (histScale * 0.8), 0.15, 0.9)
  push(makeReading({
    id: 'macd', name: 'MACD 12/26/9', group: 'momentum', formula: 'MACD = EMA12 - EMA26; sinal = EMA9(MACD); histograma = MACD - sinal',
    value: macdLast?.macd ?? null, previous: macdPrev?.macd ?? null, available: macdLast !== null,
    zone: macdLast ? (hist! > 0 ? 'histograma positivo' : hist! < 0 ? 'histograma negativo' : 'neutro') : 'indisponível',
    signal: macdSignal, strength: macdStrength,
    limitations: ['Necessita >= 35 candles fechados; em séries curtas fica indisponível.'],
  }))

  const bbSignal: IndicatorSignal = !bb ? 'indisponivel' : bb.percentB >= 0.95 ? 'bearish' : bb.percentB <= 0.05 ? 'bullish' : bb.percentB > 0.55 ? 'bullish' : bb.percentB < 0.45 ? 'bearish' : 'neutral'
  const bbStrength = !bb ? 0 : clamp(Math.abs(bb.percentB - 0.5) * 1.4 + (bb.percentB >= 0.95 || bb.percentB <= 0.05 ? 0.2 : 0), 0.1, 0.85)
  push(makeReading({
    id: 'bollinger', name: 'Bollinger 20/2', group: 'volatility', formula: 'Banda = SMA20 ± 2·desvio-padrão; %B = (preço - inferior)/(superior - inferior)',
    value: bb?.percentB ?? null, previous: bbPrev?.percentB ?? null, available: !!bb,
    zone: !bb ? 'indisponível' : bb.percentB >= 0.95 ? 'acima/na banda superior' : bb.percentB <= 0.05 ? 'abaixo/na banda inferior' : bb.percentB > 0.8 ? 'banda superior' : bb.percentB < 0.2 ? 'banda inferior' : 'entre bandas',
    signal: bbSignal, strength: bbStrength,
    limitations: ['Em tendência forte o preço pode permanecer na banda (walking); extremos não garantem reversão.'],
  }))
  push(makeReading({
    id: 'atr14', name: 'ATR 14', group: 'volatility', formula: 'ATR = média móvel (Wilder) do True Range (14)',
    value: atr14, previous: prevValue(atrArr, 1), available: atr14 !== null,
    zone: atrPct === null ? 'indisponível' : `${round(atrPct, 4)}% do preço`, signal: 'neutral', strength: 0,
    limitations: ['Mede volatilidade, não direção.'],
  }))
  push(makeReading({
    id: 'adx14', name: 'ADX 14', group: 'trend', formula: 'ADX = média de DX (+DI/-DI), Wilder 14',
    value: adx14, previous: prevValue(adxArr, 1), available: adx14 !== null,
    zone: adx14 === null ? 'indisponível' : adx14 >= 25 ? 'tendência forte' : adx14 < 18 ? 'tendência fraca/lateral' : 'transição',
    signal: 'neutral', strength: adx14 === null ? 0 : clamp(adx14 / 50, 0.1, 0.8),
    limitations: ['ADX mede força da tendência, não direção; requer >= 28 candles fechados.'],
  }))

  const stochK = stoch?.k ?? null
  const stochD = stoch?.d ?? null
  const stochZone = stochK === null ? 'indisponível' : stochK >= 80 ? 'sobrecompra' : stochK <= 20 ? 'sobrevenda' : 'zona intermediária'
  const stochSignal: IndicatorSignal = stochK === null || stochD === null ? 'indisponivel' : stochK > stochD ? (stochK < 80 ? 'bullish' : 'neutral') : stochK < stochD ? (stochK > 20 ? 'bearish' : 'neutral') : 'neutral'
  push(makeReading({
    id: 'stochastic', name: 'Estocástico 14,3,3', group: 'oscillator', formula: '%K = 100·(fech - mín14)/(máx14 - mín14), suavizado; %D = SMA3(%K)',
    value: stochK, previous: stochPrev?.k ?? null, available: stochK !== null && stochD !== null,
    zone: stochZone, signal: stochSignal, strength: stochK !== null && stochD !== null ? clamp(Math.abs(stochK - stochD) / 30, 0.1, 0.75) : 0,
    limitations: ['Em tendência forte pode permanecer em sobrecompra/sobrevenda.'],
  }))
  const cciSignal: IndicatorSignal = cci20 === null ? 'indisponivel' : cci20 > 100 ? 'bullish' : cci20 < -100 ? 'bearish' : cci20 > 20 ? 'bullish' : cci20 < -20 ? 'bearish' : 'neutral'
  push(makeReading({
    id: 'cci20', name: 'CCI 20', group: 'oscillator', formula: 'CCI = (TP - SMA20(TP)) / (0,015 · desvio médio)',
    value: cci20, previous: cciPrev, available: cci20 !== null,
    zone: cci20 === null ? 'indisponível' : cci20 > 100 ? 'sobrecompra forte' : cci20 < -100 ? 'sobrevenda forte' : 'normal',
    signal: cciSignal, strength: cci20 === null ? 0 : clamp(Math.abs(cci20) / 220, 0.1, 0.8),
    limitations: ['Oscilador sensível a ruído; extremos podem persistir.'],
  }))
  const wrSignal: IndicatorSignal = wr === null ? 'indisponivel' : wr > -20 ? 'bearish' : wr < -80 ? 'bullish' : wr > -50 ? 'bearish' : 'bullish'
  push(makeReading({
    id: 'williamsR', name: 'Williams %R 14', group: 'oscillator', formula: '%R = -100·(máx14 - fech)/(máx14 - mín14)',
    value: wr, previous: wrPrev, available: wr !== null,
    zone: wr === null ? 'indisponível' : wr > -20 ? 'sobrecompra' : wr < -80 ? 'sobrevenda' : 'intermediário',
    signal: wrSignal, strength: wr === null ? 0 : clamp(Math.abs(wr + 50) / 55, 0.1, 0.8),
    limitations: ['Leitura de reversão em extremos exige confirmação de preço.'],
  }))
  const rocSignal: IndicatorSignal = roc5 === null ? 'indisponivel' : roc5 > 0.02 ? 'bullish' : roc5 < -0.02 ? 'bearish' : 'neutral'
  push(makeReading({
    id: 'roc5', name: 'ROC 5', group: 'momentum', formula: 'ROC = (fech/fech[-5] - 1)·100',
    value: roc5, previous: rocPrev, available: roc5 !== null,
    zone: roc5 === null ? 'indisponível' : roc5 > 0 ? 'variação positiva' : roc5 < 0 ? 'variação negativa' : 'estável',
    signal: rocSignal, strength: roc5 === null ? 0 : clamp(Math.abs(roc5) / 0.6, 0.1, 0.7),
    limitations: ['Normalizado em % do preço; comparar com volatilidade do timeframe.'],
  }))
  const momSignal: IndicatorSignal = mom10 === null ? 'indisponivel' : mom10 > 0 ? 'bullish' : mom10 < 0 ? 'bearish' : 'neutral'
  push(makeReading({
    id: 'momentum10', name: 'Momentum 10', group: 'momentum', formula: 'Momento = fech - fech[-10]',
    value: mom10, previous: momPrev, available: mom10 !== null,
    zone: mom10 === null ? 'indisponível' : mom10 > 0 ? 'positivo' : mom10 < 0 ? 'negativo' : 'neutro',
    signal: momSignal, strength: mom10 === null ? 0 : clamp(Math.abs(mom10) / Math.max(atr14 ?? 0, 0.0001) / 2.5, 0.1, 0.75),
    limitations: ['Escala depende do ativo; em séries curtas pode ser ruidoso.'],
  }))

  const vwapSignal: IndicatorSignal = vwap === null ? 'indisponivel' : last.close > vwap ? 'bullish' : last.close < vwap ? 'bearish' : 'neutral'
  push(makeReading({
    id: 'vwap', name: 'VWAP 20 (volume real)', group: 'trend', formula: 'VWAP = Σ(TP·Volume)/Σ(Volume) nas últimas 20 barras',
    value: vwap, previous: vwapPrev, available: vwap !== null && volumes !== null,
    zone: vwap === null ? 'sem volume real' : last.close > vwap ? 'preço acima do VWAP' : 'preço abaixo do VWAP',
    signal: vwapSignal, strength: vwap === null ? 0 : clamp(Math.abs(last.close - vwap) / Math.max(atr14 ?? 0.0001, 0.0001), 0.15, 0.8),
    limitations: ['Sem volume real não há VWAP; proxy por range não é usado como VWAP.'],
  }))
  push(makeReading({
    id: 'obv', name: 'OBV (volume real)', group: 'volume', formula: 'OBV = soma acumulada de ±volume conforme direção do fechamento',
    value: obv, previous: obvPrev, available: obv !== null && volumes !== null,
    zone: obv === null ? 'sem volume real' : obvSlopeUp ? 'inclinação compradora' : 'inclinação vendedora',
    signal: obv === null ? 'indisponivel' : obvSlopeUp ? 'bullish' : 'bearish',
    strength: obv === null ? 0 : 0.5,
    limitations: ['Calculado apenas com volume real; sem volume fica indisponível.'],
  }))

  // Viés agrupado (-1..+1) com pesos por leitura disponível.
  const groupWeights: Record<string, number> = { momentum: 1, oscillator: 0.8, trend: 0.9, volatility: 0.45, volume: 0.6 }
  const sums: Record<string, number> = { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 }
  const weights: Record<string, number> = { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 }
  let directionalAbs = 0
  let signedTotal = 0
  for (const r of readings) {
    if (!r.available || r.signal === 'indisponivel') continue
    if (r.id === 'atr14' || r.id === 'adx14') continue
    const sign = r.signal === 'bullish' ? 1 : r.signal === 'bearish' ? -1 : 0
    if (sign === 0) continue
    const w = groupWeights[r.group] ?? 0.6
    const signed = sign * r.strength * w
    sums[r.group] += signed
    weights[r.group] += w
    signedTotal += signed
    directionalAbs += Math.abs(signed)
  }
  const groupedBias = {
    trend: weights.trend > 0 ? round(clamp(sums.trend / weights.trend, -1, 1), 2) : 0,
    momentum: weights.momentum > 0 ? round(clamp(sums.momentum / weights.momentum, -1, 1), 2) : 0,
    oscillator: weights.oscillator > 0 ? round(clamp(sums.oscillator / weights.oscillator, -1, 1), 2) : 0,
    volatility: weights.volatility > 0 ? round(clamp(sums.volatility / weights.volatility, -1, 1), 2) : 0,
    volume: weights.volume > 0 ? round(clamp(sums.volume / weights.volume, -1, 1), 2) : 0,
  }
  // Magnitude factor: leituras com força média baixa (típicas de ruído/lateralidade)
  // não devem saturar o viés só porque apontam para o mesmo lado.
  const directionalWeight = Object.values(weights).reduce((a, b) => a + b, 0)
  const meanStrength = directionalWeight > 0 ? clamp(directionalAbs / directionalWeight, 0, 1) : 0
  const magnitudeFactor = directionalAbs > 0 ? clamp(0.3 + meanStrength * 1.15, 0, 1) : 0
  const confluenceScore = directionalAbs > 0 ? Math.round(clamp((Math.abs(signedTotal) / directionalAbs) * 100 * magnitudeFactor, 0, 100)) : 0
  const biasScore = directionalAbs > 0 ? Math.round(clamp((signedTotal / directionalAbs) * 100 * magnitudeFactor, -100, 100)) : 0
  const bias: BiasDirection = biasScore >= 10 ? 'bullish' : biasScore <= -10 ? 'bearish' : 'neutral'

  const redundancyNotes = uniqStrings([
    'RSI 14, RSI 7, MACD, ROC e Momentum pertencem à mesma família de momento; o consenso aplica teto por família para não somar leituras redundantes.',
    'ADX e ATR são filtros de força/volatilidade (viés neutro), não votos direcionais.',
    ...(ctx.visualRecognition?.rsiVisual?.rsiLineDetected
      ? [`Leitura visual de RSI (sem valor numérico): posição ${ctx.visualRecognition.rsiVisual.position}, direção ${ctx.visualRecognition.rsiVisual.direction}. Não usada como valor de RSI.`]
      : []),
    ...(ctx.visualRecognition?.bollingerVisual?.upperDetected
      ? [`Bollinger visual detectado (bandas: ${ctx.visualRecognition.bollingerVisual.upperDetected ? 'sup ' : ''}${ctx.visualRecognition.bollingerVisual.middleDetected ? 'média ' : ''}${ctx.visualRecognition.bollingerVisual.lowerDetected ? 'inf' : ''}); não substitui o cálculo matemático.`]
      : []),
    ...(!volumes ? ['Volume real ausente: VWAP/OBV indisponíveis (proxy de range não é usado como volume).'] : []),
    ...(n < 35 ? [`Série com ${n} candles: MACD (35) e/ou ADX (28) podem estar indisponíveis.`] : []),
  ], 10)

  const availableCount = readings.filter((r) => r.available).length
  const data: IndicatorData = {
    readings,
    rsi14: rsi14 === null ? null : round(rsi14, 2),
    rsi7: rsi7 === null ? null : round(rsi7, 2),
    macd: {
      line: macdLast?.macd ?? null,
      signal: macdLast?.signal ?? null,
      histogram: hist,
      prevHistogram: prevHist,
    },
    bollinger: {
      upper: bb?.upper ?? null, middle: bb?.middle ?? null, lower: bb?.lower ?? null,
      bandwidth: bb?.bandwidth ?? null, percentB: bb?.percentB ?? null, period: 20, stdDev: 2,
    },
    atr14, atrPct, adx14,
    stochastic: { k: stochK, d: stochD, zone: stochZone },
    cci20: cci20 === null ? null : round(cci20, 2),
    williamsR: wr === null ? null : round(wr, 2),
    momentum10: mom10, roc5: roc5 === null ? null : round(roc5, 3),
    vwap, obv,
    volumeAvailable: volumes !== null,
    confluenceScore,
    groupedBias,
    redundancyNotes,
    summary: `RSI14 ${rsi14 === null ? 'N/D' : round(rsi14, 1)}; MACD hist ${hist === null ? 'N/D' : round(hist, 5)}; ADX ${adx14 === null ? 'N/D' : round(adx14, 1)}; ${availableCount}/${readings.length} leituras disponíveis; viés interno ${biasScore > 0 ? '+' : ''}${biasScore}.`,
  }

  const evidence: EngineOutput<IndicatorData>['evidence'] = [
    { label: 'RSI 14 / RSI 7', value: `${rsi14 === null ? 'N/D' : round(rsi14, 1)} / ${rsi7 === null ? 'N/D' : round(rsi7, 1)}` },
    { label: 'MACD histograma', value: hist === null ? 'N/D' : `${round(hist, 5)} (anterior ${prevHist === null ? 'N/D' : round(prevHist, 5)})` },
    { label: 'Bollinger %B / bandwidth', value: `${bb ? round(bb.percentB, 2) : 'N/D'} / ${bb ? round(bb.bandwidth, 2) : 'N/D'}` },
    { label: 'ADX 14 / ATR%', value: `${adx14 === null ? 'N/D' : round(adx14, 1)} / ${atrPct === null ? 'N/D' : round(atrPct, 3)}` },
    { label: 'Confluência entre indicadores', value: `${confluenceScore}/100 (não é probabilidade)` },
    ...(volumes ? [{ label: 'VWAP/OBV (volume real)', value: `${vwap === null ? 'N/D' : round(vwap, 5)} / OBV ${obv === null ? 'N/D' : round(obv, 2)}` }] : [{ label: 'VWAP/OBV', value: 'indisponíveis (sem volume real)' }]),
  ]

  const confidence = clamp(Math.round(30 + confluenceScore * 0.35 + Math.min(15, availableCount * 1.2) + (n >= 50 ? 8 : n >= 20 ? 4 : 0)), 0, 82)
  const status: EngineOutput<IndicatorData>['status'] = n < 20 || macdLast === null || adx14 === null ? 'partial' : 'success'
  const warnings = uniqStrings([
    ...(rsi14 !== null && (rsi14 >= 70 || rsi14 <= 30) ? [`RSI 14 em ${rsiZone(rsi14)}: leitura de exaustão exige confirmação de preço.`] : []),
    ...(bb && (bb.percentB >= 0.95 || bb.percentB <= 0.05) ? ['Preço em extremo das bandas de Bollinger; pode ser continuação em tendência forte.'] : []),
    ...(macdLast === null ? ['MACD indisponível (menos de 35 candles fechados).'] : []),
    ...(adx14 === null ? ['ADX indisponível (menos de 28 candles fechados).'] : []),
  ], 6)

  const output: EngineOutput<IndicatorData> = {
    status,
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 35 ? 1 : n >= 20 ? 0.9 : 0.75), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...(macdLast === null ? ['MACD 12/26/9'] : []),
      ...(adx14 === null ? ['ADX 14'] : []),
      ...(!volumes ? ['volume real (VWAP/OBV)'] : []),
      ...(ctx.formingCandle ? ['fechamento do candle em formação'] : []),
    ], 6),
    limitations,
    warnings,
    evidence,
  }
  return engineResult('indicators', startedAt, output)
}
