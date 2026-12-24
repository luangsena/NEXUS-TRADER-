import type { Candle, Direction } from './types'
import { rsi, sma } from './ta'
import { clamp, formatNum } from './utils'
import type { AdvancedStructureResult } from './advancedStructure'
import type { DivergenceResult } from './divergence'
import type { EncyclopediaPatternMatch } from './candleEncyclopedia'

/**
 * ENSEMBLE MULTIESTRATÉGIA — NEXUS TRADER
 *
 * Combina votos ponderados de estratégias independentes (estrutura, BOS/CHoCH,
 * varredura de liquidez, enciclopédia de padrões, divergências, S/R, linhas de
 * tendência, Fibonacci/measured move, regime/volatilidade, confluência visual e
 * fluxo do candle) e um modelo explícito de EXAUSTÃO/CLÍMAX (reversão à média).
 *
 * O modelo de exaustão foi calibrado em análise exploratória de 9 séries
 * (BTC/ETH/SOL em M1/M5/M15; 87.272 transições) e cobre APENAS o subconjunto
 * com clímax de curto prazo (2–6 candles consecutivos, corpo >= 50% do range e
 * range >= 1,15–1,3x a média recente). Não é probabilidade calibrada nem
 * garantia: é um prior estatístico descritivo, com taxa observada de ~57–62%
 * nesse recorte específico.
 */

export interface ExhaustionFeatures {
  sign: -1 | 0 | 1
  run: number
  bodyPct: number
  rangeRel: number
  closePos: number
  upperPct: number
  lowerPct: number
  avgRange: number
  rsi14: number | null
  rsi7: number | null
  dev20: number
  pos10: number
  chg5: number
}

export type FadeTier = 'none' | 'watch' | 'tier3' | 'tier2' | 'tier1'

export interface EnsembleStrategyVote {
  id: string
  label: string
  category: 'trend' | 'meanReversion' | 'structure' | 'momentum' | 'pattern' | 'volume' | 'volatility' | 'confluence'
  direction: Direction
  /** 0–1: convicção absoluta do voto. */
  strength: number
  /** Peso relativo da estratégia no ensemble. */
  weight: number
  active: boolean
  detail: string
}

export interface StrategyEnsembleInput {
  candles: Candle[]
  timeframe?: string
  advancedStructure?: AdvancedStructureResult
  divergences?: DivergenceResult
  encyclopedia?: EncyclopediaPatternMatch[]
  patternScoreCall?: number
  patternScorePut?: number
  structureDirection?: Direction
  zoneSignalDirection?: Direction | null
  emaBias?: Direction | null
  rsiBias?: Direction | null
  bollingerBias?: Direction | null
  regimeLabel?: string
  adx14?: number | null
}

export interface StrategyEnsembleResult {
  strategies: EnsembleStrategyVote[]
  features: ExhaustionFeatures
  fadeTier: FadeTier
  fadeDirection: Direction
  fadeScore: number
  fadeReasons: string[]
  fadeOverride: boolean
  consensusScore: number
  consensusDirection: Direction
  consensusConfidence: number
  agreement: number
  waitGate: boolean
  waitReasons: string[]
  evidences: Array<{ label: string; value: string }>
  reasons: string[]
}

function computeFeatures(candles: Candle[]): ExhaustionFeatures {
  const n = candles.length
  const last = candles[n - 1]
  const closes = candles.map((c) => c.close)
  const sign: -1 | 0 | 1 = last.close > last.open ? 1 : last.close < last.open ? -1 : 0
  const range = Math.max(last.range, 0.0001)
  const bodyPct = Math.abs(last.close - last.open) / range
  const closePos = (last.close - last.low) / range
  const upperPct = last.upperWick / range
  const lowerPct = last.lowerWick / range
  // Média das últimas 20 ranges INCLUINDO o candle atual (mesma definição do estudo exploratório).
  const win = Math.min(20, n)
  let sumR = 0
  for (let i = n - win; i < n; i++) sumR += candles[i].range
  const avgRange = Math.max(sumR / Math.max(1, win), 0.0001)
  const rangeRel = range / avgRange

  let run = 0
  if (sign !== 0) {
    for (let i = n - 1; i >= 0; i--) {
      const c = candles[i]
      const s = c.close > c.open ? 1 : c.close < c.open ? -1 : 0
      if (s === sign) run++
      else break
    }
  }
  const rsi14Arr = rsi(closes, 14)
  const rsi7Arr = rsi(closes, 7)
  const rsi14 = rsi14Arr[n - 1] ?? null
  const rsi7 = rsi7Arr[n - 1] ?? null
  const sma20Arr = sma(closes, 20)
  const sma20 = sma20Arr[n - 1] ?? closes.reduce((a, b) => a + b, 0) / n
  const dev20 = (last.close - sma20) / avgRange
  const lo10 = Math.min(...candles.slice(-10).map((c) => c.low))
  const hi10 = Math.max(...candles.slice(-10).map((c) => c.high))
  const pos10 = (last.close - lo10) / Math.max(hi10 - lo10, 0.0001)
  const chg5 = n >= 6 ? (last.close - closes[n - 6]) / avgRange : 0
  return { sign, run, bodyPct, rangeRel, closePos, upperPct, lowerPct, avgRange, rsi14, rsi7, dev20, pos10, chg5 }
}

export function evaluateStrategyEnsemble(input: StrategyEnsembleInput): StrategyEnsembleResult {
  const { candles } = input
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      strategies: [],
      features: {
        sign: 0, run: 0, bodyPct: 0, rangeRel: 0, closePos: 0.5, upperPct: 0, lowerPct: 0,
        avgRange: 0, rsi14: null, rsi7: null, dev20: 0, pos10: 0.5, chg5: 0,
      },
      fadeTier: 'none', fadeDirection: 'WAIT', fadeScore: 0, fadeReasons: [], fadeOverride: false,
      consensusScore: 0, consensusDirection: 'WAIT', consensusConfidence: 15, agreement: 0,
      waitGate: true, waitReasons: ['sem candles para avaliar'], evidences: [], reasons: [],
    }
  }
  const n = candles.length
  const last = candles[n - 1]
  const features = computeFeatures(candles)
  const { sign, run, bodyPct, rangeRel, rsi14, rsi7, dev20, pos10, chg5 } = features
  const fadeDirection: Direction = sign > 0 ? 'PUT' : sign < 0 ? 'CALL' : 'WAIT'
  const rsiExt14 = sign > 0 ? (rsi14 !== null && rsi14 >= 70) : (rsi14 !== null && rsi14 <= 30)
  const rsiExt7 = sign > 0 ? (rsi7 !== null && rsi7 >= 85) : (rsi7 !== null && rsi7 <= 15)
  const posExt = sign > 0 ? pos10 >= 0.9 : pos10 <= 0.1
  const fadeReasons: string[] = []
  let fadeTier: FadeTier = 'none'
  let fadeScore = 0

  // ── Modelo de exaustão/clímax (2–6 candles; exclui tendências longas e monótonas) ──
  if (sign !== 0 && run >= 2 && run <= 6) {
    if (bodyPct >= 0.55 && rangeRel >= 1.3 && rsiExt14) {
      fadeTier = 'tier1'
      fadeScore = clamp(0.93 + (rsiExt7 ? 0.05 : 0) + (posExt ? 0.03 : 0), 0, 1)
      fadeReasons.push(`clímax ${sign > 0 ? 'comprador' : 'vendedor'}: ${run} candles consecutivos, corpo ${formatNum(bodyPct * 100, 0)}% do range, range ${formatNum(rangeRel, 2)}x a média e RSI14 em ${formatNum(rsi14 ?? 50, 1)} (${sign > 0 ? 'sobrecompra' : 'sobrevenda'})`)
    } else if (bodyPct >= 0.55 && rangeRel >= 1.3 && Math.abs(dev20) >= 1.0) {
      fadeTier = 'tier2'
      fadeScore = clamp(0.8 + (rsiExt7 ? 0.05 : 0), 0, 1)
      fadeReasons.push(`extensão ${sign > 0 ? 'compradora' : 'vendedora'}: ${run} candles consecutivos, corpo ${formatNum(bodyPct * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a média e desvio de ${formatNum(Math.abs(dev20), 2)}x ATR da SMA20`)
    } else if (run >= 3 && bodyPct >= 0.5 && rangeRel >= 1.25) {
      fadeTier = 'tier3'
      fadeScore = 0.65
      fadeReasons.push(`sequência estendida ${sign > 0 ? 'de alta' : 'de baixa'}: ${run} candles, corpo ${formatNum(bodyPct * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a média`)
    } else if (bodyPct >= 0.5 && rangeRel >= 1.15 && (rsiExt14 || rsiExt7 || Math.abs(dev20) >= 1.2 || Math.abs(chg5) >= 1.6)) {
      fadeTier = 'watch'
      fadeScore = clamp(0.42 + (rsiExt14 ? 0.05 : 0) + (Math.abs(dev20) >= 1.5 ? 0.04 : 0), 0, 1)
      fadeReasons.push(`atenção à exaustão: corpo ${formatNum(bodyPct * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a média, ${Math.abs(dev20) >= 1.2 ? `desvio ${formatNum(dev20, 2)}x ATR da SMA20` : `RSI7 ${formatNum(rsi7 ?? 50, 1)}`}`)
    }
  }
  const fadeOverride = fadeTier === 'tier1' || fadeTier === 'tier2' || fadeTier === 'tier3'

  const adv = input.advancedStructure
  const div = input.divergences
  const ency = Array.isArray(input.encyclopedia) ? input.encyclopedia : []
  const votes: EnsembleStrategyVote[] = []
  const pushVote = (
    id: string, label: string, category: EnsembleStrategyVote['category'],
    direction: Direction, strength: number, weight: number, detail: string, active = true,
  ) => {
    votes.push({
      id, label, category, direction: direction === 'CALL' || direction === 'PUT' ? direction : 'WAIT',
      strength: Number(clamp(strength, 0, 1).toFixed(3)), weight, active, detail,
    })
  }

  // 1) Tendência/estrutura avançada
  if (adv) {
    const dir: Direction = adv.bias
    const st = clamp(Math.abs(adv.score) / 1.8, 0, 1)
    pushVote('trend_structure', 'Estrutura de mercado (swings HH/HL/LH/LL)', 'trend', dir, st, 1.15,
      `tendência ${adv.trend} (força ${formatNum(adv.trendStrength, 2)}), score estrutural ${formatNum(adv.score, 2)}`, dir !== 'WAIT' && st > 0.12)
    // 2) BOS / CHoCH
    const lb = adv.lastBreak
    if (lb && n - 1 - lb.index <= 8) {
      pushVote('bos_choch', 'BOS / CHoCH (rompimento de estrutura)', 'structure', lb.direction, 0.72, 1.0, lb.detail, true)
    } else {
      pushVote('bos_choch', 'BOS / CHoCH (rompimento de estrutura)', 'structure', 'WAIT', 0, 1.0, 'sem rompimento de estrutura recente', false)
    }
    // 3) Liquidity sweep
    const sw = adv.lastSweep
    if (sw && n - 1 - sw.index <= 2) {
      pushVote('liquidity_sweep', 'Varredura de liquidez (falso rompimento)', 'structure', sw.direction, 0.7, 0.9, sw.detail, true)
    } else {
      pushVote('liquidity_sweep', 'Varredura de liquidez (falso rompimento)', 'structure', 'WAIT', 0, 0.9, 'sem varredura com reclaim nos últimos candles', false)
    }
    // 6) S/R e zonas
    let srDir: Direction = 'WAIT'
    let srStrength = 0
    let srDetail = 'preço no meio do range estrutural'
    if (input.zoneSignalDirection === 'CALL' || input.zoneSignalDirection === 'PUT') {
      srDir = input.zoneSignalDirection
      srStrength = 0.82
      srDetail = `gatilho em zona S/D (${srDir})`
    } else if (adv.nearestSupport) {
      const dist = (last.close - adv.nearestSupport.price) / features.avgRange
      if (dist >= -0.25 && dist <= 0.75) {
        srDir = 'CALL'; srStrength = 0.5; srDetail = `preço a ${formatNum(dist, 2)}x ATR do suporte ${formatNum(adv.nearestSupport.price, 4)} (${adv.nearestSupport.touches} toques)`
      }
    }
    if (srDir === 'WAIT' && adv.nearestResistance) {
      const dist = (adv.nearestResistance.price - last.close) / features.avgRange
      if (dist >= -0.25 && dist <= 0.75) {
        srDir = 'PUT'; srStrength = 0.5; srDetail = `preço a ${formatNum(dist, 2)}x ATR da resistência ${formatNum(adv.nearestResistance.price, 4)} (${adv.nearestResistance.touches} toques)`
      }
    }
    pushVote('sr_zone', 'Suporte/Resistência e zonas S/D', 'structure', srDir, srStrength, 0.85, srDetail, srDir !== 'WAIT')
    // 7) Linhas de tendência / canais
    const tls = adv.trendlines
    const tlCall = tls.filter((t) => t.direction === 'CALL' && !t.broken).length + tls.filter((t) => t.kind === 'falling_resistance' && t.broken).length
    const tlPut = tls.filter((t) => t.direction === 'PUT' && !t.broken).length + tls.filter((t) => t.kind === 'rising_support' && t.broken).length
    if (tlCall !== tlPut) {
      const dir: Direction = tlCall > tlPut ? 'CALL' : 'PUT'
      pushVote('trendlines', 'Linhas de tendência e canais', 'structure', dir, clamp(Math.abs(tlCall - tlPut) * 0.42, 0.25, 0.8), 0.7,
        tls.map((t) => `${t.kind}${t.broken ? ' rompida' : ''} em ${formatNum(t.valueAtLast, 4)}`).join('; '), true)
    } else {
      pushVote('trendlines', 'Linhas de tendência e canais', 'structure', 'WAIT', 0, 0.7, 'sem canal/linha de tendência dominante', false)
    }
    // 7b) Movimento medido / Fibonacci
    if (adv.measuredMove) {
      pushVote('measured_move', 'Movimento medido (Fibonacci) e projeção', 'pattern', adv.measuredMove.direction, 0.55, 0.5, adv.measuredMove.detail, true)
    } else {
      pushVote('measured_move', 'Movimento medido (Fibonacci) e projeção', 'pattern', 'WAIT', 0, 0.5, 'sem projeção de movimento medido', false)
    }
  }

  // 4) Enciclopédia de padrões
  {
    let cw = 0; let pw = 0; const names: string[] = []
    for (const m of ency) {
      if (m.direction === 'WAIT') continue
      const w = m.score * (m.confirmed ? 1 : 0.6)
      if (m.direction === 'CALL') cw += w; else pw += w
      if (names.length < 4) names.push(`${m.name}(${m.direction})`)
    }
    const diff = cw - pw
    const dir: Direction = diff > 0.1 ? 'CALL' : diff < -0.1 ? 'PUT' : 'WAIT'
    pushVote('candle_encyclopedia', 'Enciclopédia de padrões de candle', 'pattern', dir, clamp(Math.abs(diff) / 2.2, 0, 1), 1.25,
      names.length ? names.join(', ') : 'nenhum padrão direcional na enciclopédia', dir !== 'WAIT')
  }
  // 5) Padrões legados (biblioteca/playbook)
  {
    const cs = input.patternScoreCall ?? 0; const ps = input.patternScorePut ?? 0
    const diff = cs - ps
    const dir: Direction = diff > 0.15 ? 'CALL' : diff < -0.15 ? 'PUT' : 'WAIT'
    pushVote('legacy_patterns', 'Biblioteca clássica de padrões (legado)', 'pattern', dir, clamp(Math.abs(diff) / 2.0, 0, 1), 1.0,
      `score CALL ${formatNum(cs, 2)} vs PUT ${formatNum(ps, 2)}`, dir !== 'WAIT')
  }
  // 6) Divergências
  if (div) {
    const dir: Direction = div.score > 0.12 ? 'CALL' : div.score < -0.12 ? 'PUT' : 'WAIT'
    const recent = div.events.filter((e) => n - 1 - e.index <= 12)
    pushVote('divergences', 'Divergências RSI / MACD / atividade', 'momentum', dir, clamp(Math.abs(div.score) / 1.4, 0, 1), 0.95,
      recent.length ? recent.slice(0, 2).map((e) => `${e.indicator} ${e.kind.replace('_', ' ')}`).join(' + ') : 'sem divergência recente', dir !== 'WAIT')
  }
  // 7) Fluxo do candle atual (seguir o último candle) — desativado quando há exaustão
  {
    const dir: Direction = sign > 0 ? 'CALL' : sign < 0 ? 'PUT' : 'WAIT'
    const active = dir !== 'WAIT' && fadeScore < 0.4
    pushVote('candle_momentum', 'Fluxo/momento do candle atual', 'momentum', active ? dir : 'WAIT',
      active ? clamp(0.35 + bodyPct * 0.45, 0, 0.9) : 0, 0.45,
      active ? `candle ${sign > 0 ? 'verde' : 'vermelho'} com corpo ${formatNum(bodyPct * 100, 0)}% do range` : 'fluxo do candle neutralizado pelo modelo de exaustão',
      active)
  }
  // 8) Regime / volatilidade (ADX)
  if (typeof input.adx14 === 'number' && Number.isFinite(input.adx14)) {
    const adx = input.adx14
    if (adx >= 25 && adv && adv.bias !== 'WAIT') {
      pushVote('regime_volatility', 'Regime e volatilidade (ADX)', 'volatility', adv.bias, 0.5, 0.55, `ADX ${formatNum(adx, 1)} — tendência definida, favorece continuação`, true)
    } else if (adx < 18 && sign !== 0) {
      pushVote('regime_volatility', 'Regime e volatilidade (ADX)', 'volatility', fadeDirection, 0.4, 0.55, `ADX ${formatNum(adx, 1)} — mercado lateral/compresso, favorece reversão à média`, true)
    } else {
      pushVote('regime_volatility', 'Regime e volatilidade (ADX)', 'volatility', 'WAIT', 0, 0.55, `ADX ${formatNum(adx, 1)} — sem regime dominante`, false)
    }
  }
  // 9) Confluência visual / externa (EMA, RSI visual, Bollinger, estrutura)
  {
    const parts: Array<Direction | null | undefined> = [input.emaBias, input.rsiBias, input.bollingerBias, input.structureDirection]
    const known = parts.filter((d): d is Direction => d === 'CALL' || d === 'PUT')
    const c = known.filter((d) => d === 'CALL').length
    const p = known.filter((d) => d === 'PUT').length
    const dir: Direction = c > p ? 'CALL' : p > c ? 'PUT' : 'WAIT'
    pushVote('visual_confluence', 'Confluência visual (EMA/RSI/Bollinger/estrutura)', 'confluence', dir, known.length ? clamp(Math.abs(c - p) / Math.max(1, known.length) + 0.25, 0, 0.85) : 0, 0.6,
      known.length ? `CALL ${c} x PUT ${p} entre ${known.length} sinais disponíveis` : 'sem indicadores visuais reconhecidos (leitura Price Action)', dir !== 'WAIT')
  }
  // 10) Exaustão / clímax (modelo de reversão à média)
  if (fadeTier !== 'none' && fadeDirection !== 'WAIT') {
    const w = fadeTier === 'tier1' ? 2.4 : fadeTier === 'tier2' ? 1.9 : fadeTier === 'tier3' ? 1.45 : 0.8
    pushVote('exhaustion_climax', 'Exaustão/clímax de curto prazo (reversão à média)', 'meanReversion', fadeDirection, fadeScore, w, fadeReasons.join('; '), true)
  } else {
    pushVote('exhaustion_climax', 'Exaustão/clímax de curto prazo (reversão à média)', 'meanReversion', 'WAIT', 0, 0.05, 'sem clímax de exaustão no candle atual', false)
  }

  // ── Agregação ponderada ────────────────────────────────────────────────────
  let sumW = 0; let sumS = 0; let callW = 0; let putW = 0
  for (const v of votes) {
    if (!v.active || v.direction === 'WAIT' || v.strength <= 0 || v.weight <= 0) continue
    const w = v.weight * v.strength
    sumW += v.weight
    sumS += (v.direction === 'CALL' ? 1 : -1) * w
    if (v.direction === 'CALL') callW += w; else putW += w
  }
  let consensusScore = sumW > 0 ? clamp(sumS / sumW, -1, 1) : 0
  // Reforço direcional do modelo de exaustão quando o clímax é forte.
  const fadeDirSign = fadeDirection === 'CALL' ? 1 : fadeDirection === 'PUT' ? -1 : 0
  if (fadeTier === 'tier1') consensusScore = clamp(consensusScore + fadeDirSign * 0.34, -1, 1)
  else if (fadeTier === 'tier2') consensusScore = clamp(consensusScore + fadeDirSign * 0.26, -1, 1)
  else if (fadeTier === 'tier3') consensusScore = clamp(consensusScore + fadeDirSign * 0.18, -1, 1)
  else if (fadeTier === 'watch') consensusScore = clamp(consensusScore + fadeDirSign * 0.06, -1, 1)

  const consensusDirection: Direction = consensusScore >= 0.16 ? 'CALL' : consensusScore <= -0.16 ? 'PUT' : 'WAIT'
  const agreement = callW + putW > 0 ? Math.max(callW, putW) / (callW + putW) : 0
  const activeVotes = votes.filter((v) => v.active && v.strength > 0).length
  const consensusConfidence = clamp(Math.round(
    40 + Math.abs(consensusScore) * 42 + agreement * 10 + Math.min(8, activeVotes * 1.3) +
    (fadeTier === 'tier1' ? 6 : fadeTier === 'tier2' ? 4 : fadeTier === 'tier3' ? 2 : 0),
  ), 15, 94)

  const waitReasons: string[] = []
  if (consensusDirection === 'WAIT') waitReasons.push(`consenso direcional indefinido (score ${formatNum(consensusScore, 2)})`)
  if (agreement > 0 && agreement < 0.62 && activeVotes >= 3) waitReasons.push(`votos divididos (concordância ${formatNum(agreement * 100, 0)}%)`)
  if (fadeTier === 'none' && Math.abs(consensusScore) < 0.14) waitReasons.push('sem dominância de estratégia e sem exaustão')
  const waitGate = consensusDirection === 'WAIT' || (Math.abs(consensusScore) < 0.2 && !fadeOverride && agreement < 0.66)

  const evidences: Array<{ label: string; value: string }> = [
    {
      label: 'Ensemble multiestratégia',
      value: votes.filter((v) => v.active && v.direction !== 'WAIT').map((v) => `${v.label.split(' (')[0]}: ${v.direction} (${formatNum(v.strength, 2)}×${formatNum(v.weight, 2)})`).join(' | ') || 'nenhuma estratégia direcional ativa',
    },
    {
      label: 'Consenso do ensemble',
      value: `${consensusDirection} — score ${formatNum(consensusScore, 2)}, confiança heurística ${consensusConfidence}%, concordância ${formatNum(agreement * 100, 0)}%, ${activeVotes} estratégia(s) ativa(s)`,
    },
    {
      label: 'Modelo de exaustão/clímax',
      value: fadeTier === 'none'
        ? `sem clímax (run ${run}, corpo ${formatNum(bodyPct * 100, 0)}%, range ${formatNum(rangeRel, 2)}x, RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : 'N/D'})`
        : `${fadeTier.toUpperCase()} → ${fadeDirection} (${fadeReasons.join('; ')})`,
    },
    {
      label: 'Features de exaustão',
      value: `run ${run} | corpo ${formatNum(bodyPct * 100, 0)}% | rangeRel ${formatNum(rangeRel, 2)} | RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : 'N/D'} | RSI7 ${rsi7 !== null ? formatNum(rsi7, 1) : 'N/D'} | dev20 ${formatNum(dev20, 2)} | pos10 ${formatNum(pos10, 2)} | chg5 ${formatNum(chg5, 2)}`,
    },
  ]
  const reasons: string[] = []
  if (fadeTier !== 'none') {
    reasons.push(`Modelo de exaustão (${fadeTier.toUpperCase()}): ${fadeReasons.join('; ')} — viés contrário ao candle (${fadeDirection}).`)
  }
  for (const v of votes) {
    if (v.active && v.direction !== 'WAIT' && v.id !== 'candle_momentum' && v.id !== 'legacy_patterns') {
      reasons.push(`Ensemble [${v.label}]: ${v.direction} — ${v.detail}.`)
    }
  }

  return {
    strategies: votes,
    features,
    fadeTier,
    fadeDirection,
    fadeScore,
    fadeReasons,
    fadeOverride,
    consensusScore,
    consensusDirection,
    consensusConfidence,
    agreement,
    waitGate,
    waitReasons,
    evidences,
    reasons,
  }
}
