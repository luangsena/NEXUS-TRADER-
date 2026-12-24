// @ts-nocheck
/**
 * Testes de estrutura avançada (swings, BOS/CHoCH, sweeps, S/R, trendlines, S/D, Fibonacci, measured move)
 * e divergências (RSI/MACD/atividade).
 */
import { analyzeAdvancedStructure } from './lib/engine/advancedStructure'
import { analyzeDivergences } from './lib/engine/divergence'
import type { Candle } from './lib/engine/types'

let fails = 0
function check(name: string, cond: boolean, detail = '') {
  if (!cond) fails++
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`)
}

function mk(i: number, open: number, close: number, high: number, low: number): Candle {
  const bodyTop = Math.max(open, close)
  const bodyBottom = Math.min(open, close)
  return {
    index: i, x: i, open, close, high, low,
    bodyTop, bodyBottom, wickTop: high, wickBottom: low,
    color: close > open ? 'green' : close < open ? 'red' : 'doji',
    range: Math.max(high - low, 0.0001),
    body: Math.abs(close - open),
    upperWick: Math.max(0, high - bodyTop),
    lowerWick: Math.max(0, bodyBottom - low),
    possiblyForming: false,
  }
}
/** Constrói série a partir de closes com pavios proporcionais. */
function fromCloses(closes: number[], wick = 0.0015): Candle[] {
  return closes.map((close, i) => {
    const prev = i === 0 ? close : closes[i - 1]
    const open = i === 0 ? close - 0.001 : prev
    return mk(i, open, close, Math.max(open, close) + wick, Math.min(open, close) - wick)
  })
}

// ── 1) Tendência de alta: HH/HL, viés CALL, BOS de alta, measured move ───────
{
  // Zigue-zague ascendente: topos e fundos cada vez mais altos, com candles de impulso e correção.
  const path: number[] = []
  let p = 0.40
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) { p += 0.006; path.push(p) }        // impulso de alta
    for (let k = 0; k < 3; k++) { p -= 0.0025; path.push(p) }       // correção
  }
  const c = fromCloses(path)
  const r = analyzeAdvancedStructure(c)
  check('Alta: tendência reconhecida como ALTA', r.trend === 'ALTA' && r.score > 0.3, `trend=${r.trend} score=${r.score.toFixed(2)} força=${r.trendStrength.toFixed(2)}`)
  check('Alta: viés CALL', r.bias === 'CALL')
  check('Alta: swings rotulados (HH/HL presentes)', r.swings.some((s) => s.label === 'HH') && r.swings.some((s) => s.label === 'HL'), r.swings.slice(-6).map((s) => `${s.label}@${s.price.toFixed(4)}`).join(' '))
  check('Alta: ao menos um BOS/CHoCH registrado', r.bos.some((b) => b.kind.startsWith('BOS') || b.kind.startsWith('CHoCH')), r.lastBreak?.detail ?? 'nenhum')
  check('Alta: BOS de alta presente', r.bos.some((b) => b.kind === 'BOS_BULL' && b.direction === 'CALL'))
  check('Alta: Fibonacci calculado com retração em [0,1]', !!r.fibonacci && r.fibonacci.retracement >= 0 && r.fibonacci.retracement <= 1, r.fibonacci ? `ret=${r.fibonacci.retracement.toFixed(3)} zona=${r.fibonacci.zone}` : 'null')
  check('Alta: measured move de alta', !!r.measuredMove && r.measuredMove.direction === 'CALL' && r.measuredMove.target > 0, r.measuredMove?.detail ?? 'null')
  check('Alta: evidências e reasons preenchidos', r.evidences.length >= 3 && r.reasons.length >= 2, `ev=${r.evidences.length} reasons=${r.reasons.length}`)
}

// ── 2) Tendência de baixa: LL/LH, viés PUT, BOS de baixa ────────────────────
{
  const path: number[] = []
  let p = 0.70
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) { p -= 0.006; path.push(p) }
    for (let k = 0; k < 3; k++) { p += 0.0025; path.push(p) }
  }
  const c = fromCloses(path)
  const r = analyzeAdvancedStructure(c)
  check('Baixa: tendência reconhecida como BAIXA', r.trend === 'BAIXA' && r.score < -0.3, `trend=${r.trend} score=${r.score.toFixed(2)}`)
  check('Baixa: viés PUT', r.bias === 'PUT')
  check('Baixa: swings LL/LH presentes', r.swings.some((s) => s.label === 'LL') && r.swings.some((s) => s.label === 'LH'), r.swings.slice(-6).map((s) => `${s.label}@${s.price.toFixed(4)}`).join(' '))
  check('Baixa: BOS de baixa presente', r.bos.some((b) => b.kind === 'BOS_BEAR' && b.direction === 'PUT'))
  check('Baixa: measured move de baixa', !!r.measuredMove && r.measuredMove.direction === 'PUT')
}

// ── 3) Lateralidade: sem tendência clara ────────────────────────────────────
{
  // Oscilação periódica (ciclo de 4 candles) em torno de 0.50, sem topos/fundos progressivos.
  // O ciclo de 4 divide 12, então o deslocamento líquido em 12 candles é zero.
  const cycle = [0.504, 0.502, 0.496, 0.498]
  const path: number[] = []
  for (let i = 0; i < 40; i++) path.push(cycle[i % 4])
  const r = analyzeAdvancedStructure(fromCloses(path, 0.001))
  check('Lateral: tendência LATERAL (ou força baixa)', r.trend === 'LATERAL' || r.trendStrength < 0.35, `trend=${r.trend} força=${r.trendStrength.toFixed(2)} bias=${r.bias}`)
}

// ── 4) Suporte por múltiplos toques ─────────────────────────────────────────
{
  // Preço testa 0.500 várias vezes (mínimas ~0.500) e gira para cima.
  const closes = [0.53, 0.52, 0.51, 0.502, 0.515, 0.53, 0.52, 0.51, 0.502, 0.518, 0.532, 0.52, 0.51, 0.503, 0.52, 0.535, 0.525, 0.515, 0.505, 0.52]
  const c = closes.map((cl, i) => {
    const prev = i === 0 ? cl : closes[i - 1]
    const low = Math.min(prev, cl) - (Math.abs(cl - 0.505) < 0.004 ? 0.004 : 0.001)
    return mk(i, prev, cl, Math.max(prev, cl) + 0.001, low)
  })
  const r = analyzeAdvancedStructure(c)
  check('S/R: zonas identificadas (>=1)', r.zones.length >= 1, r.zones.map((z) => `${z.kind}@${z.price.toFixed(3)}x${z.touches}`).join(' '))
  check('S/R: suporte mais próximo identificado com toques', !!r.nearestSupport && r.nearestSupport.touches >= 2, r.nearestSupport ? `sup=${r.nearestSupport.price.toFixed(4)} toques=${r.nearestSupport.touches}` : 'null')
}

// ── 5) Varredura de liquidez (falso rompimento com reclaim) ─────────────────
{
  const closes = [0.54, 0.53, 0.52, 0.51, 0.50, 0.51, 0.52, 0.53, 0.52, 0.51, 0.50]
  const c = closes.map((cl, i) => {
    const prev = i === 0 ? cl : closes[i - 1]
    return mk(i, prev, cl, Math.max(prev, cl) + 0.002, Math.min(prev, cl) - 0.002)
  })
  // Candle que fura a mínima anterior (0.498) e fecha de volta acima (0.512).
  c.push(mk(c.length, 0.505, 0.512, 0.514, 0.492))
  // Candle de confirmação acima.
  c.push(mk(c.length, 0.512, 0.522, 0.524, 0.51))
  const r = analyzeAdvancedStructure(c)
  check('Sweep: varredura de fundo detectada com reclaim (CALL)', !!r.lastSweep && r.lastSweep.side === 'low' && r.lastSweep.reclaim === true && r.lastSweep.direction === 'CALL', r.lastSweep?.detail ?? 'nenhuma')
  check('Sweep: registrada na lista de sweeps', r.sweeps.length >= 1)
}

// ── 6) Zonas de oferta/demanda e linhas de tendência ────────────────────────
{
  const path: number[] = []
  let p = 0.42
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) { p += 0.007; path.push(p) }
    for (let k = 0; k < 3; k++) { p -= 0.003; path.push(p) }
  }
  const c = fromCloses(path)
  const r = analyzeAdvancedStructure(c)
  check('Trendlines/canais: ao menos uma linha de tendência detectada', r.trendlines.length >= 1, r.trendlines.map((t) => t.kind).join(', '))
  check('Trendlines: linha de alta com direção CALL', r.trendlines.some((t) => t.direction === 'CALL'), r.trendlines.map((t) => `${t.kind}:${t.direction}${t.broken ? '(rompida)' : ''}`).join(' '))
}

// ── 6b) Zonas de oferta/demanda: base pequena + impulso forte ───────────────
{
  const c: Candle[] = []
  // Base lateral de 10 candles pequenos em torno de 0.50.
  for (let i = 0; i < 10; i++) {
    const up = i % 2 === 0
    const open = 0.50 + (up ? 0 : 0.002)
    const close = 0.50 + (up ? 0.002 : 0)
    c.push(mk(c.length, open, close, 0.504, 0.496))
  }
  // Impulso comprador forte (corpo ~0.028, ~7x o range da base).
  c.push(mk(c.length, 0.502, 0.530, 0.532, 0.501))
  c.push(mk(c.length, 0.530, 0.528, 0.533, 0.526))
  c.push(mk(c.length, 0.528, 0.531, 0.534, 0.527))
  const r = analyzeAdvancedStructure(c)
  check('S/D: zona de demanda detectada após base + impulso comprador', r.supplyDemand.some((z) => z.kind === 'demand'), r.supplyDemand.map((z) => `${z.kind}@${z.bottom.toFixed(3)}-${z.top.toFixed(3)} (força ${z.strength.toFixed(2)})`).join(' ') || 'nenhuma')
  check('S/D: detalhe da zona cita base e impulso', r.supplyDemand.some((z) => /base/.test(z.detail) && /impulso/.test(z.detail)), r.supplyDemand[0]?.detail ?? '')
  check('S/D: ao menos uma zona de oferta ou demanda', r.supplyDemand.length >= 1, r.supplyDemand.map((z) => `${z.kind}@${z.bottom.toFixed(3)}-${z.top.toFixed(3)}`).join(' '))
}

// ── 7) Robustez: séries curtas/vazias não quebram ───────────────────────────
{
  const empty = analyzeAdvancedStructure([])
  check('Vazio: bias WAIT, score 0 e sem exceção', empty.bias === 'WAIT' && empty.score === 0 && empty.swings.length === 0)
  const one = analyzeAdvancedStructure([mk(0, 0.5, 0.51, 0.515, 0.495)])
  check('1 candle: bias WAIT e sem exceção', one.bias === 'WAIT')
  const three = analyzeAdvancedStructure(fromCloses([0.5, 0.51, 0.52]))
  check('3 candles: executa sem exceção', typeof three.score === 'number' && Number.isFinite(three.score))
}

// ── 8) Divergências: forma do resultado e RSI/MACD/atividade ────────────────
{
  // Série longa com tendência forte: RSI em sobrecompra deve ser reconhecido.
  const path: number[] = []
  let p = 0.40
  for (let i = 0; i < 45; i++) { p += 0.004; path.push(p) }
  const d = analyzeDivergences(fromCloses(path, 0.001))
  check('Divergências: RSI14 calculado e em sobrecompra em alta forte', d.rsi14 !== null && d.rsi14 >= 70 && d.rsiZone === 'sobrecompra', `rsi14=${d.rsi14?.toFixed(1)} zona=${d.rsiZone}`)
  check('Divergências: estrutura do resultado completa', Array.isArray(d.events) && !!d.rsi && !!d.macd && !!d.volume && typeof d.score === 'number', `eventos=${d.events.length} score=${d.score.toFixed(2)}`)
  check('Divergências: evidências presentes', d.evidences.length >= 3)
  check('Divergências: RSI disponível na série de força', d.rsi && d.rsi.events !== undefined)
  const emptyD = analyzeDivergences([])
  check('Divergências: série vazia → viés WAIT e rsi null', emptyD.bias === 'WAIT' && emptyD.rsi14 === null && emptyD.events.length === 0)
}

// ── 9) Divergência baixista regular de RSI (topo mais alto, RSI mais baixo) ─
{
  const path: number[] = []
  // base
  for (let i = 0; i < 6; i++) path.push(0.40 + (i % 2 ? 0.001 : -0.001))
  // rali forte 1 (RSI alto)
  let p = 0.40
  for (let i = 0; i < 9; i++) { p += 0.012; path.push(p) } // 0.508
  // topo 1: pequeno pico
  p += 0.006; path.push(p)                                   // 0.514
  // correção profunda (esfria RSI)
  for (let i = 0; i < 8; i++) { p -= 0.007; path.push(p) }  // ~0.458
  // rali fraco 2: sobe mais devagar até topo ligeiramente maior
  for (let i = 0; i < 9; i++) { p += 0.0065; path.push(p) } // ~0.5165
  p += 0.003; path.push(p)                                   // 0.5195 > 0.514
  // candles finais cedendo
  p -= 0.004; path.push(p)
  p -= 0.004; path.push(p)
  const d = analyzeDivergences(fromCloses(path, 0.0008))
  const ev = d.events.find((e) => e.indicator === 'RSI' && e.kind === 'regular_bearish')
  check('Divergência RSI regular baixista detectada (CALL→PUT)', !!ev && ev.direction === 'PUT', ev?.detail ?? `eventos=${d.events.map((e) => `${e.indicator}:${e.kind}`).join(',') || 'nenhum'}`)
  check('Divergência baixista: viés/score não positivo', d.bias !== 'CALL' && d.score <= 0.05, `bias=${d.bias} score=${d.score.toFixed(2)}`)
}

if (fails > 0) {
  console.log(`\nFAILURES: ${fails}`)
  process.exit(1)
} else {
  console.log('\nALL ADVANCED STRUCTURE & DIVERGENCE TESTS PASSED')
}
