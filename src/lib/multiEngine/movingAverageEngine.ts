import { ema, sma, slope as taSlope } from '../engine/ta'
import type {
  BiasDirection,
  EngineOutput,
  EngineResult,
  MovingAverageAnalysisData,
  MovingAverageRow,
  VisualMovingAverageLine,
} from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

function slopeDirection(slopeVal: number | null, threshold: number): MovingAverageRow['slopeDirection'] {
  if (slopeVal === null || !Number.isFinite(slopeVal)) return 'unknown'
  if (slopeVal > threshold) return 'up'
  if (slopeVal < -threshold) return 'down'
  return 'flat'
}

export function analyzeMovingAveragesEngine(ctx: SharedContext): EngineResult<MovingAverageAnalysisData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const n = candles.length
  const last = ctx.lastClosed
  const limitations = [
    'Médias móveis calculadas sobre closes dos candles fechados extraídos (SMA/EMA matemáticas).',
    'A leitura visual de linhas/legendas é registrada separadamente e não inventa períodos ausentes.',
    'Alinhamento e cruzamentos são heurísticos internos, não probabilidades.',
  ]
  const usedData = ['candles fechados (closes)', 'SMA/EMA matemáticas', 'reconhecimento visual de linhas/legendas EMA (quando disponível)']

  if (n < CONFIG.minCandlesForAnalysis || !last) {
    const data: MovingAverageAnalysisData = {
      rows: [],
      alignment: {
        priceAboveEma20: null, priceAboveEma50: null, priceAboveEma100: null,
        ema20AboveEma50: null, ema50AboveEma100: null, order: 'unknown',
      },
      crosses: [],
      visualLines: [],
      legendEntries: [],
      slopeSummary: 'Dados insuficientes.',
      summary: 'Candles fechados insuficientes para médias móveis.',
    }
    const output: EngineOutput<MovingAverageAnalysisData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados.'],
      warnings: ['Série fechada insuficiente para médias móveis.'],
      evidence: [],
    }
    return engineResult('movingAverages', startedAt, output)
  }

  const closes = ctx.derived.closes
  const atr = Math.max(ctx.averageRange, 0.0001)
  const slopeThreshold = Math.max(atr * 0.03, Math.abs(last.close) * 0.0002)
  const priceTol = Math.max(atr * 0.02, Math.abs(last.close) * 0.00005)

  const specs: Array<{ id: string; type: 'SMA' | 'EMA'; period: number }> = [
    { id: 'ema9', type: 'EMA', period: 9 },
    { id: 'ema20', type: 'EMA', period: 20 },
    { id: 'ema50', type: 'EMA', period: 50 },
    { id: 'ema100', type: 'EMA', period: 100 },
    { id: 'ema200', type: 'EMA', period: 200 },
    { id: 'sma20', type: 'SMA', period: 20 },
    { id: 'sma50', type: 'SMA', period: 50 },
    { id: 'sma200', type: 'SMA', period: 200 },
  ]
  const series: Record<string, Array<number | null>> = {}
  const rows: MovingAverageRow[] = specs.map((s) => {
    const arr = s.type === 'EMA' ? ema(closes, s.period) : sma(closes, s.period)
    series[s.id] = arr
    const rawValue = arr[n - 1] ?? null
    const prevRaw = n >= 2 ? arr[n - 2] ?? null : null
    const value = rawValue !== null && Number.isFinite(rawValue) ? round(rawValue, 8) : null
    const previous = prevRaw !== null && Number.isFinite(prevRaw) ? round(prevRaw, 8) : null
    const slopeVal = value === null ? null : taSlope(arr, 4)
    const priceRelation: MovingAverageRow['priceRelation'] = value === null
      ? 'unknown'
      : Math.abs(last.close - value) <= priceTol
        ? 'equal'
        : last.close > value ? 'above' : 'below'
    return {
      id: s.id,
      type: s.type,
      period: s.period,
      value,
      previous,
      slope: slopeVal === null ? null : round(slopeVal, 8),
      slopeDirection: slopeDirection(slopeVal, slopeThreshold),
      priceRelation,
      available: value !== null,
    }
  })
  const rowById = Object.fromEntries(rows.map((r) => [r.id, r]))
  const val = (id: string): number | null => rowById[id]?.value ?? null
  const ema20 = val('ema20')
  const ema50 = val('ema50')
  const ema100 = val('ema100')

  const alignRel = (a: number | null, b: number | null): boolean | null => (a === null || b === null ? null : a > b)
  const priceAboveEma20 = ema20 === null ? null : last.close > ema20
  const priceAboveEma50 = ema50 === null ? null : last.close > ema50
  const priceAboveEma100 = ema100 === null ? null : last.close > ema100
  const ema20AboveEma50 = alignRel(ema20, ema50)
  const ema50AboveEma100 = alignRel(ema50, ema100)

  let order: MovingAverageAnalysisData['alignment']['order'] = 'unknown'
  if (ema20 !== null && ema50 !== null) {
    const bull = last.close > ema20 && ema20 > ema50 && (ema100 === null || ema50 > ema100)
    const bear = last.close < ema20 && ema20 < ema50 && (ema100 === null || ema50 < ema100)
    order = bull ? 'bullish' : bear ? 'bearish' : 'mixed'
  }

  const regimeLabel = String((ctx.regime?.result.meta as any)?.regimeLabel ?? '')
  const adx14 = typeof (ctx.regime?.result.meta as any)?.adx14 === 'number' ? (ctx.regime?.result.meta as any).adx14 : null
  const lateralRegime = /lateral|chop|consolida|range/i.test(regimeLabel) || (adx14 !== null && adx14 < 18)
  const crosses: MovingAverageAnalysisData['crosses'] = []
  const findCross = (pair: string, fastId: string, slowId: string) => {
    const fast = series[fastId]
    const slow = series[slowId]
    if (!fast || !slow) return
    const start = Math.max(1, n - 40)
    let found: MovingAverageAnalysisData['crosses'][number] | null = null
    for (let i = start; i < n; i++) {
      const f = fast[i]
      const s = slow[i]
      const fp = fast[i - 1]
      const sp = slow[i - 1]
      if (f === null || s === null || fp === null || sp === null) continue
      const d = f - s
      const dp = fp - sp
      if (dp <= 0 && d > 0) found = { pair, type: 'bullish', barsAgo: n - 1 - i, reliability: lateralRegime ? 'baixa_em_lateral' : 'normal' }
      else if (dp >= 0 && d < 0) found = { pair, type: 'bearish', barsAgo: n - 1 - i, reliability: lateralRegime ? 'baixa_em_lateral' : 'normal' }
    }
    if (found) crosses.push(found)
  }
  findCross('EMA20/EMA50', 'ema20', 'ema50')
  findCross('EMA50/EMA100', 'ema50', 'ema100')

  const visual = ctx.visualRecognition
  const visualLines: VisualMovingAverageLine[] = (visual?.indicators ?? [])
    .filter((i) => i.region === 'main_chart' && /^(EMA|SMA)/.test(i.indicator))
    .map((i) => {
      const legend = visual?.legend?.entries?.find((e) => e.indicator === i.indicator)
      return {
        name: i.name,
        indicator: i.indicator,
        status: i.status,
        quality: round(i.quality, 0),
        legendText: i.legendMatch?.text ?? legend?.text ?? null,
        notes: [...(i.notes || []), ...(i.legendMatch?.matched ? [`Legenda: ${i.legendMatch.text ?? i.indicator} (${i.legendMatch.source ?? 'visual'})`] : [])].slice(0, 6),
      }
    })
  const legendEntries = (visual?.legend?.entries ?? []).slice(0, 10).map((e) => ({
    text: e.text,
    indicator: e.indicator,
    confidence: round(e.confidence, 0),
    source: e.source,
  }))

  // Cruzamento visual vs calculado (evidência de consistência, sem sobrescrever o cálculo).
  const warnings: string[] = []
  const va = visual?.emaAlignment
  if (va && ema20AboveEma50 !== null && va.ema20AboveEma50 !== null && va.ema20AboveEma50 !== ema20AboveEma50) {
    warnings.push('Alinhamento visual das EMAs (EMA20 x EMA50) diverge do calculado nos candles extraídos; confiança reduzida.')
  }
  if (va && ema50AboveEma100 !== null && va.ema50AboveEma100 !== null && va.ema50AboveEma100 !== ema50AboveEma100) {
    warnings.push('Alinhamento visual das EMAs (EMA50 x EMA100) diverge do calculado nos candles extraídos; confiança reduzida.')
  }

  // Score direcional interno.
  let checks = 0
  let signed = 0
  const addCheck = (cond: boolean | null, weight = 1) => {
    if (cond === null) return
    checks += weight
    signed += cond ? weight : -weight
  }
  if (ema20 !== null) addCheck(last.close > ema20, 1)
  if (ema50 !== null) addCheck(last.close > ema50, 1.2)
  if (ema100 !== null) addCheck(last.close > ema100, 0.8)
  addCheck(ema20AboveEma50, 1.5)
  addCheck(ema50AboveEma100, 1.0)
  let score = checks > 0 ? (signed / checks) * 65 : 0
  const cross20 = crosses.find((c) => c.pair === 'EMA20/EMA50')
  const cross50 = crosses.find((c) => c.pair === 'EMA50/EMA100')
  if (cross20 && cross20.barsAgo <= 5) score += (cross20.type === 'bullish' ? 1 : -1) * 14
  if (cross50 && cross50.barsAgo <= 5) score += (cross50.type === 'bullish' ? 1 : -1) * 10
  const slope20 = rowById.ema20?.slopeDirection
  if (slope20 === 'up') score += 8
  else if (slope20 === 'down') score -= 8
  if (lateralRegime) score *= 0.6
  else if (va && (va.cross20_50 === 'bullish' || va.cross20_50 === 'bearish')) {
    // Leve concordância visual, desde que não contradiga o cálculo.
    const visualDir = va.cross20_50 === 'bullish' ? 1 : -1
    if (Math.sign(score) === visualDir) score += visualDir * 4
  }
  score = Math.round(clamp(score, -100, 100))
  const bias: BiasDirection = score >= 12 ? 'bullish' : score <= -12 ? 'bearish' : 'neutral'

  const slopeParts = ['ema9', 'ema20', 'ema50', 'ema100', 'ema200'].map((id) => {
    const r = rowById[id]
    if (!r || !r.available) return `${id.toUpperCase()} indisponível`
    return `${id.toUpperCase()} ${r.slopeDirection === 'up' ? 'subindo' : r.slopeDirection === 'down' ? 'caindo' : r.slopeDirection === 'flat' ? 'plana' : 'inclinação N/D'}`
  })
  const slopeSummary = slopeParts.join('; ')

  const availableRows = rows.filter((r) => r.available).length
  const data: MovingAverageAnalysisData = {
    rows,
    alignment: { priceAboveEma20, priceAboveEma50, priceAboveEma100, ema20AboveEma50, ema50AboveEma100, order },
    crosses,
    visualLines,
    legendEntries,
    slopeSummary,
    summary: `Ordem das EMAs: ${order}; preço ${priceAboveEma20 === null ? 'N/D' : priceAboveEma20 ? 'acima' : 'abaixo'} da EMA20; ${crosses.length} cruzamento(s) recente(s); viés interno ${score > 0 ? '+' : ''}${score}.`,
  }

  const evidence: EngineOutput<MovingAverageAnalysisData>['evidence'] = [
    { label: 'Alinhamento', value: `${order} · preço ${priceAboveEma20 === null ? 'N/D' : priceAboveEma20 ? 'acima' : 'abaixo'} EMA20` },
    ...(ema20 !== null && ema50 !== null ? [{ label: 'EMA20 / EMA50', value: `${round(ema20, 5)} / ${round(ema50, 5)}` }] : []),
    ...(ema100 !== null ? [{ label: 'EMA100', value: round(ema100, 5).toFixed(5) }] : []),
    ...(crosses.length > 0 ? crosses.map((c) => ({ label: `Cruzamento ${c.pair}`, value: `${c.type} há ${c.barsAgo} candle(s) · confiabilidade ${c.reliability}` })) : [{ label: 'Cruzamentos recentes', value: 'nenhum nas últimas 40 barras' }]),
    ...(visualLines.length > 0 ? [{ label: 'Linhas visuais EMA', value: visualLines.map((v) => `${v.indicator}:${v.status}`).join(', ') }] : []),
  ]

  let confidence = clamp(Math.round(25 + (availableRows / specs.length) * 35 + Math.min(20, checks * 3) + (order === 'bullish' || order === 'bearish' ? 10 : 0)), 0, 84)
  if (warnings.length > 0) confidence -= 8
  if (lateralRegime) confidence -= 8
  confidence = clamp(confidence, 0, 100)

  const dataQuality = round(clamp(ctx.baseDataQuality * (n >= 50 ? 1 : n >= 20 ? 0.85 : 0.7), 0, 100), 0)
  const status: EngineOutput<MovingAverageAnalysisData>['status'] =
    availableRows === 0 ? 'insufficient_data' : n < 50 || rowById.ema100?.available === false || rowById.ema200?.available === false ? 'partial' : warnings.length > 0 ? 'partial' : 'success'

  const output: EngineOutput<MovingAverageAnalysisData> = {
    status,
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality,
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...(rowById.ema100?.available === false ? ['EMA100 (>=100 candles)'] : []),
      ...(rowById.ema200?.available === false ? ['EMA200 (>=200 candles)'] : []),
      ...(ctx.formingCandle ? ['fechamento do candle em formação'] : []),
    ], 5),
    limitations: [
      ...limitations,
      ...(lateralRegime ? ['Regime lateral/chop: cruzamentos de médias têm confiabilidade baixa.'] : []),
      ...(visualLines.length === 0 ? ['Nenhuma linha visual de EMA reconhecida na imagem; leitura baseada apenas nos candles extraídos.'] : []),
    ],
    warnings: uniqStrings([
      ...warnings,
      ...(lateralRegime ? ['Regime lateral: cruzamentos de EMA podem gerar sinais falsos.'] : []),
    ], 6),
    evidence,
  }
  return engineResult('movingAverages', startedAt, output)
}
