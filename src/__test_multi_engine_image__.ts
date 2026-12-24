/**
 * Teste E2E da pipeline de imagem + subsistema multi-motor:
 * pixels RGBA sintéticos -> extractChartFromImageData (métricas de pixel) -> analyzeChartFromExtraction
 * (resultado legado preservado + result.multiEngine) e validação de imagem inválida/ruidosa.
 */
import { extractChartFromImageData } from './lib/engine/vision'
import { recognizeVisualIndicatorsFromPixels } from './lib/engine/colorRecognition'
import { analyzeChartFromExtraction } from './lib/engine/index'
import {
  analyzeImageQuality,
  buildSharedContext,
  runMultiEngineAnalysis,
  MULTI_ENGINE_MODEL_VERSION,
  CONFIG,
} from './lib/multiEngine'
import type { AnalysisResult, ChartExtraction } from './lib/engine/types'

type RGBA = [number, number, number, number]
let fails = 0
let passes = 0
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passes++
    console.log(`PASS | ${name}${detail ? ` | ${detail}` : ''}`)
  } else {
    fails++
    console.log(`FAIL | ${name}${detail ? ` | ${detail}` : ''}`)
  }
}

function setPx(buf: Uint8ClampedArray, w: number, h: number, x: number, y: number, c: RGBA): void {
  const xi = Math.round(x)
  const yi = Math.round(y)
  if (xi < 0 || yi < 0 || xi >= w || yi >= h) return
  const i = (yi * w + xi) * 4
  buf[i] = c[0]
  buf[i + 1] = c[1]
  buf[i + 2] = c[2]
  buf[i + 3] = c[3]
}

function drawRect(buf: Uint8ClampedArray, w: number, h: number, x: number, y: number, rw: number, rh: number, c: RGBA): void {
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(h, Math.ceil(y + rh)); yy++) {
    for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(w, Math.ceil(x + rw)); xx++) setPx(buf, w, h, xx, yy, c)
  }
}

/** Renderiza gráfico estilizado (mesmo renderer do teste v4) com fundo escuro, grade, pavios e corpos. */
function renderChart(direction: 'up' | 'down'): { width: number; height: number; data: Uint8ClampedArray } {
  const width = 1200
  const height = 800
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 14
    data[i * 4 + 1] = 16
    data[i * 4 + 2] = 24
    data[i * 4 + 3] = 255
  }
  const chart = { x: 60, y: 60, w: 980, h: 460 }
  const candleW = 12
  const step = 20
  const count = 40
  for (let gx = chart.x; gx < chart.x + chart.w; gx += 60) {
    for (let gy = chart.y; gy < chart.y + chart.h; gy += 4) setPx(data, width, height, gx, gy, [40, 45, 55, 255])
  }
  for (let gy = chart.y; gy < chart.y + chart.h; gy += 50) {
    for (let gx = chart.x; gx < chart.x + chart.w; gx += 4) setPx(data, width, height, gx, gy, [40, 45, 55, 255])
  }

  const rows: Array<{ open: number; close: number; high: number; low: number }> = []
  if (direction === 'up') {
    let price = 100
    for (let i = 0; i < count; i++) {
      if (i < count - 3) {
        const open = price
        const close = open + 1.25 + (i % 3 === 0 ? 0.35 : 0)
        rows.push({ open, close, high: close + 0.7, low: open - 0.6 })
        price = close - 0.15
      } else if (i === count - 3) {
        const open = price + 0.4
        const close = price - 0.8
        rows.push({ open, close, high: open + 0.5, low: close - 0.6 })
        price = close
      } else if (i === count - 2) {
        const open = price + 0.2
        const close = price - 0.9
        rows.push({ open, close, high: open + 0.45, low: close - 0.5 })
        price = close
      } else {
        const prevOpen = rows[count - 2].open
        const open = price - 0.45
        const close = prevOpen + 1.4
        rows.push({ open, close, high: close + 0.5, low: open - 0.6 })
      }
    }
  } else {
    let price = 170
    for (let i = 0; i < count; i++) {
      if (i < count - 3) {
        const open = price
        const close = open - 1.25 - (i % 3 === 0 ? 0.35 : 0)
        rows.push({ open, close, high: open + 0.6, low: close - 0.7 })
        price = close + 0.15
      } else if (i === count - 3) {
        const open = price - 0.4
        const close = price + 0.8
        rows.push({ open, close, high: close + 0.6, low: open - 0.5 })
        price = close
      } else if (i === count - 2) {
        const open = price - 0.2
        const close = price + 0.9
        rows.push({ open, close, high: close + 0.5, low: open - 0.45 })
        price = close
      } else {
        const prevOpen = rows[count - 2].open
        const open = price + 0.45
        const close = prevOpen - 1.4
        rows.push({ open, close, high: open + 0.6, low: close - 0.5 })
      }
    }
  }

  const minP = Math.min(...rows.map((r) => r.low)) - 3
  const maxP = Math.max(...rows.map((r) => r.high)) + 3
  const yOf = (p: number) => chart.y + ((maxP - p) / (maxP - minP)) * chart.h
  for (let i = 0; i < count; i++) {
    const r = rows[i]
    const x = chart.x + 30 + i * step
    const oY = yOf(r.open)
    const cY = yOf(r.close)
    const hY = yOf(r.high)
    const lY = yOf(r.low)
    const color: RGBA = r.close >= r.open ? [0, 200, 120, 255] : [255, 70, 70, 255]
    for (let yy = Math.round(hY); yy <= Math.round(lY); yy++) {
      setPx(data, width, height, x + 5, yy, color)
      setPx(data, width, height, x + 6, yy, color)
    }
    const top = Math.min(oY, cY)
    const bot = Math.max(oY, cY)
    drawRect(data, width, height, x, top, candleW, Math.max(6, bot - top), color)
  }
  return { width, height, data }
}

function blankImage(width: number, height: number, value = 128): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = value
    data[i * 4 + 1] = value
    data[i * 4 + 2] = value
    data[i * 4 + 3] = 255
  }
  return data
}

const FIXED = new Date('2026-12-23T12:00:00.000Z')

async function pipelineFromPixels(
  width: number,
  height: number,
  data: Uint8ClampedArray,
  label: string,
): Promise<{ extraction: ChartExtraction; result: AnalysisResult; elapsedMs: number }> {
  const t0 = performance.now()
  const extraction = extractChartFromImageData(width, height, data)
  const visualRecognition = recognizeVisualIndicatorsFromPixels(width, height, data, extraction)
  const result = await analyzeChartFromExtraction({
    extraction,
    visualRecognition,
    candles: extraction.candles,
    options: { executionProfile: 'completo', riskProfile: 'conservador', recognitionMode: 'hybrid' },
    analysisTime: FIXED,
    inputMeta: { imageHash: `multi-engine-${label}`, fileName: `multi_engine_${label}.rgba` },
  })
  return { extraction, result, elapsedMs: performance.now() - t0 }
}

const VALID_STATUS = ['success', 'partial', 'insufficient_data', 'unavailable', 'error', 'timeout']
const VALID_BIAS = ['bullish', 'bearish', 'neutral', 'no_edge']

async function run(): Promise<void> {
  const upPixels = renderChart('up')
  const up = await pipelineFromPixels(upPixels.width, upPixels.height, upPixels.data, 'up')
  const exUp = up.extraction
  const resUp = up.result
  const meUp = resUp.multiEngine

  check('imagem ALTA: extração ok e candles suficientes', exUp.ok && exUp.candles.length >= 35, `candles=${exUp.candles.length}`)
  const pmUp = exUp.imageQualityMetrics
  check(
    'imagem ALTA: métricas de pixel reais anexadas na extração',
    !!pmUp && pmUp.width === 1200 && pmUp.height === 800 && pmUp.sampledPixels > 0 && pmUp.contrast > 10 && pmUp.sharpnessScore > 5 && pmUp.colorFraction > 0.001 && !Number.isNaN(Date.parse(pmUp.computedAt)),
    pmUp ? `contrast=${pmUp.contrast} sharp=${pmUp.sharpnessScore} noise=${pmUp.noiseScore} color=${pmUp.colorFraction} bright=${pmUp.brightness}` : 'ausente',
  )
  check('imagem ALTA: multiEngine anexado ao resultado legado', !!meUp && meUp.modelVersion === MULTI_ENGINE_MODEL_VERSION)
  check('imagem ALTA: pipeline legado preservado (sinal/direção/engineVersion)', resUp.signal === 'CALL' || resUp.direction === 'CALL', `signal=${resUp.signal} direction=${resUp.direction}`)
  check('imagem ALTA: legado registrado no multiEngine sem alteração', !!meUp && meUp.legacyEngineResult.present === true && meUp.legacyEngineResult.signal === resUp.signal && meUp.legacyEngineResult.direction === resUp.direction && meUp.legacyEngineResult.engineVersion === resUp.engineVersion && meUp.legacyEngineResult.consensusDirection === resUp.consensus.direction)
  check('imagem ALTA: consenso multi-motor preserva explicitamente o legado', meUp?.consensus.data?.legacyPreserved === true && meUp.consensus.data?.votes.some((v) => v.source === 'legacy') === true)

  const iqUp = meUp?.imageQuality
  check('imagem ALTA: motor de qualidade usa métricas reais e aprova a imagem', iqUp?.data?.canAnalyze === true && iqUp.status !== 'insufficient_data' && iqUp.data?.metrics?.width === 1200 && iqUp.data?.metrics?.sharpnessScore === pmUp?.sharpnessScore, `score=${iqUp?.data?.imageQualityScore} grade=${iqUp?.data?.grade} status=${iqUp?.status}`)
  check('imagem ALTA: 14 motores com status válidos e sem erro/timeout', meUp?.engineStatuses.length === 14 && meUp.engineStatuses.every((s) => VALID_STATUS.includes(s.status)) && !meUp.engineStatuses.some((s) => s.status === 'error' || s.status === 'timeout'), meUp?.engineStatuses.map((s) => `${s.engineId}:${s.status}`).join(' '))
  const keyEngines = ['candlesticks', 'trendRegime', 'priceAction', 'supportResistance', 'chartPatterns', 'indicators', 'movingAverages', 'reversalExhaustion', 'strategies', 'volatilityRisk', 'nextM1', 'consensus']
  check('imagem ALTA: motores técnicos produziram resultado (success/partial)', keyEngines.every((id) => ['success', 'partial'].includes(meUp?.enginesResults[id]?.status ?? '')), keyEngines.map((id) => `${id}:${meUp?.enginesResults[id]?.status}`).join(' '))
  check('imagem ALTA: volume indisponível sem série real (não inventa volume)', meUp?.volumeAnalysis.data?.available === false && meUp.volumeAnalysis.data?.lastVolume === null && meUp.volumeAnalysis.data?.relativeVolume === null && ['unavailable', 'partial'].includes(meUp.volumeAnalysis.status), `status=${meUp?.volumeAnalysis.status}`)
  const trendUpData = meUp?.trendAnalysis.data
  check(
    'imagem ALTA: estrutura/tendência dominante de alta reconhecida nos pixels',
    meUp?.dominantTrend === 'ALTA' &&
      trendUpData?.structureTrend === 'ALTA' &&
      (meUp.trendAnalysis.bias === 'bullish'
        ? (meUp.trendAnalysis.biasScore ?? 0) > 0
        : meUp.trendAnalysis.bias === 'neutral' && trendUpData?.structureScore === 0 && trendUpData.regimeReasons.some((r) => /Varredura|liquidez/i.test(r))),
    `trend=${meUp?.dominantTrend} bias=${meUp?.trendAnalysis.bias} score=${meUp?.trendAnalysis.biasScore} struct=${trendUpData?.structureTrend}/${trendUpData?.structureScore}`,
  )
  check('imagem ALTA: S/R e figuras populados a partir dos pixels', (meUp?.supportZones.length ?? 0) + (meUp?.resistanceZones.length ?? 0) > 0 && (meUp?.chartPatterns.data?.patterns.length ?? 0) > 0, `zonas=${(meUp?.supportZones.length ?? 0) + (meUp?.resistanceZones.length ?? 0)} figuras=${meUp?.chartPatterns.data?.patterns.length}`)
  check('imagem ALTA: candlesticks com achados mapeados', (meUp?.candlestickPatterns.data?.findings.length ?? 0) > 0, (meUp?.candlestickPatterns.data?.findings ?? []).slice(0, 3).map((f) => `${f.id}:${f.direction}`).join(','))
  check('imagem ALTA: consenso com ação válida e coerente com o score', ['CALL', 'PUT', 'WAIT'].includes(meUp?.consensus.data?.action ?? '') && (meUp?.consensus.data?.action === 'WAIT' || Math.sign(meUp!.consensus.data!.score) === (meUp!.consensus.data!.action === 'CALL' ? 1 : -1)), `action=${meUp?.consensus.data?.action} dir=${meUp?.consensus.data?.direction} score=${meUp?.consensus.data?.score} conf=${meUp?.consensus.data?.confidenceInternal}`)
  check('imagem ALTA: consenso não emite CALL/PUT com confiança interna abaixo do mínimo', meUp?.consensus.data?.action === 'WAIT' || (meUp?.consensus.data?.confidenceInternal ?? 0) >= CONFIG.consensusThresholds.minConfidenceForAction, `action=${meUp?.consensus.data?.action} conf=${meUp?.consensus.data?.confidenceInternal} min=${CONFIG.consensusThresholds.minConfidenceForAction}`)
  check('imagem ALTA: abstenção do M1 aparece como conflito explícito no consenso', meUp?.nextM1Prediction.data?.predictedDirection !== 'no_edge' || (meUp?.consensus.data?.conflicts.some((c) => /M1 absteve-se/i.test(c)) === true && (meUp?.consensus.data?.action === 'WAIT' || (meUp?.consensus.data?.confidenceInternal ?? 99) <= 50)))
  check('imagem ALTA: probabilidade calibrada/win rate nulos', meUp?.calibratedProbability === null && meUp?.historicalWinRate === null && meUp?.consensus.data?.calibratedProbability === null && meUp?.consensus.data?.historicalWinRate === null)
  const m1Up = meUp?.nextM1Prediction.data
  check('imagem ALTA: nextM1 com alvo/evidências/abstenção e calibração declarada', !!m1Up && m1Up.expectedHorizon === 'próximo candle M1' && m1Up.targetDefinition.length > 0 && m1Up.components.length === 10 && m1Up.calibrationStatus === 'uncalibrated_heuristic' && Array.isArray(m1Up.reasonsForAbstention) && Array.isArray(m1Up.conflictingEvidence) && m1Up.evidenceForUp.length + m1Up.evidenceForDown.length >= 0, `pred=${m1Up?.predictedDirection} score=${m1Up?.score} conf=${m1Up?.confidenceScore} abst=${m1Up?.reasonsForAbstention.length}`)
  check('imagem ALTA: probabilidades do M1 nulas em abstenção ou marcadas como não calibradas', m1Up?.predictedDirection === 'no_edge' ? m1Up.probabilityUp === null && m1Up.probabilityDown === null && m1Up.probabilityNeutral === null : /NÃO calibradas/i.test(m1Up?.probabilityNote ?? '') && m1Up!.probabilityUp !== null && Math.abs((m1Up!.probabilityUp! + m1Up!.probabilityDown! + m1Up!.probabilityNeutral!) - 1) < 0.002)
  check('imagem ALTA: resultado completo serializável (com snapshot)', (() => { try { return JSON.stringify(resUp).length > 5000 && (!resUp.snapshot || JSON.stringify(resUp.snapshot).length > 5000) } catch { return false } })(), `json=${JSON.stringify(resUp).length} chars`)
  const hasFormingUp = !!exUp.visionMeta?.formingCandleDetected || exUp.candles.some((c) => c.possiblyForming)
  check(
    'imagem ALTA: candle em formação (se detectado) é coerente e excluído',
    hasFormingUp
      ? meUp?.extractionSummary.formingCandleIndex !== null && meUp.extractionSummary.closedCandleCount === exUp.candles.length - 1 && m1Up?.formingCandlePresent === true && /excluído/i.test(m1Up?.evaluationBasis ?? '')
      : meUp?.extractionSummary.formingCandleIndex === null && meUp?.extractionSummary.closedCandleCount === exUp.candles.length && m1Up?.formingCandlePresent === false,
    `formando=${hasFormingUp} total=${exUp.candles.length} fechados=${meUp?.extractionSummary.closedCandleCount} formIdx=${meUp?.extractionSummary.formingCandleIndex}`,
  )

  // ----- Baixa -----
  const downPixels = renderChart('down')
  const down = await pipelineFromPixels(downPixels.width, downPixels.height, downPixels.data, 'down')
  const meDown = down.result.multiEngine
  check('imagem BAIXA: extração ok + métricas reais', down.extraction.ok && down.extraction.candles.length >= 35 && !!down.extraction.imageQualityMetrics && down.extraction.imageQualityMetrics.contrast > 10)
  check('imagem BAIXA: pipeline legado preservado (PUT)', down.result.signal === 'PUT' || down.result.direction === 'PUT', `signal=${down.result.signal} direction=${down.result.direction}`)
  const trendDownData = meDown?.trendAnalysis.data
  check(
    'imagem BAIXA: estrutura/tendência dominante de baixa reconhecida nos pixels',
    meDown?.dominantTrend === 'BAIXA' &&
      trendDownData?.structureTrend === 'BAIXA' &&
      (meDown.trendAnalysis.bias === 'bearish'
        ? (meDown.trendAnalysis.biasScore ?? 0) < 0
        : meDown.trendAnalysis.bias === 'neutral' && trendDownData?.structureScore === 0 && trendDownData.regimeReasons.some((r) => /Varredura|liquidez/i.test(r))),
    `trend=${meDown?.dominantTrend} bias=${meDown?.trendAnalysis.bias} score=${meDown?.trendAnalysis.biasScore} struct=${trendDownData?.structureTrend}/${trendDownData?.structureScore}`,
  )
  check('imagem BAIXA: consenso com ação válida e coerente', !!meDown && ['CALL', 'PUT', 'WAIT'].includes(meDown.consensus.data?.action ?? '') && (meDown.consensus.data?.action === 'WAIT' || Math.sign(meDown.consensus.data!.score) === (meDown.consensus.data!.action === 'CALL' ? 1 : -1)), `action=${meDown?.consensus.data?.action} score=${meDown?.consensus.data?.score} conf=${meDown?.consensus.data?.confidenceInternal}`)
  check('imagem BAIXA: nextM1 sem forçar sinal (direção válida; PUT/WAIT)', meDown?.nextM1Prediction.data?.legacyDirection === 'PUT' || meDown?.nextM1Prediction.data?.legacyDirection === 'WAIT', `pred=${meDown?.nextM1Prediction.data?.predictedDirection} legacy=${meDown?.nextM1Prediction.data?.legacyDirection} conf=${meDown?.nextM1Prediction.data?.confidenceScore}`)
  check('imagem BAIXA: 14 motores sem erro/timeout', meDown?.engineStatuses.length === 14 && meDown.engineStatuses.every((s) => VALID_STATUS.includes(s.status)) && !meDown.engineStatuses.some((s) => s.status === 'error' || s.status === 'timeout'))

  // ----- Imagem em branco: validação deve rejeitar -----
  const blankW = 800
  const blankH = 600
  const blankData = blankImage(blankW, blankH)
  const exBlank = extractChartFromImageData(blankW, blankH, blankData)
  const pmBlank = exBlank.imageQualityMetrics
  check('imagem em branco: métricas detectam ausência de sinal', !!pmBlank && pmBlank.contrast < 1 && pmBlank.sharpnessScore < 1 && pmBlank.colorFraction === 0, pmBlank ? `contrast=${pmBlank.contrast} sharp=${pmBlank.sharpnessScore} color=${pmBlank.colorFraction}` : 'sem métricas')
  check('imagem em branco: extração não produz candles', exBlank.candles.length === 0 && exBlank.ok === false, `candles=${exBlank.candles.length} ok=${exBlank.ok}`)
  const iqBlank = analyzeImageQuality({ extraction: exBlank, pixelMetrics: exBlank.imageQualityMetrics })
  check('imagem em branco: motor de qualidade rejeita (canAnalyze=false)', iqBlank.data?.canAnalyze === false && iqBlank.status === 'insufficient_data' && iqBlank.data?.grade === 'Insuficiente' && iqBlank.bias === 'no_edge' && iqBlank.data?.imageWarnings.some((w) => /sem sinal visual|contraste|nitidez/i.test(w)), `score=${iqBlank.data?.imageQualityScore}`)
  const blankAnalysis = await runMultiEngineAnalysis({ extraction: exBlank, candles: exBlank.candles, analysisTime: FIXED })
  check('imagem em branco: consenso multi-motor abstém (WAIT)', blankAnalysis.consensus.data?.action === 'WAIT' && blankAnalysis.consensus.data?.direction === 'no_edge' && (blankAnalysis.consensus.data?.abstentionReasons.length ?? 0) > 0, blankAnalysis.consensus.data?.abstentionReasons.slice(0, 2).join(' | '))
  check('imagem em branco: nextM1 abstém sem probabilidades', blankAnalysis.nextM1Prediction.data?.predictedDirection === 'no_edge' && blankAnalysis.nextM1Prediction.data?.probabilityUp === null && blankAnalysis.nextM1Prediction.data?.probabilityDown === null && blankAnalysis.nextM1Prediction.data?.legacyDirection === 'WAIT')
  check('imagem em branco: motores técnicos em insufficient_data (sem invenção)', ['candlesticks', 'trendRegime', 'priceAction', 'supportResistance', 'chartPatterns', 'indicators', 'movingAverages', 'reversalExhaustion', 'strategies', 'volatilityRisk', 'nextM1'].every((id) => blankAnalysis.enginesResults[id]?.status === 'insufficient_data') && blankAnalysis.enginesResults.volume?.status === 'unavailable')

  // ----- Imagem minúscula: resolução inadequada -----
  const tinyW = 120
  const tinyH = 90
  const tinyData = blankImage(tinyW, tinyH, 20)
  const exTiny = extractChartFromImageData(tinyW, tinyH, tinyData)
  const pmTiny = exTiny.imageQualityMetrics
  check('imagem minúscula: métricas registram resolução real', !!pmTiny && pmTiny.width === 120 && pmTiny.height === 90)
  const iqTiny = analyzeImageQuality({ extraction: exTiny, pixelMetrics: pmTiny })
  check('imagem minúscula: resolução inadequada é sinalizada e bloqueada', iqTiny.data?.canAnalyze === false && (iqTiny.data?.imageWarnings ?? []).some((w) => /Resolução abaixo/i.test(w)) && iqTiny.data?.resolution.width === 120 && iqTiny.status === 'insufficient_data')

  // ----- Imagem ruidosa: métricas de ruído devem refletir pixels -----
  const noisyData = new Uint8ClampedArray(upPixels.data)
  let seed = 424242
  const rnd = () => {
    seed = (1103515245 * seed + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  for (let i = 0; i < noisyData.length; i += 4) {
    const d = Math.round((rnd() - 0.5) * 160)
    noisyData[i] = Math.max(0, Math.min(255, noisyData[i] + d))
    noisyData[i + 1] = Math.max(0, Math.min(255, noisyData[i + 1] + d))
    noisyData[i + 2] = Math.max(0, Math.min(255, noisyData[i + 2] + d))
  }
  const exNoisy = extractChartFromImageData(upPixels.width, upPixels.height, noisyData)
  const pmNoisy = exNoisy.imageQualityMetrics
  check('imagem ruidosa: noiseScore sobe em relação à imagem limpa', !!pmNoisy && !!pmUp && pmNoisy.noiseScore > pmUp.noiseScore, `ruído=${pmNoisy?.noiseScore} limpo=${pmUp?.noiseScore}`)
  const ctxNoisy = buildSharedContext({ extraction: exNoisy, candles: exNoisy.candles, analysisTime: FIXED })
  const iqNoisy = analyzeImageQuality({ extraction: exNoisy, pixelMetrics: pmNoisy })
  check('imagem ruidosa: avaliação registra ruído e/ou perda de qualidade', iqNoisy.data?.imageWarnings.some((w) => /Ruído/i.test(w)) || (iqNoisy.data?.imageQualityScore ?? 99) < (iqUp?.data?.imageQualityScore ?? 0) || !exNoisy.ok, `score=${iqNoisy.data?.imageQualityScore} warnings=${(iqNoisy.data?.imageWarnings ?? []).slice(0, 2).join(' ; ')}`)
  check('imagem ruidosa: contexto compartilhado registra métricas de ruído', ctxNoisy.pixelMetrics?.width === 1200 && (ctxNoisy.pixelMetrics?.noiseScore ?? 0) > 0, `noise=${ctxNoisy.pixelMetrics?.noiseScore} quality=${ctxNoisy.baseDataQuality}`)

  // ----- Determinismo e performance E2E -----
  const upAgain = await pipelineFromPixels(upPixels.width, upPixels.height, upPixels.data, 'up')
  const meAgain = upAgain.result.multiEngine
  check('E2E: mesma imagem produz mesmos candles/métricas', upAgain.extraction.candles.length === exUp.candles.length && upAgain.extraction.imageQualityMetrics?.sharpnessScore === pmUp?.sharpnessScore && upAgain.extraction.imageQualityMetrics?.contrast === pmUp?.contrast)
  check('E2E: decisões multi-motor determinísticas (exceto analysisId)', meAgain?.consensus.data?.action === meUp?.consensus.data?.action && meAgain?.consensus.data?.score === meUp?.consensus.data?.score && meAgain?.nextM1Prediction.data?.predictedDirection === meUp?.nextM1Prediction.data?.predictedDirection && meAgain?.nextM1Prediction.data?.score === meUp?.nextM1Prediction.data?.score && meAgain?.analysisId !== meUp?.analysisId)
  check('E2E: campos legados determinísticos', upAgain.result.signal === resUp.signal && upAgain.result.direction === resUp.direction && upAgain.result.consensus.setupQuality === resUp.consensus.setupQuality)

  const times = [up.elapsedMs, down.elapsedMs, upAgain.elapsedMs]
  const maxMs = Math.max(...times)
  check('E2E: extração + pipeline completo em < 5000ms por imagem 1200x800', maxMs < 5000, `tempos=${times.map((t) => t.toFixed(0)).join('ms, ')}ms (máx ${maxMs.toFixed(0)}ms)`)

  console.log(`\nRESULTADO MULTI-ENGINE IMAGEM: ${passes} PASS / ${fails} FAIL`)
  if (fails > 0) throw new Error(`${fails} verificação(ões) E2E falharam`)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
