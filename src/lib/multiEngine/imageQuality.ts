import type { ChartExtraction } from '../engine/types'
import { CONFIG } from './config'
import type {
  EngineOutput,
  EngineResult,
  ImagePixelMetrics,
  ImageQualityGrade,
  ImageQualityReport,
} from './types'
import { clamp, engineResult, round, uniqStrings } from './utils'

function lumAt(data: Uint8ClampedArray, width: number, height: number, x: number, y: number): number {
  const xi = clamp(Math.round(x), 0, width - 1)
  const yi = clamp(Math.round(y), 0, height - 1)
  const i = (yi * width + xi) * 4
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
}

/**
 * Métricas mensuráveis de qualidade de imagem (proxy, sem OCR/IA).
 * - `sharpnessScore`: energia média de bordas (gradiente) normalizada 0-100.
 * - `noiseScore`: energia de alta frequência (Laplaciano) normalizada 0-100.
 * - `contrast`: desvio padrão da luminância (0-255).
 * - `brightness`: média da luminância (0-255).
 */
export function computePixelMetrics(
  width: number,
  height: number,
  data: Uint8ClampedArray,
  now = new Date(),
): ImagePixelMetrics | null {
  const w = Math.floor(width)
  const h = Math.floor(height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null
  if (!data || data.length < w * h * 4) return null
  const total = w * h
  const step = Math.max(1, Math.floor(Math.sqrt(total / 60000)))
  let n = 0
  let sumLum = 0
  let sumLumSq = 0
  let sumEdge = 0
  let sumHf = 0
  let dark = 0
  let bright = 0
  let colored = 0

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      sumLum += lum
      sumLumSq += lum * lum
      if (lum < 45) dark++
      if (lum > 210) bright++
      if (Math.max(r, g, b) - Math.min(r, g, b) > 30) colored++
      n++

      const xr = Math.min(w - 1, x + step)
      const yd = Math.min(h - 1, y + step)
      const gx = Math.abs(lumAt(data, w, h, xr, y) - lum)
      const gy = Math.abs(lumAt(data, w, h, x, yd) - lum)
      sumEdge += gx + gy

      const l = lumAt(data, w, h, x - 1, y)
      const rr = lumAt(data, w, h, x + 1, y)
      const u = lumAt(data, w, h, x, y - 1)
      const d = lumAt(data, w, h, x, y + 1)
      sumHf += Math.abs(4 * lum - l - rr - u - d) / 4
    }
  }
  if (n === 0) return null
  const mean = sumLum / n
  const variance = Math.max(0, sumLumSq / n - mean * mean)
  const contrast = Math.sqrt(variance)
  const edgeMean = sumEdge / n
  const hfMean = sumHf / n
  return {
    width: w,
    height: h,
    sampledPixels: n,
    brightness: round(mean, 2),
    contrast: round(contrast, 2),
    sharpnessScore: round(clamp((edgeMean / 12) * 100, 0, 100), 1),
    noiseScore: round(clamp((hfMean / 18) * 100, 0, 100), 1),
    darkFraction: round(dark / n, 3),
    brightFraction: round(bright / n, 3),
    hfEnergy: round(hfMean, 3),
    colorFraction: round(colored / n, 3),
    computedAt: now.toISOString(),
  }
}

function gradeOf(score: number): ImageQualityGrade {
  if (score >= CONFIG.imageQuality.excellent) return 'Excelente'
  if (score >= CONFIG.imageQuality.good) return 'Boa'
  if (score >= CONFIG.imageQuality.limited) return 'Limitada'
  return 'Insuficiente'
}

export interface ImageQualityInput {
  extraction: ChartExtraction
  pixelMetrics?: ImagePixelMetrics | null
}

export function analyzeImageQuality(input: ImageQualityInput): EngineResult<ImageQualityReport> {
  const startedAt = Date.now()
  const ex = input.extraction
  const metrics = input.pixelMetrics ?? ex.imageQualityMetrics ?? null
  const candleCount = Array.isArray(ex.candles) ? ex.candles.length : 0
  const warnings: string[] = [...(ex.qualityIssues || [])]
  const limitations: string[] = [...(ex.qualityIssues || [])]
  let score = Number.isFinite(ex.qualityScore) ? ex.qualityScore : 0
  if (!ex.ok) {
    score = Math.min(score, 25)
    limitations.push('Extração marcada como inválida (ok=false); qualidade limitada.')
  }
  let metricsUnusable = false

  if (metrics) {
    const minDim = Math.min(metrics.width, metrics.height)
    const pixels = metrics.width * metrics.height
    if (minDim < CONFIG.imageQuality.minImageDimension || pixels < CONFIG.imageQuality.minPixelCount) {
      score -= 12
      warnings.push('Resolução abaixo do recomendado (mínimo ~320 px no menor lado e ~180 mil pixels).')
    }
    if (metrics.contrast < 10) {
      score -= 10
      warnings.push('Contraste muito baixo entre candles/fundo; risco de leitura parcial.')
    }
    if (metrics.brightness < 8 || metrics.brightness > 246) {
      score -= 10
      warnings.push('Brilho extremo (imagem quase toda escura ou estourada).')
    }
    if (metrics.sharpnessScore < 12) {
      score -= 15
      warnings.push('Baixa nitidez/desfoque detectado (energia de bordas baixa).')
    } else if (metrics.sharpnessScore < 25) {
      score -= 5
      warnings.push('Nitidez limitada; bordas dos candles podem estar suaves.')
    }
    if (metrics.noiseScore > 80) {
      score -= 18
      warnings.push('Ruído/alta frequência muito elevado; possível compressão ou interferência.')
    } else if (metrics.noiseScore > 58) {
      score -= 10
      warnings.push('Ruído elevado detectado; extração pode conter artefatos.')
    }
    if (metrics.colorFraction < 0.001) {
      score -= 8
      warnings.push('Poucos pixels coloridos; pode não haver candles reconhecíveis.')
    }
    metricsUnusable = (metrics.contrast < 3 && metrics.sharpnessScore < 5) || metrics.brightness < 4 || metrics.brightness > 251
    if (metricsUnusable) {
      score = Math.min(score, 22)
      warnings.push('Imagem sem sinal visual utilizável (contraste/nitidez extremamente baixos ou brilho saturado).')
    }
  } else {
    limitations.push('Métricas de pixel indisponíveis: qualidade estimada apenas pela extração existente.')
  }

  if (candleCount === 0) {
    score = Math.min(score, 5)
    limitations.push('Nenhum candle detectado; não há série para os motores técnicos.')
  } else {
    if (candleCount < 5) {
      score = Math.min(score, 18)
      limitations.push('Menos de 5 candles: insuficiente para análise técnica confiável.')
    } else if (candleCount < 10) {
      score -= 14
      warnings.push('Poucos candles (5 a 9): indicadores e padrões ficam limitados.')
    } else if (candleCount < 20) {
      score -= 6
      warnings.push('Quantidade moderada de candles (<20): indicadores longos podem ficar indisponíveis.')
    }
  }

  const area = ex.chartArea
  if (!area) {
    score -= 8
    limitations.push('Área útil do gráfico não identificada.')
  } else if (ex.imageWidth > 0 && ex.imageHeight > 0) {
    const coverage = (area.width * area.height) / (ex.imageWidth * ex.imageHeight)
    if (coverage < 0.1) {
      score -= 10
      warnings.push('Área do gráfico ocupa menos de 10% da imagem; possível corte ou excesso de UI.')
    }
    if (area.x <= 1 || area.y <= 1 || area.x + area.width >= ex.imageWidth - 1 || area.y + area.height >= ex.imageHeight - 1) {
      warnings.push('Área do gráfico toca as bordas da imagem; podem faltar candles ou rótulos.')
      limitations.push('Gráfico possivelmente cortado nas bordas; valores ausentes não são presumidos.')
    }
  }

  const hasForming = ex.candles.some((c) => c.possiblyForming) || !!ex.visionMeta?.formingCandleDetected
  if (hasForming) {
    limitations.push('Candle atual em formação: leitura provisória; o fechamento não é tratado como conhecido.')
  }

  limitations.push('Sem OCR confiável: eixos de preço/tempo e segundos restantes não são lidos automaticamente.')
  limitations.push('Escala em pixels normalizada; preços absolutos não são inferidos sem calibração de eixo.')

  score = Math.round(clamp(score, 0, 100))
  const grade = gradeOf(score)
  const canAnalyze = !!ex.ok && candleCount >= CONFIG.minCandlesForAnalysis && grade !== 'Insuficiente' && !metricsUnusable

  let candleVisibility = 0
  if (candleCount > 0) {
    candleVisibility = (ex.ok ? 50 : 15) + Math.min(30, candleCount * 0.75)
    if (metrics) candleVisibility += clamp((metrics.sharpnessScore - 20) * 0.3, -20, 18)
    candleVisibility -= Math.min(20, (ex.qualityIssues?.length ?? 0) * 4)
  }
  candleVisibility = Math.round(clamp(candleVisibility, 0, 100))
  const label: ImageQualityReport['candleVisibilityLabel'] =
    candleCount === 0 || !ex.ok ? 'ruim' : candleVisibility >= 68 ? 'boa' : candleVisibility >= 38 ? 'parcial' : 'ruim'

  const report: ImageQualityReport = {
    imageQualityScore: score,
    grade,
    canAnalyze,
    imageWarnings: uniqStrings(warnings, 14),
    visibleChartArea: area ? { x: area.x, y: area.y, width: area.width, height: area.height } : null,
    estimatedCandleCount: candleCount,
    candleVisibility,
    candleVisibilityLabel: label,
    priceAxisVisibility: ex.scale === 'axis-estimated' ? 'estimada' : 'nao_legivel_sem_ocr',
    timeAxisVisibility: ex.timeframe !== 'UNKNOWN' ? 'parcial' : 'nao_legivel_sem_ocr',
    extractionLimitations: uniqStrings(limitations, 14),
    metrics,
    extractionMethod: ex.imageWidth > 0 ? 'pixel-geometry' : 'precomputed',
    calibrationStatus: ex.scale === 'axis-estimated' ? 'axis-estimated' : 'pixel-normalized',
    detectedFormingCandle: hasForming,
    candleCount,
    resolution: { width: ex.imageWidth || 0, height: ex.imageHeight || 0 },
    notes: [...(ex.notes || [])].slice(0, 12),
  }

  const evidence: EngineOutput<ImageQualityReport>['evidence'] = [
    { label: 'Qualidade da imagem', value: `${score}/100 (${grade})` },
    { label: 'Candles estimados', value: String(candleCount) },
  ]
  if (metrics) {
    evidence.push({ label: 'Nitidez / ruído (proxy)', value: `${metrics.sharpnessScore}/100 · ${metrics.noiseScore}/100` })
    evidence.push({ label: 'Contraste / brilho', value: `${metrics.contrast} · ${metrics.brightness}` })
  }
  if (ex.visionMeta?.roiSource) evidence.push({ label: 'Origem da ROI', value: String(ex.visionMeta.roiSource) })

  const status: EngineOutput<ImageQualityReport>['status'] =
    !canAnalyze ? 'insufficient_data' : report.imageWarnings.length > 0 ? 'partial' : 'success'

  return engineResult<ImageQualityReport>('imageQuality', startedAt, {
    status,
    data: report,
    bias: canAnalyze ? 'neutral' : 'no_edge',
    biasScore: 0,
    confidence: score,
    dataQuality: score,
    usedData: ['extraction', 'pixels'],
    unavailableData: metrics ? [] : ['métricas de pixel'],
    limitations: report.extractionLimitations,
    warnings: report.imageWarnings,
    evidence,
  })
}
