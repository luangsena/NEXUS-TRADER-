import type { Candle, Direction } from './types'
import { clamp, formatNum } from './utils'

/**
 * ESTRUTURA AVANÇADA DE MERCADO — NEXUS TRADER
 *
 * Detecta, de forma determinística e offline:
 * - swings (topos/fundos) com rotulagem HH/LH/HL/LL;
 * - rompimentos de estrutura (BOS) e mudanças de caráter (CHoCH);
 * - varreduras de liquidez (liquidity sweeps / falsos rompimentos com reclaim);
 * - suportes e resistências por confluência de toques;
 * - linhas de tendência (suporte ascendente / resistência descendente / canais);
 * - zonas de oferta e demanda (base + impulso);
 * - retrações de Fibonacci e projeção por movimento medido (measured move).
 *
 * Todos os valores são heurísticos e derivados apenas dos candles fornecidos.
 */

export interface SwingPoint {
  index: number
  price: number
  type: 'high' | 'low'
  label: 'HH' | 'LH' | 'HL' | 'LL' | 'H' | 'L'
}

export interface StructureBreakEvent {
  index: number
  kind: 'BOS_BULL' | 'BOS_BEAR' | 'CHoCH_BULL' | 'CHoCH_BEAR'
  direction: 'CALL' | 'PUT'
  price: number
  detail: string
}

export interface LiquiditySweep {
  index: number
  side: 'high' | 'low'
  sweptPrice: number
  reclaim: boolean
  direction: 'CALL' | 'PUT'
  detail: string
}

export interface SRZone {
  kind: 'support' | 'resistance'
  price: number
  top: number
  bottom: number
  touches: number
  strength: number
  lastTouchIndex: number
  detail: string
}

export interface TrendlineInfo {
  kind: 'rising_support' | 'falling_resistance' | 'channel_up' | 'channel_down'
  direction: 'CALL' | 'PUT'
  touches: number
  slope: number
  valueAtLast: number
  broken: boolean
  detail: string
}

export interface SupplyDemandBox {
  kind: 'supply' | 'demand'
  top: number
  bottom: number
  index: number
  strength: number
  detail: string
}

export interface AdvancedStructureResult {
  swings: SwingPoint[]
  recentHigh: number
  recentLow: number
  trend: 'ALTA' | 'BAIXA' | 'LATERAL'
  trendStrength: number
  bos: StructureBreakEvent[]
  lastBreak: StructureBreakEvent | null
  sweeps: LiquiditySweep[]
  lastSweep: LiquiditySweep | null
  zones: SRZone[]
  nearestSupport: SRZone | null
  nearestResistance: SRZone | null
  trendlines: TrendlineInfo[]
  supplyDemand: SupplyDemandBox[]
  fibonacci: {
    swingHigh: number
    swingLow: number
    retracement: number
    zone: string
    levels: Record<string, number>
  } | null
  measuredMove: { direction: 'CALL' | 'PUT'; target: number; detail: string } | null
  bias: Direction
  score: number
  evidences: Array<{ label: string; value: string }>
  reasons: string[]
}

function findSwings(candles: Candle[], wing = 2): SwingPoint[] {
  const n = candles.length
  const raw: Array<{ index: number; price: number; type: 'high' | 'low' }> = []
  for (let i = wing; i < n - wing; i++) {
    let isHigh = true
    let isLow = true
    for (let k = 1; k <= wing; k++) {
      if (!(candles[i].high >= candles[i - k].high && candles[i].high >= candles[i + k].high)) isHigh = false
      if (!(candles[i].low <= candles[i - k].low && candles[i].low <= candles[i + k].low)) isLow = false
    }
    // também considera o último candle como swing provisório se romper extremos recentes
    if (isHigh) raw.push({ index: i, price: candles[i].high, type: 'high' })
    if (isLow) raw.push({ index: i, price: candles[i].low, type: 'low' })
  }
  // Remove swings duplicados alternando o mesmo tipo (mantém o mais extremo).
  const merged: typeof raw = []
  for (const s of raw) {
    const last = merged[merged.length - 1]
    if (last && last.type === s.type) {
      if (s.type === 'high' ? s.price >= last.price : s.price <= last.price) merged[merged.length - 1] = s
    } else {
      merged.push(s)
    }
  }
  // Tolerância para topos/fundos equivalentes (mercado lateral): não rotular como LH/LL/HL/HH.
  const eqTol = avgRangeOf(candles, 14) * 0.08
  let lastHigh: number | null = null
  let lastLow: number | null = null
  const swings: SwingPoint[] = []
  for (const s of merged) {
    if (s.type === 'high') {
      const label: SwingPoint['label'] = lastHigh === null ? 'H' : Math.abs(s.price - lastHigh) <= eqTol ? 'H' : s.price > lastHigh ? 'HH' : 'LH'
      lastHigh = s.price
      swings.push({ ...s, label })
    } else {
      const label: SwingPoint['label'] = lastLow === null ? 'L' : Math.abs(s.price - lastLow) <= eqTol ? 'L' : s.price > lastLow ? 'HL' : 'LL'
      lastLow = s.price
      swings.push({ ...s, label })
    }
  }
  return swings.slice(-14)
}

function avgRangeOf(candles: Candle[], lookback = 14): number {
  const slice = candles.slice(-lookback)
  if (slice.length === 0) return 0.0001
  return Math.max(slice.reduce((acc, c) => acc + c.range, 0) / slice.length, 0.0001)
}

export function analyzeAdvancedStructure(candles: Candle[]): AdvancedStructureResult {
  const n = candles.length
  const empty: AdvancedStructureResult = {
    swings: [], recentHigh: 0, recentLow: 0, trend: 'LATERAL', trendStrength: 0,
    bos: [], lastBreak: null, sweeps: [], lastSweep: null, zones: [],
    nearestSupport: null, nearestResistance: null, trendlines: [], supplyDemand: [],
    fibonacci: null, measuredMove: null, bias: 'WAIT', score: 0, evidences: [], reasons: [],
  }
  if (n < 6) return empty

  const last = candles[n - 1]
  const lastClose = last.close
  const avgR = avgRangeOf(candles, 14)
  const highs = candles.map((c) => c.high)
  const lows = candles.map((c) => c.low)
  const closes = candles.map((c) => c.close)
  const recentHigh = Math.max(...highs.slice(-20))
  const recentLow = Math.min(...lows.slice(-20))
  const evidences: Array<{ label: string; value: string }> = []
  const reasons: string[] = []

  // ── 1) Swings ──────────────────────────────────────────────────────────────
  const swings = findSwings(candles, 2)
  const swingHighs = swings.filter((s) => s.type === 'high')
  const swingLows = swings.filter((s) => s.type === 'low')
  const lastHighLabels = swingHighs.slice(-2).map((s) => s.label)
  const lastLowLabels = swingLows.slice(-2).map((s) => s.label)
  evidences.push({
    label: 'Swings recentes',
    value: swings.slice(-5).map((s) => `${s.label}@${formatNum(s.price, 4)}`).join(' · ') || 'sem swings claros',
  })

  // ── 2) Tendência estrutural ────────────────────────────────────────────────
  const hh = lastHighLabels.includes('HH'); const lh = lastHighLabels.includes('LH')
  const hl = lastLowLabels.includes('HL'); const ll = lastLowLabels.includes('LL')
  const netMove = lastClose - closes[Math.max(0, n - 12)]
  const nMoveR = netMove / avgR
  let trend: 'ALTA' | 'BAIXA' | 'LATERAL' = 'LATERAL'
  // Estrutura (topos e fundos) tem prioridade. Sem estrutura, só há tendência com
  // deslocamento forte (≥ 1,5 ATR médio em 12 candles) e sem extremos na direção oposta —
  // isso mantém lateral/ruído como LATERAL e ainda reconhece impulsos monótonos (sem swings).
  if (hh && hl) trend = 'ALTA'
  else if (lh && ll) trend = 'BAIXA'
  else if (nMoveR >= 1.5 && !lh && !ll) trend = 'ALTA'
  else if (nMoveR <= -1.5 && !hh && !hl) trend = 'BAIXA'
  const structureAgree = (trend === 'ALTA' && hh && hl) || (trend === 'BAIXA' && lh && ll)
  const trendStrength = clamp(Math.min(1, Math.abs(nMoveR) / 3) * 0.6 + (structureAgree ? 0.4 : 0.15), 0, 1)
  evidences.push({
    label: 'Estrutura de mercado',
    value: `tendência ${trend} (força ${formatNum(trendStrength, 2)}); topos ${lastHighLabels.join('/') || 'N/D'}; fundos ${lastLowLabels.join('/') || 'N/D'}`,
  })

  // ── 3) BOS / CHoCH ─────────────────────────────────────────────────────────
  const bos: StructureBreakEvent[] = []
  let trendState: 'ALTA' | 'BAIXA' | 'LATERAL' = 'LATERAL'
  // Reconstrói quebras ao longo da série usando swings confirmados até o candle anterior.
  for (let i = 6; i < n; i++) {
    const priorHighs = swings.filter((s) => s.type === 'high' && s.index <= i - 1 && s.index >= i - 16)
    const priorLows = swings.filter((s) => s.type === 'low' && s.index <= i - 1 && s.index >= i - 16)
    const refHigh = priorHighs.length ? priorHighs[priorHighs.length - 1] : null
    const refLow = priorLows.length ? priorLows[priorLows.length - 1] : null
    const c = candles[i]
    if (refHigh && c.close > refHigh.price && candles[i - 1].close <= refHigh.price) {
      const kind = trendState === 'BAIXA' ? 'CHoCH_BULL' : 'BOS_BULL'
      bos.push({ index: i, kind, direction: 'CALL', price: refHigh.price, detail: `fechamento ${formatNum(c.close, 4)} rompeu topo ${formatNum(refHigh.price, 4)} (${kind === 'CHoCH_BULL' ? 'mudança de caráter para alta' : 'rompimento de estrutura de alta'})` })
      trendState = 'ALTA'
    } else if (refLow && c.close < refLow.price && candles[i - 1].close >= refLow.price) {
      const kind = trendState === 'ALTA' ? 'CHoCH_BEAR' : 'BOS_BEAR'
      bos.push({ index: i, kind, direction: 'PUT', price: refLow.price, detail: `fechamento ${formatNum(c.close, 4)} perdeu fundo ${formatNum(refLow.price, 4)} (${kind === 'CHoCH_BEAR' ? 'mudança de caráter para baixa' : 'rompimento de estrutura de baixa'})` })
      trendState = 'BAIXA'
    }
  }
  const lastBreak = bos.length ? bos[bos.length - 1] : null
  if (lastBreak) {
    const age = n - 1 - lastBreak.index
    if (age <= 8) reasons.push(`Estrutura: ${lastBreak.kind === 'CHoCH_BULL' ? 'CHoCH de alta' : lastBreak.kind === 'CHoCH_BEAR' ? 'CHoCH de baixa' : lastBreak.kind === 'BOS_BULL' ? 'BOS de alta' : 'BOS de baixa'} há ${age} candle(s) — ${lastBreak.detail}.`)
  }

  // ── 4) Liquidity sweeps (últimos 3 candles) ────────────────────────────────
  const sweeps: LiquiditySweep[] = []
  for (let i = Math.max(5, n - 3); i < n; i++) {
    const c = candles[i]
    const prevHigh = Math.max(...highs.slice(Math.max(0, i - 15), i))
    const prevLow = Math.min(...lows.slice(Math.max(0, i - 15), i))
    if (c.high > prevHigh && c.close < prevHigh) {
      sweeps.push({
        index: i, side: 'high', sweptPrice: prevHigh, reclaim: true, direction: 'PUT',
        detail: `pavio superior ${formatNum(c.high, 4)} varreu máxima ${formatNum(prevHigh, 4)} e fechou de volta em ${formatNum(c.close, 4)}`,
      })
    }
    if (c.low < prevLow && c.close > prevLow) {
      sweeps.push({
        index: i, side: 'low', sweptPrice: prevLow, reclaim: true, direction: 'CALL',
        detail: `pavio inferior ${formatNum(c.low, 4)} varreu mínima ${formatNum(prevLow, 4)} e fechou de volta em ${formatNum(c.close, 4)}`,
      })
    }
  }
  const lastSweep = sweeps.length ? sweeps[sweeps.length - 1] : null
  if (lastSweep) reasons.push(`Varredura de liquidez (${lastSweep.side === 'high' ? 'topo' : 'fundo'}): ${lastSweep.detail} — armadilha com viés ${lastSweep.direction}.`)

  // ── 5) Suportes / resistências por confluência de swings ───────────────────
  const tol = Math.max(avgR * 0.35, (recentHigh - recentLow) * 0.035)
  const clusters: Array<{ sum: number; count: number; top: number; bottom: number; lastIndex: number }> = []
  for (const s of swings) {
    let placed = false
    for (const cl of clusters) {
      const center = cl.sum / cl.count
      if (Math.abs(s.price - center) <= tol) {
        cl.sum += s.price; cl.count++; cl.top = Math.max(cl.top, s.price); cl.bottom = Math.min(cl.bottom, s.price); cl.lastIndex = Math.max(cl.lastIndex, s.index)
        placed = true; break
      }
    }
    if (!placed) clusters.push({ sum: s.price, count: 1, top: s.price, bottom: s.price, lastIndex: s.index })
  }
  const zones: SRZone[] = []
  for (const cl of clusters) {
    if (cl.count < 2) continue
    const price = cl.sum / cl.count
    const kind: 'support' | 'resistance' = price <= lastClose ? 'support' : 'resistance'
    const recency = clamp(1 - (n - 1 - cl.lastIndex) / Math.max(20, n), 0, 1)
    const strength = clamp(cl.count / 4 * 0.7 + recency * 0.3, 0, 1)
    const top = Math.max(cl.top, price + tol * 0.25)
    const bottom = Math.min(cl.bottom, price - tol * 0.25)
    zones.push({
      kind, price, top, bottom, touches: cl.count, strength, lastTouchIndex: cl.lastIndex,
      detail: `${kind === 'support' ? 'suporte' : 'resistência'} em ${formatNum(price, 4)} com ${cl.count} toque(s)`,
    })
  }
  zones.sort((a, b) => b.strength - a.strength)
  const supports = zones.filter((z) => z.kind === 'support').sort((a, b) => b.price - a.price)
  const resistances = zones.filter((z) => z.kind === 'resistance').sort((a, b) => a.price - b.price)
  const nearestSupport = supports[0] ?? null
  const nearestResistance = resistances[0] ?? null
  if (nearestSupport) evidences.push({ label: 'Suporte estrutural', value: `${formatNum(nearestSupport.price, 4)} (${nearestSupport.touches} toques, força ${formatNum(nearestSupport.strength, 2)})` })
  if (nearestResistance) evidences.push({ label: 'Resistência estrutural', value: `${formatNum(nearestResistance.price, 4)} (${nearestResistance.touches} toques, força ${formatNum(nearestResistance.strength, 2)})` })

  // ── 6) Linhas de tendência / canais ────────────────────────────────────────
  const trendlines: TrendlineInfo[] = []
  const fitLine = (points: SwingPoint[]): { slope: number; intercept: number } | null => {
    if (points.length < 2) return null
    const p1 = points[points.length - 2]
    const p2 = points[points.length - 1]
    if (p2.index === p1.index) return null
    const slope = (p2.price - p1.price) / (p2.index - p1.index)
    return { slope, intercept: p2.price - slope * p2.index }
  }
  const lineTouches = (slope: number, intercept: number, type: 'high' | 'low', tolerance: number): number => {
    let count = 0
    for (let i = Math.max(0, n - 40); i < n; i++) {
      const v = slope * i + intercept
      const price = type === 'high' ? highs[i] : lows[i]
      if (Math.abs(price - v) <= tolerance) count++
    }
    return count
  }
  const supportLine = fitLine(swingLows.slice(-3))
  const resistanceLine = fitLine(swingHighs.slice(-3))
  const lineTol = avgR * 0.45
  if (supportLine) {
    const val = supportLine.slope * (n - 1) + supportLine.intercept
    const rising = supportLine.slope > avgR * 0.01
    const broken = rising && lastClose < val - lineTol * 0.5
    const touches = lineTouches(supportLine.slope, supportLine.intercept, 'low', lineTol)
    if (touches >= 2 || Math.abs(val - lastClose) <= avgR * 2) {
      trendlines.push({
        kind: 'rising_support', direction: 'CALL', touches, slope: supportLine.slope, valueAtLast: val, broken,
        detail: `linha de suporte ${rising ? 'ascendente' : 'horizontal/descendente'} em ${formatNum(val, 4)} (${touches} toques)${broken ? ' — rompida no fechamento' : ''}`,
      })
    }
  }
  if (resistanceLine) {
    const val = resistanceLine.slope * (n - 1) + resistanceLine.intercept
    const falling = resistanceLine.slope < -avgR * 0.01
    const broken = falling && lastClose > val + lineTol * 0.5
    const touches = lineTouches(resistanceLine.slope, resistanceLine.intercept, 'high', lineTol)
    if (touches >= 2 || Math.abs(val - lastClose) <= avgR * 2) {
      trendlines.push({
        kind: 'falling_resistance', direction: 'PUT', touches, slope: resistanceLine.slope, valueAtLast: val, broken,
        detail: `linha de resistência ${falling ? 'descendente' : 'horizontal/ascendente'} em ${formatNum(val, 4)} (${touches} toques)${broken ? ' — rompida no fechamento' : ''}`,
      })
    }
  }
  if (supportLine && resistanceLine && supportLine.slope > avgR * 0.01 && resistanceLine.slope > avgR * 0.01) {
    trendlines.push({
      kind: 'channel_up', direction: 'CALL', touches: 2, slope: (supportLine.slope + resistanceLine.slope) / 2,
      valueAtLast: lastClose, broken: false,
      detail: 'canal ascendente (suporte e resistência com inclinação positiva) — estrutura de alta',
    })
  }
  if (supportLine && resistanceLine && supportLine.slope < -avgR * 0.01 && resistanceLine.slope < -avgR * 0.01) {
    trendlines.push({
      kind: 'channel_down', direction: 'PUT', touches: 2, slope: (supportLine.slope + resistanceLine.slope) / 2,
      valueAtLast: lastClose, broken: false,
      detail: 'canal descendente (suporte e resistência com inclinação negativa) — estrutura de baixa',
    })
  }

  // ── 7) Zonas de oferta / demanda (base + impulso) ──────────────────────────
  const supplyDemand: SupplyDemandBox[] = []
  for (let i = Math.max(3, n - 45); i <= n - 2; i++) {
    const c = candles[i]
    const baseAvg = (candles[i - 1].range + candles[i - 2].range) / 2
    const baseTop = Math.max(candles[i - 1].high, candles[i - 2].high, c.high)
    const baseBottom = Math.min(candles[i - 1].low, candles[i - 2].low, c.low)
    const baseBody = Math.max(Math.abs(candles[i - 1].close - candles[i - 1].open), Math.abs(candles[i - 2].close - candles[i - 2].open), Math.abs(c.close - c.open))
    if (baseBody > baseAvg * 0.9) continue
    const baseRange = Math.max(baseTop - baseBottom, 0.0001)
    if (baseRange > avgR * 2.2) continue
    // impulso seguinte
    for (let k = i + 1; k <= Math.min(n - 1, i + 3); k++) {
      const imp = candles[k]
      const impBody = Math.abs(imp.close - imp.open)
      if (impBody >= avgR * 1.15) {
        const bullImp = imp.close > imp.open && imp.close > baseTop
        const bearImp = imp.close < imp.open && imp.close < baseBottom
        if (bullImp || bearImp) {
          const kind: 'demand' | 'supply' = bullImp ? 'demand' : 'supply'
          const recency = clamp(1 - (n - 1 - k) / 45, 0, 1)
          const strength = clamp(0.45 + Math.min(0.35, impBody / avgR * 0.18) + recency * 0.2, 0, 1)
          if (!supplyDemand.some((z) => Math.abs(z.top - baseTop) <= avgR * 0.4 && Math.abs(z.bottom - baseBottom) <= avgR * 0.4)) {
            supplyDemand.push({
              kind, top: baseTop, bottom: baseBottom, index: i, strength,
              detail: `${kind === 'demand' ? 'Demanda' : 'Supply'} (base ${formatNum(baseBottom, 4)}–${formatNum(baseTop, 4)}) + impulso ${bullImp ? 'comprador' : 'vendedor'} em ${formatNum(impBody, 4)}`,
            })
          }
        }
        break
      }
    }
  }
  supplyDemand.sort((a, b) => b.index - a.index)
  const sdTop = supplyDemand.slice(0, 4)

  // ── 8) Fibonacci ───────────────────────────────────────────────────────────
  let fibonacci: AdvancedStructureResult['fibonacci'] = null
  if (n >= 12) {
    const look = candles.slice(-Math.min(n, 40))
    let hi = -Infinity; let lo = Infinity; let hiIdx = 0; let loIdx = 0
    look.forEach((c, i) => {
      if (c.high > hi) { hi = c.high; hiIdx = i }
      if (c.low < lo) { lo = c.low; loIdx = i }
    })
    const span = hi - lo
    if (span > avgR * 1.2) {
      const retracement = (lastClose - lo) / span
      const levels: Record<string, number> = {
        '0.0': lo,
        '0.236': hi - span * 0.236,
        '0.382': hi - span * 0.382,
        '0.5': hi - span * 0.5,
        '0.618': hi - span * 0.618,
        '0.786': hi - span * 0.786,
        '1.0': hi,
      }
      const zone = retracement >= 0.382 && retracement <= 0.618
        ? 'zona áurea (0.382–0.618)'
        : retracement > 0.786 ? 'retração profunda (> 0.786)'
          : retracement < 0.236 ? 'extremo do movimento (< 0.236)'
            : retracement < 0.382 ? 'retração rasa (0.236–0.382)'
              : 'retração intermediária (0.618–0.786)'
      const swingFromLow = hiIdx > loIdx
      fibonacci = {
        swingHigh: hi, swingLow: lo, retracement, zone, levels,
        // direção implícita: swing de baixa→alta (hiIdx>loIdx) sugere tendência de alta; retração compra
      }
      evidences.push({
        label: 'Fibonacci (swing recente)',
        value: `retração ${formatNum(retracement * 100, 1)}% — ${zone}; swing ${swingFromLow ? 'fundo→topo' : 'topo→fundo'} (${formatNum(lo, 4)}–${formatNum(hi, 4)})`,
      })
    }
  }

  // ── 9) Measured move (projeção do último impulso) ──────────────────────────
  let measuredMove: AdvancedStructureResult['measuredMove'] = null
  if (swings.length >= 3) {
    const lastSwings = swings.slice(-4)
    // Procura perna impulso + pullback recente
    for (let i = lastSwings.length - 1; i >= 2; i--) {
      const s0 = lastSwings[i - 2]; const s1 = lastSwings[i - 1]; const s2 = lastSwings[i]
      if (s0.type === 'low' && s1.type === 'high' && s2.type === 'low' && s1.price > s0.price && s2.price > s0.price) {
        const leg = s1.price - s0.price
        const target = s1.price + leg * 0.618
        if (lastClose > s1.price - leg * 0.25) {
          measuredMove = { direction: 'CALL', target, detail: `perna de alta ${formatNum(s0.price, 4)}→${formatNum(s1.price, 4)} (${formatNum(leg, 4)}); projeção 0.618 em ${formatNum(target, 4)}` }
          break
        }
      }
      if (s0.type === 'high' && s1.type === 'low' && s2.type === 'high' && s1.price < s0.price && s2.price < s0.price) {
        const leg = s0.price - s1.price
        const target = s1.price - leg * 0.618
        if (lastClose < s1.price + leg * 0.25) {
          measuredMove = { direction: 'PUT', target, detail: `perna de baixa ${formatNum(s0.price, 4)}→${formatNum(s1.price, 4)} (${formatNum(leg, 4)}); projeção 0.618 em ${formatNum(target, 4)}` }
          break
        }
      }
    }
  }
  if (measuredMove) evidences.push({ label: 'Movimento medido (measured move)', value: measuredMove.detail })

  // ── 10) Score estrutural consolidado ───────────────────────────────────────
  let score = 0
  if (trend === 'ALTA') score += 0.55 + (structureAgree ? 0.25 : 0)
  else if (trend === 'BAIXA') score -= 0.55 + (structureAgree ? 0.25 : 0)
  if (lastBreak && n - 1 - lastBreak.index <= 5) {
    if (lastBreak.kind === 'BOS_BULL') score += 0.55
    else if (lastBreak.kind === 'BOS_BEAR') score -= 0.55
    else if (lastBreak.kind === 'CHoCH_BULL') score += 0.75
    else score -= 0.75
  }
  if (lastSweep) {
    if (lastSweep.direction === 'CALL') score += 0.55
    else score -= 0.55
  }
  for (const tl of trendlines) {
    if (tl.kind === 'rising_support' && !tl.broken && lastClose > tl.valueAtLast - lineTol && lastClose < tl.valueAtLast + avgR * 0.7) score += 0.35
    if (tl.kind === 'falling_resistance' && !tl.broken && lastClose < tl.valueAtLast + lineTol && lastClose > tl.valueAtLast - avgR * 0.7) score -= 0.35
    if (tl.kind === 'rising_support' && tl.broken) score -= 0.35
    if (tl.kind === 'falling_resistance' && tl.broken) score += 0.35
    if (tl.kind === 'channel_up') score += 0.3
    if (tl.kind === 'channel_down') score -= 0.3
  }
  if (nearestSupport) {
    const dist = (lastClose - nearestSupport.price) / avgR
    if (dist >= -0.2 && dist <= 0.8) score += 0.25
  }
  if (nearestResistance) {
    const dist = (nearestResistance.price - lastClose) / avgR
    if (dist >= -0.2 && dist <= 0.8) score -= 0.25
  }
  score = clamp(score, -2.5, 2.5)
  const bias: Direction = score >= 0.45 ? 'CALL' : score <= -0.45 ? 'PUT' : 'WAIT'
  if (bias !== 'WAIT') reasons.push(`Estrutura avançada: viés ${bias} (score ${formatNum(score, 2)}) — ${trend === 'ALTA' ? 'tendência de alta' : trend === 'BAIXA' ? 'tendência de baixa' : 'mercado lateral'}${lastBreak ? `, último evento ${lastBreak.kind}` : ''}.`)

  return {
    swings,
    recentHigh,
    recentLow,
    trend,
    trendStrength,
    bos: bos.slice(-6),
    lastBreak,
    sweeps,
    lastSweep,
    zones: zones.slice(0, 8),
    nearestSupport,
    nearestResistance,
    trendlines,
    supplyDemand: sdTop,
    fibonacci,
    measuredMove,
    bias,
    score,
    evidences,
    reasons,
  }
}
