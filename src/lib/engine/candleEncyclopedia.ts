import type { Candle, Direction } from './types'
import { clamp, formatNum } from './utils'
import { CANDLE_CATALOG_BY_ID, type EncyclopediaCategory, type PatternCatalogEntry } from './candleCatalog'

export type { EncyclopediaCategory, PatternCatalogEntry } from './candleCatalog'
export { CANDLE_PATTERN_CATALOG, CANDLE_CATALOG_SIZE } from './candleCatalog'

/**
 * ENCICLOPÉDIA DE PADRÕES DE CANDLE — NEXUS TRADER
 *
 * Camada adicional à biblioteca `patterns.ts` (que permanece ativa). Detecta
 * padrões de 1 a 7 candles catalogados em `candleCatalog.ts`, com regras
 * explícitas e auditáveis (sem OCR, sem rede). O `score` é heurístico e NÃO
 * representa probabilidade de acerto.
 */

export interface EncyclopediaContext {
  nearSupport?: boolean
  nearResistance?: boolean
  inSupplyZone?: boolean
  inDemandZone?: boolean
  trendUp?: boolean
  trendDown?: boolean
  supplyZoneLabel?: string | null
  demandZoneLabel?: string | null
}

export interface EncyclopediaPatternMatch {
  id: string
  /** Nome canônico em inglês. */
  name: string
  /** Nome em português. */
  namePt: string
  direction: Direction
  category: EncyclopediaCategory
  candleCount: number
  /** true quando o candle de confirmação já fechou; false quando é provisório/aguarda confirmação. */
  confirmed: boolean
  /** Tier literário do catálogo (A/B/C) — heurístico. */
  quality: 'A' | 'B' | 'C'
  /** Força relativa do padrão no contexto (0–1). */
  strength: number
  /** Confiança heurística de leitura (0–100), NÃO probabilidade estatística. */
  reliability: number
  /** Peso heurístico sugerido (0–2.3). */
  score: number
  detail: string
  why: string
  confirmation: string
  invalidation: string
  triggerLabel: string
  candleLabel: string
}

interface Candidate {
  id: string
  /** 0–1: qualidade/força do desenho. */
  strength: number
  /** false = padrão pede confirmação posterior (harami, martelo invertido, inside bar etc.). */
  confirmed?: boolean
  detail: string
  /** Ajuste fino de score (contexto/qualidade). */
  bonus?: number
}

const pctBody = (c: Candle) => (c.range > 0 ? c.body / c.range : 0)
const pctUp = (c: Candle) => (c.range > 0 ? c.upperWick / c.range : 0)
const pctDn = (c: Candle) => (c.range > 0 ? c.lowerWick / c.range : 0)
const topOf = (c: Candle) => Math.max(c.open, c.close)
const botOf = (c: Candle) => Math.min(c.open, c.close)
const midOf = (c: Candle) => (c.open + c.close) / 2
const closePosOf = (c: Candle) => (c.range > 0 ? (c.close - c.low) / c.range : 0.5)
const absBody = (c: Candle) => Math.abs(c.close - c.open)
const isBull = (c: Candle) => (c.color === 'green' || c.color === 'doji' ? c.close > c.open : false)
const isBear = (c: Candle) => (c.color === 'red' || c.color === 'doji' ? c.close < c.open : false)
const isDojiC = (c: Candle) => c.range > 0 && pctBody(c) <= 0.1
const isSmallC = (c: Candle) => pctBody(c) <= 0.32

function avgRange(candles: Candle[], lookback = 14): number {
  const slice = candles.slice(-lookback)
  if (slice.length === 0) return 0.0001
  const sum = slice.reduce((acc, c) => acc + c.range, 0)
  return Math.max(sum / slice.length, 0.0001)
}

function tolOf(a: Candle, b: Candle): number {
  return Math.max(a.range, b.range, 0.0001) * 0.14
}

function gapUp(prev: Candle, cur: Candle): boolean {
  return cur.low > prev.high + prev.range * 0.02
}

function gapDown(prev: Candle, cur: Candle): boolean {
  return cur.high < prev.low - prev.range * 0.02
}

/** 0 = neutro; >0 mercado subindo antes do padrão; <0 caindo. */
function priorTrend(candles: Candle[], offsetFromEnd: number, lookback = 4): number {
  const end = candles.length - 1 - offsetFromEnd
  const start = Math.max(0, end - lookback)
  if (end <= start) return 0
  const a = candles[start]
  const b = candles[end]
  const ref = Math.max(avgRange(candles.slice(0, end + 1), 10), 0.0001)
  return (b.close - a.close) / ref
}

function locSuffix(ctx: EncyclopediaContext, dir: Direction): string {
  if (dir === 'PUT') {
    if (ctx.inSupplyZone) return ' em Zona de Supply'
    if (ctx.nearResistance) return ' em Resistência'
  }
  if (dir === 'CALL') {
    if (ctx.inDemandZone) return ' em Zona de Demand'
    if (ctx.nearSupport) return ' em Suporte'
  }
  return ''
}

function locMult(ctx: EncyclopediaContext, dir: Direction): number {
  if (dir === 'CALL') {
    if (ctx.inDemandZone) return 1.16
    if (ctx.nearSupport) return 1.06
  } else if (dir === 'PUT') {
    if (ctx.inSupplyZone) return 1.16
    if (ctx.nearResistance) return 1.06
  }
  return 1
}

function finalize(
  cand: Candidate,
  candles: Candle[],
  idx: number,
  ctx: EncyclopediaContext,
): EncyclopediaPatternMatch | null {
  const entry: PatternCatalogEntry | undefined = CANDLE_CATALOG_BY_ID[cand.id]
  if (!entry) return null
  const last = candles[candles.length - 1]
  const forming = last?.possiblyForming === true
  const confirmed = !forming && cand.confirmed !== false
  const lm = entry.direction === 'WAIT' ? 1 : locMult(ctx, entry.direction)
  let score = 0
  if (entry.direction === 'WAIT') {
    score = (entry.tier === 'A' ? 0.7 : entry.tier === 'B' ? 0.5 : 0.32) * (0.8 + clamp(cand.strength, 0, 1) * 0.35)
  } else {
    const tierBase = entry.tier === 'A' ? 1.34 : entry.tier === 'B' ? 1.04 : 0.78
    score = tierBase * (0.72 + clamp(cand.strength, 0, 1) * 0.5) * lm + (cand.bonus ?? 0)
    // Contexto de tendência: continuação a favor soma leve; reversão contra tendência forte perde leve.
    if (entry.category === 'continuation_bullish' && ctx.trendUp) score += 0.1
    if (entry.category === 'continuation_bearish' && ctx.trendDown) score += 0.1
    if (entry.category === 'reversal_bullish' && ctx.trendDown) score += 0.1
    if (entry.category === 'reversal_bearish' && ctx.trendUp) score += 0.1
    if (entry.category === 'reversal_bullish' && ctx.trendUp && !ctx.inDemandZone && !ctx.nearSupport) score -= 0.08
    if (entry.category === 'reversal_bearish' && ctx.trendDown && !ctx.inSupplyZone && !ctx.nearResistance) score -= 0.08
    if (cand.confirmed === false) score *= 0.86
    score = clamp(score, 0.25, 2.35)
  }
  const reliability = clamp(
    Math.round(38 + score * 22 + (entry.tier === 'A' ? 6 : entry.tier === 'B' ? 2 : -4) - (confirmed ? 0 : 3)),
    15, 92,
  )
  const suffix = locSuffix(ctx, entry.direction)
  const triggerLabel = `${entry.name}${suffix}`
  const why = `${entry.name} (${entry.candleCount} candle${entry.candleCount > 1 ? 's' : ''}): ${cand.detail}. ${entry.description}`
  const confirmation = entry.direction === 'WAIT'
    ? 'Aguardar rompimento do range com corpo direcional.'
    : `Fechamento adicional ${entry.direction === 'CALL' ? 'acima da máxima' : 'abaixo da mínima'} do padrão com corpo ${entry.direction === 'CALL' ? 'verde' : 'vermelho'}.`
  const invalidation = entry.direction === 'WAIT'
    ? 'Rompimento com corpo e continuidade fora do range de indefinição.'
    : `Fechamento ${entry.direction === 'CALL' ? 'abaixo da mínima' : 'acima da máxima'} do padrão invalida o gatilho.`
  const candleLabel = idx === candles.length - 1
    ? (forming ? 'Candle atual (0) — em formação' : 'Candle atual (0) — fechado')
    : `Candle ${idx - (candles.length - 1)}`
  return {
    id: entry.id,
    name: entry.name,
    namePt: entry.namePt,
    direction: entry.direction,
    category: entry.category,
    candleCount: entry.candleCount,
    confirmed,
    quality: entry.tier,
    strength: Number(clamp(cand.strength, 0, 1).toFixed(3)),
    reliability,
    score: Number(score.toFixed(2)),
    detail: cand.detail,
    why,
    confirmation,
    invalidation,
    triggerLabel,
    candleLabel,
  }
}

/**
 * Detecta todos os padrões da enciclopédia que terminam no último candle da série.
 * Retorna os padrões ordenados por score (heurístico) — sem duplicatas por id.
 */
export function detectEncyclopediaPatterns(
  candles: Candle[],
  ctx: EncyclopediaContext = {},
): EncyclopediaPatternMatch[] {
  if (!Array.isArray(candles) || candles.length === 0) return []
  const n = candles.length
  const a = candles[n - 1]
  const b = candles[n - 2]
  const c = candles[n - 3]
  const d = candles[n - 4]
  const cands: Candidate[] = []
  const add = (id: string, strength: number, detail: string, extra?: Partial<Candidate>) => {
    cands.push({ id, strength: clamp(strength, 0, 1), detail, ...extra })
  }
  const avgR = avgRange(candles, 14)
  const rangeRel = a.range / avgR
  const bodyA = pctBody(a)
  const upA = pctUp(a)
  const dnA = pctDn(a)
  const closePosA = closePosOf(a)
  const trendBefore = priorTrend(candles, 1, 4)
  const downBefore = trendBefore < -0.25 || !!ctx.trendDown
  const upBefore = trendBefore > 0.25 || !!ctx.trendUp
  const bullA = isBull(a)
  const bearA = isBear(a)

  // ══════════════════════════ 1 CANDLE ══════════════════════════
  // Indecisão / Dojis
  if (isDojiC(a)) {
    const longLegs = upA >= 0.32 && dnA >= 0.32
    if (a.range <= avgR * 0.06 && Math.abs(a.close - a.open) <= avgR * 0.015) {
      add('four_price_doji', 0.8, `abertura≈máxima≈mínima≈fechamento (range ${formatNum(rangeRel, 2)}x a média)`)
    }
    if (bodyA <= 0.04 && dnA >= 0.6 && upA <= 0.16) {
      add('dragonfly_doji', clamp(dnA, 0, 1), `corpo nulo na máxima e pavio inferior ${Math.round(dnA * 100)}% do range`)
    } else if (bodyA <= 0.04 && upA >= 0.6 && dnA <= 0.16) {
      add('gravestone_doji', clamp(upA, 0, 1), `corpo nulo na mínima e pavio superior ${Math.round(upA * 100)}% do range`)
    }
    if (upA >= 0.25 && dnA >= 0.25 && Math.abs(closePosA - 0.5) <= 0.14) {
      add('rickshaw_man', 0.5 + Math.min(upA, dnA), `doji com corpo no centro do range (fechamento em ${Math.round(closePosA * 100)}%)`)
    }
    if (longLegs) add('long_legged_doji', clamp(upA + dnA, 0, 1), `pavios longos nos dois lados (${Math.round(upA * 100)}% / ${Math.round(dnA * 100)}%)`)
    add('doji', 0.55 + (1 - bodyA) * 0.3, `corpo ${Math.round(bodyA * 100)}% do range — equilíbrio entre compra e venda`)
  } else if (bodyA <= 0.3 && upA >= 0.24 && dnA >= 0.24) {
    if (rangeRel >= 1.7) add('high_wave', clamp((rangeRel - 1) / 2, 0, 1), `range ${formatNum(rangeRel, 2)}x a média com corpo pequeno (${Math.round(bodyA * 100)}%) e pavios longos`)
    add('spinning_top', 0.55 + (0.3 - bodyA), `corpo pequeno (${Math.round(bodyA * 100)}%) e pavios equilibrados (${Math.round(upA * 100)}% / ${Math.round(dnA * 100)}%)`)
    if (bullA && upBefore) add('bullish_spinning_top', 0.55, 'pião verde em contexto de alta — pausa compradora')
    if (bearA && downBefore) add('bearish_spinning_top', 0.55, 'pião vermelho em contexto de baixa — pausa vendedora')
  }

  // Martelo / enforcado / estrela cadente / pin bars
  const longLower = dnA >= 0.5 && bodyA <= 0.38 && upA <= 0.24
  const longUpper = upA >= 0.5 && bodyA <= 0.38 && dnA <= 0.24
  if (longLower) {
    if (dnA >= 0.55 && bodyA <= 0.16) add('takuri', dnA, `corpo mínimo (${Math.round(bodyA * 100)}%) e pavio inferior ${Math.round(dnA * 100)}% do range`)
    if (closePosA >= 0.52) {
      if (downBefore || closePosA >= 0.7) add('hammer', 0.6 + dnA * 0.35 + (downBefore ? 0.08 : 0), `pavio inferior ${Math.round(dnA * 100)}% do range, corpo ${Math.round(bodyA * 100)}% no topo, após ${downBefore ? 'queda' : 'teste de mínimas'}`)
      if (upBefore && downBefore) add('hanging_man', 0.55 + dnA * 0.3, `pavio inferior ${Math.round(dnA * 100)}% após alta — pressão vendedora oculta`, { confirmed: false })
      else if (upBefore) add('hanging_man', 0.5 + dnA * 0.25, `pavio inferior longo (${Math.round(dnA * 100)}%) após alta — cautela compradora`, { confirmed: false })
    }
    if (dnA >= 0.6 && closePosA >= 0.55) add('pin_bar_bull', clamp(dnA * 0.95 + bodyA * 0.2, 0, 1), `pavio inferior domina ${Math.round(dnA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`)
  }
  if (longUpper) {
    if (upA >= 0.55 && bodyA <= 0.16) add('gravestone_doji', upA, `corpo mínimo e pavio superior ${Math.round(upA * 100)}% do range`)
    if (closePosA <= 0.48) {
      if (upBefore || closePosA <= 0.3) add('shooting_star', 0.6 + upA * 0.35 + (upBefore ? 0.08 : 0), `pavio superior ${Math.round(upA * 100)}% do range, corpo ${Math.round(bodyA * 100)}% na base, após ${upBefore ? 'alta' : 'teste de máximas'}`)
      if (downBefore) add('inverted_hammer', 0.55 + upA * 0.3, `pavio superior ${Math.round(upA * 100)}% após queda — teste de altas`, { confirmed: false })
    }
    if (upA >= 0.6 && closePosA <= 0.45) add('pin_bar_bear', clamp(upA * 0.95 + bodyA * 0.2, 0, 1), `pavio superior domina ${Math.round(upA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`)
  }

  // Marubozus / Belt holds / força
  const noUp = upA <= 0.06
  const noDn = dnA <= 0.06
  if (bullA && bodyA >= 0.9) add('marubozu_bull', clamp(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo verde ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`)
  if (bearA && bodyA >= 0.9) add('marubozu_bear', clamp(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo vermelho ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`)
  if (bullA && bodyA >= 0.8 && noUp && !(bodyA >= 0.9 && noDn)) add('closing_marubozu_bull', bodyA, `sem pavio superior e corpo ${Math.round(bodyA * 100)}% do range`)
  if (bearA && bodyA >= 0.8 && noDn && !(bodyA >= 0.9 && noUp)) add('closing_marubozu_bear', bodyA, `sem pavio inferior e corpo ${Math.round(bodyA * 100)}% do range`)
  if (bullA && bodyA >= 0.8 && noDn && !noUp) add('opening_marubozu_bull', bodyA, `sem pavio inferior e corpo ${Math.round(bodyA * 100)}% do range`)
  if (bearA && bodyA >= 0.8 && noUp && !noDn) add('opening_marubozu_bear', bodyA, `sem pavio superior e corpo ${Math.round(bodyA * 100)}% do range`)
  if (bullA && bodyA >= 0.68 && dnA <= 0.05 && upA <= 0.28 && downBefore) add('belt_hold_bull', 0.62 + bodyA * 0.3, `abertura na mínima e corpo ${Math.round(bodyA * 100)}% do range após queda`)
  if (bearA && bodyA >= 0.68 && upA <= 0.05 && dnA <= 0.28 && upBefore) add('belt_hold_bear', 0.62 + bodyA * 0.3, `abertura na máxima e corpo ${Math.round(bodyA * 100)}% do range após alta`)

  // ══════════════════════════ 2 CANDLES ══════════════════════════
  if (b) {
    const bodyB = pctBody(b)
    const bullB = isBull(b)
    const bearB = isBear(b)
    const topB = topOf(b)
    const botB = botOf(b)
    const midB = midOf(b)
    const tol = tolOf(a, b)
    const bodyBabs = absBody(b)
    const bodyAabs = absBody(a)

    // Inside / Outside bar
    if (a.high <= b.high && a.low >= b.low) add('inside_bar', 0.55, `range atual (${formatNum(a.range, 4)}) contido no anterior (${formatNum(b.range, 4)})`, { confirmed: false })
    if (a.high > b.high && a.low < b.low && bodyA <= 0.45) add('outside_bar', 0.5, 'range atual engole o anterior com corpo fraco — volatilidade sem direção')

    // Gaps / janelas
    if (gapUp(b, a) && bullB && bullA) add('rising_window', 0.6 + Math.min(0.3, (a.low - b.high) / Math.max(avgR, 0.0001)), `gap de alta de ${formatNum(a.low - b.high, 4)} entre dois candles verdes`)
    if (gapDown(b, a) && bearB && bearA) add('falling_window', 0.6 + Math.min(0.3, (b.low - a.high) / Math.max(avgR, 0.0001)), `gap de baixa de ${formatNum(b.low - a.high, 4)} entre dois candles vermelhos`)

    // Engolfos
    if (bearB && bullA && a.close >= b.open && a.open <= b.close && bodyAabs > bodyBabs * 1.02) {
      const ratio = clamp(bodyAabs / Math.max(bodyBabs, 0.0001), 1, 3)
      add('bullish_engulfing', 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo verde (${formatNum(bodyAabs, 4)}) engole o corpo vermelho anterior (${formatNum(bodyBabs, 4)})`)
    }
    if (bullB && bearA && a.close <= b.open && a.open >= b.close && bodyAabs > bodyBabs * 1.02) {
      const ratio = clamp(bodyAabs / Math.max(bodyBabs, 0.0001), 1, 3)
      add('bearish_engulfing', 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo vermelho (${formatNum(bodyAabs, 4)}) engole o corpo verde anterior (${formatNum(bodyBabs, 4)})`)
    }

    // Piercing / Dark Cloud
    if (bearB && bodyB >= 0.45 && bullA && a.open < b.close && a.close > midB && a.close < b.open) {
      add('piercing_line', 0.58 + bodyA * 0.25 + clamp((a.close - midB) / Math.max(bodyBabs, 0.0001), 0, 0.3), 'candle verde abre abaixo e fecha acima da metade do corpo vermelho anterior')
    }
    if (bullB && bodyB >= 0.45 && bearA && a.open > b.close && a.close < midB && a.close > b.open) {
      add('dark_cloud_cover', 0.58 + bodyA * 0.25 + clamp((midB - a.close) / Math.max(bodyBabs, 0.0001), 0, 0.3), 'candle vermelho abre acima e fecha abaixo da metade do corpo verde anterior')
    }

    // Haramis
    if (bearB && bodyB >= 0.4 && bullA && topOf(a) <= topB + tol * 0.15 && botOf(a) >= botB - tol * 0.15 && bodyAabs < bodyBabs * 0.92) {
      if (isDojiC(a)) add('bullish_harami_cross', 0.55 + bodyB * 0.25, 'doji contido no corpo vermelho anterior — indecisão que enfraquece a queda', { confirmed: false })
      else add('bullish_harami', 0.5 + bodyB * 0.25, `corpo verde pequeno (${formatNum(bodyAabs, 4)}) contido no corpo vermelho anterior (${formatNum(bodyBabs, 4)})`, { confirmed: false })
      if (a.close < b.open && a.close > b.close) add('homing_pigeon', 0.5 + bodyB * 0.2, 'candle verde contido no corpo do vermelho anterior em contexto de baixa', { confirmed: false })
    }
    if (bullB && bodyB >= 0.4 && bearA && topOf(a) <= topB + tol * 0.15 && botOf(a) >= botB - tol * 0.15 && bodyAabs < bodyBabs * 0.92) {
      if (isDojiC(a)) add('bearish_harami_cross', 0.55 + bodyB * 0.25, 'doji contido no corpo verde anterior — indecisão que enfraquece a alta', { confirmed: false })
      else add('bearish_harami', 0.5 + bodyB * 0.25, `corpo vermelho pequeno (${formatNum(bodyAabs, 4)}) contido no corpo verde anterior (${formatNum(bodyBabs, 4)})`, { confirmed: false })
    }

    // Counterattack lines
    if (bearB && bodyB >= 0.4 && bullA && a.open < b.close && Math.abs(a.close - b.close) <= avgR * 0.14) {
      add('bullish_counterattack', 0.55 + bodyA * 0.2, 'candle verde recupera e fecha na altura do fechamento do vermelho anterior')
    }
    if (bullB && bodyB >= 0.4 && bearA && a.open > b.close && Math.abs(a.close - b.close) <= avgR * 0.14) {
      add('bearish_counterattack', 0.55 + bodyA * 0.2, 'candle vermelho devolve e fecha na altura do fechamento do verde anterior')
    }

    // Tweezers / Matching
    if (bearB && bullA && Math.abs(a.low - b.low) <= tol && b.low <= Math.min(c?.low ?? Infinity, d?.low ?? Infinity)) {
      add('tweezer_bottom', 0.55 + clamp(1 - Math.abs(a.low - b.low) / tol, 0, 0.3), `mínimas praticamente iguais (${formatNum(a.low, 4)} / ${formatNum(b.low, 4)}) em teste de suporte`, { confirmed: false })
    }
    if (bullB && bearA && Math.abs(a.high - b.high) <= tol && b.high >= Math.max(c?.high ?? -Infinity, d?.high ?? -Infinity)) {
      add('tweezer_top', 0.55 + clamp(1 - Math.abs(a.high - b.high) / tol, 0, 0.3), `máximas praticamente iguais (${formatNum(a.high, 4)} / ${formatNum(b.high, 4)}) em teste de resistência`, { confirmed: false })
    }
    if (bearB && bearA && Math.abs(a.close - b.close) <= tol) add('matching_low', 0.5, `dois fechamentos vendedores iguais (${formatNum(a.close, 4)}) — suporte defendido`)
    if (bullB && bullA && Math.abs(a.close - b.close) <= tol) add('matching_high', 0.5, `dois fechamentos compradores iguais (${formatNum(a.close, 4)}) — resistência defendida`)

    // Kickers
    if (bearB && bodyB >= 0.4 && bullA && gapUp(b, a) && a.open >= b.open && bodyA >= 0.5) add('bullish_kicker', 0.72 + bodyA * 0.25, 'gap de abertura em alta após candle vermelho, com candle verde forte')
    if (bullB && bodyB >= 0.4 && bearA && gapDown(b, a) && a.open <= b.open && bodyA >= 0.5) add('bearish_kicker', 0.72 + bodyA * 0.25, 'gap de abertura em baixa após candle verde, com candle vermelho forte')

    // Separating lines / On-neck / In-neck / Thrusting / Above-below stomach
    if (bearB && bullA && Math.abs(a.open - b.open) <= tol && a.close > b.open && bodyA >= 0.5) add('bullish_separating_lines', 0.52 + bodyA * 0.2, 'candle verde abre na abertura do vermelho anterior e fecha acima')
    if (bullB && bearA && Math.abs(a.open - b.open) <= tol && a.close < b.open && bodyA >= 0.5) add('bearish_separating_lines', 0.52 + bodyA * 0.2, 'candle vermelho abre na abertura do verde anterior e fecha abaixo')
    if (bearB && bodyB >= 0.45 && bullA && a.open < b.close && Math.abs(a.close - b.low) <= Math.max(tol, avgR * 0.1)) add('bullish_on_neck', 0.48 + bodyA * 0.2, 'candle verde fecha na mínima do vermelho anterior — suporte de continuação')
    if (bullB && bodyB >= 0.45 && bearA && a.open > b.close && Math.abs(a.close - b.high) <= Math.max(tol, avgR * 0.1)) add('bearish_on_neck', 0.48 + bodyA * 0.2, 'candle vermelho fecha na máxima do verde anterior — resistência de continuação')
    if (bearB && bodyB >= 0.5 && bullA && a.open < b.low && a.close > b.low && a.close < b.close) add('in_neck', 0.48, 'repique verde fecha logo acima da mínima anterior, sem recuperar o corpo vermelho — continuação da queda')
    if (bearB && bodyB >= 0.5 && bullA && a.close > b.close && a.close < midB) add('thrusting', 0.48, 'repique verde fecha dentro do corpo vermelho anterior sem superá-lo — venda tende a retomar')
    if (bearB && bodyB >= 0.5 && bullA && a.open < b.close && a.close > midB && a.close <= b.open) add('above_the_stomach', 0.55, 'candle verde abre abaixo e fecha acima do meio do corpo vermelho anterior')
    if (bullB && bodyB >= 0.5 && bearA && a.open > b.close && a.close < midB && a.close >= b.open) add('below_the_stomach', 0.55, 'candle vermelho abre acima e fecha abaixo do meio do corpo verde anterior')

    // Belt hold pair (2 candles)
    if (bullA && bodyA >= 0.68 && dnA <= 0.05 && bodyB >= 0.4 && bullB && a.close > b.close) add('bullish_belt_hold_pair', 0.55, 'belt hold de alta seguido de continuidade compradora')
  }

  // ══════════════════════════ 3 CANDLES ══════════════════════════
  if (c && b) {
    const bA = pctBody(a); const bB = pctBody(b); const bC = pctBody(c)
    const uA2 = pctUp(a); const uB2 = pctUp(b); const uC2 = pctUp(c)
    const dA2 = pctDn(a); const dB2 = pctDn(b); const dC2 = pctDn(c)
    const bullC = isBull(c); const bearC = isBear(c); const bullB = isBull(b); const bearB = isBear(b)
    const bodyAabs2 = absBody(a); const bodyBabs2 = absBody(b); const bodyCabs = absBody(c)
    const topB2 = topOf(b); const topC = topOf(c); const botB2 = botOf(b); const botC = botOf(c)
    const midC = midOf(c)
    const tol3 = Math.max(a.range, b.range, c.range, 0.0001) * 0.14

    // Morning / Evening Star (+ Doji)
    const middleSmall = bB <= 0.34 && Math.min(b.range, c.range) > 0
    if (bearC && bC >= 0.48 && middleSmall && topB2 <= topC + tol3 && bullA && bA >= 0.45 && a.close > midC) {
      const strength = 0.58 + clamp((a.close - midC) / Math.max(bodyCabs, 0.0001), 0, 0.3) + (isDojiC(b) ? 0.06 : 0)
      if (isDojiC(b)) add('morning_doji_star', strength, 'vermelho longo + Doji + verde longo fechando acima do meio do primeiro corpo')
      add('morning_star', strength, 'vermelho longo + corpo pequeno + verde forte fechando acima da metade do primeiro corpo')
    }
    if (bullC && bC >= 0.48 && middleSmall && botB2 >= botC - tol3 && bearA && bA >= 0.45 && a.close < midC) {
      const strength = 0.58 + clamp((midC - a.close) / Math.max(bodyCabs, 0.0001), 0, 0.3) + (isDojiC(b) ? 0.06 : 0)
      if (isDojiC(b)) add('evening_doji_star', strength, 'verde longo + Doji + vermelho longo fechando abaixo do meio do primeiro corpo')
      add('evening_star', strength, 'verde longo + corpo pequeno + vermelho forte fechando abaixo da metade do primeiro corpo')
    }

    // Abandoned Baby
    if (bearC && bC >= 0.4 && isDojiC(b) && gapDown(c, b) && gapUp(b, a) && bullA && bA >= 0.4) {
      add('abandoned_baby_bull', 0.85, 'Doji isolado por gaps de baixa e alta entre um vermelho longo e um verde forte')
    }
    if (bullC && bC >= 0.4 && isDojiC(b) && gapUp(c, b) && gapDown(b, a) && bearA && bA >= 0.4) {
      add('abandoned_baby_bear', 0.85, 'Doji isolado por gaps de alta e baixa entre um verde longo e um vermelho forte')
    }

    // Three White Soldiers / Three Black Crows
    if (bullC && bullB && bullA && bC >= 0.45 && bB >= 0.45 && bA >= 0.45 && b.close > c.close && a.close > b.close && topB2 >= topC - tol3 && topOf(a) >= topB2 - tol3) {
      const smallWicks = uC2 <= 0.32 && uB2 <= 0.32 && uA2 <= 0.32
      add('three_white_soldiers', 0.62 + (smallWicks ? 0.2 : 0) + clamp((a.close - c.open) / Math.max(avgR, 0.0001) * 0.04, 0, 0.15), `três candles verdes consecutivos com fechamentos ascendentes (${formatNum(c.close, 4)} → ${formatNum(b.close, 4)} → ${formatNum(a.close, 4)})${smallWicks ? ' e pavios superiores curtos' : ''}`)
    }
    if (bearC && bearB && bearA && bC >= 0.45 && bB >= 0.45 && bA >= 0.45 && b.close < c.close && a.close < b.close && botB2 <= botC + tol3 && botOf(a) <= botB2 + tol3) {
      const smallWicks = dC2 <= 0.32 && dB2 <= 0.32 && dA2 <= 0.32
      add('three_black_crows', 0.62 + (smallWicks ? 0.2 : 0) + clamp((c.open - a.close) / Math.max(avgR, 0.0001) * 0.04, 0, 0.15), `três candles vermelhos consecutivos com fechamentos descendentes (${formatNum(c.close, 4)} → ${formatNum(b.close, 4)} → ${formatNum(a.close, 4)})${smallWicks ? ' e pavios inferiores curtos' : ''}`)
    }

    // Three Inside / Three Outside
    const haramiBull3 = bearC && bC >= 0.4 && bullB && topB2 <= topC + tol3 && botB2 >= botC - tol3 && bodyBabs2 < bodyCabs * 0.95
    if (haramiBull3 && bullA && a.close > Math.max(c.open, c.close)) add('three_inside_up', 0.68, 'harami de alta confirmado por terceiro candle verde que fecha acima do primeiro')
    const haramiBear3 = bullC && bC >= 0.4 && bearB && topB2 <= topC + tol3 && botB2 >= botC - tol3 && bodyBabs2 < bodyCabs * 0.95
    if (haramiBear3 && bearA && a.close < Math.min(c.open, c.close)) add('three_inside_down', 0.68, 'harami de baixa confirmado por terceiro candle vermelho que fecha abaixo do primeiro')
    const engBull3 = bearC && bullB && b.close >= c.open && b.open <= c.close && bodyBabs2 > bodyCabs * 1.02
    if (engBull3 && bullA && a.close > b.close) add('three_outside_up', 0.67, 'engolfo de alta confirmado por terceiro candle verde que fecha acima do segundo')
    const engBear3 = bullC && bearB && b.close <= c.open && b.open >= c.close && bodyBabs2 > bodyCabs * 1.02
    if (engBear3 && bearA && a.close < b.close) add('three_outside_down', 0.67, 'engolfo de baixa confirmado por terceiro candle vermelho que fecha abaixo do segundo')

    // Tri-Star
    if (isDojiC(c) && isDojiC(b) && isDojiC(a)) {
      if (b.high < c.low && b.high < a.low) add('bullish_tri_star', 0.68, 'três Dojis consecutivos com o do meio em gap de baixa — exaustão vendedora')
      if (b.low > c.high && b.low > a.high) add('bearish_tri_star', 0.68, 'três Dojis consecutivos com o do meio em gap de alta — exaustão compradora')
    }

    // Stick Sandwich
    if (bearC && bullB && bearA && Math.abs(c.close - a.close) <= tol3 && b.close > c.close && a.high < b.high) {
      add('stick_sandwich', 0.62, `dois fechamentos vermelhos iguais (${formatNum(c.close, 4)} / ${formatNum(a.close, 4)}) com candle verde entre eles — suporte duplo`)
    }

    // Tasuki Gaps
    if (bullC && bullB && gapUp(c, b) && bearA && a.open < b.close && a.open > b.open && a.close < b.open && a.close > topC) {
      add('bullish_tasuki_gap', 0.62, 'gap de alta entre dois verdes seguido de vermelho que fecha dentro do gap sem fechá-lo — continuação')
    }
    if (bearC && bearB && gapDown(c, b) && bullA && a.open > b.close && a.open < b.open && a.close > b.open && a.close < botC) {
      add('bearish_tasuki_gap', 0.62, 'gap de baixa entre dois vermelhos seguido de verde que fecha dentro do gap sem fechá-lo — continuação')
    }

    // Unique Three-River Bottom
    if (bearC && bC >= 0.4 && bearB && bB <= 0.5 && b.low < c.low && botB2 < botC && bullA && a.close < b.open && a.close > b.close && a.high < b.high) {
      add('unique_three_river_bottom', 0.62, 'vermelho longo + pequeno vermelho com mínima menor + verde pequeno contido no segundo — exaustão vendedora')
    }

    // Upside Gap Two Crows / Downside Gap Two Rabbits
    if (bullC && bC >= 0.45 && gapUp(c, b) && bearB && bearA && a.close < b.close && a.close > c.close) {
      add('upside_gap_two_crows', 0.58, 'verde longo em gap + dois vermelhos pequenos com o segundo fechando abaixo do primeiro — topo')
    }
    if (bearC && bC >= 0.45 && gapDown(c, b) && bullB && bullA && a.close < c.close) {
      add('downside_gap_two_rabbits', 0.5, 'sequência de dois verdes pequenos em gap de baixa após queda — desaceleração vendedora')
    }

    // Three Stars in the South
    if (bearC && bearB && bearA && b.low < c.low && a.low < b.low && c.range > b.range * 1.05 && b.range > a.range * 1.05 && bA <= 0.32) {
      add('three_stars_in_the_south', 0.62, 'três vermelhos com ranges decrescentes e mínimas menores; último corpo pequeno — exaustão vendedora')
    }

    // Deliberation (alerta de reversão de alta)
    if (bullC && bullB && bullA && bC >= 0.5 && bB >= 0.5 && bA <= 0.22 && a.range < b.range * 0.82 && a.close > b.close && b.close > c.close) {
      add('deliberation', 0.58, 'dois verdes fortes seguidos de verde pequeno com range menor — perda de força compradora')
    }

    // Advance Block
    if (bullC && bullB && bullA && bC >= 0.45 && bB >= 0.35 && b.close > c.close && a.close > b.close && bodyCabs > bodyBabs2 && bodyBabs2 > bodyAabs2 && (uA2 > uB2 || uA2 >= 0.25)) {
      add('advance_block', 0.62, 'três verdes com corpos decrescentes e pavios superiores crescentes — perda de força compradora')
    }

    // Side-by-side white lines em gap
    if (bullC && bullB && gapUp(c, b) && bullA && Math.abs(a.open - b.open) <= tol3 && a.close > b.close) {
      add('upside_gap_side_by_side_white', 0.6, 'dois verdes de tamanho similar lado a lado após gap de alta — continuação')
    }
    if (bearC && gapDown(c, b) && bullB && bullA && Math.abs(a.open - b.open) <= tol3) {
      add('downside_gap_side_by_side_white', 0.52, 'dois verdes pequenos lado a lado dentro de gap de baixa — repique fraco, continuação da queda')
    }
  }

  // ══════════════════════════ 4+ CANDLES ══════════════════════════
  if (d && c && b) {
    const bD = pctBody(d)
    const bullD = isBull(d); const bearD = isBear(d); const bullC4 = isBull(c); const bearC4 = isBear(c); const bullB4 = isBull(b); const bearB4 = isBear(b)
    const bodyCabs4 = absBody(c); const bodyBabs4 = absBody(b); const bodyAabs4 = absBody(a)
    const tol4 = Math.max(a.range, b.range, c.range, d.range, 0.0001) * 0.14

    // Hikkake (precisa de d,c,b,a)
    if (c.high <= d.high && c.low >= d.low) {
      if (b.low < c.low && bullA && a.close > c.high) add('hikkake_bull', 0.64, 'inside bar seguida de falso rompimento para baixo e recuperação acima da máxima interna — armadilha de venda')
      if (b.high > c.high && bearA && a.close < c.low) add('hikkake_bear', 0.64, 'inside bar seguida de falso rompimento para cima e perda da mínima interna — armadilha de compra')
    }

    // Last Engulfing
    if (bearC4 && pctBody(c) >= 0.45 && bullB4 && bodyBabs4 < bodyCabs4 * 0.7 && bullA && a.close > b.open && a.open <= b.open && bodyAabs4 > bodyBabs4 * 1.05 && a.close < c.open) {
      add('last_engulfing_bull', 0.6, 'vermelho longo + verde pequeno + verde que engole o pequeno (último engolfo) — reversão de fundo')
    }
    if (bullC4 && pctBody(c) >= 0.45 && bearB4 && bodyBabs4 < bodyCabs4 * 0.7 && bearA && a.close < b.open && a.open >= b.open && bodyAabs4 > bodyBabs4 * 1.05 && a.close > c.open) {
      add('last_engulfing_bear', 0.6, 'verde longo + vermelho pequeno + vermelho que engole o pequeno (último engolfo) — reversão de topo')
    }

    // Three-Line Strike
    if (bearC4 && bearB4 && isBear(d) && b.close < c.close && c.close < d.close && bullA && a.open <= c.close && a.close >= d.open) {
      add('bullish_three_line_strike', 0.72, 'três vermelhos consecutivos com fechamentos menores e quarto verde que engole os três — retomada compradora')
    }
    if (bullC4 && bullB4 && isBull(d) && b.close > c.close && c.close > d.close && bearA && a.open >= c.close && a.close <= d.open) {
      add('bearish_three_line_strike', 0.72, 'três verdes consecutivos com fechamentos maiores e quarto vermelho que engole os três — retomada vendedora')
    }

    // Tower Top / Bottom
    if (bullD && bD >= 0.5 && pctBody(c) <= 0.36 && pctBody(b) <= 0.36 && bearA && pctBody(a) >= 0.5 && a.close < midOf(d)) {
      add('tower_top', 0.68, 'verde longo + candles pequenos de consolidação no topo + vermelho longo — reversão de topo')
    }
    if (bearD && bD >= 0.5 && pctBody(c) <= 0.36 && pctBody(b) <= 0.36 && bullA && pctBody(a) >= 0.5 && a.close > midOf(d)) {
      add('tower_bottom', 0.68, 'vermelho longo + candles pequenos de consolidação no fundo + verde longo — reversão de fundo')
    }

    // Concealing Baby Swallow
    if (bearD && bearC4 && bearB4 && b.high >= c.high && b.low <= c.low && bullA && a.close > b.close && a.close < b.open && a.high < b.high) {
      add('concealing_baby_swallow', 0.6, 'sequência vendedora com absorção do candle anterior e verde de recuperação dentro do corpo — exaustão')
    }

    // Island reversals (gap antes e depois do bloco)
    if (gapDown(d, c) && gapUp(b, a)) add('island_reversal_bull', 0.68, 'ilha de fundo isolada por gap de baixa na entrada e gap de alta na saída — reversão de alta')
    if (gapUp(d, c) && gapDown(b, a)) add('island_reversal_bear', 0.68, 'ilha de topo isolada por gap de alta na entrada e gap de baixa na saída — reversão de baixa')
  }

  // Padrões de 5+ candles
  if (candles.length >= 5) {
    const e = candles[candles.length - 5]
    const bE = pctBody(e); const bullE = isBull(e); const bearE = isBear(e)
    const tol5 = Math.max(a.range, b.range, c.range, d?.range ?? 0, e.range, 0.0001) * 0.16
    const midA = [b, c, d].filter(Boolean) as Candle[]

    // Rising / Falling Three Methods
    if (bullE && bE >= 0.52 && bullA && pctBody(a) >= 0.45 && a.close > e.close &&
      midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.high + tol5 && x.low >= e.low - tol5) &&
      midA.filter((x) => isBear(x)).length >= 2) {
      add('rising_three_methods', 0.7, 'verde longo + três pequenos candles de correção dentro do range + verde que fecha acima do primeiro — continuação de alta')
    }
    if (bearE && bE >= 0.52 && bearA && pctBody(a) >= 0.45 && a.close < e.close &&
      midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.high + tol5 && x.low >= e.low - tol5) &&
      midA.filter((x) => isBull(x)).length >= 2) {
      add('falling_three_methods', 0.7, 'vermelho longo + três pequenos candles de correção dentro do range + vermelho que fecha abaixo do primeiro — continuação de baixa')
    }

    // Mat Hold
    if (bullE && bE >= 0.5 && bullA && a.close > e.high && pctBody(a) >= 0.4 &&
      midA.every((x) => pctBody(x) <= 0.45 && x.low >= e.open - tol5) &&
      b.low >= e.close - e.range * 0.35 && midA.filter((x) => isBear(x)).length >= 2) {
      add('bullish_mat_hold', 0.68, 'verde longo + pequenos recuos contidos acima da abertura + verde forte que supera o topo — continuação')
    }
    if (bearE && bE >= 0.5 && bearA && a.close < e.low && pctBody(a) >= 0.4 &&
      midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.open + tol5) &&
      b.high <= e.close + e.range * 0.35 && midA.filter((x) => isBull(x)).length >= 2) {
      add('bearish_mat_hold', 0.68, 'vermelho longo + pequenos repiques contidos abaixo da abertura + vermelho forte que rompe o fundo — continuação')
    }

    // Ladder Bottom / Top
    if (candles.length >= 5 && d && c && b) {
      const e2 = candles[candles.length - 5]
      const allBears = isBear(e2) && isBear(d) && isBear(c) && isBear(b)
      if (allBears && d.low < e2.low && c.low < d.low && b.low < c.low && pctUp(b) >= 0.18 && bullA && a.open > b.close && a.close > b.open) {
        add('ladder_bottom', 0.7, 'quatro vermelhos com mínimas decrescentes (último com pavio superior) + verde que fecha acima da abertura do anterior — reversão')
      }
      const allBulls = isBull(e2) && isBull(d) && isBull(c) && isBull(b)
      if (allBulls && d.high > e2.high && c.high > d.high && b.high > c.high && pctDn(b) >= 0.18 && bearA && a.open < b.close && a.close < b.open) {
        add('ladder_top', 0.7, 'quatro verdes com máximas ascendentes (último com pavio inferior) + vermelho que fecha abaixo da abertura do anterior — reversão')
      }
    }

    // Breakaway (com gap)
    if (candles.length >= 5) {
      const e3 = candles[candles.length - 5]
      if (isBear(e3) && pctBody(e3) >= 0.48 && gapDown(e3, d!) && bullA && pctBody(a) >= 0.45 && a.close > d!.high && d!.close < e3.low) {
        add('bullish_breakaway', 0.66, 'vermelho longo + gap de baixa + três pequenos candles + verde forte que fecha o gap — reversão de fundo')
      }
      if (isBull(e3) && pctBody(e3) >= 0.48 && gapUp(e3, d!) && bearA && pctBody(a) >= 0.45 && a.close < d!.low && d!.close > e3.high) {
        add('bearish_breakaway', 0.66, 'verde longo + gap de alta + três pequenos candles + vermelho forte que fecha o gap — reversão de topo')
      }
    }
  }

  // Padrões de 7 candles (arcos)
  if (candles.length >= 7) {
    const cluster = candles.slice(-7, -1)
    const smallCount = cluster.filter((x) => pctBody(x) <= 0.4).length
    if (smallCount >= 5 && bearA && pctBody(a) >= 0.35 && a.close < Math.min(...cluster.map((x) => x.low))) {
      add('dumpling_top', 0.64, 'sequência de candles pequenos formando arco no topo seguida de quebra vendedora — reversão de topo')
    }
    if (smallCount >= 5 && bullA && pctBody(a) >= 0.35 && a.close > Math.max(...cluster.map((x) => x.high))) {
      add('frying_pan_bottom', 0.64, 'sequência de candles pequenos formando arco no fundo seguida de rompimento comprador — reversão de fundo')
    }
  }


  // Deduplica por id (mantém maior score) e ordena.
  const best = new Map<string, EncyclopediaPatternMatch>()
  for (let i = 0; i < cands.length; i++) {
    const m = finalize(cands[i], candles, n - 1, ctx)
    if (!m) continue
    const prev = best.get(m.id)
    if (!prev || m.score > prev.score) best.set(m.id, m)
  }
  return [...best.values()].sort((x, y) => y.score - x.score || x.name.localeCompare(y.name))
}

/** Resumo compacto (para logs, relatório e testes). */
export function summarizeEncyclopediaMatches(matches: EncyclopediaPatternMatch[], limit = 5): string {
  if (matches.length === 0) return 'nenhum padrão da enciclopédia'
  return matches.slice(0, limit).map((m) => `${m.namePt} (${m.direction}, ${m.quality}, score ${formatNum(m.score, 2)}, ${m.confirmed ? 'confirmado' : 'provisório'})`).join('; ')
}
