import type { Candle, Direction } from './types'
import { macd, rsi } from './ta'
import { clamp, formatNum } from './utils'

/**
 * DIVERGÊNCIAS E MOMENTO — NEXUS TRADER
 *
 * Detecta divergências clássicas e ocultas (regular/hidden) entre preço e:
 * - RSI(14) e RSI(7);
 * - histograma MACD(12,26,9);
 * - atividade/volume proxy (range relativo e corpo dos candles; a imagem não
 *   fornece volume real, então usamos amplitude como proxy explícita).
 *
 * Também expõe RSI atual, histograma MACD e exaustão de volatilidade. Tudo é
 * heurístico, offline e determinístico — não é probabilidade calibrada.
 */

export type DivergenceKind = 'regular_bullish' | 'regular_bearish' | 'hidden_bullish' | 'hidden_bearish'
export type DivergenceIndicator = 'RSI' | 'MACD' | 'VOLUME'

export interface DivergenceEvent {
  indicator: DivergenceIndicator
  kind: DivergenceKind
  direction: 'CALL' | 'PUT'
  /** Índice do segundo pivô (mais recente). */
  index: number
  strength: number
  detail: string
}

export interface IndicatorDivergence {
  indicator: DivergenceIndicator
  events: DivergenceEvent[]
  regularBullish: DivergenceEvent[]
  regularBearish: DivergenceEvent[]
  hiddenBullish: DivergenceEvent[]
  hiddenBearish: DivergenceEvent[]
}

export interface DivergenceResult {
  rsi: IndicatorDivergence
  macd: IndicatorDivergence
  volume: IndicatorDivergence
  events: DivergenceEvent[]
  bias: Direction
  score: number
  rsi14: number | null
  rsi7: number | null
  rsiZone: 'sobrecompra' | 'sobrevenda' | 'neutro'
  macdHistogram: number | null
  volumeExhaustion: boolean
  evidences: Array<{ label: string; value: string }>
  reasons: string[]
}

function emptyIndicator(indicator: DivergenceIndicator): IndicatorDivergence {
  return { indicator, events: [], regularBullish: [], regularBearish: [], hiddenBullish: [], hiddenBearish: [] }
}

function findPivots(candles: Candle[], side: 'high' | 'low', lookback = 45, wing = 2): number[] {
  const n = candles.length
  const start = Math.max(wing, n - lookback)
  const pivots: number[] = []
  for (let i = start; i < n - wing; i++) {
    let ok = true
    for (let k = 1; k <= wing; k++) {
      if (side === 'high') {
        if (!(candles[i].high >= candles[i - k].high && candles[i].high >= candles[i + k].high)) { ok = false; break }
      } else if (!(candles[i].low <= candles[i - k].low && candles[i].low <= candles[i + k].low)) { ok = false; break }
    }
    if (ok) pivots.push(i)
  }
  return pivots
}

function classify(
  indicator: DivergenceIndicator,
  priceSide: 'high' | 'low',
  pricePrev: number,
  priceCur: number,
  indPrev: number | null,
  indCur: number | null,
  threshold: number,
  idx: number,
  label: string,
): DivergenceEvent | null {
  if (indPrev === null || indCur === null) return null
  if (priceSide === 'high') {
    // Preço faz topo mais alto
    if (priceCur > pricePrev * 1.0002) {
      if (indCur < indPrev - threshold) {
        const strength = clamp((indPrev - indCur) / (threshold * 3), 0.35, 1)
        return { indicator, kind: 'regular_bearish', direction: 'PUT', index: idx, strength, detail: `preço fez topo mais alto (${formatNum(priceCur, 4)} > ${formatNum(pricePrev, 4)}) enquanto ${label} caiu (${formatNum(indPrev, 3)} → ${formatNum(indCur, 3)}) — divergência de baixa regular` }
      }
    }
    // Preço faz topo mais baixo
    if (priceCur < pricePrev * 0.9998 && indCur > indPrev + threshold) {
      const strength = clamp((indCur - indPrev) / (threshold * 3), 0.3, 0.9)
      return { indicator, kind: 'hidden_bearish', direction: 'PUT', index: idx, strength, detail: `preço fez topo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} → ${formatNum(indCur, 3)}) — divergência de baixa oculta` }
    }
  } else {
    // Preço faz fundo mais baixo
    if (priceCur < pricePrev * 0.9998) {
      if (indCur > indPrev + threshold) {
        const strength = clamp((indCur - indPrev) / (threshold * 3), 0.35, 1)
        return { indicator, kind: 'regular_bullish', direction: 'CALL', index: idx, strength, detail: `preço fez fundo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} → ${formatNum(indCur, 3)}) — divergência de alta regular` }
      }
    }
    // Preço faz fundo mais alto
    if (priceCur > pricePrev * 1.0002 && indCur < indPrev - threshold) {
      const strength = clamp((indPrev - indCur) / (threshold * 3), 0.3, 0.9)
      return { indicator, kind: 'hidden_bullish', direction: 'CALL', index: idx, strength, detail: `preço fez fundo mais alto (${formatNum(priceCur, 4)} > ${formatNum(pricePrev, 4)}) enquanto ${label} caiu (${formatNum(indPrev, 3)} → ${formatNum(indCur, 3)}) — divergência de alta oculta` }
    }
  }
  return null
}

function group(indicator: DivergenceIndicator, events: DivergenceEvent[]): IndicatorDivergence {
  return {
    indicator,
    events,
    regularBullish: events.filter((e) => e.kind === 'regular_bullish'),
    regularBearish: events.filter((e) => e.kind === 'regular_bearish'),
    hiddenBullish: events.filter((e) => e.kind === 'hidden_bullish'),
    hiddenBearish: events.filter((e) => e.kind === 'hidden_bearish'),
  }
}

function collectForSeries(
  candles: Candle[],
  indicator: DivergenceIndicator,
  series: Array<number | null>,
  threshold: number,
  label: string,
): DivergenceEvent[] {
  const events: DivergenceEvent[] = []
  for (const side of ['high', 'low'] as const) {
    const pivots = findPivots(candles, side, 45, 2)
    if (pivots.length < 2) continue
    // Avalia pares consecutivos (até os 3 últimos pivôs) para não perder divergência em andamento.
    const tail = pivots.slice(-3)
    for (let i = 1; i < tail.length; i++) {
      const p1 = tail[i - 1]; const p2 = tail[i]
      // Ignora pivôs muito antigos sem indicador disponível
      const price1 = side === 'high' ? candles[p1].high : candles[p1].low
      const price2 = side === 'high' ? candles[p2].high : candles[p2].low
      const ev = classify(indicator, side, price1, price2, series[p1], series[p2], threshold, p2, label)
      if (ev) events.push(ev)
    }
    // Também compara o último pivô com o candle atual (divergência em formação/no extremo atual).
    const lastPivot = pivots[pivots.length - 1]
    const lastIdx = candles.length - 1
    if (lastPivot < lastIdx - 1) {
      const priceP = side === 'high' ? candles[lastPivot].high : candles[lastPivot].low
      const priceNow = side === 'high' ? candles[lastIdx].high : candles[lastIdx].low
      const evNow = classify(indicator, side, priceP, priceNow, series[lastPivot], series[lastIdx], threshold, lastIdx, label)
      if (evNow) events.push({ ...evNow, strength: evNow.strength * 0.8 })
    }
  }
  // Deduplica por tipo+índice (mantém maior strength)
  const map = new Map<string, DivergenceEvent>()
  for (const e of events) {
    const key = `${e.kind}:${e.index}`
    const prev = map.get(key)
    if (!prev || e.strength > prev.strength) map.set(key, e)
  }
  return [...map.values()].sort((a, b) => b.index - a.index || b.strength - a.strength)
}

export function analyzeDivergences(candles: Candle[]): DivergenceResult {
  const emptyIndicatorSet = () => ({
    rsi: emptyIndicator('RSI'), macd: emptyIndicator('MACD'), volume: emptyIndicator('VOLUME'),
  })
  if (!Array.isArray(candles) || candles.length < 12) {
    const base = emptyIndicatorSet()
    return {
      ...base,
      events: [], bias: 'WAIT', score: 0, rsi14: null, rsi7: null, rsiZone: 'neutro', macdHistogram: null, volumeExhaustion: false,
      evidences: [], reasons: [],
    }
  }
  const n = candles.length
  const closes = candles.map((c) => c.close)
  const avgR = Math.max(candles.slice(-14).reduce((a, c) => a + c.range, 0) / Math.min(14, n), 0.0001)

  // RSI 14 e 7
  const rsi14Arr = rsi(closes, 14)
  const rsi7Arr = rsi(closes, 7)
  // Usa RSI(14) como série principal; se indisponível (série curta), usa RSI(7)
  const rsiSeries: Array<number | null> = rsi14Arr[n - 1] !== null ? rsi14Arr : rsi7Arr
  const rsiEvents = collectForSeries(candles, 'RSI', rsiSeries, 1.6, 'RSI')

  // MACD histograma
  const macdArr = macd(closes, 12, 26, 9)
  const macdSeries: Array<number | null> = macdArr.map((m) => (m ? m.histogram : null))
  const macdEvents = collectForSeries(candles, 'MACD', macdSeries, Math.max(avgR * 0.015, 1e-6), 'MACD (histograma)')

  // Volume/atividade proxy: range relativo normalizado pela média de 14
  const actArr: Array<number | null> = candles.map((c, i) => {
    const from = Math.max(0, i - 13)
    let s = 0
    for (let k = from; k <= i; k++) s += candles[k].range
    const avg = Math.max(s / (i - from + 1), 0.0001)
    return c.range / avg
  })
  const volumeEvents = collectForSeries(candles, 'VOLUME', actArr, 0.18, 'atividade (range proxy)')

  const rsiGroup = group('RSI', rsiEvents)
  const macdGroup = group('MACD', macdEvents)
  const volumeGroup = group('VOLUME', volumeEvents)
  const events = [...rsiEvents, ...macdEvents, ...volumeEvents].sort((a, b) => b.index - a.index || b.strength - a.strength)

  let rawScore = 0
  for (const e of events) {
    // Só eventos recentes (últimos 12 candles) pontuam direção.
    const age = n - 1 - e.index
    if (age > 12) continue
    const decay = 1 - age / 16
    const weight = e.kind.startsWith('regular') ? 0.62 : 0.38
    rawScore += (e.direction === 'CALL' ? 1 : -1) * weight * e.strength * decay
  }
  // Série de RSI atual e zona
  const rsi14 = rsi14Arr[n - 1]
  const rsi7 = rsi7Arr[n - 1]
  const rsiNow = rsi14 ?? rsi7
  const rsiZone: 'sobrecompra' | 'sobrevenda' | 'neutro' = rsiNow === null ? 'neutro' : rsiNow >= 70 ? 'sobrecompra' : rsiNow <= 30 ? 'sobrevenda' : 'neutro'
  const macdNow = macdSeries[n - 1] ?? null

  // Exaustão de volatilidade: range atual muito acima da média e fechamento devolvendo.
  const last = candles[n - 1]
  const prev = candles[n - 2]
  const rangeRel = last.range / avgR
  const volumeExhaustion = rangeRel >= 1.6 && last.range > 0 && Math.abs(last.close - last.open) / last.range <= 0.45
  if (volumeExhaustion && prev) {
    const dir = last.close >= last.open ? -1 : 1
    rawScore += dir * 0.2
  }

  const score = clamp(rawScore, -1.8, 1.8)
  const bias: Direction = score >= 0.45 ? 'CALL' : score <= -0.45 ? 'PUT' : 'WAIT'
  const evidences: Array<{ label: string; value: string }> = []
  const reasons: string[] = []
  evidences.push({ label: 'RSI (14 / 7)', value: `${rsi14 !== null ? formatNum(rsi14, 1) : 'N/D'} / ${rsi7 !== null ? formatNum(rsi7, 1) : 'N/D'} (${rsiZone})` })
  evidences.push({ label: 'MACD histograma', value: macdNow !== null ? formatNum(macdNow, 5) : 'N/D (série curta)' })
  evidences.push({ label: 'Divergências detectadas', value: events.length ? events.slice(0, 4).map((e) => `${e.indicator}:${e.kind.replace('_', ' ')}→${e.direction} (${formatNum(e.strength, 2)})`).join(' | ') : 'nenhuma divergência relevante' })
  for (const e of events.slice(0, 3)) {
    reasons.push(`Divergência ${e.indicator} (${e.kind === 'regular_bullish' ? 'alta regular' : e.kind === 'regular_bearish' ? 'baixa regular' : e.kind === 'hidden_bullish' ? 'alta oculta' : 'baixa oculta'}): ${e.detail}.`)
  }
  if (volumeExhaustion) reasons.push(`Exaustão de volatilidade: range ${formatNum(rangeRel, 2)}x a média com corpo fraco (${formatNum(Math.abs(last.close - last.open) / Math.max(last.range, 0.0001) * 100, 0)}%) — possível clímax.`)

  return {
    rsi: rsiGroup, macd: macdGroup, volume: volumeGroup, events,
    bias, score, rsi14, rsi7, rsiZone, macdHistogram: macdNow, volumeExhaustion,
    evidences, reasons,
  }
}
