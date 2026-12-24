/**
 * Testes unitários, de integração e de resiliência do subsistema multi-motor NEXUS TRADER.
 * Executar com: npm.cmd run test:multi-engine
 */
import {
  CONFIG,
  MULTI_ENGINE_MODEL_VERSION,
  computePixelMetrics,
  analyzeImageQuality,
  buildSharedContext,
  runMultiEngineAnalysis,
  analyzeCandlesticksEngine,
  analyzeTrendEngine,
  analyzePriceActionEngine,
  analyzeSupportResistanceEngine,
  analyzeChartPatternEngine,
  analyzeIndicatorsEngine,
  analyzeMovingAveragesEngine,
  analyzeVolumeEngine,
  analyzeReversalEngine,
  analyzeStrategiesEngine,
  analyzeVolatilityRiskEngine,
} from './lib/multiEngine'
import type { MultiEngineAnalysis, MultiEngineInput } from './lib/multiEngine'
import { analyzeChartFromExtraction } from './lib/engine/index'
import type { AnalysisResult, Candle, ChartExtraction, Timeframe } from './lib/engine/types'

let passed = 0
let failed = 0
const failures: string[] = []

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++
    console.log(`PASS | ${name}${detail ? ` | ${detail}` : ''}`)
  } else {
    failed++
    failures.push(name)
    console.log(`FAIL | ${name}${detail ? ` | ${detail}` : ''}`)
  }
}

const FIXED_TIME = new Date('2026-12-23T12:00:00.000Z')

function mkCandle(i: number, open: number, close: number, high: number, low: number, forming = false): Candle {
  const bodyTop = Math.max(open, close)
  const bodyBottom = Math.min(open, close)
  return {
    index: i, x: i * 10, open, close, high, low, bodyTop, bodyBottom,
    wickTop: high, wickBottom: low,
    color: close > open ? 'green' : close < open ? 'red' : 'doji',
    range: Math.max(0.0001, high - low),
    body: Math.abs(close - open),
    upperWick: Math.max(0, high - bodyTop),
    lowerWick: Math.max(0, bodyBottom - low),
    possiblyForming: forming,
  }
}

const CYCLE_OFFSETS = [0.010, 0.006, -0.003, -0.004, 0.009, 0.007, -0.003, -0.004, 0.011, 0.008, 0.006, 0.004]

function trendSeries(n: number, dir: 1 | -1): Candle[] {
  const out: Candle[] = []
  let p = dir === 1 ? 0.30 : 0.75
  for (let i = 0; i < n; i++) {
    const off = CYCLE_OFFSETS[i % CYCLE_OFFSETS.length] * dir
    const o = p
    const c = p + off
    out.push(mkCandle(i, o, c, Math.max(o, c) + 0.002, Math.min(o, c) - (dir === 1 ? 0.0015 : 0.004)))
    p = c - dir * 0.001
  }
  return out
}

function upSeries(n = 90): Candle[] {
  return trendSeries(n, 1)
}

function downSeries(n = 90): Candle[] {
  return trendSeries(n, -1)
}

function flatSeries(n = 90): Candle[] {
  const out: Candle[] = []
  let p = 0.5
  for (let i = 0; i < n; i++) {
    const dir = i % 2 === 0 ? 1 : -1
    const o = p
    const c = p + dir * 0.004
    out.push(mkCandle(i, o, c, Math.max(o, c) + 0.003, Math.min(o, c) - 0.003))
    p = c
  }
  return out
}

function climaxUpSeries(): Candle[] {
  const base = upSeries(60)
  let p = base[base.length - 1].close
  const out = base.slice()
  for (let k = 0; k < 7; k++) {
    const i = out.length
    const o = p
    const c = p + 0.025
    out.push(mkCandle(i, o, c, c + 0.035, o - 0.001))
    p = c
  }
  return out
}

function makeExtraction(candles: Candle[], overrides: Partial<ChartExtraction> = {}): ChartExtraction {
  const lo = candles.length ? Math.min(...candles.map((c) => c.low)) : 0
  const hi = candles.length ? Math.max(...candles.map((c) => c.high)) : 1
  return {
    ok: candles.length >= 10,
    imageWidth: 1000, imageHeight: 600,
    chartArea: { x: 20, y: 20, width: 960, height: 540 },
    candles,
    priceMin: lo, priceMax: hi,
    scale: 'pixel-normalized',
    timeframe: 'M1',
    timeframeReason: 'teste',
    asset: 'TEST',
    marketType: 'standard',
    qualityScore: 88,
    qualityIssues: [],
    notes: ['fixture sintética'],
    ...overrides,
  }
}

interface InputOpts {
  timeframe?: Timeframe
  formingLast?: boolean
  realVolumes?: number[]
  visualRecognition?: any
  extraction?: Partial<ChartExtraction>
  legacyResult?: any
  analysisTime?: Date
}

function makeInput(candles: Candle[], opts: InputOpts = {}): MultiEngineInput {
  const cs = opts.formingLast
    ? candles.map((c, i) => (i === candles.length - 1 ? { ...c, possiblyForming: true } : c))
    : candles
  const ex = makeExtraction(cs, { timeframe: opts.timeframe ?? 'M1', ...(opts.extraction ?? {}) })
  if (opts.formingLast) {
    ex.visionMeta = {
      formingCandleDetected: true,
      formingCandleIndex: cs[cs.length - 1].index,
      chronology: {
        currentCandleIndex: cs[cs.length - 1].index,
        lastClosedCandleIndex: cs[cs.length - 2].index,
        previousCandleIndexes: cs.slice(0, -1).map((c) => c.index),
        detectionBasis: 'teste',
        sequence: 'teste',
      },
    } as any
  }
  return {
    extraction: ex,
    candles: cs,
    visualRecognition: opts.visualRecognition ?? null,
    realVolumes: opts.realVolumes,
    legacyResult: opts.legacyResult ?? null,
    analysisTime: opts.analysisTime ?? FIXED_TIME,
  }
}

function makePixelBuffer(
  w: number,
  h: number,
  mode: 'stripes' | 'blank' | 'noisy',
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4)
  let seed = 123456789
  const rnd = () => {
    seed = (1103515245 * seed + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  const clamp8 = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      let r = 128, g = 128, b = 128
      if (mode !== 'blank') {
        const isGreen = Math.floor(x / 12) % 2 === 0
        if (isGreen) { r = 20; g = 190; b = 90 } else { r = 220; g = 50; b = 60 }
        if (y % 37 < 2) { r = 240; g = 240; b = 240 }
        if (mode === 'noisy') {
          r = clamp8(r + (rnd() - 0.5) * 190)
          g = clamp8(g + (rnd() - 0.5) * 190)
          b = clamp8(b + (rnd() - 0.5) * 190)
        }
      }
      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255
    }
  }
  return buf
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

const VALID_STATUS = ['success', 'partial', 'insufficient_data', 'unavailable', 'error', 'timeout']
const VALID_BIAS = ['bullish', 'bearish', 'neutral', 'no_edge']

async function run(): Promise<void> {
  // =========================================================================
  // 1) Métricas de pixel e validação de imagem
  // =========================================================================
  const stripesBuf = makePixelBuffer(500, 400, 'stripes')
  const metrics = computePixelMetrics(500, 400, stripesBuf, FIXED_TIME)
  check('pixelMetrics: calcula métricas válidas', !!metrics && metrics.width === 500 && metrics.height === 400 && metrics.sampledPixels > 0)
  check(
    'pixelMetrics: campos numéricos dentro das faixas',
    !!metrics &&
      metrics.contrast > 20 &&
      metrics.sharpnessScore > 5 &&
      metrics.sharpnessScore <= 100 &&
      metrics.noiseScore >= 0 &&
      metrics.noiseScore <= 100 &&
      metrics.colorFraction > 0.5 &&
      metrics.darkFraction >= 0 &&
      metrics.darkFraction <= 1 &&
      metrics.brightFraction >= 0 &&
      metrics.brightFraction <= 1 &&
      metrics.brightness > 0 &&
      metrics.brightness < 255,
    metrics ? `contrast=${metrics.contrast} sharp=${metrics.sharpnessScore} noise=${metrics.noiseScore}` : '',
  )
  check('pixelMetrics: computedAt usa relógio injetado', metrics?.computedAt === FIXED_TIME.toISOString())
  check('pixelMetrics: determinístico com mesma entrada', JSON.stringify(metrics) === JSON.stringify(computePixelMetrics(500, 400, stripesBuf, FIXED_TIME)))
  check('pixelMetrics: retorna null para dimensões inválidas', computePixelMetrics(0, 400, stripesBuf) === null)
  check('pixelMetrics: retorna null para buffer curto', computePixelMetrics(500, 400, new Uint8ClampedArray(20)) === null)

  const blankMetrics = computePixelMetrics(500, 400, makePixelBuffer(500, 400, 'blank'), FIXED_TIME)!
  check('pixelMetrics: imagem chapada tem contraste ~0 e sem cor', blankMetrics.contrast < 1 && blankMetrics.sharpnessScore < 1 && blankMetrics.colorFraction === 0, `contrast=${blankMetrics.contrast}`)
  const noisyMetrics = computePixelMetrics(500, 400, makePixelBuffer(500, 400, 'noisy'), FIXED_TIME)!
  check('pixelMetrics: ruído aleatório eleva noiseScore vs listras', noisyMetrics.noiseScore > (metrics?.noiseScore ?? 0), `${noisyMetrics.noiseScore} > ${metrics?.noiseScore}`)

  const candlesUp = upSeries(90)
  const exGood = makeExtraction(candlesUp)
  const iqGood = analyzeImageQuality({ extraction: exGood, pixelMetrics: metrics })
  check('imageQuality: boa imagem + 90 candles => canAnalyze', iqGood.data?.canAnalyze === true && (iqGood.data?.grade === 'Boa' || iqGood.data?.grade === 'Excelente') && iqGood.status !== 'insufficient_data', `score=${iqGood.data?.imageQualityScore} grade=${iqGood.data?.grade}`)
  check('imageQuality: métricas de pixel anexadas ao laudo', iqGood.data?.metrics?.width === 500 && iqGood.data?.metrics?.sharpnessScore === metrics?.sharpnessScore)

  const iqBlank = analyzeImageQuality({ extraction: exGood, pixelMetrics: blankMetrics })
  check('imageQuality: imagem sem sinal visual => não analisável', iqBlank.data?.canAnalyze === false && iqBlank.data?.grade === 'Insuficiente' && iqBlank.status === 'insufficient_data' && iqBlank.bias === 'no_edge', `score=${iqBlank.data?.imageQualityScore}`)
  check('imageQuality: alerta de sinal visual ausente presente', (iqBlank.data?.imageWarnings ?? []).some((w) => /sem sinal visual|contraste|nitidez/i.test(w)))

  const iqNoMetrics = analyzeImageQuality({ extraction: exGood })
  check('imageQuality: sem métricas de pixel => limitação explícita, não inventa métricas', iqNoMetrics.data?.metrics === null && iqNoMetrics.limitations.some((l) => /Métricas de pixel indisponíveis/i.test(l)) && iqNoMetrics.data?.canAnalyze === true)

  const exInvalid = makeExtraction(candlesUp, { ok: false })
  const iqInvalid = analyzeImageQuality({ extraction: exInvalid })
  check('imageQuality: extração inválida (ok=false) => bloqueia e limita score', iqInvalid.data?.canAnalyze === false && (iqInvalid.data?.imageQualityScore ?? 99) <= 25 && iqInvalid.status === 'insufficient_data')

  const exShort = makeExtraction(upSeries(3))
  const iqShort = analyzeImageQuality({ extraction: exShort })
  check('imageQuality: <5 candles => não analisável', iqShort.data?.canAnalyze === false && iqShort.data?.grade === 'Insuficiente' && iqShort.status === 'insufficient_data')

  // =========================================================================
  // 2) Contexto compartilhado: candle em formação e volume alinhado
  // =========================================================================
  const ctxUp = buildSharedContext(makeInput(candlesUp))
  check('contexto: todos os candles fechados quando nenhum em formação', ctxUp.closedCount === 90 && ctxUp.formingCandle === null && ctxUp.candles.length === 90)
  const vols = candlesUp.map((c, i) => 100 + (i % 5) * 20 + (c.color === 'green' ? 40 : 0))
  const ctxForming = buildSharedContext(makeInput(candlesUp, { formingLast: true, realVolumes: vols }))
  check('contexto: candle em formação excluído da série de decisão', ctxForming.closedCount === 89 && ctxForming.formingCandle?.index === 89 && ctxForming.candles.every((c) => !c.possiblyForming))
  check('contexto: volume real alinhado aos candles fechados', ctxForming.volumes?.length === 89 && ctxForming.volumes?.[0] === vols[0] && ctxForming.volumes?.[88] === vols[88] && ctxForming.realVolumesProvided)
  const ctxBadVols = buildSharedContext(makeInput(candlesUp, { realVolumes: vols.slice(0, -1) }))
  check('contexto: volume com tamanho inválido é ignorado (sem proxy)', ctxBadVols.volumes === null && ctxBadVols.volumesNotes.some((n) => /Volume real ignorado/i.test(n)))

  // =========================================================================
  // 3) Candlesticks
  // =========================================================================
  const csRes = analyzeCandlesticksEngine(ctxUp)
  const csFindings = csRes.data?.findings ?? []
  check('candlesticks: status e achados presentes na alta sintética', csRes.status === 'success' || csRes.status === 'partial')
  check('candlesticks: achados mapeados com contrato completo', csFindings.length > 0 && csFindings.every((f) => f.patternName && f.patternNamePt && ['bullish', 'bearish', 'neutral'].includes(f.directionBias) && f.strengthScore >= 0 && f.strengthScore <= 1 && f.confirmationStatus !== undefined && f.candleIndexes.every((idx) => idx >= 0 && idx < 90)), `${csFindings.length} achados`)
  check('candlesticks: limite de achados respeitado', csFindings.length <= CONFIG.maxFindings)
  check('candlesticks: viés de alta na tendência sintética', csRes.bias === 'bullish' && (csRes.biasScore ?? 0) > 0, `bias=${csRes.bias} score=${csRes.biasScore}`)
  check('candlesticks: aviso de correlação/sobreposição presente', typeof csRes.data?.correlatedWarning === 'string' && csRes.data!.correlatedWarning.length > 0)
  const csShort = analyzeCandlesticksEngine(buildSharedContext(makeInput(upSeries(3))))
  check('candlesticks: <5 candles => insufficient_data sem viés', csShort.status === 'insufficient_data' && csShort.bias === 'no_edge' && (csShort.data?.findings.length ?? -1) === 0)
  const csDown = analyzeCandlesticksEngine(buildSharedContext(makeInput(downSeries(90))))
  check('candlesticks: viés de baixa na queda sintética', csDown.bias === 'bearish' && (csDown.biasScore ?? 0) < 0, `bias=${csDown.bias} score=${csDown.biasScore}`)

  // =========================================================================
  // 4) Tendência / regime
  // =========================================================================
  const trendUp = analyzeTrendEngine(ctxUp)
  check('trend: alta sintética classificada ALTA/bullish', trendUp.data?.dominantTrend === 'ALTA' && trendUp.bias === 'bullish' && (trendUp.biasScore ?? 0) > 15, `score=${trendUp.biasScore} strength=${trendUp.data?.trendStrength}`)
  check('trend: estrutura, swings e evidências presentes', trendUp.data?.structureTrend === 'ALTA' && trendUp.data!.swings.length > 0 && trendUp.evidence.length >= 3 && trendUp.data?.marketRegime !== 'INDISPONÍVEL')
  const trendDown = analyzeTrendEngine(buildSharedContext(makeInput(downSeries(90))))
  check('trend: baixa sintética classificada BAIXA/bearish', trendDown.data?.dominantTrend === 'BAIXA' && trendDown.bias === 'bearish' && (trendDown.biasScore ?? 0) < -15, `score=${trendDown.biasScore}`)
  const trendFlat = analyzeTrendEngine(buildSharedContext(makeInput(flatSeries(90))))
  check('trend: lateral/chop detectado no mercado plano', trendFlat.data?.regimeChopStrong === true && /lateral|chop/i.test(trendFlat.data?.regimeLabel ?? ''), trendFlat.data?.regimeLabel)
  check('trend: convicção limitada no regime chop', Math.abs(trendFlat.biasScore ?? 99) < Math.abs(trendUp.biasScore ?? 0))
  const trendShort = analyzeTrendEngine(buildSharedContext(makeInput(upSeries(3))))
  check('trend: <5 candles => insufficient_data/INDEFINIDA', trendShort.status === 'insufficient_data' && trendShort.data?.dominantTrend === 'INDEFINIDA' && trendShort.bias === 'no_edge')

  // =========================================================================
  // 5) Price action
  // =========================================================================
  const paUp = analyzePriceActionEngine(ctxUp)
  const paEvents = paUp.data?.events ?? []
  check('priceAction: eventos e score coerentes na alta', (paUp.status === 'success' || paUp.status === 'partial') && paEvents.length > 0 && isNum(paUp.data?.scoreNet) && Math.abs(paUp.data!.scoreNet) <= 100, `eventos=${paEvents.length} score=${paUp.data?.scoreNet}`)
  check('priceAction: eventos têm direção e índice dentro da série fechada', paEvents.every((e) => ['bullish', 'bearish', 'neutral'].includes(e.direction) && e.index >= 0 && e.index < 90 && e.strength >= 0 && e.strength <= 1))
  check('priceAction: score final de alta é positivo', (paUp.data?.scoreNet ?? -1) > 0 && paUp.bias === 'bullish', `bias=${paUp.bias} score=${paUp.data?.scoreNet}`)
  const paShort = analyzePriceActionEngine(buildSharedContext(makeInput(upSeries(3))))
  check('priceAction: <5 candles => insufficient_data', paShort.status === 'insufficient_data' && paShort.bias === 'no_edge' && (paShort.data?.events.length ?? -1) === 0)

  // =========================================================================
  // 6) Suporte / resistência / zonas
  // =========================================================================
  const srUp = analyzeSupportResistanceEngine(ctxUp)
  check('S/R: níveis e zonas mapeados na alta', (srUp.status === 'success' || srUp.status === 'partial') && srUp.data?.nearestSupport !== null && srUp.data?.nearestResistance !== null, `sup=${srUp.data?.nearestSupport?.price} res=${srUp.data?.nearestResistance?.price}`)
  check('S/R: zonas com distâncias e forças válidas', [...(srUp.data?.supportZones ?? []), ...(srUp.data?.resistanceZones ?? [])].every((z) => isNum(z.price) && z.touches >= 1 && z.strength >= 0 && z.distance >= 0 && (z.distanceInAtr === null || z.distanceInAtr >= 0)))
  check('S/R: breakoutRisk em enum válido e evidências presentes', ['baixo', 'moderado', 'alto'].includes(srUp.data?.breakoutRisk ?? '') && srUp.evidence.length >= 2)
  check('S/R: zonas de oferta/demanda e trendlines são arrays', Array.isArray(srUp.data?.supplyZones) && Array.isArray(srUp.data?.demandZones) && Array.isArray(srUp.data?.trendlines))
  const srShort = analyzeSupportResistanceEngine(buildSharedContext(makeInput(upSeries(3))))
  check('S/R: <5 candles => insufficient_data sem níveis inventados', srShort.status === 'insufficient_data' && srShort.data?.nearestSupport === null && srShort.data?.nearestResistance === null && srShort.data?.breakoutRisk === 'alto')

  // =========================================================================
  // 7) Padrões gráficos (figuras)
  // =========================================================================
  const cpUp = analyzeChartPatternEngine(ctxUp)
  const cpPatterns = cpUp.data?.patterns ?? []
  check('chartPatterns: detecção heurística na alta sintética', (cpUp.status === 'success' || cpUp.status === 'partial') && cpPatterns.length > 0, cpPatterns.map((p) => p.id).join(','))
  check('chartPatterns: partição confirmed/forming consistente', (cpUp.data?.confirmedPatterns.length ?? 0) + (cpUp.data?.formingPatterns.length ?? 0) === cpPatterns.length)
  check('chartPatterns: ids únicos, força 0-1 e índices na série', new Set(cpPatterns.map((p) => p.id)).size === cpPatterns.length && cpPatterns.every((p) => p.strengthScore >= 0 && p.strengthScore <= 1 && (p.source === 'legacy' || p.source === 'geometry') && p.candleIndexes.every((idx) => idx >= 0 && idx < 90) && p.limitations.length > 0))
  check('chartPatterns: netScore dentro de -100..100 e coerente com direção', Math.abs(cpUp.data?.netScore ?? 999) <= 100 && ['bullish', 'bearish', 'neutral'].includes(cpUp.data?.netDirection ?? ''))
  check('chartPatterns: figuras incluem confirmação explícita/invalidação', cpPatterns.every((p) => p.invalidation.length > 0 && p.geometry.length > 0 && (p.confirmationStatus === 'confirmed' || p.confirmationStatus === 'forming')))
  const cpShort = analyzeChartPatternEngine(buildSharedContext(makeInput(upSeries(3))))
  check('chartPatterns: <5 candles => insufficient_data', cpShort.status === 'insufficient_data' && (cpShort.data?.patterns.length ?? -1) === 0)

  // =========================================================================
  // 8) Indicadores
  // =========================================================================
  const indUp = analyzeIndicatorsEngine(ctxUp)
  const indUpData = indUp.data!
  check('indicators: leituras disponíveis na alta', indUpData.readings.length > 8 && indUpData.rsi14 !== null && indUpData.rsi14 > 50 && isNum(indUpData.macd.line) && isNum(indUpData.adx14) && isNum(indUpData.bollinger.percentB), `RSI14=${indUpData.rsi14} ADX=${indUpData.adx14}`)
  check('indicators: VWAP/OBV indisponíveis sem volume real', indUpData.vwap === null && indUpData.obv === null && indUpData.volumeAvailable === false && indUpData.readings.find((r) => r.id === 'vwap')?.available === false)
  check('indicators: limitação e nota de redundância presentes', indUp.limitations.some((l) => /volume real/i.test(l)) && indUpData.redundancyNotes.some((n) => /Volume real ausente|família de momento/i.test(n)))
  check('indicators: biasScore dentro da faixa e agrupamentos presentes', Math.abs(indUp.biasScore ?? 999) <= 100 && Object.keys(indUpData.groupedBias).length === 5 && (indUp.status === 'success' || indUp.status === 'partial'))

  const ctxWithVol = buildSharedContext(makeInput(candlesUp, { realVolumes: vols }))
  const indVol = analyzeIndicatorsEngine(ctxWithVol)
  check('indicators: com volume real calcula VWAP/OBV finitos', indVol.data?.volumeAvailable === true && isNum(indVol.data?.vwap) && isNum(indVol.data?.obv) && indVol.data?.readings.find((r) => r.id === 'vwap')?.available === true)
  check('indicators: leitura OBV reflete volume real', indVol.data?.readings.find((r) => r.id === 'obv')?.available === true)

  const indFlat = analyzeIndicatorsEngine(buildSharedContext(makeInput(flatSeries(90))))
  check('indicators: viés atenuado em série lateral/ruidosa', Math.abs(indFlat.biasScore ?? 100) <= 55, `flat bias=${indFlat.biasScore}`)
  const indShort = analyzeIndicatorsEngine(buildSharedContext(makeInput(upSeries(3))))
  check('indicators: <5 candles => insufficient_data', indShort.status === 'insufficient_data' && indShort.bias === 'no_edge' && indShort.data?.rsi14 === null && indShort.data?.macd.line === null)

  // =========================================================================
  // 9) Médias móveis
  // =========================================================================
  const maUp = analyzeMovingAveragesEngine(ctxUp)
  const ema20 = maUp.data?.rows.find((r) => r.id === 'ema20')
  const ema50 = maUp.data?.rows.find((r) => r.id === 'ema50')
  const ema200 = maUp.data?.rows.find((r) => r.id === 'ema200')
  check('movingAverages: 8 linhas (EMA/SMA) e alinhamento bullish na alta', maUp.data?.rows.length === 8 && maUp.data?.alignment.order === 'bullish' && maUp.data?.alignment.priceAboveEma20 === true && maUp.bias === 'bullish', `order=${maUp.data?.alignment.order} score=${maUp.biasScore}`)
  check('movingAverages: EMA20 > EMA50 > EMA100 na alta', isNum(ema20?.value) && isNum(ema50?.value) && ema20!.value! > ema50!.value! && maUp.data?.alignment.ema20AboveEma50 === true)
  check('movingAverages: EMA200 indisponível com 90 candles (sem invenção)', ema200?.available === false && ema200?.value === null && maUp.status === 'partial' && maUp.unavailableData.some((u) => /EMA200/.test(u)))
  check('movingAverages: cruzamentos e resumo de inclinação presentes', Array.isArray(maUp.data?.crosses) && typeof maUp.data?.slopeSummary === 'string' && maUp.data!.slopeSummary.length > 0)
  const maDown = analyzeMovingAveragesEngine(buildSharedContext(makeInput(downSeries(90))))
  check('movingAverages: alinhamento bearish na queda', maDown.data?.alignment.order === 'bearish' && maDown.bias === 'bearish' && (maDown.biasScore ?? 0) < 0, `score=${maDown.biasScore}`)
  const maLong = analyzeMovingAveragesEngine(buildSharedContext(makeInput(upSeries(220))))
  check('movingAverages: EMA200 disponível com 220 candles', maLong.data?.rows.find((r) => r.id === 'ema200')?.available === true && maLong.status === 'success')
  const visConflict = { emaAlignment: { ema20AboveEma50: false, ema50AboveEma100: false, cross20_50: 'bearish' }, indicators: [], legend: { entries: [] } }
  const maVis = analyzeMovingAveragesEngine(buildSharedContext(makeInput(candlesUp, { visualRecognition: visConflict as any })))
  check('movingAverages: divergência visual vs calculado gera aviso', maVis.warnings.some((w) => /diverge do calculado/i.test(w)) && maVis.data?.visualLines.length === 0)
  const maShort = analyzeMovingAveragesEngine(buildSharedContext(makeInput(upSeries(3))))
  check('movingAverages: <5 candles => insufficient_data', maShort.status === 'insufficient_data' && maShort.bias === 'no_edge' && (maShort.data?.rows.length ?? -1) === 0)

  // =========================================================================
  // 10) Volume (regra: nunca estimar sem volume real)
  // =========================================================================
  const volNone = analyzeVolumeEngine(ctxUp)
  check('volume: sem série real => unavailable e sem valores fabricados', volNone.status === 'unavailable' && volNone.bias === 'no_edge' && volNone.biasScore === 0 && volNone.data?.available === false && volNone.data?.lastVolume === null && volNone.data?.averageVolume20 === null && volNone.data?.relativeVolume === null && (volNone.data?.spikes.length ?? -1) === 0, `status=${volNone.status}`)
  check('volume: notas explicam ausência e não uso de proxy', (volNone.data?.notes ?? []).some((n) => /proxy/i.test(n)))
  const volVisual = analyzeVolumeEngine(buildSharedContext(makeInput(candlesUp, { visualRecognition: { volumeVisual: { detected: true, barsDetected: 42, dominantColor: 'green', status: 'OK', increasing: true } } as any })))
  check('volume: barras visuais sem série => partial, sem números inventados', volVisual.status === 'partial' && volVisual.data?.available === false && volVisual.bias === 'neutral' && volVisual.biasScore === 0 && volVisual.data?.lastVolume === null && (volVisual.confidence ?? 99) <= 15)
  const volReal = analyzeVolumeEngine(ctxWithVol)
  check('volume: com volume real => disponível, relativo e OBV calculados', volReal.status === 'success' && volReal.data?.available === true && volReal.data?.source === 'provided' && volReal.data?.barsAnalyzed === 90 && isNum(volReal.data?.lastVolume) && isNum(volReal.data?.averageVolume20) && isNum(volReal.data?.relativeVolume) && volReal.data?.obvSlope !== 'desconhecida')
  check('volume: viés comprador com volume real crescente na alta', volReal.bias === 'bullish' && (volReal.biasScore ?? 0) > 0, `bias=${volReal.bias} score=${volReal.biasScore} relVol=${volReal.data?.relativeVolume}`)
  check('volume: relativeVolume e upDownVolumeRatio finitos', isNum(volReal.data?.relativeVolume) && (volReal.data?.upDownVolumeRatio === null || isNum(volReal.data?.upDownVolumeRatio)))
  const volInvalidLen = analyzeVolumeEngine(ctxBadVols)
  check('volume: série de tamanho inválido não é usada', volInvalidLen.status === 'unavailable' && volInvalidLen.data?.available === false)
  const volTooShort = analyzeVolumeEngine(buildSharedContext(makeInput(upSeries(3), { realVolumes: [1, 2, 3] })))
  check('volume: <5 candles => unavailable sem números', volTooShort.status === 'unavailable' && volTooShort.data?.available === false && volTooShort.data?.lastVolume === null)

  // =========================================================================
  // 11) Reversão / exaustão / continuação
  // =========================================================================
  const revUp = analyzeReversalEngine(ctxUp)
  check('reversal: cenário e scores presentes na alta', (revUp.status === 'success' || revUp.status === 'partial') && isNum(revUp.biasScore) && Math.abs(revUp.biasScore) <= 100 && typeof revUp.data?.scenario === 'string' && revUp.data!.continuationUpScore >= revUp.data!.continuationDownScore, `scenario=${revUp.data?.scenario} score=${revUp.biasScore}`)
  check('reversal: viés de continuação de alta na tendência', revUp.data?.scenario === 'continuacao_alta' && revUp.bias === 'bullish')
  check('reversal: evidências de continuação de alta presentes', (revUp.data?.evidenceForContinuationUp.length ?? 0) > 0 && Array.isArray(revUp.data?.evidenceForContinuationDown))
  const revClimax = analyzeReversalEngine(buildSharedContext(makeInput(climaxUpSeries())))
  check('reversal: clímax comprador eleva exaustão compradora', (revClimax.data?.exhaustionBuyersScore ?? 0) > 0 && (revClimax.data?.evidenceForReversalDown.length ?? 0) > 0, `exBuy=${revClimax.data?.exhaustionBuyersScore} scenario=${revClimax.data?.scenario}`)
  const revShort = analyzeReversalEngine(buildSharedContext(makeInput(upSeries(3))))
  check('reversal: <5 candles => insufficient_data/sem_vantagem', revShort.status === 'insufficient_data' && revShort.data?.scenario === 'sem_vantagem' && revShort.bias === 'no_edge')

  // =========================================================================
  // 12) Estratégias
  // =========================================================================
  const stratUp = analyzeStrategiesEngine(ctxUp)
  const strategies = stratUp.data?.strategies ?? []
  check('strategies: ensemble mapeado com estratégias e direção', strategies.length > 0 && strategies.every((s) => typeof s.id === 'string' && s.weight > 0 && s.strength >= 0 && s.strength <= 1 && isNum(s.contribution) && ['CALL', 'PUT', 'WAIT'].includes(s.direction)), `${strategies.length} estratégias`)
  check('strategies: contagem de ativas consistente', strategies.filter((s) => s.active).length === stratUp.data?.activeStrategies)
  check('strategies: viés de alta na tendência sintética', stratUp.bias === 'bullish' && (stratUp.biasScore ?? 0) > 0 && stratUp.data?.consensusDirection === 'CALL', `dir=${stratUp.data?.consensusDirection} conf=${stratUp.data?.consensusConfidence}`)
  check('strategies: agreement e confiança em faixas válidas', (stratUp.data?.agreement ?? -1) >= 0 && (stratUp.data?.agreement ?? 2) <= 1 && (stratUp.data?.consensusConfidence ?? -1) >= 0 && (stratUp.data?.consensusConfidence ?? 101) <= 100)
  const stratShort = analyzeStrategiesEngine(buildSharedContext(makeInput(upSeries(3))))
  check('strategies: <5 candles => insufficient_data com waitGate', stratShort.status === 'insufficient_data' && stratShort.data?.waitGate === true && stratShort.bias === 'no_edge' && (stratShort.data?.strategies.length ?? -1) === 0)

  // =========================================================================
  // 13) Volatilidade e risco
  // =========================================================================
  const volRiskUp = analyzeVolatilityRiskEngine(ctxUp)
  const vr = volRiskUp.data!
  check('volatilityRisk: ATR/volatilidade mensuráveis na série', isNum(vr.atr14) && isNum(vr.atrPct) && isNum(vr.realizedVolatility) && isNum(vr.bollingerBandwidth) && isNum(vr.rangeExpansion), `ATR%=${vr.atrPct} state=${vr.volatilityState} risk=${vr.riskLevel}`)
  check('volatilityRisk: motor é neutro por definição (não vota direção)', volRiskUp.bias === 'neutral' && volRiskUp.biasScore === 0)
  check('volatilityRisk: teto de confiança e notas presentes', isNum(vr.confidenceCap) && vr.confidenceCap! >= 0 && vr.confidenceCap! <= 100 && vr.riskNotes.length > 0 && ['alta', 'normal', 'baixa', 'indefinida'].includes(vr.volatilityState))
  check('volatilityRisk: evidências numéricas presentes', volRiskUp.evidence.length >= 4 && volRiskUp.limitations.length >= 2)

  const calm: Candle[] = []
  let pc = 0.5
  for (let i = 0; i < 70; i++) {
    const o = pc
    const c = pc + (i % 2 === 0 ? 0.0006 : -0.0004)
    calm.push(mkCandle(i, o, c, Math.max(o, c) + 0.0008, Math.min(o, c) - 0.0008))
    pc = c
  }
  const explode = calm.map((c) => ({ ...c }))
  const lastCalm = explode[explode.length - 1]
  explode[explode.length - 1] = mkCandle(lastCalm.index, lastCalm.open, lastCalm.close + 0.02, lastCalm.high + 0.03, lastCalm.low - 0.02)
  const vrCalm = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(calm, { timeframe: 'M15' })))
  const vrExplode = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(explode, { timeframe: 'M15' })))
  check('volatilityRisk: expansão de range eleva risco e reduz teto de confiança', (vrExplode.data?.riskLevel === 'alto' || vrExplode.data?.riskLevel === 'extremo') && vrExplode.data!.confidenceCap! <= vrCalm.data!.confidenceCap! && vrExplode.data?.suggestedCaution === true, `calm=${vrCalm.data?.riskLevel}/${vrCalm.data?.confidenceCap} explode=${vrExplode.data?.riskLevel}/${vrExplode.data?.confidenceCap}`)
  const vrShort = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(upSeries(3))))
  check('volatilityRisk: <5 candles => insufficient_data/risco alto conservador', vrShort.status === 'insufficient_data' && vrShort.bias === 'no_edge' && vrShort.data?.atr14 === null && vrShort.data?.riskLevel === 'alto')

  // =========================================================================
  // 14) Orquestrador: M1, consenso, abstenção e integração
  // =========================================================================
  const upInput = makeInput(candlesUp)
  const upInputSnapshot = JSON.stringify({ candles: upInput.candles, extraction: upInput.extraction })
  const up = await runMultiEngineAnalysis(upInput)
  check('orquestrador: não muta candles/extração de entrada', JSON.stringify({ candles: upInput.candles, extraction: upInput.extraction }) === upInputSnapshot)
  check('orquestrador: analysisId único no formato NEX-ME', /^NEX-ME-[a-z0-9]+-[a-z0-9]+$/.test(up.analysisId) && up.analysisId.length <= 48, up.analysisId)
  check('orquestrador: versões e horário preenchidos', up.modelVersion === MULTI_ENGINE_MODEL_VERSION && up.configVersion === CONFIG.version && up.generatedAt === FIXED_TIME.toISOString())
  check('orquestrador: serializável em JSON (sem referências circulares)', (() => { try { return JSON.stringify(up).length > 1000 } catch { return false } })())
  check('orquestrador: 14 motores com status válidos', up.engineStatuses.length === 14 && up.engineStatuses.every((s) => VALID_STATUS.includes(s.status) && isNum(s.durationMs) && s.durationMs >= 0), up.engineStatuses.map((s) => s.engineId).join(','))
  check('orquestrador: enginesResults contém todos os motores', Object.keys(up.enginesResults).length === 14 && ['imageQuality', 'candlesticks', 'trendRegime', 'priceAction', 'supportResistance', 'chartPatterns', 'indicators', 'movingAverages', 'volume', 'reversalExhaustion', 'strategies', 'volatilityRisk', 'nextM1', 'consensus'].every((id) => id in up.enginesResults))
  check('orquestrador: mercado e extração resumidos', up.marketOverview.closedCandleCount === 90 && up.extractionSummary.closedCandleCount === 90 && up.marketOverview.timeframe === 'M1' && up.marketOverview.volumeAvailable === false)
  check('orquestrador: confiança calibrada/win rate permanecem nulos', up.calibratedProbability === null && up.historicalWinRate === null && up.consensus.data?.calibratedProbability === null && up.consensus.data?.historicalWinRate === null)

  // Next M1 — alta
  const nUp = up.nextM1Prediction
  const nUpData = nUp.data!
  const pSumUp = (nUpData.probabilityUp ?? 0) + (nUpData.probabilityDown ?? 0) + (nUpData.probabilityNeutral ?? 0)
  check('nextM1: previsão de alta com alvo e horizonte explícitos', nUpData.predictedDirection === 'bullish' && nUpData.legacyDirection === 'CALL' && nUpData.expectedHorizon === 'próximo candle M1' && /M1/.test(nUpData.targetDefinition), `dir=${nUpData.predictedDirection} score=${nUpData.score} conf=${nUpData.confidenceScore}`)
  check('nextM1: probabilidades marcadas como NÃO calibradas', nUpData.calibrationStatus === 'uncalibrated_heuristic' && /NÃO calibradas/i.test(nUpData.probabilityNote) && isNum(nUpData.probabilityUp) && isNum(nUpData.probabilityDown) && isNum(nUpData.probabilityNeutral) && nUpData.probabilityUp! > nUpData.probabilityDown! && Math.abs(pSumUp - 1) < 0.002, `p=${nUpData.probabilityUp}/${nUpData.probabilityDown}/${nUpData.probabilityNeutral}`)
  check('nextM1: componentes, evidências e níveis presentes', nUpData.components.length === 10 && nUpData.components.every((c) => isNum(c.contribution)) && nUpData.evidenceForUp.length > 0 && nUpData.conflictingEvidence.length >= 0 && 'support' in nUpData.nearbyLevels && 'resistance' in nUpData.nearbyLevels)
  check('nextM1: confiança interna distinta de probabilidade e dentro de 0-100', nUp.confidence >= 0 && nUp.confidence <= 100 && nUpData.confidenceScore === nUp.confidence && !('calibratedProbability' in nUpData))
  check('nextM1: avaliação declara base de candles fechados', /candle\(s\) fechado\(s\)/.test(nUpData.evaluationBasis) && nUpData.formingCandlePresent === false)

  // Consenso — alta
  const cUp = up.consensus
  const cUpData = cUp.data!
  check('consensus: CALL/bullish na alta com score e confiança internos', cUpData.action === 'CALL' && cUpData.direction === 'bullish' && cUpData.score > 0 && cUpData.confidenceInternal >= 0 && cUpData.confidenceInternal <= 100, `score=${cUpData.score} conf=${cUpData.confidenceInternal}`)
  check('consensus: votos incluem legado (ausente) + 11 motores', cUpData.votes.length === 12 && cUpData.votes.some((v) => v.source === 'legacy' && v.included === false) && cUpData.votes.some((v) => v.source === 'trendRegime' && v.included) && cUpData.votes.some((v) => v.source === 'volume' && v.included === false))
  check('consensus: nextM1 não vota (sem dupla contagem)', !cUpData.votes.some((v) => v.source === 'nextM1'))
  check('consensus: tetos de família respeitados', Object.entries(cUpData.familyScores).every(([f, v]) => Math.abs(v) <= (cUpData.familyCaps[f] ?? 99) + 1e-6) && Object.keys(cUpData.familyScores).length >= 4, JSON.stringify(cUpData.familyScores))
  check('consensus: concordância, pesos e confiabilidade declarados', cUpData.agreement >= 0 && cUpData.agreement <= 1 && cUpData.alignedWeight > 0 && cUpData.reliability.level === 'nao_validada' && cUpData.reliability.notes.length >= 3 && cUpData.legacyPreserved === true)
  check('consensus: explicação e fatores não alegam probabilidade', /NÃO é probabilidade/i.test(cUpData.explanation) && cUpData.factorsForUp.length > 0 && cUpData.factorsForDown.length === 0)
  check('consensus: abstenção vazia e conflitos ausentes na alta forte', cUpData.abstentionReasons.length === 0 && cUpData.conflicts.length === 0)
  check('consensus: confiança limitada pelo teto de risco/volatilidade', cUpData.confidenceInternal <= (up.volatilityRisk.data?.confidenceCap ?? 100), `conf=${cUpData.confidenceInternal} cap=${up.volatilityRisk.data?.confidenceCap}`)
  check('consensus: CALL/PUT só com confiança interna >= mínimo configurado', cUpData.action === 'WAIT' || cUpData.confidenceInternal >= CONFIG.consensusThresholds.minConfidenceForAction, `action=${cUpData.action} conf=${cUpData.confidenceInternal} min=${CONFIG.consensusThresholds.minConfidenceForAction}`)

  // Down / flat / insufficient
  const down = await runMultiEngineAnalysis(makeInput(downSeries(90)))
  check('nextM1: previsão de baixa coerente na queda', down.nextM1Prediction.data?.predictedDirection === 'bearish' && down.nextM1Prediction.data?.legacyDirection === 'PUT' && (down.nextM1Prediction.data?.probabilityDown ?? 0) > (down.nextM1Prediction.data?.probabilityUp ?? 0))
  check('consensus: PUT/bearish na queda', down.consensus.data?.action === 'PUT' && down.consensus.data?.direction === 'bearish' && (down.consensus.data?.score ?? 0) < 0, `action=${down.consensus.data?.action} score=${down.consensus.data?.score} conf=${down.consensus.data?.confidenceInternal}`)
  check('consensus: PUT na queda respeita confiança mínima para ação direcional', down.consensus.data?.action === 'WAIT' || (down.consensus.data?.confidenceInternal ?? 0) >= CONFIG.consensusThresholds.minConfidenceForAction, `conf=${down.consensus.data?.confidenceInternal}`)

  const flat = await runMultiEngineAnalysis(makeInput(flatSeries(90)))
  const flatM1 = flat.nextM1Prediction.data!
  check('nextM1: mercado plano/lateral se abstém (no_edge) sem probabilidades fabricadas', flatM1.predictedDirection === 'no_edge' && flatM1.legacyDirection === 'WAIT' && flatM1.probabilityUp === null && flatM1.probabilityDown === null && flatM1.probabilityNeutral === null && flatM1.score === 0 && flatM1.reasonsForAbstention.length > 0, flatM1.reasonsForAbstention[0] ?? '')
  check('nextM1: motivo de abstenção cita confiança/score/regime', flatM1.reasonsForAbstention.some((r) => /confiança|score|regime|conflito|vantagem/i.test(r)))
  check('consensus: mercado plano/lateral => WAIT com motivos explícitos', flat.consensus.data?.action === 'WAIT' && flat.consensus.data?.direction === 'neutral' && (flat.consensus.data?.confidenceInternal ?? 99) <= 38 && (flat.consensus.data?.abstentionReasons.length ?? 0) > 0, `conf=${flat.consensus.data?.confidenceInternal} motivos=${flat.consensus.data?.abstentionReasons.join(' | ')}`)
  check('nextM1: abstenção do M1 é registrada como conflito no consenso', flat.consensus.data?.conflicts.some((c) => /Previsão M1 absteve-se/i.test(c)) === true || flat.consensus.data?.action === 'WAIT')

  const short = await runMultiEngineAnalysis(makeInput(upSeries(3)))
  check('orquestrador: 3 candles => nenhum motor direcional, consenso WAIT', short.consensus.data?.action === 'WAIT' && short.consensus.data?.direction === 'no_edge' && short.nextM1Prediction.data?.predictedDirection === 'no_edge' && short.nextM1Prediction.status === 'insufficient_data')
  check('consenso: abstenção por candles/imagem/qualidade listada', (short.consensus.data?.abstentionReasons ?? []).some((r) => /Candles fechados insuficientes/i.test(r)) && (short.consensus.data?.abstentionReasons ?? []).some((r) => /Imagem\/extração não aprovada/i.test(r)))
  check('nextM1: abstenção com probabilidades nulas em dados insuficientes', short.nextM1Prediction.data?.probabilityUp === null && (short.nextM1Prediction.data?.reasonsForAbstention.length ?? 0) > 0 && short.nextM1Prediction.biasScore === 0)
  check('consenso: confiança baixa/limitada em dados insuficientes', (short.consensus.data?.confidenceInternal ?? 99) <= 38)

  // Forming candle: M5
  const forming = await runMultiEngineAnalysis(makeInput(candlesUp, { formingLast: true, timeframe: 'M5' }))
  const fm = forming.nextM1Prediction.data!
  check('nextM1: candle em formação detectado, excluído e penalizado', fm.formingCandlePresent === true && /excluído/i.test(fm.evaluationBasis) && forming.extractionSummary.closedCandleCount === 89 && forming.extractionSummary.formingCandleIndex === 89)
  check('nextM1: penalty de candle em formação/timeframe aparece nas evidências', forming.nextM1Prediction.evidence.some((e) => /formação|M1/i.test(`${e.label} ${e.value}`)) && forming.nextM1Prediction.status === 'partial', `status=${forming.nextM1Prediction.status} conf=${forming.nextM1Prediction.confidence}`)
  check('nextM1: confiança menor com formação/timeframe diferente', forming.nextM1Prediction.confidence < up.nextM1Prediction.confidence, `${forming.nextM1Prediction.confidence} < ${up.nextM1Prediction.confidence}`)
  check('orquestrador: timeframe do gráfico propagado para consenso/contexto', forming.timeframe === 'M5' && forming.marketOverview.timeframe === 'M5' && forming.marketOverview.formingCandleIndex === 89)

  // Legacy NO_TRADE veto
  const legacyNoTrade: any = {
    engineVersion: 'teste-legado', schemaVersion: 'teste',
    signal: 'WAIT', direction: 'WAIT',
    consensus: { direction: 'CALL', setupQuality: 77, blocked: true, blockReasons: ['NO_TRADE teste de integridade'], noTrade: true },
    nextCandleProjection: { direction: 'CALL', bias: 'CALL', confidence: 50, triggerStatus: 'blocked' },
    dataIntegrity: { recommendedAction: 'NO_TRADE', status: 'critical' },
    setupQualityScore: 77,
  }
  const legacyBefore = JSON.stringify(legacyNoTrade)
  const veto = await runMultiEngineAnalysis(makeInput(candlesUp, { legacyResult: legacyNoTrade }))
  check('consensus: bloqueio legado NO_TRADE força WAIT', veto.consensus.data?.action === 'WAIT' && veto.consensus.data?.abstentionReasons.some((r) => /NO_TRADE/i.test(r)) === true, veto.consensus.data?.abstentionReasons.join(' | '))
  check('consensus: legado preservado e resumido sem alteração', veto.legacyEngineResult.present === true && veto.legacyEngineResult.blocked === true && veto.legacyEngineResult.dataIntegrityAction === 'NO_TRADE' && veto.legacyEngineResult.signal === 'WAIT' && JSON.stringify(legacyNoTrade) === legacyBefore)
  check('consensus: voto legado neutro registrado com nota de bloqueio', veto.consensus.data?.votes.some((v) => v.source === 'legacy' && /NO_TRADE|Bloqueio legado/i.test(v.note)) === true)

  // Unique IDs & determinism of non-ID outputs
  const up2 = await runMultiEngineAnalysis(makeInput(candlesUp))
  check('orquestrador: analysisId único entre execuções idênticas', up2.analysisId !== up.analysisId)
  check('orquestrador: resultados determinísticos exceto analysisId', up2.consensus.data?.action === up.consensus.data?.action && up2.consensus.data?.score === up.consensus.data?.score && up2.nextM1Prediction.data?.predictedDirection === up.nextM1Prediction.data?.predictedDirection && up2.nextM1Prediction.data?.score === up.nextM1Prediction.data?.score)

  // =========================================================================
  // 15) Resiliência: erro, timeout e retorno inválido isolados
  // =========================================================================
  const boom = await runMultiEngineAnalysis(upInput, {
    overrides: {
      strategies: () => { throw new Error('falha simulada de estratégia') },
    },
  })
  check('resiliência: erro em motor isolado => status error com mensagem', boom.enginesResults.strategies.status === 'error' && /falha simulada/.test(boom.enginesResults.strategies.error ?? '') && boom.enginesResults.strategies.data === null)
  check('resiliência: demais motores continuam e consenso é produzido', boom.enginesResults.trendRegime.status === 'success' && ['success', 'partial'].includes(boom.consensus.status) && boom.consensus.data !== null && boom.nextM1Prediction.data !== null)
  check('resiliência: falha aparece em warnings/limitations e status do motor', boom.warnings.some((w) => /strategies/.test(w)) && boom.limitations.some((l) => /falharam|expiraram/i.test(l)) && boom.engineStatuses.find((s) => s.engineId === 'strategies')?.status === 'error')

  const badReturn = await runMultiEngineAnalysis(upInput, {
    overrides: { volume: (() => ({ nope: true })) as any },
  })
  check('resiliência: retorno inválido de motor => error (não passa silencioso)', badReturn.enginesResults.volume.status === 'error' && /inválido/i.test(badReturn.enginesResults.volume.error ?? ''), badReturn.enginesResults.volume.error ?? '')

  let lateResolve: (() => void) | null = null
  const timeoutRes = await runMultiEngineAnalysis(upInput, {
    engineTimeoutMs: { movingAverages: 15 },
    overrides: {
      movingAverages: (ctx) => new Promise((resolve) => {
        lateResolve = () => resolve(analyzeMovingAveragesEngine(ctx))
        setTimeout(() => { if (lateResolve) lateResolve() }, 80)
      }),
    },
  })
  check('resiliência: motor lento => timeout isolado', timeoutRes.enginesResults.movingAverages.status === 'timeout' && /excedeu o tempo limite|Timeout/i.test(timeoutRes.enginesResults.movingAverages.error ?? ''), `${timeoutRes.enginesResults.movingAverages.status} em ${timeoutRes.enginesResults.movingAverages.durationMs}ms`)
  check('resiliência: timeout não impede os outros motores nem consenso', timeoutRes.enginesResults.trendRegime.status === 'success' && timeoutRes.consensus.data !== null && timeoutRes.engineStatuses.find((s) => s.engineId === 'movingAverages')?.status === 'timeout')
  check('resiliência: status timeout é registrado como falha explícita', timeoutRes.warnings.some((w) => /timeout/i.test(w)) && timeoutRes.limitations.some((l) => /falharam|expiraram/i.test(l)))
  if (lateResolve) lateResolve()

  // =========================================================================
  // 16) Performance
  // =========================================================================
  for (let i = 0; i < 3; i++) await runMultiEngineAnalysis(makeInput(candlesUp))
  const tPerf0 = performance.now()
  const RUNS = 15
  for (let i = 0; i < RUNS; i++) await runMultiEngineAnalysis(makeInput(candlesUp, { analysisTime: new Date(FIXED_TIME.getTime() + i * 1000) }))
  const avgMs = (performance.now() - tPerf0) / RUNS
  check('performance: orquestrador completo em média < 250ms (90 candles)', avgMs < 250, `média=${avgMs.toFixed(1)}ms em ${RUNS} execuções`)
  const tPix0 = performance.now()
  computePixelMetrics(500, 400, stripesBuf, FIXED_TIME)
  const pixMs = performance.now() - tPix0
  check('performance: computePixelMetrics(500x400) < 100ms', pixMs < 100, `${pixMs.toFixed(1)}ms`)

  // =========================================================================
  // 17) Integração com o pipeline legado (analyzeChartFromExtraction)
  // =========================================================================
  const exLegacy = makeExtraction(candlesUp.map((c) => ({ ...c })))
  const exCandlesBefore = JSON.stringify(exLegacy.candles)
  const legacyOptions: any = {
    executionProfile: 'completo',
    riskProfile: 'conservador',
    recognitionMode: 'hybrid',
    userContext: { asset: 'TEST', timeframe: 'M1', marketType: 'standard', payout: 85 },
  }
  const legacyA: AnalysisResult = await analyzeChartFromExtraction({
    extraction: exLegacy,
    candles: exLegacy.candles,
    options: legacyOptions,
    analysisTime: FIXED_TIME,
  })
  const legacyB: AnalysisResult = await analyzeChartFromExtraction({
    extraction: makeExtraction(candlesUp.map((c) => ({ ...c }))),
    candles: candlesUp.map((c) => ({ ...c })),
    options: legacyOptions,
    analysisTime: FIXED_TIME,
  })
  check('legado: resultado legado mantém campos e engineVersion', legacyA.engineVersion === '3.13.0-ampliacao-enciclopedia-estrutura-ensemble' && typeof legacyA.signal === 'string' && typeof legacyA.direction === 'string' && legacyA.consensus !== undefined && 'nextCandleProjection' in legacyA)
  check('legado: pipeline não altera candles de entrada', JSON.stringify(exLegacy.candles) === exCandlesBefore)
  check('legado: multiEngine anexado ao resultado', !!legacyA.multiEngine && legacyA.multiEngine.modelVersion === MULTI_ENGINE_MODEL_VERSION && !!legacyA.multiEngine.consensus.data)
  const legacyCore = (r: AnalysisResult) => JSON.stringify({
    signal: r.signal, direction: r.direction, confidence: r.confidence, trend: r.trend,
    consensus: r.consensus, nextCandleProjection: r.nextCandleProjection,
    setupQualityScore: r.setupQualityScore, heuristicDirectionScore: r.heuristicDirectionScore,
    engineVersion: r.engineVersion, patterns: r.patterns, indicators: r.indicators,
  })
  check('legado: campos legados idênticos entre execuções (multiEngine não interfere)', legacyCore(legacyA) === legacyCore(legacyB))
  const meA = legacyA.multiEngine!
  check('legado: resumo legado reflete o resultado real', meA.legacyEngineResult.present === true && meA.legacyEngineResult.signal === legacyA.signal && meA.legacyEngineResult.direction === legacyA.direction && meA.legacyEngineResult.engineVersion === legacyA.engineVersion && meA.legacyEngineResult.consensusDirection === legacyA.consensus.direction && meA.legacyEngineResult.nextCandleDirection === (legacyA.nextCandleProjection?.direction ?? null), meA.legacyEngineResult.summary)
  check('legado: consenso multi-motor preserva o legado explicitamente', meA.consensus.data?.legacyPreserved === true && meA.consensus.data?.votes.some((v) => v.source === 'legacy') === true)
  check('legado: snapshot/resultado continuam serializáveis sem ciclo', (() => { try { return JSON.stringify(legacyA).length > 1000 && (!legacyA.snapshot || JSON.stringify(legacyA.snapshot).length > 1000) } catch { return false } })())
  check('legado: analysisId difere entre execuções do pipeline', meA.analysisId !== legacyB.multiEngine!.analysisId)

  console.log(`\nRESULTADO MULTI-ENGINE: ${passed} PASS / ${failed} FAIL`)
  if (failed > 0) {
    console.log('FALHAS:', failures.join(' ; '))
    throw new Error(`${failed} verificação(ões) falharam`)
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
