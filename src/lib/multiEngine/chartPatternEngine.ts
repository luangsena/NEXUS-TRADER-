import { detectChartPatterns, type ChartFigureMatch } from '../engine/chartPatterns'
import type {
  BiasDirection,
  ChartPatternEngineData,
  ChartPatternFinding,
  EngineOutput,
  EngineResult,
} from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

interface Pivot {
  idx: number
  price: number
}

const GEOMETRY_LIMITATION = 'Reconhecimento geométrico heurístico sobre candles fechados; aproximação de figura, não garantia de rompimento.'

function findPivots(candles: SharedContext['candles'], wing = 2): { highs: Pivot[]; lows: Pivot[] } {
  const highs: Pivot[] = []
  const lows: Pivot[] = []
  const n = candles.length
  for (let i = wing; i < n - wing; i++) {
    const c = candles[i]
    let isHigh = true
    let isLow = true
    for (let k = 1; k <= wing; k++) {
      if (!(c.high >= candles[i - k].high && c.high > candles[i + k].high)) isHigh = false
      if (!(c.low <= candles[i - k].low && c.low < candles[i + k].low)) isLow = false
    }
    if (isHigh) highs.push({ idx: i, price: c.high })
    if (isLow) lows.push({ idx: i, price: c.low })
  }
  return { highs, lows }
}

function avgRangeOf(candles: SharedContext['candles']): number {
  const s = candles.slice(-14)
  if (s.length === 0) return 0.0001
  return Math.max(s.reduce((a, c) => a + c.range, 0) / s.length, 0.0001)
}

function indexList(candles: SharedContext['candles'], from: number, to: number, max = 20): number[] {
  const start = Math.max(0, Math.min(from, candles.length - 1))
  const end = Math.max(start, Math.min(to, candles.length - 1))
  const span = end - start + 1
  const step = Math.max(1, Math.ceil(span / max))
  const out: number[] = []
  for (let i = start; i <= end; i += step) out.push(candles[i].index)
  if (out[out.length - 1] !== candles[end].index) out.push(candles[end].index)
  return out
}

function mapLegacyFamily(kind: ChartFigureMatch['kind']): ChartPatternFinding['family'] {
  switch (kind) {
    case 'BULLISH_FLAG':
    case 'BEARISH_FLAG':
      return 'flag_pennant'
    case 'ASCENDING_TRIANGLE':
    case 'DESCENDING_TRIANGLE':
      return 'triangle'
    case 'FALLING_WEDGE':
    case 'RISING_WEDGE':
      return 'wedge'
    case 'DOUBLE_BOTTOM':
    case 'DOUBLE_TOP':
      return 'reversal'
    case 'INVERSE_HEAD_SHOULDERS':
    case 'HEAD_SHOULDERS':
      return 'head_shoulders'
    default:
      return 'other'
  }
}

function mapLegacy(f: ChartFigureMatch, candles: SharedContext['candles']): ChartPatternFinding {
  return {
    id: `legacy_${f.kind.toLowerCase()}`,
    patternName: f.nameEn || f.kind,
    patternNamePt: f.name || f.nameEn,
    family: mapLegacyFamily(f.kind),
    directionBias: f.direction === 'CALL' ? 'bullish' : 'bearish',
    patternType: f.patternType === 'reversal' ? 'reversal' : 'continuation',
    confirmed: f.confirmed,
    confirmationStatus: f.confirmed ? 'confirmed' : 'forming',
    candleIndexes: indexList(candles, f.startIndex, f.endIndex),
    geometry: f.description,
    necklineOrBreakout: f.keyLevel,
    invalidation: f.confirmed
      ? 'Retorno consistente para dentro da figura após o rompimento invalida o gatilho.'
      : 'Fechamento contra a direção esperada antes do rompimento invalida a formação.',
    strengthScore: round(clamp(f.strength, 0, 1), 2),
    source: 'legacy',
    limitations: ['Detector legado de figuras (chartPatterns.ts) reutilizado; leitura geométrica heurística.'],
  }
}

function detectGeometryPatterns(ctx: SharedContext): ChartPatternFinding[] {
  const candles = ctx.candles
  const n = candles.length
  const out: ChartPatternFinding[] = []
  const last = candles[n - 1]
  if (!last || n < 12) return out
  const atr = avgRangeOf(candles)
  const tol = atr * 0.4
  const { highs, lows } = findPivots(candles, 2)
  const recentHighs = highs.filter((p) => p.idx >= n - 70)
  const recentLows = lows.filter((p) => p.idx >= n - 70)
  const buffer = atr * 0.08

  // ----- Topo triplo / Fundo triplo -----
  if (recentHighs.length >= 3) {
    const hs = recentHighs.slice(-3)
    const maxH = Math.max(...hs.map((h) => h.price))
    const minH = Math.min(...hs.map((h) => h.price))
    const spaced = hs[1].idx - hs[0].idx >= 3 && hs[2].idx - hs[1].idx >= 3 && hs[2].idx - hs[0].idx <= 60
    if (spaced && maxH - minH <= tol * 1.25) {
      const betweenLows = recentLows.filter((l) => l.idx > hs[0].idx && l.idx < hs[2].idx)
      const neckline = betweenLows.length > 0 ? Math.min(...betweenLows.map((l) => l.price)) : null
      const confirmed = neckline !== null && last.close < neckline - buffer
      out.push({
        id: 'triple_top',
        patternName: 'Triple Top',
        patternNamePt: 'Topo Triplo',
        family: 'reversal',
        directionBias: 'bearish',
        patternType: 'reversal',
        confirmed,
        confirmationStatus: confirmed ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, hs[0].idx, n - 1),
        geometry: `Três topos próximos (${hs.map((h) => round(h.price, 5)).join(', ')}; amplitude ${round(maxH - minH, 5)} <= tolerância ${round(tol * 1.25, 5)}).`,
        necklineOrBreakout: neckline === null ? null : round(neckline, 8),
        invalidation: `Fechamento acima de ${round(maxH + buffer, 5)} invalida o topo triplo.`,
        strengthScore: round(clamp(0.55 + (1 - (maxH - minH) / Math.max(tol * 1.25, 1e-9)) * 0.18 + (confirmed ? 0.15 : 0), 0, 0.95), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Topo triplo exige confirmação abaixo do neckline (linha dos vales intermediários).'],
      })
    }
  }
  if (recentLows.length >= 3) {
    const ls = recentLows.slice(-3)
    const maxL = Math.max(...ls.map((l) => l.price))
    const minL = Math.min(...ls.map((l) => l.price))
    const spaced = ls[1].idx - ls[0].idx >= 3 && ls[2].idx - ls[1].idx >= 3 && ls[2].idx - ls[0].idx <= 60
    if (spaced && maxL - minL <= tol * 1.25) {
      const betweenHighs = recentHighs.filter((h) => h.idx > ls[0].idx && h.idx < ls[2].idx)
      const neckline = betweenHighs.length > 0 ? Math.max(...betweenHighs.map((h) => h.price)) : null
      const confirmed = neckline !== null && last.close > neckline + buffer
      out.push({
        id: 'triple_bottom',
        patternName: 'Triple Bottom',
        patternNamePt: 'Fundo Triplo',
        family: 'reversal',
        directionBias: 'bullish',
        patternType: 'reversal',
        confirmed,
        confirmationStatus: confirmed ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, ls[0].idx, n - 1),
        geometry: `Três fundos próximos (${ls.map((l) => round(l.price, 5)).join(', ')}; amplitude ${round(maxL - minL, 5)} <= tolerância ${round(tol * 1.25, 5)}).`,
        necklineOrBreakout: neckline === null ? null : round(neckline, 8),
        invalidation: `Fechamento abaixo de ${round(minL - buffer, 5)} invalida o fundo triplo.`,
        strengthScore: round(clamp(0.55 + (1 - (maxL - minL) / Math.max(tol * 1.25, 1e-9)) * 0.18 + (confirmed ? 0.15 : 0), 0, 0.95), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Fundo triplo exige confirmação acima do neckline (linha dos picos intermediários).'],
      })
    }
  }

  // ----- Triângulo simétrico -----
  const h2 = recentHighs.slice(-2)
  const l2 = recentLows.slice(-2)
  if (h2.length === 2 && l2.length === 2 && h2[1].idx - h2[0].idx >= 3 && l2[1].idx - l2[0].idx >= 3 && h2[0].idx >= n - 60 && l2[0].idx >= n - 60) {
    const highsDown = h2[1].price < h2[0].price - tol * 0.25
    const lowsUp = l2[1].price > l2[0].price + tol * 0.25
    const r1 = h2[0].price - l2[0].price
    const r2 = h2[1].price - l2[1].price
    const converged = r1 > 0 && r2 > 0 && r2 < r1 * 0.82
    const highOverlap = l2[0].price < h2[1].price && l2[1].price < h2[0].price
    if (highsDown && lowsUp && converged && highOverlap) {
      const upper = Math.max(h2[0].price, h2[1].price)
      const breakUp = last.close > upper + buffer && last.close > h2[1].price
      const lower = Math.max(h2[1].idx, l2[1].idx) >= 0 ? Math.min(l2[0].price, l2[1].price) : l2[1].price
      const breakDown = last.close < lower - buffer && last.close < l2[1].price
      const confirmed = breakUp || breakDown
      const bias: BiasDirection = breakUp ? 'bullish' : breakDown ? 'bearish' : 'neutral'
      out.push({
        id: 'symmetrical_triangle',
        patternName: 'Symmetrical Triangle',
        patternNamePt: 'Triângulo Simétrico',
        family: 'triangle',
        directionBias: bias,
        patternType: 'bilateral',
        confirmed,
        confirmationStatus: confirmed ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos descendentes (${round(h2[0].price, 5)} → ${round(h2[1].price, 5)}) e fundos ascendentes (${round(l2[0].price, 5)} → ${round(l2[1].price, 5)}); range ${round(r1, 5)} → ${round(r2, 5)} (convergência).`,
        necklineOrBreakout: round(breakUp ? upper : breakDown ? lower : upper, 8),
        invalidation: 'Fechamento de volta ao interior após rompimento invalida o gatilho; sem rompimento, a figura permanece bilateral.',
        strengthScore: round(clamp(0.45 + (1 - r2 / r1) * 0.3 + (confirmed ? 0.15 : 0), 0.35, 0.9), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Triângulo simétrico é bilateral até o rompimento; não antecipa direção.'],
      })
    }
  }

  // ----- Retângulo / range -----
  if (h2.length === 2 && l2.length === 2) {
    const highsFlat = Math.abs(h2[1].price - h2[0].price) <= tol
    const lowsFlat = Math.abs(l2[1].price - l2[0].price) <= tol
    const spanOk = h2[1].idx - h2[0].idx >= 4 && l2[1].idx - l2[0].idx >= 4 && Math.max(h2[1].idx, l2[1].idx) - Math.min(h2[0].idx, l2[0].idx) <= 60
    const rangeTop = Math.max(h2[0].price, h2[1].price)
    const rangeBottom = Math.min(l2[0].price, l2[1].price)
    if (highsFlat && lowsFlat && spanOk && rangeTop > rangeBottom + atr * 0.8) {
      const breakUp = last.close > rangeTop + buffer
      const breakDown = last.close < rangeBottom - buffer
      const confirmed = breakUp || breakDown
      out.push({
        id: 'rectangle_range',
        patternName: 'Rectangle / Trading Range',
        patternNamePt: 'Retângulo / Faixa Lateral',
        family: 'channel_rectangle',
        directionBias: breakUp ? 'bullish' : breakDown ? 'bearish' : 'neutral',
        patternType: 'bilateral',
        confirmed,
        confirmationStatus: confirmed ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos estáveis ~${round(rangeTop, 5)} e fundos estáveis ~${round(rangeBottom, 5)} ( amplitudes ${round(Math.abs(h2[1].price - h2[0].price), 5)} e ${round(Math.abs(l2[1].price - l2[0].price), 5)} <= ${round(tol, 5)}).`,
        necklineOrBreakout: round(breakUp ? rangeTop : breakDown ? rangeBottom : rangeTop, 8),
        invalidation: 'Sem rompimento com fechamento, a faixa permanece bilateral; falso rompimento retorna ao range.',
        strengthScore: round(clamp(0.45 + (1 - (Math.abs(h2[1].price - h2[0].price) + Math.abs(l2[1].price - l2[0].price)) / (tol * 2.2)) * 0.2 + (confirmed ? 0.15 : 0), 0.35, 0.88), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Retângulo exige rompimento confirmado para direção; dentro da faixa o viés é neutro.'],
      })
    }
  }

  // ----- Canal ascendente/descendente -----
  if (h2.length === 2 && l2.length === 2) {
    const dh = h2[1].price - h2[0].price
    const dl = l2[1].price - l2[0].price
    const sameDir = (dh > tol * 0.45 && dl > tol * 0.45) || (dh < -tol * 0.45 && dl < -tol * 0.45)
    const slopeRatio = Math.abs(dh) > 1e-9 && Math.abs(dl) > 1e-9 ? Math.max(Math.abs(dh), Math.abs(dl)) / Math.min(Math.abs(dh), Math.abs(dl)) : 99
    const spanOk = h2[1].idx - h2[0].idx >= 4 && l2[1].idx - l2[0].idx >= 4 && Math.max(h2[1].idx, l2[1].idx) - Math.min(h2[0].idx, l2[0].idx) <= 60
    if (sameDir && slopeRatio <= 2.4 && spanOk) {
      const up = dh > 0
      const breakWith = up ? last.close > Math.max(h2[0].price, h2[1].price) + buffer : last.close < Math.min(l2[0].price, l2[1].price) - buffer
      const breakAgainst = up ? last.close < Math.min(l2[0].price, l2[1].price) - buffer : last.close > Math.max(h2[0].price, h2[1].price) + buffer
      out.push({
        id: up ? 'ascending_channel' : 'descending_channel',
        patternName: up ? 'Ascending Channel' : 'Descending Channel',
        patternNamePt: up ? 'Canal Ascendente' : 'Canal Descendente',
        family: 'channel_rectangle',
        directionBias: breakAgainst ? (up ? 'bearish' : 'bullish') : up ? 'bullish' : 'bearish',
        patternType: 'continuation',
        confirmed: breakWith || breakAgainst,
        confirmationStatus: breakWith || breakAgainst ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos e fundos ${up ? 'ascendentes' : 'descendentes'} com inclinações proporcionais (${round(dh, 5)} / ${round(dl, 5)}).`,
        necklineOrBreakout: round(up ? Math.max(h2[0].price, h2[1].price) : Math.min(l2[0].price, l2[1].price), 8),
        invalidation: up ? 'Fechamento abaixo do canal ascendente sugere perda de continuidade.' : 'Fechamento acima do canal descendente sugere perda de continuidade.',
        strengthScore: round(clamp(0.45 + (sameDir ? 0.12 : 0) + (breakWith || breakAgainst ? 0.12 : 0), 0.35, 0.82), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Canal é contexto de continuação; rompimentos contra o canal podem indicar reversão.'],
      })
    }
  }

  // ----- Arredondamento (fundo/topo) e Xícara com Alça -----
  if (n >= 24) {
    const winLen = Math.min(48, n)
    const win = candles.slice(-winLen)
    const third = Math.floor(winLen / 3)
    const avgOf = (arr: SharedContext['candles']) => arr.reduce((a, c) => a + c.close, 0) / Math.max(1, arr.length)
    const first = win.slice(0, third)
    const middle = win.slice(third, 2 * third)
    const lastThird = win.slice(2 * third)
    const a1 = avgOf(first)
    const am = avgOf(middle)
    const a3 = avgOf(lastThird)
    const rimHigh = Math.max(...first.map((c) => c.high), ...lastThird.map((c) => c.high))
    const rimLow = Math.min(...first.map((c) => c.low), ...lastThird.map((c) => c.low))
    const midLow = Math.min(...middle.map((c) => c.low))
    const midHigh = Math.max(...middle.map((c) => c.high))
    const depthDown = (Math.max(a1, a3) - Math.min(am, midLow)) >= atr * 1.1
    const depthUp = (Math.max(am, midHigh) - Math.min(a1, a3)) >= atr * 1.1
    const roundingBottom = depthDown && am < a1 - atr * 0.35 && am < a3 - atr * 0.25 && midLow <= rimLow + atr * 0.15 && a3 > am + atr * 0.2
    if (roundingBottom) {
      const breakout = last.close > rimHigh + buffer
      out.push({
        id: 'rounding_bottom',
        patternName: 'Rounding Bottom',
        patternNamePt: 'Fundo Arredondado',
        family: 'rounding',
        directionBias: 'bullish',
        patternType: 'reversal',
        confirmed: breakout,
        confirmationStatus: breakout ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, n - winLen, n - 1),
        geometry: `Formato em U aproximado: médias das terças partes ${round(a1, 5)} → ${round(am, 5)} → ${round(a3, 5)}; mínima central ${round(midLow, 5)}; borda ${round(rimHigh, 5)}.`,
        necklineOrBreakout: round(rimHigh, 8),
        invalidation: `Fechamento abaixo da mínima central (${round(midLow, 5)}) invalida o fundo arredondado.`,
        strengthScore: round(clamp(0.45 + (breakout ? 0.18 : 0) + clamp((Math.max(a1, a3) - am) / (atr * 3), 0, 0.2), 0.35, 0.88), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Fundo arredondado depende de confirmação acima da borda; formato em U é aproximado por terços.'],
      })
      // Xícara com alça: U + pullback curto próximo da borda direita.
      if (winLen >= 30) {
        const handle = win.slice(-Math.min(8, Math.floor(winLen * 0.22)))
        const handleHigh = Math.max(...handle.map((c) => c.high))
        const handleLow = Math.min(...handle.map((c) => c.low))
        const cupDepth = rimHigh - midLow
        const handleDepth = handleHigh - handleLow
        const shallow = handleDepth <= Math.max(cupDepth * 0.45, atr * 0.4)
        const aboveMid = handleLow >= midLow + cupDepth * 0.45
        const nearRim = rimHigh - handleHigh <= Math.max(cupDepth * 0.3, atr * 0.6)
        if (shallow && aboveMid && nearRim && cupDepth > atr * 1.4) {
          const confirmed = last.close > rimHigh + buffer
          out.push({
            id: 'cup_handle',
            patternName: 'Cup and Handle',
            patternNamePt: 'Xícara com Alça',
            family: 'cup_handle',
            directionBias: 'bullish',
            patternType: 'continuation',
            confirmed,
            confirmationStatus: confirmed ? 'confirmed' : 'forming',
            candleIndexes: indexList(candles, n - winLen, n - 1),
            geometry: `Xícara aproximada (profundidade ${round(cupDepth, 5)}) com alça rasa de ${handle.length} candles (profundidade ${round(handleDepth, 5)}) próxima à borda ${round(rimHigh, 5)}.`,
            necklineOrBreakout: round(rimHigh, 8),
            invalidation: `Queda abaixo da mínima da alça (${round(handleLow, 5)}) ou da metade da xícara invalida a figura.`,
            strengthScore: round(clamp(0.5 + (confirmed ? 0.18 : 0) + (shallow ? 0.08 : 0), 0.35, 0.88), 2),
            source: 'geometry',
            limitations: [GEOMETRY_LIMITATION, 'Xícara com alça é aproximação geométrica grosseira (sem escala de tempo/preço absoluta).'],
          })
        }
      }
    }
    const roundingTop = depthUp && am > a1 + atr * 0.35 && am > a3 + atr * 0.25 && midHigh >= rimHigh - atr * 0.15 && a3 < am - atr * 0.2
    if (roundingTop) {
      const breakdown = last.close < rimLow - buffer
      out.push({
        id: 'rounding_top',
        patternName: 'Rounding Top',
        patternNamePt: 'Topo Arredondado',
        family: 'rounding',
        directionBias: 'bearish',
        patternType: 'reversal',
        confirmed: breakdown,
        confirmationStatus: breakdown ? 'confirmed' : 'forming',
        candleIndexes: indexList(candles, n - winLen, n - 1),
        geometry: `Formato de cúpula aproximado: médias das terças partes ${round(a1, 5)} → ${round(am, 5)} → ${round(a3, 5)}; máxima central ${round(midHigh, 5)}; borda ${round(rimLow, 5)}.`,
        necklineOrBreakout: round(rimLow, 8),
        invalidation: `Fechamento acima da máxima central (${round(midHigh, 5)}) invalida o topo arredondado.`,
        strengthScore: round(clamp(0.45 + (breakdown ? 0.18 : 0) + clamp((am - Math.min(a1, a3)) / (atr * 3), 0, 0.2), 0.35, 0.88), 2),
        source: 'geometry',
        limitations: [GEOMETRY_LIMITATION, 'Topo arredondado depende de confirmação abaixo da borda; formato é aproximado por terços.'],
      })
    }
  }

  return out
}

export function analyzeChartPatternEngine(ctx: SharedContext): EngineResult<ChartPatternEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const limitations = [
    'Figuras gráficas são reconhecidas por regras geométricas sobre candles fechados; padrões em formação não são confirmação.',
    'Reconhecimento é heurístico e pode falhar em gráficos ruidosos ou escalas não calibradas.',
    'Força da figura é heurística interna; não representa probabilidade de rompimento.',
  ]
  const usedData = ['candles fechados', 'detector legado de figuras (chartPatterns.ts)', 'detectores geométricos complementares (triplas, triângulo simétrico, retângulo, canal, arredondamento, xícara)']
  if (candles.length < CONFIG.minCandlesForAnalysis) {
    const data: ChartPatternEngineData = {
      patterns: [], confirmedPatterns: [], formingPatterns: [],
      supportResistance: { support: null, resistance: null },
      netDirection: 'no_edge', netScore: 0,
      limitations: [...limitations, 'Candles fechados insuficientes.'],
    }
    const output: EngineOutput<ChartPatternEngineData> = {
      status: 'insufficient_data', data, bias: 'no_edge', biasScore: 0, confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0), usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: data.limitations, warnings: ['Série fechada insuficiente para figuras gráficas.'], evidence: [],
    }
    return engineResult('chartPatterns', startedAt, output)
  }

  let legacyMatches: ChartFigureMatch[] = []
  try {
    legacyMatches = detectChartPatterns(candles)
  } catch {
    legacyMatches = []
  }
  const legacy = legacyMatches.map((f) => mapLegacy(f, candles))
  let geometry: ChartPatternFinding[] = []
  try {
    geometry = detectGeometryPatterns(ctx)
  } catch {
    geometry = []
  }

  // Deduplica por id (mantém o de maior força) e limita quantidade.
  const byId = new Map<string, ChartPatternFinding>()
  for (const p of [...legacy, ...geometry]) {
    const prev = byId.get(p.id)
    if (!prev || p.strengthScore > prev.strengthScore) byId.set(p.id, p)
  }
  const patterns = Array.from(byId.values()).sort((a, b) => b.strengthScore - a.strengthScore).slice(0, 14)
  const confirmedPatterns = patterns.filter((p) => p.confirmed)
  const formingPatterns = patterns.filter((p) => !p.confirmed)

  let signed = 0
  let totalWeight = 0
  for (const p of patterns) {
    const sign = p.directionBias === 'bullish' ? 1 : p.directionBias === 'bearish' ? -1 : 0
    const w = p.strengthScore * (p.confirmed ? 1 : 0.45)
    signed += sign * w
    if (sign !== 0) totalWeight += w
  }
  const directional = patterns.filter((p) => p.directionBias !== 'neutral').length
  const netScore = totalWeight > 0 ? Math.round(clamp((signed / totalWeight) * 100 * Math.min(1, 0.4 + directional * 0.15), -100, 100)) : 0
  const netDirection: BiasDirection = netScore > 12 ? 'bullish' : netScore < -12 ? 'bearish' : 'neutral'

  const support = ctx.advanced?.nearestSupport?.price ?? ctx.structure?.support ?? null
  const resistance = ctx.advanced?.nearestResistance?.price ?? ctx.structure?.resistance ?? null

  const data: ChartPatternEngineData = {
    patterns,
    confirmedPatterns,
    formingPatterns,
    supportResistance: {
      support: support === null ? null : round(support, 8),
      resistance: resistance === null ? null : round(resistance, 8),
    },
    netDirection,
    netScore,
    limitations,
  }

  const avgStrength = patterns.length > 0 ? patterns.reduce((a, p) => a + p.strengthScore, 0) / patterns.length : 0
  const confidence = clamp(Math.round(25 + patterns.length * 6 + confirmedPatterns.length * 5 + avgStrength * 16 - formingPatterns.length * 2), 0, 82)
  const evidence: EngineOutput<ChartPatternEngineData>['evidence'] = [
    { label: 'Figuras detectadas', value: `${patterns.length} (${confirmedPatterns.length} confirmadas, ${formingPatterns.length} em formação)` },
    ...patterns.slice(0, 4).map((p) => ({ label: p.patternNamePt, value: `${p.directionBias} · ${p.confirmationStatus} · força ${p.strengthScore.toFixed(2)}` })),
    { label: 'Saldo direcional (interno)', value: `${netScore > 0 ? '+' : ''}${netScore}` },
  ]

  const warnings = uniqStrings([
    ...(formingPatterns.length > 0 && confirmedPatterns.length === 0 ? ['Somente figuras em formação: nenhuma confirmação por rompimento.'] : []),
    ...(patterns.some((p) => p.family === 'reversal' && !p.confirmed) ? ['Figura de reversão sem confirmação: não antecipar reversão.'] : []),
  ], 5)

  const output: EngineOutput<ChartPatternEngineData> = {
    status: patterns.length === 0 ? 'partial' : formingPatterns.length > confirmedPatterns.length ? 'partial' : 'success',
    data,
    bias: patterns.length === 0 ? 'neutral' : netDirection,
    biasScore: netScore,
    confidence: patterns.length === 0 ? 28 : confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 30 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings: uniqStrings([
      ...warnings,
      ...(patterns.length === 0 ? ['Nenhuma figura gráfica reconhecida nos candles fechados.'] : []),
    ], 5),
    evidence,
  }
  return engineResult('chartPatterns', startedAt, output)
}
