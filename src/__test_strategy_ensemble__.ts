// @ts-nocheck
/**
 * Testes do ensemble multiestratégia + modelo de exaustão/clímax e integração no nextCandle.
 */
import { evaluateStrategyEnsemble } from './lib/engine/strategyEnsemble'
import { analyzeNextCandle } from './lib/engine/nextCandle'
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
/** Base lateral pequena + N candles de clímax na direção informada. */
function climaxSeries(dir: 'up' | 'down', run = 3, base = 18): Candle[] {
  const out: Candle[] = []
  let p = 0.50
  for (let i = 0; i < base; i++) {
    const up = i % 2 === 0
    const open = p
    const close = up ? p + 0.0015 : p - 0.0015
    out.push(mk(out.length, open, close, Math.max(open, close) + 0.0012, Math.min(open, close) - 0.0012))
    p = close
  }
  for (let k = 0; k < run; k++) {
    const open = p
    const close = dir === 'up' ? p + 0.028 : p - 0.028
    out.push(mk(out.length, open, close, Math.max(open, close) + 0.0015, Math.min(open, close) - 0.0015))
    p = close
  }
  return out
}
function steadyTrend(dir: 'up' | 'down', n = 30): Candle[] {
  const out: Candle[] = []
  let p = dir === 'up' ? 0.30 : 0.70
  for (let i = 0; i < n; i++) {
    const open = p
    const close = dir === 'up' ? p + 0.005 : p - 0.005
    out.push(mk(i, open, close, Math.max(open, close) + 0.0008, Math.min(open, close) - 0.0008))
    p = close
  }
  return out
}

// ── 1) Clímax comprador (3 verdes fortes após base) ─────────────────────────
{
  const c = climaxSeries('up', 3)
  const r = evaluateStrategyEnsemble({ candles: c })
  check('Clímax de alta: 3 candles, corpo alto e range expandido', r.features.run === 3 && r.features.bodyPct >= 0.8 && r.features.rangeRel >= 1.5, `run=${r.features.run} body=${r.features.bodyPct.toFixed(2)} rangeRel=${r.features.rangeRel.toFixed(2)}`)
  check('Clímax de alta: tier de exaustão forte (tier1/tier2)', r.fadeTier === 'tier1' || r.fadeTier === 'tier2', `tier=${r.fadeTier} score=${r.fadeScore.toFixed(2)} RSI14=${r.features.rsi14?.toFixed(1)} dev20=${r.features.dev20.toFixed(2)}`)
  check('Clímax de alta: direção do fade = PUT', r.fadeDirection === 'PUT' && r.fadeOverride === true)
  check('Clímax de alta: consenso do ensemble = PUT', r.consensusDirection === 'PUT' && r.consensusScore < 0, `dir=${r.consensusDirection} score=${r.consensusScore.toFixed(2)} conf=${r.consensusConfidence}`)
  check('Clímax de alta: estratégia de exaustão ativa com peso alto', r.strategies.some((s) => s.id === 'exhaustion_climax' && s.active && s.direction === 'PUT' && s.weight >= 1.4))
  check('Clímax de alta: fluxo do candle neutralizado pela exaustão', r.strategies.find((s) => s.id === 'candle_momentum')?.active === false)
  check('Clímax de alta: reasons/evidences citam exaustão', r.reasons.some((x) => /exaust/i.test(x)) && r.evidences.some((e) => /Exaustão/i.test(e.label)))
  check('Clímax de alta: agreement e confiança dentro de [0,1]/[15,94]', r.agreement >= 0 && r.agreement <= 1 && r.consensusConfidence >= 15 && r.consensusConfidence <= 94, `agreement=${r.agreement.toFixed(2)} conf=${r.consensusConfidence}`)
}

// ── 2) Clímax vendedor (3 vermelhos fortes após base) ───────────────────────
{
  const c = climaxSeries('down', 3)
  const r = evaluateStrategyEnsemble({ candles: c })
  check('Clímax de baixa: fade = CALL', r.fadeDirection === 'CALL' && (r.fadeTier === 'tier1' || r.fadeTier === 'tier2'), `tier=${r.fadeTier} RSI14=${r.features.rsi14?.toFixed(1)} dev20=${r.features.dev20.toFixed(2)}`)
  check('Clímax de baixa: consenso do ensemble = CALL', r.consensusDirection === 'CALL' && r.consensusScore > 0, `score=${r.consensusScore.toFixed(2)}`)
}

// ── 3) Tendência longa e monótona NÃO é exaustão (run > 6) ──────────────────
{
  const c = steadyTrend('up', 30)
  const r = evaluateStrategyEnsemble({ candles: c })
  check('Tendência longa: run > 6 e fadeTier = none', r.features.run > 6 && r.fadeTier === 'none', `run=${r.features.run} tier=${r.fadeTier} rangeRel=${r.features.rangeRel.toFixed(2)}`)
  check('Tendência longa: sem override de fade', r.fadeOverride === false)
  check('Tendência longa: consenso CALL (estrutura + fluxo)', r.consensusDirection === 'CALL' && r.consensusScore > 0, `score=${r.consensusScore.toFixed(2)}`)
}

// ── 4) Série curta e vazia não quebram ──────────────────────────────────────
{
  const r1 = evaluateStrategyEnsemble({ candles: [mk(0, 0.5, 0.51, 0.515, 0.495)] })
  check('1 candle: executa sem exceção e sem fade', r1.fadeTier === 'none' && Number.isFinite(r1.consensusScore))
  let errored = false
  try { evaluateStrategyEnsemble({ candles: [] }) } catch { errored = true }
  check('Série vazia: não lança exceção', !errored)
}

// ── 5) Módulos externos (estrutura, divergências, enciclopédia, zona) alimentam votos ──
{
  const c = steadyTrend('up', 30)
  const adv = analyzeAdvancedStructure(c)
  const div = analyzeDivergences(c)
  const r = evaluateStrategyEnsemble({
    candles: c, advancedStructure: adv, divergences: div,
    encyclopedia: [{ id: 'bullish_engulfing', name: 'Bullish Engulfing', direction: 'CALL', score: 1.5, confirmed: true }],
    zoneSignalDirection: 'CALL', patternScoreCall: 1.4, patternScorePut: 0.2,
    emaBias: 'CALL', rsiBias: 'CALL', bollingerBias: null, structureDirection: 'CALL', adx14: 31,
  })
  const ids = r.strategies.map((s) => s.id)
  check('Ensemble: inclui votos de estrutura/BOS/sweep/S-R/trendlines/measured move', ['trend_structure', 'bos_choch', 'liquidity_sweep', 'sr_zone', 'trendlines', 'measured_move'].every((id) => ids.includes(id)), ids.join(','))
  check('Ensemble: inclui enciclopédia, padrões legados, divergências, fluxo, ADX e confluência visual', ['candle_encyclopedia', 'legacy_patterns', 'divergences', 'candle_momentum', 'regime_volatility', 'visual_confluence'].every((id) => ids.includes(id)))
  check('Ensemble: estratégias alinhadas em alta votam CALL', ['trend_structure', 'candle_encyclopedia', 'legacy_patterns', 'sr_zone', 'visual_confluence'].every((id) => r.strategies.find((s) => s.id === id)?.direction === 'CALL'))
  check('Ensemble: confluência visual cita contagem CALL x PUT', /CALL 3 x PUT 0/.test(r.strategies.find((s) => s.id === 'visual_confluence')?.detail ?? ''), r.strategies.find((s) => s.id === 'visual_confluence')?.detail)
}

// ── 6) Integração no nextCandle: clímax comprador → projeção PUT com gatilho de exaustão ──
{
  const c = climaxSeries('up', 3)
  const r = analyzeNextCandle(c, { qualityScore: 85, timeframe: 'M1' })
  const p = r.projection
  check('nextCandle clímax: projeção PUT (reversão)', p.direction === 'PUT', `dir=${p.direction} conf=${p.confidence} bias=${p.bias}`)
  check('nextCandle clímax: ensemble exposto com fadeTier forte e fadeDirection PUT', !!p.ensemble && p.ensemble.fadeTier !== 'none' && p.ensemble.fadeDirection === 'PUT', `tier=${p.ensemble?.fadeTier} cons=${p.ensemble?.consensusDirection} score=${p.ensemble?.consensusScore}`)
  check('nextCandle clímax: gatilho de exaustão no rótulo', /Exaustão/.test(p.triggerLabel ?? ''), p.triggerLabel)
  check('nextCandle clímax: tendência provável de reversão de baixa', /REVERSÃO DE BAIXA/.test(p.trendProbable ?? ''), p.trendProbable)
  check('nextCandle clímax: triggerStatus confirmado', p.triggerStatus === 'confirmed', `${p.triggerStatus}`)
  check('nextCandle clímax: evidência do modelo de exaustão presente', r.result.evidences.some((e) => /Exaustão/i.test(e.label)))
}

// ── 7) Integração no nextCandle: clímax vendedor → projeção CALL ────────────
{
  const c = climaxSeries('down', 3)
  const r = analyzeNextCandle(c, { qualityScore: 85, timeframe: 'M1' })
  const p = r.projection
  check('nextCandle clímax de baixa: projeção CALL (reversão)', p.direction === 'CALL', `dir=${p.direction} conf=${p.confidence} bias=${p.bias}`)
  check('nextCandle clímax de baixa: gatilho de exaustão', /Exaustão/.test(p.triggerLabel ?? ''), p.triggerLabel)
  check('nextCandle clímax de baixa: tendência provável de reversão de alta', /REVERSÃO DE ALTA/.test(p.trendProbable ?? ''), p.trendProbable)
}

// ── 8) Integração no nextCandle: tendência longa permanece continuação ──────
{
  const c = steadyTrend('up', 30)
  const r = analyzeNextCandle(c, { qualityScore: 85, timeframe: 'M1' })
  const p = r.projection
  check('nextCandle tendência longa: projeção CALL (continuação)', p.direction === 'CALL', `dir=${p.direction} conf=${p.confidence}`)
  check('nextCandle tendência longa: ensemble sem fade', p.ensemble?.fadeTier === 'none', `tier=${p.ensemble?.fadeTier}`)
  check('nextCandle tendência longa: gatilho não é exaustão', !/Exaustão/.test(p.triggerLabel ?? ''), p.triggerLabel)
}

if (fails > 0) {
  console.log(`\nFAILURES: ${fails}`)
  process.exit(1)
} else {
  console.log('\nALL STRATEGY ENSEMBLE TESTS PASSED')
}
