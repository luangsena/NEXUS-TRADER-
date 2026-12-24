// @ts-nocheck
/**
 * Testes da enciclopédia de padrões de candle (catálogo + detecção + integração).
 */
import fs from 'node:fs'
import { detectEncyclopediaPatterns, CANDLE_PATTERN_CATALOG, CANDLE_CATALOG_SIZE, summarizeEncyclopediaMatches } from './lib/engine/candleEncyclopedia'
import { analyzeNextCandle } from './lib/engine/nextCandle'
import type { Candle } from './lib/engine/types'

let fails = 0
function check(name: string, cond: boolean, detail = '') {
  if (!cond) fails++
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`)
}

function mk(i: number, open: number, close: number, high: number, low: number, forming = false): Candle {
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
    possiblyForming: forming,
  }
}
type OHLC = [number, number, number, number]
function fromOHLC(rows: OHLC[], formingLast = false): Candle[] {
  return rows.map(([o, c, h, l], i) => mk(i, o, c, h, l, formingLast && i === rows.length - 1))
}
function has(matches: any[], id: string, dir?: string) {
  return matches.some((m) => m.id === id && (!dir || m.direction === dir))
}

// ── 1) Catálogo ──────────────────────────────────────────────────────────────
check('Catálogo tem >= 100 padrões', CANDLE_CATALOG_SIZE >= 100, `total=${CANDLE_CATALOG_SIZE}`)
const ids = new Set(CANDLE_PATTERN_CATALOG.map((p) => p.id))
check('IDs do catálogo são únicos', ids.size === CANDLE_PATTERN_CATALOG.length, `únicos=${ids.size}`)
check('Todo padrão tem nome PT, direção válida, categoria, candles e descrição',
  CANDLE_PATTERN_CATALOG.every((p) => p.name && p.namePt && ['CALL', 'PUT', 'WAIT'].includes(p.direction) && p.candleCount >= 1 && p.description.length > 15 && ['A', 'B', 'C'].includes(p.tier)))
const dirs = { CALL: 0, PUT: 0, WAIT: 0 }
for (const p of CANDLE_PATTERN_CATALOG) dirs[p.direction]++
check('Catálogo cobre CALL, PUT e WAIT', dirs.CALL >= 40 && dirs.PUT >= 40 && dirs.WAIT >= 5, JSON.stringify(dirs))
{
  // Auditoria estática: cada padrão do catálogo tem exatamente um detector `add('id', ...)` na enciclopédia.
  const src = fs.readFileSync('src/lib/engine/candleEncyclopedia.ts', 'utf8')
  const detectorIds = new Set([...src.matchAll(/add\('([a-z0-9_]+)'/g)].map((m) => m[1]))
  const catalogIds = CANDLE_PATTERN_CATALOG.map((p) => p.id)
  const semDetector = catalogIds.filter((id) => !detectorIds.has(id))
  const semCatalogo = [...detectorIds].filter((id) => !catalogIds.includes(id))
  check('Cada padrão do catálogo tem detector (101/101)', detectorIds.size === CANDLE_CATALOG_SIZE && semDetector.length === 0 && semCatalogo.length === 0,
    `detectores=${detectorIds.size} catálogo=${catalogIds.length} semDetector=${semDetector.join(',') || 'nenhum'} semCatálogo=${semCatalogo.join(',') || 'nenhum'}`)
}

// ── 2) Padrões individuais ──────────────────────────────────────────────────
{
  const c = fromOHLC([[0.52, 0.50, 0.525, 0.495], [0.495, 0.535, 0.54, 0.49]])
  const m = detectEncyclopediaPatterns(c)
  check('Bullish Engulfing detectado (CALL)', has(m, 'bullish_engulfing', 'CALL'), summarizeEncyclopediaMatches(m, 3))
}
{
  const c = fromOHLC([[0.50, 0.52, 0.525, 0.495], [0.525, 0.485, 0.53, 0.48]])
  const m = detectEncyclopediaPatterns(c)
  check('Bearish Engulfing detectado (PUT)', has(m, 'bearish_engulfing', 'PUT'), summarizeEncyclopediaMatches(m, 3))
}
{
  const downtrend = Array.from({ length: 4 }, (_, i) => mk(i, 0.50 - i * 0.01, 0.492 - i * 0.01, 0.502 - i * 0.01, 0.488 - i * 0.01))
  downtrend.push(mk(4, 0.45, 0.452, 0.454, 0.42))
  const m = detectEncyclopediaPatterns(downtrend)
  check('Hammer detectado após queda (CALL)', has(m, 'hammer', 'CALL'), summarizeEncyclopediaMatches(m, 3))
  const mZone = detectEncyclopediaPatterns(downtrend, { inDemandZone: true, trendDown: true })
  const hammerZone = mZone.find((x) => x.id === 'hammer')
  check('Hammer em zona de demanda recebe rótulo de localização', !!hammerZone && /Zona de Demand/.test(hammerZone.triggerLabel), hammerZone?.triggerLabel)
}
{
  const uptrend = Array.from({ length: 4 }, (_, i) => mk(i, 0.60 + i * 0.01, 0.612 + i * 0.01, 0.614 + i * 0.01, 0.598 + i * 0.01))
  uptrend.push(mk(4, 0.70, 0.698, 0.735, 0.696))
  const m = detectEncyclopediaPatterns(uptrend)
  check('Shooting Star detectado após alta (PUT)', has(m, 'shooting_star', 'PUT'), summarizeEncyclopediaMatches(m, 3))
}
{
  const c = fromOHLC([[0.50, 0.50, 0.515, 0.485]])
  const m = detectEncyclopediaPatterns(c)
  check('Doji detectado como indecisão (WAIT)', has(m, 'doji', 'WAIT'), summarizeEncyclopediaMatches(m, 3))
}
{
  const bull = fromOHLC([[0.40, 0.42, 0.423, 0.398], [0.415, 0.44, 0.443, 0.413], [0.435, 0.46, 0.463, 0.433]])
  const mb = detectEncyclopediaPatterns(bull)
  check('Three White Soldiers detectado (CALL)', has(mb, 'three_white_soldiers', 'CALL'), summarizeEncyclopediaMatches(mb, 3))
  const bear = fromOHLC([[0.60, 0.58, 0.602, 0.577], [0.585, 0.56, 0.587, 0.557], [0.565, 0.54, 0.567, 0.537]])
  const ms = detectEncyclopediaPatterns(bear)
  check('Three Black Crows detectado (PUT)', has(ms, 'three_black_crows', 'PUT'), summarizeEncyclopediaMatches(ms, 3))
}
{
  const ms = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.478, 0.477, 0.482, 0.472], [0.48, 0.515, 0.52, 0.478]]))
  check('Morning Star detectada (CALL)', has(ms, 'morning_star', 'CALL'), summarizeEncyclopediaMatches(ms, 3))
  const es = detectEncyclopediaPatterns(fromOHLC([[0.48, 0.52, 0.525, 0.475], [0.522, 0.523, 0.528, 0.518], [0.52, 0.485, 0.522, 0.48]]))
  check('Evening Star detectada (PUT)', has(es, 'evening_star', 'PUT'), summarizeEncyclopediaMatches(es, 3))
}
{
  const p = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.47, 0.505, 0.51, 0.468]]))
  check('Piercing Line detectada (CALL)', has(p, 'piercing_line', 'CALL'), summarizeEncyclopediaMatches(p, 3))
  const d = detectEncyclopediaPatterns(fromOHLC([[0.48, 0.52, 0.525, 0.475], [0.53, 0.495, 0.532, 0.49]]))
  check('Dark Cloud Cover detectado (PUT)', has(d, 'dark_cloud_cover', 'PUT'), summarizeEncyclopediaMatches(d, 3))
}
{
  const h = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.49, 0.50, 0.505, 0.485]]))
  check('Bullish Harami detectado como provisório (aguarda confirmação)', has(h, 'bullish_harami', 'CALL') && h.find((x) => x.id === 'bullish_harami')?.confirmed === false, summarizeEncyclopediaMatches(h, 3))
  const ib = detectEncyclopediaPatterns(fromOHLC([[0.50, 0.52, 0.53, 0.49], [0.505, 0.515, 0.525, 0.495]]))
  check('Inside Bar detectado (WAIT)', has(ib, 'inside_bar', 'WAIT') && ib.find((x) => x.id === 'inside_bar')?.triggerLabel, summarizeEncyclopediaMatches(ib, 3))
}
{
  const tw = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.49, 0.525, 0.48], [0.49, 0.51, 0.515, 0.481]]))
  check('Tweezer Bottom detectado (CALL)', has(tw, 'tweezer_bottom', 'CALL'), summarizeEncyclopediaMatches(tw, 3))
}
{
  const rtm = detectEncyclopediaPatterns(fromOHLC([
    [0.40, 0.46, 0.465, 0.398], [0.455, 0.445, 0.462, 0.438], [0.445, 0.452, 0.459, 0.438],
    [0.452, 0.447, 0.458, 0.44], [0.447, 0.47, 0.474, 0.445],
  ]))
  check('Rising Three Methods detectado (CALL)', has(rtm, 'rising_three_methods', 'CALL'), summarizeEncyclopediaMatches(rtm, 4))
}
{
  const ladder = detectEncyclopediaPatterns(fromOHLC([
    [0.52, 0.49, 0.522, 0.488], [0.49, 0.46, 0.492, 0.458], [0.46, 0.43, 0.462, 0.428],
    [0.43, 0.40, 0.445, 0.395], [0.405, 0.435, 0.44, 0.40],
  ]))
  check('Ladder Bottom detectado (CALL)', has(ladder, 'ladder_bottom', 'CALL'), summarizeEncyclopediaMatches(ladder, 4))
}
{
  const hk = detectEncyclopediaPatterns(fromOHLC([
    [0.50, 0.505, 0.52, 0.48], [0.50, 0.50, 0.51, 0.49], [0.49, 0.485, 0.495, 0.47], [0.485, 0.515, 0.518, 0.483],
  ]))
  check('Hikkake de alta detectado (CALL)', has(hk, 'hikkake_bull', 'CALL'), summarizeEncyclopediaMatches(hk, 4))
}
{
  const island = detectEncyclopediaPatterns(fromOHLC([
    [0.52, 0.48, 0.53, 0.495], [0.48, 0.47, 0.49, 0.46], [0.465, 0.475, 0.482, 0.46], [0.49, 0.51, 0.515, 0.486],
  ]))
  check('Ilha de reversão de alta detectada (CALL)', has(island, 'island_reversal_bull', 'CALL'), summarizeEncyclopediaMatches(island, 4))
}
{
  const gap = detectEncyclopediaPatterns(fromOHLC([[0.40, 0.42, 0.425, 0.398], [0.43, 0.45, 0.455, 0.428]]))
  check('Rising Window (gap de alta) detectado (CALL)', has(gap, 'rising_window', 'CALL'), summarizeEncyclopediaMatches(gap, 3))
}
{
  const ab = detectEncyclopediaPatterns(fromOHLC([
    [0.40, 0.44, 0.445, 0.398], [0.435, 0.46, 0.468, 0.433], [0.455, 0.468, 0.485, 0.452],
  ]))
  check('Advance Block detectado (PUT)', has(ab, 'advance_block', 'PUT'), summarizeEncyclopediaMatches(ab, 3))
}
{
  const ss = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.48, 0.50, 0.505, 0.476], [0.50, 0.48, 0.502, 0.475]]))
  check('Stick Sandwich detectado (CALL)', has(ss, 'stick_sandwich', 'CALL'), summarizeEncyclopediaMatches(ss, 3))
}
{
  const ti = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.485, 0.50, 0.505, 0.48], [0.50, 0.525, 0.53, 0.498]]))
  check('Three Inside Up detectado (CALL)', has(ti, 'three_inside_up', 'CALL'), summarizeEncyclopediaMatches(ti, 3))
}
{
  const engulfForming = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.50, 0.525, 0.495], [0.495, 0.535, 0.54, 0.49]], true))
  const m = engulfForming.find((x) => x.id === 'bullish_engulfing')
  check('Candle em formação marca padrão como não confirmado', !!m && m.confirmed === false, m ? `confirmed=${m.confirmed}` : 'não detectado')
}
{
  // Integração: padrões da enciclopédia aparecem na projeção do próximo candle
  const series = Array.from({ length: 20 }, (_, i) => mk(i, 0.40 + i * 0.002, 0.398 + i * 0.002, 0.404 + i * 0.002, 0.396 + i * 0.002))
  series.push(mk(20, 0.44, 0.46, 0.465, 0.438))
  series.push(mk(21, 0.455, 0.45, 0.462, 0.445))
  series.push(mk(22, 0.448, 0.465, 0.47, 0.446))
  const r = analyzeNextCandle(series, { qualityScore: 85, timeframe: 'M1' })
  const p = r.projection
  check('Projeção expõe encyclopediaPatterns', Array.isArray(p.encyclopediaPatterns) && p.encyclopediaPatterns!.length > 0, `n=${p.encyclopediaPatterns?.length}`)
  check('Projeção expõe advancedStructure/divergences/ensemble', !!p.advancedStructure && !!p.divergences && !!p.ensemble)
  check('Ensemble expõe estratégias votadas', Array.isArray(p.ensemble?.strategies) && p.ensemble!.strategies.length >= 8, `n=${p.ensemble?.strategies.length}`)
  check('Evidências incluem ensemble e estrutura avançada', r.result.evidences.some((e) => /Ensemble multiestratégia/.test(e.label)) && r.result.evidences.some((e) => /Estrutura avançada/.test(e.label)))
}

if (fails > 0) {
  console.log(`\nFAILURES: ${fails}`)
  process.exit(1)
} else {
  console.log('\nALL CANDLE ENCYCLOPEDIA TESTS PASSED')
}
