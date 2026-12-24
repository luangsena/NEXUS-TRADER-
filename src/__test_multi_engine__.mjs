// src/lib/multiEngine/types.ts
var MULTI_ENGINE_MODEL_VERSION = "1.0.0-multi-motor-m1";
var MULTI_ENGINE_CONFIG_VERSION = "m1-2026.12-v1";

// src/lib/multiEngine/config.ts
var CONFIG = {
  version: MULTI_ENGINE_CONFIG_VERSION,
  minCandlesForAnalysis: 5,
  minClosedCandlesForDecision: 5,
  minCandlesForIndicators: 20,
  defaultTimeoutMs: 2500,
  maxFindings: 20,
  maxPatterns: 19,
  maxEvidence: 8,
  engineVersions: {
    imageQuality: "1.0.0",
    candlesticks: "1.0.0",
    trendRegime: "1.0.0",
    priceAction: "1.0.0",
    supportResistance: "1.0.0",
    chartPatterns: "1.1.0",
    indicators: "1.0.0",
    movingAverages: "1.0.0",
    volume: "1.0.0",
    reversalExhaustion: "1.0.0",
    strategies: "1.0.0",
    volatilityRisk: "1.0.0",
    nextM1: "1.0.0",
    consensus: "1.0.0"
  },
  engineNames: {
    imageQuality: "Valida\xE7\xE3o e qualidade da imagem",
    candlesticks: "Motor de candlesticks",
    trendRegime: "Motor de tend\xEAncia e regime",
    priceAction: "Motor de price action e estrutura",
    supportResistance: "Motor de suporte, resist\xEAncia e zonas",
    chartPatterns: "Motor de padr\xF5es gr\xE1ficos",
    indicators: "Motor de indicadores t\xE9cnicos",
    movingAverages: "Motor de m\xE9dias m\xF3veis",
    volume: "Motor de volume e press\xE3o",
    reversalExhaustion: "Motor de revers\xE3o, exaust\xE3o e continua\xE7\xE3o",
    strategies: "Motor de estrat\xE9gias",
    volatilityRisk: "Motor de volatilidade e risco",
    nextM1: "Motor de previs\xE3o do pr\xF3ximo candle M1",
    consensus: "Motor de consenso e confiabilidade"
  },
  /**
   * Pesos-base do consenso multi-motor (configuráveis/versionados).
   * `nextM1` NÃO vota: é derivado dos demais motores (evita dupla contagem).
   * `volatilityRisk` tem viés neutro por definição (só dilui levemente o denominador).
   */
  consensusWeights: {
    legacy: 1.6,
    strategies: 1.1,
    trendRegime: 1,
    movingAverages: 0.7,
    priceAction: 0.9,
    supportResistance: 0.6,
    chartPatterns: 0.7,
    candlesticks: 0.8,
    indicators: 0.8,
    reversalExhaustion: 0.9,
    volume: 0.4,
    volatilityRisk: 0.2
  },
  consensusFamilies: {
    legacy: "legacy",
    strategies: "strategies",
    trendRegime: "trend",
    movingAverages: "trend",
    priceAction: "structure",
    supportResistance: "structure",
    chartPatterns: "structure",
    candlesticks: "candles",
    indicators: "momentum",
    reversalExhaustion: "reversal",
    volume: "volume",
    volatilityRisk: "risk"
  },
  /** Teto de contribuição somada por família (evita redundância). */
  consensusFamilyCaps: {
    legacy: 1.8,
    strategies: 1.2,
    trend: 1.2,
    structure: 1.3,
    candles: 0.8,
    momentum: 0.8,
    reversal: 0.9,
    volume: 0.4,
    risk: 0.2
  },
  consensusThresholds: {
    minNormalizedScore: 0.1,
    minAgreement: 0.52,
    minAlignedFamilies: 2,
    conflictRatioBlock: 0.62,
    minDataQuality: 32,
    /** Confiança interna mínima para emitir CALL/PUT; abaixo disso o consenso abstém (WAIT). */
    minConfidenceForAction: 40
  },
  imageQuality: {
    minImageDimension: 320,
    minPixelCount: 18e4,
    excellent: 80,
    good: 60,
    limited: 40
  },
  volatility: {
    atrPctHigh: { M1: 0.18, M2: 0.22, M5: 0.35, M15: 0.55, M30: 0.7, UNKNOWN: 0.35 },
    atrPctLow: { M1: 0.035, M2: 0.045, M5: 0.07, M15: 0.1, M30: 0.12, UNKNOWN: 0.07 }
  },
  nextM1: {
    minScoreToSignal: 0.1,
    minScoreOutsideLateral: 0.14,
    /** Confiança interna mínima (0-100, heurística) para emitir direção; abaixo disso abstém. */
    minConfidenceToSignal: 35,
    lowConfidenceScore: 0.2,
    formingCandlePenalty: 7,
    highVolatilityPenalty: 6,
    conflictPenalty: 10
  }
};

// src/lib/multiEngine/utils.ts
var clamp = (v, min, max) => Math.min(max, Math.max(min, v));
var round = (v, digits = 2) => {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
};
function uniqStrings(list, max = 12) {
  const out = [];
  for (const s of list) {
    const t = String(s || "").trim();
    if (!t || out.includes(t)) continue;
    out.push(t);
    if (out.length >= max) break;
  }
  return out;
}
function directionToBias(dir) {
  if (dir === "CALL" || dir === "BUY") return "bullish";
  if (dir === "PUT" || dir === "SELL") return "bearish";
  return "neutral";
}
function signedFromDirection(dir, strength) {
  const s = clamp(Math.abs(strength), 0, 1);
  return dir === "CALL" ? s : dir === "PUT" ? -s : 0;
}
function engineResult(engineId, startedAt, output) {
  return {
    engineId,
    engineName: CONFIG.engineNames[engineId],
    engineVersion: CONFIG.engineVersions[engineId],
    durationMs: Math.max(0, Date.now() - startedAt),
    status: output.status,
    data: output.data,
    bias: output.bias,
    biasScore: clamp(output.biasScore, -100, 100),
    confidence: clamp(output.confidence, 0, 100),
    dataQuality: clamp(output.dataQuality, 0, 100),
    usedData: output.usedData ?? [],
    unavailableData: output.unavailableData ?? [],
    limitations: output.limitations ?? [],
    warnings: output.warnings ?? [],
    evidence: output.evidence ?? [],
    error: output.error
  };
}
function failedEngineResult(engineId, startedAt, status, message, dataQuality = 0) {
  return {
    engineId,
    engineName: CONFIG.engineNames[engineId],
    engineVersion: CONFIG.engineVersions[engineId],
    durationMs: Math.max(0, Date.now() - startedAt),
    status,
    data: null,
    bias: "no_edge",
    biasScore: 0,
    confidence: 0,
    dataQuality,
    usedData: [],
    unavailableData: [],
    limitations: [message],
    warnings: [message],
    evidence: [],
    error: message
  };
}
function makeTimeoutError(label) {
  const err = new Error(`Motor ${label} excedeu o tempo limite.`);
  err.name = "TimeoutError";
  return err;
}
async function runWithTimeout(fn, timeoutMs, label) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return await Promise.resolve().then(fn);
  let timer = null;
  try {
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(makeTimeoutError(label)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
function stableHash(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
function makeAnalysisId(time, seed) {
  const ts = Math.max(0, time.getTime()).toString(36);
  return `NEX-ME-${ts}-${stableHash(seed)}`.slice(0, 48);
}
function safePctChange(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  return (a - b) / Math.abs(b) * 100;
}
var defaultTimeoutMs = CONFIG.defaultTimeoutMs;

// src/lib/multiEngine/imageQuality.ts
function lumAt(data, width, height, x, y) {
  const xi = clamp(Math.round(x), 0, width - 1);
  const yi = clamp(Math.round(y), 0, height - 1);
  const i = (yi * width + xi) * 4;
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
}
function computePixelMetrics(width, height, data, now = /* @__PURE__ */ new Date()) {
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  if (!data || data.length < w * h * 4) return null;
  const total = w * h;
  const step = Math.max(1, Math.floor(Math.sqrt(total / 6e4)));
  let n = 0;
  let sumLum = 0;
  let sumLumSq = 0;
  let sumEdge = 0;
  let sumHf = 0;
  let dark = 0;
  let bright = 0;
  let colored = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumLum += lum;
      sumLumSq += lum * lum;
      if (lum < 45) dark++;
      if (lum > 210) bright++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 30) colored++;
      n++;
      const xr = Math.min(w - 1, x + step);
      const yd = Math.min(h - 1, y + step);
      const gx = Math.abs(lumAt(data, w, h, xr, y) - lum);
      const gy = Math.abs(lumAt(data, w, h, x, yd) - lum);
      sumEdge += gx + gy;
      const l = lumAt(data, w, h, x - 1, y);
      const rr = lumAt(data, w, h, x + 1, y);
      const u = lumAt(data, w, h, x, y - 1);
      const d = lumAt(data, w, h, x, y + 1);
      sumHf += Math.abs(4 * lum - l - rr - u - d) / 4;
    }
  }
  if (n === 0) return null;
  const mean2 = sumLum / n;
  const variance = Math.max(0, sumLumSq / n - mean2 * mean2);
  const contrast = Math.sqrt(variance);
  const edgeMean = sumEdge / n;
  const hfMean = sumHf / n;
  return {
    width: w,
    height: h,
    sampledPixels: n,
    brightness: round(mean2, 2),
    contrast: round(contrast, 2),
    sharpnessScore: round(clamp(edgeMean / 12 * 100, 0, 100), 1),
    noiseScore: round(clamp(hfMean / 18 * 100, 0, 100), 1),
    darkFraction: round(dark / n, 3),
    brightFraction: round(bright / n, 3),
    hfEnergy: round(hfMean, 3),
    colorFraction: round(colored / n, 3),
    computedAt: now.toISOString()
  };
}
function gradeOf(score) {
  if (score >= CONFIG.imageQuality.excellent) return "Excelente";
  if (score >= CONFIG.imageQuality.good) return "Boa";
  if (score >= CONFIG.imageQuality.limited) return "Limitada";
  return "Insuficiente";
}
function analyzeImageQuality(input) {
  const startedAt = Date.now();
  const ex = input.extraction;
  const metrics = input.pixelMetrics ?? ex.imageQualityMetrics ?? null;
  const candleCount = Array.isArray(ex.candles) ? ex.candles.length : 0;
  const warnings = [...ex.qualityIssues || []];
  const limitations = [...ex.qualityIssues || []];
  let score = Number.isFinite(ex.qualityScore) ? ex.qualityScore : 0;
  if (!ex.ok) {
    score = Math.min(score, 25);
    limitations.push("Extra\xE7\xE3o marcada como inv\xE1lida (ok=false); qualidade limitada.");
  }
  let metricsUnusable = false;
  if (metrics) {
    const minDim = Math.min(metrics.width, metrics.height);
    const pixels = metrics.width * metrics.height;
    if (minDim < CONFIG.imageQuality.minImageDimension || pixels < CONFIG.imageQuality.minPixelCount) {
      score -= 12;
      warnings.push("Resolu\xE7\xE3o abaixo do recomendado (m\xEDnimo ~320 px no menor lado e ~180 mil pixels).");
    }
    if (metrics.contrast < 10) {
      score -= 10;
      warnings.push("Contraste muito baixo entre candles/fundo; risco de leitura parcial.");
    }
    if (metrics.brightness < 8 || metrics.brightness > 246) {
      score -= 10;
      warnings.push("Brilho extremo (imagem quase toda escura ou estourada).");
    }
    if (metrics.sharpnessScore < 12) {
      score -= 15;
      warnings.push("Baixa nitidez/desfoque detectado (energia de bordas baixa).");
    } else if (metrics.sharpnessScore < 25) {
      score -= 5;
      warnings.push("Nitidez limitada; bordas dos candles podem estar suaves.");
    }
    if (metrics.noiseScore > 80) {
      score -= 18;
      warnings.push("Ru\xEDdo/alta frequ\xEAncia muito elevado; poss\xEDvel compress\xE3o ou interfer\xEAncia.");
    } else if (metrics.noiseScore > 58) {
      score -= 10;
      warnings.push("Ru\xEDdo elevado detectado; extra\xE7\xE3o pode conter artefatos.");
    }
    if (metrics.colorFraction < 1e-3) {
      score -= 8;
      warnings.push("Poucos pixels coloridos; pode n\xE3o haver candles reconhec\xEDveis.");
    }
    metricsUnusable = metrics.contrast < 3 && metrics.sharpnessScore < 5 || metrics.brightness < 4 || metrics.brightness > 251;
    if (metricsUnusable) {
      score = Math.min(score, 22);
      warnings.push("Imagem sem sinal visual utiliz\xE1vel (contraste/nitidez extremamente baixos ou brilho saturado).");
    }
  } else {
    limitations.push("M\xE9tricas de pixel indispon\xEDveis: qualidade estimada apenas pela extra\xE7\xE3o existente.");
  }
  if (candleCount === 0) {
    score = Math.min(score, 5);
    limitations.push("Nenhum candle detectado; n\xE3o h\xE1 s\xE9rie para os motores t\xE9cnicos.");
  } else {
    if (candleCount < 5) {
      score = Math.min(score, 18);
      limitations.push("Menos de 5 candles: insuficiente para an\xE1lise t\xE9cnica confi\xE1vel.");
    } else if (candleCount < 10) {
      score -= 14;
      warnings.push("Poucos candles (5 a 9): indicadores e padr\xF5es ficam limitados.");
    } else if (candleCount < 20) {
      score -= 6;
      warnings.push("Quantidade moderada de candles (<20): indicadores longos podem ficar indispon\xEDveis.");
    }
  }
  const area = ex.chartArea;
  if (!area) {
    score -= 8;
    limitations.push("\xC1rea \xFAtil do gr\xE1fico n\xE3o identificada.");
  } else if (ex.imageWidth > 0 && ex.imageHeight > 0) {
    const coverage = area.width * area.height / (ex.imageWidth * ex.imageHeight);
    if (coverage < 0.1) {
      score -= 10;
      warnings.push("\xC1rea do gr\xE1fico ocupa menos de 10% da imagem; poss\xEDvel corte ou excesso de UI.");
    }
    if (area.x <= 1 || area.y <= 1 || area.x + area.width >= ex.imageWidth - 1 || area.y + area.height >= ex.imageHeight - 1) {
      warnings.push("\xC1rea do gr\xE1fico toca as bordas da imagem; podem faltar candles ou r\xF3tulos.");
      limitations.push("Gr\xE1fico possivelmente cortado nas bordas; valores ausentes n\xE3o s\xE3o presumidos.");
    }
  }
  const hasForming = ex.candles.some((c) => c.possiblyForming) || !!ex.visionMeta?.formingCandleDetected;
  if (hasForming) {
    limitations.push("Candle atual em forma\xE7\xE3o: leitura provis\xF3ria; o fechamento n\xE3o \xE9 tratado como conhecido.");
  }
  limitations.push("Sem OCR confi\xE1vel: eixos de pre\xE7o/tempo e segundos restantes n\xE3o s\xE3o lidos automaticamente.");
  limitations.push("Escala em pixels normalizada; pre\xE7os absolutos n\xE3o s\xE3o inferidos sem calibra\xE7\xE3o de eixo.");
  score = Math.round(clamp(score, 0, 100));
  const grade = gradeOf(score);
  const canAnalyze = !!ex.ok && candleCount >= CONFIG.minCandlesForAnalysis && grade !== "Insuficiente" && !metricsUnusable;
  let candleVisibility = 0;
  if (candleCount > 0) {
    candleVisibility = (ex.ok ? 50 : 15) + Math.min(30, candleCount * 0.75);
    if (metrics) candleVisibility += clamp((metrics.sharpnessScore - 20) * 0.3, -20, 18);
    candleVisibility -= Math.min(20, (ex.qualityIssues?.length ?? 0) * 4);
  }
  candleVisibility = Math.round(clamp(candleVisibility, 0, 100));
  const label = candleCount === 0 || !ex.ok ? "ruim" : candleVisibility >= 68 ? "boa" : candleVisibility >= 38 ? "parcial" : "ruim";
  const report = {
    imageQualityScore: score,
    grade,
    canAnalyze,
    imageWarnings: uniqStrings(warnings, 14),
    visibleChartArea: area ? { x: area.x, y: area.y, width: area.width, height: area.height } : null,
    estimatedCandleCount: candleCount,
    candleVisibility,
    candleVisibilityLabel: label,
    priceAxisVisibility: ex.scale === "axis-estimated" ? "estimada" : "nao_legivel_sem_ocr",
    timeAxisVisibility: ex.timeframe !== "UNKNOWN" ? "parcial" : "nao_legivel_sem_ocr",
    extractionLimitations: uniqStrings(limitations, 14),
    metrics,
    extractionMethod: ex.imageWidth > 0 ? "pixel-geometry" : "precomputed",
    calibrationStatus: ex.scale === "axis-estimated" ? "axis-estimated" : "pixel-normalized",
    detectedFormingCandle: hasForming,
    candleCount,
    resolution: { width: ex.imageWidth || 0, height: ex.imageHeight || 0 },
    notes: [...ex.notes || []].slice(0, 12)
  };
  const evidence = [
    { label: "Qualidade da imagem", value: `${score}/100 (${grade})` },
    { label: "Candles estimados", value: String(candleCount) }
  ];
  if (metrics) {
    evidence.push({ label: "Nitidez / ru\xEDdo (proxy)", value: `${metrics.sharpnessScore}/100 \xB7 ${metrics.noiseScore}/100` });
    evidence.push({ label: "Contraste / brilho", value: `${metrics.contrast} \xB7 ${metrics.brightness}` });
  }
  if (ex.visionMeta?.roiSource) evidence.push({ label: "Origem da ROI", value: String(ex.visionMeta.roiSource) });
  const status = !canAnalyze ? "insufficient_data" : report.imageWarnings.length > 0 ? "partial" : "success";
  return engineResult("imageQuality", startedAt, {
    status,
    data: report,
    bias: canAnalyze ? "neutral" : "no_edge",
    biasScore: 0,
    confidence: score,
    dataQuality: score,
    usedData: ["extraction", "pixels"],
    unavailableData: metrics ? [] : ["m\xE9tricas de pixel"],
    limitations: report.extractionLimitations,
    warnings: report.imageWarnings,
    evidence
  });
}

// src/lib/engine/utils.ts
function clamp2(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function avg(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function stdDev(values) {
  if (values.length < 2) return 0;
  const m = avg(values);
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}
function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}
function formatNum(value, digits = 2) {
  if (value === null || value === void 0 || !Number.isFinite(value)) return "N/D";
  return value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function getBrasiliaTimeFull(date = /* @__PURE__ */ new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(date);
    const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
    const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
    const ss = parts.find((p) => p.type === "second")?.value ?? "00";
    return `${hh}:${mm}:${ss}`;
  } catch {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`;
  }
}

// src/lib/engine/ta.ts
function sma(values, period) {
  const out = Array(values.length).fill(null);
  if (period <= 0) return out;
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    out[i] = avg(slice);
  }
  return out;
}
function ema(values, period) {
  const out = Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = avg(values.slice(0, period));
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}
function rsi(values, period = 14) {
  const out = Array(values.length).fill(null);
  if (values.length < period + 1 || period <= 0) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = calcRsi(avgGain, avgLoss);
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = calcRsi(avgGain, avgLoss);
  }
  return out;
}
function calcRsi(avgGain, avgLoss) {
  if (avgLoss === 0 && avgGain === 0) return 50;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
function bollingerBands(values, period = 20, mult = 2) {
  const out = Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    const middle = avg(slice);
    const sd = stdDev(slice);
    const upper = middle + mult * sd;
    const lower = middle - mult * sd;
    const bandwidth = middle === 0 ? 0 : (upper - lower) / middle * 100;
    const denom = upper - lower;
    const percentB = denom === 0 ? 0.5 : (values[i] - lower) / denom;
    out[i] = { upper, middle, lower, bandwidth, percentB, stdDev: sd };
  }
  return out;
}
function trueRange(highs, lows, closes) {
  const out = [];
  for (let i = 0; i < highs.length; i++) {
    if (i === 0) {
      out.push(highs[i] - lows[i]);
      continue;
    }
    const hl = highs[i] - lows[i];
    const hc = Math.abs(highs[i] - closes[i - 1]);
    const lc = Math.abs(lows[i] - closes[i - 1]);
    out.push(Math.max(hl, hc, lc));
  }
  return out;
}
function atr(highs, lows, closes, period = 14) {
  const tr = trueRange(highs, lows, closes);
  const out = Array(tr.length).fill(null);
  if (tr.length < period) return out;
  let prev = avg(tr.slice(0, period));
  out[period - 1] = prev;
  for (let i = period; i < tr.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}
function adx(highs, lows, closes, period = 14) {
  const len = highs.length;
  const out = Array(len).fill(null);
  if (len < period * 2) return out;
  const plusDM = [0];
  const minusDM = [0];
  for (let i = 1; i < len; i++) {
    const upMove = highs[i] - highs[i - 1];
    const downMove = lows[i - 1] - lows[i];
    plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }
  const tr = trueRange(highs, lows, closes);
  let trSmooth = sum(tr.slice(1, period + 1));
  let plusSmooth = sum(plusDM.slice(1, period + 1));
  let minusSmooth = sum(minusDM.slice(1, period + 1));
  const dxValues = [];
  for (let i = period + 1; i < len; i++) {
    trSmooth = trSmooth - trSmooth / period + tr[i];
    plusSmooth = plusSmooth - plusSmooth / period + plusDM[i];
    minusSmooth = minusSmooth - minusSmooth / period + minusDM[i];
    const plusDI = trSmooth === 0 ? 0 : 100 * plusSmooth / trSmooth;
    const minusDI = trSmooth === 0 ? 0 : 100 * minusSmooth / trSmooth;
    const denom = plusDI + minusDI;
    const dx = denom === 0 ? 0 : 100 * Math.abs(plusDI - minusDI) / denom;
    dxValues.push(dx);
    if (dxValues.length >= period) {
      const slice = dxValues.slice(-period);
      out[i] = avg(slice);
    }
  }
  return out;
}
function slope(values, lookback = 3) {
  const valid = [];
  for (let i = Math.max(0, values.length - lookback); i < values.length; i++) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) valid.push({ x: i, y: v });
  }
  if (valid.length < 2) return null;
  const n = valid.length;
  const meanX = avg(valid.map((p) => p.x));
  const meanY = avg(valid.map((p) => p.y));
  let num = 0;
  let den = 0;
  for (const p of valid) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) ** 2;
  }
  if (den === 0) return 0;
  return num / den;
}
function lastValue(values) {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) return v;
  }
  return null;
}
function prevValue(values, lookback = 1) {
  let seen = 0;
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) {
      if (seen === lookback) return v;
      seen++;
    }
  }
  return null;
}
function linearRegressionSlope(values, period) {
  if (values.length < period || period < 2) return null;
  const slice = values.slice(-period);
  const n = slice.length;
  const meanX = (n - 1) / 2;
  const meanY = avg(slice);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (slice[i] - meanY);
    den += (i - meanX) ** 2;
  }
  if (den === 0) return 0;
  return num / den;
}
function macd(values, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const out = Array(values.length).fill(null);
  if (values.length < slowPeriod + signalPeriod) return out;
  const fast = ema(values, fastPeriod);
  const slow = ema(values, slowPeriod);
  const macdLine = Array(values.length).fill(null);
  for (let i = 0; i < values.length; i++) {
    const f = fast[i];
    const s = slow[i];
    if (f === null || s === null) continue;
    macdLine[i] = f - s;
  }
  const validMacd = [];
  const validIdx = [];
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] !== null) {
      validMacd.push(macdLine[i]);
      validIdx.push(i);
    }
  }
  if (validMacd.length < signalPeriod) return out;
  const signalEma = ema(validMacd, signalPeriod);
  for (let j = 0; j < validIdx.length; j++) {
    const sig = signalEma[j];
    const m = validMacd[j];
    if (sig === null) continue;
    out[validIdx[j]] = { macd: m, signal: sig, histogram: m - sig };
  }
  return out;
}
function stochastic(highs, lows, closes, period = 14, smoothK = 3, smoothD = 3) {
  const out = Array(closes.length).fill(null);
  if (closes.length < period) return out;
  const rawK = Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (highs[j] > hh) hh = highs[j];
      if (lows[j] < ll) ll = lows[j];
    }
    const denom = hh - ll;
    rawK[i] = denom === 0 ? 50 : (closes[i] - ll) / denom * 100;
  }
  const kSmoothed = Array(closes.length).fill(null);
  for (let i = 0; i < rawK.length; i++) {
    if (i < smoothK - 1) continue;
    const window = [];
    for (let j = i - smoothK + 1; j <= i; j++) {
      const v = rawK[j];
      if (v === null) {
        window.length = 0;
        break;
      }
      window.push(v);
    }
    if (window.length === smoothK) kSmoothed[i] = avg(window);
  }
  for (let i = 0; i < kSmoothed.length; i++) {
    if (i < smoothD - 1) continue;
    const window = [];
    for (let j = i - smoothD + 1; j <= i; j++) {
      const v = kSmoothed[j];
      if (v === null) {
        window.length = 0;
        break;
      }
      window.push(v);
    }
    if (window.length === smoothD && kSmoothed[i] !== null) {
      out[i] = { k: kSmoothed[i], d: avg(window) };
    }
  }
  return out;
}
function roc(values, period = 5) {
  const out = Array(values.length).fill(null);
  for (let i = period; i < values.length; i++) {
    const base = values[i - period];
    if (base === 0) {
      out[i] = 0;
      continue;
    }
    out[i] = (values[i] - base) / Math.abs(base) * 100;
  }
  return out;
}
function momentum(values, period = 10) {
  const out = Array(values.length).fill(null);
  for (let i = period; i < values.length; i++) {
    out[i] = values[i] - values[i - period];
  }
  return out;
}
function cci(highs, lows, closes, period = 20) {
  const out = Array(closes.length).fill(null);
  if (closes.length < period) return out;
  const tp = closes.map((c, i) => (highs[i] + lows[i] + c) / 3);
  for (let i = period - 1; i < closes.length; i++) {
    const slice = tp.slice(i - period + 1, i + 1);
    const mean2 = avg(slice);
    const meanDev = avg(slice.map((v) => Math.abs(v - mean2)));
    out[i] = meanDev === 0 ? 0 : (tp[i] - mean2) / (0.015 * meanDev);
  }
  return out;
}
function williamsR(highs, lows, closes, period = 14) {
  const out = Array(closes.length).fill(null);
  if (closes.length < period) return out;
  for (let i = period - 1; i < closes.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (highs[j] > hh) hh = highs[j];
      if (lows[j] < ll) ll = lows[j];
    }
    const denom = hh - ll;
    out[i] = denom === 0 ? -50 : (hh - closes[i]) / denom * -100;
  }
  return out;
}
function vwapProxy(highs, lows, closes, period = 20) {
  const out = Array(closes.length).fill(null);
  if (closes.length < period) return out;
  const typical = closes.map((c, i) => (highs[i] + lows[i] + c) / 3);
  const weights = closes.map((_, i) => Math.max(1e-4, highs[i] - lows[i]));
  for (let i = period - 1; i < closes.length; i++) {
    let num = 0;
    let den = 0;
    for (let j = i - period + 1; j <= i; j++) {
      num += typical[j] * weights[j];
      den += weights[j];
    }
    out[i] = den === 0 ? typical[i] : num / den;
  }
  return out;
}
function obvProxy(closes, ranges) {
  const out = Array(closes.length).fill(null);
  if (closes.length < 2) return out;
  let acc = 0;
  out[0] = 0;
  for (let i = 1; i < closes.length; i++) {
    const vol = Math.max(1e-4, ranges[i] || 1e-4);
    if (closes[i] > closes[i - 1]) acc += vol;
    else if (closes[i] < closes[i - 1]) acc -= vol;
    out[i] = acc;
  }
  return out;
}
function atrPercent(atrValues, closes) {
  const out = Array(closes.length).fill(null);
  for (let i = 0; i < closes.length; i++) {
    const a = atrValues[i];
    const c = closes[i];
    if (a === null || !Number.isFinite(a) || !Number.isFinite(c) || c === 0) continue;
    out[i] = a / Math.abs(c) * 100;
  }
  return out;
}
function zScore(values, period) {
  const out = Array(values.length).fill(null);
  if (period <= 1 || values.length < period) return out;
  for (let i = period - 1; i < values.length; i++) {
    const slice = values.slice(i - period + 1, i + 1);
    const mean2 = avg(slice);
    const sd = stdDev(slice);
    out[i] = sd === 0 ? 0 : (values[i] - mean2) / sd;
  }
  return out;
}
function normalizedSlope(values, lookback) {
  if (values.length < lookback || lookback < 2) return null;
  const slice = values.slice(-lookback);
  const n = slice.length;
  const meanX = (n - 1) / 2;
  const meanY = avg(slice);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (slice[i] - meanY);
    den += (i - meanX) ** 2;
  }
  if (den === 0) return 0;
  const rawSlope = num / den;
  if (meanY === 0) return rawSlope;
  return rawSlope / Math.abs(meanY) * 100;
}
function kaufmanEfficiencyRatio(values, period) {
  if (values.length < period + 1 || period <= 0) return null;
  const start = values.length - period - 1;
  const end = values.length - 1;
  const change = Math.abs(values[end] - values[start]);
  let volatility = 0;
  for (let i = start + 1; i <= end; i++) {
    volatility += Math.abs(values[i] - values[i - 1]);
  }
  if (volatility === 0) return change === 0 ? 0 : 1;
  return change / volatility;
}
function buildDerivedSeriesCache(candles) {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const opens = candles.map((c) => c.open);
  const ranges = candles.map((c) => Math.max(0, c.high - c.low));
  const bodies = candles.map((c) => Math.abs(c.close - c.open));
  const returns = closes.map((c, i) => i === 0 ? 0 : closes[i - 1] === 0 ? 0 : (c - closes[i - 1]) / Math.abs(closes[i - 1]));
  const typicalPrices = candles.map((c) => (c.high + c.low + c.close) / 3);
  return { closes, highs, lows, opens, ranges, bodies, returns, typicalPrices };
}

// src/lib/engine/advancedStructure.ts
function findSwings(candles, wing = 2) {
  const n = candles.length;
  const raw = [];
  for (let i = wing; i < n - wing; i++) {
    let isHigh = true;
    let isLow = true;
    for (let k = 1; k <= wing; k++) {
      if (!(candles[i].high >= candles[i - k].high && candles[i].high >= candles[i + k].high)) isHigh = false;
      if (!(candles[i].low <= candles[i - k].low && candles[i].low <= candles[i + k].low)) isLow = false;
    }
    if (isHigh) raw.push({ index: i, price: candles[i].high, type: "high" });
    if (isLow) raw.push({ index: i, price: candles[i].low, type: "low" });
  }
  const merged = [];
  for (const s of raw) {
    const last = merged[merged.length - 1];
    if (last && last.type === s.type) {
      if (s.type === "high" ? s.price >= last.price : s.price <= last.price) merged[merged.length - 1] = s;
    } else {
      merged.push(s);
    }
  }
  const eqTol = avgRangeOf(candles, 14) * 0.08;
  let lastHigh = null;
  let lastLow = null;
  const swings = [];
  for (const s of merged) {
    if (s.type === "high") {
      const label = lastHigh === null ? "H" : Math.abs(s.price - lastHigh) <= eqTol ? "H" : s.price > lastHigh ? "HH" : "LH";
      lastHigh = s.price;
      swings.push({ ...s, label });
    } else {
      const label = lastLow === null ? "L" : Math.abs(s.price - lastLow) <= eqTol ? "L" : s.price > lastLow ? "HL" : "LL";
      lastLow = s.price;
      swings.push({ ...s, label });
    }
  }
  return swings.slice(-14);
}
function avgRangeOf(candles, lookback = 14) {
  const slice = candles.slice(-lookback);
  if (slice.length === 0) return 1e-4;
  return Math.max(slice.reduce((acc, c) => acc + c.range, 0) / slice.length, 1e-4);
}
function analyzeAdvancedStructure(candles) {
  const n = candles.length;
  const empty = {
    swings: [],
    recentHigh: 0,
    recentLow: 0,
    trend: "LATERAL",
    trendStrength: 0,
    bos: [],
    lastBreak: null,
    sweeps: [],
    lastSweep: null,
    zones: [],
    nearestSupport: null,
    nearestResistance: null,
    trendlines: [],
    supplyDemand: [],
    fibonacci: null,
    measuredMove: null,
    bias: "WAIT",
    score: 0,
    evidences: [],
    reasons: []
  };
  if (n < 6) return empty;
  const last = candles[n - 1];
  const lastClose = last.close;
  const avgR = avgRangeOf(candles, 14);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const closes = candles.map((c) => c.close);
  const recentHigh = Math.max(...highs.slice(-20));
  const recentLow = Math.min(...lows.slice(-20));
  const evidences = [];
  const reasons = [];
  const swings = findSwings(candles, 2);
  const swingHighs = swings.filter((s) => s.type === "high");
  const swingLows = swings.filter((s) => s.type === "low");
  const lastHighLabels = swingHighs.slice(-2).map((s) => s.label);
  const lastLowLabels = swingLows.slice(-2).map((s) => s.label);
  evidences.push({
    label: "Swings recentes",
    value: swings.slice(-5).map((s) => `${s.label}@${formatNum(s.price, 4)}`).join(" \xB7 ") || "sem swings claros"
  });
  const hh = lastHighLabels.includes("HH");
  const lh = lastHighLabels.includes("LH");
  const hl = lastLowLabels.includes("HL");
  const ll = lastLowLabels.includes("LL");
  const netMove = lastClose - closes[Math.max(0, n - 12)];
  const nMoveR = netMove / avgR;
  let trend = "LATERAL";
  if (hh && hl) trend = "ALTA";
  else if (lh && ll) trend = "BAIXA";
  else if (nMoveR >= 1.5 && !lh && !ll) trend = "ALTA";
  else if (nMoveR <= -1.5 && !hh && !hl) trend = "BAIXA";
  const structureAgree = trend === "ALTA" && hh && hl || trend === "BAIXA" && lh && ll;
  const trendStrength = clamp2(Math.min(1, Math.abs(nMoveR) / 3) * 0.6 + (structureAgree ? 0.4 : 0.15), 0, 1);
  evidences.push({
    label: "Estrutura de mercado",
    value: `tend\xEAncia ${trend} (for\xE7a ${formatNum(trendStrength, 2)}); topos ${lastHighLabels.join("/") || "N/D"}; fundos ${lastLowLabels.join("/") || "N/D"}`
  });
  const bos = [];
  let trendState = "LATERAL";
  for (let i = 6; i < n; i++) {
    const priorHighs = swings.filter((s) => s.type === "high" && s.index <= i - 1 && s.index >= i - 16);
    const priorLows = swings.filter((s) => s.type === "low" && s.index <= i - 1 && s.index >= i - 16);
    const refHigh = priorHighs.length ? priorHighs[priorHighs.length - 1] : null;
    const refLow = priorLows.length ? priorLows[priorLows.length - 1] : null;
    const c = candles[i];
    if (refHigh && c.close > refHigh.price && candles[i - 1].close <= refHigh.price) {
      const kind = trendState === "BAIXA" ? "CHoCH_BULL" : "BOS_BULL";
      bos.push({ index: i, kind, direction: "CALL", price: refHigh.price, detail: `fechamento ${formatNum(c.close, 4)} rompeu topo ${formatNum(refHigh.price, 4)} (${kind === "CHoCH_BULL" ? "mudan\xE7a de car\xE1ter para alta" : "rompimento de estrutura de alta"})` });
      trendState = "ALTA";
    } else if (refLow && c.close < refLow.price && candles[i - 1].close >= refLow.price) {
      const kind = trendState === "ALTA" ? "CHoCH_BEAR" : "BOS_BEAR";
      bos.push({ index: i, kind, direction: "PUT", price: refLow.price, detail: `fechamento ${formatNum(c.close, 4)} perdeu fundo ${formatNum(refLow.price, 4)} (${kind === "CHoCH_BEAR" ? "mudan\xE7a de car\xE1ter para baixa" : "rompimento de estrutura de baixa"})` });
      trendState = "BAIXA";
    }
  }
  const lastBreak = bos.length ? bos[bos.length - 1] : null;
  if (lastBreak) {
    const age = n - 1 - lastBreak.index;
    if (age <= 8) reasons.push(`Estrutura: ${lastBreak.kind === "CHoCH_BULL" ? "CHoCH de alta" : lastBreak.kind === "CHoCH_BEAR" ? "CHoCH de baixa" : lastBreak.kind === "BOS_BULL" ? "BOS de alta" : "BOS de baixa"} h\xE1 ${age} candle(s) \u2014 ${lastBreak.detail}.`);
  }
  const sweeps = [];
  for (let i = Math.max(5, n - 3); i < n; i++) {
    const c = candles[i];
    const prevHigh = Math.max(...highs.slice(Math.max(0, i - 15), i));
    const prevLow = Math.min(...lows.slice(Math.max(0, i - 15), i));
    if (c.high > prevHigh && c.close < prevHigh) {
      sweeps.push({
        index: i,
        side: "high",
        sweptPrice: prevHigh,
        reclaim: true,
        direction: "PUT",
        detail: `pavio superior ${formatNum(c.high, 4)} varreu m\xE1xima ${formatNum(prevHigh, 4)} e fechou de volta em ${formatNum(c.close, 4)}`
      });
    }
    if (c.low < prevLow && c.close > prevLow) {
      sweeps.push({
        index: i,
        side: "low",
        sweptPrice: prevLow,
        reclaim: true,
        direction: "CALL",
        detail: `pavio inferior ${formatNum(c.low, 4)} varreu m\xEDnima ${formatNum(prevLow, 4)} e fechou de volta em ${formatNum(c.close, 4)}`
      });
    }
  }
  const lastSweep = sweeps.length ? sweeps[sweeps.length - 1] : null;
  if (lastSweep) reasons.push(`Varredura de liquidez (${lastSweep.side === "high" ? "topo" : "fundo"}): ${lastSweep.detail} \u2014 armadilha com vi\xE9s ${lastSweep.direction}.`);
  const tol = Math.max(avgR * 0.35, (recentHigh - recentLow) * 0.035);
  const clusters = [];
  for (const s of swings) {
    let placed = false;
    for (const cl of clusters) {
      const center = cl.sum / cl.count;
      if (Math.abs(s.price - center) <= tol) {
        cl.sum += s.price;
        cl.count++;
        cl.top = Math.max(cl.top, s.price);
        cl.bottom = Math.min(cl.bottom, s.price);
        cl.lastIndex = Math.max(cl.lastIndex, s.index);
        placed = true;
        break;
      }
    }
    if (!placed) clusters.push({ sum: s.price, count: 1, top: s.price, bottom: s.price, lastIndex: s.index });
  }
  const zones = [];
  for (const cl of clusters) {
    if (cl.count < 2) continue;
    const price = cl.sum / cl.count;
    const kind = price <= lastClose ? "support" : "resistance";
    const recency = clamp2(1 - (n - 1 - cl.lastIndex) / Math.max(20, n), 0, 1);
    const strength = clamp2(cl.count / 4 * 0.7 + recency * 0.3, 0, 1);
    const top = Math.max(cl.top, price + tol * 0.25);
    const bottom = Math.min(cl.bottom, price - tol * 0.25);
    zones.push({
      kind,
      price,
      top,
      bottom,
      touches: cl.count,
      strength,
      lastTouchIndex: cl.lastIndex,
      detail: `${kind === "support" ? "suporte" : "resist\xEAncia"} em ${formatNum(price, 4)} com ${cl.count} toque(s)`
    });
  }
  zones.sort((a, b) => b.strength - a.strength);
  const supports = zones.filter((z) => z.kind === "support").sort((a, b) => b.price - a.price);
  const resistances = zones.filter((z) => z.kind === "resistance").sort((a, b) => a.price - b.price);
  const nearestSupport = supports[0] ?? null;
  const nearestResistance = resistances[0] ?? null;
  if (nearestSupport) evidences.push({ label: "Suporte estrutural", value: `${formatNum(nearestSupport.price, 4)} (${nearestSupport.touches} toques, for\xE7a ${formatNum(nearestSupport.strength, 2)})` });
  if (nearestResistance) evidences.push({ label: "Resist\xEAncia estrutural", value: `${formatNum(nearestResistance.price, 4)} (${nearestResistance.touches} toques, for\xE7a ${formatNum(nearestResistance.strength, 2)})` });
  const trendlines = [];
  const fitLine2 = (points) => {
    if (points.length < 2) return null;
    const p1 = points[points.length - 2];
    const p2 = points[points.length - 1];
    if (p2.index === p1.index) return null;
    const slope2 = (p2.price - p1.price) / (p2.index - p1.index);
    return { slope: slope2, intercept: p2.price - slope2 * p2.index };
  };
  const lineTouches = (slope2, intercept, type, tolerance) => {
    let count = 0;
    for (let i = Math.max(0, n - 40); i < n; i++) {
      const v = slope2 * i + intercept;
      const price = type === "high" ? highs[i] : lows[i];
      if (Math.abs(price - v) <= tolerance) count++;
    }
    return count;
  };
  const supportLine = fitLine2(swingLows.slice(-3));
  const resistanceLine = fitLine2(swingHighs.slice(-3));
  const lineTol = avgR * 0.45;
  if (supportLine) {
    const val = supportLine.slope * (n - 1) + supportLine.intercept;
    const rising = supportLine.slope > avgR * 0.01;
    const broken = rising && lastClose < val - lineTol * 0.5;
    const touches = lineTouches(supportLine.slope, supportLine.intercept, "low", lineTol);
    if (touches >= 2 || Math.abs(val - lastClose) <= avgR * 2) {
      trendlines.push({
        kind: "rising_support",
        direction: "CALL",
        touches,
        slope: supportLine.slope,
        valueAtLast: val,
        broken,
        detail: `linha de suporte ${rising ? "ascendente" : "horizontal/descendente"} em ${formatNum(val, 4)} (${touches} toques)${broken ? " \u2014 rompida no fechamento" : ""}`
      });
    }
  }
  if (resistanceLine) {
    const val = resistanceLine.slope * (n - 1) + resistanceLine.intercept;
    const falling = resistanceLine.slope < -avgR * 0.01;
    const broken = falling && lastClose > val + lineTol * 0.5;
    const touches = lineTouches(resistanceLine.slope, resistanceLine.intercept, "high", lineTol);
    if (touches >= 2 || Math.abs(val - lastClose) <= avgR * 2) {
      trendlines.push({
        kind: "falling_resistance",
        direction: "PUT",
        touches,
        slope: resistanceLine.slope,
        valueAtLast: val,
        broken,
        detail: `linha de resist\xEAncia ${falling ? "descendente" : "horizontal/ascendente"} em ${formatNum(val, 4)} (${touches} toques)${broken ? " \u2014 rompida no fechamento" : ""}`
      });
    }
  }
  if (supportLine && resistanceLine && supportLine.slope > avgR * 0.01 && resistanceLine.slope > avgR * 0.01) {
    trendlines.push({
      kind: "channel_up",
      direction: "CALL",
      touches: 2,
      slope: (supportLine.slope + resistanceLine.slope) / 2,
      valueAtLast: lastClose,
      broken: false,
      detail: "canal ascendente (suporte e resist\xEAncia com inclina\xE7\xE3o positiva) \u2014 estrutura de alta"
    });
  }
  if (supportLine && resistanceLine && supportLine.slope < -avgR * 0.01 && resistanceLine.slope < -avgR * 0.01) {
    trendlines.push({
      kind: "channel_down",
      direction: "PUT",
      touches: 2,
      slope: (supportLine.slope + resistanceLine.slope) / 2,
      valueAtLast: lastClose,
      broken: false,
      detail: "canal descendente (suporte e resist\xEAncia com inclina\xE7\xE3o negativa) \u2014 estrutura de baixa"
    });
  }
  const supplyDemand = [];
  for (let i = Math.max(3, n - 45); i <= n - 2; i++) {
    const c = candles[i];
    const baseAvg = (candles[i - 1].range + candles[i - 2].range) / 2;
    const baseTop = Math.max(candles[i - 1].high, candles[i - 2].high, c.high);
    const baseBottom = Math.min(candles[i - 1].low, candles[i - 2].low, c.low);
    const baseBody = Math.max(Math.abs(candles[i - 1].close - candles[i - 1].open), Math.abs(candles[i - 2].close - candles[i - 2].open), Math.abs(c.close - c.open));
    if (baseBody > baseAvg * 0.9) continue;
    const baseRange = Math.max(baseTop - baseBottom, 1e-4);
    if (baseRange > avgR * 2.2) continue;
    for (let k = i + 1; k <= Math.min(n - 1, i + 3); k++) {
      const imp = candles[k];
      const impBody = Math.abs(imp.close - imp.open);
      if (impBody >= avgR * 1.15) {
        const bullImp = imp.close > imp.open && imp.close > baseTop;
        const bearImp = imp.close < imp.open && imp.close < baseBottom;
        if (bullImp || bearImp) {
          const kind = bullImp ? "demand" : "supply";
          const recency = clamp2(1 - (n - 1 - k) / 45, 0, 1);
          const strength = clamp2(0.45 + Math.min(0.35, impBody / avgR * 0.18) + recency * 0.2, 0, 1);
          if (!supplyDemand.some((z) => Math.abs(z.top - baseTop) <= avgR * 0.4 && Math.abs(z.bottom - baseBottom) <= avgR * 0.4)) {
            supplyDemand.push({
              kind,
              top: baseTop,
              bottom: baseBottom,
              index: i,
              strength,
              detail: `${kind === "demand" ? "Demanda" : "Supply"} (base ${formatNum(baseBottom, 4)}\u2013${formatNum(baseTop, 4)}) + impulso ${bullImp ? "comprador" : "vendedor"} em ${formatNum(impBody, 4)}`
            });
          }
        }
        break;
      }
    }
  }
  supplyDemand.sort((a, b) => b.index - a.index);
  const sdTop = supplyDemand.slice(0, 4);
  let fibonacci = null;
  if (n >= 12) {
    const look = candles.slice(-Math.min(n, 40));
    let hi = -Infinity;
    let lo = Infinity;
    let hiIdx = 0;
    let loIdx = 0;
    look.forEach((c, i) => {
      if (c.high > hi) {
        hi = c.high;
        hiIdx = i;
      }
      if (c.low < lo) {
        lo = c.low;
        loIdx = i;
      }
    });
    const span = hi - lo;
    if (span > avgR * 1.2) {
      const retracement = (lastClose - lo) / span;
      const levels = {
        "0.0": lo,
        "0.236": hi - span * 0.236,
        "0.382": hi - span * 0.382,
        "0.5": hi - span * 0.5,
        "0.618": hi - span * 0.618,
        "0.786": hi - span * 0.786,
        "1.0": hi
      };
      const zone = retracement >= 0.382 && retracement <= 0.618 ? "zona \xE1urea (0.382\u20130.618)" : retracement > 0.786 ? "retra\xE7\xE3o profunda (> 0.786)" : retracement < 0.236 ? "extremo do movimento (< 0.236)" : retracement < 0.382 ? "retra\xE7\xE3o rasa (0.236\u20130.382)" : "retra\xE7\xE3o intermedi\xE1ria (0.618\u20130.786)";
      const swingFromLow = hiIdx > loIdx;
      fibonacci = {
        swingHigh: hi,
        swingLow: lo,
        retracement,
        zone,
        levels
        // direção implícita: swing de baixa→alta (hiIdx>loIdx) sugere tendência de alta; retração compra
      };
      evidences.push({
        label: "Fibonacci (swing recente)",
        value: `retra\xE7\xE3o ${formatNum(retracement * 100, 1)}% \u2014 ${zone}; swing ${swingFromLow ? "fundo\u2192topo" : "topo\u2192fundo"} (${formatNum(lo, 4)}\u2013${formatNum(hi, 4)})`
      });
    }
  }
  let measuredMove = null;
  if (swings.length >= 3) {
    const lastSwings = swings.slice(-4);
    for (let i = lastSwings.length - 1; i >= 2; i--) {
      const s0 = lastSwings[i - 2];
      const s1 = lastSwings[i - 1];
      const s2 = lastSwings[i];
      if (s0.type === "low" && s1.type === "high" && s2.type === "low" && s1.price > s0.price && s2.price > s0.price) {
        const leg = s1.price - s0.price;
        const target = s1.price + leg * 0.618;
        if (lastClose > s1.price - leg * 0.25) {
          measuredMove = { direction: "CALL", target, detail: `perna de alta ${formatNum(s0.price, 4)}\u2192${formatNum(s1.price, 4)} (${formatNum(leg, 4)}); proje\xE7\xE3o 0.618 em ${formatNum(target, 4)}` };
          break;
        }
      }
      if (s0.type === "high" && s1.type === "low" && s2.type === "high" && s1.price < s0.price && s2.price < s0.price) {
        const leg = s0.price - s1.price;
        const target = s1.price - leg * 0.618;
        if (lastClose < s1.price + leg * 0.25) {
          measuredMove = { direction: "PUT", target, detail: `perna de baixa ${formatNum(s0.price, 4)}\u2192${formatNum(s1.price, 4)} (${formatNum(leg, 4)}); proje\xE7\xE3o 0.618 em ${formatNum(target, 4)}` };
          break;
        }
      }
    }
  }
  if (measuredMove) evidences.push({ label: "Movimento medido (measured move)", value: measuredMove.detail });
  let score = 0;
  if (trend === "ALTA") score += 0.55 + (structureAgree ? 0.25 : 0);
  else if (trend === "BAIXA") score -= 0.55 + (structureAgree ? 0.25 : 0);
  if (lastBreak && n - 1 - lastBreak.index <= 5) {
    if (lastBreak.kind === "BOS_BULL") score += 0.55;
    else if (lastBreak.kind === "BOS_BEAR") score -= 0.55;
    else if (lastBreak.kind === "CHoCH_BULL") score += 0.75;
    else score -= 0.75;
  }
  if (lastSweep) {
    if (lastSweep.direction === "CALL") score += 0.55;
    else score -= 0.55;
  }
  for (const tl of trendlines) {
    if (tl.kind === "rising_support" && !tl.broken && lastClose > tl.valueAtLast - lineTol && lastClose < tl.valueAtLast + avgR * 0.7) score += 0.35;
    if (tl.kind === "falling_resistance" && !tl.broken && lastClose < tl.valueAtLast + lineTol && lastClose > tl.valueAtLast - avgR * 0.7) score -= 0.35;
    if (tl.kind === "rising_support" && tl.broken) score -= 0.35;
    if (tl.kind === "falling_resistance" && tl.broken) score += 0.35;
    if (tl.kind === "channel_up") score += 0.3;
    if (tl.kind === "channel_down") score -= 0.3;
  }
  if (nearestSupport) {
    const dist = (lastClose - nearestSupport.price) / avgR;
    if (dist >= -0.2 && dist <= 0.8) score += 0.25;
  }
  if (nearestResistance) {
    const dist = (nearestResistance.price - lastClose) / avgR;
    if (dist >= -0.2 && dist <= 0.8) score -= 0.25;
  }
  score = clamp2(score, -2.5, 2.5);
  const bias = score >= 0.45 ? "CALL" : score <= -0.45 ? "PUT" : "WAIT";
  if (bias !== "WAIT") reasons.push(`Estrutura avan\xE7ada: vi\xE9s ${bias} (score ${formatNum(score, 2)}) \u2014 ${trend === "ALTA" ? "tend\xEAncia de alta" : trend === "BAIXA" ? "tend\xEAncia de baixa" : "mercado lateral"}${lastBreak ? `, \xFAltimo evento ${lastBreak.kind}` : ""}.`);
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
    reasons
  };
}

// src/lib/engine/divergence.ts
function emptyIndicator(indicator) {
  return { indicator, events: [], regularBullish: [], regularBearish: [], hiddenBullish: [], hiddenBearish: [] };
}
function findPivots(candles, side, lookback = 45, wing = 2) {
  const n = candles.length;
  const start = Math.max(wing, n - lookback);
  const pivots = [];
  for (let i = start; i < n - wing; i++) {
    let ok = true;
    for (let k = 1; k <= wing; k++) {
      if (side === "high") {
        if (!(candles[i].high >= candles[i - k].high && candles[i].high >= candles[i + k].high)) {
          ok = false;
          break;
        }
      } else if (!(candles[i].low <= candles[i - k].low && candles[i].low <= candles[i + k].low)) {
        ok = false;
        break;
      }
    }
    if (ok) pivots.push(i);
  }
  return pivots;
}
function classify(indicator, priceSide, pricePrev, priceCur, indPrev, indCur, threshold, idx, label) {
  if (indPrev === null || indCur === null) return null;
  if (priceSide === "high") {
    if (priceCur > pricePrev * 1.0002) {
      if (indCur < indPrev - threshold) {
        const strength = clamp2((indPrev - indCur) / (threshold * 3), 0.35, 1);
        return { indicator, kind: "regular_bearish", direction: "PUT", index: idx, strength, detail: `pre\xE7o fez topo mais alto (${formatNum(priceCur, 4)} > ${formatNum(pricePrev, 4)}) enquanto ${label} caiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de baixa regular` };
      }
    }
    if (priceCur < pricePrev * 0.9998 && indCur > indPrev + threshold) {
      const strength = clamp2((indCur - indPrev) / (threshold * 3), 0.3, 0.9);
      return { indicator, kind: "hidden_bearish", direction: "PUT", index: idx, strength, detail: `pre\xE7o fez topo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de baixa oculta` };
    }
  } else {
    if (priceCur < pricePrev * 0.9998) {
      if (indCur > indPrev + threshold) {
        const strength = clamp2((indCur - indPrev) / (threshold * 3), 0.35, 1);
        return { indicator, kind: "regular_bullish", direction: "CALL", index: idx, strength, detail: `pre\xE7o fez fundo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de alta regular` };
      }
    }
    if (priceCur > pricePrev * 1.0002 && indCur < indPrev - threshold) {
      const strength = clamp2((indPrev - indCur) / (threshold * 3), 0.3, 0.9);
      return { indicator, kind: "hidden_bullish", direction: "CALL", index: idx, strength, detail: `pre\xE7o fez fundo mais alto (${formatNum(priceCur, 4)} > ${formatNum(pricePrev, 4)}) enquanto ${label} caiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de alta oculta` };
    }
  }
  return null;
}
function group(indicator, events) {
  return {
    indicator,
    events,
    regularBullish: events.filter((e) => e.kind === "regular_bullish"),
    regularBearish: events.filter((e) => e.kind === "regular_bearish"),
    hiddenBullish: events.filter((e) => e.kind === "hidden_bullish"),
    hiddenBearish: events.filter((e) => e.kind === "hidden_bearish")
  };
}
function collectForSeries(candles, indicator, series, threshold, label) {
  const events = [];
  for (const side of ["high", "low"]) {
    const pivots = findPivots(candles, side, 45, 2);
    if (pivots.length < 2) continue;
    const tail = pivots.slice(-3);
    for (let i = 1; i < tail.length; i++) {
      const p1 = tail[i - 1];
      const p2 = tail[i];
      const price1 = side === "high" ? candles[p1].high : candles[p1].low;
      const price2 = side === "high" ? candles[p2].high : candles[p2].low;
      const ev = classify(indicator, side, price1, price2, series[p1], series[p2], threshold, p2, label);
      if (ev) events.push(ev);
    }
    const lastPivot = pivots[pivots.length - 1];
    const lastIdx = candles.length - 1;
    if (lastPivot < lastIdx - 1) {
      const priceP = side === "high" ? candles[lastPivot].high : candles[lastPivot].low;
      const priceNow = side === "high" ? candles[lastIdx].high : candles[lastIdx].low;
      const evNow = classify(indicator, side, priceP, priceNow, series[lastPivot], series[lastIdx], threshold, lastIdx, label);
      if (evNow) events.push({ ...evNow, strength: evNow.strength * 0.8 });
    }
  }
  const map = /* @__PURE__ */ new Map();
  for (const e of events) {
    const key = `${e.kind}:${e.index}`;
    const prev = map.get(key);
    if (!prev || e.strength > prev.strength) map.set(key, e);
  }
  return [...map.values()].sort((a, b) => b.index - a.index || b.strength - a.strength);
}
function analyzeDivergences(candles) {
  const emptyIndicatorSet = () => ({
    rsi: emptyIndicator("RSI"),
    macd: emptyIndicator("MACD"),
    volume: emptyIndicator("VOLUME")
  });
  if (!Array.isArray(candles) || candles.length < 12) {
    const base = emptyIndicatorSet();
    return {
      ...base,
      events: [],
      bias: "WAIT",
      score: 0,
      rsi14: null,
      rsi7: null,
      rsiZone: "neutro",
      macdHistogram: null,
      volumeExhaustion: false,
      evidences: [],
      reasons: []
    };
  }
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const avgR = Math.max(candles.slice(-14).reduce((a, c) => a + c.range, 0) / Math.min(14, n), 1e-4);
  const rsi14Arr = rsi(closes, 14);
  const rsi7Arr = rsi(closes, 7);
  const rsiSeries = rsi14Arr[n - 1] !== null ? rsi14Arr : rsi7Arr;
  const rsiEvents = collectForSeries(candles, "RSI", rsiSeries, 1.6, "RSI");
  const macdArr = macd(closes, 12, 26, 9);
  const macdSeries = macdArr.map((m) => m ? m.histogram : null);
  const macdEvents = collectForSeries(candles, "MACD", macdSeries, Math.max(avgR * 0.015, 1e-6), "MACD (histograma)");
  const actArr = candles.map((c, i) => {
    const from = Math.max(0, i - 13);
    let s = 0;
    for (let k = from; k <= i; k++) s += candles[k].range;
    const avg4 = Math.max(s / (i - from + 1), 1e-4);
    return c.range / avg4;
  });
  const volumeEvents = collectForSeries(candles, "VOLUME", actArr, 0.18, "atividade (range proxy)");
  const rsiGroup = group("RSI", rsiEvents);
  const macdGroup = group("MACD", macdEvents);
  const volumeGroup = group("VOLUME", volumeEvents);
  const events = [...rsiEvents, ...macdEvents, ...volumeEvents].sort((a, b) => b.index - a.index || b.strength - a.strength);
  let rawScore = 0;
  for (const e of events) {
    const age = n - 1 - e.index;
    if (age > 12) continue;
    const decay = 1 - age / 16;
    const weight = e.kind.startsWith("regular") ? 0.62 : 0.38;
    rawScore += (e.direction === "CALL" ? 1 : -1) * weight * e.strength * decay;
  }
  const rsi14 = rsi14Arr[n - 1];
  const rsi7 = rsi7Arr[n - 1];
  const rsiNow = rsi14 ?? rsi7;
  const rsiZone = rsiNow === null ? "neutro" : rsiNow >= 70 ? "sobrecompra" : rsiNow <= 30 ? "sobrevenda" : "neutro";
  const macdNow = macdSeries[n - 1] ?? null;
  const last = candles[n - 1];
  const prev = candles[n - 2];
  const rangeRel = last.range / avgR;
  const volumeExhaustion = rangeRel >= 1.6 && last.range > 0 && Math.abs(last.close - last.open) / last.range <= 0.45;
  if (volumeExhaustion && prev) {
    const dir = last.close >= last.open ? -1 : 1;
    rawScore += dir * 0.2;
  }
  const score = clamp2(rawScore, -1.8, 1.8);
  const bias = score >= 0.45 ? "CALL" : score <= -0.45 ? "PUT" : "WAIT";
  const evidences = [];
  const reasons = [];
  evidences.push({ label: "RSI (14 / 7)", value: `${rsi14 !== null ? formatNum(rsi14, 1) : "N/D"} / ${rsi7 !== null ? formatNum(rsi7, 1) : "N/D"} (${rsiZone})` });
  evidences.push({ label: "MACD histograma", value: macdNow !== null ? formatNum(macdNow, 5) : "N/D (s\xE9rie curta)" });
  evidences.push({ label: "Diverg\xEAncias detectadas", value: events.length ? events.slice(0, 4).map((e) => `${e.indicator}:${e.kind.replace("_", " ")}\u2192${e.direction} (${formatNum(e.strength, 2)})`).join(" | ") : "nenhuma diverg\xEAncia relevante" });
  for (const e of events.slice(0, 3)) {
    reasons.push(`Diverg\xEAncia ${e.indicator} (${e.kind === "regular_bullish" ? "alta regular" : e.kind === "regular_bearish" ? "baixa regular" : e.kind === "hidden_bullish" ? "alta oculta" : "baixa oculta"}): ${e.detail}.`);
  }
  if (volumeExhaustion) reasons.push(`Exaust\xE3o de volatilidade: range ${formatNum(rangeRel, 2)}x a m\xE9dia com corpo fraco (${formatNum(Math.abs(last.close - last.open) / Math.max(last.range, 1e-4) * 100, 0)}%) \u2014 poss\xEDvel cl\xEDmax.`);
  return {
    rsi: rsiGroup,
    macd: macdGroup,
    volume: volumeGroup,
    events,
    bias,
    score,
    rsi14,
    rsi7,
    rsiZone,
    macdHistogram: macdNow,
    volumeExhaustion,
    evidences,
    reasons
  };
}

// src/lib/engine/candleCatalog.ts
var CANDLE_PATTERN_CATALOG = [
  // ───────────────────────── 1 candle — reversão / indecisão ─────────────────────────
  { id: "hammer", name: "Hammer", namePt: "Martelo", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "A", description: "Corpo pequeno no topo do range e pavio inferior longo (>= 2x corpo) ap\xF3s queda; rejei\xE7\xE3o de m\xEDnimas." },
  { id: "inverted_hammer", name: "Inverted Hammer", namePt: "Martelo Invertido", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "B", description: "Corpo pequeno na base do range e pavio superior longo ap\xF3s queda; teste de altas." },
  { id: "hanging_man", name: "Hanging Man", namePt: "Enforcado (Hanging Man)", direction: "PUT", category: "reversal_bearish", candleCount: 1, tier: "B", description: "Corpo pequeno no topo e pavio inferior longo ap\xF3s alta; sinal de fraqueza compradora." },
  { id: "shooting_star", name: "Shooting Star", namePt: "Estrela Cadente", direction: "PUT", category: "reversal_bearish", candleCount: 1, tier: "A", description: "Corpo pequeno na base e pavio superior longo (>= 2x corpo) ap\xF3s alta; rejei\xE7\xE3o de m\xE1ximas." },
  { id: "dragonfly_doji", name: "Dragonfly Doji", namePt: "Doji Lib\xE9lula", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "B", description: "Abertura e fechamento na m\xE1xima do range, com pavio inferior longo; rejei\xE7\xE3o de m\xEDnimas." },
  { id: "gravestone_doji", name: "Gravestone Doji", namePt: "Doji L\xE1pide", direction: "PUT", category: "reversal_bearish", candleCount: 1, tier: "B", description: "Abertura e fechamento na m\xEDnima do range, com pavio superior longo; rejei\xE7\xE3o de m\xE1ximas." },
  { id: "doji", name: "Doji", namePt: "Doji", direction: "WAIT", category: "indecision", candleCount: 1, tier: "B", description: "Corpo praticamente nulo (<= 10% do range); equil\xEDbrio entre compradores e vendedores." },
  { id: "long_legged_doji", name: "Long-Legged Doji", namePt: "Doji de Pernas Longas", direction: "WAIT", category: "indecision", candleCount: 1, tier: "C", description: "Doji com pavios longos nos dois lados; volatilidade alta sem defini\xE7\xE3o." },
  { id: "four_price_doji", name: "Four-Price Doji", namePt: "Doji de Quatro Pre\xE7os", direction: "WAIT", category: "indecision", candleCount: 1, tier: "C", description: "Abertura, m\xE1xima, m\xEDnima e fechamento praticamente iguais; liquidez/indecis\xE3o extrema." },
  { id: "spinning_top", name: "Spinning Top", namePt: "Pi\xE3o (Spinning Top)", direction: "WAIT", category: "indecision", candleCount: 1, tier: "B", description: "Corpo pequeno e pavios equilibrados; perda de convic\xE7\xE3o do movimento anterior." },
  { id: "high_wave", name: "High-Wave Candle", namePt: "Candle de Alta Volatilidade", direction: "WAIT", category: "indecision", candleCount: 1, tier: "C", description: "Range muito amplo, corpo pequeno e pavios longos nos dois lados; indecis\xE3o vol\xE1til." },
  { id: "rickshaw_man", name: "Rickshaw Man", namePt: "Homem Riquix\xE1", direction: "WAIT", category: "indecision", candleCount: 1, tier: "C", description: "Doji de pernas longas com corpo no meio do range; indecis\xE3o equilibrada." },
  { id: "takuri", name: "Takuri Line", namePt: "Linha Takuri", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "C", description: "Corpo pequeno no topo com pavio inferior muito longo (>= 3x corpo); rejei\xE7\xE3o forte de m\xEDnimas." },
  { id: "pin_bar_bull", name: "Bullish Pin Bar", namePt: "Pin Bar de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "A", description: "Pavio inferior dominante (>= 60% do range) e fechamento na metade superior; rejei\xE7\xE3o de suporte." },
  { id: "pin_bar_bear", name: "Bearish Pin Bar", namePt: "Pin Bar de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 1, tier: "A", description: "Pavio superior dominante (>= 60% do range) e fechamento na metade inferior; rejei\xE7\xE3o de resist\xEAncia." },
  // ───────────────────────── 1 candle — força / continuação ─────────────────────────
  { id: "marubozu_bull", name: "Bullish Marubozu", namePt: "Marubozu de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 1, tier: "B", description: "Corpo verde >= 90% do range, sem pavios relevantes; controle comprador total." },
  { id: "marubozu_bear", name: "Bearish Marubozu", namePt: "Marubozu de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 1, tier: "B", description: "Corpo vermelho >= 90% do range, sem pavios relevantes; controle vendedor total." },
  { id: "closing_marubozu_bull", name: "Bullish Closing Marubozu", namePt: "Marubozu de Fechamento de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 1, tier: "B", description: "Sem pavio superior, corpo >= 80% do range; fechamento na m\xE1xima." },
  { id: "closing_marubozu_bear", name: "Bearish Closing Marubozu", namePt: "Marubozu de Fechamento de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 1, tier: "B", description: "Sem pavio inferior, corpo >= 80% do range; fechamento na m\xEDnima." },
  { id: "opening_marubozu_bull", name: "Bullish Opening Marubozu", namePt: "Marubozu de Abertura de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 1, tier: "C", description: "Sem pavio inferior, corpo >= 80% do range; abertura na m\xEDnima e fechamento forte." },
  { id: "opening_marubozu_bear", name: "Bearish Opening Marubozu", namePt: "Marubozu de Abertura de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 1, tier: "C", description: "Sem pavio superior, corpo >= 80% do range; abertura na m\xE1xima e fechamento fraco." },
  { id: "belt_hold_bull", name: "Bullish Belt Hold", namePt: "Belt Hold de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 1, tier: "B", description: "Abertura na m\xEDnima e alta forte com corpo >= 70% do range ap\xF3s queda." },
  { id: "belt_hold_bear", name: "Bearish Belt Hold", namePt: "Belt Hold de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 1, tier: "B", description: "Abertura na m\xE1xima e queda forte com corpo >= 70% do range ap\xF3s alta." },
  { id: "bullish_spinning_top", name: "Bullish Spinning Top", namePt: "Pi\xE3o de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 1, tier: "C", description: "Corpo pequeno verde com pavios nos dois lados em contexto de alta; pausa compradora." },
  { id: "bearish_spinning_top", name: "Bearish Spinning Top", namePt: "Pi\xE3o de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 1, tier: "C", description: "Corpo pequeno vermelho com pavios nos dois lados em contexto de baixa; pausa vendedora." },
  // ───────────────────────── 2 candles — reversão ─────────────────────────
  { id: "bullish_engulfing", name: "Bullish Engulfing", namePt: "Engolfo de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "A", description: "Candle verde engole totalmente o corpo do candle vermelho anterior; mudan\xE7a de controle." },
  { id: "bearish_engulfing", name: "Bearish Engulfing", namePt: "Engolfo de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "A", description: "Candle vermelho engole totalmente o corpo do candle verde anterior; mudan\xE7a de controle." },
  { id: "bullish_harami", name: "Bullish Harami", namePt: "Harami de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "B", description: "Corpo verde pequeno contido no corpo vermelho anterior; desacelera\xE7\xE3o da queda." },
  { id: "bearish_harami", name: "Bearish Harami", namePt: "Harami de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "B", description: "Corpo vermelho pequeno contido no corpo verde anterior; desacelera\xE7\xE3o da alta." },
  { id: "bullish_harami_cross", name: "Bullish Harami Cross", namePt: "Harami Cross de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "B", description: "Doji contido no corpo vermelho anterior; indecis\xE3o que enfraquece a queda." },
  { id: "bearish_harami_cross", name: "Bearish Harami Cross", namePt: "Harami Cross de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "B", description: "Doji contido no corpo verde anterior; indecis\xE3o que enfraquece a alta." },
  { id: "piercing_line", name: "Piercing Line", namePt: "Linha Perfurante", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "A", description: "Candle verde abre abaixo e fecha acima da metade do corpo vermelho anterior." },
  { id: "dark_cloud_cover", name: "Dark Cloud Cover", namePt: "Nuvem Negra", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "A", description: "Candle vermelho abre acima e fecha abaixo da metade do corpo verde anterior." },
  { id: "bullish_counterattack", name: "Bullish Counterattack Lines", namePt: "Contra-Ataque de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "B", description: "Candle verde fecha na altura do fechamento do vermelho anterior ap\xF3s gap de baixa." },
  { id: "bearish_counterattack", name: "Bearish Counterattack Lines", namePt: "Contra-Ataque de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "B", description: "Candle vermelho fecha na altura do fechamento do verde anterior ap\xF3s gap de alta." },
  { id: "tweezer_bottom", name: "Tweezer Bottom", namePt: "Tweezer Bottom", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "B", description: "Duas m\xEDnimas praticamente iguais testando suporte; rejei\xE7\xE3o dupla." },
  { id: "tweezer_top", name: "Tweezer Top", namePt: "Tweezer Top", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "B", description: "Duas m\xE1ximas praticamente iguais testando resist\xEAncia; rejei\xE7\xE3o dupla." },
  { id: "matching_low", name: "Matching Low", namePt: "Fundo Igual (Matching Low)", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "C", description: "Dois candles vermelhos com fechamentos iguais; suporte sendo defendido." },
  { id: "matching_high", name: "Matching High", namePt: "Topo Igual (Matching High)", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "C", description: "Dois candles verdes com fechamentos iguais; resist\xEAncia sendo defendida." },
  { id: "bullish_kicker", name: "Bullish Kicker", namePt: "Kicker de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "A", description: "Gap de abertura em alta ap\xF3s candle vermelho, com candle verde forte; revers\xE3o abrupta." },
  { id: "bearish_kicker", name: "Bearish Kicker", namePt: "Kicker de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "A", description: "Gap de abertura em baixa ap\xF3s candle verde, com candle vermelho forte; revers\xE3o abrupta." },
  { id: "homing_pigeon", name: "Homing Pigeon", namePt: "Pombo Mensageiro", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "C", description: "Candle verde pequeno contido no corpo do vermelho anterior em tend\xEAncia de baixa." },
  { id: "bullish_belt_hold_pair", name: "Bullish Belt Hold Pair", namePt: "Par Belt Hold de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "C", description: "Sequ\xEAncia de rejei\xE7\xE3o com abertura na m\xEDnima e fechamento forte." },
  // ───────────────────────── 2 candles — continuação / separação ─────────────────────────
  { id: "bullish_separating_lines", name: "Bullish Separating Lines", namePt: "Linhas Separadoras de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 2, tier: "C", description: "Candle verde abre na abertura do vermelho anterior e fecha acima; retomada compradora." },
  { id: "bearish_separating_lines", name: "Bearish Separating Lines", namePt: "Linhas Separadoras de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 2, tier: "C", description: "Candle vermelho abre na abertura do verde anterior e fecha abaixo; retomada vendedora." },
  { id: "bullish_on_neck", name: "Bullish On-Neck", namePt: "On-Neck de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 2, tier: "C", description: "Candle verde fecha na m\xEDnima do vermelho anterior; suporte de continua\xE7\xE3o." },
  { id: "bearish_on_neck", name: "Bearish On-Neck", namePt: "On-Neck de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 2, tier: "C", description: "Candle vermelho fecha na m\xE1xima do verde anterior; resist\xEAncia de continua\xE7\xE3o." },
  { id: "in_neck", name: "In-Neck Pattern", namePt: "Padr\xE3o In-Neck", direction: "PUT", category: "continuation_bearish", candleCount: 2, tier: "C", description: "Repique verde fecha logo acima da m\xEDnima anterior; continua\xE7\xE3o da queda." },
  { id: "thrusting", name: "Thrusting Pattern", namePt: "Padr\xE3o Thrusting", direction: "PUT", category: "continuation_bearish", candleCount: 2, tier: "C", description: "Repique verde fecha dentro do corpo vermelho anterior sem super\xE1-lo; venda retoma." },
  { id: "above_the_stomach", name: "Above the Stomach", namePt: "Acima do Est\xF4mago", direction: "CALL", category: "reversal_bullish", candleCount: 2, tier: "C", description: "Candle verde abre abaixo e fecha acima do meio do corpo vermelho anterior." },
  { id: "below_the_stomach", name: "Below the Stomach", namePt: "Abaixo do Est\xF4mago", direction: "PUT", category: "reversal_bearish", candleCount: 2, tier: "C", description: "Candle vermelho abre acima e fecha abaixo do meio do corpo verde anterior." },
  { id: "inside_bar", name: "Inside Bar", namePt: "Inside Bar (Barra Interna)", direction: "WAIT", category: "indecision", candleCount: 2, tier: "B", description: "Range do candle atual contido no range anterior; compress\xE3o aguardando rompimento." },
  { id: "outside_bar", name: "Outside Bar", namePt: "Outside Bar (Barra Externa)", direction: "WAIT", category: "indecision", candleCount: 2, tier: "C", description: "Range atual engole o anterior; volatilidade sem dire\xE7\xE3o definida." },
  // ───────────────────────── 2-3 candles — gaps / janelas ─────────────────────────
  { id: "rising_window", name: "Rising Window", namePt: "Janela de Alta (Gap)", direction: "CALL", category: "gap", candleCount: 2, tier: "B", description: "Gap de alta entre a m\xE1xima anterior e a m\xEDnima atual; janela de suporte." },
  { id: "falling_window", name: "Falling Window", namePt: "Janela de Baixa (Gap)", direction: "PUT", category: "gap", candleCount: 2, tier: "B", description: "Gap de baixa entre a m\xEDnima anterior e a m\xE1xima atual; janela de resist\xEAncia." },
  { id: "island_reversal_bull", name: "Bullish Island Reversal", namePt: "Ilha de Revers\xE3o de Alta", direction: "CALL", category: "gap", candleCount: 2, tier: "B", description: "Gap de baixa seguido de ilha e gap de alta; revers\xE3o por exaust\xE3o vendedora." },
  { id: "island_reversal_bear", name: "Bearish Island Reversal", namePt: "Ilha de Revers\xE3o de Baixa", direction: "PUT", category: "gap", candleCount: 2, tier: "B", description: "Gap de alta seguido de ilha e gap de baixa; revers\xE3o por exaust\xE3o compradora." },
  // ───────────────────────── 3 candles — reversão ─────────────────────────
  { id: "morning_star", name: "Morning Star", namePt: "Estrela da Manh\xE3", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "A", description: "Vermelho longo + corpo pequeno + verde longo fechando acima do meio do primeiro; revers\xE3o de fundo." },
  { id: "morning_doji_star", name: "Morning Doji Star", namePt: "Estrela da Manh\xE3 Doji", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "A", description: "Vermelho longo + Doji + verde longo; revers\xE3o de fundo com indecis\xE3o intermedi\xE1ria." },
  { id: "evening_star", name: "Evening Star", namePt: "Estrela da Noite", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "A", description: "Verde longo + corpo pequeno + vermelho longo fechando abaixo do meio do primeiro; revers\xE3o de topo." },
  { id: "evening_doji_star", name: "Evening Doji Star", namePt: "Estrela da Noite Doji", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "A", description: "Verde longo + Doji + vermelho longo; revers\xE3o de topo com indecis\xE3o intermedi\xE1ria." },
  { id: "abandoned_baby_bull", name: "Bullish Abandoned Baby", namePt: "Beb\xEA Abandonado de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "A", description: "Doji isolado por gaps ap\xF3s vermelho longo, seguido de verde com gap de alta; revers\xE3o rara e forte." },
  { id: "abandoned_baby_bear", name: "Bearish Abandoned Baby", namePt: "Beb\xEA Abandonado de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "A", description: "Doji isolado por gaps ap\xF3s verde longo, seguido de vermelho com gap de baixa; revers\xE3o rara e forte." },
  { id: "three_white_soldiers", name: "Three White Soldiers", namePt: "Tr\xEAs Soldados Brancos", direction: "CALL", category: "continuation_bullish", candleCount: 3, tier: "A", description: "Tr\xEAs candles verdes consecutivos com fechamentos ascendentes e aberturas dentro do corpo anterior." },
  { id: "three_black_crows", name: "Three Black Crows", namePt: "Tr\xEAs Corvos Negros", direction: "PUT", category: "continuation_bearish", candleCount: 3, tier: "A", description: "Tr\xEAs candles vermelhos consecutivos com fechamentos descendentes e aberturas dentro do corpo anterior." },
  { id: "three_inside_up", name: "Three Inside Up", namePt: "Tr\xEAs Dentro de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Harami de alta confirmado por terceiro candle verde que fecha acima do primeiro; revers\xE3o confirmada." },
  { id: "three_inside_down", name: "Three Inside Down", namePt: "Tr\xEAs Dentro de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "B", description: "Harami de baixa confirmado por terceiro candle vermelho que fecha abaixo do primeiro." },
  { id: "three_outside_up", name: "Three Outside Up", namePt: "Tr\xEAs Fora de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Engolfo de alta confirmado por terceiro candle verde que fecha acima do segundo." },
  { id: "three_outside_down", name: "Three Outside Down", namePt: "Tr\xEAs Fora de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "B", description: "Engolfo de baixa confirmado por terceiro candle vermelho que fecha abaixo do segundo." },
  { id: "bullish_tri_star", name: "Bullish Tri-Star", namePt: "Tri-Star de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Tr\xEAs Dojis consecutivos com o do meio em gap de baixa; exaust\xE3o vendedora." },
  { id: "bearish_tri_star", name: "Bearish Tri-Star", namePt: "Tri-Star de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "B", description: "Tr\xEAs Dojis consecutivos com o do meio em gap de alta; exaust\xE3o compradora." },
  { id: "stick_sandwich", name: "Stick Sandwich", namePt: "Sandu\xEDche de Bast\xF5es", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Dois candles vermelhos com fechamentos iguais e um verde entre eles; suporte duplo." },
  { id: "bullish_tasuki_gap", name: "Bullish Tasuki Gap", namePt: "Tasuki Gap de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 3, tier: "B", description: "Gap de alta entre dois verdes seguido de vermelho que fecha dentro do gap sem fech\xE1-lo; continua\xE7\xE3o." },
  { id: "bearish_tasuki_gap", name: "Bearish Tasuki Gap", namePt: "Tasuki Gap de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 3, tier: "B", description: "Gap de baixa entre dois vermelhos seguido de verde que fecha dentro do gap sem fech\xE1-lo; continua\xE7\xE3o." },
  { id: "unique_three_river_bottom", name: "Unique Three-River Bottom", namePt: "Fundo \xDAnico de Tr\xEAs Rios", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Vermelho longo + pequeno vermelho com m\xEDnima menor + verde pequeno dentro do segundo; exaust\xE3o de venda." },
  { id: "upside_gap_two_crows", name: "Upside Gap Two Crows", namePt: "Duas Corvas em Gap de Alta", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "C", description: "Verde longo em gap + dois vermelhos pequenos com o segundo fechando abaixo do primeiro; topo." },
  { id: "downside_gap_two_rabbits", name: "Downside Gap Two Rabbits", namePt: "Duas Lebres em Gap de Baixa", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "C", description: "Sequ\xEAncia de dois verdes pequenos em gap de baixa ap\xF3s queda; desacelera\xE7\xE3o vendedora." },
  { id: "hikkake_bull", name: "Bullish Hikkake", namePt: "Hikkake de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "B", description: "Inside bar seguida de falso rompimento para baixo e recupera\xE7\xE3o acima da m\xE1xima interna; armadilha de venda." },
  { id: "hikkake_bear", name: "Bearish Hikkake", namePt: "Hikkake de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "B", description: "Inside bar seguida de falso rompimento para cima e perda da m\xEDnima interna; armadilha de compra." },
  { id: "three_stars_in_the_south", name: "Three Stars in the South", namePt: "Tr\xEAs Estrelas no Sul", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "C", description: "Tr\xEAs vermelhos com ranges decrescentes e m\xEDnimas menores; exaust\xE3o vendedora." },
  { id: "deliberation", name: "Deliberation", namePt: "Delibera\xE7\xE3o", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "C", description: "Dois verdes fortes seguidos de verde pequeno com range menor; perda de for\xE7a da alta (alerta de revers\xE3o)." },
  { id: "upside_gap_side_by_side_white", name: "Upside Gap Side-by-Side White Lines", namePt: "Linhas Brancas Lado a Lado em Gap de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 3, tier: "C", description: "Dois verdes de tamanho similar lado a lado ap\xF3s gap de alta; continua\xE7\xE3o." },
  { id: "downside_gap_side_by_side_white", name: "Downside Gap Side-by-Side White Lines", namePt: "Linhas Brancas Lado a Lado em Gap de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 3, tier: "C", description: "Dois verdes pequenos lado a lado dentro de gap de baixa; repique fraco e continua\xE7\xE3o da queda." },
  { id: "advance_block", name: "Advance Block", namePt: "Bloco de Avan\xE7o", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "C", description: "Tr\xEAs verdes com corpos cada vez menores e pavios superiores crescentes; perda de for\xE7a compradora." },
  // ───────────────────────── 3-4 candles — continuação / reversão ─────────────────────────
  { id: "last_engulfing_bull", name: "Last Bullish Engulfing", namePt: "\xDAltimo Engolfo de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 3, tier: "C", description: "Vermelho longo seguido de verde pequeno e verde maior que engole o pequeno; revers\xE3o de fundo." },
  { id: "last_engulfing_bear", name: "Last Bearish Engulfing", namePt: "\xDAltimo Engolfo de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 3, tier: "C", description: "Verde longo seguido de vermelho pequeno e vermelho maior que engole o pequeno; revers\xE3o de topo." },
  { id: "bullish_three_line_strike", name: "Bullish Three-Line Strike", namePt: "Tr\xEAs Linhas de Ataque de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 4, tier: "B", description: "Tr\xEAs vermelhos consecutivos com fechamentos menores e quarto verde que engole os tr\xEAs; retomada compradora." },
  { id: "bearish_three_line_strike", name: "Bearish Three-Line Strike", namePt: "Tr\xEAs Linhas de Ataque de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 4, tier: "B", description: "Tr\xEAs verdes consecutivos com fechamentos maiores e quarto vermelho que engole os tr\xEAs; retomada vendedora." },
  { id: "tower_top", name: "Tower Top", namePt: "Torre de Topo", direction: "PUT", category: "reversal_bearish", candleCount: 4, tier: "B", description: "Candle verde longo + pequenos candles laterais no topo + candle vermelho longo; revers\xE3o de topo." },
  { id: "tower_bottom", name: "Tower Bottom", namePt: "Torre de Fundo", direction: "CALL", category: "reversal_bullish", candleCount: 4, tier: "B", description: "Candle vermelho longo + pequenos candles laterais no fundo + candle verde longo; revers\xE3o de fundo." },
  { id: "concealing_baby_swallow", name: "Concealing Baby Swallow", namePt: "Andorinha Beb\xEA Oculta", direction: "CALL", category: "reversal_bullish", candleCount: 4, tier: "C", description: "Dois marubozus vermelhos seguidos de vermelho que engole o anterior e verde que fecha dentro dele; exaust\xE3o." },
  // ───────────────────────── 5+ candles — métodos, escadas, ilhas ─────────────────────────
  { id: "rising_three_methods", name: "Rising Three Methods", namePt: "Tr\xEAs M\xE9todos de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 5, tier: "B", description: "Verde longo + tr\xEAs pequenos vermelhos dentro do range + verde que fecha acima do primeiro; continua\xE7\xE3o." },
  { id: "falling_three_methods", name: "Falling Three Methods", namePt: "Tr\xEAs M\xE9todos de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 5, tier: "B", description: "Vermelho longo + tr\xEAs pequenos verdes dentro do range + vermelho que fecha abaixo do primeiro; continua\xE7\xE3o." },
  { id: "bullish_mat_hold", name: "Bullish Mat Hold", namePt: "Mat Hold de Alta", direction: "CALL", category: "continuation_bullish", candleCount: 5, tier: "B", description: "Verde longo + gap de alta + pequenos recuos + verde forte que supera o topo; continua\xE7\xE3o." },
  { id: "bearish_mat_hold", name: "Bearish Mat Hold", namePt: "Mat Hold de Baixa", direction: "PUT", category: "continuation_bearish", candleCount: 5, tier: "B", description: "Vermelho longo + gap de baixa + pequenos repiques + vermelho forte que rompe o fundo; continua\xE7\xE3o." },
  { id: "ladder_bottom", name: "Ladder Bottom", namePt: "Fundo em Escada", direction: "CALL", category: "reversal_bullish", candleCount: 5, tier: "B", description: "Quatro vermelhos com m\xEDnimas decrescentes + verde forte que fecha acima da abertura do anterior; revers\xE3o." },
  { id: "ladder_top", name: "Ladder Top", namePt: "Topo em Escada", direction: "PUT", category: "reversal_bearish", candleCount: 5, tier: "B", description: "Quatro verdes com m\xE1ximas ascendentes + vermelho forte que fecha abaixo da abertura do anterior; revers\xE3o." },
  { id: "bullish_breakaway", name: "Bullish Breakaway", namePt: "Breakaway de Alta", direction: "CALL", category: "reversal_bullish", candleCount: 5, tier: "B", description: "Vermelho longo com gap de baixa + tr\xEAs pequenos candles + verde forte; revers\xE3o de fundo." },
  { id: "bearish_breakaway", name: "Bearish Breakaway", namePt: "Breakaway de Baixa", direction: "PUT", category: "reversal_bearish", candleCount: 5, tier: "B", description: "Verde longo com gap de alta + tr\xEAs pequenos candles + vermelho forte; revers\xE3o de topo." },
  { id: "dumpling_top", name: "Dumpling Top", namePt: "Topo Bolinho (Dumpling)", direction: "PUT", category: "reversal_bearish", candleCount: 7, tier: "C", description: "Sequ\xEAncia de candles pequenos formando arco no topo seguida de gap de baixa; revers\xE3o de topo." },
  { id: "frying_pan_bottom", name: "Frying Pan Bottom", namePt: "Fundo Frigideira", direction: "CALL", category: "reversal_bullish", candleCount: 7, tier: "C", description: "Sequ\xEAncia de candles pequenos formando arco no fundo seguida de gap de alta; revers\xE3o de fundo." }
];
var CANDLE_CATALOG_BY_ID = Object.fromEntries(
  CANDLE_PATTERN_CATALOG.map((p) => [p.id, p])
);
var CANDLE_CATALOG_SIZE = CANDLE_PATTERN_CATALOG.length;

// src/lib/engine/candleEncyclopedia.ts
var pctBody = (c) => c.range > 0 ? c.body / c.range : 0;
var pctUp = (c) => c.range > 0 ? c.upperWick / c.range : 0;
var pctDn = (c) => c.range > 0 ? c.lowerWick / c.range : 0;
var topOf = (c) => Math.max(c.open, c.close);
var botOf = (c) => Math.min(c.open, c.close);
var midOf = (c) => (c.open + c.close) / 2;
var closePosOf = (c) => c.range > 0 ? (c.close - c.low) / c.range : 0.5;
var absBody = (c) => Math.abs(c.close - c.open);
var isBull = (c) => c.color === "green" || c.color === "doji" ? c.close > c.open : false;
var isBear = (c) => c.color === "red" || c.color === "doji" ? c.close < c.open : false;
var isDojiC = (c) => c.range > 0 && pctBody(c) <= 0.1;
function avgRange(candles, lookback = 14) {
  const slice = candles.slice(-lookback);
  if (slice.length === 0) return 1e-4;
  const sum2 = slice.reduce((acc, c) => acc + c.range, 0);
  return Math.max(sum2 / slice.length, 1e-4);
}
function tolOf(a, b) {
  return Math.max(a.range, b.range, 1e-4) * 0.14;
}
function gapUp(prev, cur) {
  return cur.low > prev.high + prev.range * 0.02;
}
function gapDown(prev, cur) {
  return cur.high < prev.low - prev.range * 0.02;
}
function priorTrend(candles, offsetFromEnd, lookback = 4) {
  const end = candles.length - 1 - offsetFromEnd;
  const start = Math.max(0, end - lookback);
  if (end <= start) return 0;
  const a = candles[start];
  const b = candles[end];
  const ref = Math.max(avgRange(candles.slice(0, end + 1), 10), 1e-4);
  return (b.close - a.close) / ref;
}
function locSuffix(ctx, dir) {
  if (dir === "PUT") {
    if (ctx.inSupplyZone) return " em Zona de Supply";
    if (ctx.nearResistance) return " em Resist\xEAncia";
  }
  if (dir === "CALL") {
    if (ctx.inDemandZone) return " em Zona de Demand";
    if (ctx.nearSupport) return " em Suporte";
  }
  return "";
}
function locMult(ctx, dir) {
  if (dir === "CALL") {
    if (ctx.inDemandZone) return 1.16;
    if (ctx.nearSupport) return 1.06;
  } else if (dir === "PUT") {
    if (ctx.inSupplyZone) return 1.16;
    if (ctx.nearResistance) return 1.06;
  }
  return 1;
}
function finalize(cand, candles, idx, ctx) {
  const entry = CANDLE_CATALOG_BY_ID[cand.id];
  if (!entry) return null;
  const last = candles[candles.length - 1];
  const forming = last?.possiblyForming === true;
  const confirmed = !forming && cand.confirmed !== false;
  const lm = entry.direction === "WAIT" ? 1 : locMult(ctx, entry.direction);
  let score = 0;
  if (entry.direction === "WAIT") {
    score = (entry.tier === "A" ? 0.7 : entry.tier === "B" ? 0.5 : 0.32) * (0.8 + clamp2(cand.strength, 0, 1) * 0.35);
  } else {
    const tierBase = entry.tier === "A" ? 1.34 : entry.tier === "B" ? 1.04 : 0.78;
    score = tierBase * (0.72 + clamp2(cand.strength, 0, 1) * 0.5) * lm + (cand.bonus ?? 0);
    if (entry.category === "continuation_bullish" && ctx.trendUp) score += 0.1;
    if (entry.category === "continuation_bearish" && ctx.trendDown) score += 0.1;
    if (entry.category === "reversal_bullish" && ctx.trendDown) score += 0.1;
    if (entry.category === "reversal_bearish" && ctx.trendUp) score += 0.1;
    if (entry.category === "reversal_bullish" && ctx.trendUp && !ctx.inDemandZone && !ctx.nearSupport) score -= 0.08;
    if (entry.category === "reversal_bearish" && ctx.trendDown && !ctx.inSupplyZone && !ctx.nearResistance) score -= 0.08;
    if (cand.confirmed === false) score *= 0.86;
    score = clamp2(score, 0.25, 2.35);
  }
  const reliability = clamp2(
    Math.round(38 + score * 22 + (entry.tier === "A" ? 6 : entry.tier === "B" ? 2 : -4) - (confirmed ? 0 : 3)),
    15,
    92
  );
  const suffix = locSuffix(ctx, entry.direction);
  const triggerLabel = `${entry.name}${suffix}`;
  const why = `${entry.name} (${entry.candleCount} candle${entry.candleCount > 1 ? "s" : ""}): ${cand.detail}. ${entry.description}`;
  const confirmation = entry.direction === "WAIT" ? "Aguardar rompimento do range com corpo direcional." : `Fechamento adicional ${entry.direction === "CALL" ? "acima da m\xE1xima" : "abaixo da m\xEDnima"} do padr\xE3o com corpo ${entry.direction === "CALL" ? "verde" : "vermelho"}.`;
  const invalidation = entry.direction === "WAIT" ? "Rompimento com corpo e continuidade fora do range de indefini\xE7\xE3o." : `Fechamento ${entry.direction === "CALL" ? "abaixo da m\xEDnima" : "acima da m\xE1xima"} do padr\xE3o invalida o gatilho.`;
  const candleLabel = idx === candles.length - 1 ? forming ? "Candle atual (0) \u2014 em forma\xE7\xE3o" : "Candle atual (0) \u2014 fechado" : `Candle ${idx - (candles.length - 1)}`;
  return {
    id: entry.id,
    name: entry.name,
    namePt: entry.namePt,
    direction: entry.direction,
    category: entry.category,
    candleCount: entry.candleCount,
    confirmed,
    quality: entry.tier,
    strength: Number(clamp2(cand.strength, 0, 1).toFixed(3)),
    reliability,
    score: Number(score.toFixed(2)),
    detail: cand.detail,
    why,
    confirmation,
    invalidation,
    triggerLabel,
    candleLabel
  };
}
function detectEncyclopediaPatterns(candles, ctx = {}) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const n = candles.length;
  const a = candles[n - 1];
  const b = candles[n - 2];
  const c = candles[n - 3];
  const d = candles[n - 4];
  const cands = [];
  const add = (id, strength, detail, extra) => {
    cands.push({ id, strength: clamp2(strength, 0, 1), detail, ...extra });
  };
  const avgR = avgRange(candles, 14);
  const rangeRel = a.range / avgR;
  const bodyA = pctBody(a);
  const upA = pctUp(a);
  const dnA = pctDn(a);
  const closePosA = closePosOf(a);
  const trendBefore = priorTrend(candles, 1, 4);
  const downBefore = trendBefore < -0.25 || !!ctx.trendDown;
  const upBefore = trendBefore > 0.25 || !!ctx.trendUp;
  const bullA = isBull(a);
  const bearA = isBear(a);
  if (isDojiC(a)) {
    const longLegs = upA >= 0.32 && dnA >= 0.32;
    if (a.range <= avgR * 0.06 && Math.abs(a.close - a.open) <= avgR * 0.015) {
      add("four_price_doji", 0.8, `abertura\u2248m\xE1xima\u2248m\xEDnima\u2248fechamento (range ${formatNum(rangeRel, 2)}x a m\xE9dia)`);
    }
    if (bodyA <= 0.04 && dnA >= 0.6 && upA <= 0.16) {
      add("dragonfly_doji", clamp2(dnA, 0, 1), `corpo nulo na m\xE1xima e pavio inferior ${Math.round(dnA * 100)}% do range`);
    } else if (bodyA <= 0.04 && upA >= 0.6 && dnA <= 0.16) {
      add("gravestone_doji", clamp2(upA, 0, 1), `corpo nulo na m\xEDnima e pavio superior ${Math.round(upA * 100)}% do range`);
    }
    if (upA >= 0.25 && dnA >= 0.25 && Math.abs(closePosA - 0.5) <= 0.14) {
      add("rickshaw_man", 0.5 + Math.min(upA, dnA), `doji com corpo no centro do range (fechamento em ${Math.round(closePosA * 100)}%)`);
    }
    if (longLegs) add("long_legged_doji", clamp2(upA + dnA, 0, 1), `pavios longos nos dois lados (${Math.round(upA * 100)}% / ${Math.round(dnA * 100)}%)`);
    add("doji", 0.55 + (1 - bodyA) * 0.3, `corpo ${Math.round(bodyA * 100)}% do range \u2014 equil\xEDbrio entre compra e venda`);
  } else if (bodyA <= 0.3 && upA >= 0.24 && dnA >= 0.24) {
    if (rangeRel >= 1.7) add("high_wave", clamp2((rangeRel - 1) / 2, 0, 1), `range ${formatNum(rangeRel, 2)}x a m\xE9dia com corpo pequeno (${Math.round(bodyA * 100)}%) e pavios longos`);
    add("spinning_top", 0.55 + (0.3 - bodyA), `corpo pequeno (${Math.round(bodyA * 100)}%) e pavios equilibrados (${Math.round(upA * 100)}% / ${Math.round(dnA * 100)}%)`);
    if (bullA && upBefore) add("bullish_spinning_top", 0.55, "pi\xE3o verde em contexto de alta \u2014 pausa compradora");
    if (bearA && downBefore) add("bearish_spinning_top", 0.55, "pi\xE3o vermelho em contexto de baixa \u2014 pausa vendedora");
  }
  const longLower = dnA >= 0.5 && bodyA <= 0.38 && upA <= 0.24;
  const longUpper = upA >= 0.5 && bodyA <= 0.38 && dnA <= 0.24;
  if (longLower) {
    if (dnA >= 0.55 && bodyA <= 0.16) add("takuri", dnA, `corpo m\xEDnimo (${Math.round(bodyA * 100)}%) e pavio inferior ${Math.round(dnA * 100)}% do range`);
    if (closePosA >= 0.52) {
      if (downBefore || closePosA >= 0.7) add("hammer", 0.6 + dnA * 0.35 + (downBefore ? 0.08 : 0), `pavio inferior ${Math.round(dnA * 100)}% do range, corpo ${Math.round(bodyA * 100)}% no topo, ap\xF3s ${downBefore ? "queda" : "teste de m\xEDnimas"}`);
      if (upBefore && downBefore) add("hanging_man", 0.55 + dnA * 0.3, `pavio inferior ${Math.round(dnA * 100)}% ap\xF3s alta \u2014 press\xE3o vendedora oculta`, { confirmed: false });
      else if (upBefore) add("hanging_man", 0.5 + dnA * 0.25, `pavio inferior longo (${Math.round(dnA * 100)}%) ap\xF3s alta \u2014 cautela compradora`, { confirmed: false });
    }
    if (dnA >= 0.6 && closePosA >= 0.55) add("pin_bar_bull", clamp2(dnA * 0.95 + bodyA * 0.2, 0, 1), `pavio inferior domina ${Math.round(dnA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`);
  }
  if (longUpper) {
    if (upA >= 0.55 && bodyA <= 0.16) add("gravestone_doji", upA, `corpo m\xEDnimo e pavio superior ${Math.round(upA * 100)}% do range`);
    if (closePosA <= 0.48) {
      if (upBefore || closePosA <= 0.3) add("shooting_star", 0.6 + upA * 0.35 + (upBefore ? 0.08 : 0), `pavio superior ${Math.round(upA * 100)}% do range, corpo ${Math.round(bodyA * 100)}% na base, ap\xF3s ${upBefore ? "alta" : "teste de m\xE1ximas"}`);
      if (downBefore) add("inverted_hammer", 0.55 + upA * 0.3, `pavio superior ${Math.round(upA * 100)}% ap\xF3s queda \u2014 teste de altas`, { confirmed: false });
    }
    if (upA >= 0.6 && closePosA <= 0.45) add("pin_bar_bear", clamp2(upA * 0.95 + bodyA * 0.2, 0, 1), `pavio superior domina ${Math.round(upA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`);
  }
  const noUp = upA <= 0.06;
  const noDn = dnA <= 0.06;
  if (bullA && bodyA >= 0.9) add("marubozu_bull", clamp2(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo verde ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`);
  if (bearA && bodyA >= 0.9) add("marubozu_bear", clamp2(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo vermelho ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`);
  if (bullA && bodyA >= 0.8 && noUp && !(bodyA >= 0.9 && noDn)) add("closing_marubozu_bull", bodyA, `sem pavio superior e corpo ${Math.round(bodyA * 100)}% do range`);
  if (bearA && bodyA >= 0.8 && noDn && !(bodyA >= 0.9 && noUp)) add("closing_marubozu_bear", bodyA, `sem pavio inferior e corpo ${Math.round(bodyA * 100)}% do range`);
  if (bullA && bodyA >= 0.8 && noDn && !noUp) add("opening_marubozu_bull", bodyA, `sem pavio inferior e corpo ${Math.round(bodyA * 100)}% do range`);
  if (bearA && bodyA >= 0.8 && noUp && !noDn) add("opening_marubozu_bear", bodyA, `sem pavio superior e corpo ${Math.round(bodyA * 100)}% do range`);
  if (bullA && bodyA >= 0.68 && dnA <= 0.05 && upA <= 0.28 && downBefore) add("belt_hold_bull", 0.62 + bodyA * 0.3, `abertura na m\xEDnima e corpo ${Math.round(bodyA * 100)}% do range ap\xF3s queda`);
  if (bearA && bodyA >= 0.68 && upA <= 0.05 && dnA <= 0.28 && upBefore) add("belt_hold_bear", 0.62 + bodyA * 0.3, `abertura na m\xE1xima e corpo ${Math.round(bodyA * 100)}% do range ap\xF3s alta`);
  if (b) {
    const bodyB = pctBody(b);
    const bullB = isBull(b);
    const bearB = isBear(b);
    const topB = topOf(b);
    const botB = botOf(b);
    const midB = midOf(b);
    const tol = tolOf(a, b);
    const bodyBabs = absBody(b);
    const bodyAabs = absBody(a);
    if (a.high <= b.high && a.low >= b.low) add("inside_bar", 0.55, `range atual (${formatNum(a.range, 4)}) contido no anterior (${formatNum(b.range, 4)})`, { confirmed: false });
    if (a.high > b.high && a.low < b.low && bodyA <= 0.45) add("outside_bar", 0.5, "range atual engole o anterior com corpo fraco \u2014 volatilidade sem dire\xE7\xE3o");
    if (gapUp(b, a) && bullB && bullA) add("rising_window", 0.6 + Math.min(0.3, (a.low - b.high) / Math.max(avgR, 1e-4)), `gap de alta de ${formatNum(a.low - b.high, 4)} entre dois candles verdes`);
    if (gapDown(b, a) && bearB && bearA) add("falling_window", 0.6 + Math.min(0.3, (b.low - a.high) / Math.max(avgR, 1e-4)), `gap de baixa de ${formatNum(b.low - a.high, 4)} entre dois candles vermelhos`);
    if (bearB && bullA && a.close >= b.open && a.open <= b.close && bodyAabs > bodyBabs * 1.02) {
      const ratio = clamp2(bodyAabs / Math.max(bodyBabs, 1e-4), 1, 3);
      add("bullish_engulfing", 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo verde (${formatNum(bodyAabs, 4)}) engole o corpo vermelho anterior (${formatNum(bodyBabs, 4)})`);
    }
    if (bullB && bearA && a.close <= b.open && a.open >= b.close && bodyAabs > bodyBabs * 1.02) {
      const ratio = clamp2(bodyAabs / Math.max(bodyBabs, 1e-4), 1, 3);
      add("bearish_engulfing", 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo vermelho (${formatNum(bodyAabs, 4)}) engole o corpo verde anterior (${formatNum(bodyBabs, 4)})`);
    }
    if (bearB && bodyB >= 0.45 && bullA && a.open < b.close && a.close > midB && a.close < b.open) {
      add("piercing_line", 0.58 + bodyA * 0.25 + clamp2((a.close - midB) / Math.max(bodyBabs, 1e-4), 0, 0.3), "candle verde abre abaixo e fecha acima da metade do corpo vermelho anterior");
    }
    if (bullB && bodyB >= 0.45 && bearA && a.open > b.close && a.close < midB && a.close > b.open) {
      add("dark_cloud_cover", 0.58 + bodyA * 0.25 + clamp2((midB - a.close) / Math.max(bodyBabs, 1e-4), 0, 0.3), "candle vermelho abre acima e fecha abaixo da metade do corpo verde anterior");
    }
    if (bearB && bodyB >= 0.4 && bullA && topOf(a) <= topB + tol * 0.15 && botOf(a) >= botB - tol * 0.15 && bodyAabs < bodyBabs * 0.92) {
      if (isDojiC(a)) add("bullish_harami_cross", 0.55 + bodyB * 0.25, "doji contido no corpo vermelho anterior \u2014 indecis\xE3o que enfraquece a queda", { confirmed: false });
      else add("bullish_harami", 0.5 + bodyB * 0.25, `corpo verde pequeno (${formatNum(bodyAabs, 4)}) contido no corpo vermelho anterior (${formatNum(bodyBabs, 4)})`, { confirmed: false });
      if (a.close < b.open && a.close > b.close) add("homing_pigeon", 0.5 + bodyB * 0.2, "candle verde contido no corpo do vermelho anterior em contexto de baixa", { confirmed: false });
    }
    if (bullB && bodyB >= 0.4 && bearA && topOf(a) <= topB + tol * 0.15 && botOf(a) >= botB - tol * 0.15 && bodyAabs < bodyBabs * 0.92) {
      if (isDojiC(a)) add("bearish_harami_cross", 0.55 + bodyB * 0.25, "doji contido no corpo verde anterior \u2014 indecis\xE3o que enfraquece a alta", { confirmed: false });
      else add("bearish_harami", 0.5 + bodyB * 0.25, `corpo vermelho pequeno (${formatNum(bodyAabs, 4)}) contido no corpo verde anterior (${formatNum(bodyBabs, 4)})`, { confirmed: false });
    }
    if (bearB && bodyB >= 0.4 && bullA && a.open < b.close && Math.abs(a.close - b.close) <= avgR * 0.14) {
      add("bullish_counterattack", 0.55 + bodyA * 0.2, "candle verde recupera e fecha na altura do fechamento do vermelho anterior");
    }
    if (bullB && bodyB >= 0.4 && bearA && a.open > b.close && Math.abs(a.close - b.close) <= avgR * 0.14) {
      add("bearish_counterattack", 0.55 + bodyA * 0.2, "candle vermelho devolve e fecha na altura do fechamento do verde anterior");
    }
    if (bearB && bullA && Math.abs(a.low - b.low) <= tol && b.low <= Math.min(c?.low ?? Infinity, d?.low ?? Infinity)) {
      add("tweezer_bottom", 0.55 + clamp2(1 - Math.abs(a.low - b.low) / tol, 0, 0.3), `m\xEDnimas praticamente iguais (${formatNum(a.low, 4)} / ${formatNum(b.low, 4)}) em teste de suporte`, { confirmed: false });
    }
    if (bullB && bearA && Math.abs(a.high - b.high) <= tol && b.high >= Math.max(c?.high ?? -Infinity, d?.high ?? -Infinity)) {
      add("tweezer_top", 0.55 + clamp2(1 - Math.abs(a.high - b.high) / tol, 0, 0.3), `m\xE1ximas praticamente iguais (${formatNum(a.high, 4)} / ${formatNum(b.high, 4)}) em teste de resist\xEAncia`, { confirmed: false });
    }
    if (bearB && bearA && Math.abs(a.close - b.close) <= tol) add("matching_low", 0.5, `dois fechamentos vendedores iguais (${formatNum(a.close, 4)}) \u2014 suporte defendido`);
    if (bullB && bullA && Math.abs(a.close - b.close) <= tol) add("matching_high", 0.5, `dois fechamentos compradores iguais (${formatNum(a.close, 4)}) \u2014 resist\xEAncia defendida`);
    if (bearB && bodyB >= 0.4 && bullA && gapUp(b, a) && a.open >= b.open && bodyA >= 0.5) add("bullish_kicker", 0.72 + bodyA * 0.25, "gap de abertura em alta ap\xF3s candle vermelho, com candle verde forte");
    if (bullB && bodyB >= 0.4 && bearA && gapDown(b, a) && a.open <= b.open && bodyA >= 0.5) add("bearish_kicker", 0.72 + bodyA * 0.25, "gap de abertura em baixa ap\xF3s candle verde, com candle vermelho forte");
    if (bearB && bullA && Math.abs(a.open - b.open) <= tol && a.close > b.open && bodyA >= 0.5) add("bullish_separating_lines", 0.52 + bodyA * 0.2, "candle verde abre na abertura do vermelho anterior e fecha acima");
    if (bullB && bearA && Math.abs(a.open - b.open) <= tol && a.close < b.open && bodyA >= 0.5) add("bearish_separating_lines", 0.52 + bodyA * 0.2, "candle vermelho abre na abertura do verde anterior e fecha abaixo");
    if (bearB && bodyB >= 0.45 && bullA && a.open < b.close && Math.abs(a.close - b.low) <= Math.max(tol, avgR * 0.1)) add("bullish_on_neck", 0.48 + bodyA * 0.2, "candle verde fecha na m\xEDnima do vermelho anterior \u2014 suporte de continua\xE7\xE3o");
    if (bullB && bodyB >= 0.45 && bearA && a.open > b.close && Math.abs(a.close - b.high) <= Math.max(tol, avgR * 0.1)) add("bearish_on_neck", 0.48 + bodyA * 0.2, "candle vermelho fecha na m\xE1xima do verde anterior \u2014 resist\xEAncia de continua\xE7\xE3o");
    if (bearB && bodyB >= 0.5 && bullA && a.open < b.low && a.close > b.low && a.close < b.close) add("in_neck", 0.48, "repique verde fecha logo acima da m\xEDnima anterior, sem recuperar o corpo vermelho \u2014 continua\xE7\xE3o da queda");
    if (bearB && bodyB >= 0.5 && bullA && a.close > b.close && a.close < midB) add("thrusting", 0.48, "repique verde fecha dentro do corpo vermelho anterior sem super\xE1-lo \u2014 venda tende a retomar");
    if (bearB && bodyB >= 0.5 && bullA && a.open < b.close && a.close > midB && a.close <= b.open) add("above_the_stomach", 0.55, "candle verde abre abaixo e fecha acima do meio do corpo vermelho anterior");
    if (bullB && bodyB >= 0.5 && bearA && a.open > b.close && a.close < midB && a.close >= b.open) add("below_the_stomach", 0.55, "candle vermelho abre acima e fecha abaixo do meio do corpo verde anterior");
    if (bullA && bodyA >= 0.68 && dnA <= 0.05 && bodyB >= 0.4 && bullB && a.close > b.close) add("bullish_belt_hold_pair", 0.55, "belt hold de alta seguido de continuidade compradora");
  }
  if (c && b) {
    const bA = pctBody(a);
    const bB = pctBody(b);
    const bC = pctBody(c);
    const uA2 = pctUp(a);
    const uB2 = pctUp(b);
    const uC2 = pctUp(c);
    const dA2 = pctDn(a);
    const dB2 = pctDn(b);
    const dC2 = pctDn(c);
    const bullC = isBull(c);
    const bearC = isBear(c);
    const bullB = isBull(b);
    const bearB = isBear(b);
    const bodyAabs2 = absBody(a);
    const bodyBabs2 = absBody(b);
    const bodyCabs = absBody(c);
    const topB2 = topOf(b);
    const topC = topOf(c);
    const botB2 = botOf(b);
    const botC = botOf(c);
    const midC = midOf(c);
    const tol3 = Math.max(a.range, b.range, c.range, 1e-4) * 0.14;
    const middleSmall = bB <= 0.34 && Math.min(b.range, c.range) > 0;
    if (bearC && bC >= 0.48 && middleSmall && topB2 <= topC + tol3 && bullA && bA >= 0.45 && a.close > midC) {
      const strength = 0.58 + clamp2((a.close - midC) / Math.max(bodyCabs, 1e-4), 0, 0.3) + (isDojiC(b) ? 0.06 : 0);
      if (isDojiC(b)) add("morning_doji_star", strength, "vermelho longo + Doji + verde longo fechando acima do meio do primeiro corpo");
      add("morning_star", strength, "vermelho longo + corpo pequeno + verde forte fechando acima da metade do primeiro corpo");
    }
    if (bullC && bC >= 0.48 && middleSmall && botB2 >= botC - tol3 && bearA && bA >= 0.45 && a.close < midC) {
      const strength = 0.58 + clamp2((midC - a.close) / Math.max(bodyCabs, 1e-4), 0, 0.3) + (isDojiC(b) ? 0.06 : 0);
      if (isDojiC(b)) add("evening_doji_star", strength, "verde longo + Doji + vermelho longo fechando abaixo do meio do primeiro corpo");
      add("evening_star", strength, "verde longo + corpo pequeno + vermelho forte fechando abaixo da metade do primeiro corpo");
    }
    if (bearC && bC >= 0.4 && isDojiC(b) && gapDown(c, b) && gapUp(b, a) && bullA && bA >= 0.4) {
      add("abandoned_baby_bull", 0.85, "Doji isolado por gaps de baixa e alta entre um vermelho longo e um verde forte");
    }
    if (bullC && bC >= 0.4 && isDojiC(b) && gapUp(c, b) && gapDown(b, a) && bearA && bA >= 0.4) {
      add("abandoned_baby_bear", 0.85, "Doji isolado por gaps de alta e baixa entre um verde longo e um vermelho forte");
    }
    if (bullC && bullB && bullA && bC >= 0.45 && bB >= 0.45 && bA >= 0.45 && b.close > c.close && a.close > b.close && topB2 >= topC - tol3 && topOf(a) >= topB2 - tol3) {
      const smallWicks = uC2 <= 0.32 && uB2 <= 0.32 && uA2 <= 0.32;
      add("three_white_soldiers", 0.62 + (smallWicks ? 0.2 : 0) + clamp2((a.close - c.open) / Math.max(avgR, 1e-4) * 0.04, 0, 0.15), `tr\xEAs candles verdes consecutivos com fechamentos ascendentes (${formatNum(c.close, 4)} \u2192 ${formatNum(b.close, 4)} \u2192 ${formatNum(a.close, 4)})${smallWicks ? " e pavios superiores curtos" : ""}`);
    }
    if (bearC && bearB && bearA && bC >= 0.45 && bB >= 0.45 && bA >= 0.45 && b.close < c.close && a.close < b.close && botB2 <= botC + tol3 && botOf(a) <= botB2 + tol3) {
      const smallWicks = dC2 <= 0.32 && dB2 <= 0.32 && dA2 <= 0.32;
      add("three_black_crows", 0.62 + (smallWicks ? 0.2 : 0) + clamp2((c.open - a.close) / Math.max(avgR, 1e-4) * 0.04, 0, 0.15), `tr\xEAs candles vermelhos consecutivos com fechamentos descendentes (${formatNum(c.close, 4)} \u2192 ${formatNum(b.close, 4)} \u2192 ${formatNum(a.close, 4)})${smallWicks ? " e pavios inferiores curtos" : ""}`);
    }
    const haramiBull3 = bearC && bC >= 0.4 && bullB && topB2 <= topC + tol3 && botB2 >= botC - tol3 && bodyBabs2 < bodyCabs * 0.95;
    if (haramiBull3 && bullA && a.close > Math.max(c.open, c.close)) add("three_inside_up", 0.68, "harami de alta confirmado por terceiro candle verde que fecha acima do primeiro");
    const haramiBear3 = bullC && bC >= 0.4 && bearB && topB2 <= topC + tol3 && botB2 >= botC - tol3 && bodyBabs2 < bodyCabs * 0.95;
    if (haramiBear3 && bearA && a.close < Math.min(c.open, c.close)) add("three_inside_down", 0.68, "harami de baixa confirmado por terceiro candle vermelho que fecha abaixo do primeiro");
    const engBull3 = bearC && bullB && b.close >= c.open && b.open <= c.close && bodyBabs2 > bodyCabs * 1.02;
    if (engBull3 && bullA && a.close > b.close) add("three_outside_up", 0.67, "engolfo de alta confirmado por terceiro candle verde que fecha acima do segundo");
    const engBear3 = bullC && bearB && b.close <= c.open && b.open >= c.close && bodyBabs2 > bodyCabs * 1.02;
    if (engBear3 && bearA && a.close < b.close) add("three_outside_down", 0.67, "engolfo de baixa confirmado por terceiro candle vermelho que fecha abaixo do segundo");
    if (isDojiC(c) && isDojiC(b) && isDojiC(a)) {
      if (b.high < c.low && b.high < a.low) add("bullish_tri_star", 0.68, "tr\xEAs Dojis consecutivos com o do meio em gap de baixa \u2014 exaust\xE3o vendedora");
      if (b.low > c.high && b.low > a.high) add("bearish_tri_star", 0.68, "tr\xEAs Dojis consecutivos com o do meio em gap de alta \u2014 exaust\xE3o compradora");
    }
    if (bearC && bullB && bearA && Math.abs(c.close - a.close) <= tol3 && b.close > c.close && a.high < b.high) {
      add("stick_sandwich", 0.62, `dois fechamentos vermelhos iguais (${formatNum(c.close, 4)} / ${formatNum(a.close, 4)}) com candle verde entre eles \u2014 suporte duplo`);
    }
    if (bullC && bullB && gapUp(c, b) && bearA && a.open < b.close && a.open > b.open && a.close < b.open && a.close > topC) {
      add("bullish_tasuki_gap", 0.62, "gap de alta entre dois verdes seguido de vermelho que fecha dentro do gap sem fech\xE1-lo \u2014 continua\xE7\xE3o");
    }
    if (bearC && bearB && gapDown(c, b) && bullA && a.open > b.close && a.open < b.open && a.close > b.open && a.close < botC) {
      add("bearish_tasuki_gap", 0.62, "gap de baixa entre dois vermelhos seguido de verde que fecha dentro do gap sem fech\xE1-lo \u2014 continua\xE7\xE3o");
    }
    if (bearC && bC >= 0.4 && bearB && bB <= 0.5 && b.low < c.low && botB2 < botC && bullA && a.close < b.open && a.close > b.close && a.high < b.high) {
      add("unique_three_river_bottom", 0.62, "vermelho longo + pequeno vermelho com m\xEDnima menor + verde pequeno contido no segundo \u2014 exaust\xE3o vendedora");
    }
    if (bullC && bC >= 0.45 && gapUp(c, b) && bearB && bearA && a.close < b.close && a.close > c.close) {
      add("upside_gap_two_crows", 0.58, "verde longo em gap + dois vermelhos pequenos com o segundo fechando abaixo do primeiro \u2014 topo");
    }
    if (bearC && bC >= 0.45 && gapDown(c, b) && bullB && bullA && a.close < c.close) {
      add("downside_gap_two_rabbits", 0.5, "sequ\xEAncia de dois verdes pequenos em gap de baixa ap\xF3s queda \u2014 desacelera\xE7\xE3o vendedora");
    }
    if (bearC && bearB && bearA && b.low < c.low && a.low < b.low && c.range > b.range * 1.05 && b.range > a.range * 1.05 && bA <= 0.32) {
      add("three_stars_in_the_south", 0.62, "tr\xEAs vermelhos com ranges decrescentes e m\xEDnimas menores; \xFAltimo corpo pequeno \u2014 exaust\xE3o vendedora");
    }
    if (bullC && bullB && bullA && bC >= 0.5 && bB >= 0.5 && bA <= 0.22 && a.range < b.range * 0.82 && a.close > b.close && b.close > c.close) {
      add("deliberation", 0.58, "dois verdes fortes seguidos de verde pequeno com range menor \u2014 perda de for\xE7a compradora");
    }
    if (bullC && bullB && bullA && bC >= 0.45 && bB >= 0.35 && b.close > c.close && a.close > b.close && bodyCabs > bodyBabs2 && bodyBabs2 > bodyAabs2 && (uA2 > uB2 || uA2 >= 0.25)) {
      add("advance_block", 0.62, "tr\xEAs verdes com corpos decrescentes e pavios superiores crescentes \u2014 perda de for\xE7a compradora");
    }
    if (bullC && bullB && gapUp(c, b) && bullA && Math.abs(a.open - b.open) <= tol3 && a.close > b.close) {
      add("upside_gap_side_by_side_white", 0.6, "dois verdes de tamanho similar lado a lado ap\xF3s gap de alta \u2014 continua\xE7\xE3o");
    }
    if (bearC && gapDown(c, b) && bullB && bullA && Math.abs(a.open - b.open) <= tol3) {
      add("downside_gap_side_by_side_white", 0.52, "dois verdes pequenos lado a lado dentro de gap de baixa \u2014 repique fraco, continua\xE7\xE3o da queda");
    }
  }
  if (d && c && b) {
    const bD = pctBody(d);
    const bullD = isBull(d);
    const bearD = isBear(d);
    const bullC4 = isBull(c);
    const bearC4 = isBear(c);
    const bullB4 = isBull(b);
    const bearB4 = isBear(b);
    const bodyCabs4 = absBody(c);
    const bodyBabs4 = absBody(b);
    const bodyAabs4 = absBody(a);
    const tol4 = Math.max(a.range, b.range, c.range, d.range, 1e-4) * 0.14;
    if (c.high <= d.high && c.low >= d.low) {
      if (b.low < c.low && bullA && a.close > c.high) add("hikkake_bull", 0.64, "inside bar seguida de falso rompimento para baixo e recupera\xE7\xE3o acima da m\xE1xima interna \u2014 armadilha de venda");
      if (b.high > c.high && bearA && a.close < c.low) add("hikkake_bear", 0.64, "inside bar seguida de falso rompimento para cima e perda da m\xEDnima interna \u2014 armadilha de compra");
    }
    if (bearC4 && pctBody(c) >= 0.45 && bullB4 && bodyBabs4 < bodyCabs4 * 0.7 && bullA && a.close > b.open && a.open <= b.open && bodyAabs4 > bodyBabs4 * 1.05 && a.close < c.open) {
      add("last_engulfing_bull", 0.6, "vermelho longo + verde pequeno + verde que engole o pequeno (\xFAltimo engolfo) \u2014 revers\xE3o de fundo");
    }
    if (bullC4 && pctBody(c) >= 0.45 && bearB4 && bodyBabs4 < bodyCabs4 * 0.7 && bearA && a.close < b.open && a.open >= b.open && bodyAabs4 > bodyBabs4 * 1.05 && a.close > c.open) {
      add("last_engulfing_bear", 0.6, "verde longo + vermelho pequeno + vermelho que engole o pequeno (\xFAltimo engolfo) \u2014 revers\xE3o de topo");
    }
    if (bearC4 && bearB4 && isBear(d) && b.close < c.close && c.close < d.close && bullA && a.open <= c.close && a.close >= d.open) {
      add("bullish_three_line_strike", 0.72, "tr\xEAs vermelhos consecutivos com fechamentos menores e quarto verde que engole os tr\xEAs \u2014 retomada compradora");
    }
    if (bullC4 && bullB4 && isBull(d) && b.close > c.close && c.close > d.close && bearA && a.open >= c.close && a.close <= d.open) {
      add("bearish_three_line_strike", 0.72, "tr\xEAs verdes consecutivos com fechamentos maiores e quarto vermelho que engole os tr\xEAs \u2014 retomada vendedora");
    }
    if (bullD && bD >= 0.5 && pctBody(c) <= 0.36 && pctBody(b) <= 0.36 && bearA && pctBody(a) >= 0.5 && a.close < midOf(d)) {
      add("tower_top", 0.68, "verde longo + candles pequenos de consolida\xE7\xE3o no topo + vermelho longo \u2014 revers\xE3o de topo");
    }
    if (bearD && bD >= 0.5 && pctBody(c) <= 0.36 && pctBody(b) <= 0.36 && bullA && pctBody(a) >= 0.5 && a.close > midOf(d)) {
      add("tower_bottom", 0.68, "vermelho longo + candles pequenos de consolida\xE7\xE3o no fundo + verde longo \u2014 revers\xE3o de fundo");
    }
    if (bearD && bearC4 && bearB4 && b.high >= c.high && b.low <= c.low && bullA && a.close > b.close && a.close < b.open && a.high < b.high) {
      add("concealing_baby_swallow", 0.6, "sequ\xEAncia vendedora com absor\xE7\xE3o do candle anterior e verde de recupera\xE7\xE3o dentro do corpo \u2014 exaust\xE3o");
    }
    if (gapDown(d, c) && gapUp(b, a)) add("island_reversal_bull", 0.68, "ilha de fundo isolada por gap de baixa na entrada e gap de alta na sa\xEDda \u2014 revers\xE3o de alta");
    if (gapUp(d, c) && gapDown(b, a)) add("island_reversal_bear", 0.68, "ilha de topo isolada por gap de alta na entrada e gap de baixa na sa\xEDda \u2014 revers\xE3o de baixa");
  }
  if (candles.length >= 5) {
    const e = candles[candles.length - 5];
    const bE = pctBody(e);
    const bullE = isBull(e);
    const bearE = isBear(e);
    const tol5 = Math.max(a.range, b.range, c.range, d?.range ?? 0, e.range, 1e-4) * 0.16;
    const midA = [b, c, d].filter(Boolean);
    if (bullE && bE >= 0.52 && bullA && pctBody(a) >= 0.45 && a.close > e.close && midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.high + tol5 && x.low >= e.low - tol5) && midA.filter((x) => isBear(x)).length >= 2) {
      add("rising_three_methods", 0.7, "verde longo + tr\xEAs pequenos candles de corre\xE7\xE3o dentro do range + verde que fecha acima do primeiro \u2014 continua\xE7\xE3o de alta");
    }
    if (bearE && bE >= 0.52 && bearA && pctBody(a) >= 0.45 && a.close < e.close && midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.high + tol5 && x.low >= e.low - tol5) && midA.filter((x) => isBull(x)).length >= 2) {
      add("falling_three_methods", 0.7, "vermelho longo + tr\xEAs pequenos candles de corre\xE7\xE3o dentro do range + vermelho que fecha abaixo do primeiro \u2014 continua\xE7\xE3o de baixa");
    }
    if (bullE && bE >= 0.5 && bullA && a.close > e.high && pctBody(a) >= 0.4 && midA.every((x) => pctBody(x) <= 0.45 && x.low >= e.open - tol5) && b.low >= e.close - e.range * 0.35 && midA.filter((x) => isBear(x)).length >= 2) {
      add("bullish_mat_hold", 0.68, "verde longo + pequenos recuos contidos acima da abertura + verde forte que supera o topo \u2014 continua\xE7\xE3o");
    }
    if (bearE && bE >= 0.5 && bearA && a.close < e.low && pctBody(a) >= 0.4 && midA.every((x) => pctBody(x) <= 0.45 && x.high <= e.open + tol5) && b.high <= e.close + e.range * 0.35 && midA.filter((x) => isBull(x)).length >= 2) {
      add("bearish_mat_hold", 0.68, "vermelho longo + pequenos repiques contidos abaixo da abertura + vermelho forte que rompe o fundo \u2014 continua\xE7\xE3o");
    }
    if (candles.length >= 5 && d && c && b) {
      const e2 = candles[candles.length - 5];
      const allBears = isBear(e2) && isBear(d) && isBear(c) && isBear(b);
      if (allBears && d.low < e2.low && c.low < d.low && b.low < c.low && pctUp(b) >= 0.18 && bullA && a.open > b.close && a.close > b.open) {
        add("ladder_bottom", 0.7, "quatro vermelhos com m\xEDnimas decrescentes (\xFAltimo com pavio superior) + verde que fecha acima da abertura do anterior \u2014 revers\xE3o");
      }
      const allBulls = isBull(e2) && isBull(d) && isBull(c) && isBull(b);
      if (allBulls && d.high > e2.high && c.high > d.high && b.high > c.high && pctDn(b) >= 0.18 && bearA && a.open < b.close && a.close < b.open) {
        add("ladder_top", 0.7, "quatro verdes com m\xE1ximas ascendentes (\xFAltimo com pavio inferior) + vermelho que fecha abaixo da abertura do anterior \u2014 revers\xE3o");
      }
    }
    if (candles.length >= 5) {
      const e3 = candles[candles.length - 5];
      if (isBear(e3) && pctBody(e3) >= 0.48 && gapDown(e3, d) && bullA && pctBody(a) >= 0.45 && a.close > d.high && d.close < e3.low) {
        add("bullish_breakaway", 0.66, "vermelho longo + gap de baixa + tr\xEAs pequenos candles + verde forte que fecha o gap \u2014 revers\xE3o de fundo");
      }
      if (isBull(e3) && pctBody(e3) >= 0.48 && gapUp(e3, d) && bearA && pctBody(a) >= 0.45 && a.close < d.low && d.close > e3.high) {
        add("bearish_breakaway", 0.66, "verde longo + gap de alta + tr\xEAs pequenos candles + vermelho forte que fecha o gap \u2014 revers\xE3o de topo");
      }
    }
  }
  if (candles.length >= 7) {
    const cluster = candles.slice(-7, -1);
    const smallCount = cluster.filter((x) => pctBody(x) <= 0.4).length;
    if (smallCount >= 5 && bearA && pctBody(a) >= 0.35 && a.close < Math.min(...cluster.map((x) => x.low))) {
      add("dumpling_top", 0.64, "sequ\xEAncia de candles pequenos formando arco no topo seguida de quebra vendedora \u2014 revers\xE3o de topo");
    }
    if (smallCount >= 5 && bullA && pctBody(a) >= 0.35 && a.close > Math.max(...cluster.map((x) => x.high))) {
      add("frying_pan_bottom", 0.64, "sequ\xEAncia de candles pequenos formando arco no fundo seguida de rompimento comprador \u2014 revers\xE3o de fundo");
    }
  }
  const best = /* @__PURE__ */ new Map();
  for (let i = 0; i < cands.length; i++) {
    const m = finalize(cands[i], candles, n - 1, ctx);
    if (!m) continue;
    const prev = best.get(m.id);
    if (!prev || m.score > prev.score) best.set(m.id, m);
  }
  return [...best.values()].sort((x, y) => y.score - x.score || x.name.localeCompare(y.name));
}

// src/lib/engine/regime.ts
var THRESHOLDS = {
  M1: {
    adxStrong: 24,
    adxWeak: 18,
    bwHigh: 3.2,
    bwLow: 0.75,
    slopeNormStrong: 0.055,
    slopeNormWeak: 0.02,
    slopeAbsStrong: 11e-4,
    slopeAbsWeak: 35e-5,
    atrPctHigh: 1.15,
    atrPctLow: 0.14,
    chopErWeak: 0.22,
    chopErBorderline: 0.28,
    chopAdxBorderline: 24,
    zExtreme: 2.2
  },
  M5: {
    adxStrong: 25,
    adxWeak: 20,
    bwHigh: 3.8,
    bwLow: 0.9,
    slopeNormStrong: 0.05,
    slopeNormWeak: 0.018,
    slopeAbsStrong: 12e-4,
    slopeAbsWeak: 4e-4,
    atrPctHigh: 1.4,
    atrPctLow: 0.18,
    chopErWeak: 0.2,
    chopErBorderline: 0.26,
    chopAdxBorderline: 25,
    zExtreme: 2.1
  },
  M15: {
    adxStrong: 27,
    adxWeak: 20,
    bwHigh: 4.2,
    bwLow: 1,
    slopeNormStrong: 0.045,
    slopeNormWeak: 0.015,
    slopeAbsStrong: 13e-4,
    slopeAbsWeak: 45e-5,
    atrPctHigh: 1.8,
    atrPctLow: 0.22,
    chopErWeak: 0.2,
    chopErBorderline: 0.25,
    chopAdxBorderline: 26,
    zExtreme: 2
  },
  DEFAULT: {
    adxStrong: 25,
    adxWeak: 20,
    bwHigh: 3.5,
    bwLow: 0.8,
    slopeNormStrong: 0.05,
    slopeNormWeak: 0.02,
    slopeAbsStrong: 12e-4,
    slopeAbsWeak: 4e-4,
    atrPctHigh: 1.2,
    atrPctLow: 0.15,
    chopErWeak: 0.2,
    chopErBorderline: 0.26,
    chopAdxBorderline: 25,
    zExtreme: 2.2
  }
};
function resolveTf(tf) {
  if (tf === "M1" || tf === "M2") return "M1";
  if (tf === "M5") return "M5";
  if (tf === "M15" || tf === "M30") return "M15";
  return "DEFAULT";
}
function alternationCount(candles, lookback = 6) {
  const lastN = candles.slice(-Math.min(lookback, candles.length));
  let alternations = 0;
  for (let i = 1; i < lastN.length; i++) {
    const a = lastN[i - 1].color;
    const b = lastN[i].color;
    if (a === "green" && b === "red" || a === "red" && b === "green") alternations++;
  }
  return alternations;
}
function computeDirectionalEfficiency(closes, period) {
  if (closes.length < 2) return 0;
  const n = Math.min(period, closes.length - 1);
  const start = closes.length - 1 - n;
  const end = closes.length - 1;
  const net = Math.abs(closes[end] - closes[start]);
  let sumMoves = 0;
  for (let i = start + 1; i <= end; i++) {
    sumMoves += Math.abs(closes[i] - closes[i - 1]);
  }
  if (sumMoves === 0) return net === 0 ? 0 : 1;
  return net / sumMoves;
}
function classifyBasicRegime(params) {
  const { closes, highs, lows, candles, t } = params;
  const atrSeries = atr(highs, lows, closes, 14);
  const adxSeries = adx(highs, lows, closes, 14);
  const bbSeries = bollingerBands(closes, 20, 2);
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const atrPctSeries = atrPercent(atrSeries, closes);
  const atr14 = lastValue(atrSeries);
  const adx14 = lastValue(adxSeries);
  const bb = bbSeries[bbSeries.length - 1] ?? null;
  const ema20Last = lastValue(ema20);
  const ema50Last = lastValue(ema50);
  const linSlope = linearRegressionSlope(closes, Math.min(20, closes.length));
  const slopeNorm = normalizedSlope(closes, Math.min(20, closes.length));
  const atrPct = lastValue(atrPctSeries);
  const erTa = kaufmanEfficiencyRatio(closes, Math.min(10, Math.max(2, closes.length - 1)));
  const er = erTa ?? computeDirectionalEfficiency(closes, Math.min(10, Math.max(2, closes.length - 1)));
  const alternations = alternationCount(candles, 6);
  const recentRanges = candles.slice(-20).map((c) => c.range);
  const avgRange2 = recentRanges.length ? recentRanges.reduce((a, b) => a + b, 0) / recentRanges.length : 0;
  const lastRange = candles[candles.length - 1]?.range ?? 0;
  const relVol = avgRange2 > 0 ? lastRange / avgRange2 : 1;
  const bw = bb?.bandwidth ?? 0;
  const highVol = (bb ? bw > t.bwHigh : false) || relVol > 1.8 || atrPct !== null && atrPct > t.atrPctHigh;
  const lowVol = (bb ? bw < t.bwLow : false) || relVol < 0.45 || atrPct !== null && atrPct < t.atrPctLow;
  const adxStrong = adx14 !== null && adx14 >= t.adxStrong;
  const adxWeak = adx14 !== null && adx14 < t.adxWeak;
  const adxBorderline = adx14 !== null && adx14 >= t.adxWeak && adx14 < t.chopAdxBorderline;
  const emaAlignedBull = ema20Last !== null && ema50Last !== null && ema20Last > ema50Last;
  const emaAlignedBear = ema20Last !== null && ema50Last !== null && ema20Last < ema50Last;
  const slopeStrong = linSlope !== null && Math.abs(linSlope) > t.slopeAbsStrong || slopeNorm !== null && Math.abs(slopeNorm) > t.slopeNormStrong;
  const slopeWeak = linSlope !== null && Math.abs(linSlope) < t.slopeAbsWeak && (slopeNorm === null || Math.abs(slopeNorm) < t.slopeNormWeak);
  const chopStrong = er < t.chopErWeak && (adxWeak || adxBorderline) || alternations >= 4 && (adxWeak || adxBorderline) || er < t.chopErBorderline && adxWeak || adxBorderline && er < t.chopErBorderline && alternations >= 3;
  let label = "Transi\xE7\xE3o / indefinido";
  let avoid = false;
  if (highVol && !adxStrong) {
    label = "Mercado altamente vol\xE1til / inst\xE1vel";
    avoid = true;
  } else if (chopStrong) {
    label = "Mercado lateral/chop (alto ru\xEDdo)";
    avoid = true;
  } else if (lowVol && adxWeak) {
    label = "Mercado com baixa volatilidade / consolida\xE7\xE3o";
    avoid = true;
  } else if (adxStrong && (emaAlignedBull || emaAlignedBear) && slopeStrong) {
    label = emaAlignedBull ? "Tend\xEAncia forte de alta" : "Tend\xEAncia forte de baixa";
  } else if ((emaAlignedBull || emaAlignedBear) && !adxWeak) {
    label = emaAlignedBull ? "Tend\xEAncia fraca/moderada de alta" : "Tend\xEAncia fraca/moderada de baixa";
  } else if (adxWeak && slopeWeak) {
    label = "Mercado lateral";
    avoid = true;
  } else {
    label = "Regi\xE3o de transi\xE7\xE3o";
    avoid = true;
  }
  let directionHint2 = "WAIT";
  if (!avoid && !chopStrong) {
    if (emaAlignedBull && (linSlope ?? 0) > 0) directionHint2 = "CALL";
    else if (emaAlignedBear && (linSlope ?? 0) < 0) directionHint2 = "PUT";
  }
  return { label, avoid, chopStrong, highVol, lowVol, adx14, atr14, atrPct, bw, slopeNorm, linSlope, er, alternations, directionHint: directionHint2 };
}
function analyzeRegime(candles, options) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  const tf = resolveTf(options?.timeframe);
  const t = THRESHOLDS[tf];
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const current = classifyBasicRegime({ closes, highs, lows, candles, t });
  const {
    label: regimeLabel,
    avoid,
    chopStrong,
    highVol,
    lowVol,
    adx14,
    atr14,
    atrPct,
    bw,
    slopeNorm,
    linSlope,
    er,
    alternations,
    directionHint: directionHint2
  } = current;
  const z20 = lastValue(zScore(closes, 20));
  const extremeZ = z20 !== null && Math.abs(z20) >= t.zExtreme;
  if (atr14 === null) missing.push("ATR 14 indispon\xEDvel.");
  if (adx14 === null) missing.push("ADX 14 indispon\xEDvel (pode exigir mais candles).");
  if (bw === 0) missing.push("Bandwidth de Bollinger indispon\xEDvel ou zero.");
  if (atr14 !== null) evidences.push({ label: "ATR 14", value: formatNum(atr14, 5) });
  if (atrPct !== null) evidences.push({ label: "ATR% (normalizado)", value: `${formatNum(atrPct, 4)}%` });
  if (adx14 !== null) evidences.push({ label: "ADX 14", value: formatNum(adx14, 2) });
  evidences.push({ label: "BB Bandwidth", value: formatNum(bw, 4) });
  if (slopeNorm !== null) evidences.push({ label: "Slope normalizado (20)", value: `${formatNum(slopeNorm, 5)}%/bar` });
  if (z20 !== null) evidences.push({ label: "Z-score pre\xE7o (20)", value: formatNum(z20, 3) });
  evidences.push({ label: "Efici\xEAncia direcional (ER)", value: `${formatNum(er * 100, 1)}%` });
  evidences.push({ label: "Altern\xE2ncias (6)", value: String(alternations) });
  evidences.push({ label: "Timeframe (regime)", value: options?.timeframe ?? "UNKNOWN" });
  let microTrendInMacroRange = false;
  let microTrendDirection = "WAIT";
  let macroRegimeLabel = regimeLabel;
  if (candles.length >= 28) {
    const microSlice = candles.slice(-12);
    const macroSlice = candles.slice(-Math.min(40, candles.length));
    const micro = classifyBasicRegime({
      closes: microSlice.map((c) => c.close),
      highs: microSlice.map((c) => c.high),
      lows: microSlice.map((c) => c.low),
      candles: microSlice,
      t
    });
    const macro = classifyBasicRegime({
      closes: macroSlice.map((c) => c.close),
      highs: macroSlice.map((c) => c.high),
      lows: macroSlice.map((c) => c.low),
      candles: macroSlice,
      t
    });
    macroRegimeLabel = macro.label;
    const macroLateral = /lateral|chop|consolida/i.test(macro.label) || macro.avoid && !/tendência forte/i.test(macro.label);
    const microTrending = /tendência/i.test(micro.label) && !/transição/i.test(micro.label);
    microTrendInMacroRange = macroLateral && microTrending;
    microTrendDirection = micro.directionHint;
    if (microTrendInMacroRange) {
      reasons.push(`Microtend\xEAncia em macro lateral detectada: macro="${macro.label}" | micro="${micro.label}". Scalping apenas com cautela.`);
      evidences.push({ label: "Micro vs Macro", value: `Micro ${micro.label} dentro de macro ${macro.label}` });
    }
  }
  let regimeTransition = "STABLE";
  let previousRegimeLabel = regimeLabel;
  if (candles.length >= 30) {
    const prevSlice = candles.slice(0, -8);
    if (prevSlice.length >= 20) {
      const prev = classifyBasicRegime({
        closes: prevSlice.map((c) => c.close),
        highs: prevSlice.map((c) => c.high),
        lows: prevSlice.map((c) => c.low),
        candles: prevSlice,
        t
      });
      previousRegimeLabel = prev.label;
      if (prev.label !== regimeLabel) {
        regimeTransition = `${prev.label} -> ${regimeLabel}`;
        reasons.push(`Transi\xE7\xE3o de regime detectada: ${regimeTransition}.`);
      } else {
        regimeTransition = "STABLE";
      }
    }
  }
  evidences.push({ label: "Regime anterior", value: previousRegimeLabel });
  evidences.push({ label: "Transi\xE7\xE3o de regime", value: regimeTransition });
  let regimeLabelFinal = regimeLabel;
  let avoidFinal = avoid;
  let avoidReason = "";
  if (highVol && !/tendência forte/i.test(regimeLabel)) {
    avoidReason = "Volatilidade alta sem tend\xEAncia clara (risco de ru\xEDdo).";
  } else if (chopStrong) {
    avoidReason = "Chop/lateral forte: baixa efici\xEAncia direcional e/ou altern\xE2ncia alta (evitar entradas agressivas).";
  } else if (lowVol && (adx14 === null || adx14 < t.adxWeak)) {
    avoidReason = "Baixa volatilidade e baixa for\xE7a direcional (consolida\xE7\xE3o).";
  } else if (adx14 !== null && adx14 < t.adxWeak && (slopeNorm === null || Math.abs(slopeNorm) < t.slopeNormWeak)) {
    avoidReason = "Mercado lateral sem dire\xE7\xE3o definida.";
  } else if (avoid) {
    avoidReason = "Condi\xE7\xE3o de transi\xE7\xE3o: sinais tendem a ter baixa confiabilidade.";
  }
  if (microTrendInMacroRange) {
    avoidFinal = true;
    avoidReason = avoidReason || "Microtend\xEAncia em macro lateral: operar s\xF3 com conflu\xEAncia excepcional e confirma\xE7\xE3o.";
  }
  const erChopPressure = er < t.chopErBorderline && (adx14 !== null && adx14 < t.chopAdxBorderline);
  if (erChopPressure && !/tendência forte/i.test(regimeLabelFinal)) {
    avoidFinal = true;
    if (!avoidReason) avoidReason = "Efici\xEAncia direcional baixa com ADX borderline: contexto de chop/ru\xEDdo.";
    if (!/chop|lateral/i.test(regimeLabelFinal)) {
      regimeLabelFinal = "Mercado lateral/chop (baixo ER)";
    }
  }
  reasons.push(`Regime identificado: ${regimeLabelFinal}.`);
  if (highVol) reasons.push("Volatilidade relativa elevada.");
  if (lowVol) reasons.push("Volatilidade relativa comprimida.");
  if (adx14 !== null) reasons.push(adx14 >= t.adxStrong ? "ADX indica for\xE7a direcional." : adx14 < t.adxWeak ? "ADX baixo indica falta de for\xE7a direcional." : "ADX em zona intermedi\xE1ria.");
  if (linSlope !== null) reasons.push(`Inclina\xE7\xE3o linear (20 candles): ${formatNum(linSlope, 6)}.`);
  if (slopeNorm !== null) reasons.push(`Slope normalizado (20): ${formatNum(slopeNorm, 5)}%/bar.`);
  if (atrPct !== null) reasons.push(`ATR%: ${formatNum(atrPct, 4)}%.`);
  if (z20 !== null) reasons.push(`Z-score pre\xE7o (20): ${formatNum(z20, 3)}.`);
  if (er < t.chopErBorderline) reasons.push(`Efici\xEAncia direcional baixa (${formatNum(er * 100, 1)}%).`);
  if (alternations >= 3) reasons.push(`Altern\xE2ncia alta nos \xFAltimos candles (${alternations}).`);
  if (extremeZ) reasons.push(`Z-score extremo (${formatNum(z20, 2)}) indica poss\xEDvel estiramento/mean reversion.`);
  if (avoidFinal) reasons.push(`Condi\xE7\xE3o de cautela: ${avoidReason}`);
  evidences.push({ label: "Regime", value: regimeLabelFinal });
  evidences.push({ label: "Evitar opera\xE7\xE3o", value: avoidFinal ? "Sim" : "N\xE3o" });
  if (avoidFinal) evidences.push({ label: "Motivo de cautela", value: avoidReason });
  let direction = "WAIT";
  if (!avoidFinal && !chopStrong) {
    direction = directionHint2;
  }
  const dataQuality = clamp2(Math.round((candles.length >= 40 ? 95 : candles.length >= 25 ? 70 : 40) - missing.length * 10), 0, 100);
  const chopPenalty = chopStrong ? 18 : er < t.chopErBorderline ? 10 : 0;
  const technicalConfidence = clamp2(Math.round((avoidFinal ? 34 : 56) + (adx14 ? Math.min(adx14, 40) : 0) * 0.55 - (extremeZ ? 5 : 0) - chopPenalty), 0, 90);
  const avoidNoTrade = avoidFinal && (chopStrong || /lateral|chop|consolidação|baixa volatilidade/i.test(regimeLabelFinal));
  return {
    atr14,
    adx14,
    result: {
      id: "regime",
      name: "IA 07 - Regime de Mercado",
      role: "Classifica\xE7\xE3o de tend\xEAncia/volatilidade e filtro de condi\xE7\xF5es ruins",
      status: candles.length < 20 ? "blocked" : "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        regimeLabel: regimeLabelFinal,
        previousRegimeLabel,
        regimeTransition,
        avoid: avoidFinal,
        avoidReason,
        avoidNoTrade,
        tradePermission: avoidFinal ? microTrendInMacroRange ? "CAUTELA_EXTREMA" : "BLOQUEAR_AGRESSIVO" : "PERMITIR_COM_CONFIRMACAO",
        highVol,
        lowVol,
        adx14,
        atr14,
        atrPct,
        bw,
        linSlope,
        slopeNorm,
        priceZScore: z20,
        efficiency: er,
        directionalEfficiency: er,
        alternations,
        chopStrong: chopStrong || erChopPressure,
        extremeZ,
        timeframe: options?.timeframe ?? "UNKNOWN",
        thresholds: t,
        microTrendInMacroRange,
        microTrendDirection,
        macroRegimeLabel
      }
    }
  };
}

// src/lib/engine/trend.ts
function getTfThresholds(tf) {
  if (tf === "M5") {
    return {
      minCrossDisplacementPct: 0.06,
      slope9Strong: 1e-3,
      slope20Strong: 8e-4,
      slope50Strong: 45e-5,
      slope100Strong: 3e-4,
      slope200Strong: 22e-5,
      slopeFlat20: 25e-5,
      linShort: 1e-3,
      linLong: 7e-4,
      extEma20Pct: 1
    };
  }
  if (tf === "M1") {
    return {
      minCrossDisplacementPct: 0.03,
      slope9Strong: 5e-4,
      slope20Strong: 35e-5,
      slope50Strong: 2e-4,
      slope100Strong: 12e-5,
      slope200Strong: 1e-4,
      slopeFlat20: 15e-5,
      linShort: 6e-4,
      linLong: 35e-5,
      extEma20Pct: 1.4
    };
  }
  return {
    minCrossDisplacementPct: 0.04,
    slope9Strong: 7e-4,
    slope20Strong: 5e-4,
    slope50Strong: 3e-4,
    slope100Strong: 2e-4,
    slope200Strong: 15e-5,
    slopeFlat20: 15e-5,
    linShort: 8e-4,
    linLong: 5e-4,
    extEma20Pct: 1.2
  };
}
function pctDistance(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return 0;
  return (a - b) / Math.abs(b) * 100;
}
function barsSinceEmaCross(fast, slow) {
  let lastDiff = null;
  let bars = 0;
  let seen = 0;
  for (let i = fast.length - 1; i >= 0; i--) {
    const f = fast[i];
    const s = slow[i];
    if (f === null || s === null) continue;
    const diff = f - s;
    if (lastDiff === null) {
      lastDiff = diff;
      seen++;
      continue;
    }
    bars++;
    seen++;
    if (lastDiff > 0 && diff <= 0 || lastDiff < 0 && diff >= 0 || lastDiff === 0 && diff !== 0) {
      return bars;
    }
    lastDiff = diff;
  }
  return seen > 0 ? null : null;
}
function barsSinceAlignmentStart(ema20Series, ema50Series, ema100Series, ema200Series, direction) {
  let bars = 0;
  let any = false;
  for (let i = ema20Series.length - 1; i >= 0; i--) {
    const e20 = ema20Series[i];
    const e50 = ema50Series[i];
    const e100 = ema100Series[i];
    const e200 = ema200Series[i];
    if (e20 === null || e50 === null || e100 === null || e200 === null) continue;
    const aligned = direction === "bull" ? e20 > e50 && e50 > e100 && e100 > e200 : e20 < e50 && e50 < e100 && e100 < e200;
    if (!aligned) break;
    any = true;
    bars++;
  }
  return any ? bars : null;
}
function analyzeTrend(candles, visual, options) {
  const closes = candles.map((c) => c.close);
  const ema9Series = ema(closes, 9);
  const ema20Series = ema(closes, 20);
  const ema50Series = ema(closes, 50);
  const ema100Series = ema(closes, 100);
  const ema200Series = ema(closes, 200);
  const ema9 = lastValue(ema9Series);
  const ema20 = lastValue(ema20Series);
  const ema50 = lastValue(ema50Series);
  const ema100 = lastValue(ema100Series);
  const ema200 = lastValue(ema200Series);
  const ema20Prev = prevValue(ema20Series, 1);
  const ema50Prev = prevValue(ema50Series, 1);
  const ema100Prev = prevValue(ema100Series, 1);
  const ema200Prev = prevValue(ema200Series, 1);
  const slope9 = slope(ema9Series, 3);
  const slope20 = slope(ema20Series, 4);
  const slope50 = slope(ema50Series, 4);
  const slope100 = slope(ema100Series, 5);
  const slope200 = slope(ema200Series, 6);
  const price = closes[closes.length - 1] ?? null;
  const pricePrev = closes[closes.length - 2] ?? null;
  const linSlope = linearRegressionSlope(closes, Math.min(20, closes.length));
  const linSlopeLong = linearRegressionSlope(closes, Math.min(60, closes.length));
  const linSlopeMicro = linearRegressionSlope(closes, Math.min(8, closes.length));
  const tf = options?.timeframe;
  const th = getTfThresholds(tf);
  const regimeLabel = String(options?.regimeLabel ?? "");
  const regimeAvoid = !!options?.regimeAvoid;
  const regimeChopStrong = !!options?.regimeChopStrong;
  const isChoppyRegime = regimeChopStrong || regimeAvoid || /lateral|chop|consolida|range/i.test(regimeLabel);
  const evidences = [];
  const missing = [];
  const reasons = [];
  if (price === null) missing.push("Pre\xE7o de fechamento indispon\xEDvel.");
  if (ema20 === null) missing.push("EMA 20 indispon\xEDvel (poucos candles).");
  if (ema50 === null) missing.push("EMA 50 indispon\xEDvel (poucos candles).");
  if (ema100 === null) missing.push("EMA 100 indispon\xEDvel (poucos candles) \u2014 contexto de tend\xEAncia mais longa limitado.");
  if (ema200 === null) missing.push("EMA 200 indispon\xEDvel (poucos candles) \u2014 vi\xE9s estrutural de longo prazo limitado.");
  if (ema9 !== null) evidences.push({ label: "EMA 9", value: formatNum(ema9, 4), detail: slope9 !== null ? `Inclina\xE7\xE3o: ${formatNum(slope9, 6)}` : void 0 });
  if (ema20 !== null) evidences.push({ label: "EMA 20", value: formatNum(ema20, 4), detail: slope20 !== null ? `Inclina\xE7\xE3o: ${formatNum(slope20, 6)}` : void 0 });
  if (ema50 !== null) evidences.push({ label: "EMA 50", value: formatNum(ema50, 4), detail: slope50 !== null ? `Inclina\xE7\xE3o: ${formatNum(slope50, 6)}` : void 0 });
  if (ema100 !== null) evidences.push({ label: "EMA 100", value: formatNum(ema100, 4), detail: slope100 !== null ? `Inclina\xE7\xE3o: ${formatNum(slope100, 6)}` : void 0 });
  if (ema200 !== null) evidences.push({ label: "EMA 200", value: formatNum(ema200, 4), detail: slope200 !== null ? `Inclina\xE7\xE3o: ${formatNum(slope200, 6)}` : void 0 });
  if (price !== null) evidences.push({ label: "Pre\xE7o (close normalizado)", value: formatNum(price, 4) });
  let macroBull = 0;
  let macroBear = 0;
  let microBull = 0;
  let microBear = 0;
  if (price !== null && ema20 !== null) {
    if (price > ema20) {
      microBull += 1;
      reasons.push("Pre\xE7o acima da EMA 20.");
    } else if (price < ema20) {
      microBear += 1;
      reasons.push("Pre\xE7o abaixo da EMA 20.");
    }
  }
  if (ema9 !== null && ema20 !== null) {
    if (ema9 > ema20) {
      microBull += 0.6;
      reasons.push("EMA 9 acima da EMA 20 (impulso comprador de curto prazo).");
    } else if (ema9 < ema20) {
      microBear += 0.6;
      reasons.push("EMA 9 abaixo da EMA 20 (impulso vendedor de curto prazo).");
    }
  }
  if (price !== null && ema9 !== null) {
    if (price > ema9) {
      microBull += 0.3;
      reasons.push("Pre\xE7o acima da EMA 9 (suporte din\xE2mico curto).");
    } else if (price < ema9) {
      microBear += 0.3;
      reasons.push("Pre\xE7o abaixo da EMA 9 (press\xE3o vendedora curta).");
    }
  }
  if (slope9 !== null) {
    if (slope9 > th.slope9Strong) {
      microBull += 0.4;
      reasons.push("Inclina\xE7\xE3o da EMA 9 positiva (acelera\xE7\xE3o curta).");
    } else if (slope9 < -th.slope9Strong) {
      microBear += 0.4;
      reasons.push("Inclina\xE7\xE3o da EMA 9 negativa (acelera\xE7\xE3o curta para baixo).");
    }
  }
  if (slope20 !== null) {
    if (slope20 > th.slope20Strong) {
      microBull += 1;
      reasons.push("Inclina\xE7\xE3o da EMA 20 positiva.");
    } else if (slope20 < -th.slope20Strong) {
      microBear += 1;
      reasons.push("Inclina\xE7\xE3o da EMA 20 negativa.");
    } else reasons.push("EMA 20 sem inclina\xE7\xE3o relevante (lateraliza\xE7\xE3o curta).");
  }
  if (linSlope !== null) {
    if (linSlope > th.linShort) {
      microBull += 0.5;
      reasons.push("Regress\xE3o linear dos fechamentos (curta) aponta para cima.");
    } else if (linSlope < -th.linShort) {
      microBear += 0.5;
      reasons.push("Regress\xE3o linear dos fechamentos (curta) aponta para baixo.");
    }
  }
  if (linSlopeMicro !== null) {
    if (linSlopeMicro > th.linShort) {
      microBull += 0.25;
      reasons.push("Micro-regress\xE3o (\xFAltimas 5-10 velas) confirma impulso de alta.");
    } else if (linSlopeMicro < -th.linShort) {
      microBear += 0.25;
      reasons.push("Micro-regress\xE3o (\xFAltimas 5-10 velas) confirma impulso de baixa.");
    }
  }
  if (price !== null && ema50 !== null) {
    if (price > ema50) {
      macroBull += 1;
      reasons.push("Pre\xE7o acima da EMA 50.");
    } else if (price < ema50) {
      macroBear += 1;
      reasons.push("Pre\xE7o abaixo da EMA 50.");
    }
  }
  if (price !== null && ema100 !== null) {
    if (price > ema100) {
      macroBull += 0.6;
      reasons.push("Pre\xE7o acima da EMA 100 (vi\xE9s de m\xE9dio prazo comprador).");
    } else if (price < ema100) {
      macroBear += 0.6;
      reasons.push("Pre\xE7o abaixo da EMA 100 (vi\xE9s de m\xE9dio prazo vendedor).");
    }
  }
  if (price !== null && ema200 !== null) {
    if (price > ema200) {
      macroBull += 0.8;
      reasons.push("Pre\xE7o acima da EMA 200 (vi\xE9s estrutural comprador).");
    } else if (price < ema200) {
      macroBear += 0.8;
      reasons.push("Pre\xE7o abaixo da EMA 200 (vi\xE9s estrutural vendedor).");
    }
  }
  if (slope50 !== null) {
    if (slope50 > th.slope50Strong) {
      macroBull += 0.5;
      reasons.push("Inclina\xE7\xE3o da EMA 50 positiva.");
    } else if (slope50 < -th.slope50Strong) {
      macroBear += 0.5;
      reasons.push("Inclina\xE7\xE3o da EMA 50 negativa.");
    }
  }
  if (slope100 !== null) {
    if (slope100 > th.slope100Strong) {
      macroBull += 0.3;
      reasons.push("Inclina\xE7\xE3o da EMA 100 positiva.");
    } else if (slope100 < -th.slope100Strong) {
      macroBear += 0.3;
      reasons.push("Inclina\xE7\xE3o da EMA 100 negativa.");
    }
  }
  if (slope200 !== null) {
    if (slope200 > th.slope200Strong) {
      macroBull += 0.25;
      reasons.push("Inclina\xE7\xE3o da EMA 200 positiva.");
    } else if (slope200 < -th.slope200Strong) {
      macroBear += 0.25;
      reasons.push("Inclina\xE7\xE3o da EMA 200 negativa.");
    }
  }
  if (linSlopeLong !== null) {
    if (linSlopeLong > th.linLong) {
      macroBull += 0.25;
      reasons.push("Regress\xE3o linear mais longa confirma vi\xE9s de alta.");
    } else if (linSlopeLong < -th.linLong) {
      macroBear += 0.25;
      reasons.push("Regress\xE3o linear mais longa confirma vi\xE9s de baixa.");
    }
  }
  let cross20_50DisplacementPct = null;
  let cross20_50Weak = false;
  let cross50_100DisplacementPct = null;
  let cross50_100Weak = false;
  let cross100_200DisplacementPct = null;
  let cross100_200Weak = false;
  if (ema20 !== null && ema50 !== null) {
    if (ema20 > ema50) {
      microBull += 0.75;
      macroBull += 0.75;
      reasons.push("EMA 20 acima da EMA 50 (estrutura de alta).");
    } else if (ema20 < ema50) {
      microBear += 0.75;
      macroBear += 0.75;
      reasons.push("EMA 20 abaixo da EMA 50 (estrutura de baixa).");
    }
    if (ema20Prev !== null && ema50Prev !== null) {
      const prevDiff = ema20Prev - ema50Prev;
      const currDiff = ema20 - ema50;
      const ref = Math.max(Math.abs((ema20 + ema50) / 2), 1e-4);
      cross20_50DisplacementPct = Math.abs(currDiff / ref) * 100;
      const crossUp = prevDiff <= 0 && currDiff > 0;
      const crossDown = prevDiff >= 0 && currDiff < 0;
      if (crossUp || crossDown) {
        const weak = cross20_50DisplacementPct < th.minCrossDisplacementPct;
        cross20_50Weak = weak;
        const bonus = weak ? 0.25 : 1;
        if (crossUp) {
          microBull += bonus;
          macroBull += bonus * 0.4;
          reasons.push(weak ? `Cruzamento de alta EMA 20/50 detectado, mas deslocamento fraco (${formatNum(cross20_50DisplacementPct, 4)}%) \u2014 risco de whipsaw.` : "Cruzamento recente de alta (EMA 20 cruzou acima da EMA 50) com deslocamento v\xE1lido.");
        }
        if (crossDown) {
          microBear += bonus;
          macroBear += bonus * 0.4;
          reasons.push(weak ? `Cruzamento de baixa EMA 20/50 detectado, mas deslocamento fraco (${formatNum(cross20_50DisplacementPct, 4)}%) \u2014 risco de whipsaw.` : "Cruzamento recente de baixa (EMA 20 cruzou abaixo da EMA 50) com deslocamento v\xE1lido.");
        }
      }
      if (Math.abs(currDiff) < Math.abs(prevDiff)) reasons.push("EMAs 20/50 se aproximando (poss\xEDvel perda de for\xE7a / transi\xE7\xE3o).");
      else if (Math.abs(currDiff) > Math.abs(prevDiff)) reasons.push("EMAs 20/50 se afastando (tend\xEAncia ganhando for\xE7a).");
    }
  }
  if (ema50 !== null && ema100 !== null) {
    if (ema50 > ema100) {
      macroBull += 0.8;
      reasons.push("EMA 50 acima da EMA 100.");
    } else if (ema50 < ema100) {
      macroBear += 0.8;
      reasons.push("EMA 50 abaixo da EMA 100.");
    }
    if (ema50Prev !== null && ema100Prev !== null) {
      const prevDiff = ema50Prev - ema100Prev;
      const currDiff = ema50 - ema100;
      const ref = Math.max(Math.abs((ema50 + ema100) / 2), 1e-4);
      cross50_100DisplacementPct = Math.abs(currDiff / ref) * 100;
      const crossUp = prevDiff <= 0 && currDiff > 0;
      const crossDown = prevDiff >= 0 && currDiff < 0;
      if (crossUp || crossDown) {
        const weak = cross50_100DisplacementPct < th.minCrossDisplacementPct;
        cross50_100Weak = weak;
        const bonus = weak ? 0.15 : 0.6;
        if (crossUp) {
          macroBull += bonus;
          reasons.push(weak ? `Cruzamento bullish EMA 50/100 com deslocamento fraco (${formatNum(cross50_100DisplacementPct, 4)}%).` : "Cruzamento bullish EMA 50 x EMA 100.");
        }
        if (crossDown) {
          macroBear += bonus;
          reasons.push(weak ? `Cruzamento bearish EMA 50/100 com deslocamento fraco (${formatNum(cross50_100DisplacementPct, 4)}%).` : "Cruzamento bearish EMA 50 x EMA 100.");
        }
      }
    }
  }
  if (ema100 !== null && ema200 !== null) {
    if (ema100 > ema200) {
      macroBull += 0.6;
      reasons.push("EMA 100 acima da EMA 200 (vi\xE9s macro comprador).");
    } else if (ema100 < ema200) {
      macroBear += 0.6;
      reasons.push("EMA 100 abaixo da EMA 200 (vi\xE9s macro vendedor).");
    }
    if (ema100Prev !== null && ema200Prev !== null) {
      const prevDiff = ema100Prev - ema200Prev;
      const currDiff = ema100 - ema200;
      const ref = Math.max(Math.abs((ema100 + ema200) / 2), 1e-4);
      cross100_200DisplacementPct = Math.abs(currDiff / ref) * 100;
      const crossUp = prevDiff <= 0 && currDiff > 0;
      const crossDown = prevDiff >= 0 && currDiff < 0;
      if (crossUp || crossDown) {
        const weak = cross100_200DisplacementPct < th.minCrossDisplacementPct;
        cross100_200Weak = weak;
        const bonus = weak ? 0.1 : 0.4;
        if (crossUp) {
          macroBull += bonus;
          reasons.push(weak ? `Cruzamento macro bullish EMA 100/200 com deslocamento fraco (${formatNum(cross100_200DisplacementPct, 4)}%).` : "Cruzamento macro bullish EMA 100 x EMA 200.");
        }
        if (crossDown) {
          macroBear += bonus;
          reasons.push(weak ? `Cruzamento macro bearish EMA 100/200 com deslocamento fraco (${formatNum(cross100_200DisplacementPct, 4)}%).` : "Cruzamento macro bearish EMA 100 x EMA 200.");
        }
      }
    }
  }
  const distEma20Pct = price !== null && ema20 !== null ? pctDistance(price, ema20) : null;
  if (distEma20Pct !== null) {
    evidences.push({ label: "Dist\xE2ncia pre\xE7o x EMA 20", value: `${formatNum(distEma20Pct, 3)}%` });
    if (distEma20Pct > th.extEma20Pct) reasons.push("Pre\xE7o esticado acima da EMA 20 (risco de corre\xE7\xE3o/pullback).");
    if (distEma20Pct < -th.extEma20Pct) reasons.push("Pre\xE7o esticado abaixo da EMA 20 (risco de corre\xE7\xE3o/pullback).");
  }
  if (price !== null && pricePrev !== null && ema20 !== null && ema50 !== null) {
    if (ema20 > ema50 && price < ema20 && price > ema50) reasons.push("Poss\xEDvel pullback de alta (pre\xE7o entre EMA 20 e EMA 50 em tend\xEAncia de alta).");
    if (ema20 < ema50 && price > ema20 && price < ema50) reasons.push("Poss\xEDvel pullback de baixa (pre\xE7o entre EMA 20 e EMA 50 em tend\xEAncia de baixa).");
  }
  const emaStackBull = ema20 !== null && ema50 !== null && ema100 !== null && ema200 !== null && ema20 > ema50 && ema50 > ema100 && ema100 > ema200;
  const emaStackBear = ema20 !== null && ema50 !== null && ema100 !== null && ema200 !== null && ema20 < ema50 && ema50 < ema100 && ema100 < ema200;
  if (emaStackBull) {
    macroBull += 0.8;
    microBull += 0.4;
    reasons.push("Alinhamento perfeito de alta (EMA20 > EMA50 > EMA100 > EMA200).");
  }
  if (emaStackBear) {
    macroBear += 0.8;
    microBear += 0.4;
    reasons.push("Alinhamento perfeito de baixa (EMA20 < EMA50 < EMA100 < EMA200).");
  }
  evidences.push({ label: "Alinhamento EMAs 20/50/100/200", value: emaStackBull ? "Alta perfeita" : emaStackBear ? "Baixa perfeita" : "Misto/parcial" });
  let acceleration = "neutral";
  if (slope20 !== null && slope9 !== null) {
    if (slope20 > 0 && slope9 > slope20) {
      acceleration = "up";
      reasons.push("Acelera\xE7\xE3o de alta (EMA 9 mais inclinada que EMA 20).");
    } else if (slope20 < 0 && slope9 < slope20) {
      acceleration = "down";
      reasons.push("Acelera\xE7\xE3o de baixa (EMA 9 mais inclinada para baixo que EMA 20).");
    }
  }
  let exhaustionRisk = false;
  if (price !== null && ema20 !== null && ema50 !== null && distEma20Pct !== null) {
    if (emaStackBull && distEma20Pct > th.extEma20Pct + 0.3 && slope20 !== null && slope20 <= 0) {
      exhaustionRisk = true;
      reasons.push("Risco de exaust\xE3o/corre\xE7\xE3o de alta: pre\xE7o esticado e EMA20 perdendo inclina\xE7\xE3o.");
    }
    if (emaStackBear && distEma20Pct < -(th.extEma20Pct + 0.3) && slope20 !== null && slope20 >= 0) {
      exhaustionRisk = true;
      reasons.push("Risco de exaust\xE3o/corre\xE7\xE3o de baixa: pre\xE7o esticado e EMA20 perdendo inclina\xE7\xE3o.");
    }
  }
  const barsSinceCross20_50 = barsSinceEmaCross(ema20Series, ema50Series);
  const alignmentBars = emaStackBull ? barsSinceAlignmentStart(ema20Series, ema50Series, ema100Series, ema200Series, "bull") : emaStackBear ? barsSinceAlignmentStart(ema20Series, ema50Series, ema100Series, ema200Series, "bear") : null;
  const trendAgeBars = barsSinceCross20_50 ?? alignmentBars ?? null;
  let trendAgeLabel = "indefinida";
  if (exhaustionRisk) {
    trendAgeLabel = "exausta";
  } else if (trendAgeBars === null) {
    trendAgeLabel = "indefinida";
  } else if (trendAgeBars <= 6) {
    trendAgeLabel = "jovem";
  } else if (trendAgeBars <= 20) {
    trendAgeLabel = "madura";
  } else {
    const decelerating = emaStackBull && slope20 !== null && slope20 < th.slope20Strong * 0.3 || emaStackBear && slope20 !== null && slope20 > -th.slope20Strong * 0.3;
    trendAgeLabel = decelerating ? "exausta" : "madura";
  }
  evidences.push({ label: "Idade da tend\xEAncia (barras desde cruzamento 20/50)", value: trendAgeBars === null ? "N/D" : `${trendAgeBars} barra(s)` });
  evidences.push({ label: "Maturidade da tend\xEAncia", value: trendAgeLabel === "jovem" ? "Jovem" : trendAgeLabel === "madura" ? "Madura" : trendAgeLabel === "exausta" ? "Exausta" : "Indefinida" });
  reasons.push(`Idade da tend\xEAncia: ${trendAgeLabel}${trendAgeBars !== null ? ` (${trendAgeBars} barras desde \xFAltimo cruzamento 20/50)` : ""}.`);
  if (visual) {
    const ema20Line = visual.indicators.find((i) => i.indicator === "EMA20");
    const ema50Line = visual.indicators.find((i) => i.indicator === "EMA50");
    const ema100Line = visual.indicators.find((i) => i.indicator === "EMA100");
    const ema200Line = visual.indicators.find((i) => i.indicator === "EMA200");
    const visualEmas = [ema20Line, ema50Line, ema100Line, ema200Line].filter((l) => l && l.status !== "NAO_IDENTIFICADO");
    if (visualEmas.length > 0) {
      evidences.push({ label: "EMAs reconhecidas visualmente", value: visualEmas.map((l) => `${l.name} (${l.status})`).join(", ") });
      reasons.push(`Reconhecimento visual de EMAs: ${visualEmas.map((l) => l.name).join(", ")}.`);
    } else {
      missing.push("Nenhuma EMA identificada visualmente por cor/posi\xE7\xE3o (an\xE1lise usa EMAs calculadas pelos candles extra\xEDdos).");
    }
    const va = visual.emaAlignment;
    if (va.ema20AboveEma50 !== null) {
      if (va.ema20AboveEma50) {
        microBull += 0.3;
        macroBull += 0.3;
        reasons.push("Visual: EMA 20 acima da EMA 50.");
      } else {
        microBear += 0.3;
        macroBear += 0.3;
        reasons.push("Visual: EMA 20 abaixo da EMA 50.");
      }
      evidences.push({ label: "Visual EMA20 vs EMA50", value: va.ema20AboveEma50 ? "EMA 20 acima" : "EMA 20 abaixo" });
    }
    if (va.ema50AboveEma100 !== null) {
      if (va.ema50AboveEma100) {
        macroBull += 0.3;
        reasons.push("Visual: EMA 50 acima da EMA 100.");
      } else {
        macroBear += 0.3;
        reasons.push("Visual: EMA 50 abaixo da EMA 100.");
      }
      evidences.push({ label: "Visual EMA50 vs EMA100", value: va.ema50AboveEma100 ? "EMA 50 acima" : "EMA 50 abaixo" });
    }
    if (va.priceAboveEma20 !== null) {
      if (va.priceAboveEma20) {
        microBull += 0.4;
        reasons.push("Visual: pre\xE7o acima da EMA 20.");
      } else {
        microBear += 0.4;
        reasons.push("Visual: pre\xE7o abaixo da EMA 20.");
      }
    }
    if (va.priceAboveEma50 !== null) {
      if (va.priceAboveEma50) {
        macroBull += 0.3;
        reasons.push("Visual: pre\xE7o acima da EMA 50.");
      } else {
        macroBear += 0.3;
        reasons.push("Visual: pre\xE7o abaixo da EMA 50.");
      }
    }
    if (va.ema20Slope === "up") {
      microBull += 0.3;
      reasons.push("Visual: inclina\xE7\xE3o da EMA 20 para cima.");
    }
    if (va.ema20Slope === "down") {
      microBear += 0.3;
      reasons.push("Visual: inclina\xE7\xE3o da EMA 20 para baixo.");
    }
    if (va.ema50Slope === "up") {
      macroBull += 0.2;
      reasons.push("Visual: inclina\xE7\xE3o da EMA 50 para cima.");
    }
    if (va.ema50Slope === "down") {
      macroBear += 0.2;
      reasons.push("Visual: inclina\xE7\xE3o da EMA 50 para baixo.");
    }
    if (va.cross20_50 === "bullish") {
      microBull += 0.4;
      macroBull += 0.2;
      reasons.push("Visual: cruzamento bullish EMA 20 x EMA 50.");
    }
    if (va.cross20_50 === "bearish") {
      microBear += 0.4;
      macroBear += 0.2;
      reasons.push("Visual: cruzamento bearish EMA 20 x EMA 50.");
    }
    if (va.cross50_100 === "bullish") {
      macroBull += 0.5;
      reasons.push("Visual: cruzamento bullish EMA 50 x EMA 100.");
    }
    if (va.cross50_100 === "bearish") {
      macroBear += 0.5;
      reasons.push("Visual: cruzamento bearish EMA 50 x EMA 100.");
    }
    if (va.separation) evidences.push({ label: "Separa\xE7\xE3o visual das EMAs", value: va.separation === "wide" ? "Ampla" : va.separation === "moderate" ? "Moderada" : "Apertada" });
    if (va.cross20_50 && va.cross20_50 !== "none") evidences.push({ label: "Cruzamento EMA20/50 (visual)", value: va.cross20_50 === "bullish" ? "Bullish" : "Bearish" });
    if (va.cross50_100 && va.cross50_100 !== "none") evidences.push({ label: "Cruzamento EMA50/100 (visual)", value: va.cross50_100 === "bullish" ? "Bullish" : "Bearish" });
  }
  let regimePenaltyFactor = 1;
  if (isChoppyRegime) {
    regimePenaltyFactor = regimeChopStrong ? 0.45 : 0.65;
    microBull *= regimePenaltyFactor;
    microBear *= regimePenaltyFactor;
    macroBull *= regimePenaltyFactor;
    macroBear *= regimePenaltyFactor;
    reasons.push(`Regime ${regimeLabel || "lateral/choppy"} detectado: confian\xE7a de tend\xEAncia reduzida (fator ${formatNum(regimePenaltyFactor, 2)}) para evitar dom\xEDnio indevido em range.`);
    evidences.push({ label: "Penalidade por regime (5.1)", value: `Ativa x${formatNum(regimePenaltyFactor, 2)}` });
  } else {
    evidences.push({ label: "Penalidade por regime (5.1)", value: "N\xE3o aplicada" });
  }
  const bullPoints = microBull + macroBull;
  const bearPoints = microBear + macroBear;
  const macroDiff = Math.abs(macroBull - macroBear);
  const microDiff = Math.abs(microBull - microBear);
  const macroDirection = macroDiff < 0.6 ? "WAIT" : macroBull > macroBear ? "CALL" : "PUT";
  const microDirection = microDiff < 0.5 ? "WAIT" : microBull > microBear ? "CALL" : "PUT";
  const macroTrendLabel = macroDirection === "CALL" ? macroDiff >= 2.2 ? "Macro alta forte" : macroDiff >= 1.1 ? "Macro alta moderada" : "Macro alta fraca" : macroDirection === "PUT" ? macroDiff >= 2.2 ? "Macro baixa forte" : macroDiff >= 1.1 ? "Macro baixa moderada" : "Macro baixa fraca" : "Macro lateral/indefinido";
  const microTrendLabel = microDirection === "CALL" ? microDiff >= 1.6 ? "Micro alta forte" : microDiff >= 0.9 ? "Micro alta moderada" : "Micro alta fraca" : microDirection === "PUT" ? microDiff >= 1.6 ? "Micro baixa forte" : microDiff >= 0.9 ? "Micro baixa moderada" : "Micro baixa fraca" : "Micro lateral/indefinido";
  evidences.push({ label: "Tend\xEAncia MACRO (5.2)", value: macroTrendLabel, detail: `CALL ${formatNum(macroBull, 2)} / PUT ${formatNum(macroBear, 2)}` });
  evidences.push({ label: "Tend\xEAncia MICRO (5.2)", value: microTrendLabel, detail: `CALL ${formatNum(microBull, 2)} / PUT ${formatNum(microBear, 2)}` });
  reasons.push(`Macro: ${macroTrendLabel}. Micro: ${microTrendLabel}.`);
  const dataQuality = clamp2(Math.round((candles.length >= 60 ? 100 : candles.length >= 50 ? 85 : candles.length >= 20 ? 60 : 30) - missing.length * 8), 0, 100);
  const diff = Math.abs(bullPoints - bearPoints);
  let direction = "WAIT";
  let trendLabel = "Lateral / sem dire\xE7\xE3o definida";
  let marketCondition = "RANGE";
  if (bullPoints + bearPoints === 0 || diff < 0.8) {
    direction = "WAIT";
    trendLabel = "Lateral / sem dire\xE7\xE3o definida";
    marketCondition = "RANGE";
  } else if (bullPoints > bearPoints) {
    direction = "CALL";
    const strong = diff >= 3 || emaStackBull;
    trendLabel = strong ? "Tend\xEAncia de alta forte" : diff >= 1.6 ? "Tend\xEAncia de alta moderada" : "Tend\xEAncia de alta fraca / transi\xE7\xE3o";
    marketCondition = strong ? "TREND_UP" : "TRANSITION";
  } else {
    direction = "PUT";
    const strong = diff >= 3 || emaStackBear;
    trendLabel = strong ? "Tend\xEAncia de baixa forte" : diff >= 1.6 ? "Tend\xEAncia de baixa moderada" : "Tend\xEAncia de baixa fraca / transi\xE7\xE3o";
    marketCondition = strong ? "TREND_DOWN" : "TRANSITION";
  }
  if (isChoppyRegime && direction !== "WAIT") {
    if (marketCondition === "TREND_UP" || marketCondition === "TREND_DOWN") {
      marketCondition = "TRANSITION";
      trendLabel = direction === "CALL" ? "Vi\xE9s de alta fraco (regime lateral/choppy)" : "Vi\xE9s de baixa fraco (regime lateral/choppy)";
    }
    if (macroDirection === "WAIT" || microDirection === "WAIT" || macroDirection !== microDirection) {
      direction = "WAIT";
      trendLabel = "Lateral / regime choppy (tend\xEAncia n\xE3o confi\xE1vel)";
      marketCondition = "RANGE";
      reasons.push("Regime lateral/choppy: tend\xEAncia rebaixada para WAIT por falta de alinhamento macro/micro confi\xE1vel.");
    }
  }
  let movementPhase = "LATERAL";
  if (marketCondition === "TREND_UP") {
    if (price !== null && ema20 !== null && price < ema20 && price > (ema50 ?? -Infinity)) movementPhase = "CORRECAO";
    else if (acceleration === "up") movementPhase = "IMPULSO";
    else movementPhase = "CONTINUACAO";
  } else if (marketCondition === "TREND_DOWN") {
    if (price !== null && ema20 !== null && price > ema20 && price < (ema50 ?? Infinity)) movementPhase = "CORRECAO";
    else if (acceleration === "down") movementPhase = "IMPULSO";
    else movementPhase = "CONTINUACAO";
  } else if (marketCondition === "TRANSITION") {
    movementPhase = exhaustionRisk ? "REVERSAO_POSSIVEL" : "CORRECAO";
  }
  if (movementPhase === "CORRECAO") reasons.push(`Fase do movimento: corre\xE7\xE3o dentro de contexto ${direction === "CALL" ? "altista" : direction === "PUT" ? "baixista" : "neutro"}.`);
  if (movementPhase === "REVERSAO_POSSIVEL") reasons.push("Fase de movimento: poss\xEDvel revers\xE3o (n\xE3o confirmada).");
  if (movementPhase === "IMPULSO") reasons.push("Fase do movimento: impulso direcional.");
  evidences.push({ label: "Leitura de tend\xEAncia", value: trendLabel });
  evidences.push({ label: "Condi\xE7\xE3o de mercado", value: marketCondition });
  evidences.push({ label: "Fase do movimento", value: movementPhase });
  evidences.push({ label: "Acelera\xE7\xE3o", value: acceleration === "up" ? "Alta" : acceleration === "down" ? "Baixa" : "Neutra" });
  evidences.push({ label: "Risco de exaust\xE3o", value: exhaustionRisk ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Pontos alta/baixa", value: `${bullPoints.toFixed(1)} / ${bearPoints.toFixed(1)}` });
  let technicalConfidence = clamp2(Math.round(45 + diff * 11 + (dataQuality - 50) * 0.2 + (emaStackBull || emaStackBear ? 6 : 0) - (exhaustionRisk ? 4 : 0)), 0, 96);
  if (isChoppyRegime) technicalConfidence = clamp2(Math.round(technicalConfidence * (regimeChopStrong ? 0.6 : 0.75)), 0, 72);
  if (cross20_50Weak || cross50_100Weak || cross100_200Weak) technicalConfidence = clamp2(technicalConfidence - 4, 0, 96);
  if (macroDirection !== "WAIT" && microDirection !== "WAIT" && macroDirection !== microDirection) {
    technicalConfidence = clamp2(technicalConfidence - 8, 0, 96);
    reasons.push("Conflito macro x micro: confian\xE7a reduzida.");
  }
  return {
    closes,
    ema9Series,
    ema20Series,
    ema50Series,
    ema100Series,
    ema200Series,
    result: {
      id: "trend",
      name: "IA 02 \u2014 Tend\xEAncia",
      role: "EMAs (9/20/50/100/200), inclina\xE7\xE3o, cruzamentos, alinhamento e contexto direcional (macro/micro)",
      status: ema20 === null || ema50 === null ? "blocked" : "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        trendLabel,
        marketCondition,
        movementPhase,
        acceleration,
        exhaustionRisk,
        bullPoints,
        bearPoints,
        ema9,
        ema20,
        ema50,
        ema100,
        ema200,
        ema20Prev,
        ema50Prev,
        ema100Prev,
        ema200Prev,
        slope9,
        slope20,
        slope50,
        slope100,
        slope200,
        linSlope,
        linSlopeLong,
        linSlopeMicro,
        distEma20Pct,
        emaStackBull,
        emaStackBear,
        visualEmas: visual?.emaAlignment ?? null,
        // 5.1
        regimePenaltyFactor,
        regimeLabel: regimeLabel || null,
        regimeChopStrong,
        isChoppyRegime,
        // 5.2
        macroTrend: { direction: macroDirection, label: macroTrendLabel, bullPoints: macroBull, bearPoints: macroBear, diff: macroDiff },
        microTrend: { direction: microDirection, label: microTrendLabel, bullPoints: microBull, bearPoints: microBear, diff: microDiff },
        // 5.3
        cross20_50DisplacementPct,
        cross20_50Weak,
        cross50_100DisplacementPct,
        cross50_100Weak,
        cross100_200DisplacementPct,
        cross100_200Weak,
        minCrossDisplacementPct: th.minCrossDisplacementPct,
        // 5.4
        timeframe: tf ?? "UNKNOWN",
        timeframeThresholds: th,
        // 5.5
        trendAgeBars,
        trendAgeLabel,
        barsSinceCross20_50,
        alignmentBars
      }
    }
  };
}

// src/lib/engine/patterns.ts
var bodyPct = (c) => c.range > 0 ? c.body / c.range : 0;
var upperPct = (c) => c.range > 0 ? c.upperWick / c.range : 0;
var lowerPct = (c) => c.range > 0 ? c.lowerWick / c.range : 0;
var isGreen = (c) => c.color === "green" || c.color !== "red" && c.close > c.open;
var isRed = (c) => c.color === "red" || c.color !== "green" && c.close < c.open;
var isDoji = (c) => bodyPct(c) <= 0.1;
var mid = (c) => (c.open + c.close) / 2;
var tolOf2 = (a, b) => Math.max(a.range, b.range, 1e-4) * 0.12;
function zoneSuffix(ctx, side) {
  if (side === "PUT") {
    if (ctx.inSupplyZone) return " em Zona de Supply";
    if (ctx.nearResistance) return " em Resist\xEAncia";
    if (ctx.trendUp) return " no Topo (Revers\xE3o)";
    return "";
  }
  if (ctx.inDemandZone) return " em Zona de Demand";
  if (ctx.nearSupport) return " em Suporte";
  if (ctx.trendDown) return " no Fundo (Revers\xE3o)";
  return "";
}
function detectAllPatterns(candles, ctx = {}) {
  const hits = [];
  if (candles.length < 2) return hits;
  const n = candles.length;
  const last = candles[n - 1];
  const prev = candles[n - 2];
  const prev2 = n >= 3 ? candles[n - 3] : void 0;
  const prev3 = n >= 4 ? candles[n - 4] : void 0;
  const prev4 = n >= 5 ? candles[n - 5] : void 0;
  const trendUp = !!ctx.trendUp;
  const trendDown = !!ctx.trendDown;
  const nearSup = !!(ctx.nearSupport || ctx.inDemandZone);
  const nearRes = !!(ctx.nearResistance || ctx.inSupplyZone);
  const bLast = bodyPct(last);
  const uLast = upperPct(last);
  const lLast = lowerPct(last);
  const bPrev = bodyPct(prev);
  const uPrev = upperPct(prev);
  const lPrev = lowerPct(prev);
  const rng = (c) => Math.max(c.range, 1e-4);
  const add = (name, direction, score, category, confirmed, quality, confidence, detail, confirmation, invalidation, why, triggerLabel) => {
    const baseLabel = triggerLabel ?? name;
    const withZone = direction === "WAIT" ? baseLabel : `${baseLabel}${zoneSuffix(ctx, direction)}`;
    hits.push({
      name,
      direction,
      score,
      category,
      confirmed,
      quality,
      confidence: clamp2(Math.round(confidence), 20, 95),
      detail,
      confirmation,
      invalidation,
      why,
      triggerLabel: withZone
    });
  };
  if (isDoji(last)) {
    add(
      "Doji",
      "WAIT",
      0.55,
      "indecision",
      false,
      "C",
      bLast < 0.03 ? 52 : 56,
      `Corpo ${formatNum(bLast * 100, 1)}% do range (abertura e fechamento praticamente iguais).`,
      "Aguardar rompimento confirmado da m\xE1xima/m\xEDnima do Doji com corpo.",
      "Operar dentro do range do Doji sem confirma\xE7\xE3o.",
      "Equil\xEDbrio entre compradores e vendedores; pr\xF3ximo candle define dire\xE7\xE3o.",
      "Doji (Indecis\xE3o)"
    );
  }
  if (!isDoji(last) && bLast <= 0.26 && uLast >= 0.28 && lLast >= 0.28) {
    add(
      "Spinning Top",
      "WAIT",
      0.45,
      "indecision",
      false,
      "C",
      52,
      `Corpo pequeno (${formatNum(bLast * 100, 1)}%) com pavios relevante em ambos os lados.`,
      "Aguardar candle de confirma\xE7\xE3o com corpo dominante.",
      "Operar sem rompimento do range do Spinning Top.",
      "Indecis\xE3o/compress\xE3o de volatilidade.",
      "Spinning Top (Indecis\xE3o)"
    );
  }
  if (uLast >= 0.45 && bLast <= 0.35 && lLast <= 0.25 && (trendUp || nearRes || last.color === "red")) {
    const strength = 1.35 + (nearRes ? 0.45 : 0) + (trendUp ? 0.15 : 0);
    add(
      "Shooting Star",
      "PUT",
      strength,
      "reversal",
      true,
      nearRes ? "A" : "B",
      (nearRes ? 82 : 70) + (trendUp ? 4 : 0),
      `Pavio superior longo (${formatNum(uLast * 100, 1)}% do range), corpo pequeno (${formatNum(bLast * 100, 1)}%) e fechamento fr\xE1gil.`,
      `Pr\xF3ximo candle fechar abaixo da m\xEDnima (${formatNum(last.low, 5)}) com corpo vermelho.`,
      `Rompimento acima da m\xE1xima (${formatNum(last.high, 5)}) invalida a rejei\xE7\xE3o.`,
      "Vendedores rejeitaram pre\xE7os elevados; pavio superior longo sinaliza press\xE3o vendedora.",
      "Shooting Star"
    );
  } else if (uLast >= 0.5 && bLast <= 0.4 && lLast <= 0.2 && bLast > 0.1) {
    add(
      "Long Upper Shadow",
      "PUT",
      0.75 + (nearRes ? 0.25 : 0),
      "reversal",
      false,
      "C",
      nearRes ? 64 : 56,
      `Sombra superior muito longa (${formatNum(uLast * 100, 1)}%) com corpo reduzido.`,
      "Confirma\xE7\xE3o com fechamento abaixo da m\xEDnima do candle.",
      "Fechamento acima da m\xE1xima do pavio.",
      "Rejei\xE7\xE3o de pre\xE7os altos (sinal fraco isolado; exige confirma\xE7\xE3o).",
      "Long Upper Shadow"
    );
  }
  if (isDoji(last) && uLast >= 0.55 && lLast <= 0.12 && last.upperWick > last.body * 3) {
    add(
      "Gravestone Doji",
      "PUT",
      1.15 + (nearRes ? 0.4 : trendUp ? 0.2 : 0),
      "reversal",
      true,
      nearRes ? "A" : "B",
      nearRes ? 80 : 68,
      `Doji com pavio superior dominante (${formatNum(uLast * 100, 1)}%) e sem pavio inferior relevante.`,
      "Pr\xF3ximo candle fechar abaixo da m\xEDnima do Gravestone.",
      "Fechamento acima da m\xE1xima do Gravestone.",
      "Tentativa de alta totalmente rejeitada; vendedores assumiram o controle.",
      "Gravestone Doji"
    );
  }
  if (!isDoji(last) && uLast >= 0.5 && last.upperWick >= last.body * 2 && bLast > 0.08 && bLast <= 0.34 && lLast <= 0.2 && (nearRes || trendUp || trendDown)) {
    add(
      "Pin Bar de Baixa",
      "PUT",
      1.25 + (nearRes ? 0.45 : 0) + (trendUp ? 0.1 : 0),
      "reversal",
      true,
      nearRes ? "A" : "B",
      nearRes ? 83 : 71,
      `Pavio superior \u2265 2x o corpo (${formatNum(uLast * 100, 1)}% do range vs corpo ${formatNum(bLast * 100, 1)}%) rejeitando pre\xE7os altos.`,
      `Pr\xF3ximo candle fechar abaixo da m\xEDnima da Pin Bar (${formatNum(last.low, 5)}) com corpo vermelho.`,
      `Rompimento acima da m\xE1xima da Pin Bar (${formatNum(last.high, 5)}) invalida a rejei\xE7\xE3o.`,
      "Pin Bar de Baixa: vendedores rejeitaram a alta com pavio dominante; press\xE3o vendedora para o pr\xF3ximo candle.",
      "Pin Bar de Baixa"
    );
  }
  if (lLast >= 0.45 && bLast <= 0.35 && uLast <= 0.25 && trendUp && !nearSup) {
    add(
      "Hanging Man",
      "PUT",
      1 + (nearRes ? 0.25 : 0),
      "reversal",
      false,
      "B",
      66,
      `Pavio inferior longo (${formatNum(lLast * 100, 1)}%) ap\xF3s sequ\xEAncia de alta, com corpo pequeno no topo.`,
      "Pr\xF3ximo candle fechar abaixo da m\xEDnima do Hanging Man.",
      "Fechamento acima da m\xE1xima do candle.",
      "Apesar da defesa inferior, a forma\xE7\xE3o no topo da alta sugere perda de for\xE7a compradora.",
      "Hanging Man"
    );
  }
  if (isGreen(prev) && isRed(last) && last.open >= prev.close && last.close <= prev.open && last.body > prev.body * 1.05 && bPrev >= 0.25 && bLast >= 0.35) {
    add(
      "Bearish Engulfing",
      "PUT",
      1.7 + (nearRes ? 0.4 : trendUp ? 0.2 : 0),
      "reversal",
      true,
      nearRes ? "A" : "B",
      nearRes ? 85 : 77,
      `Candle vermelho engolfou o corpo verde anterior (${formatNum(bLast * 100, 1)}% vs ${formatNum(bPrev * 100, 1)}%).`,
      `Pr\xF3ximo candle fechar abaixo de ${formatNum(last.low, 5)} confirmando a perda de controle.`,
      `Fechamento acima de ${formatNum(last.high, 5)} anula o engolfo de baixa.`,
      "Vendedores dominaram todo o corpo do candle anterior; revers\xE3o/continua\xE7\xE3o vendedora.",
      "Bearish Engulfing"
    );
  }
  if (isGreen(prev) && isRed(last) && bPrev >= 0.4 && last.open >= prev.high - rng(prev) * 0.05 && last.close < mid(prev) && last.close > prev.open + (prev.close - prev.open) * 0.05 && bLast >= 0.35) {
    add(
      "Dark Cloud Cover",
      "PUT",
      1.45 + (nearRes ? 0.35 : 0),
      "reversal",
      true,
      "A",
      nearRes ? 82 : 75,
      `Candle vermelho abriu acima do fechamento anterior e fechou abaixo da metade do candle verde (${formatNum(last.close, 5)} < ${formatNum(mid(prev), 5)}).`,
      "Pr\xF3ximo candle fechar abaixo da m\xEDnima do candle vermelho.",
      "Fechamento acima da m\xE1xima do candle vermelho.",
      "A alta foi rapidamente absorvida por vendedores (nuvem escura).",
      "Dark Cloud Cover"
    );
  }
  const sameHighs = Math.abs(last.high - prev.high) <= tolOf2(last, prev);
  const sameLows = Math.abs(last.low - prev.low) <= tolOf2(last, prev);
  const bothSidesTweezer = sameHighs && sameLows;
  if (!bothSidesTweezer && sameHighs && uLast >= 0.35 && uPrev >= 0.35 && bLast <= 0.5 && bPrev <= 0.5 && (trendUp || nearRes)) {
    add(
      "Tweezer Tops",
      "PUT",
      0.9 + (nearRes ? 0.3 : 0),
      "reversal",
      false,
      "B",
      nearRes ? 72 : 62,
      `Duas m\xE1ximas equivalentes (${formatNum(last.high, 5)} / ${formatNum(prev.high, 5)}) com rejei\xE7\xE3o superior.`,
      "Fechamento abaixo da m\xEDnima dos dois candles.",
      "Rompimento acima da m\xE1xima dupla.",
      "Topo duplo de pavio indica defesa vendedora na mesma regi\xE3o.",
      "Tweezer Tops"
    );
  }
  const prevBodyTop = Math.max(prev.open, prev.close);
  const prevBodyBot = Math.min(prev.open, prev.close);
  const lastBodyTop = Math.max(last.open, last.close);
  const lastBodyBot = Math.min(last.open, last.close);
  if (isGreen(prev) && bPrev >= 0.35 && lastBodyTop <= prevBodyTop + rng(prev) * 0.03 && lastBodyBot >= prevBodyBot - rng(prev) * 0.03 && last.body < prev.body * 0.8) {
    if (isDoji(last) && last.body <= prev.body * 0.2) {
      add(
        "Bearish Harami Cross",
        "PUT",
        1.05 + (nearRes ? 0.25 : 0),
        "reversal",
        false,
        "B",
        nearRes ? 74 : 64,
        "Doji contido dentro do corpo verde anterior (Harami Cross de baixa).",
        "Fechamento abaixo da m\xEDnima do candle m\xE3e.",
        "Fechamento acima da m\xE1xima do candle m\xE3e.",
        "\xCDmpeto comprador interrompido por completo; indecis\xE3o no topo.",
        "Bearish Harami Cross"
      );
    } else if (isRed(last)) {
      add(
        "Bearish Harami",
        "PUT",
        0.9 + (nearRes ? 0.25 : trendUp ? 0.15 : 0),
        "reversal",
        false,
        "B",
        nearRes ? 72 : 62,
        "Corpo vermelho menor contido no corpo verde anterior (desacelera\xE7\xE3o compradora).",
        "Fechamento abaixo da m\xEDnima do candle m\xE3e.",
        "Fechamento acima da m\xE1xima do candle m\xE3e.",
        "Compradores perderam for\xE7a dentro do corpo anterior.",
        "Bearish Harami"
      );
    }
  }
  if (isGreen(prev) && isRed(last) && bPrev >= 0.7 && uPrev <= 0.15 && lPrev <= 0.15 && bLast >= 0.7 && uLast <= 0.15 && lLast <= 0.15) {
    add(
      "Bearish Kicking",
      "PUT",
      1.2 + (nearRes ? 0.25 : 0),
      "reversal",
      true,
      "A",
      76,
      "Marubozu verde seguido de marubozu vermelho (virada brusca de controle).",
      "Continua\xE7\xE3o abaixo da m\xEDnima do marubozu vermelho.",
      "Fechamento acima da m\xE1xima do marubozu vermelho.",
      "Mudan\xE7a abrupta de controle para vendedores.",
      "Bearish Kicking"
    );
  }
  if (prev2 && isGreen(prev2) && bodyPct(prev2) >= 0.45 && bPrev <= 0.35 && isRed(last) && last.close < mid(prev2) && bLast >= 0.35) {
    const dojiStar = bPrev <= 0.1;
    const gap = prev.low > prev2.high - rng(prev2) * 0.05;
    const name = dojiStar ? "Evening Doji Star" : gap ? "Evening Window Star" : "Evening Star";
    add(
      name,
      "PUT",
      1.55 + (nearRes ? 0.35 : 0) + (dojiStar ? 0.1 : 0),
      "reversal",
      true,
      "A",
      nearRes ? 85 : 78,
      `Padr\xE3o de 3 candles: candle verde forte, ${dojiStar ? "Doji" : "candle de indecis\xE3o"} no topo e candle vermelho fechando abaixo da metade do primeiro.`,
      "Continua\xE7\xE3o abaixo da m\xEDnima do terceiro candle.",
      `Retorno acima de ${formatNum(prev2.high, 5)} invalida o padr\xE3o.`,
      "Alta perde for\xE7a no topo e vendedores confirmam a revers\xE3o.",
      dojiStar ? "Evening Doji Star" : "Evening Star"
    );
  }
  if (prev2 && isRed(prev2) && isRed(prev) && isRed(last) && prev.close < prev2.close && last.close < prev.close && bodyPct(prev2) >= 0.45 && bPrev >= 0.45 && bLast >= 0.45 && lLast >= 0.25 && prev2.close < prev2.open) {
    add(
      "Three Black Crows",
      "PUT",
      1.5 + (trendDown ? 0.2 : 0),
      "reversal",
      false,
      "A",
      78,
      "Tr\xEAs candles vermelhos consecutivos com fechamentos descendentes e corpos fortes.",
      "Pr\xF3ximo candle manter fechamento abaixo da m\xE9dia dos corpos.",
      "Candle de revers\xE3o (engolfo de alta) ou fechamento acima da m\xE1xima do \xFAltimo.",
      "Press\xE3o vendedora cont\xEDnua e estruturada.",
      "Three Black Crows"
    );
  }
  if (prev2 && isGreen(prev2) && bPrev >= 0.35 && isRed(prev) && prev.body < prev2.body * 0.8 && isRed(last) && last.close < prev2.open) {
    add(
      "Three Inside Down",
      "PUT",
      1.35 + (nearRes ? 0.3 : 0),
      "reversal",
      true,
      "A",
      79,
      "Harami de baixa seguido de candle vermelho que fechou abaixo da abertura do primeiro candle.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do terceiro candle.",
      "Fechamento acima da m\xE1xima do primeiro candle.",
      "Confirma\xE7\xE3o de revers\xE3o baixista ap\xF3s Harami.",
      "Three Inside Down"
    );
  }
  if (prev2 && isGreen(prev2) && bPrev >= 0.3 && isRed(prev) && prev.open >= prev2.close && prev.close <= prev2.open && prev.body > prev2.body * 1.05 && isRed(last) && last.close < prev.low + rng(prev) * 0.1) {
    add(
      "Three Outside Down",
      "PUT",
      1.4 + (nearRes ? 0.3 : 0),
      "reversal",
      true,
      "A",
      80,
      "Engolfo de baixa seguido de continua\xE7\xE3o vendedora.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do terceiro candle.",
      "Fechamento acima da m\xE1xima do segundo candle.",
      "Vendedores confirmaram o engolfo com novo fechamento fraco.",
      "Three Outside Down"
    );
  }
  if (prev2 && isGreen(prev2) && isGreen(prev) && isGreen(last) && prev.close > prev2.close && last.close > prev.close) {
    const shrinking = last.body < prev.body && prev.body < prev2.body;
    const risingWicks = uLast + uPrev > (uPrev + upperPct(prev2)) * 0.9 && uLast >= 0.22 && uPrev >= 0.12;
    if (shrinking && risingWicks) {
      add(
        "Advance Block",
        "PUT",
        1.1 + (nearRes ? 0.3 : 0),
        "reversal",
        true,
        "B",
        66,
        "Tr\xEAs candles verdes ascendentes com corpos decrescentes e pavios superiores crescentes.",
        "Candle vermelho de confirma\xE7\xE3o fechando abaixo da m\xEDnima do \xFAltimo candle.",
        "Novo candle verde forte acima da m\xE1xima atual.",
        "Avan\xE7o perde for\xE7a a cada candle (bloco de avan\xE7o).",
        "Advance Block"
      );
    }
  }
  if (prev2 && isGreen(prev2) && isDoji(prev) && prev.low > Math.max(prev2.high, last.high) && isRed(last) && last.close < mid(prev2) && last.high < prev.low) {
    add(
      "Bearish Abandoned Baby",
      "PUT",
      1.6 + (nearRes ? 0.3 : 0),
      "reversal",
      true,
      "A",
      86,
      "Candle verde forte, Doji isolado acima (gap) e candle vermelho com gap de queda.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do terceiro candle.",
      "Retorno acima da m\xE1xima do Doji abandonado.",
      "Padr\xE3o raro de exaust\xE3o m\xE1xima da alta; revers\xE3o forte.",
      "Bearish Abandoned Baby"
    );
  }
  if (lLast >= 0.45 && bLast <= 0.35 && uLast <= 0.25 && !trendUp) {
    const strength = 1.35 + (nearSup ? 0.55 : 0) + (trendDown ? 0.15 : 0);
    add(
      "Hammer",
      "CALL",
      strength,
      "reversal",
      true,
      nearSup ? "A" : "B",
      nearSup ? 84 : 71,
      `Pavio inferior longo (${formatNum(lLast * 100, 1)}% do range) com corpo pequeno no topo (${formatNum(bLast * 100, 1)}%).`,
      `Pr\xF3ximo candle fechar acima da m\xE1xima do Hammer (${formatNum(last.high, 5)}).`,
      `Perda da m\xEDnima (${formatNum(last.low, 5)}) invalida a rejei\xE7\xE3o.`,
      "Compradores absorveram a press\xE3o vendedora e rejeitaram pre\xE7os baixos.",
      "Hammer + Rejei\xE7\xE3o de Suporte"
    );
  } else if (lLast >= 0.5 && bLast <= 0.4 && uLast <= 0.2 && bLast > 0.1) {
    add(
      "Long Lower Shadow",
      "CALL",
      0.75 + (nearSup ? 0.25 : 0),
      "reversal",
      false,
      "C",
      nearSup ? 64 : 56,
      `Sombra inferior muito longa (${formatNum(lLast * 100, 1)}%) com corpo reduzido.`,
      "Fechamento acima da m\xE1xima do candle.",
      "Fechamento abaixo da m\xEDnima do pavio.",
      "Rejei\xE7\xE3o de pre\xE7os baixos (sinal fraco isolado; exige confirma\xE7\xE3o).",
      "Long Lower Shadow"
    );
  }
  if (uLast >= 0.45 && bLast <= 0.35 && lLast <= 0.25 && (trendDown || nearSup) && !isRed(last)) {
    add(
      "Inverted Hammer",
      "CALL",
      1 + (nearSup ? 0.3 : 0) + (trendDown ? 0.15 : 0),
      "reversal",
      false,
      "B",
      nearSup ? 72 : 62,
      `Pavio superior longo (${formatNum(uLast * 100, 1)}%) ap\xF3s queda, com corpo pequeno pr\xF3ximo \xE0 m\xEDnima.`,
      "Confirma\xE7\xE3o: pr\xF3ximo candle verde fechando acima da m\xE1xima do Inverted Hammer.",
      "Perda da m\xEDnima do candle.",
      "Tentativa de recupera\xE7\xE3o ap\xF3s queda; compradores come\xE7am a reagir.",
      "Inverted Hammer"
    );
  }
  if (isDoji(last) && lLast >= 0.55 && uLast <= 0.12 && last.lowerWick > last.body * 3) {
    add(
      "Dragonfly Doji",
      "CALL",
      1.15 + (nearSup ? 0.4 : trendDown ? 0.2 : 0),
      "reversal",
      true,
      nearSup ? "A" : "B",
      nearSup ? 80 : 68,
      `Doji com pavio inferior dominante (${formatNum(lLast * 100, 1)}%) e sem pavio superior relevante.`,
      "Pr\xF3ximo candle fechar acima da m\xE1xima do Dragonfly.",
      "Fechamento abaixo da m\xEDnima do Dragonfly.",
      "Vendedores empurraram o pre\xE7o para baixo, mas compradores recuperaram tudo.",
      "Dragonfly Doji"
    );
  }
  if (!isDoji(last) && lLast >= 0.5 && last.lowerWick >= last.body * 2 && bLast > 0.08 && bLast <= 0.34 && uLast <= 0.2 && (nearSup || trendDown || trendUp)) {
    add(
      "Pin Bar de Alta",
      "CALL",
      1.25 + (nearSup ? 0.45 : 0) + (trendDown ? 0.1 : 0),
      "reversal",
      true,
      nearSup ? "A" : "B",
      nearSup ? 83 : 71,
      `Pavio inferior \u2265 2x o corpo (${formatNum(lLast * 100, 1)}% do range vs corpo ${formatNum(bLast * 100, 1)}%) rejeitando pre\xE7os baixos.`,
      `Pr\xF3ximo candle fechar acima da m\xE1xima da Pin Bar (${formatNum(last.high, 5)}) com corpo verde.`,
      `Perda da m\xEDnima da Pin Bar (${formatNum(last.low, 5)}) invalida a rejei\xE7\xE3o.`,
      "Pin Bar de Alta: compradores absorveram a press\xE3o vendedora com pavio dominante; press\xE3o compradora para o pr\xF3ximo candle.",
      "Pin Bar de Alta"
    );
  }
  if (prev) {
    if (isDoji(last) && isDoji(prev)) {
      add(
        "Double Doji",
        "WAIT",
        0.5,
        "indecision",
        false,
        "C",
        55,
        "Dois Dojis consecutivos no mesmo patamar: compress\xE3o extrema e equil\xEDbrio entre compradores e vendedores.",
        "Aguardar rompimento confirmado do range dos dois Dojis (m\xE1xima ou m\xEDnima) com corpo.",
        "Operar dentro do range dos Dojis sem rompimento.",
        "Indecis\xE3o prolongada; em zona de Supply/Demand, exige candle de confirma\xE7\xE3o.",
        "Double Doji"
      );
    }
    const dblHammer = lowerPct(last) >= 0.38 && lowerPct(prev) >= 0.38 && bLast <= 0.4 && bodyPct(prev) <= 0.4 && Math.abs(last.low - prev.low) <= Math.max(last.range, prev.range) * 0.35 && (nearSup || trendDown);
    if (dblHammer) {
      add(
        "Double Hammer",
        "CALL",
        1.25 + (nearSup ? 0.35 : 0) + (trendDown ? 0.1 : 0),
        "reversal",
        true,
        nearSup ? "A" : "B",
        nearSup ? 82 : 71,
        "Dois candles consecutivos com pavios inferiores longos e m\xEDnimas equivalentes: defesa dupla da regi\xE3o.",
        `Pr\xF3ximo candle fechar acima da m\xE1xima dos dois Hammers (${formatNum(Math.max(last.high, prev.high), 5)}).`,
        `Perda da m\xEDnima dupla (${formatNum(Math.min(last.low, prev.low), 5)}) invalida a defesa.`,
        "Compradores defenderam duas vezes o mesmo patamar inferior (Double Hammer).",
        "Double Hammer"
      );
    }
    const dblStar = upperPct(last) >= 0.38 && upperPct(prev) >= 0.38 && bLast <= 0.4 && bodyPct(prev) <= 0.4 && Math.abs(last.high - prev.high) <= Math.max(last.range, prev.range) * 0.35 && (nearRes || trendUp);
    if (dblStar) {
      add(
        "Double Shooting Star",
        "PUT",
        1.25 + (nearRes ? 0.35 : 0) + (trendUp ? 0.1 : 0),
        "reversal",
        true,
        nearRes ? "A" : "B",
        nearRes ? 82 : 71,
        "Dois candles consecutivos com pavios superiores longos e m\xE1ximas equivalentes: rejei\xE7\xE3o dupla da regi\xE3o.",
        `Pr\xF3ximo candle fechar abaixo da m\xEDnima dos dois candles (${formatNum(Math.min(last.low, prev.low), 5)}).`,
        `Rompimento acima da m\xE1xima dupla (${formatNum(Math.max(last.high, prev.high), 5)}) invalida a rejei\xE7\xE3o.`,
        "Vendedores rejeitaram duas vezes o mesmo patamar superior (Double Shooting Star).",
        "Double Shooting Star"
      );
    }
  }
  if (isGreen(last) && bLast >= 0.6 && uLast <= 0.2 && last.open <= last.low + rng(last) * 0.12 && (trendDown || nearSup)) {
    add(
      "Bullish Belt Hold",
      "CALL",
      1.15 + (nearSup ? 0.35 : 0),
      "reversal",
      true,
      "B",
      nearSup ? 78 : 68,
      "Candle verde abriu junto \xE0 m\xEDnima e fechou com corpo dominante, sem devolver pre\xE7o.",
      "Continua\xE7\xE3o acima da m\xE1xima do candle.",
      "Fechamento abaixo da abertura/m\xEDnima do candle.",
      "Compradores assumiram o controle desde a abertura (Belt Hold de alta).",
      "Bullish Belt Hold"
    );
  }
  if (isRed(prev) && isGreen(last) && last.open <= prev.close && last.close >= prev.open && last.body > prev.body * 1.05 && bPrev >= 0.25 && bLast >= 0.35) {
    add(
      "Bullish Engulfing",
      "CALL",
      1.7 + (nearSup ? 0.4 : trendDown ? 0.2 : 0),
      "reversal",
      true,
      nearSup ? "A" : "B",
      nearSup ? 85 : 77,
      `Candle verde engolfou o corpo vermelho anterior (${formatNum(bLast * 100, 1)}% vs ${formatNum(bPrev * 100, 1)}%).`,
      `Pr\xF3ximo candle fechar acima de ${formatNum(last.high, 5)} confirmando a retomada compradora.`,
      `Fechamento abaixo de ${formatNum(last.low, 5)} anula o engolfo de alta.`,
      "Compradores absorveram toda a press\xE3o vendedora anterior.",
      "Bullish Engulfing"
    );
  }
  if (isRed(prev) && isGreen(last) && bPrev >= 0.4 && last.open <= prev.low + rng(prev) * 0.05 && last.close > mid(prev) && last.close < prev.open && bLast >= 0.35) {
    add(
      "Piercing Line",
      "CALL",
      1.45 + (nearSup ? 0.35 : 0),
      "reversal",
      true,
      "A",
      nearSup ? 82 : 75,
      `Candle verde abriu abaixo da m\xEDnima anterior e fechou acima da metade do candle vermelho (${formatNum(last.close, 5)} > ${formatNum(mid(prev), 5)}).`,
      "Pr\xF3ximo candle fechar acima da m\xE1xima do candle verde.",
      "Fechamento abaixo da m\xEDnima do candle verde.",
      "Compradores penetraram profundamente o corpo vendedor (Piercing).",
      "Piercing Line"
    );
  }
  if (!bothSidesTweezer && sameLows && lLast >= 0.35 && lPrev >= 0.35 && bLast <= 0.5 && bPrev <= 0.5 && (isRed(prev) || isRed(last)) && (trendDown || nearSup)) {
    add(
      "Tweezer Bottoms",
      "CALL",
      0.9 + (nearSup ? 0.3 : 0),
      "reversal",
      false,
      "B",
      nearSup ? 72 : 62,
      `Duas m\xEDnimas equivalentes (${formatNum(last.low, 5)} / ${formatNum(prev.low, 5)}) com rejei\xE7\xE3o inferior.`,
      "Fechamento acima da m\xE1xima dos dois candles.",
      "Rompimento abaixo da m\xEDnima dupla.",
      "Fundo duplo de pavio indica defesa compradora na mesma regi\xE3o.",
      "Tweezer Bottoms"
    );
  }
  if (isRed(prev) && bPrev >= 0.35 && lastBodyTop <= prevBodyTop + rng(prev) * 0.03 && lastBodyBot >= prevBodyBot - rng(prev) * 0.03 && last.body < prev.body * 0.8) {
    if (isDoji(last) && last.body <= prev.body * 0.2) {
      add(
        "Bullish Harami Cross",
        "CALL",
        1.05 + (nearSup ? 0.25 : 0),
        "reversal",
        false,
        "B",
        nearSup ? 74 : 64,
        "Doji contido dentro do corpo vermelho anterior (Harami Cross de alta).",
        "Fechamento acima da m\xE1xima do candle m\xE3e.",
        "Fechamento abaixo da m\xEDnima do candle m\xE3e.",
        "\xCDmpeto vendedor interrompido por completo; indecis\xE3o no fundo.",
        "Bullish Harami Cross"
      );
    } else if (isGreen(last)) {
      add(
        "Bullish Harami",
        "CALL",
        0.9 + (nearSup ? 0.25 : trendDown ? 0.15 : 0),
        "reversal",
        false,
        "B",
        nearSup ? 72 : 62,
        "Corpo verde menor contido no corpo vermelho anterior (desacelera\xE7\xE3o vendedora).",
        "Fechamento acima da m\xE1xima do candle m\xE3e.",
        "Fechamento abaixo da m\xEDnima do candle m\xE3e.",
        "Vendedores perderam for\xE7a dentro do corpo anterior.",
        "Bullish Harami"
      );
    }
  }
  if (isRed(prev) && isGreen(last) && bPrev >= 0.7 && uPrev <= 0.15 && lPrev <= 0.15 && bLast >= 0.7 && uLast <= 0.15 && lLast <= 0.15) {
    add(
      "Bullish Kicking",
      "CALL",
      1.2 + (nearSup ? 0.25 : 0),
      "reversal",
      true,
      "A",
      76,
      "Marubozu vermelho seguido de marubozu verde (virada brusca de controle).",
      "Continua\xE7\xE3o acima da m\xE1xima do marubozu verde.",
      "Fechamento abaixo da m\xEDnima do marubozu verde.",
      "Mudan\xE7a abrupta de controle para compradores.",
      "Bullish Kicking"
    );
  }
  if (isRed(prev) && isRed(last) && bPrev >= 0.35 && Math.abs(last.close - prev.close) <= tolOf2(last, prev) && (trendDown || nearSup)) {
    add(
      "Matching Low",
      "CALL",
      1 + (nearSup ? 0.35 : 0),
      "reversal",
      true,
      "B",
      nearSup ? 74 : 64,
      `Dois fechamentos vermelhos equivalentes (${formatNum(last.close, 5)}) em regi\xE3o de fundo.`,
      "Pr\xF3ximo candle verde fechando acima da m\xE1xima do \xFAltimo candle.",
      "Fechamento abaixo da m\xEDnima atual.",
      "Vendedores n\xE3o conseguiram aprofundar o fechamento; defesa compradora.",
      "Matching Low"
    );
  }
  if (prev2 && isRed(prev2) && bodyPct(prev2) >= 0.45 && bPrev <= 0.35 && isGreen(last) && last.close > mid(prev2) && bLast >= 0.35) {
    const dojiStar = bPrev <= 0.1;
    add(
      dojiStar ? "Morning Doji Star" : "Morning Star",
      "CALL",
      1.55 + (nearSup ? 0.35 : 0) + (dojiStar ? 0.1 : 0),
      "reversal",
      true,
      "A",
      nearSup ? 85 : 78,
      `Padr\xE3o de 3 candles: candle vermelho forte, ${dojiStar ? "Doji" : "candle de indecis\xE3o"} no fundo e candle verde fechando acima da metade do primeiro.`,
      "Continua\xE7\xE3o acima da m\xE1xima do terceiro candle.",
      `Perda abaixo de ${formatNum(prev2.low, 5)} invalida o padr\xE3o.`,
      "Queda perde for\xE7a no fundo e compradores confirmam a revers\xE3o.",
      dojiStar ? "Morning Doji Star" : "Morning Star"
    );
  }
  if (prev2 && isGreen(prev2) && isGreen(prev) && isGreen(last) && prev.close > prev2.close && last.close > prev.close && bodyPct(prev2) >= 0.45 && bPrev >= 0.45 && bLast >= 0.45 && uLast <= 0.35) {
    add(
      "Three White Soldiers",
      "CALL",
      1.5 + (trendUp ? 0.2 : 0),
      "reversal",
      false,
      "A",
      78,
      "Tr\xEAs candles verdes consecutivos com fechamentos ascendentes e corpos fortes.",
      "Pr\xF3ximo candle manter fechamento acima da m\xE9dia dos corpos.",
      "Candle de revers\xE3o (engolfo de baixa) ou fechamento abaixo da m\xEDnima do \xFAltimo.",
      "Press\xE3o compradora cont\xEDnua e estruturada.",
      "Three White Soldiers"
    );
  }
  if (prev2 && isRed(prev2) && bPrev >= 0.35 && isGreen(prev) && prev.body < prev2.body * 0.8 && isGreen(last) && last.close > prev2.open) {
    add(
      "Three Inside Up",
      "CALL",
      1.35 + (nearSup ? 0.3 : 0),
      "reversal",
      true,
      "A",
      79,
      "Harami de alta seguido de candle verde que fechou acima da abertura do primeiro candle.",
      "Continua\xE7\xE3o acima da m\xE1xima do terceiro candle.",
      "Fechamento abaixo da m\xEDnima do primeiro candle.",
      "Confirma\xE7\xE3o de revers\xE3o altista ap\xF3s Harami.",
      "Three Inside Up"
    );
  }
  if (prev2 && isRed(prev2) && bPrev >= 0.3 && isGreen(prev) && prev.open <= prev2.close && prev.close >= prev2.open && prev.body > prev2.body * 1.05 && isGreen(last) && last.close > prev.high - rng(prev) * 0.1) {
    add(
      "Three Outside Up",
      "CALL",
      1.4 + (nearSup ? 0.3 : 0),
      "reversal",
      true,
      "A",
      80,
      "Engolfo de alta seguido de continua\xE7\xE3o compradora.",
      "Continua\xE7\xE3o acima da m\xE1xima do terceiro candle.",
      "Fechamento abaixo da m\xEDnima do segundo candle.",
      "Compradores confirmaram o engolfo com novo fechamento forte.",
      "Three Outside Up"
    );
  }
  if (prev2 && isRed(prev2) && isDoji(prev) && prev.high < Math.min(prev2.low, last.low) && isGreen(last) && last.close > mid(prev2) && last.low > prev.high) {
    add(
      "Bullish Abandoned Baby",
      "CALL",
      1.6 + (nearSup ? 0.3 : 0),
      "reversal",
      true,
      "A",
      86,
      "Candle vermelho forte, Doji isolado abaixo (gap) e candle verde com gap de alta.",
      "Continua\xE7\xE3o acima da m\xE1xima do terceiro candle.",
      "Retorno abaixo da m\xEDnima do Doji abandonado.",
      "Padr\xE3o raro de exaust\xE3o m\xE1xima da queda; revers\xE3o forte.",
      "Bullish Abandoned Baby"
    );
  }
  if (prev4 && prev3 && prev2 && isRed(prev4) && isRed(prev3) && isRed(prev2) && prev3.close < prev4.close && prev2.close < prev3.close && isRed(prev) && uPrev >= 0.25 && isGreen(last) && last.close > prev.open) {
    add(
      "Ladder Bottom",
      "CALL",
      1.3 + (nearSup ? 0.3 : 0),
      "reversal",
      true,
      "B",
      nearSup ? 80 : 72,
      "Sequ\xEAncia de quedas com acelera\xE7\xE3o, candle vermelho com pavio superior (rejei\xE7\xE3o) e candle verde de revers\xE3o.",
      "Continua\xE7\xE3o acima da m\xE1xima do candle verde.",
      "Fechamento abaixo da m\xEDnima do candle de rejei\xE7\xE3o.",
      "Exaust\xE3o vendedora seguida de entrada compradora.",
      "Ladder Bottom"
    );
  }
  if (prev2 && isRed(prev2) && isRed(prev) && bPrev <= 0.4 && lPrev >= 0.25 && prev.low < prev2.low && isGreen(last) && last.body < prev2.body * 0.8 && last.close < prev.open && last.close > prev.close) {
    add(
      "Unique Three-River Bottom",
      "CALL",
      1.15 + (nearSup ? 0.3 : 0),
      "reversal",
      true,
      "B",
      nearSup ? 78 : 68,
      "Candle vermelho longo, segundo vermelho com m\xEDnima menor e pavio inferior, seguido de pequeno candle verde de recupera\xE7\xE3o.",
      "Confirma\xE7\xE3o com fechamento acima da m\xE1xima do segundo candle.",
      "Nova m\xEDnima abaixo do pavio inferior.",
      "Exaust\xE3o vendedora com absor\xE7\xE3o compradora no fundo.",
      "Unique Three-River Bottom"
    );
  }
  if (prev4) {
    const c1 = prev4, c2 = prev3, c3 = prev2, c4 = prev, c5 = last;
    const insideRange = (c) => c.high <= c1.high * 1.002 && c.low >= c1.low * 0.998;
    const smallBodies = [c2, c3, c4].every((c) => c.body <= c1.body * 0.95 && insideRange(c));
    const rising = isGreen(c1) && isGreen(c5) && c5.close > c1.close && smallBodies && [c2, c3, c4].some((c) => isRed(c));
    const falling = isRed(c1) && isRed(c5) && c5.close < c1.close && smallBodies && [c2, c3, c4].some((c) => isGreen(c));
    if (rising) {
      add(
        "Rising Three Methods",
        "CALL",
        1.45,
        "continuation",
        true,
        "A",
        78,
        "Candle verde forte, tr\xEAs candles menores de corre\xE7\xE3o dentro do range e novo candle verde de rompimento.",
        "Continua\xE7\xE3o acima da m\xE1xima do candle de rompimento.",
        "Fechamento abaixo da m\xEDnima do primeiro candle.",
        "Pausa corretiva absorvida antes da retomada da alta.",
        "Rising Three Methods"
      );
    }
    if (falling) {
      add(
        "Falling Three Methods",
        "PUT",
        1.45,
        "continuation",
        true,
        "A",
        78,
        "Candle vermelho forte, tr\xEAs candles menores de corre\xE7\xE3o dentro do range e novo candle vermelho de rompimento.",
        "Continua\xE7\xE3o abaixo da m\xEDnima do candle de rompimento.",
        "Fechamento acima da m\xE1xima do primeiro candle.",
        "Pausa corretiva absorvida antes da retomada da baixa.",
        "Falling Three Methods"
      );
    }
    const matHoldRising = isGreen(c1) && bodyPct(c1) >= 0.55 && [c2, c3, c4].every((c) => c.body <= c1.body * 0.65 && c.low >= mid(c1) - rng(c1) * 0.15) && isGreen(c5) && c5.close > c1.high && c2.high > c1.high;
    if (matHoldRising && !rising) {
      add(
        "Mat Hold",
        "CALL",
        1.35,
        "continuation",
        true,
        "A",
        76,
        "Candle verde forte seguido de pequena pausa (gap) que se mant\xE9m acima da metade do candle e novo rompimento.",
        "Continua\xE7\xE3o acima da m\xE1xima do candle de rompimento.",
        "Fechamento abaixo da metade do primeiro candle.",
        "Consolida\xE7\xE3o forte acima do suporte do impulso (Mat Hold).",
        "Mat Hold"
      );
    }
  }
  if (prev3) {
    const [a, b, c, d] = [prev3, prev2, prev, last];
    const threeGreen = isGreen(a) && isGreen(b) && isGreen(c) && b.close > a.close && c.close > b.close && bodyPct(b) >= 0.4 && bodyPct(c) >= 0.4;
    const strikeRed = isRed(d) && d.open >= c.close - rng(c) * 0.05 && d.close < a.open && d.body > c.body;
    if (threeGreen && strikeRed) {
      add(
        "Bullish Three Line Strike",
        "CALL",
        1.5 + (trendUp ? 0.2 : 0),
        "continuation",
        true,
        "A",
        80,
        "Tr\xEAs candles verdes fortes seguidos de um candle vermelho que engolfa os tr\xEAs corpos (strike), sem quebrar a estrutura de alta.",
        "Pr\xF3ximo candle verde fechando acima da m\xE1xima do candle strike.",
        "Fechamento abaixo da m\xEDnima do primeiro candle.",
        "A queda do strike \xE9 absorvida; tend\xEAncia de alta deve retomar.",
        "Bullish Three Line Strike"
      );
    }
    const threeRed = isRed(a) && isRed(b) && isRed(c) && b.close < a.close && c.close < b.close && bodyPct(b) >= 0.4 && bodyPct(c) >= 0.4;
    const strikeGreen = isGreen(d) && d.open <= c.close + rng(c) * 0.05 && d.close > a.open && d.body > c.body;
    if (threeRed && strikeGreen) {
      add(
        "Bearish Three Line Strike",
        "PUT",
        1.5 + (trendDown ? 0.2 : 0),
        "continuation",
        true,
        "A",
        80,
        "Tr\xEAs candles vermelhos fortes seguidos de um candle verde que engolfa os tr\xEAs corpos (strike), sem quebrar a estrutura de baixa.",
        "Pr\xF3ximo candle vermelho fechando abaixo da m\xEDnima do candle strike.",
        "Fechamento acima da m\xE1xima do primeiro candle.",
        "A recupera\xE7\xE3o do strike \xE9 absorvida; tend\xEAncia de baixa deve retomar.",
        "Bearish Three Line Strike"
      );
    }
  }
  if (prev2 && isRed(prev2) && isRed(prev) && isRed(last) && prev.close < prev2.close && last.close < prev.close && bLast <= 0.55 && trendDown) {
    add(
      "Bearish 3 Continues",
      "PUT",
      1.1,
      "continuation",
      true,
      "B",
      68,
      "Tr\xEAs candles vermelhos consecutivos em tend\xEAncia de baixa, com corpos moderados e continuidade de fechamentos menores.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do \xFAltimo candle.",
      "Fechamento acima da m\xE1xima do segundo candle.",
      "Fluxo vendedor constante sem exaust\xE3o.",
      "Bearish 3 Continues"
    );
  }
  if (prev2 && isGreen(prev2) && isGreen(prev) && isGreen(last) && prev.close > prev2.close && last.close > prev.close && bLast <= 0.55 && trendUp) {
    add(
      "Bullish 3 Continues",
      "CALL",
      1.1,
      "continuation",
      true,
      "B",
      68,
      "Tr\xEAs candles verdes consecutivos em tend\xEAncia de alta, com corpos moderados e continuidade de fechamentos maiores.",
      "Continua\xE7\xE3o acima da m\xE1xima do \xFAltimo candle.",
      "Fechamento abaixo da m\xEDnima do segundo candle.",
      "Fluxo comprador constante sem exaust\xE3o.",
      "Bullish 3 Continues"
    );
  }
  if (isGreen(prev) && isGreen(last) && Math.abs(last.open - prev.open) <= tolOf2(last, prev) && Math.abs(last.body - prev.body) <= Math.max(last.body, prev.body) * 0.5 && prev2 && isRed(prev2)) {
    add(
      "Side-by-Side White Lines",
      "CALL",
      1.05 + (trendUp ? 0.2 : 0),
      "continuation",
      true,
      "B",
      68,
      "Dois candles verdes lado a lado com aberturas e corpos equivalentes ap\xF3s candle vermelho (continua\xE7\xE3o).",
      "Continua\xE7\xE3o acima da m\xE1xima dos dois candles.",
      "Fechamento abaixo da m\xEDnima dos dois candles.",
      "Compradores sustentaram a recupera\xE7\xE3o lado a lado.",
      "Side-by-Side White Lines"
    );
  }
  if (isRed(prev) && isGreen(last) && Math.abs(last.open - prev.open) <= tolOf2(last, prev) && last.close > prev.high) {
    add(
      "Separating Lines",
      "CALL",
      1.1,
      "continuation",
      true,
      "B",
      70,
      "Candle verde abriu na mesma regi\xE3o do candle vermelho anterior e fechou acima da m\xE1xima.",
      "Continua\xE7\xE3o acima da m\xE1xima do candle verde.",
      "Fechamento abaixo da abertura comum.",
      "Compradores retomaram o controle a partir do mesmo ponto de abertura (Separating Lines de alta).",
      "Separating Line Bullish"
    );
  }
  if (isGreen(prev) && isRed(last) && Math.abs(last.open - prev.open) <= tolOf2(last, prev) && last.close < prev.low) {
    add(
      "Separating Lines",
      "PUT",
      1.1,
      "continuation",
      true,
      "B",
      70,
      "Candle vermelho abriu na mesma regi\xE3o do candle verde anterior e fechou abaixo da m\xEDnima.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do candle vermelho.",
      "Fechamento acima da abertura comum.",
      "Vendedores retomaram o controle a partir do mesmo ponto de abertura (Separating Lines de baixa).",
      "Separating Line Bearish"
    );
  }
  if (isRed(prev) && isGreen(last) && bPrev >= 0.45 && last.open < prev.low + rng(prev) * 0.05 && last.close <= prev.low + rng(prev) * 0.12 && last.close >= prev.low - rng(prev) * 0.02) {
    const onNeck = Math.abs(last.close - prev.low) <= rng(prev) * 0.04;
    add(
      onNeck ? "On Neck" : "In Neck",
      "PUT",
      0.95 + (trendDown ? 0.2 : 0),
      "continuation",
      true,
      "B",
      64,
      `${onNeck ? "On Neck" : "In Neck"}: candle verde fraco recupera apenas at\xE9 a m\xEDnima do candle vermelho anterior, sem romper a estrutura.`,
      "Continua\xE7\xE3o abaixo da m\xEDnima do candle verde.",
      "Fechamento acima da m\xE1xima do candle verde.",
      "Recupera\xE7\xE3o fraca dentro da tend\xEAncia de baixa; vendedores seguem no controle.",
      onNeck ? "On Neck" : "In Neck"
    );
  }
  if (prev2 && isGreen(prev2) && isGreen(prev) && prev.open > prev2.close && prev.close > prev2.close && isRed(last) && last.open > prev.open && last.open < prev.close && last.close > prev2.close && last.close < prev.open) {
    add(
      "Upside Tasuki Gap",
      "CALL",
      1.15 + (trendUp ? 0.2 : 0),
      "continuation",
      true,
      "B",
      72,
      "Dois candles verdes com gap de alta seguidos de candle vermelho que n\xE3o fecha o gap.",
      "Continua\xE7\xE3o acima da m\xE1xima do segundo candle.",
      "Fechamento abaixo do fechamento do primeiro candle.",
      "O gap n\xE3o foi preenchido; tend\xEAncia de alta permanece v\xE1lida.",
      "Upside Tasuki Gap"
    );
  }
  if (prev2 && isRed(prev2) && isRed(prev) && prev.open < prev2.close && prev.close < prev2.close && isGreen(last) && last.open < prev.open && last.open > prev.close && last.close < prev2.close && last.close > prev.open) {
    add(
      "Downside Tasuki Gap",
      "PUT",
      1.15 + (trendDown ? 0.2 : 0),
      "continuation",
      true,
      "B",
      72,
      "Dois candles vermelhos com gap de baixa seguidos de candle verde que n\xE3o fecha o gap.",
      "Continua\xE7\xE3o abaixo da m\xEDnima do segundo candle.",
      "Fechamento acima do fechamento do primeiro candle.",
      "O gap n\xE3o foi preenchido; tend\xEAncia de baixa permanece v\xE1lida.",
      "Downside Tasuki Gap"
    );
  }
  if (last.low > prev.high + rng(prev) * 0.05 && (isGreen(last) || trendUp)) {
    add(
      "Rising Window",
      "CALL",
      1.1 + (trendUp ? 0.2 : 0),
      "continuation",
      true,
      "B",
      70,
      `Gap de alta (window) entre ${formatNum(prev.high, 5)} e ${formatNum(last.low, 5)} n\xE3o preenchido.`,
      "Continua\xE7\xE3o acima da m\xE1xima do candle atual.",
      "Fechamento dentro do gap ou abaixo dele.",
      "Janela de alta indica desequil\xEDbrio comprador.",
      "Rising Window"
    );
  }
  if (last.high < prev.low - rng(prev) * 0.05 && (isRed(last) || trendDown)) {
    add(
      "Falling Window",
      "PUT",
      1.1 + (trendDown ? 0.2 : 0),
      "continuation",
      true,
      "B",
      70,
      `Gap de baixa (window) entre ${formatNum(last.high, 5)} e ${formatNum(prev.low, 5)} n\xE3o preenchido.`,
      "Continua\xE7\xE3o abaixo da m\xEDnima do candle atual.",
      "Fechamento dentro do gap ou acima dele.",
      "Janela de baixa indica desequil\xEDbrio vendedor.",
      "Falling Window"
    );
  }
  if (isGreen(last) && bLast >= 0.72 && uLast <= 0.12 && lLast <= 0.12) {
    add(
      "Bullish Marubozu",
      "CALL",
      1.15 + (trendUp ? 0.25 : 0),
      "continuation",
      true,
      "A",
      74,
      "Candle verde com corpo dominante e pavios m\xEDnimos (controle comprador absoluto).",
      "Continua\xE7\xE3o se o pr\xF3ximo candle n\xE3o devolver mais de 50% do corpo.",
      `Fechamento abaixo do meio do candle (${formatNum(mid(last), 5)}).`,
      "Controle comprador do in\xEDcio ao fim do candle.",
      "Bullish Marubozu"
    );
  }
  if (isRed(last) && bLast >= 0.72 && uLast <= 0.12 && lLast <= 0.12) {
    add(
      "Bearish Marubozu",
      "PUT",
      1.15 + (trendDown ? 0.25 : 0),
      "continuation",
      true,
      "A",
      74,
      "Candle vermelho com corpo dominante e pavios m\xEDnimos (controle vendedor absoluto).",
      "Continua\xE7\xE3o se o pr\xF3ximo candle n\xE3o devolver mais de 50% do corpo.",
      `Fechamento acima do meio do candle (${formatNum(mid(last), 5)}).`,
      "Controle vendedor do in\xEDcio ao fim do candle.",
      "Bearish Marubozu"
    );
  }
  return hits;
}

// src/lib/engine/chartPatterns.ts
var avg2 = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
function bodyPct2(c) {
  return c.range > 0 ? c.body / c.range : 0;
}
function isGreen2(c) {
  return c.color === "green" || c.color !== "red" && c.close > c.open;
}
function isRed2(c) {
  return c.color === "red" || c.color !== "green" && c.close < c.open;
}
function fitLine(points) {
  if (points.length < 2) return null;
  const baseX = points[0].idx;
  const xs = points.map((p) => p.idx - baseX);
  const ys = points.map((p) => p.price);
  const mx = avg2(xs);
  const my = avg2(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope2 = den > 1e-12 ? num / den : 0;
  const intercept = my - slope2 * mx;
  let maxResidual = 0;
  let sumResidual = 0;
  for (const p of points) {
    const r = Math.abs(p.price - (intercept + slope2 * (p.idx - baseX)));
    if (r > maxResidual) maxResidual = r;
    sumResidual += r;
  }
  return { slope: slope2, intercept, maxResidual, meanResidual: sumResidual / points.length, baseX };
}
function valueAt(line, idx) {
  return line.intercept + line.slope * (idx - line.baseX);
}
function findSwingPoints(candles, lookback) {
  const n = candles.length;
  const start = Math.max(0, n - lookback);
  const highs = [];
  const lows = [];
  for (let i = Math.max(start, 2); i <= n - 3; i++) {
    const c = candles[i];
    let isHigh = true;
    let highStrict = false;
    let isLow = true;
    let lowStrict = false;
    for (let j = i - 2; j <= i + 2; j++) {
      if (j === i) continue;
      const o = candles[j];
      if (o.high > c.high) isHigh = false;
      else if (o.high < c.high) highStrict = true;
      if (o.low < c.low) isLow = false;
      else if (o.low > c.low) lowStrict = true;
    }
    if (isHigh && highStrict) {
      const last = highs[highs.length - 1];
      if (last && i - last.idx <= 1) {
        if (c.high > last.price) highs[highs.length - 1] = { idx: i, price: c.high };
      } else {
        highs.push({ idx: i, price: c.high });
      }
    }
    if (isLow && lowStrict) {
      const last = lows[lows.length - 1];
      if (last && i - last.idx <= 1) {
        if (c.low < last.price) lows[lows.length - 1] = { idx: i, price: c.low };
      } else {
        lows.push({ idx: i, price: c.low });
      }
    }
  }
  return { highs, lows };
}
function makeFigure(params) {
  const { scoreBase, score: scoreIgnored, ...rest } = params;
  const strength = clamp2(params.strength, 0, 1);
  const base = scoreBase ?? scoreIgnored ?? 1.25;
  return {
    ...rest,
    strength,
    score: Number((base * (0.78 + strength * 0.42)).toFixed(2)),
    status: params.confirmed ? "confirmado" : "em_formacao"
  };
}
function detectFlags(candles, avgRange2) {
  const out = [];
  const n = candles.length;
  if (n < 12) return out;
  const last = candles[n - 1];
  const lookback = Math.min(n - 1, 48);
  let bestBull = null;
  let bestBear = null;
  for (let consLen = 3; consLen <= Math.min(14, n - 6); consLen++) {
    const consStart = n - 1 - consLen;
    const cons = candles.slice(consStart, n - 1);
    if (cons.length < 3) continue;
    const consHigh = Math.max(...cons.map((c) => c.high));
    const consLow = Math.min(...cons.map((c) => c.low));
    const consRange = Math.max(consHigh - consLow, 1e-9);
    const consAvgBody = avg2(cons.map((c) => c.body));
    const consAvgRange = avg2(cons.map((c) => c.range));
    if (consAvgBody > avgRange2 * 0.8) continue;
    for (let poleLen = 3; poleLen <= Math.min(12, lookback - consLen); poleLen++) {
      const poleStart = n - 1 - consLen - poleLen;
      if (poleStart < 0) continue;
      const pole = candles.slice(poleStart, poleStart + poleLen);
      const pOpen = pole[0].open;
      const pClose = pole[pole.length - 1].close;
      const pMove = pClose - pOpen;
      const absMove = Math.abs(pMove);
      if (absMove < Math.max(avgRange2 * 1.8, consRange * 1.5)) continue;
      const greenCount = pole.filter(isGreen2).length;
      const redCount = pole.filter(isRed2).length;
      const bodyShare = pole.filter((c) => bodyPct2(c) >= 0.4).length / pole.length;
      if (bodyShare < 0.5) continue;
      const poleHigh = Math.max(...pole.map((c) => c.high));
      const poleLow = Math.min(...pole.map((c) => c.low));
      const poleRange = Math.max(poleHigh - poleLow, 1e-9);
      const consMid = (consHigh + consLow) / 2;
      const retrace = Math.abs(consMid - pClose) / absMove;
      if (pMove > 0 && greenCount / pole.length >= 0.6) {
        if (consLow < pOpen + absMove * 0.45) continue;
        if (retrace > 0.55 || consRange > poleRange * 0.62) continue;
        const breakout = last.close > consHigh + avgRange2 * 0.05 && isGreen2(last);
        const stillNear = last.close >= consLow - avgRange2 * 0.5;
        if (!breakout && !stillNear) continue;
        const poleQuality = clamp2(absMove / (avgRange2 * 5), 0.35, 0.9);
        const tightness = clamp2(1 - consRange / Math.max(poleRange, 1e-9), 0.15, 0.95);
        const strength = clamp2(poleQuality * 0.6 + tightness * 0.45, 0.2, 0.98);
        const fig = makeFigure({
          kind: "BULLISH_FLAG",
          name: "Bandeira de Alta",
          nameEn: "Bullish Flag",
          direction: "CALL",
          category: "bullish",
          patternType: "continuation",
          confirmed: breakout,
          strength,
          scoreBase: 1.35,
          score: 1.35,
          keyLevel: consHigh,
          description: `Mastro de alta de ${formatNum(pMove, 4)} seguido de consolida\xE7\xE3o compacta (${consLen} candles) pr\xF3xima ao topo; ${breakout ? "rompimento confirmado acima de " + formatNum(consHigh, 4) : "aguardando rompimento de " + formatNum(consHigh, 4)}.`,
          startIndex: poleStart,
          endIndex: n - 1
        });
        if (!bestBull || fig.strength > bestBull.strength || fig.confirmed && !bestBull.confirmed) bestBull = fig;
      } else if (pMove < 0 && redCount / pole.length >= 0.6) {
        if (consHigh > pOpen - absMove * 0.45) continue;
        if (retrace > 0.55 || consRange > poleRange * 0.62) continue;
        const breakout = last.close < consLow - avgRange2 * 0.05 && isRed2(last);
        const stillNear = last.close <= consHigh + avgRange2 * 0.5;
        if (!breakout && !stillNear) continue;
        const poleQuality = clamp2(absMove / (avgRange2 * 5), 0.35, 0.9);
        const tightness = clamp2(1 - consRange / Math.max(poleRange, 1e-9), 0.15, 0.95);
        const strength = clamp2(poleQuality * 0.6 + tightness * 0.45, 0.2, 0.98);
        const fig = makeFigure({
          kind: "BEARISH_FLAG",
          name: "Bandeira de Baixa",
          nameEn: "Bearish Flag",
          direction: "PUT",
          category: "bearish",
          patternType: "continuation",
          confirmed: breakout,
          strength,
          scoreBase: 1.35,
          score: 1.35,
          keyLevel: consLow,
          description: `Mastro de baixa de ${formatNum(Math.abs(pMove), 4)} seguido de consolida\xE7\xE3o compacta (${consLen} candles) pr\xF3xima \xE0 base; ${breakout ? "rompimento confirmado abaixo de " + formatNum(consLow, 4) : "aguardando rompimento de " + formatNum(consLow, 4)}.`,
          startIndex: poleStart,
          endIndex: n - 1
        });
        if (!bestBear || fig.strength > bestBear.strength || fig.confirmed && !bestBear.confirmed) bestBear = fig;
      }
    }
  }
  if (bestBull) out.push(bestBull);
  if (bestBear) out.push(bestBear);
  return out;
}
function detectTrianglesAndWedges(candles, avgRange2) {
  const out = [];
  const n = candles.length;
  if (n < 14) return out;
  const lookback = Math.min(n, 44);
  const startIdx = n - lookback;
  const last = candles[n - 1];
  const { highs, lows } = findSwingPoints(candles, lookback);
  let recentHighs = highs.filter((p) => p.idx >= startIdx + Math.floor(lookback * 0.35));
  let recentLows = lows.filter((p) => p.idx >= startIdx + Math.floor(lookback * 0.35));
  if (recentHighs.length < 2) recentHighs = highs.slice(-3);
  if (recentLows.length < 2) recentLows = lows.slice(-3);
  if (recentHighs.length < 2 || recentLows.length < 2) return out;
  recentHighs = recentHighs.slice(-4);
  recentLows = recentLows.slice(-4);
  const hLine = fitLine(recentHighs);
  const lLine = fitLine(recentLows);
  if (!hLine || !lLine) return out;
  const xStart = Math.min(recentHighs[0].idx, recentLows[0].idx);
  const xEnd = n - 1;
  const gapStart = valueAt(hLine, xStart) - valueAt(lLine, xStart);
  const gapEnd = valueAt(hLine, xEnd) - valueAt(lLine, xEnd);
  if (gapStart <= 0 || gapEnd <= 0) return out;
  const converging = gapEnd < gapStart * 0.82;
  const residualOk = hLine.meanResidual <= avgRange2 * 0.95 && lLine.meanResidual <= avgRange2 * 0.95;
  if (!residualOk) return out;
  const sH = hLine.slope / avgRange2;
  const sL = lLine.slope / avgRange2;
  const span = Math.max(1, xEnd - xStart);
  const makeTriangleOrWedge = (kind, name, nameEn, direction, patternType, confirmed, strength, keyLevel, description) => {
    const fig = makeFigure({
      kind,
      name,
      nameEn,
      direction,
      category: direction === "CALL" ? "bullish" : "bearish",
      patternType,
      confirmed,
      strength,
      scoreBase: patternType === "reversal" ? 1.45 : 1.4,
      score: 1.4,
      keyLevel,
      description,
      startIndex: xStart,
      endIndex: n - 1
    });
    out.push(fig);
  };
  if (converging && sH <= -0.05 && sL <= 0.01 && sH < sL - 0.035 && sL > sH * 0.45) {
    const confirmed = isGreen2(last) && bodyPct2(last) >= 0.25 && last.close > candles[Math.max(0, n - 3)].close;
    const strength = clamp2(0.45 + Math.abs(sH - sL) * 1.8 + (1 - gapEnd / gapStart) * 0.35, 0.3, 0.95);
    makeTriangleOrWedge(
      "FALLING_WEDGE",
      "Cunha Descendente",
      "Falling Wedge",
      "CALL",
      "reversal",
      confirmed,
      strength,
      valueAt(hLine, xEnd),
      `Topos e fundos descendentes convergindo (topos caindo mais r\xE1pido); compress\xE3o vendedora com rea\xE7\xE3o compradora ${confirmed ? "confirmada no candle atual" : "em forma\xE7\xE3o"}.`
    );
  }
  if (converging && sL >= 0.05 && sH >= -0.01 && sL > sH + 0.035 && sH < sL * 0.65) {
    const confirmed = isRed2(last) && bodyPct2(last) >= 0.25 && last.close < candles[Math.max(0, n - 3)].close;
    const strength = clamp2(0.45 + Math.abs(sL - sH) * 1.8 + (1 - gapEnd / gapStart) * 0.35, 0.3, 0.95);
    makeTriangleOrWedge(
      "RISING_WEDGE",
      "Cunha Ascendente",
      "Rising Wedge",
      "PUT",
      "reversal",
      confirmed,
      strength,
      valueAt(lLine, xEnd),
      `Topos e fundos ascendentes convergindo (fundos subindo mais r\xE1pido); avan\xE7o perde for\xE7a ${confirmed ? "e candle atual confirma press\xE3o vendedora" : "\u2014 revers\xE3o em forma\xE7\xE3o"}.`
    );
  }
  if (sL >= 0.055 && Math.abs(sH) <= 0.075 && gapEnd < gapStart * 0.9) {
    const resistance = Math.max(valueAt(hLine, xEnd), valueAt(hLine, xStart));
    const confirmed = last.close > resistance + avgRange2 * 0.03;
    const strength = clamp2(0.45 + sL * 2.2 + (1 - gapEnd / gapStart) * 0.35, 0.3, 0.95);
    makeTriangleOrWedge(
      "ASCENDING_TRIANGLE",
      "Tri\xE2ngulo Ascendente",
      "Ascending Triangle",
      "CALL",
      "continuation",
      confirmed,
      strength,
      resistance,
      `Topos achatados em resist\xEAncia (~${formatNum(resistance, 4)}) com fundos ascendentes; ${confirmed ? "rompimento confirmado" : "compress\xE3o compradora aguardando rompimento"}.`
    );
  }
  if (sH <= -0.055 && Math.abs(sL) <= 0.075 && gapEnd < gapStart * 0.9) {
    const support = Math.min(valueAt(lLine, xEnd), valueAt(lLine, xStart));
    const confirmed = last.close < support - avgRange2 * 0.03;
    const strength = clamp2(0.45 + Math.abs(sH) * 2.2 + (1 - gapEnd / gapStart) * 0.35, 0.3, 0.95);
    makeTriangleOrWedge(
      "DESCENDING_TRIANGLE",
      "Tri\xE2ngulo Descendente",
      "Descending Triangle",
      "PUT",
      "continuation",
      confirmed,
      strength,
      support,
      `Fundos achatados em suporte (~${formatNum(support, 4)}) com topos descendentes; ${confirmed ? "rompimento confirmado" : "compress\xE3o vendedora aguardando rompimento"}.`
    );
  }
  const seen = /* @__PURE__ */ new Set();
  const dedup = [];
  for (const f of out.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.strength - a.strength)) {
    if (seen.has(f.kind)) continue;
    const sameDirFamily = dedup.find((d) => d.direction === f.direction && (d.kind.includes("WEDGE") && f.kind.includes("TRIANGLE") || d.kind.includes("TRIANGLE") && f.kind.includes("WEDGE")));
    if (sameDirFamily) continue;
    seen.add(f.kind);
    dedup.push(f);
  }
  void span;
  return dedup;
}
function detectDoublePatterns(candles, avgRange2) {
  const out = [];
  const n = candles.length;
  if (n < 14) return out;
  const lookback = Math.min(n, 64);
  const { highs, lows } = findSwingPoints(candles, lookback);
  const last = candles[n - 1];
  const lastIdx = n - 1;
  let bestBottom = null;
  for (let a = 0; a < lows.length; a++) {
    for (let b = a + 1; b < lows.length; b++) {
      const l1 = lows[a];
      const l2 = lows[b];
      const sep = l2.idx - l1.idx;
      if (sep < 4 || sep > 36) continue;
      if (lastIdx - l2.idx > 28) continue;
      const diff = Math.abs(l1.price - l2.price);
      const tol = Math.max(avgRange2 * 1.1, (l1.price + l2.price) * 0.5 * 0.025);
      if (diff > tol) continue;
      let neckline = -Infinity;
      for (let k = l1.idx + 1; k < l2.idx; k++) if (candles[k].high > neckline) neckline = candles[k].high;
      if (!Number.isFinite(neckline)) continue;
      const avgLow = (l1.price + l2.price) / 2;
      const depth = neckline - avgLow;
      if (depth < avgRange2 * 2) continue;
      let minAfter = Infinity;
      for (let k = l2.idx; k <= lastIdx; k++) if (candles[k].low < minAfter) minAfter = candles[k].low;
      if (minAfter < avgLow - Math.max(avgRange2 * 0.9, depth * 0.25)) continue;
      if (last.close < avgLow + depth * 0.35) continue;
      const confirmed = last.close > neckline + avgRange2 * 0.05;
      const similarity = 1 - diff / Math.max(tol, 1e-9);
      const strength = clamp2(0.35 + similarity * 0.25 + clamp2(depth / (avgRange2 * 5), 0, 0.4), 0.25, 0.95);
      const fig = makeFigure({
        kind: "DOUBLE_BOTTOM",
        name: "Fundo Duplo",
        nameEn: "Double Bottom",
        direction: "CALL",
        category: "bullish",
        patternType: "reversal",
        confirmed,
        strength,
        scoreBase: 1.45,
        score: 1.45,
        keyLevel: neckline,
        description: `Dois fundos equivalentes (~${formatNum(avgLow, 4)}) com pico intermedi\xE1rio (neckline ${formatNum(neckline, 4)}); ${confirmed ? "rompimento confirmado da neckline" : "revers\xE3o em forma\xE7\xE3o, aguardando rompimento da neckline"}.`,
        startIndex: l1.idx,
        endIndex: lastIdx
      });
      if (!bestBottom || fig.strength > bestBottom.strength || fig.confirmed && !bestBottom.confirmed) bestBottom = fig;
    }
  }
  if (bestBottom) out.push(bestBottom);
  let bestTop = null;
  for (let a = 0; a < highs.length; a++) {
    for (let b = a + 1; b < highs.length; b++) {
      const h1 = highs[a];
      const h2 = highs[b];
      const sep = h2.idx - h1.idx;
      if (sep < 4 || sep > 36) continue;
      if (lastIdx - h2.idx > 28) continue;
      const diff = Math.abs(h1.price - h2.price);
      const tol = Math.max(avgRange2 * 1.1, (h1.price + h2.price) * 0.5 * 0.025);
      if (diff > tol) continue;
      let neckline = Infinity;
      for (let k = h1.idx + 1; k < h2.idx; k++) if (candles[k].low < neckline) neckline = candles[k].low;
      if (!Number.isFinite(neckline)) continue;
      const avgHigh = (h1.price + h2.price) / 2;
      const depth = avgHigh - neckline;
      if (depth < avgRange2 * 2) continue;
      let maxAfter = -Infinity;
      for (let k = h2.idx; k <= lastIdx; k++) if (candles[k].high > maxAfter) maxAfter = candles[k].high;
      if (maxAfter > avgHigh + Math.max(avgRange2 * 0.9, depth * 0.25)) continue;
      if (last.close > avgHigh - depth * 0.35) continue;
      const confirmed = last.close < neckline - avgRange2 * 0.05;
      const similarity = 1 - diff / Math.max(tol, 1e-9);
      const strength = clamp2(0.35 + similarity * 0.25 + clamp2(depth / (avgRange2 * 5), 0, 0.4), 0.25, 0.95);
      const fig = makeFigure({
        kind: "DOUBLE_TOP",
        name: "Topo Duplo",
        nameEn: "Double Top",
        direction: "PUT",
        category: "bearish",
        patternType: "reversal",
        confirmed,
        strength,
        scoreBase: 1.45,
        score: 1.45,
        keyLevel: neckline,
        description: `Dois topos equivalentes (~${formatNum(avgHigh, 4)}) com vale intermedi\xE1rio (neckline ${formatNum(neckline, 4)}); ${confirmed ? "rompimento confirmado da neckline" : "revers\xE3o em forma\xE7\xE3o, aguardando perda da neckline"}.`,
        startIndex: h1.idx,
        endIndex: lastIdx
      });
      if (!bestTop || fig.strength > bestTop.strength || fig.confirmed && !bestTop.confirmed) bestTop = fig;
    }
  }
  if (bestTop) out.push(bestTop);
  return out;
}
function detectHeadShoulders(candles, avgRange2) {
  const out = [];
  const n = candles.length;
  if (n < 20) return out;
  const lookback = Math.min(n, 72);
  const { highs, lows } = findSwingPoints(candles, lookback);
  const last = candles[n - 1];
  const lastIdx = n - 1;
  const pickTriple = (pts, isHead) => {
    if (pts.length < 3) return null;
    const recent = pts.slice(-5);
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < recent.length - 2; i++) {
      for (let j = i + 1; j < recent.length - 1; j++) {
        for (let k = j + 1; k < recent.length; k++) {
          const a = recent[i], b = recent[j], c = recent[k];
          if (b.idx - a.idx < 4 || c.idx - b.idx < 4) continue;
          if (lastIdx - c.idx > 30) continue;
          if (!isHead(a, b, c)) continue;
          const shoulderDiff = Math.abs(a.price - c.price);
          const tol = Math.max(avgRange2 * 1.5, Math.max(Math.abs(b.price - a.price), 1e-9) * 0.45);
          if (shoulderDiff > tol) continue;
          const sc = Math.abs(b.price - a.price) + Math.abs(b.price - c.price) - shoulderDiff * 0.8;
          if (sc > bestScore) {
            bestScore = sc;
            best = [a, b, c];
          }
        }
      }
    }
    return best;
  };
  const topTriple = pickTriple(highs, (a, b, c) => b.price > a.price + avgRange2 * 0.9 && b.price > c.price + avgRange2 * 0.9 && Math.abs(a.price - c.price) <= avgRange2 * 2.2);
  if (topTriple) {
    const [ls, head, rs] = topTriple;
    let n1 = Infinity, n2 = Infinity;
    for (let k = ls.idx + 1; k < head.idx; k++) if (candles[k].low < n1) n1 = candles[k].low;
    for (let k = head.idx + 1; k < rs.idx; k++) if (candles[k].low < n2) n2 = candles[k].low;
    if (Number.isFinite(n1) && Number.isFinite(n2)) {
      const neckline = (n1 + n2) / 2;
      const headHeight = head.price - neckline;
      const shoulderAvg = (ls.price + rs.price) / 2;
      let maxAfter = -Infinity;
      for (let k = rs.idx; k <= lastIdx; k++) if (candles[k].high > maxAfter) maxAfter = candles[k].high;
      const invalidated = maxAfter > rs.price + avgRange2 * 1.3 || last.close > shoulderAvg + avgRange2 * 0.5;
      if (!invalidated && headHeight >= avgRange2 * 2 && last.close < shoulderAvg - avgRange2 * 0.3) {
        const confirmed = last.close < neckline - avgRange2 * 0.05;
        const sym = 1 - Math.abs(ls.price - rs.price) / Math.max(avgRange2 * 2.2, 1e-9);
        const strength = clamp2(0.4 + clamp2(headHeight / (avgRange2 * 6), 0, 0.35) + sym * 0.2, 0.25, 0.96);
        out.push(makeFigure({
          kind: "HEAD_SHOULDERS",
          name: "OCO (Ombro-Cabe\xE7a-Ombro)",
          nameEn: "Head and Shoulders",
          direction: "PUT",
          category: "bearish",
          patternType: "reversal",
          confirmed,
          strength,
          scoreBase: 1.5,
          score: 1.5,
          keyLevel: neckline,
          description: `Ombro esquerdo (~${formatNum(ls.price, 4)}), cabe\xE7a mais alta (~${formatNum(head.price, 4)}) e ombro direito (~${formatNum(rs.price, 4)}); ${confirmed ? "neckline perdida, revers\xE3o confirmada" : "aguardando perda da neckline " + formatNum(neckline, 4)}.`,
          startIndex: ls.idx,
          endIndex: lastIdx
        }));
      }
    }
  }
  const bottomTriple = pickTriple(lows, (a, b, c) => b.price < a.price - avgRange2 * 0.9 && b.price < c.price - avgRange2 * 0.9 && Math.abs(a.price - c.price) <= avgRange2 * 2.2);
  if (bottomTriple) {
    const [ls, head, rs] = bottomTriple;
    let n1 = -Infinity, n2 = -Infinity;
    for (let k = ls.idx + 1; k < head.idx; k++) if (candles[k].high > n1) n1 = candles[k].high;
    for (let k = head.idx + 1; k < rs.idx; k++) if (candles[k].high > n2) n2 = candles[k].high;
    if (Number.isFinite(n1) && Number.isFinite(n2)) {
      const neckline = (n1 + n2) / 2;
      const headDepth = neckline - head.price;
      const shoulderAvg = (ls.price + rs.price) / 2;
      let minAfter = Infinity;
      for (let k = rs.idx; k <= lastIdx; k++) if (candles[k].low < minAfter) minAfter = candles[k].low;
      const invalidated = minAfter < rs.price - avgRange2 * 1.3 || last.close < shoulderAvg - avgRange2 * 0.5;
      if (!invalidated && headDepth >= avgRange2 * 2 && last.close > shoulderAvg + avgRange2 * 0.3) {
        const confirmed = last.close > neckline + avgRange2 * 0.05;
        const sym = 1 - Math.abs(ls.price - rs.price) / Math.max(avgRange2 * 2.2, 1e-9);
        const strength = clamp2(0.4 + clamp2(headDepth / (avgRange2 * 6), 0, 0.35) + sym * 0.2, 0.25, 0.96);
        out.push(makeFigure({
          kind: "INVERSE_HEAD_SHOULDERS",
          name: "OCOI (Ombro-Cabe\xE7a-Ombro Invertido)",
          nameEn: "Inverse Head and Shoulders",
          direction: "CALL",
          category: "bullish",
          patternType: "reversal",
          confirmed,
          strength,
          scoreBase: 1.5,
          score: 1.5,
          keyLevel: neckline,
          description: `Ombro esquerdo (~${formatNum(ls.price, 4)}), cabe\xE7a mais baixa (~${formatNum(head.price, 4)}) e ombro direito (~${formatNum(rs.price, 4)}); ${confirmed ? "neckline rompida, revers\xE3o confirmada" : "aguardando rompimento da neckline " + formatNum(neckline, 4)}.`,
          startIndex: ls.idx,
          endIndex: lastIdx
        }));
      }
    }
  }
  return out;
}
function detectChartPatterns(candles) {
  const n = candles.length;
  if (n < 12) return [];
  const recent = candles.slice(-Math.min(n, 72));
  const avgRange2 = avg2(recent.slice(-20).map((c) => c.range)) || 1e-4;
  const all = [
    ...detectFlags(candles, avgRange2),
    ...detectTrianglesAndWedges(candles, avgRange2),
    ...detectDoublePatterns(candles, avgRange2),
    ...detectHeadShoulders(candles, avgRange2)
  ];
  if (all.length === 0) return [];
  const sorted = all.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.score - a.score || b.strength - a.strength);
  const picked = [];
  for (const f of sorted) {
    if (picked.length >= 4) break;
    if (picked.some((p) => p.kind === f.kind && p.direction !== f.direction)) continue;
    picked.push(f);
  }
  return picked;
}
function summarizeChartFigures(figures) {
  return figures.map((f) => `${f.name} (${f.direction}, ${f.status === "confirmado" ? "confirmada" : "em forma\xE7\xE3o"})`);
}

// src/lib/engine/structure.ts
function findPivots2(candles, left = 2, right = 2) {
  const pivots = [];
  for (let i = left; i < candles.length - right; i++) {
    const c = candles[i];
    let isHigh = true;
    let isLow = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (candles[j].high >= c.high) isHigh = false;
      if (candles[j].low <= c.low) isLow = false;
    }
    if (isHigh && isLow) {
      if (c.close >= c.open) pivots.push({ index: i, price: c.high, type: "high" });
      else pivots.push({ index: i, price: c.low, type: "low" });
    } else if (isHigh) {
      pivots.push({ index: i, price: c.high, type: "high" });
    } else if (isLow) {
      pivots.push({ index: i, price: c.low, type: "low" });
    }
  }
  const filtered = [];
  for (const p of pivots) {
    const last = filtered[filtered.length - 1];
    if (!last) {
      filtered.push(p);
      continue;
    }
    if (last.type === p.type) {
      if (p.type === "high" && p.price > last.price || p.type === "low" && p.price < last.price) {
        filtered[filtered.length - 1] = p;
      }
    } else {
      filtered.push(p);
    }
  }
  return filtered;
}
function aggregateCandles(candles, groupSize) {
  if (groupSize <= 1 || candles.length < groupSize) return candles.map((c, i) => ({ ...c, index: i }));
  const out = [];
  for (let i = 0; i < candles.length; i += groupSize) {
    const chunk = candles.slice(i, i + groupSize);
    if (chunk.length === 0) continue;
    const open = chunk[0].open;
    const close = chunk[chunk.length - 1].close;
    const high = Math.max(...chunk.map((c) => c.high));
    const low = Math.min(...chunk.map((c) => c.low));
    const bodyTop = Math.max(open, close);
    const bodyBottom = Math.min(open, close);
    const color = close > open ? "green" : close < open ? "red" : "doji";
    const last = chunk[chunk.length - 1];
    const isLastChunk = i + groupSize >= candles.length;
    out.push({
      index: out.length,
      x: chunk[Math.floor(chunk.length / 2)]?.x ?? chunk[0].x,
      open,
      high,
      low,
      close,
      bodyTop,
      bodyBottom,
      wickTop: high,
      wickBottom: low,
      color,
      range: high - low,
      body: Math.abs(close - open),
      upperWick: high - bodyTop,
      lowerWick: bodyBottom - low,
      possiblyForming: isLastChunk ? last.possiblyForming || chunk.length < groupSize : false
    });
  }
  return out;
}
function clusterPivots(pivots, tolerance, type, totalCandles, candles) {
  const sorted = [...pivots].sort((a, b) => a.price - b.price);
  const clusters = [];
  for (const p of sorted) {
    const last = clusters[clusters.length - 1];
    if (!last || Math.abs(p.price - last.pivots[last.pivots.length - 1].price) > tolerance) {
      clusters.push({ pivots: [p] });
    } else {
      last.pivots.push(p);
    }
  }
  return clusters.map((c) => {
    const touches = c.pivots.length;
    const avgPrice = c.pivots.reduce((a, p) => a + p.price, 0) / touches;
    const lastIndex = Math.max(...c.pivots.map((p) => p.index));
    const recency = totalCandles > 1 ? 0.6 + 0.4 * (lastIndex / Math.max(1, totalCandles - 1)) : 1;
    const touchWeight = 1 + Math.min(2.5, (touches - 1) * 0.6);
    let rejectionBonus = 0;
    if (candles && candles.length > 0) {
      for (const p of c.pivots) {
        const candle = candles[p.index];
        if (!candle) continue;
        if (type === "support") {
          const rejected = candle.lowerWick > Math.max(candle.body * 0.5, candle.range * 0.2);
          if (rejected) rejectionBonus += 0.12;
        } else {
          const rejected = candle.upperWick > Math.max(candle.body * 0.5, candle.range * 0.2);
          if (rejected) rejectionBonus += 0.12;
        }
      }
      rejectionBonus = Math.min(0.8, rejectionBonus);
    }
    const strength = (touchWeight + rejectionBonus) * recency;
    return {
      price: avgPrice,
      touches,
      strength,
      lastIndex,
      indices: c.pivots.map((p) => p.index),
      type
    };
  });
}
function fmtRelativeLevel(price, min, max) {
  const range = Math.max(1e-4, max - min);
  const pct = clamp2((price - min) / range * 100, 0, 100);
  return `Zona relativa ${formatNum(pct, 1)}% (escala visual)`;
}
function fmtLevel(price, min, max, isRelativeScale) {
  if (isRelativeScale) return fmtRelativeLevel(price, min, max);
  return formatNum(price, 4);
}
function detectRangeStructure(highs, lows, tolerance) {
  const recentHighs = highs.slice(-4);
  const recentLows = lows.slice(-4);
  if (recentHighs.length < 2 || recentLows.length < 2) {
    return { rangeDetected: false, detail: "Piv\xF4s insuficientes para confirmar range." };
  }
  const highMin = Math.min(...recentHighs.map((p) => p.price));
  const highMax = Math.max(...recentHighs.map((p) => p.price));
  const lowMin = Math.min(...recentLows.map((p) => p.price));
  const lowMax = Math.max(...recentLows.map((p) => p.price));
  const highsClustered = highMax - highMin <= tolerance * 1.4;
  const lowsClustered = lowMax - lowMin <= tolerance * 1.4;
  const rangeDetected = highsClustered && lowsClustered;
  if (rangeDetected) {
    return { rangeDetected: true, detail: `Topos e fundos equivalentes (${recentHighs.length} topos / ${recentLows.length} fundos) dentro de toler\xE2ncia din\xE2mica.` };
  }
  if (highsClustered) return { rangeDetected: false, detail: "Topos relativamente equivalentes, mas fundos n\xE3o confirmam caixa lateral." };
  if (lowsClustered) return { rangeDetected: false, detail: "Fundos relativamente equivalentes, mas topos n\xE3o confirmam caixa lateral." };
  return { rangeDetected: false, detail: "Sem caixa lateral clara." };
}
function classifyStructure(lastHigh, prevHigh, lastLow, prevLow, rangeDetected) {
  if (rangeDetected) return "RANGE";
  const hh = !!(lastHigh && prevHigh && lastHigh.price > prevHigh.price);
  const lh = !!(lastHigh && prevHigh && lastHigh.price < prevHigh.price);
  const hl = !!(lastLow && prevLow && lastLow.price > prevLow.price);
  const ll = !!(lastLow && prevLow && lastLow.price < prevLow.price);
  if (hh && hl || hh && !ll || hl && !lh) return "ALTA";
  if (lh && ll || ll && !hh || lh && !hl) return "BAIXA";
  if (hh && ll || lh && hl) return "RANGE";
  return "INDEFINIDO";
}
function trendLabelOf(classification) {
  switch (classification) {
    case "ALTA_FORTE":
      return "CONTINUA\xC7\xC3O DE ALTA";
    case "BAIXA_FORTE":
      return "CONTINUA\xC7\xC3O DE BAIXA";
    case "REVERSAO_TOPO":
      return "REVERS\xC3O DE BAIXA";
    case "REVERSAO_FUNDO":
      return "REVERS\xC3O DE ALTA";
    case "PULLBACK_ALTA":
      return "PULLBACK EM TEND\xCANCIA DE ALTA";
    case "PULLBACK_BAIXA":
      return "PULLBACK EM TEND\xCANCIA DE BAIXA";
    case "LATERAL":
      return "LATERAL";
    default:
      return "INDEFINIDO";
  }
}
function classifyTrendProbable(candles, highs, lows, structureLabel, rangeDetected, tol, priceRange) {
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const w10 = Math.min(10, n);
  const w20 = Math.min(20, n);
  const slope10 = linearRegressionSlope(closes, w10) ?? 0;
  const slope20 = linearRegressionSlope(closes, w20) ?? 0;
  const s10 = priceRange > 0 ? slope10 * w10 / priceRange : 0;
  const s20 = priceRange > 0 ? slope20 * w20 / priceRange : 0;
  const recentMove = n >= 6 && priceRange > 0 ? (closes[n - 1] - closes[n - 6]) / priceRange : s10 * 0.5;
  const priorMove = n >= 16 && priceRange > 0 ? (closes[n - 6] - closes[n - 16]) / priceRange : s20;
  const hi = highs[highs.length - 1];
  const hiPrev = highs[highs.length - 2];
  const lo = lows[lows.length - 1];
  const loPrev = lows[lows.length - 2];
  const hh = !!(hi && hiPrev && hi.price > hiPrev.price + tol * 0.15);
  const lh = !!(hi && hiPrev && hi.price < hiPrev.price - tol * 0.15);
  const hl = !!(lo && loPrev && lo.price > loPrev.price + tol * 0.15);
  const ll = !!(lo && loPrev && lo.price < loPrev.price - tol * 0.15);
  const mixedStructure = hh && ll || lh && hl;
  const hi2 = highs[highs.length - 2];
  const hi3 = highs[highs.length - 3];
  const lo2 = lows[lows.length - 2];
  const lo3 = lows[lows.length - 3];
  const priorBull = !!(hi2 && hi3 && lo2 && lo3 && hi2.price > hi3.price && lo2.price > lo3.price);
  const priorBear = !!(hi2 && hi3 && lo2 && lo3 && hi2.price < hi3.price && lo2.price < lo3.price);
  const bearishBreak = lh || ll || recentMove <= -0.1 && slope10 < 0;
  const bullishBreak = hh || hl || recentMove >= 0.1 && slope10 > 0;
  let classification = "INDEFINIDO";
  const strongUp = s10 > 0.045 || s20 > 0.045 || s10 > 0.02 && recentMove > 0.05;
  const strongDown = s10 < -0.045 || s20 < -0.045 || s10 < -0.02 && recentMove < -0.05;
  if (priorBull && bearishBreak && (s10 < -5e-3 || recentMove < -0.04) && !hl) {
    classification = "REVERSAO_TOPO";
  } else if (priorBear && bullishBreak && (s10 > 5e-3 || recentMove > 0.04) && !lh) {
    classification = "REVERSAO_FUNDO";
  } else if (structureLabel === "ALTA" && (lh || ll) && recentMove < -0.06 && s10 < 0) {
    classification = "REVERSAO_TOPO";
  } else if (structureLabel === "BAIXA" && (hh || hl) && recentMove > 0.06 && s10 > 0) {
    classification = "REVERSAO_FUNDO";
  } else if (!rangeDetected && s20 > 0.03 && s10 < -0.012 && (hl || !ll || structureLabel === "ALTA") && recentMove > -0.28 && recentMove < 0.02 && (priorMove > 0.03 || s20 > 0.05)) {
    classification = "PULLBACK_ALTA";
  } else if (!rangeDetected && s20 < -0.03 && s10 > 0.012 && (lh || !hh || structureLabel === "BAIXA") && recentMove < 0.28 && recentMove > -0.02 && (priorMove < -0.03 || s20 < -0.05)) {
    classification = "PULLBACK_BAIXA";
  } else if ((strongUp || s10 > 0.025 && s20 > 0.03) && (hh || hl || structureLabel === "ALTA") && !(lh && ll) && !mixedStructure && recentMove > -0.02) {
    classification = "ALTA_FORTE";
  } else if ((strongDown || s10 < -0.025 && s20 < -0.03) && (lh || ll || structureLabel === "BAIXA") && !(hh && hl) && !mixedStructure && recentMove < 0.02) {
    classification = "BAIXA_FORTE";
  } else if (rangeDetected || structureLabel === "RANGE" || Math.abs(s10) < 0.025 && Math.abs(s20) < 0.03 && !(hh && hl) && !(lh && ll)) {
    classification = "LATERAL";
  } else if (structureLabel === "ALTA" && s10 > 5e-3) {
    classification = "ALTA_FORTE";
  } else if (structureLabel === "BAIXA" && s10 < -5e-3) {
    classification = "BAIXA_FORTE";
  } else {
    classification = "INDEFINIDO";
  }
  const direction = classification === "ALTA_FORTE" || classification === "PULLBACK_ALTA" || classification === "REVERSAO_FUNDO" ? "CALL" : classification === "BAIXA_FORTE" || classification === "PULLBACK_BAIXA" || classification === "REVERSAO_TOPO" ? "PUT" : "WAIT";
  const topoDesc = hh ? "topos ascendentes (HH)" : lh ? "topos descendentes (LH)" : "topos equivalentes";
  const fundoDesc = hl ? "fundos ascendentes (HL)" : ll ? "fundos descendentes (LL)" : "fundos equivalentes";
  const explanation = `${topoDesc.charAt(0).toUpperCase()}${topoDesc.slice(1)} e ${fundoDesc}; inclina\xE7\xE3o dos \xFAltimos ${w10} candles ${formatNum(s10 * 100, 1)}% do range e dos \xFAltimos ${w20} candles ${formatNum(s20 * 100, 1)}%; movimento recente (5 candles) ${formatNum(recentMove * 100, 1)}% do range` + (priorBull && classification === "REVERSAO_TOPO" ? "; estrutura anterior de alta perdeu sustenta\xE7\xE3o" : "") + (priorBear && classification === "REVERSAO_FUNDO" ? "; estrutura anterior de baixa perdeu sustenta\xE7\xE3o" : "") + (classification === "PULLBACK_ALTA" || classification === "PULLBACK_BAIXA" ? "; corre\xE7\xE3o contra a tend\xEAncia principal sem quebra estrutural" : "") + (mixedStructure && (classification === "LATERAL" || classification === "INDEFINIDO") ? "; estrutura mista/vol\xE1til (topo e fundo em expans\xE3o sem dire\xE7\xE3o consolidada)" : "") + ".";
  const conflict = mixedStructure && (classification === "LATERAL" || classification === "INDEFINIDO");
  return { classification, label: trendLabelOf(classification), direction, explanation, conflict };
}
function zoneLabelOf(zone, minPrice, maxPrice, isRelativeScale) {
  const mid2 = fmtLevel(zone.mid, minPrice, maxPrice, isRelativeScale);
  return `${zone.kind === "supply" ? "Zona de Supply" : "Zona de Demanda"} (${mid2})`;
}
function detectSupplyDemandZones(candles, minPrice, maxPrice, isRelativeScale, tol) {
  const n = candles.length;
  const raw = [];
  const avgRange2 = candles.slice(-20).reduce((a, c) => a + c.range, 0) / Math.max(1, Math.min(20, n));
  const avgBody = candles.slice(-20).reduce((a, c) => a + c.body, 0) / Math.max(1, Math.min(20, n));
  const isBullC = (c) => c.color === "green" || c.color !== "red" && c.close > c.open;
  const isBearC = (c) => c.color === "red" || c.color !== "green" && c.close < c.open;
  const bodyPct4 = (c) => c.range > 0 ? c.body / c.range : 0;
  for (let start = 1; start < n - 1; start++) {
    for (const len of [1, 2]) {
      const end = start + len - 1;
      const outIdx = end + 1;
      if (outIdx >= n) continue;
      const base = candles.slice(start, end + 1);
      const baseHigh = Math.max(...base.map((c) => c.high));
      const baseLow = Math.min(...base.map((c) => c.low));
      const baseRange = baseHigh - baseLow;
      if (base.some((c) => bodyPct4(c) > (len === 1 ? 0.55 : 0.5))) continue;
      if (baseRange > avgRange2 * (len === 1 ? 1.2 : 1.8)) continue;
      const inC = candles[start - 1];
      const outC = candles[outIdx];
      const inImpulse = bodyPct4(inC) >= 0.45 && (inC.body >= avgBody * 0.85 || inC.range >= avgRange2 * 1.05);
      const outImpulse = bodyPct4(outC) >= 0.45 && (outC.body >= avgBody * 0.85 || outC.range >= avgRange2 * 1);
      if (!inImpulse || !outImpulse) continue;
      const inBull = isBullC(inC);
      const outBull = isBullC(outC);
      let kind = null;
      let patternType = null;
      if (inBull && outBull && outC.close > baseHigh) {
        kind = "demand";
        patternType = "RBR";
      } else if (!inBull && !outBull && outC.close < baseLow) {
        kind = "supply";
        patternType = "DBD";
      } else if (!inBull && outBull && outC.close > baseHigh) {
        kind = "demand";
        patternType = "DBR";
      } else if (inBull && !outBull && outC.close < baseLow) {
        kind = "supply";
        patternType = "RBD";
      }
      if (!kind || !patternType) continue;
      if (start < Math.max(1, n - 45)) continue;
      const mid2 = (baseHigh + baseLow) / 2;
      const duplicate = raw.find((z) => z.kind === kind && Math.abs(z.mid - mid2) <= Math.max(tol * 1.2, baseRange * 0.6) && Math.abs(z.createdIndex - start) <= 3);
      if (duplicate) continue;
      raw.push({ kind, patternType, top: baseHigh, bottom: baseLow, mid: mid2, createdIndex: start, outIndex: outIdx });
    }
  }
  const withStats = [];
  for (const z of raw) {
    let touches = 0;
    let broken = false;
    const zTol = Math.max(tol * 0.35, (z.top - z.bottom) * 0.15);
    for (let i = z.outIndex + 1; i < n; i++) {
      const c = candles[i];
      if (z.kind === "demand" && c.close < z.bottom - zTol) {
        broken = true;
        break;
      }
      if (z.kind === "supply" && c.close > z.top + zTol) {
        broken = true;
        break;
      }
      if (c.low <= z.top + zTol && c.high >= z.bottom - zTol) touches++;
    }
    if (broken) continue;
    if (touches > 4) continue;
    const recency = 0.7 + 0.3 * (z.createdIndex / Math.max(1, n - 1));
    const touchQuality = touches === 0 ? 1.15 : touches === 1 ? 1.3 : touches === 2 ? 1.15 : touches === 3 ? 0.85 : 0.5;
    const impulseQuality = z.patternType === "RBR" || z.patternType === "DBD" ? 1.15 : 1;
    const strength = touchQuality * recency * impulseQuality;
    const base = { kind: z.kind, patternType: z.patternType, top: z.top, bottom: z.bottom, mid: z.mid, createdIndex: z.createdIndex, touches, strength };
    withStats.push({ ...base, label: zoneLabelOf(base, minPrice, maxPrice, isRelativeScale) });
  }
  const supplyZones = withStats.filter((z) => z.kind === "supply").sort((a, b) => b.strength - a.strength).slice(0, 4);
  const demandZones = withStats.filter((z) => z.kind === "demand").sort((a, b) => b.strength - a.strength).slice(0, 4);
  let zoneTouched = null;
  let touchedZone = null;
  const last = candles[n - 1];
  if (last && n >= 4) {
    const candidates = [...supplyZones, ...demandZones].filter((z) => z.createdIndex <= n - 3).sort((a, b) => b.strength - a.strength);
    for (const z of candidates) {
      const zTol = Math.max(tol * 0.5, (z.top - z.bottom) * 0.25);
      if (z.kind === "demand" && last.close < z.bottom - zTol) continue;
      if (z.kind === "supply" && last.close > z.top + zTol) continue;
      if (last.low <= z.top + zTol && last.high >= z.bottom - zTol) {
        zoneTouched = z.kind;
        touchedZone = z;
        break;
      }
    }
  }
  return { supplyZones, demandZones, zoneTouched, touchedZone };
}
var ZONE_CONFIRM_CALL = /bullish engulfing|hammer|martelo|pin bar de alta|inverted hammer|bullish harami|dragonfly|morning star|morning doji|piercing|tweezer bottoms|bullish kicking|matching low|three white soldiers|three inside up|three outside up|bullish belt hold|double hammer|bullish 3 continues|separating line/i;
var ZONE_CONFIRM_PUT = /bearish engulfing|shooting star|pin bar de baixa|hanging man|bearish harami|gravestone|evening star|evening doji|dark cloud|tweezer tops|bearish kicking|three black crows|three inside down|three outside down|advance block|double shooting star|bearish 3 continues|separating line/i;
function confirmZoneSignal(candles, zoneTouched, touchedZone, ctxBase) {
  if (!zoneTouched || !touchedZone) return null;
  const n = candles.length;
  if (n < 2) return null;
  const last = candles[n - 1];
  const prev = candles[n - 2];
  const patternCtx = {
    nearSupport: ctxBase.nearSupport || zoneTouched === "demand",
    nearResistance: ctxBase.nearResistance || zoneTouched === "supply",
    inDemandZone: zoneTouched === "demand",
    inSupplyZone: zoneTouched === "supply",
    trendUp: ctxBase.trendUp,
    trendDown: ctxBase.trendDown,
    demandZoneLabel: zoneTouched === "demand" ? touchedZone.label : null,
    supplyZoneLabel: zoneTouched === "supply" ? touchedZone.label : null
  };
  const matches = detectAllPatterns(candles, patternCtx);
  const desired = zoneTouched === "demand" ? "CALL" : "PUT";
  const confirmRe = desired === "CALL" ? ZONE_CONFIRM_CALL : ZONE_CONFIRM_PUT;
  const bodyPct4 = (c) => c.range > 0 ? c.body / c.range : 0;
  const upperPct3 = (c) => c.range > 0 ? c.upperWick / c.range : 0;
  const lowerPct3 = (c) => c.range > 0 ? c.lowerWick / c.range : 0;
  const isDojiLike = (c) => bodyPct4(c) <= 0.13;
  const doubleDoji = isDojiLike(last) && isDojiLike(prev);
  const doubleHammer = desired === "CALL" ? lowerPct3(last) >= 0.38 && lowerPct3(prev) >= 0.38 && bodyPct4(last) <= 0.4 && bodyPct4(prev) <= 0.4 && Math.abs(last.low - prev.low) <= Math.max(last.range, prev.range) * 0.35 : upperPct3(last) >= 0.38 && upperPct3(prev) >= 0.38 && bodyPct4(last) <= 0.4 && bodyPct4(prev) <= 0.4 && Math.abs(last.high - prev.high) <= Math.max(last.range, prev.range) * 0.35;
  let bestMatch = null;
  for (const m of matches) {
    if (m.direction !== desired) continue;
    if (!m.confirmed) continue;
    if (!confirmRe.test(m.name)) continue;
    if (m.name === "Doji" && !doubleDoji) continue;
    if (!bestMatch || m.score > bestMatch.score) bestMatch = m;
  }
  let patternName = bestMatch?.name ?? "";
  let patternScore = bestMatch?.score ?? 0;
  if (doubleHammer && patternScore < 1.15) {
    patternName = desired === "CALL" ? "Double Hammer" : "Double Shooting Star";
    patternScore = 1.15;
  } else if (doubleDoji && !bestMatch) {
    patternName = "Double Doji";
    patternScore = 1.05;
  }
  if (!patternName || patternScore < 0.85) return null;
  const zoneText = zoneTouched === "supply" ? "Zona de Supply" : "Zona de Demanda";
  const patternLabel = `${patternName} em ${zoneText}`;
  return {
    direction: desired,
    zoneKind: zoneTouched,
    zoneLabel: touchedZone.label,
    pattern: patternName,
    patternLabel,
    score: patternScore,
    explanation: `${patternName} com rejei\xE7\xE3o na ${zoneText} (${touchedZone.label}, ${touchedZone.patternType}) \u2014 revers\xE3o imediata com confirma\xE7\xE3o de Price Action.`
  };
}
function analyzeStructure(candles, visual, options) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  const isRelativeScale = options?.scale !== "axis-estimated";
  if (candles.length < 5) {
    return {
      support: null,
      resistance: null,
      supportLabel: "N/D",
      resistanceLabel: "N/D",
      pivots: [],
      structureLabel: "INDEFINIDO",
      rangeDetected: false,
      isRelativeScale,
      trendClassification: "INDEFINIDO",
      trendProbable: "INDEFINIDO",
      trendExplanation: "Candles insuficientes para classificar tend\xEAncia prov\xE1vel.",
      structureConflict: false,
      supplyZones: [],
      demandZones: [],
      zoneSignal: null,
      zoneTouched: null,
      chartFigures: [],
      result: {
        id: "structure",
        name: "IA 06 \u2014 Estrutura de Mercado",
        role: "HH/HL/LH/LL, BOS/CHoCH, tend\xEAncia prov\xE1vel e zonas de S/R e Supply/Demand",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: 15,
        evidences,
        missing: ["Poucos candles para mapear estrutura de mercado."],
        justification: "Estrutura de mercado n\xE3o confi\xE1vel com menos de 5 candles.",
        meta: { isRelativeScale, structureLabel: "INDEFINIDO", rangeDetected: false, trendClassification: "INDEFINIDO", trendProbable: "INDEFINIDO", structureConflict: false, supplyZones: [], demandZones: [], zoneSignal: null, zoneTouched: null }
      }
    };
  }
  const highsAll = candles.map((c) => c.high);
  const lowsAll = candles.map((c) => c.low);
  const closes = candles.map((c) => c.close);
  const minPrice = Math.min(...lowsAll);
  const maxPrice = Math.max(...highsAll);
  const priceRange = Math.max(1e-4, maxPrice - minPrice);
  const atrSeries = atr(highsAll, lowsAll, closes, 14);
  const atr14 = lastValue(atrSeries);
  const atrTol = atr14 !== null ? atr14 * 0.35 : 0;
  const pctTol = priceRange * 0.012;
  const tol = clamp2(Math.max(pctTol, atrTol), priceRange * 6e-3, priceRange * 0.03);
  const pivots = findPivots2(candles, 2, 2);
  const highs = pivots.filter((p) => p.type === "high");
  const lows = pivots.filter((p) => p.type === "low");
  const lastHigh = highs[highs.length - 1];
  const prevHigh = highs[highs.length - 2];
  const lastLow = lows[lows.length - 1];
  const prevLow = lows[lows.length - 2];
  let bullPoints = 0;
  let bearPoints = 0;
  if (lastHigh && prevHigh) {
    if (lastHigh.price > prevHigh.price + tol * 0.15) {
      bullPoints += 1;
      reasons.push("Higher High (HH) detectado.");
      evidences.push({ label: "Topo", value: "HH (topo mais alto)" });
    } else if (lastHigh.price < prevHigh.price - tol * 0.15) {
      bearPoints += 1;
      reasons.push("Lower High (LH) detectado.");
      evidences.push({ label: "Topo", value: "LH (topo mais baixo)" });
    } else {
      evidences.push({ label: "Topo", value: "Topos equivalentes (range)" });
    }
  } else {
    missing.push("Topos piv\xF4 insuficientes para classificar HH/LH.");
  }
  if (lastLow && prevLow) {
    if (lastLow.price > prevLow.price + tol * 0.15) {
      bullPoints += 1;
      reasons.push("Higher Low (HL) detectado.");
      evidences.push({ label: "Fundo", value: "HL (fundo mais alto)" });
    } else if (lastLow.price < prevLow.price - tol * 0.15) {
      bearPoints += 1;
      reasons.push("Lower Low (LL) detectado.");
      evidences.push({ label: "Fundo", value: "LL (fundo mais baixo)" });
    } else {
      evidences.push({ label: "Fundo", value: "Fundos equivalentes (range)" });
    }
  } else {
    missing.push("Fundos piv\xF4 insuficientes para classificar HL/LL.");
  }
  const rangeInfo = detectRangeStructure(highs, lows, tol);
  const boxRangeDetected = rangeInfo.rangeDetected;
  const structureLabel = classifyStructure(lastHigh, prevHigh, lastLow, prevLow, boxRangeDetected);
  const rangeDetected = boxRangeDetected;
  evidences.push({ label: "Estrutura", value: structureLabel });
  if (rangeDetected) {
    reasons.push(`Range/consolida\xE7\xE3o detectado: ${rangeInfo.detail}`);
    evidences.push({ label: "Range", value: "Sim (caixa lateral)" });
  } else {
    evidences.push({ label: "Range", value: "N\xE3o confirmado" });
    if (structureLabel === "RANGE") {
      reasons.push("Estrutura amb\xEDgua (topos/fundos mistos) sugere range poss\xEDvel, sem caixa lateral confirmada.");
    } else {
      reasons.push(rangeInfo.detail);
    }
  }
  const supportClusters = clusterPivots(lows, tol, "support", candles.length, candles);
  const resistanceClusters = clusterPivots(highs, tol, "resistance", candles.length, candles);
  const current = candles[candles.length - 1];
  const currentClose = current.close;
  const pickBestLevel = (clusters, side) => {
    if (clusters.length === 0) return null;
    const eligible = clusters.filter((c) => side === "below" ? c.price <= currentClose + tol * 0.3 : c.price >= currentClose - tol * 0.3);
    if (eligible.length === 0) return null;
    const scored = eligible.map((c) => {
      const distance = Math.abs(currentClose - c.price);
      const proximity = 1 - clamp2(distance / Math.max(priceRange, 1e-4), 0, 1);
      const recency = candles.length > 1 ? c.lastIndex / Math.max(1, candles.length - 1) : 1;
      const score = c.strength * 0.3 + recency * 0.35 + proximity * 0.35;
      return { c, score, distance };
    });
    scored.sort((a, b) => b.score - a.score || a.distance - b.distance);
    return scored[0]?.c ?? null;
  };
  const bestSupport = pickBestLevel(supportClusters, "below");
  const bestResistance = pickBestLevel(resistanceClusters, "above");
  let support = bestSupport?.price ?? null;
  let resistance = bestResistance?.price ?? null;
  if (support === null || resistance === null) {
    const refSlice = candles.slice(-Math.min(candles.length, 20));
    const fallbackLow = Math.min(...refSlice.map((c) => c.low));
    const fallbackHigh = Math.max(...refSlice.map((c) => c.high));
    const pad = Math.max(tol, priceRange * 0.01);
    if (support === null) support = fallbackLow <= currentClose ? fallbackLow : Math.max(0, Math.min(fallbackLow, currentClose - pad));
    if (resistance === null) resistance = fallbackHigh >= currentClose ? fallbackHigh : Math.min(1, Math.max(fallbackHigh, currentClose + pad));
    if (support >= resistance) {
      support = Math.max(0, Math.min(support, resistance) - pad);
      resistance = Math.min(1, Math.max(support, resistance) + pad);
    }
    reasons.push("N\xEDvel de S/R obtido por fallback estrutural (m\xEDnima/m\xE1xima do range recente) por aus\xEAncia de cluster de piv\xF4s suficiente.");
    evidences.push({ label: "Fallback S/R", value: `Suporte ${fmtLevel(support, minPrice, maxPrice, isRelativeScale)} / Resist\xEAncia ${fmtLevel(resistance, minPrice, maxPrice, isRelativeScale)}` });
  }
  const supportLabel = support !== null ? fmtLevel(support, minPrice, maxPrice, isRelativeScale) : "N/D";
  const resistanceLabel = resistance !== null ? fmtLevel(resistance, minPrice, maxPrice, isRelativeScale) : "N/D";
  if (support !== null) {
    evidences.push({
      label: "Suporte (pivot)",
      value: supportLabel,
      detail: `Toques: ${bestSupport?.touches ?? 1}, for\xE7a: ${formatNum(bestSupport?.strength ?? 0, 2)}, rec\xEAncia: ${bestSupport?.lastIndex ?? 0}/${Math.max(0, candles.length - 1)}`
    });
  }
  if (resistance !== null) {
    evidences.push({
      label: "Resist\xEAncia (pivot)",
      value: resistanceLabel,
      detail: `Toques: ${bestResistance?.touches ?? 1}, for\xE7a: ${formatNum(bestResistance?.strength ?? 0, 2)}, rec\xEAncia: ${bestResistance?.lastIndex ?? 0}/${Math.max(0, candles.length - 1)}`
    });
  }
  if (support === null) missing.push("Suporte n\xE3o identificado com clareza.");
  if (resistance === null) missing.push("Resist\xEAncia n\xE3o identificada com clareza.");
  const lastClosed = candles[candles.length - 1];
  const lastIsForming = lastClosed.possiblyForming;
  const referenceCandles = lastIsForming ? candles.slice(0, -1) : candles;
  const refCandle = referenceCandles[referenceCandles.length - 1];
  const refClose = refCandle?.close;
  const minDisplacement = Math.max(tol * 0.35, atr14 !== null ? atr14 * 0.15 : 0, priceRange * 2e-3);
  if (refClose !== void 0 && refCandle && lastHigh && prevHigh) {
    const displacedAbove = refClose > lastHigh.price + minDisplacement;
    const bodyConfirmed = refCandle.close >= refCandle.open || refClose > lastHigh.price + minDisplacement * 0.5;
    if (displacedAbove && bodyConfirmed && lastLow && prevLow && lastLow.price > prevLow.price) {
      bullPoints += 1.5;
      reasons.push("Break of Structure (BOS) de alta validado: fechamento al\xE9m do topo anterior com deslocamento m\xEDnimo e fundos ascendentes.");
      evidences.push({ label: "BOS", value: "BOS de alta (confirmado por fechamento)" });
    } else if (refClose > lastHigh.price && displacedAbove === false) {
      reasons.push("Rompimento acima do topo anterior sem deslocamento m\xEDnimo suficiente (n\xE3o contado como BOS).");
      evidences.push({ label: "BOS", value: "Rompimento fraco (sem deslocamento m\xEDnimo)" });
    }
  }
  if (refClose !== void 0 && refCandle && lastLow && prevLow) {
    const displacedBelow = refClose < lastLow.price - minDisplacement;
    const bodyConfirmed = refCandle.close <= refCandle.open || refClose < lastLow.price - minDisplacement * 0.5;
    if (displacedBelow && bodyConfirmed && lastHigh && prevHigh && lastHigh.price < prevHigh.price) {
      bearPoints += 1.5;
      reasons.push("Break of Structure (BOS) de baixa validado: fechamento al\xE9m do fundo anterior com deslocamento m\xEDnimo e topos descendentes.");
      evidences.push({ label: "BOS", value: "BOS de baixa (confirmado por fechamento)" });
    } else if (refClose < lastLow.price && displacedBelow === false) {
      reasons.push("Rompimento abaixo do fundo anterior sem deslocamento m\xEDnimo suficiente (n\xE3o contado como BOS).");
      evidences.push({ label: "BOS", value: "Rompimento fraco (sem deslocamento m\xEDnimo)" });
    }
  }
  if (refClose !== void 0 && refCandle && lastHigh && lastLow && prevHigh && prevLow) {
    const wasBull = prevLow.price < lastLow.price && prevHigh.price <= lastHigh.price;
    const wasBear = prevHigh.price > lastHigh.price && prevLow.price >= lastLow.price;
    const brokeDown = refClose < prevLow.price - minDisplacement;
    const brokeUp = refClose > prevHigh.price + minDisplacement;
    if (wasBull && brokeDown) {
      bearPoints += 1.5;
      reasons.push("Change of Character (CHoCH) para baixa: fechamento al\xE9m do fundo estrutural anterior com deslocamento m\xEDnimo.");
      evidences.push({ label: "CHoCH", value: "CHoCH para baixa (confirmado por fechamento)" });
    }
    if (wasBear && brokeUp) {
      bullPoints += 1.5;
      reasons.push("Change of Character (CHoCH) para alta: fechamento al\xE9m do topo estrutural anterior com deslocamento m\xEDnimo.");
      evidences.push({ label: "CHoCH", value: "CHoCH para alta (confirmado por fechamento)" });
    }
    if (wasBull && refClose < prevLow.price && !brokeDown || wasBear && refClose > prevHigh.price && !brokeUp) {
      reasons.push("Poss\xEDvel CHoCH sem deslocamento m\xEDnimo suficiente: tratado como alerta, n\xE3o confirma\xE7\xE3o.");
    }
  }
  if (referenceCandles.length >= 3 && lastHigh) {
    const c = referenceCandles[referenceCandles.length - 1];
    const p = referenceCandles[referenceCandles.length - 2];
    if (p.high > lastHigh.price + minDisplacement * 0.3 && c.close < lastHigh.price) {
      bearPoints += 0.8;
      reasons.push("Poss\xEDvel falso rompimento acima da resist\xEAncia (fechou de volta abaixo).");
      evidences.push({ label: "Falso rompimento", value: "Acima da resist\xEAncia" });
    }
  }
  if (referenceCandles.length >= 3 && lastLow) {
    const c = referenceCandles[referenceCandles.length - 1];
    const p = referenceCandles[referenceCandles.length - 2];
    if (p.low < lastLow.price - minDisplacement * 0.3 && c.close > lastLow.price) {
      bullPoints += 0.8;
      reasons.push("Poss\xEDvel falso rompimento abaixo do suporte (fechou de volta acima).");
      evidences.push({ label: "Falso rompimento", value: "Abaixo do suporte" });
    }
  }
  const retestTolerance = Math.max(tol * 0.9, priceRange * 0.01);
  const scoreRetest = (level, side) => {
    const idx = referenceCandles.length - 1;
    if (idx < 1) return null;
    const c = referenceCandles[idx];
    const prevC = referenceCandles[idx - 1];
    const touched = Math.min(Math.abs(c.low - level), Math.abs(c.high - level), Math.abs(c.close - level)) <= retestTolerance || c.low <= level + retestTolerance && c.high >= level - retestTolerance;
    if (!touched) return null;
    const rejection = side === "support" ? c.lowerWick > c.body * 0.6 && c.close >= level - retestTolerance * 0.5 : c.upperWick > c.body * 0.6 && c.close <= level + retestTolerance * 0.5;
    const confirmation = side === "support" ? c.close > c.open && c.close >= prevC.close : c.close < c.open && c.close <= prevC.close;
    const closeBackInside = side === "support" ? c.close > level : c.close < level;
    let quality = 0;
    if (touched) quality += 35;
    if (rejection) quality += 35;
    if (confirmation) quality += 20;
    if (closeBackInside) quality += 10;
    quality = clamp2(quality, 0, 100);
    const grade = quality >= 75 ? "A" : quality >= 55 ? "B" : "C";
    return { quality, grade, touched, rejection, confirmation, closeBackInside };
  };
  if (support !== null) {
    const r = scoreRetest(support, "support");
    if (r) {
      evidences.push({ label: "Reteste de suporte", value: `Qualidade ${r.quality}/100 (${r.grade})`, detail: `toque=${r.touched ? "sim" : "n\xE3o"} | rejei\xE7\xE3o=${r.rejection ? "sim" : "n\xE3o"} | confirma\xE7\xE3o=${r.confirmation ? "sim" : "n\xE3o"}` });
      if (r.quality >= 70) {
        bullPoints += 0.8;
        reasons.push("Reteste de suporte v\xE1lido (toque + rejei\xE7\xE3o + confirma\xE7\xE3o).");
      } else if (r.quality >= 50) {
        bullPoints += 0.35;
        reasons.push("Reteste de suporte moderado (confirma\xE7\xE3o parcial).");
      } else {
        reasons.push("Reteste de suporte fraco (sem confirma\xE7\xE3o suficiente) \u2014 peso reduzido.");
      }
    } else {
      const dist = Math.abs(currentClose - support) / Math.max(priceRange, 1e-4);
      if (dist < 0.03) {
        reasons.push("Pre\xE7o pr\xF3ximo ao suporte (poss\xEDvel regi\xE3o de rea\xE7\xE3o), sem reteste confirmado.");
        evidences.push({ label: "Proximidade do suporte", value: `${formatNum(dist * 100, 2)}% do range` });
      }
    }
  }
  if (resistance !== null) {
    const r = scoreRetest(resistance, "resistance");
    if (r) {
      evidences.push({ label: "Reteste de resist\xEAncia", value: `Qualidade ${r.quality}/100 (${r.grade})`, detail: `toque=${r.touched ? "sim" : "n\xE3o"} | rejei\xE7\xE3o=${r.rejection ? "sim" : "n\xE3o"} | confirma\xE7\xE3o=${r.confirmation ? "sim" : "n\xE3o"}` });
      if (r.quality >= 70) {
        bearPoints += 0.8;
        reasons.push("Reteste de resist\xEAncia v\xE1lido (toque + rejei\xE7\xE3o + confirma\xE7\xE3o).");
      } else if (r.quality >= 50) {
        bearPoints += 0.35;
        reasons.push("Reteste de resist\xEAncia moderado (confirma\xE7\xE3o parcial).");
      } else {
        reasons.push("Reteste de resist\xEAncia fraco (sem confirma\xE7\xE3o suficiente) \u2014 peso reduzido.");
      }
    } else {
      const dist = Math.abs(currentClose - resistance) / Math.max(priceRange, 1e-4);
      if (dist < 0.03) {
        reasons.push("Pre\xE7o pr\xF3ximo \xE0 resist\xEAncia (poss\xEDvel regi\xE3o de rea\xE7\xE3o), sem reteste confirmado.");
        evidences.push({ label: "Proximidade da resist\xEAncia", value: `${formatNum(dist * 100, 2)}% do range` });
      }
    }
  }
  if (lastIsForming) {
    reasons.push("\xDAltimo candle possivelmente em forma\xE7\xE3o: rompimentos n\xE3o foram tratados como confirma\xE7\xE3o definitiva.");
    missing.push("Confirma\xE7\xE3o do candle atual (poss\xEDvel candle em forma\xE7\xE3o).");
  }
  let mtfConflict = "unknown";
  if (options?.higherTFBias && options.higherTFBias !== "WAIT") {
    const localBias = bullPoints > bearPoints + 0.5 ? "CALL" : bearPoints > bullPoints + 0.5 ? "PUT" : "WAIT";
    if (localBias === "WAIT") {
      mtfConflict = "unknown";
      reasons.push(`MTF: vi\xE9s local indefinido vs ${options.higherTFBias} (${options.higherTFStructureLabel ?? "TF maior"}).`);
    } else if (localBias === options.higherTFBias) {
      mtfConflict = "aligned";
      bullPoints += localBias === "CALL" ? 0.3 : 0;
      bearPoints += localBias === "PUT" ? 0.3 : 0;
      reasons.push(`MTF alinhado: estrutura local e ${options.higherTFStructureLabel ?? "TF maior"} concordam (${options.higherTFBias}).`);
    } else {
      mtfConflict = "conflict";
      reasons.push(`Conflito MTF: estrutura local (${localBias}) diverge do ${options.higherTFStructureLabel ?? "TF maior"} (${options.higherTFBias}).`);
      evidences.push({ label: "Conflito MTF", value: `Local ${localBias} x TF maior ${options.higherTFBias}` });
      missing.push("Conflito multi-timeframe estrutural (M1 vs M5/maior) sem resolu\xE7\xE3o.");
    }
  } else {
    evidences.push({ label: "MTF estrutural", value: "N\xE3o dispon\xEDvel (an\xE1lise em timeframe \xFAnico)" });
  }
  if (visual) {
    const va = visual.emaAlignment;
    const vb = visual.bollingerVisual;
    const recognized = visual.indicators.filter((i) => i.status !== "NAO_IDENTIFICADO").length;
    evidences.push({ label: "Contexto visual de indicadores", value: `${recognized} indicador(es) reconhecido(s)` });
    if (va.priceAboveEma20 === true && va.priceAboveEma50 === true) {
      reasons.push("Visual: pre\xE7o sustentado acima das EMAs (contexto estrutural comprador).");
      bullPoints += 0.2;
    } else if (va.priceAboveEma20 === false && va.priceAboveEma50 === false) {
      reasons.push("Visual: pre\xE7o sustentado abaixo das EMAs (contexto estrutural vendedor).");
      bearPoints += 0.2;
    }
    if (vb.rejectionLower) {
      reasons.push("Visual: rejei\xE7\xE3o na banda inferior refor\xE7a zona de suporte/rea\xE7\xE3o.");
      bullPoints += 0.2;
    }
    if (vb.rejectionUpper) {
      reasons.push("Visual: rejei\xE7\xE3o na banda superior refor\xE7a zona de resist\xEAncia/rea\xE7\xE3o.");
      bearPoints += 0.2;
    }
  }
  const trendInfo = classifyTrendProbable(candles, highs, lows, structureLabel, rangeDetected, tol, priceRange);
  const zoneInfo = detectSupplyDemandZones(candles, minPrice, maxPrice, isRelativeScale, tol);
  const chartFigures = detectChartPatterns(candles);
  const lastRef = candles[candles.length - 1];
  const nearSupForPatterns = support !== null && (lastRef.low <= support + tol || Math.abs(lastRef.close - support) <= tol * 1.5);
  const nearResForPatterns = resistance !== null && (lastRef.high >= resistance - tol || Math.abs(lastRef.close - resistance) <= tol * 1.5);
  const zoneSignal = confirmZoneSignal(candles, zoneInfo.zoneTouched, zoneInfo.touchedZone, {
    nearSupport: nearSupForPatterns,
    nearResistance: nearResForPatterns,
    trendUp: trendInfo.classification === "ALTA_FORTE" || trendInfo.classification === "PULLBACK_ALTA",
    trendDown: trendInfo.classification === "BAIXA_FORTE" || trendInfo.classification === "PULLBACK_BAIXA"
  });
  evidences.push({ label: "Tend\xEAncia prov\xE1vel", value: `${trendInfo.label} (${trendInfo.classification})`, detail: trendInfo.explanation });
  reasons.push(`Tend\xEAncia prov\xE1vel: ${trendInfo.label}. ${trendInfo.explanation}`);
  switch (trendInfo.classification) {
    case "ALTA_FORTE":
      bullPoints += 1.2;
      break;
    case "BAIXA_FORTE":
      bearPoints += 1.2;
      break;
    case "REVERSAO_FUNDO":
      bullPoints += 1.3;
      break;
    case "REVERSAO_TOPO":
      bearPoints += 1.3;
      break;
    case "PULLBACK_ALTA":
      bullPoints += 0.6;
      break;
    case "PULLBACK_BAIXA":
      bearPoints += 0.6;
      break;
    default:
      break;
  }
  if (zoneInfo.demandZones.length > 0) {
    evidences.push({ label: "Zonas de Demanda", value: zoneInfo.demandZones.slice(0, 3).map((z) => `${z.label} [${z.patternType}, ${z.touches} toque(s)]`).join(" | ") });
  }
  if (zoneInfo.supplyZones.length > 0) {
    evidences.push({ label: "Zonas de Supply", value: zoneInfo.supplyZones.slice(0, 3).map((z) => `${z.label} [${z.patternType}, ${z.touches} toque(s)]`).join(" | ") });
  }
  if (zoneSignal) {
    if (zoneSignal.direction === "CALL") bullPoints += 1.9;
    else bearPoints += 1.9;
    reasons.push(`Sinal de revers\xE3o imediata: ${zoneSignal.explanation}`);
    evidences.push({ label: "Gatilho em zona S/D", value: `${zoneSignal.patternLabel} \u2192 ${zoneSignal.direction} (score ${formatNum(zoneSignal.score, 2)})`, detail: zoneSignal.zoneLabel });
  } else if (zoneInfo.zoneTouched) {
    reasons.push(`Pre\xE7o tocou ${zoneInfo.zoneTouched === "supply" ? "Zona de Supply" : "Zona de Demanda"} sem padr\xE3o de confirma\xE7\xE3o suficiente (aguardar candle de confirma\xE7\xE3o).`);
    evidences.push({ label: "Toque em zona S/D", value: `${zoneInfo.zoneTouched === "supply" ? "Supply" : "Demanda"} (sem confirma\xE7\xE3o)` });
  }
  const trendExplanation = `${trendInfo.explanation}` + (zoneInfo.demandZones[0] ? ` Demanda de refer\xEAncia: ${zoneInfo.demandZones[0].label}.` : "") + (zoneInfo.supplyZones[0] ? ` Supply de refer\xEAncia: ${zoneInfo.supplyZones[0].label}.` : "");
  if (chartFigures.length > 0) {
    reasons.push(`Figuras gr\xE1ficas: ${summarizeChartFigures(chartFigures).join("; ")}.`);
    evidences.push({ label: "Figuras gr\xE1ficas", value: chartFigures.map((f) => `${f.name} (${f.direction}, ${f.status})`).join(" | ") });
    if (!rangeDetected) {
      for (const fig of chartFigures) {
        const weight = fig.confirmed ? 0.45 : 0.18;
        if (fig.direction === "CALL") bullPoints += weight;
        else bearPoints += weight;
      }
      const aligned = chartFigures.find((f) => f.confirmed && f.direction === "CALL");
      if (aligned && (zoneSignal?.direction === "CALL" || trendInfo.classification === "ALTA_FORTE" || trendInfo.classification === "PULLBACK_ALTA")) bullPoints += 0.25;
      const alignedBear = chartFigures.find((f) => f.confirmed && f.direction === "PUT");
      if (alignedBear && (zoneSignal?.direction === "PUT" || trendInfo.classification === "BAIXA_FORTE" || trendInfo.classification === "PULLBACK_BAIXA")) bearPoints += 0.25;
    }
  }
  if (rangeDetected) {
    reasons.push("Estrutura em RANGE: vi\xE9s direcional reduzido; priorizar limites da caixa e confirma\xE7\xE3o.");
  }
  const diff = Math.abs(bullPoints - bearPoints);
  let direction = "WAIT";
  if (zoneSignal) {
    direction = zoneSignal.direction;
    reasons.push(`Dire\xE7\xE3o definida pelo gatilho de zona: ${zoneSignal.direction} (${zoneSignal.patternLabel}).`);
  } else if (rangeDetected && diff < 1.2 && trendInfo.classification !== "REVERSAO_FUNDO" && trendInfo.classification !== "REVERSAO_TOPO") {
    direction = "WAIT";
    reasons.push("Range detectado sem rompimento confirmado: aguardar rea\xE7\xE3o em suporte/resist\xEAncia.");
  } else if (diff < 0.8) {
    direction = "WAIT";
    reasons.push("Estrutura sem vi\xE9s direcional claro.");
  } else if (bullPoints > bearPoints) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  const dataQuality = clamp2(Math.round((pivots.length >= 6 ? 90 : pivots.length >= 4 ? 72 : 48) - missing.length * 5 + (bestSupport && bestResistance ? 4 : 0)), 0, 100);
  const technicalConfidence = clamp2(Math.round(44 + diff * 12 + (dataQuality - 50) * 0.15 - (rangeDetected ? 6 : 0) - (mtfConflict === "conflict" ? 8 : 0)), 0, 92);
  const hasEnoughStructure = candles.length >= 5 && (pivots.length >= 3 || candles.length >= 8);
  return {
    support,
    resistance,
    supportLabel,
    resistanceLabel,
    pivots,
    structureLabel,
    rangeDetected,
    isRelativeScale,
    trendClassification: trendInfo.classification,
    trendProbable: trendInfo.label,
    trendExplanation,
    structureConflict: trendInfo.conflict,
    supplyZones: zoneInfo.supplyZones,
    demandZones: zoneInfo.demandZones,
    zoneSignal,
    zoneTouched: zoneInfo.zoneTouched,
    chartFigures,
    result: {
      id: "structure",
      name: "IA 06 \u2014 Estrutura de Mercado",
      role: "Piv\xF4s, HH/HL/LH/LL, BOS/CHoCH, tend\xEAncia prov\xE1vel e zonas de S/R e Supply/Demand",
      status: hasEnoughStructure ? "ok" : "blocked",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        bullPoints,
        bearPoints,
        pivotCount: pivots.length,
        support,
        resistance,
        supportLabel,
        resistanceLabel,
        isRelativeScale,
        structureLabel,
        rangeDetected,
        minDisplacement,
        atr14,
        tolerance: tol,
        mtfConflict,
        higherTFBias: options?.higherTFBias ?? null,
        supportCluster: bestSupport ? { touches: bestSupport.touches, strength: bestSupport.strength, lastIndex: bestSupport.lastIndex } : null,
        resistanceCluster: bestResistance ? { touches: bestResistance.touches, strength: bestResistance.strength, lastIndex: bestResistance.lastIndex } : null,
        visualContext: visual?.emaAlignment ?? null,
        trendClassification: trendInfo.classification,
        trendProbable: trendInfo.label,
        trendExplanation,
        structureConflict: trendInfo.conflict,
        supplyZones: zoneInfo.supplyZones,
        demandZones: zoneInfo.demandZones,
        zoneSignal,
        zoneTouched: zoneInfo.zoneTouched,
        lastCandleZoneTouch: !!zoneInfo.zoneTouched,
        chartFigures,
        chartFiguresSummary: summarizeChartFigures(chartFigures)
      }
    }
  };
}

// src/lib/multiEngine/sharedContext.ts
function resolveForming(all, extraction) {
  const n = all.length;
  if (n === 0) return { position: null, candle: null };
  const meta = extraction.visionMeta;
  if (meta?.formingCandleDetected) {
    const idx = meta.formingCandleIndex ?? meta.chronology?.currentCandleIndex ?? null;
    if (typeof idx === "number" && Number.isFinite(idx)) {
      let pos = all.findIndex((c) => c.index === idx);
      if (pos < 0 && idx >= 0 && idx < n) pos = Math.floor(idx);
      if (pos >= 0) return { position: pos, candle: all[pos] };
    }
  }
  const last = all[n - 1];
  if (last && last.possiblyForming) return { position: n - 1, candle: last };
  return { position: null, candle: null };
}
function computeBaseDataQuality(input) {
  const { extraction, closedCount, pixelMetrics } = input;
  let q = Number.isFinite(extraction.qualityScore) ? extraction.qualityScore : 40;
  if (!extraction.ok) q = Math.min(q, 35);
  if (closedCount < CONFIG.minCandlesForAnalysis) q = Math.min(q, 20);
  else if (closedCount < 10) q -= 10;
  else if (closedCount < 20) q -= 4;
  if (pixelMetrics) {
    if (pixelMetrics.sharpnessScore < 12) q -= 10;
    else if (pixelMetrics.sharpnessScore < 25) q -= 4;
    if (pixelMetrics.noiseScore > 80) q -= 10;
    else if (pixelMetrics.noiseScore > 58) q -= 5;
    if (pixelMetrics.contrast < 10) q -= 6;
  }
  if (extraction.timeframe === "UNKNOWN") q -= 4;
  return Math.round(Math.max(0, Math.min(100, q)));
}
function buildSharedContext(input) {
  const extraction = input.extraction;
  const allCandles = Array.isArray(input.candles) && input.candles.length > 0 ? input.candles : Array.isArray(extraction.candles) ? extraction.candles : [];
  const { position, candle } = resolveForming(allCandles, extraction);
  const closed = position === null ? allCandles : allCandles.filter((_, i) => i !== position);
  const candles = closed.slice();
  const lastClosed = candles.length > 0 ? candles[candles.length - 1] : null;
  const timeframe = extraction.timeframe ?? "UNKNOWN";
  const visual = input.visualRecognition ?? null;
  const pixelMetrics = extraction.imageQualityMetrics ?? null;
  const notes = [];
  const rawVolumes = input.realVolumes;
  let volumes = null;
  let realVolumesProvided = false;
  if (Array.isArray(rawVolumes) && rawVolumes.length === allCandles.length && rawVolumes.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)) {
    realVolumesProvided = true;
    volumes = position === null ? rawVolumes.slice() : rawVolumes.filter((_, i) => i !== position);
    notes.push("Volume real fornecido pela fonte (alinhado aos candles fechados).");
  } else if (Array.isArray(rawVolumes) && rawVolumes.length > 0) {
    notes.push("Volume real ignorado: quantidade/valores n\xE3o correspondem aos candles extra\xEDdos.");
  } else {
    notes.push("Volume real n\xE3o fornecido: motor de volume n\xE3o estima volume a partir de range (proxy n\xE3o \xE9 usado como volume real).");
  }
  const derived = buildDerivedSeriesCache(candles);
  const enoughForLegacy = candles.length >= CONFIG.minCandlesForAnalysis;
  const safeLegacy = (label, fallback, fn) => {
    try {
      return fn();
    } catch (err) {
      notes.push(`M\xF3dulo legado ${label} falhou no contexto compartilhado: ${err instanceof Error ? err.message : String(err)}`);
      return fallback;
    }
  };
  const regime = enoughForLegacy ? safeLegacy("regime", null, () => analyzeRegime(candles, { timeframe })) : null;
  const regimeMeta = regime?.result?.meta ?? {};
  const regimeContext = {
    timeframe,
    regimeLabel: String(regimeMeta?.regimeLabel ?? ""),
    regimeAvoid: !!regimeMeta?.avoid,
    regimeChopStrong: !!regimeMeta?.chopStrong,
    adx14: typeof regimeMeta?.adx14 === "number" ? regimeMeta.adx14 : null,
    atrPct: typeof regimeMeta?.atrPct === "number" ? regimeMeta.atrPct : null
  };
  const advanced = enoughForLegacy ? safeLegacy("estrutura avan\xE7ada", null, () => analyzeAdvancedStructure(candles)) : null;
  const divergence = enoughForLegacy ? safeLegacy("diverg\xEAncias", null, () => analyzeDivergences(candles)) : null;
  const trend = enoughForLegacy ? safeLegacy("tend\xEAncia", null, () => analyzeTrend(candles, visual, regimeContext)) : null;
  const structure = enoughForLegacy ? safeLegacy("estrutura", null, () => analyzeStructure(candles, visual, { scale: extraction.scale, timeframe })) : null;
  const last = lastClosed;
  const avgRange2 = candles.length > 0 ? candles.slice(-14).reduce((acc, c) => acc + c.range, 0) / Math.min(14, candles.length) : 1e-4;
  const atr2 = avgRange2 > 0 ? avgRange2 : 1e-4;
  let encyclopedia = [];
  if (candles.length >= 1) {
    const nearSupport = !!(advanced?.nearestSupport && last && Math.abs(last.low - advanced.nearestSupport.price) <= atr2 * 1.1);
    const nearResistance = !!(advanced?.nearestResistance && last && Math.abs(advanced.nearestResistance.price - last.high) <= atr2 * 1.1);
    const inDemandZone = !!advanced?.supplyDemand?.some((z) => z.kind === "demand" && last && last.close >= z.bottom && last.close <= z.top);
    const inSupplyZone = !!advanced?.supplyDemand?.some((z) => z.kind === "supply" && last && last.close >= z.bottom && last.close <= z.top);
    encyclopedia = safeLegacy("enciclop\xE9dia de candles", [], () => detectEncyclopediaPatterns(candles, {
      nearSupport,
      nearResistance,
      inDemandZone,
      inSupplyZone,
      trendUp: advanced?.trend === "ALTA",
      trendDown: advanced?.trend === "BAIXA"
    }));
  }
  const baseDataQuality = computeBaseDataQuality({
    extraction,
    closedCount: candles.length,
    pixelMetrics,
    volumeProvided: volumes !== null
  });
  return {
    analysisTime: input.analysisTime ?? /* @__PURE__ */ new Date(),
    timeframe,
    extraction,
    visualRecognition: visual,
    legacyResult: input.legacyResult ?? null,
    allCandles,
    candles,
    formingCandle: candle,
    formingPosition: position,
    lastClosed,
    closedCount: candles.length,
    pixelMetrics,
    volumes,
    realVolumesProvided,
    volumesNotes: uniqStrings(notes, 10),
    derived,
    advanced,
    divergence,
    encyclopedia,
    regime,
    trend,
    structure,
    baseDataQuality,
    averageRange: round(avgRange2, 8)
  };
}

// src/lib/multiEngine/candlestickEngine.ts
function biasOfDirection(dir) {
  if (dir === "CALL") return "bullish";
  if (dir === "PUT") return "bearish";
  return "neutral";
}
function mapCategory(category) {
  return category;
}
function analyzeCandlesticksEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const usedData = ["candles fechados", "regras geom\xE9tricas (101 padr\xF5es)", "contexto de estrutura/S-R"];
  const limitations = [
    "Detec\xE7\xE3o geom\xE9trica por regras sobre candles extra\xEDdos por pixel; n\xE3o h\xE1 OCR nem feed da corretora.",
    "Score/confiabilidade s\xE3o heur\xEDsticos internos e N\xC3O representam probabilidade de acerto.",
    "Candle atual em forma\xE7\xE3o \xE9 exclu\xEDdo da decis\xE3o; padr\xF5es que dependem dele ficam provis\xF3rios."
  ];
  if (candles.length < CONFIG.minCandlesForAnalysis) {
    const data2 = {
      findings: [],
      totalDetected: 0,
      confirmedCount: 0,
      provisionalCount: 0,
      netDirection: "no_edge",
      netScore: 0,
      correlatedWarning: "Candles fechados insuficientes para leitura de candlesticks.",
      usedCandleCount: candles.length
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados: padr\xF5es n\xE3o s\xE3o avaliados."],
      warnings: ["S\xE9rie fechada insuficiente para o motor de candlesticks."],
      evidence: []
    };
    return engineResult("candlesticks", startedAt, output2);
  }
  const matches = ctx.encyclopedia;
  const advanced = ctx.advanced;
  const last = candles[candles.length - 1];
  const atr2 = Math.max(ctx.averageRange, 1e-4);
  const nearSupport = !!(advanced?.nearestSupport && Math.abs(last.low - advanced.nearestSupport.price) <= atr2 * 1.1);
  const nearResistance = !!(advanced?.nearestResistance && Math.abs(last.high - advanced.nearestResistance.price) <= atr2 * 1.1);
  const inSupply = !!advanced?.supplyDemand.some((z) => z.kind === "supply" && last.close >= z.bottom && last.close <= z.top);
  const inDemand = !!advanced?.supplyDemand.some((z) => z.kind === "demand" && last.close >= z.bottom && last.close <= z.top);
  const trendLabel = advanced?.trend ?? "LATERAL";
  const findings = [];
  for (const m of matches) {
    const count = Math.max(1, Math.min(m.candleCount, candles.length));
    const start = candles.length - count;
    const candleIndexes = candles.slice(start).map((c) => c.index);
    const patternType = mapCategory(m.category);
    const provisional2 = !m.confirmed;
    const patternLimitations = ["Regra geom\xE9trica determin\xEDstica; confiabilidade interna n\xE3o \xE9 probabilidade."];
    if (provisional2) patternLimitations.push("Padr\xE3o provis\xF3rio: aguarda confirma\xE7\xE3o em candle fechado posterior.");
    if (m.candleCount > 1) patternLimitations.push(`Envolve ${m.candleCount} candles; parte do desenho pode incluir o candle mais recente fechado.`);
    findings.push({
      id: m.id,
      patternName: m.name,
      patternNamePt: m.namePt,
      patternType,
      direction: m.direction,
      directionBias: biasOfDirection(m.direction),
      candleIndexes,
      candleCount: m.candleCount,
      context: `Contexto: tend\xEAncia estrutural ${trendLabel}; ${provisional2 ? "sem confirma\xE7\xE3o" : "confirmado por fechamento"}${nearSupport ? "; pr\xF3ximo ao suporte" : ""}${nearResistance ? "; pr\xF3ximo \xE0 resist\xEAncia" : ""}.`,
      geometricEvidence: m.detail,
      confirmationStatus: provisional2 ? "provisional" : "confirmed",
      invalidationConditions: m.invalidation || "Fechamento que contrarie a dire\xE7\xE3o do padr\xE3o invalida a leitura.",
      strengthScore: round(m.strength, 3),
      qualityTier: m.quality,
      score: round(m.score, 2),
      reliabilityInternal: round(m.reliability, 1),
      limitations: patternLimitations,
      location: { nearSupport, nearResistance, inSupplyZone: inSupply, inDemandZone: inDemand }
    });
  }
  findings.sort((a, b) => b.score - a.score);
  const capped = findings.slice(0, CONFIG.maxFindings);
  const confirmed = capped.filter((f) => f.confirmationStatus === "confirmed").length;
  const provisional = capped.length - confirmed;
  const directional = capped.filter((f) => f.directionBias === "bullish" || f.directionBias === "bearish");
  let signedSum = 0;
  for (const f of directional) signedSum += (f.directionBias === "bullish" ? 1 : -1) * f.strengthScore;
  const directionalCount = directional.length;
  const netScore = directionalCount === 0 ? 0 : Math.round(clamp(signedSum / Math.max(1, directionalCount) * 60 * Math.min(1, 0.45 + directionalCount * 0.18) + (confirmed > 0 ? Math.sign(signedSum) * Math.min(12, confirmed * 4) : 0), -100, 100));
  const netDirection = netScore > 12 ? "bullish" : netScore < -12 ? "bearish" : "neutral";
  const overlapping = capped.filter((f) => f.candleIndexes.includes(last.index)).length;
  const correlatedWarning = overlapping > 1 ? `${overlapping} padr\xF5es compartilham o mesmo candle/regi\xE3o recente; s\xE3o evid\xEAncias correlacionadas e n\xE3o devem ser somadas como confirma\xE7\xF5es independentes.` : capped.length === 0 ? "Nenhum padr\xE3o catalogado detectado nos candles fechados recentes." : "Sem sobreposi\xE7\xE3o relevante de padr\xF5es no mesmo candle.";
  const data = {
    findings: capped,
    totalDetected: matches.length,
    confirmedCount: confirmed,
    provisionalCount: provisional,
    netDirection,
    netScore,
    correlatedWarning,
    usedCandleCount: candles.length
  };
  const top = capped.slice(0, 4);
  const evidence = [
    { label: "Padr\xF5es detectados", value: `${capped.length} (${confirmed} confirmados, ${provisional} provis\xF3rios)` },
    { label: "Saldo direcional (interno)", value: `${netScore > 0 ? "+" : ""}${netScore}` },
    ...top.map((f) => ({ label: f.patternNamePt, value: `${f.direction} \xB7 for\xE7a ${f.strengthScore.toFixed(2)} \xB7 ${f.confirmationStatus}` }))
  ];
  const avgReliability = capped.length > 0 ? capped.reduce((a, f) => a + f.reliabilityInternal, 0) / capped.length : 0;
  const confidence = capped.length === 0 ? 30 : clamp(round(avgReliability * 0.55 + Math.min(28, capped.length * 5) + confirmed * 3 - provisional * 2, 0), 0, 86);
  const hasData = capped.length > 0;
  const output = {
    status: hasData ? provisional > 0 ? "partial" : "success" : "partial",
    data,
    bias: hasData ? netDirection : "neutral",
    biasScore: hasData ? netScore : 0,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings: uniqStrings([
      ...provisional > 0 ? ["H\xE1 padr\xF5es provis\xF3rios; confirma\xE7\xE3o depende do pr\xF3ximo fechamento."] : [],
      ...overlapping > 2 ? [correlatedWarning] : []
    ], 6),
    evidence
  };
  return engineResult("candlesticks", startedAt, output);
}

// src/lib/multiEngine/trendEngine.ts
function shortTermTrend(ctx) {
  const closes = ctx.derived.closes;
  const n = closes.length;
  if (n < 5) return "INDEFINIDA";
  const look = Math.min(10, n - 1);
  const change = closes[n - 1] - closes[n - 1 - look];
  const moveR = ctx.averageRange > 0 ? change / ctx.averageRange : 0;
  if (moveR > 0.8) return "ALTA";
  if (moveR < -0.8) return "BAIXA";
  return "LATERAL";
}
function combineTrend(structure, legacyDir, legacyLabel) {
  if (structure === "ALTA" || structure === "BAIXA") return structure;
  const label = legacyLabel.toLowerCase();
  const saysUp = /alta/.test(label) && !/lateral/.test(label);
  const saysDown = /baixa/.test(label) && !/lateral/.test(label);
  if (legacyDir === "CALL" && saysUp) return "ALTA";
  if (legacyDir === "PUT" && saysDown) return "BAIXA";
  return "LATERAL";
}
function analyzeTrendEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const limitations = [
    "Tend\xEAncia/regime calculados sobre candles fechados em escala de pixel normalizada; sem eixo de pre\xE7o calibrado por OCR.",
    "For\xE7a e score s\xE3o heur\xEDsticos internos, n\xE3o probabilidades.",
    "Regime lateral/chop reduz a confian\xE7a direcional por desenho."
  ];
  const usedData = ["candles fechados", "estrutura avan\xE7ada (swings/BOS/CHoCH)", "regime (ADX/ATR/ER)", "tend\xEAncia legada (EMA/slope)"];
  if (candles.length < CONFIG.minCandlesForAnalysis || !ctx.regime || !ctx.trend || !ctx.advanced) {
    const data2 = {
      dominantTrend: "INDEFINIDA",
      recentTrend: "INDEFINIDA",
      marketRegime: "INDISPON\xCDVEL",
      regimeLabel: "Dados insuficientes",
      regimeAvoid: false,
      regimeChopStrong: false,
      trendStrength: 0,
      structureTrend: "LATERAL",
      structureScore: 0,
      legacyTrendLabel: "N/D",
      legacyTrendDirection: "WAIT",
      marketCondition: "RANGE",
      adx14: null,
      atrPct: null,
      swings: [],
      bos: [],
      choch: [],
      regimeReasons: [],
      summary: "Candles fechados insuficientes para classificar tend\xEAncia/regime."
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados: tend\xEAncia/regime indispon\xEDveis."],
      warnings: ["S\xE9rie fechada insuficiente para tend\xEAncia/regime."],
      evidence: []
    };
    return engineResult("trendRegime", startedAt, output2);
  }
  const adv = ctx.advanced;
  const trendRes = ctx.trend;
  const regimeRes = ctx.regime;
  const trendMeta = trendRes.result.meta ?? {};
  const regimeMeta = regimeRes.result.meta ?? {};
  const legacyTrendLabel = String(trendMeta.trendLabel ?? trendRes.result.justification ?? "N/D");
  const legacyTrendDirection = trendRes.result.direction;
  const regimeLabel = String(regimeMeta.regimeLabel ?? regimeRes.result.justification ?? "Regime n\xE3o classificado");
  const regimeAvoid = !!regimeMeta.avoid || /evitar|bloque|lateral|chop/i.test(regimeLabel);
  const regimeChopStrong = !!regimeMeta.chopStrong || /chop|lateral/i.test(regimeLabel);
  const dominantTrend = combineTrend(adv.trend, legacyTrendDirection, legacyTrendLabel);
  const recentTrend = shortTermTrend(ctx);
  const adx14 = typeof regimeMeta.adx14 === "number" ? regimeMeta.adx14 : regimeRes.adx14 ?? null;
  const atrPct = typeof regimeMeta.atrPct === "number" ? regimeMeta.atrPct : null;
  const marketCondition = String(trendMeta.marketCondition ?? "RANGE");
  const legacySigned = signedFromDirection(legacyTrendDirection, clamp(trendRes.result.technicalConfidence / 100, 0, 1));
  const structureNorm = clamp(adv.score / 2.5, -1, 1);
  let biasScore = (structureNorm * 0.7 + legacySigned * 0.3) * 100;
  if (regimeChopStrong) biasScore *= 0.45;
  else if (adx14 !== null && adx14 < 18) biasScore *= 0.65;
  biasScore = Math.round(clamp(biasScore, -100, 100));
  const bias = biasScore >= 15 ? "bullish" : biasScore <= -15 ? "bearish" : "neutral";
  const trendStrength = Math.round(clamp(
    (adv.trendStrength * 0.65 + clamp(trendRes.result.technicalConfidence / 100, 0, 1) * 0.35) * 100 * (regimeChopStrong ? 0.6 : 1),
    0,
    100
  ));
  const swings = (adv.swings || []).slice(-12).map((s) => ({
    index: s.index,
    price: round(s.price, 8),
    type: s.type,
    label: s.label
  }));
  const bos = (adv.bos || []).map((b) => ({ index: b.index, kind: b.kind, direction: b.direction, price: round(b.price, 8), detail: b.detail }));
  const choch = bos.filter((b) => b.kind.startsWith("CHoCH"));
  const reasons = uniqStrings([
    ...adv.reasons.slice(0, 4),
    ...(regimeRes.result.evidences || []).slice(0, 3).map((e) => `${e.label}: ${e.value}`),
    ...(trendRes.result.evidences || []).slice(0, 3).map((e) => `${e.label}: ${e.value}`),
    ...regimeChopStrong ? ["Regime lateral/chop detectado: convic\xE7\xE3o direcional reduzida."] : []
  ], 10);
  const data = {
    dominantTrend,
    recentTrend,
    marketRegime: marketCondition,
    regimeLabel,
    regimeAvoid,
    regimeChopStrong,
    trendStrength,
    structureTrend: adv.trend,
    structureScore: round(adv.score, 2),
    legacyTrendLabel,
    legacyTrendDirection,
    marketCondition,
    adx14: adx14 === null ? null : round(adx14, 2),
    atrPct: atrPct === null ? null : round(atrPct, 4),
    swings,
    bos,
    choch,
    regimeReasons: reasons,
    summary: `Tend\xEAncia dominante ${dominantTrend} (for\xE7a interna ${trendStrength}/100); recente ${recentTrend}; regime: ${regimeLabel}${choch.length > 0 ? `; ${choch.length} CHoCH recente(s)` : ""}.`
  };
  const confidence = clamp(Math.round(trendStrength * 0.7 + Math.abs(biasScore) * 0.3), 0, 92);
  const evidence = [
    { label: "Tend\xEAncia dominante", value: `${dominantTrend} \xB7 estrutura ${adv.trend} (score ${round(adv.score, 2)})` },
    { label: "Tend\xEAncia recente (10 candles)", value: recentTrend },
    { label: "Regime", value: regimeLabel },
    { label: "For\xE7a interna", value: `${trendStrength}/100` },
    ...adx14 !== null ? [{ label: "ADX 14", value: round(adx14, 2).toFixed(2) }] : [],
    ...bos.length > 0 ? [{ label: "\xDAltimo BOS/CHoCH", value: `${bos[bos.length - 1].kind} @ ${round(bos[bos.length - 1].price, 5)}` }] : []
  ];
  const warnings = uniqStrings([
    ...regimeChopStrong ? ["Regime lateral/chop: sinais direcionais exigem confirma\xE7\xE3o adicional."] : [],
    ...adv.trend === "LATERAL" && legacyTrendDirection !== "WAIT" ? ["Estrutura avan\xE7ada lateral em contraste com tend\xEAncia legada; conflito registrado."] : [],
    ...candles.length < 20 ? ["Menos de 20 candles fechados: EMAs longas e ADX podem estar limitados."] : []
  ], 6);
  const output = {
    status: regimeChopStrong || candles.length < 20 ? "partial" : "success",
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings,
    evidence
  };
  return engineResult("trendRegime", startedAt, output);
}

// src/lib/engine/priceAction.ts
var PRICE_ACTION_CONFIG = {
  dojiBodyMaxRatio: 0.12,
  dojiBodyMaxRatioLoose: 0.15,
  hammerLowerWickBodyMin: 2,
  hammerUpperWickBodyMax: 0.8,
  hammerBodyMinRatio: 0.08,
  hammerBodyMaxRatio: 0.45,
  shootingStarUpperWickBodyMin: 2.2,
  shootingStarLowerWickBodyMax: 0.6,
  strongBodyMinRatio: 0.65,
  strongWickMaxRatio: 0.2,
  marubozuBodyMinRatio: 0.82,
  marubozuWickMaxRatio: 0.1,
  engulfingBodyMultiplier: 1.05,
  rejectionWickMinRatio: 0.45,
  pinBarWickMinRatio: 0.6,
  pinBarBodyMaxRatio: 0.35,
  pinBarOppWickMaxRatio: 0.25,
  // 8.1 context
  nearLevelPct: 0.12,
  // % of local range to consider "near S/R"
  rangeExtremePct: 0.2,
  // top/bottom 20% = extreme
  // 8.2 cap
  maxFamilyContributionPoints: 2.5,
  // 8.4 fakeout
  fakeoutMinBreakPct: 0.05
  // minimum breakout distance as % of local range
};
function isDoji2(c, cfg = PRICE_ACTION_CONFIG) {
  return c.range > 0 && c.body / c.range <= cfg.dojiBodyMaxRatio;
}
function isDragonflyDoji(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  const bodyPct4 = c.body / c.range;
  const upperPct3 = c.upperWick / c.range;
  const lowerPct3 = c.lowerWick / c.range;
  return bodyPct4 <= cfg.dojiBodyMaxRatioLoose && lowerPct3 >= 0.6 && upperPct3 <= 0.15;
}
function isGravestoneDoji(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  const bodyPct4 = c.body / c.range;
  const upperPct3 = c.upperWick / c.range;
  const lowerPct3 = c.lowerWick / c.range;
  return bodyPct4 <= cfg.dojiBodyMaxRatioLoose && upperPct3 >= 0.6 && lowerPct3 <= 0.15;
}
function isHammer(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  return c.lowerWick >= c.body * cfg.hammerLowerWickBodyMin && c.upperWick <= c.body * cfg.hammerUpperWickBodyMax && c.body / c.range >= cfg.hammerBodyMinRatio && c.body / c.range <= cfg.hammerBodyMaxRatio;
}
function isInvertedHammer(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  return c.upperWick >= c.body * cfg.hammerLowerWickBodyMin && c.lowerWick <= c.body * cfg.hammerUpperWickBodyMax && c.body / c.range >= cfg.hammerBodyMinRatio && c.body / c.range <= cfg.hammerBodyMaxRatio;
}
function isShootingStar(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  return c.upperWick >= c.body * cfg.shootingStarUpperWickBodyMin && c.lowerWick <= c.body * cfg.shootingStarLowerWickBodyMax && c.close < c.open + c.range * 0.35;
}
function isBullishEngulfing(prev, curr, cfg = PRICE_ACTION_CONFIG) {
  return prev.color === "red" && curr.color === "green" && curr.open <= prev.close && curr.close >= prev.open && curr.body > prev.body * cfg.engulfingBodyMultiplier;
}
function isBearishEngulfing(prev, curr, cfg = PRICE_ACTION_CONFIG) {
  return prev.color === "green" && curr.color === "red" && curr.open >= prev.close && curr.close <= prev.open && curr.body > prev.body * cfg.engulfingBodyMultiplier;
}
function isPinBarBull(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  return c.lowerWick >= c.range * cfg.pinBarWickMinRatio && c.body <= c.range * cfg.pinBarBodyMaxRatio && c.upperWick <= c.range * cfg.pinBarOppWickMaxRatio;
}
function isPinBarBear(c, cfg = PRICE_ACTION_CONFIG) {
  if (c.range <= 0) return false;
  return c.upperWick >= c.range * cfg.pinBarWickMinRatio && c.body <= c.range * cfg.pinBarBodyMaxRatio && c.lowerWick <= c.range * cfg.pinBarOppWickMaxRatio;
}
function isInsideBar(prev, curr) {
  return curr.high <= prev.high && curr.low >= prev.low;
}
function isOutsideBar(prev, curr) {
  return curr.high >= prev.high && curr.low <= prev.low && curr.range > prev.range * 1.05;
}
function isStrongBull(c, cfg = PRICE_ACTION_CONFIG) {
  return c.color === "green" && c.range > 0 && c.body / c.range >= cfg.strongBodyMinRatio && c.upperWick / c.range <= cfg.strongWickMaxRatio;
}
function isStrongBear(c, cfg = PRICE_ACTION_CONFIG) {
  return c.color === "red" && c.range > 0 && c.body / c.range >= cfg.strongBodyMinRatio && c.lowerWick / c.range <= cfg.strongWickMaxRatio;
}
function isMarubozuBull(c, cfg = PRICE_ACTION_CONFIG) {
  return c.color === "green" && c.range > 0 && c.body / c.range >= cfg.marubozuBodyMinRatio && c.upperWick / c.range <= cfg.marubozuWickMaxRatio && c.lowerWick / c.range <= cfg.marubozuWickMaxRatio;
}
function isMarubozuBear(c, cfg = PRICE_ACTION_CONFIG) {
  return c.color === "red" && c.range > 0 && c.body / c.range >= cfg.marubozuBodyMinRatio && c.upperWick / c.range <= cfg.marubozuWickMaxRatio && c.lowerWick / c.range <= cfg.marubozuWickMaxRatio;
}
function recentRange(candles, n) {
  const slice = candles.slice(-n);
  if (slice.length < 3) return null;
  return { high: Math.max(...slice.map((c) => c.high)), low: Math.min(...slice.map((c) => c.low)) };
}
function analyzePriceAction(candles, visual, options) {
  const evidences = [];
  const missing = [];
  const patterns = [];
  const cfg = PRICE_ACTION_CONFIG;
  if (candles.length < 3) {
    return {
      id: "priceAction",
      name: "IA 05 \u2014 Price Action",
      role: "Leitura de candles, rejei\xE7\xF5es e padr\xF5es geom\xE9tricos",
      status: "blocked",
      direction: "WAIT",
      technicalConfidence: 0,
      dataQuality: 10,
      evidences,
      missing: ["Poucos candles para an\xE1lise de price action."],
      justification: "Candles insuficientes para identificar padr\xF5es com seguran\xE7a."
    };
  }
  const curr = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const beforePrev = candles[candles.length - 3];
  const context = candles.slice(-8, -1);
  const local = recentRange(candles.slice(-20, -1), 10);
  const formingCandle = !!curr.possiblyForming;
  const localRangeFull = recentRange(candles.slice(-30), 30) ?? local;
  const localHigh = localRangeFull?.high ?? curr.high;
  const localLow = localRangeFull?.low ?? curr.low;
  const localSpan = Math.max(localHigh - localLow, 1e-4);
  const closePosInRange = clamp2((curr.close - localLow) / localSpan, 0, 1);
  const atRangeExtremeLow = closePosInRange <= cfg.rangeExtremePct;
  const atRangeExtremeHigh = closePosInRange >= 1 - cfg.rangeExtremePct;
  const inMiddleRange = !atRangeExtremeLow && !atRangeExtremeHigh;
  const support = typeof options?.support === "number" ? options.support : null;
  const resistance = typeof options?.resistance === "number" ? options.resistance : null;
  const nearSupport = support !== null ? Math.abs(curr.low - support) / localSpan * 100 <= cfg.nearLevelPct * 100 || Math.abs(curr.close - support) / localSpan <= 0.15 : atRangeExtremeLow;
  const nearResistance = resistance !== null ? Math.abs(curr.high - resistance) / localSpan * 100 <= cfg.nearLevelPct * 100 || Math.abs(curr.close - resistance) / localSpan <= 0.15 : atRangeExtremeHigh;
  const hasStrongLocationForBull = nearSupport || atRangeExtremeLow;
  const hasStrongLocationForBear = nearResistance || atRangeExtremeHigh;
  evidences.push({ label: "Posi\xE7\xE3o no range local (8.1)", value: `${formatNum(closePosInRange * 100, 1)}% (0%=m\xEDn, 100%=m\xE1x)` });
  evidences.push({ label: "Contexto de localiza\xE7\xE3o", value: inMiddleRange ? "Meio do range" : atRangeExtremeLow ? "Extremo inferior do range" : "Extremo superior do range" });
  evidences.push({ label: "Pr\xF3ximo a suporte (S/R)", value: nearSupport ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Pr\xF3ximo a resist\xEAncia (S/R)", value: nearResistance ? "Sim" : "N\xE3o" });
  if (formingCandle) {
    evidences.push({ label: "Candle atual (8.5)", value: "Em forma\xE7\xE3o (padr\xF5es tratados como POTENCIAIS)" });
  }
  const recentDown = context.length >= 3 && context[context.length - 1].close < context[0].close;
  const recentUp = context.length >= 3 && context[context.length - 1].close > context[0].close;
  const marketCondition = String(options?.marketCondition ?? "");
  const strongTrendUp = marketCondition === "TREND_UP" || /tend[eê]ncia forte de alta/i.test(String(options?.regimeLabel ?? ""));
  const strongTrendDown = marketCondition === "TREND_DOWN" || /tend[eê]ncia forte de baixa/i.test(String(options?.regimeLabel ?? ""));
  const currBodyPct = curr.range > 0 ? curr.body / curr.range : 0;
  const currUpperPct = curr.range > 0 ? curr.upperWick / curr.range : 0;
  const currLowerPct = curr.range > 0 ? curr.lowerWick / curr.range : 0;
  evidences.push({ label: "Candle atual (OHLC norm.)", value: `O:${formatNum(curr.open, 4)} H:${formatNum(curr.high, 4)} L:${formatNum(curr.low, 4)} C:${formatNum(curr.close, 4)}` });
  evidences.push({ label: "Cor / dire\xE7\xE3o", value: curr.color === "green" ? "Verde (alta)" : curr.color === "red" ? "Vermelha (baixa)" : "Doji (indecis\xE3o)" });
  evidences.push({ label: "Corpo / pavios", value: `Corpo ${formatNum(currBodyPct * 100, 1)}% \u2022 Pav. sup. ${formatNum(currUpperPct * 100, 1)}% \u2022 Pav. inf. ${formatNum(currLowerPct * 100, 1)}%` });
  evidences.push({ label: "Abertura/Fechamento relativo", value: curr.close >= curr.open ? "Fechou acima/igual \xE0 abertura" : "Fechou abaixo da abertura" });
  const markForming = (p) => {
    if (!formingCandle) return p;
    return {
      ...p,
      confirmed: false,
      potential: true,
      confidence: clamp2(p.confidence - 12, 20, 95),
      detail: `${p.detail} [POTENCIAL: candle ainda em forma\xE7\xE3o, n\xE3o confirmado]`
    };
  };
  const applyWeakPatternContext = (p, side) => {
    const strongLocation = side === "bull" ? hasStrongLocationForBull : side === "bear" ? hasStrongLocationForBear : hasStrongLocationForBull || hasStrongLocationForBear;
    if (strongLocation) return p;
    if (!inMiddleRange) return p;
    return {
      ...p,
      confidence: clamp2(p.confidence - 18, 20, 95),
      confirmed: false,
      contextAdjusted: true,
      detail: `${p.detail} [Contexto fraco: meio do range / longe de S-R relevante]`
    };
  };
  if (isDragonflyDoji(curr, cfg)) {
    let p = {
      name: "Dragonfly Doji",
      direction: recentDown ? "CALL" : "WAIT",
      confidence: recentDown ? 68 : 55,
      confirmed: recentDown && hasStrongLocationForBull,
      quality: "C",
      detail: `Doji com pavio inferior longo (${formatNum(currLowerPct * 100, 1)}%) e quase sem pavio superior. ${recentDown ? "Contexto de queda aumenta chance de rea\xE7\xE3o." : "Sem contexto claro de queda; indecis\xE3o."}`
    };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  } else if (isGravestoneDoji(curr, cfg)) {
    let p = {
      name: "Gravestone Doji",
      direction: recentUp ? "PUT" : "WAIT",
      confidence: recentUp ? 68 : 55,
      confirmed: recentUp && hasStrongLocationForBear,
      quality: "C",
      detail: `Doji com pavio superior longo (${formatNum(currUpperPct * 100, 1)}%) e quase sem pavio inferior. ${recentUp ? "Contexto de alta aumenta chance de rejei\xE7\xE3o." : "Sem contexto claro de alta; indecis\xE3o."}`
    };
    p = applyWeakPatternContext(p, "bear");
    patterns.push(markForming(p));
  } else if (isDoji2(curr, cfg)) {
    let p = {
      name: "Doji",
      direction: "WAIT",
      confidence: 55,
      confirmed: false,
      quality: "C",
      detail: "Corpo muito pequeno em rela\xE7\xE3o ao range (indecis\xE3o). N\xE3o \xE9 gatilho direcional sozinho."
    };
    p = applyWeakPatternContext(p, "neutral");
    patterns.push(markForming(p));
  }
  if (isHammer(curr, cfg)) {
    const strongContext = hasStrongLocationForBull || recentDown;
    let p = {
      name: "Martelo (Hammer)",
      direction: "CALL",
      confidence: strongContext ? 72 : 56,
      confirmed: strongContext && !inMiddleRange,
      quality: strongContext && hasStrongLocationForBull ? "B" : "C",
      detail: `Sombra inferior longa (${formatNum(curr.lowerWick / Math.max(curr.body, 1e-4), 2)}x corpo) com pequena sombra superior.${strongContext ? " Contexto de suporte/queda presente." : " Contexto de confirma\xE7\xE3o limitado."}`
    };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  }
  if (isInvertedHammer(curr, cfg)) {
    const strongContext = hasStrongLocationForBull || recentDown;
    let p = {
      name: "Martelo invertido",
      direction: "CALL",
      confidence: strongContext ? 60 : 48,
      confirmed: false,
      // precisa confirmação no próximo candle
      quality: "C",
      detail: `Sombra superior longa com corpo pequeno pr\xF3ximo \xE0 m\xEDnima.${strongContext ? " Pode sinalizar rejei\xE7\xE3o de baixa ap\xF3s queda, mas precisa confirma\xE7\xE3o no pr\xF3ximo candle." : " Sem contexto de queda claro; forma\xE7\xE3o fraca."}`
    };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  }
  if (isShootingStar(curr, cfg)) {
    const strongContext = hasStrongLocationForBear || recentUp;
    let p = {
      name: "Estrela cadente (Shooting Star)",
      direction: "PUT",
      confidence: strongContext ? 72 : 56,
      confirmed: strongContext && !inMiddleRange,
      quality: strongContext && hasStrongLocationForBear ? "B" : "C",
      detail: `Sombra superior longa (${formatNum(curr.upperWick / Math.max(curr.body, 1e-4), 2)}x corpo) com fechamento pr\xF3ximo \xE0 m\xEDnima.${strongContext ? " Contexto de resist\xEAncia/alta presente." : " Contexto de confirma\xE7\xE3o limitado."}`
    };
    p = applyWeakPatternContext(p, "bear");
    patterns.push(markForming(p));
  }
  if (isBullishEngulfing(prev, curr, cfg)) {
    let p = {
      name: "Engolfo de alta",
      direction: "CALL",
      confidence: 78,
      confirmed: true,
      quality: "A",
      detail: "Candle verde atual engolfa o corpo do candle vermelho anterior. Sinal mais forte ap\xF3s queda ou em suporte."
    };
    if (inMiddleRange && !recentDown && !nearSupport) {
      p = { ...p, confidence: 68, quality: "B", contextAdjusted: true, detail: p.detail + " [Menos forte no meio do range]." };
    }
    patterns.push(markForming(p));
  }
  if (isBearishEngulfing(prev, curr, cfg)) {
    let p = {
      name: "Engolfo de baixa",
      direction: "PUT",
      confidence: 78,
      confirmed: true,
      quality: "A",
      detail: "Candle vermelho atual engolfa o corpo do candle verde anterior. Sinal mais forte ap\xF3s alta ou em resist\xEAncia."
    };
    if (inMiddleRange && !recentUp && !nearResistance) {
      p = { ...p, confidence: 68, quality: "B", contextAdjusted: true, detail: p.detail + " [Menos forte no meio do range]." };
    }
    patterns.push(markForming(p));
  }
  const prevBodyHigh = Math.max(prev.open, prev.close);
  const prevBodyLow = Math.min(prev.open, prev.close);
  const currBodyHigh = Math.max(curr.open, curr.close);
  const currBodyLow = Math.min(curr.open, curr.close);
  const bodyInsidePrev = currBodyHigh <= prevBodyHigh && currBodyLow >= prevBodyLow && curr.body < prev.body * 0.85;
  if (bodyInsidePrev && prev.color === "red" && curr.color === "green") {
    let p = { name: "Harami de alta", direction: "CALL", confidence: recentDown ? 68 : 58, confirmed: recentDown && hasStrongLocationForBull, quality: "B", detail: "Corpo verde pequeno dentro do corpo vermelho anterior, ap\xF3s contexto de queda (poss\xEDvel desacelera\xE7\xE3o vendedora)." };
    if (inMiddleRange && !nearSupport) p = { ...p, confidence: clamp2(p.confidence - 10, 20, 95), confirmed: false, quality: "C", contextAdjusted: true, detail: p.detail + " [Contexto fraco: meio do range]." };
    patterns.push(markForming(p));
  }
  if (bodyInsidePrev && prev.color === "green" && curr.color === "red") {
    let p = { name: "Harami de baixa", direction: "PUT", confidence: recentUp ? 68 : 58, confirmed: recentUp && hasStrongLocationForBear, quality: "B", detail: "Corpo vermelho pequeno dentro do corpo verde anterior, ap\xF3s contexto de alta (poss\xEDvel desacelera\xE7\xE3o compradora)." };
    if (inMiddleRange && !nearResistance) p = { ...p, confidence: clamp2(p.confidence - 10, 20, 95), confirmed: false, quality: "C", contextAdjusted: true, detail: p.detail + " [Contexto fraco: meio do range]." };
    patterns.push(markForming(p));
  }
  if (prev.color === "red" && curr.color === "green" && recentDown) {
    const prevMid = (prev.open + prev.close) / 2;
    if (curr.open <= prev.low && curr.close > prevMid && curr.close < prev.open) {
      let p = { name: "Piercing Line", direction: "CALL", confidence: 72, confirmed: true, quality: "A", detail: "Candle verde abriu abaixo/na m\xEDnima e fechou acima da metade do candle vermelho anterior (revers\xE3o potencial)." };
      if (inMiddleRange && !nearSupport) p = { ...p, confidence: 62, quality: "B", contextAdjusted: true, detail: p.detail + " [Menos forte no meio do range]." };
      patterns.push(markForming(p));
    }
  }
  if (prev.color === "green" && curr.color === "red" && recentUp) {
    const prevMid = (prev.open + prev.close) / 2;
    if (curr.open >= prev.high && curr.close < prevMid && curr.close > prev.open) {
      let p = { name: "Dark Cloud Cover", direction: "PUT", confidence: 72, confirmed: true, quality: "A", detail: "Candle vermelho abriu acima/na m\xE1xima e fechou abaixo da metade do candle verde anterior (revers\xE3o potencial)." };
      if (inMiddleRange && !nearResistance) p = { ...p, confidence: 62, quality: "B", contextAdjusted: true, detail: p.detail + " [Menos forte no meio do range]." };
      patterns.push(markForming(p));
    }
  }
  if (isPinBarBull(curr, cfg)) {
    const strongContext = recentDown || hasStrongLocationForBull;
    let p = { name: "Pin Bar comprador", direction: "CALL", confidence: strongContext ? 75 : 60, confirmed: strongContext && !inMiddleRange, quality: strongContext && hasStrongLocationForBull ? "B" : "C", detail: "Longa rejei\xE7\xE3o inferior com corpo pequeno na parte superior do candle." };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  }
  if (isPinBarBear(curr, cfg)) {
    const strongContext = recentUp || hasStrongLocationForBear;
    let p = { name: "Pin Bar vendedor", direction: "PUT", confidence: strongContext ? 75 : 60, confirmed: strongContext && !inMiddleRange, quality: strongContext && hasStrongLocationForBear ? "B" : "C", detail: "Longa rejei\xE7\xE3o superior com corpo pequeno na parte inferior do candle." };
    p = applyWeakPatternContext(p, "bear");
    patterns.push(markForming(p));
  }
  if (isInsideBar(prev, curr)) {
    patterns.push(markForming({
      name: "Inside Bar",
      direction: "WAIT",
      confidence: 55,
      confirmed: false,
      quality: "C",
      detail: "Candle atual contido no range do anterior (compress\xE3o/indecis\xE3o). Aguardar rompimento confirmado."
    }));
  }
  if (isOutsideBar(prev, curr)) {
    const dir = curr.color === "green" ? "CALL" : curr.color === "red" ? "PUT" : "WAIT";
    patterns.push(markForming({
      name: "Outside Bar",
      direction: dir,
      confidence: 60,
      confirmed: curr.body > prev.body && !formingCandle,
      quality: "B",
      detail: "Candle atual rompeu m\xE1ximas e m\xEDnimas do anterior (expans\xE3o de volatilidade)."
    }));
  }
  if (isStrongBull(curr, cfg)) {
    let p = { name: "Candle de for\xE7a compradora", direction: "CALL", confidence: 68, confirmed: true, quality: "B", detail: "Corpo verde dominante com fechamento pr\xF3ximo \xE0 m\xE1xima." };
    if (isMarubozuBull(curr, cfg)) {
    }
    patterns.push(markForming(p));
  }
  if (isStrongBear(curr, cfg)) {
    let p = { name: "Candle de for\xE7a vendedora", direction: "PUT", confidence: 68, confirmed: true, quality: "B", detail: "Corpo vermelho dominante com fechamento pr\xF3ximo \xE0 m\xEDnima." };
    patterns.push(markForming(p));
  }
  if (isMarubozuBull(curr, cfg)) {
    patterns.push(markForming({ name: "Marubozu de alta", direction: "CALL", confidence: 74, confirmed: true, quality: "A", detail: "Candle verde quase sem pavios (dom\xEDnio comprador forte)." }));
  }
  if (isMarubozuBear(curr, cfg)) {
    patterns.push(markForming({ name: "Marubozu de baixa", direction: "PUT", confidence: 74, confirmed: true, quality: "A", detail: "Candle vermelho quase sem pavios (dom\xEDnio vendedor forte)." }));
  }
  const tol = Math.max(curr.range, prev.range) * 0.08;
  if (Math.abs(curr.low - prev.low) <= tol && curr.lowerWick > curr.body * 0.6 && prev.lowerWick > prev.body * 0.6) {
    let p = { name: "Tweezer Bottom", direction: "CALL", confidence: recentDown ? 70 : 58, confirmed: recentDown && hasStrongLocationForBull, quality: recentDown ? "B" : "C", detail: "Dois candles com m\xEDnimas pr\xF3ximas e rejei\xE7\xE3o inferior (poss\xEDvel revers\xE3o de alta)." };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  }
  if (Math.abs(curr.high - prev.high) <= tol && curr.upperWick > curr.body * 0.6 && prev.upperWick > prev.body * 0.6) {
    let p = { name: "Tweezer Top", direction: "PUT", confidence: recentUp ? 70 : 58, confirmed: recentUp && hasStrongLocationForBear, quality: recentUp ? "B" : "C", detail: "Dois candles com m\xE1ximas pr\xF3ximas e rejei\xE7\xE3o superior (poss\xEDvel revers\xE3o de baixa)." };
    p = applyWeakPatternContext(p, "bear");
    patterns.push(markForming(p));
  }
  if (beforePrev) {
    const smallMiddle = beforePrev.range > 0 && prev.body / Math.max(prev.range, 1e-4) <= 0.35;
    const morningStar = beforePrev.color === "red" && smallMiddle && curr.color === "green" && curr.close > (beforePrev.open + beforePrev.close) / 2;
    const eveningStar = beforePrev.color === "green" && smallMiddle && curr.color === "red" && curr.close < (beforePrev.open + beforePrev.close) / 2;
    if (morningStar) patterns.push(markForming({ name: "Morning Star", direction: "CALL", confidence: 76, confirmed: true, quality: "A", detail: "Padr\xE3o de revers\xE3o de alta em 3 candles (queda + indecis\xE3o + recupera\xE7\xE3o)." }));
    if (eveningStar) patterns.push(markForming({ name: "Evening Star", direction: "PUT", confidence: 76, confirmed: true, quality: "A", detail: "Padr\xE3o de revers\xE3o de baixa em 3 candles (alta + indecis\xE3o + perda)." }));
  }
  const last3 = candles.slice(-3);
  if (last3.length === 3) {
    const allGreen = last3.every((c) => c.color === "green");
    const allRed = last3.every((c) => c.color === "red");
    const risingCloses = last3[1].close > last3[0].close && last3[2].close > last3[1].close;
    const fallingCloses = last3[1].close < last3[0].close && last3[2].close < last3[1].close;
    const strongBodies = last3.every((c) => c.range > 0 && c.body / c.range >= 0.55);
    if (allGreen && risingCloses && strongBodies) patterns.push(markForming({ name: "Tr\xEAs Soldados Brancos", direction: "CALL", confidence: 75, confirmed: true, quality: "A", detail: "Tr\xEAs candles verdes consecutivos com fechamentos ascendentes e corpos fortes." }));
    if (allRed && fallingCloses && strongBodies) patterns.push(markForming({ name: "Tr\xEAs Corvos Negros", direction: "PUT", confidence: 75, confirmed: true, quality: "A", detail: "Tr\xEAs candles vermelhos consecutivos com fechamentos descendentes e corpos fortes." }));
  }
  const last5 = candles.slice(-5);
  if (last5.length === 5) {
    const [c1, c2, c3, c4, c5] = last5;
    const smallMiddle3 = [c2, c3, c4].every((c) => c.range > 0 && c.body / c.range <= 0.7 && c.high <= c1.high * 1.001 && c.low >= c1.low * 0.999);
    const risingThree = c1.color === "green" && c5.color === "green" && c5.close > c1.close && smallMiddle3 && c2.color !== "green" && c3.color !== "green" && c4.color !== "green";
    const fallingThree = c1.color === "red" && c5.color === "red" && c5.close < c1.close && smallMiddle3 && c2.color !== "red" && c3.color !== "red" && c4.color !== "red";
    const risingThreeRelaxed = c1.color === "green" && c5.color === "green" && c5.close > c1.close && [c2, c3, c4].every((c) => c.body <= c1.body * 0.9 && c.high <= c1.high && c.low >= c1.low);
    const fallingThreeRelaxed = c1.color === "red" && c5.color === "red" && c5.close < c1.close && [c2, c3, c4].every((c) => c.body <= c1.body * 0.9 && c.high <= c1.high && c.low >= c1.low);
    if (risingThree || risingThreeRelaxed) patterns.push(markForming({ name: "Rising Three Methods", direction: "CALL", confidence: 72, confirmed: true, quality: "A", detail: "Continua\xE7\xE3o de alta: candle forte verde, 3 candles menores de corre\xE7\xE3o, seguido por novo candle verde de rompimento." }));
    if (fallingThree || fallingThreeRelaxed) patterns.push(markForming({ name: "Falling Three Methods", direction: "PUT", confidence: 72, confirmed: true, quality: "A", detail: "Continua\xE7\xE3o de baixa: candle forte vermelho, 3 candles menores de corre\xE7\xE3o, seguido por novo candle vermelho de rompimento." }));
  }
  if (local) {
    const rangeSpan = Math.max(local.high - local.low, 1e-4);
    const brokeAbove = prev.high > local.high + rangeSpan * cfg.fakeoutMinBreakPct;
    const brokeBelow = prev.low < local.low - rangeSpan * cfg.fakeoutMinBreakPct;
    const prevClosedOutsideUp = prev.close > local.high;
    const prevClosedOutsideDown = prev.close < local.low;
    const currClosedBackInsideUp = curr.close < local.high;
    const currClosedBackInsideDown = curr.close > local.low;
    const currOppositeUp = curr.close < curr.open || curr.close < prev.close;
    const currOppositeDown = curr.close > curr.open || curr.close > prev.close;
    if (brokeAbove && prevClosedOutsideUp && currClosedBackInsideUp && currOppositeUp) {
      let p = {
        name: "Falso rompimento de alta",
        direction: "PUT",
        confidence: 72,
        confirmed: true,
        quality: "A",
        detail: "Rompimento pr\xE9vio acima da m\xE1xima recente + retorno + fechamento de volta para dentro no lado oposto (fakeout)."
      };
      if (strongTrendUp) {
        p = { ...p, confidence: 58, confirmed: false, quality: "B", contextAdjusted: true, detail: p.detail + " [Aten\xE7\xE3o: tend\xEAncia de alta limpa reduz confiabilidade do fakeout]." };
      }
      patterns.push(markForming(p));
    }
    if (brokeBelow && prevClosedOutsideDown && currClosedBackInsideDown && currOppositeDown) {
      let p = {
        name: "Falso rompimento de baixa",
        direction: "CALL",
        confidence: 72,
        confirmed: true,
        quality: "A",
        detail: "Rompimento pr\xE9vio abaixo da m\xEDnima recente + retorno + fechamento de volta para dentro no lado oposto (fakeout)."
      };
      if (strongTrendDown) {
        p = { ...p, confidence: 58, confirmed: false, quality: "B", contextAdjusted: true, detail: p.detail + " [Aten\xE7\xE3o: tend\xEAncia de baixa limpa reduz confiabilidade do fakeout]." };
      }
      patterns.push(markForming(p));
    }
  }
  if (curr.upperWick > curr.range * cfg.rejectionWickMinRatio && curr.close < curr.open + curr.range * 0.45) {
    let p = { name: "Rejei\xE7\xE3o superior", direction: "PUT", confidence: 60, confirmed: curr.upperWick > curr.body * 1.5 && hasStrongLocationForBear, quality: hasStrongLocationForBear ? "B" : "C", detail: "Sombra superior relevante indicando rejei\xE7\xE3o de pre\xE7os altos." };
    p = applyWeakPatternContext(p, "bear");
    patterns.push(markForming(p));
  }
  if (curr.lowerWick > curr.range * cfg.rejectionWickMinRatio && curr.close > curr.open - curr.range * 0.45) {
    let p = { name: "Rejei\xE7\xE3o inferior", direction: "CALL", confidence: 60, confirmed: curr.lowerWick > curr.body * 1.5 && hasStrongLocationForBull, quality: hasStrongLocationForBull ? "B" : "C", detail: "Sombra inferior relevante indicando rejei\xE7\xE3o de pre\xE7os baixos." };
    p = applyWeakPatternContext(p, "bull");
    patterns.push(markForming(p));
  }
  if (visual) {
    const vb = visual.bollingerVisual;
    const va = visual.emaAlignment;
    if (vb.rejectionLower && (isHammer(curr, cfg) || isPinBarBull(curr, cfg) || isBullishEngulfing(prev, curr, cfg))) {
      patterns.push(markForming({ name: "Conflu\xEAncia visual: rejei\xE7\xE3o BB inferior + candle comprador", direction: "CALL", confidence: 78, confirmed: true, quality: "A", detail: "Rejei\xE7\xE3o visual na banda inferior combinada com padr\xE3o de candle comprador." }));
    }
    if (vb.rejectionUpper && (isShootingStar(curr, cfg) || isPinBarBear(curr, cfg) || isBearishEngulfing(prev, curr, cfg))) {
      patterns.push(markForming({ name: "Conflu\xEAncia visual: rejei\xE7\xE3o BB superior + candle vendedor", direction: "PUT", confidence: 78, confirmed: true, quality: "A", detail: "Rejei\xE7\xE3o visual na banda superior combinada com padr\xE3o de candle vendedor." }));
    }
    if (va.priceAboveEma20 === true && va.priceAboveEma50 === true && isBullishEngulfing(prev, curr, cfg)) {
      patterns.push(markForming({ name: "Conflu\xEAncia visual: engolfo de alta acima das EMAs", direction: "CALL", confidence: 74, confirmed: true, quality: "A", detail: "Engolfo de alta com pre\xE7o acima das EMAs reconhecidas visualmente." }));
    }
    if (va.priceAboveEma20 === false && va.priceAboveEma50 === false && isBearishEngulfing(prev, curr, cfg)) {
      patterns.push(markForming({ name: "Conflu\xEAncia visual: engolfo de baixa abaixo das EMAs", direction: "PUT", confidence: 74, confirmed: true, quality: "A", detail: "Engolfo de baixa com pre\xE7o abaixo das EMAs reconhecidas visualmente." }));
    }
  }
  const dedup = /* @__PURE__ */ new Map();
  for (const p of patterns) {
    const existing = dedup.get(p.name);
    if (!existing || p.confidence > existing.confidence) dedup.set(p.name, p);
  }
  const finalPatterns = Array.from(dedup.values());
  evidences.push({ label: "Padr\xF5es detectados", value: finalPatterns.length > 0 ? finalPatterns.map((p) => `${p.name} [${p.quality}]${p.potential ? " (potencial)" : ""}`).join(", ") : "Nenhum padr\xE3o forte" });
  let bullPoints = 0;
  let bearPoints = 0;
  for (const p of finalPatterns) {
    const qualityMult = p.quality === "A" ? 1 : p.quality === "B" ? 0.75 : 0.5;
    const weight = p.confidence / 100 * (p.confirmed ? 1 : 0.55) * qualityMult;
    if (p.direction === "CALL") bullPoints += weight;
    if (p.direction === "PUT") bearPoints += weight;
  }
  const rawBullPoints = bullPoints;
  const rawBearPoints = bearPoints;
  bullPoints = Math.min(bullPoints, cfg.maxFamilyContributionPoints);
  bearPoints = Math.min(bearPoints, cfg.maxFamilyContributionPoints);
  if (rawBullPoints !== bullPoints || rawBearPoints !== bearPoints) {
    evidences.push({ label: "Teto de contribui\xE7\xE3o PA (8.2)", value: `Aplicado (m\xE1x ${cfg.maxFamilyContributionPoints} pts/fam\xEDlia) | bruto CALL ${formatNum(rawBullPoints, 2)} / PUT ${formatNum(rawBearPoints, 2)} \u2192 capped ${formatNum(bullPoints, 2)} / ${formatNum(bearPoints, 2)}` });
  } else {
    evidences.push({ label: "Teto de contribui\xE7\xE3o PA (8.2)", value: `Dentro do limite (${formatNum(bullPoints, 2)}/${formatNum(bearPoints, 2)} de m\xE1x ${cfg.maxFamilyContributionPoints})` });
  }
  const diff = Math.abs(bullPoints - bearPoints);
  let direction = "WAIT";
  if (finalPatterns.length === 0 || diff < 0.35) {
    direction = "WAIT";
  } else if (bullPoints > bearPoints) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  const hasIndecision = finalPatterns.some((p) => p.name === "Doji" || p.name === "Dragonfly Doji" || p.name === "Gravestone Doji" || p.name === "Inside Bar");
  const hasConfirmedDirectional = finalPatterns.some((p) => p.confirmed && (p.direction === "CALL" || p.direction === "PUT") && !p.potential);
  if (hasIndecision && !hasConfirmedDirectional) {
    direction = "WAIT";
  }
  if (formingCandle && !hasConfirmedDirectional) {
    if (direction !== "WAIT") {
      direction = "WAIT";
      evidences.push({ label: "Gate candle em forma\xE7\xE3o (8.5)", value: "Ativo: dire\xE7\xE3o rebaixada para WAIT por candle n\xE3o fechado" });
    }
  }
  if (visual) {
    const recognized = visual.indicators.filter((i) => i.status !== "NAO_IDENTIFICADO").length;
    evidences.push({ label: "Contexto visual de indicadores", value: `${recognized} indicador(es) reconhecido(s)` });
  }
  const dataQuality = clamp2(Math.round(candles.length >= 20 ? 95 : candles.length >= 10 ? 75 : 45) - (formingCandle ? 10 : 0), 0, 100);
  const technicalConfidence = clamp2(Math.round(45 + diff * 18 + (hasConfirmedDirectional ? 8 : 0) - (formingCandle ? 8 : 0)), 0, 95);
  const justification = finalPatterns.length === 0 ? "Nenhum padr\xE3o de candle com crit\xE9rio geom\xE9trico suficiente foi confirmado no candle atual." : finalPatterns.map((p) => `${p.name} [${p.quality}]${p.potential ? " (potencial)" : ""}: ${p.detail}`).join(" | ");
  return {
    id: "priceAction",
    name: "IA 05 \u2014 Price Action",
    role: "Padr\xF5es de candles, rejei\xE7\xF5es, estrutura local e rompimentos falsos",
    status: "ok",
    direction,
    technicalConfidence,
    dataQuality,
    evidences,
    missing,
    justification,
    meta: {
      patterns: finalPatterns,
      bullPoints,
      bearPoints,
      rawBullPoints,
      rawBearPoints,
      familyCap: cfg.maxFamilyContributionPoints,
      formingCandle,
      locationContext: {
        closePosInRange,
        inMiddleRange,
        atRangeExtremeLow,
        atRangeExtremeHigh,
        nearSupport,
        nearResistance,
        support,
        resistance
      },
      config: cfg,
      current: {
        color: curr.color,
        bodyPct: currBodyPct,
        upperWickPct: currUpperPct,
        lowerWickPct: currLowerPct,
        open: curr.open,
        high: curr.high,
        low: curr.low,
        close: curr.close
      },
      context: { recentUp, recentDown, strongTrendUp, strongTrendDown, marketCondition: marketCondition || null }
    }
  };
}

// src/lib/multiEngine/priceActionEngine.ts
function eventTypeWeight(type) {
  switch (type) {
    case "rompimento_alta":
    case "rompimento_baixa":
      return 1.15;
    case "varredura_liquidez":
      return 1;
    case "rejeicao_suporte":
    case "rejeicao_resistencia":
      return 0.95;
    case "impulso_comprador":
    case "impulso_vendedor":
      return 0.9;
    case "falso_rompimento":
      return 0.85;
    case "falha_continuidade":
      return 0.8;
    default:
      return 0.55;
  }
}
function analyzePriceActionEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const last = ctx.lastClosed;
  const limitations = [
    "Eventos de price action derivados de geometria dos candles fechados (corpo, pavios, rompimentos e sweeps).",
    "R\xF3tulos como impulso/pullback s\xE3o heur\xEDsticos e n\xE3o garantem continua\xE7\xE3o.",
    "Candle em forma\xE7\xE3o \xE9 exclu\xEDdo da decis\xE3o."
  ];
  const usedData = ["candles fechados", "price action legado", "estrutura avan\xE7ada (BOS/CHoCH/sweeps)", "ATRproxy (range m\xE9dio)"];
  if (candles.length < CONFIG.minCandlesForAnalysis || !last) {
    const data2 = {
      events: [],
      impulses: [],
      sweeps: [],
      breaks: [],
      rejection: { side: null, detail: "Dados insuficientes." },
      compression: false,
      expansion: false,
      legacyDirection: "WAIT",
      legacyConfidence: 0,
      legacySummary: "Candles fechados insuficientes para price action.",
      scoreNet: 0
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados."],
      warnings: ["S\xE9rie fechada insuficiente para price action."],
      evidence: []
    };
    return engineResult("priceAction", startedAt, output2);
  }
  const numeric = candles.slice(0, -1);
  const avgRange2 = Math.max(numeric.slice(-14).reduce((a, c) => a + c.range, 0) / Math.max(1, Math.min(14, numeric.length)), 1e-4);
  const avgBody = Math.max(numeric.slice(-14).reduce((a, c) => a + c.body, 0) / Math.max(1, Math.min(14, numeric.length)), 1e-4);
  const atr2 = Math.max(ctx.averageRange, avgRange2, 1e-4);
  const events = [];
  const addEvent = (type, direction, strength, detail, index = last.index) => {
    events.push({ type, index, direction, strength: round(clamp(strength, 0, 1), 2), detail });
  };
  const lastRange = Math.max(last.range, 1e-4);
  const bodyPct4 = last.body / lastRange;
  const lowerWickPct = last.lowerWick / lastRange;
  const upperWickPct = last.upperWick / lastRange;
  const bull = last.close > last.open;
  const bear = last.close < last.open;
  if (last.body >= avgBody * 1.5 && bodyPct4 >= 0.5) {
    addEvent(
      bull ? "impulso_comprador" : bear ? "impulso_vendedor" : "compressao",
      bull ? "bullish" : bear ? "bearish" : "neutral",
      clamp(last.body / (avgBody * 2.5), 0.35, 1),
      `Corpo ${(last.body / avgBody).toFixed(1)}x a m\xE9dia recente e ${(bodyPct4 * 100).toFixed(0)}% do range.`
    );
  }
  const recent5 = candles.slice(-5);
  const recent5AvgRange = recent5.reduce((a, c) => a + c.range, 0) / Math.max(1, recent5.length);
  const prevRangeWindow = candles.slice(-20, -5);
  const prevAvgRange = prevRangeWindow.length > 0 ? prevRangeWindow.reduce((a, c) => a + c.range, 0) / prevRangeWindow.length : avgRange2;
  const compression = recent5.length >= 5 && recent5AvgRange < prevAvgRange * 0.72;
  const expansion = last.range > avgRange2 * 1.45;
  if (compression) addEvent("compressao", "neutral", 0.4, `Ranges dos \xFAltimos 5 candles ${(recent5AvgRange / Math.max(prevAvgRange, 1e-4)).toFixed(2)}x a m\xE9dia anterior (compress\xE3o).`);
  if (expansion) addEvent("expansao", bull ? "bullish" : bear ? "bearish" : "neutral", 0.6, `Range atual ${(last.range / avgRange2).toFixed(2)}x o range m\xE9dio recente (expans\xE3o).`);
  const lookback = candles.slice(-12, -1);
  if (lookback.length >= 5) {
    const priorHigh = Math.max(...lookback.map((c) => c.high));
    const priorLow = Math.min(...lookback.map((c) => c.low));
    const tol = atr2 * 0.15;
    if (last.close > priorHigh + tol && bull) {
      addEvent("rompimento_alta", "bullish", clamp((last.close - priorHigh) / atr2, 0.45, 1), `Fechamento acima da m\xE1xima dos ${lookback.length} candles anteriores (${round(priorHigh, 5)}).`);
    } else if (last.close < priorLow - tol && bear) {
      addEvent("rompimento_baixa", "bearish", clamp((priorLow - last.close) / atr2, 0.45, 1), `Fechamento abaixo da m\xEDnima dos ${lookback.length} candles anteriores (${round(priorLow, 5)}).`);
    } else if (last.high > priorHigh && last.close < priorHigh) {
      addEvent("falso_rompimento", "bearish", 0.55, `Pavio superior rompeu ${round(priorHigh, 5)} mas o fechamento voltou para dentro do range (falso rompimento de alta).`);
    } else if (last.low < priorLow && last.close > priorLow) {
      addEvent("falso_rompimento", "bullish", 0.55, `Pavio inferior rompeu ${round(priorLow, 5)} mas o fechamento voltou para dentro do range (falso rompimento de baixa).`);
    }
  }
  const adv = ctx.advanced;
  const sweeps = (adv?.sweeps || []).slice(-5).map((s) => ({ index: s.index, side: s.side, reclaim: s.reclaim, direction: s.direction, detail: s.detail }));
  for (const s of sweeps.slice(-3)) {
    addEvent("varredura_liquidez", s.direction === "CALL" ? "bullish" : "bearish", s.reclaim ? 0.7 : 0.45, `${s.side === "high" ? "Varredura de m\xE1xima" : "Varredura de m\xEDnima"} ${s.reclaim ? "com recupera\xE7\xE3o" : "sem recupera\xE7\xE3o"} \u2014 ${s.detail}`, s.index);
  }
  const breaks = (adv?.bos || []).slice(-4).map((b) => ({ index: b.index, kind: b.kind, direction: b.direction, price: round(b.price, 8), detail: b.detail }));
  let rejection = { side: null, detail: "Sem rejei\xE7\xE3o relevante em suporte/resist\xEAncia pr\xF3xima." };
  if (adv?.nearestSupport && Math.abs(last.low - adv.nearestSupport.price) <= atr2 * 0.7 && lowerWickPct >= 0.3) {
    rejection = { side: "support", detail: `Pavio inferior ${(lowerWickPct * 100).toFixed(0)}% do range testou suporte em ${round(adv.nearestSupport.price, 5)}.` };
    addEvent("rejeicao_suporte", "bullish", clamp(lowerWickPct * 1.4, 0.35, 1), rejection.detail);
  } else if (adv?.nearestResistance && Math.abs(last.high - adv.nearestResistance.price) <= atr2 * 0.7 && upperWickPct >= 0.3) {
    rejection = { side: "resistance", detail: `Pavio superior ${(upperWickPct * 100).toFixed(0)}% do range testou resist\xEAncia em ${round(adv.nearestResistance.price, 5)}.` };
    addEvent("rejeicao_resistencia", "bearish", clamp(upperWickPct * 1.4, 0.35, 1), rejection.detail);
  }
  if (adv && adv.trend === "ALTA" && bear) {
    const lo10 = Math.min(...candles.slice(-10).map((c) => c.low));
    const hi10 = Math.max(...candles.slice(-10).map((c) => c.high));
    const mid2 = (lo10 + hi10) / 2;
    if (last.close > mid2) addEvent("pullback", "bullish", 0.4, "Candle de corre\xE7\xE3o dentro de estrutura de alta, mantendo fechamento acima do meio do range recente (pullback, n\xE3o revers\xE3o confirmada).");
  } else if (adv && adv.trend === "BAIXA" && bull) {
    const lo10 = Math.min(...candles.slice(-10).map((c) => c.low));
    const hi10 = Math.max(...candles.slice(-10).map((c) => c.high));
    const mid2 = (lo10 + hi10) / 2;
    if (last.close < mid2) addEvent("pullback", "bearish", 0.4, "Candle de corre\xE7\xE3o dentro de estrutura de baixa, mantendo fechamento abaixo do meio do range recente (pullback, n\xE3o revers\xE3o confirmada).");
  }
  let legacy;
  try {
    legacy = analyzePriceAction(candles, ctx.visualRecognition);
  } catch (err) {
    legacy = {
      status: "error",
      direction: "WAIT",
      technicalConfidence: 0,
      justification: `Price action legado indispon\xEDvel: ${err instanceof Error ? err.message : String(err)}`,
      name: "Price action legado indispon\xEDvel"
    };
  }
  const legacyDirection = legacy.direction;
  const legacyConfidence = legacy.technicalConfidence;
  const legacySummary = legacy.justification || legacy.name;
  const impulses = events.filter((e) => e.type === "impulso_comprador" || e.type === "impulso_vendedor");
  const eventSigned = events.reduce((acc, e) => {
    const sign = e.direction === "bullish" ? 1 : e.direction === "bearish" ? -1 : 0;
    return acc + sign * e.strength * eventTypeWeight(e.type);
  }, 0);
  const eventNorm = clamp(eventSigned / 2.2, -1, 1);
  const legacySigned = signedFromDirection(legacyDirection, clamp(legacyConfidence / 100, 0, 1));
  const advSigned = adv ? clamp(adv.score / 2.5, -1, 1) : 0;
  const combined = clamp(legacySigned * 0.35 + advSigned * 0.35 + eventNorm * 0.3, -1, 1);
  const scoreNet = Math.round(combined * 100);
  const bias = scoreNet >= 12 ? "bullish" : scoreNet <= -12 ? "bearish" : "neutral";
  const data = {
    events: events.slice(0, CONFIG.maxFindings),
    impulses: impulses.slice(0, 6),
    sweeps,
    breaks,
    rejection,
    compression,
    expansion,
    legacyDirection,
    legacyConfidence: round(legacyConfidence, 0),
    legacySummary,
    scoreNet
  };
  const directionalCount = events.filter((e) => e.direction !== "neutral").length;
  const confidence = clamp(
    Math.round(
      (legacy.status === "ok" ? legacyConfidence * 0.45 : 15) + Math.min(24, directionalCount * 6) + (adv ? Math.min(18, Math.abs(adv.score) * 8) : 0) + (compression ? -6 : 0)
    ),
    0,
    88
  );
  const evidence = [
    { label: "Eventos de price action", value: `${events.length} (${directionalCount} direcionais)` },
    { label: "Price action legado", value: `${legacyDirection} \xB7 confian\xE7a interna ${legacyConfidence}` },
    ...adv ? [{ label: "Estrutura avan\xE7ada", value: `${adv.trend} \xB7 score ${round(adv.score, 2)}` }] : [],
    ...events.slice(0, 4).map((e) => ({ label: e.type, value: `${e.direction} \xB7 for\xE7a ${e.strength}` }))
  ];
  const output = {
    status: directionalCount === 0 || compression ? "partial" : "success",
    data,
    bias,
    biasScore: scoreNet,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings: uniqStrings([
      ...compression ? ["Compress\xE3o de range: rompimentos podem falhar sem expans\xE3o de volatilidade."] : [],
      ...legacy.status !== "ok" ? [`Price action legado: ${legacy.justification}`] : []
    ], 5),
    evidence
  };
  return engineResult("priceAction", startedAt, output);
}

// src/lib/multiEngine/supportResistanceEngine.ts
function toZone(zone, lastClose, atr2) {
  const distance = Math.abs(lastClose - zone.price);
  return {
    kind: zone.kind,
    price: round(zone.price, 8),
    top: round(zone.top, 8),
    bottom: round(zone.bottom, 8),
    touches: zone.touches,
    strength: round(zone.strength, 2),
    lastTouchIndex: zone.lastTouchIndex,
    distance: round(distance, 8),
    distanceInAtr: atr2 > 0 ? round(distance / atr2, 2) : null,
    detail: zone.detail
  };
}
function analyzeSupportResistanceEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const last = ctx.lastClosed;
  const limitations = [
    "Zonas de suporte/resist\xEAncia derivadas de swings e toques nos candles extra\xEDdos (escala de pixel normalizada).",
    "For\xE7a da zona e risco de rompimento s\xE3o heur\xEDsticos internos; n\xE3o h\xE1 probabilidade calibrada.",
    "Sem OCR de eixo: n\xEDveis s\xE3o relativos \xE0 escala extra\xEDda, n\xE3o pre\xE7os absolutos da corretora."
  ];
  const usedData = ["candles fechados", "swings e zonas avan\xE7adas", "estrutura legada (S/R)", "ATRproxy (range m\xE9dio)"];
  if (candles.length < CONFIG.minCandlesForAnalysis || !ctx.advanced || !last) {
    const data2 = {
      supportZones: [],
      resistanceZones: [],
      nearestSupport: null,
      nearestResistance: null,
      supplyZones: [],
      demandZones: [],
      trendlines: [],
      channels: [],
      fibonacci: null,
      measuredMove: null,
      breakoutRisk: "alto",
      notes: ["Candles fechados insuficientes para mapear suporte/resist\xEAncia."]
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados: nenhum n\xEDvel \xE9 estimado."],
      warnings: ["S\xE9rie fechada insuficiente para suporte/resist\xEAncia."],
      evidence: []
    };
    return engineResult("supportResistance", startedAt, output2);
  }
  const adv = ctx.advanced;
  const lastClose = last.close;
  const atr2 = Math.max(ctx.averageRange, 1e-4);
  const structure = ctx.structure;
  const supportZones = [];
  const resistanceZones = [];
  const seen = /* @__PURE__ */ new Set();
  for (const z of adv.zones || []) {
    const key = `${z.kind}:${round(z.price, 5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const mapped = toZone(z, lastClose, atr2);
    if (z.kind === "support") supportZones.push(mapped);
    else resistanceZones.push(mapped);
  }
  const addLegacy = (kind, price, label) => {
    if (price === null || !Number.isFinite(price)) return;
    const already = kind === "support" ? supportZones : resistanceZones;
    if (already.some((z) => Math.abs(z.price - price) <= atr2 * 0.25)) return;
    const mapped = {
      kind,
      price: round(price, 8),
      top: round(price + atr2 * 0.15, 8),
      bottom: round(price - atr2 * 0.15, 8),
      touches: 1,
      strength: 0.35,
      lastTouchIndex: last.index,
      distance: round(Math.abs(lastClose - price), 8),
      distanceInAtr: round(Math.abs(lastClose - price) / atr2, 2),
      detail: `${label} (n\xEDvel legado da estrutura; sem cluster de toques no m\xF3dulo avan\xE7ado).`
    };
    already.push(mapped);
  };
  if (structure) {
    addLegacy("support", structure.support, "Suporte legado");
    addLegacy("resistance", structure.resistance, "Resist\xEAncia legada");
  }
  const sortByDistance = (a, b) => a.distance - b.distance;
  supportZones.sort(sortByDistance);
  resistanceZones.sort(sortByDistance);
  const nearestSupport = supportZones.find((z) => z.price <= lastClose + atr2 * 0.1) ?? supportZones[0] ?? null;
  const nearestResistance = resistanceZones.find((z) => z.price >= lastClose - atr2 * 0.1) ?? resistanceZones[0] ?? null;
  const supplyZones = (adv.supplyDemand || []).filter((z) => z.kind === "supply").map((z) => ({ kind: z.kind, top: round(z.top, 8), bottom: round(z.bottom, 8), index: z.index, strength: round(z.strength, 2), detail: z.detail }));
  const demandZones = (adv.supplyDemand || []).filter((z) => z.kind === "demand").map((z) => ({ kind: z.kind, top: round(z.top, 8), bottom: round(z.bottom, 8), index: z.index, strength: round(z.strength, 2), detail: z.detail }));
  const trendlines = (adv.trendlines || []).map((t) => ({
    kind: t.kind,
    direction: t.direction,
    touches: t.touches,
    slope: round(t.slope, 8),
    valueAtLast: round(t.valueAtLast, 8),
    broken: t.broken,
    detail: t.detail
  }));
  const channels = trendlines.filter((t) => t.kind.includes("channel")).map((t) => ({ kind: t.kind, direction: t.direction, detail: t.detail }));
  const fib = adv.fibonacci ? {
    swingHigh: round(adv.fibonacci.swingHigh, 8),
    swingLow: round(adv.fibonacci.swingLow, 8),
    retracement: round(adv.fibonacci.retracement, 2),
    zone: adv.fibonacci.zone,
    levels: Object.fromEntries(Object.entries(adv.fibonacci.levels || {}).map(([k, v]) => [k, round(Number(v), 8)]))
  } : null;
  const measuredMove = adv.measuredMove ? { direction: adv.measuredMove.direction, target: round(adv.measuredMove.target, 8), detail: adv.measuredMove.detail } : null;
  const distToSupport = nearestSupport?.distanceInAtr ?? null;
  const distToResistance = nearestResistance?.distanceInAtr ?? null;
  const minDist = Math.min(distToSupport ?? 99, distToResistance ?? 99);
  const nearZoneTouches = Math.max(
    nearestSupport && distToSupport !== null && distToSupport <= 0.6 ? nearestSupport.touches : 0,
    nearestResistance && distToResistance !== null && distToResistance <= 0.6 ? nearestResistance.touches : 0
  );
  let breakoutRisk = "baixo";
  if (minDist <= 0.35 && nearZoneTouches >= 2 || minDist <= 0.15) breakoutRisk = "alto";
  else if (minDist <= 0.85) breakoutRisk = "moderado";
  const range = Math.max(last.range, 1e-4);
  const lowerWickPct = last.lowerWick / range;
  const upperWickPct = last.upperWick / range;
  let score = clamp(adv.score / 2.5 * 60, -60, 60);
  if (nearestSupport && distToSupport !== null && distToSupport <= 0.6) {
    score += lowerWickPct >= 0.3 ? 16 : 5;
  }
  if (nearestResistance && distToResistance !== null && distToResistance <= 0.6) {
    score -= upperWickPct >= 0.3 ? 16 : 5;
  }
  if (structure?.zoneSignal) score += (structure.zoneSignal.direction === "CALL" ? 1 : -1) * 8;
  score = Math.round(clamp(score, -100, 100));
  const bias = score >= 12 ? "bullish" : score <= -12 ? "bearish" : "neutral";
  const notes = uniqStrings([
    ...adv.reasons.slice(0, 4),
    ...breakoutRisk === "alto" ? ["Pre\xE7o pr\xF3ximo de zona relevante: risco de rompimento/rejei\xE7\xE3o elevado; aguardar confirma\xE7\xE3o."] : [],
    ...supportZones.length === 0 ? ["Nenhum cluster de suporte com toques suficientes; n\xEDvel legado de estrutura usado como refer\xEAncia."] : [],
    ...resistanceZones.length === 0 ? ["Nenhum cluster de resist\xEAncia com toques suficientes; n\xEDvel legado de estrutura usado como refer\xEAncia."] : [],
    "N\xEDveis em escala visual normalizada (sem calibra\xE7\xE3o de eixo por OCR)."
  ], 10);
  const data = {
    supportZones: supportZones.slice(0, 6),
    resistanceZones: resistanceZones.slice(0, 6),
    nearestSupport,
    nearestResistance,
    supplyZones: supplyZones.slice(0, 5),
    demandZones: demandZones.slice(0, 5),
    trendlines: trendlines.slice(0, 8),
    channels,
    fibonacci: fib,
    measuredMove,
    breakoutRisk,
    notes
  };
  const evidence = [
    { label: "Zonas mapeadas", value: `${supportZones.length} suporte(s) \xB7 ${resistanceZones.length} resist\xEAncia(s)` },
    ...nearestSupport ? [{ label: "Suporte mais pr\xF3ximo", value: `${round(nearestSupport.price, 5)} (${nearestSupport.distanceInAtr ?? "N/D"} ATR)` }] : [],
    ...nearestResistance ? [{ label: "Resist\xEAncia mais pr\xF3xima", value: `${round(nearestResistance.price, 5)} (${nearestResistance.distanceInAtr ?? "N/D"} ATR)` }] : [],
    { label: "Risco de rompimento", value: breakoutRisk },
    ...trendlines.length > 0 ? [{ label: "Trendlines", value: trendlines.map((t) => `${t.kind}${t.broken ? " (rompida)" : ""}`).join(", ") }] : [],
    ...fib ? [{ label: "Fibonacci", value: `${fib.zone} (${fib.retracement}%)` }] : []
  ];
  const confidence = clamp(Math.round(35 + Math.min(30, (supportZones.length + resistanceZones.length) * 6) + (adv.zones.length > 0 ? 15 : 0) - (breakoutRisk === "alto" ? 10 : 0)), 0, 85);
  const output = {
    status: breakoutRisk === "alto" || candles.length < 20 ? "partial" : "success",
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings: uniqStrings([
      ...breakoutRisk === "alto" ? ["Pre\xE7o colado em zona relevante: risco de rompimento alto."] : [],
      ...adv.zones.length === 0 ? ["Sem clusters de toques; n\xEDveis legados usados com for\xE7a reduzida."] : []
    ], 5),
    evidence
  };
  return engineResult("supportResistance", startedAt, output);
}

// src/lib/multiEngine/chartPatternEngine.ts
var GEOMETRY_LIMITATION = "Reconhecimento geom\xE9trico heur\xEDstico sobre candles fechados; aproxima\xE7\xE3o de figura, n\xE3o garantia de rompimento.";
function findPivots3(candles, wing = 2) {
  const highs = [];
  const lows = [];
  const n = candles.length;
  for (let i = wing; i < n - wing; i++) {
    const c = candles[i];
    let isHigh = true;
    let isLow = true;
    for (let k = 1; k <= wing; k++) {
      if (!(c.high >= candles[i - k].high && c.high > candles[i + k].high)) isHigh = false;
      if (!(c.low <= candles[i - k].low && c.low < candles[i + k].low)) isLow = false;
    }
    if (isHigh) highs.push({ idx: i, price: c.high });
    if (isLow) lows.push({ idx: i, price: c.low });
  }
  return { highs, lows };
}
function avgRangeOf2(candles) {
  const s = candles.slice(-14);
  if (s.length === 0) return 1e-4;
  return Math.max(s.reduce((a, c) => a + c.range, 0) / s.length, 1e-4);
}
function indexList(candles, from, to, max = 20) {
  const start = Math.max(0, Math.min(from, candles.length - 1));
  const end = Math.max(start, Math.min(to, candles.length - 1));
  const span = end - start + 1;
  const step = Math.max(1, Math.ceil(span / max));
  const out = [];
  for (let i = start; i <= end; i += step) out.push(candles[i].index);
  if (out[out.length - 1] !== candles[end].index) out.push(candles[end].index);
  return out;
}
function mapLegacyFamily(kind) {
  switch (kind) {
    case "BULLISH_FLAG":
    case "BEARISH_FLAG":
      return "flag_pennant";
    case "ASCENDING_TRIANGLE":
    case "DESCENDING_TRIANGLE":
      return "triangle";
    case "FALLING_WEDGE":
    case "RISING_WEDGE":
      return "wedge";
    case "DOUBLE_BOTTOM":
    case "DOUBLE_TOP":
      return "reversal";
    case "INVERSE_HEAD_SHOULDERS":
    case "HEAD_SHOULDERS":
      return "head_shoulders";
    default:
      return "other";
  }
}
function mapLegacy(f, candles) {
  return {
    id: `legacy_${f.kind.toLowerCase()}`,
    patternName: f.nameEn || f.kind,
    patternNamePt: f.name || f.nameEn,
    family: mapLegacyFamily(f.kind),
    directionBias: f.direction === "CALL" ? "bullish" : "bearish",
    patternType: f.patternType === "reversal" ? "reversal" : "continuation",
    confirmed: f.confirmed,
    confirmationStatus: f.confirmed ? "confirmed" : "forming",
    candleIndexes: indexList(candles, f.startIndex, f.endIndex),
    geometry: f.description,
    necklineOrBreakout: f.keyLevel,
    invalidation: f.confirmed ? "Retorno consistente para dentro da figura ap\xF3s o rompimento invalida o gatilho." : "Fechamento contra a dire\xE7\xE3o esperada antes do rompimento invalida a forma\xE7\xE3o.",
    strengthScore: round(clamp(f.strength, 0, 1), 2),
    source: "legacy",
    limitations: ["Detector legado de figuras (chartPatterns.ts) reutilizado; leitura geom\xE9trica heur\xEDstica."]
  };
}
function detectGeometryPatterns(ctx) {
  const candles = ctx.candles;
  const n = candles.length;
  const out = [];
  const last = candles[n - 1];
  if (!last || n < 12) return out;
  const atr2 = avgRangeOf2(candles);
  const tol = atr2 * 0.4;
  const { highs, lows } = findPivots3(candles, 2);
  const recentHighs = highs.filter((p) => p.idx >= n - 70);
  const recentLows = lows.filter((p) => p.idx >= n - 70);
  const buffer = atr2 * 0.08;
  if (recentHighs.length >= 3) {
    const hs = recentHighs.slice(-3);
    const maxH = Math.max(...hs.map((h) => h.price));
    const minH = Math.min(...hs.map((h) => h.price));
    const spaced = hs[1].idx - hs[0].idx >= 3 && hs[2].idx - hs[1].idx >= 3 && hs[2].idx - hs[0].idx <= 60;
    if (spaced && maxH - minH <= tol * 1.25) {
      const betweenLows = recentLows.filter((l) => l.idx > hs[0].idx && l.idx < hs[2].idx);
      const neckline = betweenLows.length > 0 ? Math.min(...betweenLows.map((l) => l.price)) : null;
      const confirmed = neckline !== null && last.close < neckline - buffer;
      out.push({
        id: "triple_top",
        patternName: "Triple Top",
        patternNamePt: "Topo Triplo",
        family: "reversal",
        directionBias: "bearish",
        patternType: "reversal",
        confirmed,
        confirmationStatus: confirmed ? "confirmed" : "forming",
        candleIndexes: indexList(candles, hs[0].idx, n - 1),
        geometry: `Tr\xEAs topos pr\xF3ximos (${hs.map((h) => round(h.price, 5)).join(", ")}; amplitude ${round(maxH - minH, 5)} <= toler\xE2ncia ${round(tol * 1.25, 5)}).`,
        necklineOrBreakout: neckline === null ? null : round(neckline, 8),
        invalidation: `Fechamento acima de ${round(maxH + buffer, 5)} invalida o topo triplo.`,
        strengthScore: round(clamp(0.55 + (1 - (maxH - minH) / Math.max(tol * 1.25, 1e-9)) * 0.18 + (confirmed ? 0.15 : 0), 0, 0.95), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Topo triplo exige confirma\xE7\xE3o abaixo do neckline (linha dos vales intermedi\xE1rios)."]
      });
    }
  }
  if (recentLows.length >= 3) {
    const ls = recentLows.slice(-3);
    const maxL = Math.max(...ls.map((l) => l.price));
    const minL = Math.min(...ls.map((l) => l.price));
    const spaced = ls[1].idx - ls[0].idx >= 3 && ls[2].idx - ls[1].idx >= 3 && ls[2].idx - ls[0].idx <= 60;
    if (spaced && maxL - minL <= tol * 1.25) {
      const betweenHighs = recentHighs.filter((h) => h.idx > ls[0].idx && h.idx < ls[2].idx);
      const neckline = betweenHighs.length > 0 ? Math.max(...betweenHighs.map((h) => h.price)) : null;
      const confirmed = neckline !== null && last.close > neckline + buffer;
      out.push({
        id: "triple_bottom",
        patternName: "Triple Bottom",
        patternNamePt: "Fundo Triplo",
        family: "reversal",
        directionBias: "bullish",
        patternType: "reversal",
        confirmed,
        confirmationStatus: confirmed ? "confirmed" : "forming",
        candleIndexes: indexList(candles, ls[0].idx, n - 1),
        geometry: `Tr\xEAs fundos pr\xF3ximos (${ls.map((l) => round(l.price, 5)).join(", ")}; amplitude ${round(maxL - minL, 5)} <= toler\xE2ncia ${round(tol * 1.25, 5)}).`,
        necklineOrBreakout: neckline === null ? null : round(neckline, 8),
        invalidation: `Fechamento abaixo de ${round(minL - buffer, 5)} invalida o fundo triplo.`,
        strengthScore: round(clamp(0.55 + (1 - (maxL - minL) / Math.max(tol * 1.25, 1e-9)) * 0.18 + (confirmed ? 0.15 : 0), 0, 0.95), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Fundo triplo exige confirma\xE7\xE3o acima do neckline (linha dos picos intermedi\xE1rios)."]
      });
    }
  }
  const h2 = recentHighs.slice(-2);
  const l2 = recentLows.slice(-2);
  if (h2.length === 2 && l2.length === 2 && h2[1].idx - h2[0].idx >= 3 && l2[1].idx - l2[0].idx >= 3 && h2[0].idx >= n - 60 && l2[0].idx >= n - 60) {
    const highsDown = h2[1].price < h2[0].price - tol * 0.25;
    const lowsUp = l2[1].price > l2[0].price + tol * 0.25;
    const r1 = h2[0].price - l2[0].price;
    const r2 = h2[1].price - l2[1].price;
    const converged = r1 > 0 && r2 > 0 && r2 < r1 * 0.82;
    const highOverlap = l2[0].price < h2[1].price && l2[1].price < h2[0].price;
    if (highsDown && lowsUp && converged && highOverlap) {
      const upper = Math.max(h2[0].price, h2[1].price);
      const breakUp = last.close > upper + buffer && last.close > h2[1].price;
      const lower = Math.max(h2[1].idx, l2[1].idx) >= 0 ? Math.min(l2[0].price, l2[1].price) : l2[1].price;
      const breakDown = last.close < lower - buffer && last.close < l2[1].price;
      const confirmed = breakUp || breakDown;
      const bias = breakUp ? "bullish" : breakDown ? "bearish" : "neutral";
      out.push({
        id: "symmetrical_triangle",
        patternName: "Symmetrical Triangle",
        patternNamePt: "Tri\xE2ngulo Sim\xE9trico",
        family: "triangle",
        directionBias: bias,
        patternType: "bilateral",
        confirmed,
        confirmationStatus: confirmed ? "confirmed" : "forming",
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos descendentes (${round(h2[0].price, 5)} \u2192 ${round(h2[1].price, 5)}) e fundos ascendentes (${round(l2[0].price, 5)} \u2192 ${round(l2[1].price, 5)}); range ${round(r1, 5)} \u2192 ${round(r2, 5)} (converg\xEAncia).`,
        necklineOrBreakout: round(breakUp ? upper : breakDown ? lower : upper, 8),
        invalidation: "Fechamento de volta ao interior ap\xF3s rompimento invalida o gatilho; sem rompimento, a figura permanece bilateral.",
        strengthScore: round(clamp(0.45 + (1 - r2 / r1) * 0.3 + (confirmed ? 0.15 : 0), 0.35, 0.9), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Tri\xE2ngulo sim\xE9trico \xE9 bilateral at\xE9 o rompimento; n\xE3o antecipa dire\xE7\xE3o."]
      });
    }
  }
  if (h2.length === 2 && l2.length === 2) {
    const highsFlat = Math.abs(h2[1].price - h2[0].price) <= tol;
    const lowsFlat = Math.abs(l2[1].price - l2[0].price) <= tol;
    const spanOk = h2[1].idx - h2[0].idx >= 4 && l2[1].idx - l2[0].idx >= 4 && Math.max(h2[1].idx, l2[1].idx) - Math.min(h2[0].idx, l2[0].idx) <= 60;
    const rangeTop = Math.max(h2[0].price, h2[1].price);
    const rangeBottom = Math.min(l2[0].price, l2[1].price);
    if (highsFlat && lowsFlat && spanOk && rangeTop > rangeBottom + atr2 * 0.8) {
      const breakUp = last.close > rangeTop + buffer;
      const breakDown = last.close < rangeBottom - buffer;
      const confirmed = breakUp || breakDown;
      out.push({
        id: "rectangle_range",
        patternName: "Rectangle / Trading Range",
        patternNamePt: "Ret\xE2ngulo / Faixa Lateral",
        family: "channel_rectangle",
        directionBias: breakUp ? "bullish" : breakDown ? "bearish" : "neutral",
        patternType: "bilateral",
        confirmed,
        confirmationStatus: confirmed ? "confirmed" : "forming",
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos est\xE1veis ~${round(rangeTop, 5)} e fundos est\xE1veis ~${round(rangeBottom, 5)} ( amplitudes ${round(Math.abs(h2[1].price - h2[0].price), 5)} e ${round(Math.abs(l2[1].price - l2[0].price), 5)} <= ${round(tol, 5)}).`,
        necklineOrBreakout: round(breakUp ? rangeTop : breakDown ? rangeBottom : rangeTop, 8),
        invalidation: "Sem rompimento com fechamento, a faixa permanece bilateral; falso rompimento retorna ao range.",
        strengthScore: round(clamp(0.45 + (1 - (Math.abs(h2[1].price - h2[0].price) + Math.abs(l2[1].price - l2[0].price)) / (tol * 2.2)) * 0.2 + (confirmed ? 0.15 : 0), 0.35, 0.88), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Ret\xE2ngulo exige rompimento confirmado para dire\xE7\xE3o; dentro da faixa o vi\xE9s \xE9 neutro."]
      });
    }
  }
  if (h2.length === 2 && l2.length === 2) {
    const dh = h2[1].price - h2[0].price;
    const dl = l2[1].price - l2[0].price;
    const sameDir = dh > tol * 0.45 && dl > tol * 0.45 || dh < -tol * 0.45 && dl < -tol * 0.45;
    const slopeRatio = Math.abs(dh) > 1e-9 && Math.abs(dl) > 1e-9 ? Math.max(Math.abs(dh), Math.abs(dl)) / Math.min(Math.abs(dh), Math.abs(dl)) : 99;
    const spanOk = h2[1].idx - h2[0].idx >= 4 && l2[1].idx - l2[0].idx >= 4 && Math.max(h2[1].idx, l2[1].idx) - Math.min(h2[0].idx, l2[0].idx) <= 60;
    if (sameDir && slopeRatio <= 2.4 && spanOk) {
      const up = dh > 0;
      const breakWith = up ? last.close > Math.max(h2[0].price, h2[1].price) + buffer : last.close < Math.min(l2[0].price, l2[1].price) - buffer;
      const breakAgainst = up ? last.close < Math.min(l2[0].price, l2[1].price) - buffer : last.close > Math.max(h2[0].price, h2[1].price) + buffer;
      out.push({
        id: up ? "ascending_channel" : "descending_channel",
        patternName: up ? "Ascending Channel" : "Descending Channel",
        patternNamePt: up ? "Canal Ascendente" : "Canal Descendente",
        family: "channel_rectangle",
        directionBias: breakAgainst ? up ? "bearish" : "bullish" : up ? "bullish" : "bearish",
        patternType: "continuation",
        confirmed: breakWith || breakAgainst,
        confirmationStatus: breakWith || breakAgainst ? "confirmed" : "forming",
        candleIndexes: indexList(candles, Math.min(h2[0].idx, l2[0].idx), n - 1),
        geometry: `Topos e fundos ${up ? "ascendentes" : "descendentes"} com inclina\xE7\xF5es proporcionais (${round(dh, 5)} / ${round(dl, 5)}).`,
        necklineOrBreakout: round(up ? Math.max(h2[0].price, h2[1].price) : Math.min(l2[0].price, l2[1].price), 8),
        invalidation: up ? "Fechamento abaixo do canal ascendente sugere perda de continuidade." : "Fechamento acima do canal descendente sugere perda de continuidade.",
        strengthScore: round(clamp(0.45 + (sameDir ? 0.12 : 0) + (breakWith || breakAgainst ? 0.12 : 0), 0.35, 0.82), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Canal \xE9 contexto de continua\xE7\xE3o; rompimentos contra o canal podem indicar revers\xE3o."]
      });
    }
  }
  if (n >= 24) {
    const winLen = Math.min(48, n);
    const win = candles.slice(-winLen);
    const third = Math.floor(winLen / 3);
    const avgOf = (arr) => arr.reduce((a, c) => a + c.close, 0) / Math.max(1, arr.length);
    const first = win.slice(0, third);
    const middle = win.slice(third, 2 * third);
    const lastThird = win.slice(2 * third);
    const a1 = avgOf(first);
    const am = avgOf(middle);
    const a3 = avgOf(lastThird);
    const rimHigh = Math.max(...first.map((c) => c.high), ...lastThird.map((c) => c.high));
    const rimLow = Math.min(...first.map((c) => c.low), ...lastThird.map((c) => c.low));
    const midLow = Math.min(...middle.map((c) => c.low));
    const midHigh = Math.max(...middle.map((c) => c.high));
    const depthDown = Math.max(a1, a3) - Math.min(am, midLow) >= atr2 * 1.1;
    const depthUp = Math.max(am, midHigh) - Math.min(a1, a3) >= atr2 * 1.1;
    const roundingBottom = depthDown && am < a1 - atr2 * 0.35 && am < a3 - atr2 * 0.25 && midLow <= rimLow + atr2 * 0.15 && a3 > am + atr2 * 0.2;
    if (roundingBottom) {
      const breakout = last.close > rimHigh + buffer;
      out.push({
        id: "rounding_bottom",
        patternName: "Rounding Bottom",
        patternNamePt: "Fundo Arredondado",
        family: "rounding",
        directionBias: "bullish",
        patternType: "reversal",
        confirmed: breakout,
        confirmationStatus: breakout ? "confirmed" : "forming",
        candleIndexes: indexList(candles, n - winLen, n - 1),
        geometry: `Formato em U aproximado: m\xE9dias das ter\xE7as partes ${round(a1, 5)} \u2192 ${round(am, 5)} \u2192 ${round(a3, 5)}; m\xEDnima central ${round(midLow, 5)}; borda ${round(rimHigh, 5)}.`,
        necklineOrBreakout: round(rimHigh, 8),
        invalidation: `Fechamento abaixo da m\xEDnima central (${round(midLow, 5)}) invalida o fundo arredondado.`,
        strengthScore: round(clamp(0.45 + (breakout ? 0.18 : 0) + clamp((Math.max(a1, a3) - am) / (atr2 * 3), 0, 0.2), 0.35, 0.88), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Fundo arredondado depende de confirma\xE7\xE3o acima da borda; formato em U \xE9 aproximado por ter\xE7os."]
      });
      if (winLen >= 30) {
        const handle = win.slice(-Math.min(8, Math.floor(winLen * 0.22)));
        const handleHigh = Math.max(...handle.map((c) => c.high));
        const handleLow = Math.min(...handle.map((c) => c.low));
        const cupDepth = rimHigh - midLow;
        const handleDepth = handleHigh - handleLow;
        const shallow = handleDepth <= Math.max(cupDepth * 0.45, atr2 * 0.4);
        const aboveMid = handleLow >= midLow + cupDepth * 0.45;
        const nearRim = rimHigh - handleHigh <= Math.max(cupDepth * 0.3, atr2 * 0.6);
        if (shallow && aboveMid && nearRim && cupDepth > atr2 * 1.4) {
          const confirmed = last.close > rimHigh + buffer;
          out.push({
            id: "cup_handle",
            patternName: "Cup and Handle",
            patternNamePt: "X\xEDcara com Al\xE7a",
            family: "cup_handle",
            directionBias: "bullish",
            patternType: "continuation",
            confirmed,
            confirmationStatus: confirmed ? "confirmed" : "forming",
            candleIndexes: indexList(candles, n - winLen, n - 1),
            geometry: `X\xEDcara aproximada (profundidade ${round(cupDepth, 5)}) com al\xE7a rasa de ${handle.length} candles (profundidade ${round(handleDepth, 5)}) pr\xF3xima \xE0 borda ${round(rimHigh, 5)}.`,
            necklineOrBreakout: round(rimHigh, 8),
            invalidation: `Queda abaixo da m\xEDnima da al\xE7a (${round(handleLow, 5)}) ou da metade da x\xEDcara invalida a figura.`,
            strengthScore: round(clamp(0.5 + (confirmed ? 0.18 : 0) + (shallow ? 0.08 : 0), 0.35, 0.88), 2),
            source: "geometry",
            limitations: [GEOMETRY_LIMITATION, "X\xEDcara com al\xE7a \xE9 aproxima\xE7\xE3o geom\xE9trica grosseira (sem escala de tempo/pre\xE7o absoluta)."]
          });
        }
      }
    }
    const roundingTop = depthUp && am > a1 + atr2 * 0.35 && am > a3 + atr2 * 0.25 && midHigh >= rimHigh - atr2 * 0.15 && a3 < am - atr2 * 0.2;
    if (roundingTop) {
      const breakdown = last.close < rimLow - buffer;
      out.push({
        id: "rounding_top",
        patternName: "Rounding Top",
        patternNamePt: "Topo Arredondado",
        family: "rounding",
        directionBias: "bearish",
        patternType: "reversal",
        confirmed: breakdown,
        confirmationStatus: breakdown ? "confirmed" : "forming",
        candleIndexes: indexList(candles, n - winLen, n - 1),
        geometry: `Formato de c\xFApula aproximado: m\xE9dias das ter\xE7as partes ${round(a1, 5)} \u2192 ${round(am, 5)} \u2192 ${round(a3, 5)}; m\xE1xima central ${round(midHigh, 5)}; borda ${round(rimLow, 5)}.`,
        necklineOrBreakout: round(rimLow, 8),
        invalidation: `Fechamento acima da m\xE1xima central (${round(midHigh, 5)}) invalida o topo arredondado.`,
        strengthScore: round(clamp(0.45 + (breakdown ? 0.18 : 0) + clamp((am - Math.min(a1, a3)) / (atr2 * 3), 0, 0.2), 0.35, 0.88), 2),
        source: "geometry",
        limitations: [GEOMETRY_LIMITATION, "Topo arredondado depende de confirma\xE7\xE3o abaixo da borda; formato \xE9 aproximado por ter\xE7os."]
      });
    }
  }
  return out;
}
function analyzeChartPatternEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const limitations = [
    "Figuras gr\xE1ficas s\xE3o reconhecidas por regras geom\xE9tricas sobre candles fechados; padr\xF5es em forma\xE7\xE3o n\xE3o s\xE3o confirma\xE7\xE3o.",
    "Reconhecimento \xE9 heur\xEDstico e pode falhar em gr\xE1ficos ruidosos ou escalas n\xE3o calibradas.",
    "For\xE7a da figura \xE9 heur\xEDstica interna; n\xE3o representa probabilidade de rompimento."
  ];
  const usedData = ["candles fechados", "detector legado de figuras (chartPatterns.ts)", "detectores geom\xE9tricos complementares (triplas, tri\xE2ngulo sim\xE9trico, ret\xE2ngulo, canal, arredondamento, x\xEDcara)"];
  if (candles.length < CONFIG.minCandlesForAnalysis) {
    const data2 = {
      patterns: [],
      confirmedPatterns: [],
      formingPatterns: [],
      supportResistance: { support: null, resistance: null },
      netDirection: "no_edge",
      netScore: 0,
      limitations: [...limitations, "Candles fechados insuficientes."]
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: data2.limitations,
      warnings: ["S\xE9rie fechada insuficiente para figuras gr\xE1ficas."],
      evidence: []
    };
    return engineResult("chartPatterns", startedAt, output2);
  }
  let legacyMatches = [];
  try {
    legacyMatches = detectChartPatterns(candles);
  } catch {
    legacyMatches = [];
  }
  const legacy = legacyMatches.map((f) => mapLegacy(f, candles));
  let geometry = [];
  try {
    geometry = detectGeometryPatterns(ctx);
  } catch {
    geometry = [];
  }
  const byId = /* @__PURE__ */ new Map();
  for (const p of [...legacy, ...geometry]) {
    const prev = byId.get(p.id);
    if (!prev || p.strengthScore > prev.strengthScore) byId.set(p.id, p);
  }
  const patterns = Array.from(byId.values()).sort((a, b) => b.strengthScore - a.strengthScore).slice(0, 14);
  const confirmedPatterns = patterns.filter((p) => p.confirmed);
  const formingPatterns = patterns.filter((p) => !p.confirmed);
  let signed = 0;
  let totalWeight = 0;
  for (const p of patterns) {
    const sign = p.directionBias === "bullish" ? 1 : p.directionBias === "bearish" ? -1 : 0;
    const w = p.strengthScore * (p.confirmed ? 1 : 0.45);
    signed += sign * w;
    if (sign !== 0) totalWeight += w;
  }
  const directional = patterns.filter((p) => p.directionBias !== "neutral").length;
  const netScore = totalWeight > 0 ? Math.round(clamp(signed / totalWeight * 100 * Math.min(1, 0.4 + directional * 0.15), -100, 100)) : 0;
  const netDirection = netScore > 12 ? "bullish" : netScore < -12 ? "bearish" : "neutral";
  const support = ctx.advanced?.nearestSupport?.price ?? ctx.structure?.support ?? null;
  const resistance = ctx.advanced?.nearestResistance?.price ?? ctx.structure?.resistance ?? null;
  const data = {
    patterns,
    confirmedPatterns,
    formingPatterns,
    supportResistance: {
      support: support === null ? null : round(support, 8),
      resistance: resistance === null ? null : round(resistance, 8)
    },
    netDirection,
    netScore,
    limitations
  };
  const avgStrength = patterns.length > 0 ? patterns.reduce((a, p) => a + p.strengthScore, 0) / patterns.length : 0;
  const confidence = clamp(Math.round(25 + patterns.length * 6 + confirmedPatterns.length * 5 + avgStrength * 16 - formingPatterns.length * 2), 0, 82);
  const evidence = [
    { label: "Figuras detectadas", value: `${patterns.length} (${confirmedPatterns.length} confirmadas, ${formingPatterns.length} em forma\xE7\xE3o)` },
    ...patterns.slice(0, 4).map((p) => ({ label: p.patternNamePt, value: `${p.directionBias} \xB7 ${p.confirmationStatus} \xB7 for\xE7a ${p.strengthScore.toFixed(2)}` })),
    { label: "Saldo direcional (interno)", value: `${netScore > 0 ? "+" : ""}${netScore}` }
  ];
  const warnings = uniqStrings([
    ...formingPatterns.length > 0 && confirmedPatterns.length === 0 ? ["Somente figuras em forma\xE7\xE3o: nenhuma confirma\xE7\xE3o por rompimento."] : [],
    ...patterns.some((p) => p.family === "reversal" && !p.confirmed) ? ["Figura de revers\xE3o sem confirma\xE7\xE3o: n\xE3o antecipar revers\xE3o."] : []
  ], 5);
  const output = {
    status: patterns.length === 0 ? "partial" : formingPatterns.length > confirmedPatterns.length ? "partial" : "success",
    data,
    bias: patterns.length === 0 ? "neutral" : netDirection,
    biasScore: netScore,
    confidence: patterns.length === 0 ? 28 : confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (candles.length >= 30 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${candles.length} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings: uniqStrings([
      ...warnings,
      ...patterns.length === 0 ? ["Nenhuma figura gr\xE1fica reconhecida nos candles fechados."] : []
    ], 5),
    evidence
  };
  return engineResult("chartPatterns", startedAt, output);
}

// src/lib/multiEngine/indicatorEngine.ts
function makeReading(partial) {
  const available = !!partial.available;
  return {
    id: partial.id,
    name: partial.name,
    value: available && partial.value !== void 0 ? partial.value : null,
    previous: available && partial.previous !== void 0 ? partial.previous : null,
    available,
    zone: partial.zone ?? (available ? "n/d" : "indispon\xEDvel"),
    signal: available ? partial.signal ?? "neutral" : "indisponivel",
    strength: available ? round(clamp(partial.strength ?? 0, 0, 1), 2) : 0,
    group: partial.group,
    formula: partial.formula,
    limitations: partial.limitations ?? []
  };
}
function analyzeIndicatorsEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const n = candles.length;
  const limitations = [
    "Indicadores calculados matematicamente sobre candles fechados extra\xEDdos por pixel; n\xE3o s\xE3o leituras de indicadores da corretora.",
    "Sinais e for\xE7as s\xE3o heur\xEDsticos internos e n\xE3o probabilidades calibradas.",
    "RSI/MACD/Estoc\xE1stico/Bollinger podem divergir do painel visual da IQ Option por diferen\xE7as de per\xEDodo/fonte.",
    "VWAP/OBV s\xF3 s\xE3o calculados com volume real fornecido; proxy de range n\xE3o \xE9 rotulado como volume."
  ];
  const usedData = ["candles fechados (OHLC)", "fun\xE7\xF5es matem\xE1ticas TA (SMA/EMA/RSI/MACD/Bollinger/ATR/ADX/Stoch/CCI/W%R/ROC/Momentum)"];
  if (ctx.volumes) usedData.push("volume real fornecido");
  if (n < CONFIG.minCandlesForAnalysis) {
    const empty = {
      readings: [],
      rsi14: null,
      rsi7: null,
      macd: { line: null, signal: null, histogram: null, prevHistogram: null },
      bollinger: { upper: null, middle: null, lower: null, bandwidth: null, percentB: null, period: 20, stdDev: 2 },
      atr14: null,
      atrPct: null,
      adx14: null,
      stochastic: { k: null, d: null, zone: "indispon\xEDvel" },
      cci20: null,
      williamsR: null,
      momentum10: null,
      roc5: null,
      vwap: null,
      obv: null,
      volumeAvailable: false,
      confluenceScore: 0,
      groupedBias: { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 },
      redundancyNotes: ["Candles fechados insuficientes para indicadores."],
      summary: "Indicadores indispon\xEDveis: menos de 5 candles fechados."
    };
    const output2 = {
      status: "insufficient_data",
      data: empty,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados."],
      warnings: ["S\xE9rie fechada insuficiente para indicadores."],
      evidence: []
    };
    return engineResult("indicators", startedAt, output2);
  }
  const d = ctx.derived;
  const { closes, highs, lows } = d;
  const volumes = ctx.volumes && ctx.volumes.length === n ? ctx.volumes : null;
  const last = candles[n - 1];
  const rsi14Arr = rsi(closes, 14);
  const rsi7Arr = rsi(closes, 7);
  const rsi14 = lastValue(rsi14Arr);
  const rsi14Prev = prevValue(rsi14Arr, 1);
  const rsi7 = lastValue(rsi7Arr);
  const rsi7Prev = prevValue(rsi7Arr, 1);
  const macdArr = macd(closes, 12, 26, 9);
  const macdLast = macdArr[n - 1] ?? null;
  const macdPrev = macdArr[n - 2] ?? null;
  const bbArr = bollingerBands(closes, 20, 2);
  const bb = bbArr[n - 1] ?? null;
  const bbPrev = bbArr[n - 2] ?? null;
  const atrArr = atr(highs, lows, closes, 14);
  const atr14 = lastValue(atrArr);
  const atrPctArr = atrPercent(atrArr, closes);
  const atrPct = lastValue(atrPctArr);
  const adxArr = adx(highs, lows, closes, 14);
  const adx14 = lastValue(adxArr);
  const stochArr = stochastic(highs, lows, closes, 14, 3, 3);
  const stoch = stochArr[n - 1] ?? null;
  const stochPrev = stochArr[n - 2] ?? null;
  const cciArr = cci(highs, lows, closes, 20);
  const cci20 = lastValue(cciArr);
  const cciPrev = prevValue(cciArr, 1);
  const wrArr = williamsR(highs, lows, closes, 14);
  const wr = lastValue(wrArr);
  const wrPrev = prevValue(wrArr, 1);
  const rocArr = roc(closes, 5);
  const roc5 = lastValue(rocArr);
  const rocPrev = prevValue(rocArr, 1);
  const momArr = momentum(closes, 10);
  const mom10 = lastValue(momArr);
  const momPrev = prevValue(momArr, 1);
  let vwap = null;
  let vwapPrev = null;
  let obv = null;
  let obvPrev = null;
  let obvSlopeUp = false;
  if (volumes) {
    const calcVwap = (end, period = 20) => {
      const start = Math.max(0, end - period + 1);
      let pv = 0;
      let vv = 0;
      for (let i = start; i <= end; i++) {
        const tp = (highs[i] + lows[i] + closes[i]) / 3;
        pv += tp * volumes[i];
        vv += volumes[i];
      }
      return vv > 0 ? pv / vv : null;
    };
    vwap = calcVwap(n - 1);
    vwapPrev = n >= 21 ? calcVwap(n - 2) : vwap;
    let acc = 0;
    const obvSeries = [0];
    for (let i = 1; i < n; i++) {
      if (closes[i] > closes[i - 1]) acc += volumes[i];
      else if (closes[i] < closes[i - 1]) acc -= volumes[i];
      obvSeries.push(acc);
    }
    obv = obvSeries[n - 1];
    obvPrev = n >= 2 ? obvSeries[n - 2] : null;
    obvSlopeUp = obvPrev !== null && obv !== null ? obv >= obvPrev : false;
  }
  const readings = [];
  const push = (r) => readings.push(r);
  const rsiZone = (v) => v === null ? "indispon\xEDvel" : v >= 70 ? "sobrecompra" : v <= 30 ? "sobrevenda" : v >= 55 ? "for\xE7a compradora" : v <= 45 ? "for\xE7a vendedora" : "neutro";
  const rsiSignal = (v) => {
    if (v === null) return "indisponivel";
    if (v >= 70) return "bearish";
    if (v > 55) return "bullish";
    if (v <= 30) return "bullish";
    if (v < 45) return "bearish";
    return "neutral";
  };
  const rsiStrength = (v) => {
    if (v === null) return 0;
    if (v >= 70) return clamp(0.35 + (v - 70) / 60, 0.35, 0.75);
    if (v <= 30) return clamp(0.35 + (30 - v) / 60, 0.35, 0.75);
    return clamp(Math.abs(v - 50) / 24, 0.15, 0.9);
  };
  push(makeReading({
    id: "rsi14",
    name: "RSI 14",
    group: "momentum",
    formula: "RSI = 100 - 100/(1 + m\xE9diaGanhos/m\xE9diaPerdas), Wilder 14",
    value: rsi14,
    previous: rsi14Prev,
    available: rsi14 !== null,
    zone: rsiZone(rsi14),
    signal: rsiSignal(rsi14),
    strength: rsiStrength(rsi14),
    limitations: ["Sobrecompra/sobrevenda podem persistir em tend\xEAncias fortes; leitura isolada n\xE3o confirma revers\xE3o."]
  }));
  push(makeReading({
    id: "rsi7",
    name: "RSI 7",
    group: "momentum",
    formula: "RSI curto per\xEDodo 7",
    value: rsi7,
    previous: rsi7Prev,
    available: rsi7 !== null,
    zone: rsiZone(rsi7),
    signal: rsiSignal(rsi7),
    strength: rsiStrength(rsi7),
    limitations: ["Mais sens\xEDvel a ru\xEDdo; usar como contexto, n\xE3o confirma\xE7\xE3o isolada."]
  }));
  const histScale = Math.max(atr14 ?? 0, 1e-4);
  const hist = macdLast?.histogram ?? null;
  const prevHist = macdPrev?.histogram ?? null;
  const macdSignal = hist === null ? "indisponivel" : hist > 0 ? "bullish" : hist < 0 ? "bearish" : "neutral";
  const macdStrength = hist === null ? 0 : clamp(Math.abs(hist) / (histScale * 0.8), 0.15, 0.9);
  push(makeReading({
    id: "macd",
    name: "MACD 12/26/9",
    group: "momentum",
    formula: "MACD = EMA12 - EMA26; sinal = EMA9(MACD); histograma = MACD - sinal",
    value: macdLast?.macd ?? null,
    previous: macdPrev?.macd ?? null,
    available: macdLast !== null,
    zone: macdLast ? hist > 0 ? "histograma positivo" : hist < 0 ? "histograma negativo" : "neutro" : "indispon\xEDvel",
    signal: macdSignal,
    strength: macdStrength,
    limitations: ["Necessita >= 35 candles fechados; em s\xE9ries curtas fica indispon\xEDvel."]
  }));
  const bbSignal = !bb ? "indisponivel" : bb.percentB >= 0.95 ? "bearish" : bb.percentB <= 0.05 ? "bullish" : bb.percentB > 0.55 ? "bullish" : bb.percentB < 0.45 ? "bearish" : "neutral";
  const bbStrength = !bb ? 0 : clamp(Math.abs(bb.percentB - 0.5) * 1.4 + (bb.percentB >= 0.95 || bb.percentB <= 0.05 ? 0.2 : 0), 0.1, 0.85);
  push(makeReading({
    id: "bollinger",
    name: "Bollinger 20/2",
    group: "volatility",
    formula: "Banda = SMA20 \xB1 2\xB7desvio-padr\xE3o; %B = (pre\xE7o - inferior)/(superior - inferior)",
    value: bb?.percentB ?? null,
    previous: bbPrev?.percentB ?? null,
    available: !!bb,
    zone: !bb ? "indispon\xEDvel" : bb.percentB >= 0.95 ? "acima/na banda superior" : bb.percentB <= 0.05 ? "abaixo/na banda inferior" : bb.percentB > 0.8 ? "banda superior" : bb.percentB < 0.2 ? "banda inferior" : "entre bandas",
    signal: bbSignal,
    strength: bbStrength,
    limitations: ["Em tend\xEAncia forte o pre\xE7o pode permanecer na banda (walking); extremos n\xE3o garantem revers\xE3o."]
  }));
  push(makeReading({
    id: "atr14",
    name: "ATR 14",
    group: "volatility",
    formula: "ATR = m\xE9dia m\xF3vel (Wilder) do True Range (14)",
    value: atr14,
    previous: prevValue(atrArr, 1),
    available: atr14 !== null,
    zone: atrPct === null ? "indispon\xEDvel" : `${round(atrPct, 4)}% do pre\xE7o`,
    signal: "neutral",
    strength: 0,
    limitations: ["Mede volatilidade, n\xE3o dire\xE7\xE3o."]
  }));
  push(makeReading({
    id: "adx14",
    name: "ADX 14",
    group: "trend",
    formula: "ADX = m\xE9dia de DX (+DI/-DI), Wilder 14",
    value: adx14,
    previous: prevValue(adxArr, 1),
    available: adx14 !== null,
    zone: adx14 === null ? "indispon\xEDvel" : adx14 >= 25 ? "tend\xEAncia forte" : adx14 < 18 ? "tend\xEAncia fraca/lateral" : "transi\xE7\xE3o",
    signal: "neutral",
    strength: adx14 === null ? 0 : clamp(adx14 / 50, 0.1, 0.8),
    limitations: ["ADX mede for\xE7a da tend\xEAncia, n\xE3o dire\xE7\xE3o; requer >= 28 candles fechados."]
  }));
  const stochK = stoch?.k ?? null;
  const stochD = stoch?.d ?? null;
  const stochZone = stochK === null ? "indispon\xEDvel" : stochK >= 80 ? "sobrecompra" : stochK <= 20 ? "sobrevenda" : "zona intermedi\xE1ria";
  const stochSignal = stochK === null || stochD === null ? "indisponivel" : stochK > stochD ? stochK < 80 ? "bullish" : "neutral" : stochK < stochD ? stochK > 20 ? "bearish" : "neutral" : "neutral";
  push(makeReading({
    id: "stochastic",
    name: "Estoc\xE1stico 14,3,3",
    group: "oscillator",
    formula: "%K = 100\xB7(fech - m\xEDn14)/(m\xE1x14 - m\xEDn14), suavizado; %D = SMA3(%K)",
    value: stochK,
    previous: stochPrev?.k ?? null,
    available: stochK !== null && stochD !== null,
    zone: stochZone,
    signal: stochSignal,
    strength: stochK !== null && stochD !== null ? clamp(Math.abs(stochK - stochD) / 30, 0.1, 0.75) : 0,
    limitations: ["Em tend\xEAncia forte pode permanecer em sobrecompra/sobrevenda."]
  }));
  const cciSignal = cci20 === null ? "indisponivel" : cci20 > 100 ? "bullish" : cci20 < -100 ? "bearish" : cci20 > 20 ? "bullish" : cci20 < -20 ? "bearish" : "neutral";
  push(makeReading({
    id: "cci20",
    name: "CCI 20",
    group: "oscillator",
    formula: "CCI = (TP - SMA20(TP)) / (0,015 \xB7 desvio m\xE9dio)",
    value: cci20,
    previous: cciPrev,
    available: cci20 !== null,
    zone: cci20 === null ? "indispon\xEDvel" : cci20 > 100 ? "sobrecompra forte" : cci20 < -100 ? "sobrevenda forte" : "normal",
    signal: cciSignal,
    strength: cci20 === null ? 0 : clamp(Math.abs(cci20) / 220, 0.1, 0.8),
    limitations: ["Oscilador sens\xEDvel a ru\xEDdo; extremos podem persistir."]
  }));
  const wrSignal = wr === null ? "indisponivel" : wr > -20 ? "bearish" : wr < -80 ? "bullish" : wr > -50 ? "bearish" : "bullish";
  push(makeReading({
    id: "williamsR",
    name: "Williams %R 14",
    group: "oscillator",
    formula: "%R = -100\xB7(m\xE1x14 - fech)/(m\xE1x14 - m\xEDn14)",
    value: wr,
    previous: wrPrev,
    available: wr !== null,
    zone: wr === null ? "indispon\xEDvel" : wr > -20 ? "sobrecompra" : wr < -80 ? "sobrevenda" : "intermedi\xE1rio",
    signal: wrSignal,
    strength: wr === null ? 0 : clamp(Math.abs(wr + 50) / 55, 0.1, 0.8),
    limitations: ["Leitura de revers\xE3o em extremos exige confirma\xE7\xE3o de pre\xE7o."]
  }));
  const rocSignal = roc5 === null ? "indisponivel" : roc5 > 0.02 ? "bullish" : roc5 < -0.02 ? "bearish" : "neutral";
  push(makeReading({
    id: "roc5",
    name: "ROC 5",
    group: "momentum",
    formula: "ROC = (fech/fech[-5] - 1)\xB7100",
    value: roc5,
    previous: rocPrev,
    available: roc5 !== null,
    zone: roc5 === null ? "indispon\xEDvel" : roc5 > 0 ? "varia\xE7\xE3o positiva" : roc5 < 0 ? "varia\xE7\xE3o negativa" : "est\xE1vel",
    signal: rocSignal,
    strength: roc5 === null ? 0 : clamp(Math.abs(roc5) / 0.6, 0.1, 0.7),
    limitations: ["Normalizado em % do pre\xE7o; comparar com volatilidade do timeframe."]
  }));
  const momSignal = mom10 === null ? "indisponivel" : mom10 > 0 ? "bullish" : mom10 < 0 ? "bearish" : "neutral";
  push(makeReading({
    id: "momentum10",
    name: "Momentum 10",
    group: "momentum",
    formula: "Momento = fech - fech[-10]",
    value: mom10,
    previous: momPrev,
    available: mom10 !== null,
    zone: mom10 === null ? "indispon\xEDvel" : mom10 > 0 ? "positivo" : mom10 < 0 ? "negativo" : "neutro",
    signal: momSignal,
    strength: mom10 === null ? 0 : clamp(Math.abs(mom10) / Math.max(atr14 ?? 0, 1e-4) / 2.5, 0.1, 0.75),
    limitations: ["Escala depende do ativo; em s\xE9ries curtas pode ser ruidoso."]
  }));
  const vwapSignal = vwap === null ? "indisponivel" : last.close > vwap ? "bullish" : last.close < vwap ? "bearish" : "neutral";
  push(makeReading({
    id: "vwap",
    name: "VWAP 20 (volume real)",
    group: "trend",
    formula: "VWAP = \u03A3(TP\xB7Volume)/\u03A3(Volume) nas \xFAltimas 20 barras",
    value: vwap,
    previous: vwapPrev,
    available: vwap !== null && volumes !== null,
    zone: vwap === null ? "sem volume real" : last.close > vwap ? "pre\xE7o acima do VWAP" : "pre\xE7o abaixo do VWAP",
    signal: vwapSignal,
    strength: vwap === null ? 0 : clamp(Math.abs(last.close - vwap) / Math.max(atr14 ?? 1e-4, 1e-4), 0.15, 0.8),
    limitations: ["Sem volume real n\xE3o h\xE1 VWAP; proxy por range n\xE3o \xE9 usado como VWAP."]
  }));
  push(makeReading({
    id: "obv",
    name: "OBV (volume real)",
    group: "volume",
    formula: "OBV = soma acumulada de \xB1volume conforme dire\xE7\xE3o do fechamento",
    value: obv,
    previous: obvPrev,
    available: obv !== null && volumes !== null,
    zone: obv === null ? "sem volume real" : obvSlopeUp ? "inclina\xE7\xE3o compradora" : "inclina\xE7\xE3o vendedora",
    signal: obv === null ? "indisponivel" : obvSlopeUp ? "bullish" : "bearish",
    strength: obv === null ? 0 : 0.5,
    limitations: ["Calculado apenas com volume real; sem volume fica indispon\xEDvel."]
  }));
  const groupWeights = { momentum: 1, oscillator: 0.8, trend: 0.9, volatility: 0.45, volume: 0.6 };
  const sums = { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 };
  const weights = { trend: 0, momentum: 0, oscillator: 0, volatility: 0, volume: 0 };
  let directionalAbs = 0;
  let signedTotal = 0;
  for (const r of readings) {
    if (!r.available || r.signal === "indisponivel") continue;
    if (r.id === "atr14" || r.id === "adx14") continue;
    const sign = r.signal === "bullish" ? 1 : r.signal === "bearish" ? -1 : 0;
    if (sign === 0) continue;
    const w = groupWeights[r.group] ?? 0.6;
    const signed = sign * r.strength * w;
    sums[r.group] += signed;
    weights[r.group] += w;
    signedTotal += signed;
    directionalAbs += Math.abs(signed);
  }
  const groupedBias = {
    trend: weights.trend > 0 ? round(clamp(sums.trend / weights.trend, -1, 1), 2) : 0,
    momentum: weights.momentum > 0 ? round(clamp(sums.momentum / weights.momentum, -1, 1), 2) : 0,
    oscillator: weights.oscillator > 0 ? round(clamp(sums.oscillator / weights.oscillator, -1, 1), 2) : 0,
    volatility: weights.volatility > 0 ? round(clamp(sums.volatility / weights.volatility, -1, 1), 2) : 0,
    volume: weights.volume > 0 ? round(clamp(sums.volume / weights.volume, -1, 1), 2) : 0
  };
  const directionalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  const meanStrength = directionalWeight > 0 ? clamp(directionalAbs / directionalWeight, 0, 1) : 0;
  const magnitudeFactor = directionalAbs > 0 ? clamp(0.3 + meanStrength * 1.15, 0, 1) : 0;
  const confluenceScore = directionalAbs > 0 ? Math.round(clamp(Math.abs(signedTotal) / directionalAbs * 100 * magnitudeFactor, 0, 100)) : 0;
  const biasScore = directionalAbs > 0 ? Math.round(clamp(signedTotal / directionalAbs * 100 * magnitudeFactor, -100, 100)) : 0;
  const bias = biasScore >= 10 ? "bullish" : biasScore <= -10 ? "bearish" : "neutral";
  const redundancyNotes = uniqStrings([
    "RSI 14, RSI 7, MACD, ROC e Momentum pertencem \xE0 mesma fam\xEDlia de momento; o consenso aplica teto por fam\xEDlia para n\xE3o somar leituras redundantes.",
    "ADX e ATR s\xE3o filtros de for\xE7a/volatilidade (vi\xE9s neutro), n\xE3o votos direcionais.",
    ...ctx.visualRecognition?.rsiVisual?.rsiLineDetected ? [`Leitura visual de RSI (sem valor num\xE9rico): posi\xE7\xE3o ${ctx.visualRecognition.rsiVisual.position}, dire\xE7\xE3o ${ctx.visualRecognition.rsiVisual.direction}. N\xE3o usada como valor de RSI.`] : [],
    ...ctx.visualRecognition?.bollingerVisual?.upperDetected ? [`Bollinger visual detectado (bandas: ${ctx.visualRecognition.bollingerVisual.upperDetected ? "sup " : ""}${ctx.visualRecognition.bollingerVisual.middleDetected ? "m\xE9dia " : ""}${ctx.visualRecognition.bollingerVisual.lowerDetected ? "inf" : ""}); n\xE3o substitui o c\xE1lculo matem\xE1tico.`] : [],
    ...!volumes ? ["Volume real ausente: VWAP/OBV indispon\xEDveis (proxy de range n\xE3o \xE9 usado como volume)."] : [],
    ...n < 35 ? [`S\xE9rie com ${n} candles: MACD (35) e/ou ADX (28) podem estar indispon\xEDveis.`] : []
  ], 10);
  const availableCount = readings.filter((r) => r.available).length;
  const data = {
    readings,
    rsi14: rsi14 === null ? null : round(rsi14, 2),
    rsi7: rsi7 === null ? null : round(rsi7, 2),
    macd: {
      line: macdLast?.macd ?? null,
      signal: macdLast?.signal ?? null,
      histogram: hist,
      prevHistogram: prevHist
    },
    bollinger: {
      upper: bb?.upper ?? null,
      middle: bb?.middle ?? null,
      lower: bb?.lower ?? null,
      bandwidth: bb?.bandwidth ?? null,
      percentB: bb?.percentB ?? null,
      period: 20,
      stdDev: 2
    },
    atr14,
    atrPct,
    adx14,
    stochastic: { k: stochK, d: stochD, zone: stochZone },
    cci20: cci20 === null ? null : round(cci20, 2),
    williamsR: wr === null ? null : round(wr, 2),
    momentum10: mom10,
    roc5: roc5 === null ? null : round(roc5, 3),
    vwap,
    obv,
    volumeAvailable: volumes !== null,
    confluenceScore,
    groupedBias,
    redundancyNotes,
    summary: `RSI14 ${rsi14 === null ? "N/D" : round(rsi14, 1)}; MACD hist ${hist === null ? "N/D" : round(hist, 5)}; ADX ${adx14 === null ? "N/D" : round(adx14, 1)}; ${availableCount}/${readings.length} leituras dispon\xEDveis; vi\xE9s interno ${biasScore > 0 ? "+" : ""}${biasScore}.`
  };
  const evidence = [
    { label: "RSI 14 / RSI 7", value: `${rsi14 === null ? "N/D" : round(rsi14, 1)} / ${rsi7 === null ? "N/D" : round(rsi7, 1)}` },
    { label: "MACD histograma", value: hist === null ? "N/D" : `${round(hist, 5)} (anterior ${prevHist === null ? "N/D" : round(prevHist, 5)})` },
    { label: "Bollinger %B / bandwidth", value: `${bb ? round(bb.percentB, 2) : "N/D"} / ${bb ? round(bb.bandwidth, 2) : "N/D"}` },
    { label: "ADX 14 / ATR%", value: `${adx14 === null ? "N/D" : round(adx14, 1)} / ${atrPct === null ? "N/D" : round(atrPct, 3)}` },
    { label: "Conflu\xEAncia entre indicadores", value: `${confluenceScore}/100 (n\xE3o \xE9 probabilidade)` },
    ...volumes ? [{ label: "VWAP/OBV (volume real)", value: `${vwap === null ? "N/D" : round(vwap, 5)} / OBV ${obv === null ? "N/D" : round(obv, 2)}` }] : [{ label: "VWAP/OBV", value: "indispon\xEDveis (sem volume real)" }]
  ];
  const confidence = clamp(Math.round(30 + confluenceScore * 0.35 + Math.min(15, availableCount * 1.2) + (n >= 50 ? 8 : n >= 20 ? 4 : 0)), 0, 82);
  const status = n < 20 || macdLast === null || adx14 === null ? "partial" : "success";
  const warnings = uniqStrings([
    ...rsi14 !== null && (rsi14 >= 70 || rsi14 <= 30) ? [`RSI 14 em ${rsiZone(rsi14)}: leitura de exaust\xE3o exige confirma\xE7\xE3o de pre\xE7o.`] : [],
    ...bb && (bb.percentB >= 0.95 || bb.percentB <= 0.05) ? ["Pre\xE7o em extremo das bandas de Bollinger; pode ser continua\xE7\xE3o em tend\xEAncia forte."] : [],
    ...macdLast === null ? ["MACD indispon\xEDvel (menos de 35 candles fechados)."] : [],
    ...adx14 === null ? ["ADX indispon\xEDvel (menos de 28 candles fechados)."] : []
  ], 6);
  const output = {
    status,
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 35 ? 1 : n >= 20 ? 0.9 : 0.75), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...macdLast === null ? ["MACD 12/26/9"] : [],
      ...adx14 === null ? ["ADX 14"] : [],
      ...!volumes ? ["volume real (VWAP/OBV)"] : [],
      ...ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : []
    ], 6),
    limitations,
    warnings,
    evidence
  };
  return engineResult("indicators", startedAt, output);
}

// src/lib/multiEngine/movingAverageEngine.ts
function slopeDirection(slopeVal, threshold) {
  if (slopeVal === null || !Number.isFinite(slopeVal)) return "unknown";
  if (slopeVal > threshold) return "up";
  if (slopeVal < -threshold) return "down";
  return "flat";
}
function analyzeMovingAveragesEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const n = candles.length;
  const last = ctx.lastClosed;
  const limitations = [
    "M\xE9dias m\xF3veis calculadas sobre closes dos candles fechados extra\xEDdos (SMA/EMA matem\xE1ticas).",
    "A leitura visual de linhas/legendas \xE9 registrada separadamente e n\xE3o inventa per\xEDodos ausentes.",
    "Alinhamento e cruzamentos s\xE3o heur\xEDsticos internos, n\xE3o probabilidades."
  ];
  const usedData = ["candles fechados (closes)", "SMA/EMA matem\xE1ticas", "reconhecimento visual de linhas/legendas EMA (quando dispon\xEDvel)"];
  if (n < CONFIG.minCandlesForAnalysis || !last) {
    const data2 = {
      rows: [],
      alignment: {
        priceAboveEma20: null,
        priceAboveEma50: null,
        priceAboveEma100: null,
        ema20AboveEma50: null,
        ema50AboveEma100: null,
        order: "unknown"
      },
      crosses: [],
      visualLines: [],
      legendEntries: [],
      slopeSummary: "Dados insuficientes.",
      summary: "Candles fechados insuficientes para m\xE9dias m\xF3veis."
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados."],
      warnings: ["S\xE9rie fechada insuficiente para m\xE9dias m\xF3veis."],
      evidence: []
    };
    return engineResult("movingAverages", startedAt, output2);
  }
  const closes = ctx.derived.closes;
  const atr2 = Math.max(ctx.averageRange, 1e-4);
  const slopeThreshold = Math.max(atr2 * 0.03, Math.abs(last.close) * 2e-4);
  const priceTol = Math.max(atr2 * 0.02, Math.abs(last.close) * 5e-5);
  const specs = [
    { id: "ema9", type: "EMA", period: 9 },
    { id: "ema20", type: "EMA", period: 20 },
    { id: "ema50", type: "EMA", period: 50 },
    { id: "ema100", type: "EMA", period: 100 },
    { id: "ema200", type: "EMA", period: 200 },
    { id: "sma20", type: "SMA", period: 20 },
    { id: "sma50", type: "SMA", period: 50 },
    { id: "sma200", type: "SMA", period: 200 }
  ];
  const series = {};
  const rows = specs.map((s) => {
    const arr = s.type === "EMA" ? ema(closes, s.period) : sma(closes, s.period);
    series[s.id] = arr;
    const rawValue = arr[n - 1] ?? null;
    const prevRaw = n >= 2 ? arr[n - 2] ?? null : null;
    const value = rawValue !== null && Number.isFinite(rawValue) ? round(rawValue, 8) : null;
    const previous = prevRaw !== null && Number.isFinite(prevRaw) ? round(prevRaw, 8) : null;
    const slopeVal = value === null ? null : slope(arr, 4);
    const priceRelation = value === null ? "unknown" : Math.abs(last.close - value) <= priceTol ? "equal" : last.close > value ? "above" : "below";
    return {
      id: s.id,
      type: s.type,
      period: s.period,
      value,
      previous,
      slope: slopeVal === null ? null : round(slopeVal, 8),
      slopeDirection: slopeDirection(slopeVal, slopeThreshold),
      priceRelation,
      available: value !== null
    };
  });
  const rowById = Object.fromEntries(rows.map((r) => [r.id, r]));
  const val = (id) => rowById[id]?.value ?? null;
  const ema20 = val("ema20");
  const ema50 = val("ema50");
  const ema100 = val("ema100");
  const alignRel = (a, b) => a === null || b === null ? null : a > b;
  const priceAboveEma20 = ema20 === null ? null : last.close > ema20;
  const priceAboveEma50 = ema50 === null ? null : last.close > ema50;
  const priceAboveEma100 = ema100 === null ? null : last.close > ema100;
  const ema20AboveEma50 = alignRel(ema20, ema50);
  const ema50AboveEma100 = alignRel(ema50, ema100);
  let order = "unknown";
  if (ema20 !== null && ema50 !== null) {
    const bull = last.close > ema20 && ema20 > ema50 && (ema100 === null || ema50 > ema100);
    const bear = last.close < ema20 && ema20 < ema50 && (ema100 === null || ema50 < ema100);
    order = bull ? "bullish" : bear ? "bearish" : "mixed";
  }
  const regimeLabel = String(ctx.regime?.result.meta?.regimeLabel ?? "");
  const adx14 = typeof ctx.regime?.result.meta?.adx14 === "number" ? (ctx.regime?.result.meta).adx14 : null;
  const lateralRegime = /lateral|chop|consolida|range/i.test(regimeLabel) || adx14 !== null && adx14 < 18;
  const crosses = [];
  const findCross = (pair, fastId, slowId) => {
    const fast = series[fastId];
    const slow = series[slowId];
    if (!fast || !slow) return;
    const start = Math.max(1, n - 40);
    let found = null;
    for (let i = start; i < n; i++) {
      const f = fast[i];
      const s = slow[i];
      const fp = fast[i - 1];
      const sp = slow[i - 1];
      if (f === null || s === null || fp === null || sp === null) continue;
      const d = f - s;
      const dp = fp - sp;
      if (dp <= 0 && d > 0) found = { pair, type: "bullish", barsAgo: n - 1 - i, reliability: lateralRegime ? "baixa_em_lateral" : "normal" };
      else if (dp >= 0 && d < 0) found = { pair, type: "bearish", barsAgo: n - 1 - i, reliability: lateralRegime ? "baixa_em_lateral" : "normal" };
    }
    if (found) crosses.push(found);
  };
  findCross("EMA20/EMA50", "ema20", "ema50");
  findCross("EMA50/EMA100", "ema50", "ema100");
  const visual = ctx.visualRecognition;
  const visualLines = (visual?.indicators ?? []).filter((i) => i.region === "main_chart" && /^(EMA|SMA)/.test(i.indicator)).map((i) => {
    const legend = visual?.legend?.entries?.find((e) => e.indicator === i.indicator);
    return {
      name: i.name,
      indicator: i.indicator,
      status: i.status,
      quality: round(i.quality, 0),
      legendText: i.legendMatch?.text ?? legend?.text ?? null,
      notes: [...i.notes || [], ...i.legendMatch?.matched ? [`Legenda: ${i.legendMatch.text ?? i.indicator} (${i.legendMatch.source ?? "visual"})`] : []].slice(0, 6)
    };
  });
  const legendEntries = (visual?.legend?.entries ?? []).slice(0, 10).map((e) => ({
    text: e.text,
    indicator: e.indicator,
    confidence: round(e.confidence, 0),
    source: e.source
  }));
  const warnings = [];
  const va = visual?.emaAlignment;
  if (va && ema20AboveEma50 !== null && va.ema20AboveEma50 !== null && va.ema20AboveEma50 !== ema20AboveEma50) {
    warnings.push("Alinhamento visual das EMAs (EMA20 x EMA50) diverge do calculado nos candles extra\xEDdos; confian\xE7a reduzida.");
  }
  if (va && ema50AboveEma100 !== null && va.ema50AboveEma100 !== null && va.ema50AboveEma100 !== ema50AboveEma100) {
    warnings.push("Alinhamento visual das EMAs (EMA50 x EMA100) diverge do calculado nos candles extra\xEDdos; confian\xE7a reduzida.");
  }
  let checks = 0;
  let signed = 0;
  const addCheck = (cond, weight = 1) => {
    if (cond === null) return;
    checks += weight;
    signed += cond ? weight : -weight;
  };
  if (ema20 !== null) addCheck(last.close > ema20, 1);
  if (ema50 !== null) addCheck(last.close > ema50, 1.2);
  if (ema100 !== null) addCheck(last.close > ema100, 0.8);
  addCheck(ema20AboveEma50, 1.5);
  addCheck(ema50AboveEma100, 1);
  let score = checks > 0 ? signed / checks * 65 : 0;
  const cross20 = crosses.find((c) => c.pair === "EMA20/EMA50");
  const cross50 = crosses.find((c) => c.pair === "EMA50/EMA100");
  if (cross20 && cross20.barsAgo <= 5) score += (cross20.type === "bullish" ? 1 : -1) * 14;
  if (cross50 && cross50.barsAgo <= 5) score += (cross50.type === "bullish" ? 1 : -1) * 10;
  const slope20 = rowById.ema20?.slopeDirection;
  if (slope20 === "up") score += 8;
  else if (slope20 === "down") score -= 8;
  if (lateralRegime) score *= 0.6;
  else if (va && (va.cross20_50 === "bullish" || va.cross20_50 === "bearish")) {
    const visualDir = va.cross20_50 === "bullish" ? 1 : -1;
    if (Math.sign(score) === visualDir) score += visualDir * 4;
  }
  score = Math.round(clamp(score, -100, 100));
  const bias = score >= 12 ? "bullish" : score <= -12 ? "bearish" : "neutral";
  const slopeParts = ["ema9", "ema20", "ema50", "ema100", "ema200"].map((id) => {
    const r = rowById[id];
    if (!r || !r.available) return `${id.toUpperCase()} indispon\xEDvel`;
    return `${id.toUpperCase()} ${r.slopeDirection === "up" ? "subindo" : r.slopeDirection === "down" ? "caindo" : r.slopeDirection === "flat" ? "plana" : "inclina\xE7\xE3o N/D"}`;
  });
  const slopeSummary = slopeParts.join("; ");
  const availableRows = rows.filter((r) => r.available).length;
  const data = {
    rows,
    alignment: { priceAboveEma20, priceAboveEma50, priceAboveEma100, ema20AboveEma50, ema50AboveEma100, order },
    crosses,
    visualLines,
    legendEntries,
    slopeSummary,
    summary: `Ordem das EMAs: ${order}; pre\xE7o ${priceAboveEma20 === null ? "N/D" : priceAboveEma20 ? "acima" : "abaixo"} da EMA20; ${crosses.length} cruzamento(s) recente(s); vi\xE9s interno ${score > 0 ? "+" : ""}${score}.`
  };
  const evidence = [
    { label: "Alinhamento", value: `${order} \xB7 pre\xE7o ${priceAboveEma20 === null ? "N/D" : priceAboveEma20 ? "acima" : "abaixo"} EMA20` },
    ...ema20 !== null && ema50 !== null ? [{ label: "EMA20 / EMA50", value: `${round(ema20, 5)} / ${round(ema50, 5)}` }] : [],
    ...ema100 !== null ? [{ label: "EMA100", value: round(ema100, 5).toFixed(5) }] : [],
    ...crosses.length > 0 ? crosses.map((c) => ({ label: `Cruzamento ${c.pair}`, value: `${c.type} h\xE1 ${c.barsAgo} candle(s) \xB7 confiabilidade ${c.reliability}` })) : [{ label: "Cruzamentos recentes", value: "nenhum nas \xFAltimas 40 barras" }],
    ...visualLines.length > 0 ? [{ label: "Linhas visuais EMA", value: visualLines.map((v) => `${v.indicator}:${v.status}`).join(", ") }] : []
  ];
  let confidence = clamp(Math.round(25 + availableRows / specs.length * 35 + Math.min(20, checks * 3) + (order === "bullish" || order === "bearish" ? 10 : 0)), 0, 84);
  if (warnings.length > 0) confidence -= 8;
  if (lateralRegime) confidence -= 8;
  confidence = clamp(confidence, 0, 100);
  const dataQuality = round(clamp(ctx.baseDataQuality * (n >= 50 ? 1 : n >= 20 ? 0.85 : 0.7), 0, 100), 0);
  const status = availableRows === 0 ? "insufficient_data" : n < 50 || rowById.ema100?.available === false || rowById.ema200?.available === false ? "partial" : warnings.length > 0 ? "partial" : "success";
  const output = {
    status,
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality,
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...rowById.ema100?.available === false ? ["EMA100 (>=100 candles)"] : [],
      ...rowById.ema200?.available === false ? ["EMA200 (>=200 candles)"] : [],
      ...ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : []
    ], 5),
    limitations: [
      ...limitations,
      ...lateralRegime ? ["Regime lateral/chop: cruzamentos de m\xE9dias t\xEAm confiabilidade baixa."] : [],
      ...visualLines.length === 0 ? ["Nenhuma linha visual de EMA reconhecida na imagem; leitura baseada apenas nos candles extra\xEDdos."] : []
    ],
    warnings: uniqStrings([
      ...warnings,
      ...lateralRegime ? ["Regime lateral: cruzamentos de EMA podem gerar sinais falsos."] : []
    ], 6),
    evidence
  };
  return engineResult("movingAverages", startedAt, output);
}

// src/lib/multiEngine/volumeEngine.ts
function analyzeVolumeEngine(ctx) {
  const startedAt = Date.now();
  const n = ctx.candles.length;
  const vv = ctx.visualRecognition?.volumeVisual;
  const visualDetection = {
    detected: !!vv?.detected,
    barsDetected: vv?.barsDetected ?? 0,
    dominantColor: vv?.dominantColor ?? "unknown",
    status: vv?.status ?? "NAO_IDENTIFICADO"
  };
  const baseLimitations = [
    "O motor de volume s\xF3 usa s\xE9rie num\xE9rica de volume real fornecida pela fonte.",
    "Proxy por range/corpo N\xC3O \xE9 tratado como volume real; sem volume, o motor se abst\xE9m.",
    "Reconhecimento visual de barras de volume n\xE3o fornece valores num\xE9ricos confi\xE1veis sem OCR/s\xE9rie."
  ];
  if (!ctx.volumes || ctx.volumes.length !== n || n < 5) {
    const visualOnly = visualDetection.detected;
    const data2 = {
      available: false,
      source: "none",
      barsAnalyzed: 0,
      lastVolume: null,
      averageVolume20: null,
      relativeVolume: null,
      volumeTrend: "desconhecida",
      spikes: [],
      upDownVolumeRatio: null,
      obvSlope: "desconhecida",
      priceVolumeDivergence: null,
      accumulationDistribution: "indefinido",
      visualDetection,
      notes: uniqStrings([
        ...ctx.volumesNotes,
        ...visualOnly ? [`Barras de volume vis\xEDveis na imagem (${visualDetection.barsDetected} barras, cor dominante ${visualDetection.dominantColor}), por\xE9m sem s\xE9rie num\xE9rica: nenhuma conclus\xE3o quantitativa de volume \xE9 emitida.`] : ["Nenhuma barra de volume reconhecida e nenhuma s\xE9rie de volume real fornecida."],
        ...vv?.increasing === true ? ["Leitura visual sugere volume crescente, mas sem magnitude num\xE9rica; n\xE3o usada como voto direcional."] : [],
        ...vv?.increasing === false ? ["Leitura visual sugere volume n\xE3o crescente, mas sem magnitude num\xE9rica; n\xE3o usada como voto direcional."] : [],
        ...(vv?.notes ?? []).slice(0, 3)
      ], 8)
    };
    const status = visualOnly ? "partial" : "unavailable";
    const output2 = {
      status,
      data: data2,
      bias: visualOnly ? "neutral" : "no_edge",
      biasScore: 0,
      confidence: visualOnly ? 12 : 0,
      dataQuality: visualOnly ? 25 : 0,
      usedData: visualOnly ? ["reconhecimento visual de volume (sem valores)"] : [],
      unavailableData: ["s\xE9rie num\xE9rica de volume real (tick/contratos)"],
      limitations: baseLimitations,
      warnings: uniqStrings([
        ...visualOnly ? [`Volume apenas visual (${visualDetection.barsDetected} barras): sem s\xE9rie num\xE9rica, motor n\xE3o quantifica volume relativo.`] : ["Sem volume real nem barras vis\xEDveis: motor de volume indispon\xEDvel."],
        ...ctx.volumesNotes.length > 0 ? [ctx.volumesNotes[ctx.volumesNotes.length - 1]] : []
      ], 5),
      evidence: visualOnly ? [
        { label: "Volume visual", value: `${visualDetection.barsDetected} barras \xB7 cor ${visualDetection.dominantColor} \xB7 status ${visualDetection.status}` },
        { label: "Volume quantitativo", value: "indispon\xEDvel (sem s\xE9rie num\xE9rica)" }
      ] : [{ label: "Volume", value: "indispon\xEDvel (sem s\xE9rie real nem barras vis\xEDveis)" }]
    };
    return engineResult("volume", startedAt, output2);
  }
  const volumes = ctx.volumes;
  const candles = ctx.candles;
  const closes = ctx.derived.closes;
  const lastVol = volumes[n - 1];
  const win20 = volumes.slice(-Math.min(20, n));
  const avgVol20 = win20.reduce((a, b) => a + b, 0) / win20.length;
  const relativeVolume = avgVol20 > 0 ? lastVol / avgVol20 : null;
  let volumeTrend = "desconhecida";
  if (n >= 10) {
    const last5 = volumes.slice(-5).reduce((a, b) => a + b, 0) / 5;
    const prev5 = volumes.slice(-10, -5).reduce((a, b) => a + b, 0) / 5;
    if (prev5 > 0) {
      const r = last5 / prev5;
      volumeTrend = r > 1.15 ? "crescente" : r < 0.85 ? "decrescente" : "estavel";
    }
  } else if (n >= 5) {
    const first = volumes.slice(0, Math.floor(n / 2)).reduce((a, b) => a + b, 0);
    const second = volumes.slice(Math.floor(n / 2)).reduce((a, b) => a + b, 0);
    volumeTrend = second > first * 1.15 ? "crescente" : second < first * 0.85 ? "decrescente" : "estavel";
  }
  const spikes = [];
  const lookStart = Math.max(5, n - 30);
  for (let i = lookStart; i < n; i++) {
    const hist = volumes.slice(Math.max(0, i - 20), i);
    const mean2 = hist.reduce((a, b) => a + b, 0) / Math.max(1, hist.length);
    if (mean2 <= 0) continue;
    const ratio = volumes[i] / mean2;
    if (ratio >= 1.8) {
      spikes.push({ index: candles[i].index, ratio: round(ratio, 2), direction: closes[i] >= candles[i].open ? "CALL" : "PUT" });
    }
  }
  const last20 = Math.min(20, n);
  let upVol = 0;
  let downVol = 0;
  for (let i = n - last20; i < n; i++) {
    if (closes[i] > candles[i].open) upVol += volumes[i];
    else if (closes[i] < candles[i].open) downVol += volumes[i];
  }
  const upDownVolumeRatio = downVol > 0 ? round(upVol / downVol, 2) : null;
  const obvSeries = [0];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    if (closes[i] > closes[i - 1]) acc += volumes[i];
    else if (closes[i] < closes[i - 1]) acc -= volumes[i];
    obvSeries.push(acc);
  }
  const obvNow = obvSeries[n - 1];
  const back = Math.max(0, n - 1 - 5);
  const obvBack = obvSeries[back];
  const totalVol = volumes.reduce((a, b) => a + b, 0);
  const tol = Math.max(1e-9, totalVol * 0.015);
  const obvSlope = obvNow > obvBack + tol ? "crescente" : obvNow < obvBack - tol ? "decrescente" : "estavel";
  let priceVolumeDivergence = null;
  if (n >= 12) {
    const pNow = closes[n - 1];
    const pThen = closes[n - 11];
    const oNow = obvNow;
    const oThen = obvSeries[n - 11];
    if (pNow > pThen && oNow < oThen - tol) {
      priceVolumeDivergence = "Diverg\xEAncia de baixa: pre\xE7o sobe na janela de 10 barras enquanto OBV cai (participa\xE7\xE3o de volume n\xE3o confirma a alta).";
    } else if (pNow < pThen && oNow > oThen + tol) {
      priceVolumeDivergence = "Diverg\xEAncia de alta: pre\xE7o cai na janela de 10 barras enquanto OBV sobe (volume comprador n\xE3o confirma a queda).";
    }
  }
  let accumulationDistribution = "indefinido";
  const priceChange10 = n >= 11 ? closes[n - 1] - closes[n - 11] : 0;
  if (upVol > downVol * 1.2 && priceChange10 >= 0) accumulationDistribution = "acumulacao";
  else if (downVol > upVol * 1.2 && priceChange10 <= 0) accumulationDistribution = "distribuicao";
  let score = 0;
  if (upDownVolumeRatio !== null) score += clamp((upDownVolumeRatio - 1) * 35, -30, 30);
  if (obvSlope === "crescente") score += 20;
  else if (obvSlope === "decrescente") score -= 20;
  if (priceVolumeDivergence?.startsWith("Diverg\xEAncia de baixa")) score -= 18;
  if (priceVolumeDivergence?.startsWith("Diverg\xEAncia de alta")) score += 18;
  if (accumulationDistribution === "acumulacao") score += 10;
  if (accumulationDistribution === "distribuicao") score -= 10;
  if (relativeVolume !== null && relativeVolume > 1.5) {
    const lastCandle = candles[n - 1];
    if (lastCandle.close > lastCandle.open) score += 8;
    else if (lastCandle.close < lastCandle.open) score -= 8;
  }
  score = Math.round(Math.max(-100, Math.min(100, score)));
  const bias = score >= 12 ? "bullish" : score <= -12 ? "bearish" : "neutral";
  const notes = uniqStrings([
    `Volume real fornecido: ${n} barras analisadas.`,
    relativeVolume !== null ? `Volume relativo atual ${round(relativeVolume, 2)}x a m\xE9dia de ${win20.length} barras.` : "Volume m\xE9dio zero: volume relativo indispon\xEDvel.",
    ...priceVolumeDivergence ? [priceVolumeDivergence] : [],
    ...spikes.length > 0 ? [`${spikes.length} pico(s) de volume (>= 1.8x m\xE9dia recente) na janela recente.`] : ["Nenhum pico de volume >= 1.8x nos \xFAltimos 30 candles."],
    "Volume n\xE3o \xE9 direcional por si s\xF3; picos podem indicar exaust\xE3o ou continua\xE7\xE3o conforme o contexto de pre\xE7o."
  ], 8);
  const data = {
    available: true,
    source: "provided",
    barsAnalyzed: n,
    lastVolume: round(lastVol, 4),
    averageVolume20: round(avgVol20, 4),
    relativeVolume: relativeVolume === null ? null : round(relativeVolume, 2),
    volumeTrend,
    spikes: spikes.slice(0, 6),
    upDownVolumeRatio,
    obvSlope,
    priceVolumeDivergence,
    accumulationDistribution,
    visualDetection,
    notes
  };
  const confidence = Math.round(Math.min(78, 35 + (n >= 20 ? 15 : 5) + (upDownVolumeRatio !== null ? 10 : 0) + (Math.abs(score) > 30 ? 10 : 0)));
  const evidence = [
    { label: "Volume relativo", value: relativeVolume === null ? "N/D" : `${round(relativeVolume, 2)}x (m\xE9dia ${win20.length} barras)` },
    { label: "Tend\xEAncia de volume", value: volumeTrend },
    { label: "OBV", value: `inclina\xE7\xE3o ${obvSlope}` },
    { label: "Rela\xE7\xE3o volume alta/baixa", value: upDownVolumeRatio === null ? "N/D" : upDownVolumeRatio.toFixed(2) },
    ...priceVolumeDivergence ? [{ label: "Diverg\xEAncia pre\xE7o x volume", value: priceVolumeDivergence }] : [],
    ...spikes.length > 0 ? [{ label: "Picos de volume", value: spikes.slice(0, 3).map((s) => `${s.ratio}x`).join(", ") }] : []
  ];
  const output = {
    status: n < 20 ? "partial" : "success",
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality: round(Math.max(35, ctx.baseDataQuality * (n >= 20 ? 1 : 0.85)), 0),
    usedData: ["candles fechados", "s\xE9rie num\xE9rica de volume real fornecida"],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations: baseLimitations,
    warnings: uniqStrings([
      ...n < 20 ? ["Menos de 20 barras de volume: m\xE9dias e OBV menos est\xE1veis."] : [],
      ...relativeVolume !== null && relativeVolume > 2 ? ["Pico de volume > 2x a m\xE9dia: verificar contexto de exaust\xE3o/not\xEDcia."] : []
    ], 5),
    evidence
  };
  return engineResult("volume", startedAt, output);
}

// src/lib/engine/strategyEnsemble.ts
function computeFeatures(candles) {
  const n = candles.length;
  const last = candles[n - 1];
  const closes = candles.map((c) => c.close);
  const sign = last.close > last.open ? 1 : last.close < last.open ? -1 : 0;
  const range = Math.max(last.range, 1e-4);
  const bodyPct4 = Math.abs(last.close - last.open) / range;
  const closePos = (last.close - last.low) / range;
  const upperPct3 = last.upperWick / range;
  const lowerPct3 = last.lowerWick / range;
  const win = Math.min(20, n);
  let sumR = 0;
  for (let i = n - win; i < n; i++) sumR += candles[i].range;
  const avgRange2 = Math.max(sumR / Math.max(1, win), 1e-4);
  const rangeRel = range / avgRange2;
  let run2 = 0;
  if (sign !== 0) {
    for (let i = n - 1; i >= 0; i--) {
      const c = candles[i];
      const s = c.close > c.open ? 1 : c.close < c.open ? -1 : 0;
      if (s === sign) run2++;
      else break;
    }
  }
  const rsi14Arr = rsi(closes, 14);
  const rsi7Arr = rsi(closes, 7);
  const rsi14 = rsi14Arr[n - 1] ?? null;
  const rsi7 = rsi7Arr[n - 1] ?? null;
  const sma20Arr = sma(closes, 20);
  const sma20 = sma20Arr[n - 1] ?? closes.reduce((a, b) => a + b, 0) / n;
  const dev20 = (last.close - sma20) / avgRange2;
  const lo10 = Math.min(...candles.slice(-10).map((c) => c.low));
  const hi10 = Math.max(...candles.slice(-10).map((c) => c.high));
  const pos10 = (last.close - lo10) / Math.max(hi10 - lo10, 1e-4);
  const chg5 = n >= 6 ? (last.close - closes[n - 6]) / avgRange2 : 0;
  return { sign, run: run2, bodyPct: bodyPct4, rangeRel, closePos, upperPct: upperPct3, lowerPct: lowerPct3, avgRange: avgRange2, rsi14, rsi7, dev20, pos10, chg5 };
}
function evaluateStrategyEnsemble(input) {
  const { candles } = input;
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      strategies: [],
      features: {
        sign: 0,
        run: 0,
        bodyPct: 0,
        rangeRel: 0,
        closePos: 0.5,
        upperPct: 0,
        lowerPct: 0,
        avgRange: 0,
        rsi14: null,
        rsi7: null,
        dev20: 0,
        pos10: 0.5,
        chg5: 0
      },
      fadeTier: "none",
      fadeDirection: "WAIT",
      fadeScore: 0,
      fadeReasons: [],
      fadeOverride: false,
      consensusScore: 0,
      consensusDirection: "WAIT",
      consensusConfidence: 15,
      agreement: 0,
      waitGate: true,
      waitReasons: ["sem candles para avaliar"],
      evidences: [],
      reasons: []
    };
  }
  const n = candles.length;
  const last = candles[n - 1];
  const features = computeFeatures(candles);
  const { sign, run: run2, bodyPct: bodyPct4, rangeRel, rsi14, rsi7, dev20, pos10, chg5 } = features;
  const fadeDirection = sign > 0 ? "PUT" : sign < 0 ? "CALL" : "WAIT";
  const rsiExt14 = sign > 0 ? rsi14 !== null && rsi14 >= 70 : rsi14 !== null && rsi14 <= 30;
  const rsiExt7 = sign > 0 ? rsi7 !== null && rsi7 >= 85 : rsi7 !== null && rsi7 <= 15;
  const posExt = sign > 0 ? pos10 >= 0.9 : pos10 <= 0.1;
  const fadeReasons = [];
  let fadeTier = "none";
  let fadeScore = 0;
  if (sign !== 0 && run2 >= 2 && run2 <= 6) {
    if (bodyPct4 >= 0.55 && rangeRel >= 1.3 && rsiExt14) {
      fadeTier = "tier1";
      fadeScore = clamp2(0.93 + (rsiExt7 ? 0.05 : 0) + (posExt ? 0.03 : 0), 0, 1);
      fadeReasons.push(`cl\xEDmax ${sign > 0 ? "comprador" : "vendedor"}: ${run2} candles consecutivos, corpo ${formatNum(bodyPct4 * 100, 0)}% do range, range ${formatNum(rangeRel, 2)}x a m\xE9dia e RSI14 em ${formatNum(rsi14 ?? 50, 1)} (${sign > 0 ? "sobrecompra" : "sobrevenda"})`);
    } else if (bodyPct4 >= 0.55 && rangeRel >= 1.3 && Math.abs(dev20) >= 1) {
      fadeTier = "tier2";
      fadeScore = clamp2(0.8 + (rsiExt7 ? 0.05 : 0), 0, 1);
      fadeReasons.push(`extens\xE3o ${sign > 0 ? "compradora" : "vendedora"}: ${run2} candles consecutivos, corpo ${formatNum(bodyPct4 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia e desvio de ${formatNum(Math.abs(dev20), 2)}x ATR da SMA20`);
    } else if (run2 >= 3 && bodyPct4 >= 0.5 && rangeRel >= 1.25) {
      fadeTier = "tier3";
      fadeScore = 0.65;
      fadeReasons.push(`sequ\xEAncia estendida ${sign > 0 ? "de alta" : "de baixa"}: ${run2} candles, corpo ${formatNum(bodyPct4 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia`);
    } else if (bodyPct4 >= 0.5 && rangeRel >= 1.15 && (rsiExt14 || rsiExt7 || Math.abs(dev20) >= 1.2 || Math.abs(chg5) >= 1.6)) {
      fadeTier = "watch";
      fadeScore = clamp2(0.42 + (rsiExt14 ? 0.05 : 0) + (Math.abs(dev20) >= 1.5 ? 0.04 : 0), 0, 1);
      fadeReasons.push(`aten\xE7\xE3o \xE0 exaust\xE3o: corpo ${formatNum(bodyPct4 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia, ${Math.abs(dev20) >= 1.2 ? `desvio ${formatNum(dev20, 2)}x ATR da SMA20` : `RSI7 ${formatNum(rsi7 ?? 50, 1)}`}`);
    }
  }
  const fadeOverride = fadeTier === "tier1" || fadeTier === "tier2" || fadeTier === "tier3";
  const adv = input.advancedStructure;
  const div = input.divergences;
  const ency = Array.isArray(input.encyclopedia) ? input.encyclopedia : [];
  const votes = [];
  const pushVote = (id, label, category, direction, strength, weight, detail, active = true) => {
    votes.push({
      id,
      label,
      category,
      direction: direction === "CALL" || direction === "PUT" ? direction : "WAIT",
      strength: Number(clamp2(strength, 0, 1).toFixed(3)),
      weight,
      active,
      detail
    });
  };
  if (adv) {
    const dir = adv.bias;
    const st = clamp2(Math.abs(adv.score) / 1.8, 0, 1);
    pushVote(
      "trend_structure",
      "Estrutura de mercado (swings HH/HL/LH/LL)",
      "trend",
      dir,
      st,
      1.15,
      `tend\xEAncia ${adv.trend} (for\xE7a ${formatNum(adv.trendStrength, 2)}), score estrutural ${formatNum(adv.score, 2)}`,
      dir !== "WAIT" && st > 0.12
    );
    const lb = adv.lastBreak;
    if (lb && n - 1 - lb.index <= 8) {
      pushVote("bos_choch", "BOS / CHoCH (rompimento de estrutura)", "structure", lb.direction, 0.72, 1, lb.detail, true);
    } else {
      pushVote("bos_choch", "BOS / CHoCH (rompimento de estrutura)", "structure", "WAIT", 0, 1, "sem rompimento de estrutura recente", false);
    }
    const sw = adv.lastSweep;
    if (sw && n - 1 - sw.index <= 2) {
      pushVote("liquidity_sweep", "Varredura de liquidez (falso rompimento)", "structure", sw.direction, 0.7, 0.9, sw.detail, true);
    } else {
      pushVote("liquidity_sweep", "Varredura de liquidez (falso rompimento)", "structure", "WAIT", 0, 0.9, "sem varredura com reclaim nos \xFAltimos candles", false);
    }
    let srDir = "WAIT";
    let srStrength = 0;
    let srDetail = "pre\xE7o no meio do range estrutural";
    if (input.zoneSignalDirection === "CALL" || input.zoneSignalDirection === "PUT") {
      srDir = input.zoneSignalDirection;
      srStrength = 0.82;
      srDetail = `gatilho em zona S/D (${srDir})`;
    } else if (adv.nearestSupport) {
      const dist = (last.close - adv.nearestSupport.price) / features.avgRange;
      if (dist >= -0.25 && dist <= 0.75) {
        srDir = "CALL";
        srStrength = 0.5;
        srDetail = `pre\xE7o a ${formatNum(dist, 2)}x ATR do suporte ${formatNum(adv.nearestSupport.price, 4)} (${adv.nearestSupport.touches} toques)`;
      }
    }
    if (srDir === "WAIT" && adv.nearestResistance) {
      const dist = (adv.nearestResistance.price - last.close) / features.avgRange;
      if (dist >= -0.25 && dist <= 0.75) {
        srDir = "PUT";
        srStrength = 0.5;
        srDetail = `pre\xE7o a ${formatNum(dist, 2)}x ATR da resist\xEAncia ${formatNum(adv.nearestResistance.price, 4)} (${adv.nearestResistance.touches} toques)`;
      }
    }
    pushVote("sr_zone", "Suporte/Resist\xEAncia e zonas S/D", "structure", srDir, srStrength, 0.85, srDetail, srDir !== "WAIT");
    const tls = adv.trendlines;
    const tlCall = tls.filter((t) => t.direction === "CALL" && !t.broken).length + tls.filter((t) => t.kind === "falling_resistance" && t.broken).length;
    const tlPut = tls.filter((t) => t.direction === "PUT" && !t.broken).length + tls.filter((t) => t.kind === "rising_support" && t.broken).length;
    if (tlCall !== tlPut) {
      const dir2 = tlCall > tlPut ? "CALL" : "PUT";
      pushVote(
        "trendlines",
        "Linhas de tend\xEAncia e canais",
        "structure",
        dir2,
        clamp2(Math.abs(tlCall - tlPut) * 0.42, 0.25, 0.8),
        0.7,
        tls.map((t) => `${t.kind}${t.broken ? " rompida" : ""} em ${formatNum(t.valueAtLast, 4)}`).join("; "),
        true
      );
    } else {
      pushVote("trendlines", "Linhas de tend\xEAncia e canais", "structure", "WAIT", 0, 0.7, "sem canal/linha de tend\xEAncia dominante", false);
    }
    if (adv.measuredMove) {
      pushVote("measured_move", "Movimento medido (Fibonacci) e proje\xE7\xE3o", "pattern", adv.measuredMove.direction, 0.55, 0.5, adv.measuredMove.detail, true);
    } else {
      pushVote("measured_move", "Movimento medido (Fibonacci) e proje\xE7\xE3o", "pattern", "WAIT", 0, 0.5, "sem proje\xE7\xE3o de movimento medido", false);
    }
  }
  {
    let cw = 0;
    let pw = 0;
    const names = [];
    for (const m of ency) {
      if (m.direction === "WAIT") continue;
      const w = m.score * (m.confirmed ? 1 : 0.6);
      if (m.direction === "CALL") cw += w;
      else pw += w;
      if (names.length < 4) names.push(`${m.name}(${m.direction})`);
    }
    const diff = cw - pw;
    const dir = diff > 0.1 ? "CALL" : diff < -0.1 ? "PUT" : "WAIT";
    pushVote(
      "candle_encyclopedia",
      "Enciclop\xE9dia de padr\xF5es de candle",
      "pattern",
      dir,
      clamp2(Math.abs(diff) / 2.2, 0, 1),
      1.25,
      names.length ? names.join(", ") : "nenhum padr\xE3o direcional na enciclop\xE9dia",
      dir !== "WAIT"
    );
  }
  {
    const cs = input.patternScoreCall ?? 0;
    const ps = input.patternScorePut ?? 0;
    const diff = cs - ps;
    const dir = diff > 0.15 ? "CALL" : diff < -0.15 ? "PUT" : "WAIT";
    pushVote(
      "legacy_patterns",
      "Biblioteca cl\xE1ssica de padr\xF5es (legado)",
      "pattern",
      dir,
      clamp2(Math.abs(diff) / 2, 0, 1),
      1,
      `score CALL ${formatNum(cs, 2)} vs PUT ${formatNum(ps, 2)}`,
      dir !== "WAIT"
    );
  }
  if (div) {
    const dir = div.score > 0.12 ? "CALL" : div.score < -0.12 ? "PUT" : "WAIT";
    const recent = div.events.filter((e) => n - 1 - e.index <= 12);
    pushVote(
      "divergences",
      "Diverg\xEAncias RSI / MACD / atividade",
      "momentum",
      dir,
      clamp2(Math.abs(div.score) / 1.4, 0, 1),
      0.95,
      recent.length ? recent.slice(0, 2).map((e) => `${e.indicator} ${e.kind.replace("_", " ")}`).join(" + ") : "sem diverg\xEAncia recente",
      dir !== "WAIT"
    );
  }
  {
    const dir = sign > 0 ? "CALL" : sign < 0 ? "PUT" : "WAIT";
    const active = dir !== "WAIT" && fadeScore < 0.4;
    pushVote(
      "candle_momentum",
      "Fluxo/momento do candle atual",
      "momentum",
      active ? dir : "WAIT",
      active ? clamp2(0.35 + bodyPct4 * 0.45, 0, 0.9) : 0,
      0.45,
      active ? `candle ${sign > 0 ? "verde" : "vermelho"} com corpo ${formatNum(bodyPct4 * 100, 0)}% do range` : "fluxo do candle neutralizado pelo modelo de exaust\xE3o",
      active
    );
  }
  if (typeof input.adx14 === "number" && Number.isFinite(input.adx14)) {
    const adx2 = input.adx14;
    if (adx2 >= 25 && adv && adv.bias !== "WAIT") {
      pushVote("regime_volatility", "Regime e volatilidade (ADX)", "volatility", adv.bias, 0.5, 0.55, `ADX ${formatNum(adx2, 1)} \u2014 tend\xEAncia definida, favorece continua\xE7\xE3o`, true);
    } else if (adx2 < 18 && sign !== 0) {
      pushVote("regime_volatility", "Regime e volatilidade (ADX)", "volatility", fadeDirection, 0.4, 0.55, `ADX ${formatNum(adx2, 1)} \u2014 mercado lateral/compresso, favorece revers\xE3o \xE0 m\xE9dia`, true);
    } else {
      pushVote("regime_volatility", "Regime e volatilidade (ADX)", "volatility", "WAIT", 0, 0.55, `ADX ${formatNum(adx2, 1)} \u2014 sem regime dominante`, false);
    }
  }
  {
    const parts = [input.emaBias, input.rsiBias, input.bollingerBias, input.structureDirection];
    const known = parts.filter((d) => d === "CALL" || d === "PUT");
    const c = known.filter((d) => d === "CALL").length;
    const p = known.filter((d) => d === "PUT").length;
    const dir = c > p ? "CALL" : p > c ? "PUT" : "WAIT";
    pushVote(
      "visual_confluence",
      "Conflu\xEAncia visual (EMA/RSI/Bollinger/estrutura)",
      "confluence",
      dir,
      known.length ? clamp2(Math.abs(c - p) / Math.max(1, known.length) + 0.25, 0, 0.85) : 0,
      0.6,
      known.length ? `CALL ${c} x PUT ${p} entre ${known.length} sinais dispon\xEDveis` : "sem indicadores visuais reconhecidos (leitura Price Action)",
      dir !== "WAIT"
    );
  }
  if (fadeTier !== "none" && fadeDirection !== "WAIT") {
    const w = fadeTier === "tier1" ? 2.4 : fadeTier === "tier2" ? 1.9 : fadeTier === "tier3" ? 1.45 : 0.8;
    pushVote("exhaustion_climax", "Exaust\xE3o/cl\xEDmax de curto prazo (revers\xE3o \xE0 m\xE9dia)", "meanReversion", fadeDirection, fadeScore, w, fadeReasons.join("; "), true);
  } else {
    pushVote("exhaustion_climax", "Exaust\xE3o/cl\xEDmax de curto prazo (revers\xE3o \xE0 m\xE9dia)", "meanReversion", "WAIT", 0, 0.05, "sem cl\xEDmax de exaust\xE3o no candle atual", false);
  }
  let sumW = 0;
  let sumS = 0;
  let callW = 0;
  let putW = 0;
  for (const v of votes) {
    if (!v.active || v.direction === "WAIT" || v.strength <= 0 || v.weight <= 0) continue;
    const w = v.weight * v.strength;
    sumW += v.weight;
    sumS += (v.direction === "CALL" ? 1 : -1) * w;
    if (v.direction === "CALL") callW += w;
    else putW += w;
  }
  let consensusScore = sumW > 0 ? clamp2(sumS / sumW, -1, 1) : 0;
  const fadeDirSign = fadeDirection === "CALL" ? 1 : fadeDirection === "PUT" ? -1 : 0;
  if (fadeTier === "tier1") consensusScore = clamp2(consensusScore + fadeDirSign * 0.34, -1, 1);
  else if (fadeTier === "tier2") consensusScore = clamp2(consensusScore + fadeDirSign * 0.26, -1, 1);
  else if (fadeTier === "tier3") consensusScore = clamp2(consensusScore + fadeDirSign * 0.18, -1, 1);
  else if (fadeTier === "watch") consensusScore = clamp2(consensusScore + fadeDirSign * 0.06, -1, 1);
  const consensusDirection = consensusScore >= 0.16 ? "CALL" : consensusScore <= -0.16 ? "PUT" : "WAIT";
  const agreement = callW + putW > 0 ? Math.max(callW, putW) / (callW + putW) : 0;
  const activeVotes = votes.filter((v) => v.active && v.strength > 0).length;
  const consensusConfidence = clamp2(Math.round(
    40 + Math.abs(consensusScore) * 42 + agreement * 10 + Math.min(8, activeVotes * 1.3) + (fadeTier === "tier1" ? 6 : fadeTier === "tier2" ? 4 : fadeTier === "tier3" ? 2 : 0)
  ), 15, 94);
  const waitReasons = [];
  if (consensusDirection === "WAIT") waitReasons.push(`consenso direcional indefinido (score ${formatNum(consensusScore, 2)})`);
  if (agreement > 0 && agreement < 0.62 && activeVotes >= 3) waitReasons.push(`votos divididos (concord\xE2ncia ${formatNum(agreement * 100, 0)}%)`);
  if (fadeTier === "none" && Math.abs(consensusScore) < 0.14) waitReasons.push("sem domin\xE2ncia de estrat\xE9gia e sem exaust\xE3o");
  const waitGate = consensusDirection === "WAIT" || Math.abs(consensusScore) < 0.2 && !fadeOverride && agreement < 0.66;
  const evidences = [
    {
      label: "Ensemble multiestrat\xE9gia",
      value: votes.filter((v) => v.active && v.direction !== "WAIT").map((v) => `${v.label.split(" (")[0]}: ${v.direction} (${formatNum(v.strength, 2)}\xD7${formatNum(v.weight, 2)})`).join(" | ") || "nenhuma estrat\xE9gia direcional ativa"
    },
    {
      label: "Consenso do ensemble",
      value: `${consensusDirection} \u2014 score ${formatNum(consensusScore, 2)}, confian\xE7a heur\xEDstica ${consensusConfidence}%, concord\xE2ncia ${formatNum(agreement * 100, 0)}%, ${activeVotes} estrat\xE9gia(s) ativa(s)`
    },
    {
      label: "Modelo de exaust\xE3o/cl\xEDmax",
      value: fadeTier === "none" ? `sem cl\xEDmax (run ${run2}, corpo ${formatNum(bodyPct4 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x, RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : "N/D"})` : `${fadeTier.toUpperCase()} \u2192 ${fadeDirection} (${fadeReasons.join("; ")})`
    },
    {
      label: "Features de exaust\xE3o",
      value: `run ${run2} | corpo ${formatNum(bodyPct4 * 100, 0)}% | rangeRel ${formatNum(rangeRel, 2)} | RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : "N/D"} | RSI7 ${rsi7 !== null ? formatNum(rsi7, 1) : "N/D"} | dev20 ${formatNum(dev20, 2)} | pos10 ${formatNum(pos10, 2)} | chg5 ${formatNum(chg5, 2)}`
    }
  ];
  const reasons = [];
  if (fadeTier !== "none") {
    reasons.push(`Modelo de exaust\xE3o (${fadeTier.toUpperCase()}): ${fadeReasons.join("; ")} \u2014 vi\xE9s contr\xE1rio ao candle (${fadeDirection}).`);
  }
  for (const v of votes) {
    if (v.active && v.direction !== "WAIT" && v.id !== "candle_momentum" && v.id !== "legacy_patterns") {
      reasons.push(`Ensemble [${v.label}]: ${v.direction} \u2014 ${v.detail}.`);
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
    reasons
  };
}

// src/lib/multiEngine/reversalEngine.ts
function recentIndexOk(index, n, lookback = 8) {
  return index >= Math.max(0, n - lookback) && index <= n - 1;
}
function analyzeReversalEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const n = candles.length;
  const limitations = [
    "Exaust\xE3o/revers\xE3o/continua\xE7\xE3o usam regras heur\xEDsticas sobre candles fechados, estrutura, diverg\xEAncias e volatilidade.",
    "Padr\xE3o isolado n\xE3o confirma revers\xE3o; pontua\xE7\xF5es n\xE3o s\xE3o probabilidades.",
    "Diverg\xEAncias e exaust\xE3o podem persistir em tend\xEAncias fortes; a confirma\xE7\xE3o exige fechamento posterior."
  ];
  const usedData = ["candles fechados", "estrutura avan\xE7ada", "diverg\xEAncias (RSI/MACD/atividade)", "enciclop\xE9dia de padr\xF5es", "ensemble de estrat\xE9gias", "RSI/Bollinger matem\xE1ticos"];
  if (n < CONFIG.minCandlesForAnalysis) {
    const data2 = {
      scenario: "sem_vantagem",
      reversalUpScore: 0,
      reversalDownScore: 0,
      continuationUpScore: 0,
      continuationDownScore: 0,
      exhaustionBuyersScore: 0,
      exhaustionSellersScore: 0,
      indecisionScore: 0,
      evidenceForReversalUp: [],
      evidenceForReversalDown: [],
      evidenceForContinuationUp: [],
      evidenceForContinuationDown: [],
      singlePatternOnly: false,
      fadeTier: "none",
      fadeDirection: "WAIT",
      summary: "Candles fechados insuficientes para avaliar revers\xE3o/exaust\xE3o."
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, "Menos de 5 candles fechados."],
      warnings: ["S\xE9rie fechada insuficiente para revers\xE3o/exaust\xE3o."],
      evidence: []
    };
    return engineResult("reversalExhaustion", startedAt, output2);
  }
  const closes = ctx.derived.closes;
  const adv = ctx.advanced;
  const div = ctx.divergence;
  const regimeMeta = ctx.regime?.result.meta ?? {};
  const rsiArr = rsi(closes, 14);
  const rsi14 = lastValue(rsiArr);
  const bbArr = bollingerBands(closes, 20, 2);
  const bb = bbArr[n - 1] ?? null;
  const patternScoreCall = ctx.encyclopedia.filter((p) => p.direction === "CALL").reduce((a, p) => a + p.score, 0);
  const patternScorePut = ctx.encyclopedia.filter((p) => p.direction === "PUT").reduce((a, p) => a + p.score, 0);
  const ensemble = evaluateStrategyEnsemble({
    candles,
    timeframe: ctx.timeframe,
    advancedStructure: adv ?? void 0,
    divergences: div ?? void 0,
    encyclopedia: ctx.encyclopedia,
    patternScoreCall,
    patternScorePut,
    structureDirection: adv?.bias ?? "WAIT",
    zoneSignalDirection: ctx.structure?.zoneSignal?.direction ?? null,
    emaBias: ctx.trend?.result.direction && ctx.trend.result.direction !== "WAIT" ? ctx.trend.result.direction : null,
    rsiBias: rsi14 === null ? null : rsi14 >= 55 ? "CALL" : rsi14 <= 45 ? "PUT" : "WAIT",
    bollingerBias: bb ? bb.percentB >= 0.5 ? "CALL" : "PUT" : null,
    regimeLabel: String(regimeMeta.regimeLabel ?? ""),
    adx14: typeof regimeMeta.adx14 === "number" ? regimeMeta.adx14 : null
  });
  const f = ensemble.features;
  const evRevUp = [];
  const evRevDown = [];
  const evContUp = [];
  const evContDown = [];
  let exBuyers = 0;
  if (f.sign === 1) {
    if (f.run >= 4) {
      exBuyers += 18;
      evRevDown.push(`${f.run} candles verdes consecutivos (sequ\xEAncia estendida).`);
    } else if (f.run >= 3) {
      exBuyers += 10;
      evRevDown.push(`${f.run} candles verdes consecutivos.`);
    }
    if (f.bodyPct > 0.65) exBuyers += 8;
    if (f.rangeRel > 1.4) {
      exBuyers += 12;
      evRevDown.push(`Range do candle atual ${round(f.rangeRel, 2)}x a m\xE9dia de 20 (cl\xEDmax de volatilidade).`);
    }
    if (f.upperPct >= 0.35) {
      exBuyers += 12;
      evRevDown.push(`Pavio superior ${round(f.upperPct * 100, 0)}% do range (rejei\xE7\xE3o de m\xE1xima).`);
    }
    if (f.closePos < 0.35) {
      exBuyers += 10;
      evRevDown.push("Fechamento pr\xF3ximo da m\xEDnima do candle ap\xF3s avan\xE7o.");
    }
  }
  if (f.rsi14 !== null && f.rsi14 >= 70) {
    exBuyers += 15;
    evRevDown.push(`RSI 14 em sobrecompra (${round(f.rsi14, 1)}).`);
  } else if (f.rsi14 !== null && f.rsi14 >= 65) {
    exBuyers += 8;
    evRevDown.push(`RSI 14 elevado (${round(f.rsi14, 1)}).`);
  }
  if (f.dev20 >= 2) {
    exBuyers += 10;
    evRevDown.push(`Pre\xE7o ${round(f.dev20, 2)} desvios-padr\xE3o acima da m\xE9dia de 20.`);
  }
  if (f.pos10 >= 0.92) {
    exBuyers += 8;
    evRevDown.push("Fechamento no topo do range das \xFAltimas 10 barras.");
  }
  const bearDivRecent = (div?.events ?? []).filter((e) => e.kind === "regular_bearish" && recentIndexOk(e.index, n, 8));
  if (bearDivRecent.length > 0) {
    exBuyers += Math.min(22, bearDivRecent.reduce((a, e) => a + e.strength * 20, 0));
    evRevDown.push(`Diverg\xEAncia regular de baixa recente (${bearDivRecent.map((e) => e.indicator).join(", ")}).`);
  }
  if (ensemble.fadeTier !== "none" && ensemble.fadeDirection === "PUT") {
    const add = ensemble.fadeTier === "tier1" ? 22 : ensemble.fadeTier === "tier2" ? 14 : 7;
    exBuyers += add;
    evRevDown.push(...ensemble.fadeReasons.slice(0, 2).map((r) => `Exaust\xE3o compradora (${ensemble.fadeTier}): ${r}`));
  }
  if (adv?.lastSweep) {
    const sw = adv.lastSweep;
    if (sw.side === "high" && !sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      exBuyers += 12;
      evRevDown.push(`Varredura de m\xE1xima sem recupera\xE7\xE3o: ${sw.detail}`);
    }
  }
  let exSellers = 0;
  if (f.sign === -1) {
    if (f.run >= 4) {
      exSellers += 18;
      evRevUp.push(`${f.run} candles vermelhos consecutivos (sequ\xEAncia estendida).`);
    } else if (f.run >= 3) {
      exSellers += 10;
      evRevUp.push(`${f.run} candles vermelhos consecutivos.`);
    }
    if (f.bodyPct > 0.65) exSellers += 8;
    if (f.rangeRel > 1.4) {
      exSellers += 12;
      evRevUp.push(`Range do candle atual ${round(f.rangeRel, 2)}x a m\xE9dia de 20 (cl\xEDmax de volatilidade).`);
    }
    if (f.lowerPct >= 0.35) {
      exSellers += 12;
      evRevUp.push(`Pavio inferior ${round(f.lowerPct * 100, 0)}% do range (rejei\xE7\xE3o de m\xEDnima).`);
    }
    if (f.closePos > 0.65) {
      exSellers += 10;
      evRevUp.push("Fechamento pr\xF3ximo da m\xE1xima do candle ap\xF3s queda.");
    }
  }
  if (f.rsi14 !== null && f.rsi14 <= 30) {
    exSellers += 15;
    evRevUp.push(`RSI 14 em sobrevenda (${round(f.rsi14, 1)}).`);
  } else if (f.rsi14 !== null && f.rsi14 <= 35) {
    exSellers += 8;
    evRevUp.push(`RSI 14 baixo (${round(f.rsi14, 1)}).`);
  }
  if (f.dev20 <= -2) {
    exSellers += 10;
    evRevUp.push(`Pre\xE7o ${round(Math.abs(f.dev20), 2)} desvios-padr\xE3o abaixo da m\xE9dia de 20.`);
  }
  if (f.pos10 <= 0.08) {
    exSellers += 8;
    evRevUp.push("Fechamento na base do range das \xFAltimas 10 barras.");
  }
  const bullDivRecent = (div?.events ?? []).filter((e) => e.kind === "regular_bullish" && recentIndexOk(e.index, n, 8));
  if (bullDivRecent.length > 0) {
    exSellers += Math.min(22, bullDivRecent.reduce((a, e) => a + e.strength * 20, 0));
    evRevUp.push(`Diverg\xEAncia regular de alta recente (${bullDivRecent.map((e) => e.indicator).join(", ")}).`);
  }
  if (ensemble.fadeTier !== "none" && ensemble.fadeDirection === "CALL") {
    const add = ensemble.fadeTier === "tier1" ? 22 : ensemble.fadeTier === "tier2" ? 14 : 7;
    exSellers += add;
    evRevUp.push(...ensemble.fadeReasons.slice(0, 2).map((r) => `Exaust\xE3o vendedora (${ensemble.fadeTier}): ${r}`));
  }
  if (adv?.lastSweep) {
    const sw = adv.lastSweep;
    if (sw.side === "low" && !sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      exSellers += 12;
      evRevUp.push(`Varredura de m\xEDnima sem recupera\xE7\xE3o: ${sw.detail}`);
    }
  }
  const trendDir = ctx.trend?.result.direction ?? "WAIT";
  const trendConf = ctx.trend?.result.technicalConfidence ?? 0;
  let contUp = 0;
  let contDown = 0;
  if (adv) {
    if (adv.trend === "ALTA") {
      contUp += 22;
      evContUp.push("Estrutura avan\xE7ada em tend\xEAncia de alta.");
    }
    if (adv.trend === "BAIXA") {
      contDown += 22;
      evContDown.push("Estrutura avan\xE7ada em tend\xEAncia de baixa.");
    }
    if (adv.score > 0.4) {
      contUp += Math.min(18, adv.score * 8);
      evContUp.push(`Score estrutural positivo (${round(adv.score, 2)}).`);
    }
    if (adv.score < -0.4) {
      contDown += Math.min(18, Math.abs(adv.score) * 8);
      evContDown.push(`Score estrutural negativo (${round(adv.score, 2)}).`);
    }
    const recentBreak = adv.lastBreak && recentIndexOk(adv.lastBreak.index, n, 6) ? adv.lastBreak : null;
    if (recentBreak?.kind === "BOS_BULL") {
      contUp += 14;
      evContUp.push(`BOS de alta recente: ${recentBreak.detail}`);
    }
    if (recentBreak?.kind === "BOS_BEAR") {
      contDown += 14;
      evContDown.push(`BOS de baixa recente: ${recentBreak.detail}`);
    }
    if (recentBreak?.kind === "CHoCH_BULL") {
      contUp += 10;
      evContUp.push(`CHoCH de alta recente: ${recentBreak.detail}`);
    }
    if (recentBreak?.kind === "CHoCH_BEAR") {
      contDown += 10;
      evContDown.push(`CHoCH de baixa recente: ${recentBreak.detail}`);
    }
    if (adv.lastSweep && recentIndexOk(adv.lastSweep.index, n, 6) && adv.lastSweep.reclaim) {
      if (adv.lastSweep.direction === "CALL") {
        contUp += 10;
        evContUp.push(`Varredura de m\xEDnima com recupera\xE7\xE3o: ${adv.lastSweep.detail}`);
      } else {
        contDown += 10;
        evContDown.push(`Varredura de m\xE1xima com recupera\xE7\xE3o: ${adv.lastSweep.detail}`);
      }
    }
  }
  if (trendDir === "CALL") {
    contUp += Math.min(16, 6 + trendConf * 0.14);
    evContUp.push(`Tend\xEAncia legada CALL (confian\xE7a interna ${round(trendConf, 0)}).`);
  }
  if (trendDir === "PUT") {
    contDown += Math.min(16, 6 + trendConf * 0.14);
    evContDown.push(`Tend\xEAncia legada PUT (confian\xE7a interna ${round(trendConf, 0)}).`);
  }
  if (ensemble.consensusDirection === "CALL" && !ensemble.waitGate) {
    contUp += Math.min(14, ensemble.consensusConfidence * 0.16);
    if (ensemble.consensusConfidence >= 50) evContUp.push(`Ensemble de estrat\xE9gias com vi\xE9s CALL (confian\xE7a interna ${round(ensemble.consensusConfidence, 0)}).`);
  }
  if (ensemble.consensusDirection === "PUT" && !ensemble.waitGate) {
    contDown += Math.min(14, ensemble.consensusConfidence * 0.16);
    if (ensemble.consensusConfidence >= 50) evContDown.push(`Ensemble de estrat\xE9gias com vi\xE9s PUT (confian\xE7a interna ${round(ensemble.consensusConfidence, 0)}).`);
  }
  const hiddenBull = (div?.events ?? []).filter((e) => e.kind === "hidden_bullish" && recentIndexOk(e.index, n, 10));
  const hiddenBear = (div?.events ?? []).filter((e) => e.kind === "hidden_bearish" && recentIndexOk(e.index, n, 10));
  if (hiddenBull.length > 0) {
    contUp += 10;
    evContUp.push(`Diverg\xEAncia oculta de alta (${hiddenBull.map((e) => e.indicator).join(", ")}).`);
  }
  if (hiddenBear.length > 0) {
    contDown += 10;
    evContDown.push(`Diverg\xEAncia oculta de baixa (${hiddenBear.map((e) => e.indicator).join(", ")}).`);
  }
  const bullPatterns = ctx.encyclopedia.filter((p) => p.direction === "CALL" && p.category.startsWith("reversal"));
  const bearPatterns = ctx.encyclopedia.filter((p) => p.direction === "PUT" && p.category.startsWith("reversal"));
  const bullConf = bullPatterns.filter((p) => p.category === "reversal_bullish");
  const bearConf = bearPatterns.filter((p) => p.category === "reversal_bearish");
  let revUp = exSellers * 0.55;
  let revDown = exBuyers * 0.55;
  if (bullConf.length > 0) {
    const top2 = bullConf[0];
    revUp += clamp(14 + top2.strength * 16 + (top2.confirmed ? 8 : 0), 10, 34);
    evRevUp.push(`Padr\xE3o de revers\xE3o de alta: ${top2.namePt} (${top2.confirmed ? "confirmado" : "provis\xF3rio"}).`);
  }
  if (bearConf.length > 0) {
    const top2 = bearConf[0];
    revDown += clamp(14 + top2.strength * 16 + (top2.confirmed ? 8 : 0), 10, 34);
    evRevDown.push(`Padr\xE3o de revers\xE3o de baixa: ${top2.namePt} (${top2.confirmed ? "confirmado" : "provis\xF3rio"}).`);
  }
  if (bullDivRecent.length > 0) revUp += 16;
  if (bearDivRecent.length > 0) revDown += 16;
  if (adv?.lastSweep) {
    const sw = adv.lastSweep;
    if (sw.side === "low" && sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      revUp += 14;
      evRevUp.push(`Varredura de m\xEDnima com recupera\xE7\xE3o: ${sw.detail}`);
    }
    if (sw.side === "high" && sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      revDown += 14;
      evRevDown.push(`Varredura de m\xE1xima com recupera\xE7\xE3o: ${sw.detail}`);
    }
  }
  if (adv?.nearestSupport && candles[n - 1].low - adv.nearestSupport.price <= ctx.averageRange * 0.6 && f.lowerPct >= 0.3) revUp += 10;
  if (adv?.nearestResistance && adv.nearestResistance.price - candles[n - 1].high <= ctx.averageRange * 0.6 && f.upperPct >= 0.3) revDown += 10;
  if (bb && bb.percentB <= 0.05) revUp += 10;
  if (bb && bb.percentB >= 0.95) revDown += 10;
  if (adv?.trend === "ALTA") revDown *= 0.75;
  if (adv?.trend === "BAIXA") revUp *= 0.75;
  if (rsi14 !== null && rsi14 > 55 && adv?.trend === "ALTA") revDown *= 0.85;
  if (rsi14 !== null && rsi14 < 45 && adv?.trend === "BAIXA") revUp *= 0.85;
  const dojiCount = ctx.encyclopedia.filter((p) => p.category === "indecision").length;
  const indecisionScore = Math.round(clamp(dojiCount * 14 + (Math.abs(f.chg5) < 0.35 ? 10 : 0) + (f.bodyPct < 0.25 ? 14 : 0), 0, 90));
  const scores = {
    reversalUp: Math.round(clamp(revUp, 0, 100)),
    reversalDown: Math.round(clamp(revDown, 0, 100)),
    continuationUp: Math.round(clamp(contUp, 0, 100)),
    continuationDown: Math.round(clamp(contDown, 0, 100)),
    exhaustionBuyers: Math.round(clamp(exBuyers, 0, 100)),
    exhaustionSellers: Math.round(clamp(exSellers, 0, 100)),
    indecision: indecisionScore
  };
  const candidates = [
    { scenario: "reversao_alta", score: scores.reversalUp },
    { scenario: "reversao_baixa", score: scores.reversalDown },
    { scenario: "continuacao_alta", score: scores.continuationUp },
    { scenario: "continuacao_baixa", score: scores.continuationDown }
  ];
  if (scores.exhaustionBuyers >= 45 && scores.reversalDown < 48 && scores.continuationUp < 52) {
    candidates.push({ scenario: "exaustao_compradora", score: Math.round(scores.exhaustionBuyers * 0.92) });
  }
  if (scores.exhaustionSellers >= 45 && scores.reversalUp < 48 && scores.continuationDown < 52) {
    candidates.push({ scenario: "exaustao_vendedora", score: Math.round(scores.exhaustionSellers * 0.92) });
  }
  candidates.sort((a, b) => b.score - a.score);
  let scenario = "sem_vantagem";
  const top = candidates[0];
  const second = candidates[1];
  if (top && top.score >= 30) {
    const opposite = (a, b) => (a.endsWith("alta") || a === "exaustao_vendedora") !== (b.endsWith("alta") || b === "exaustao_vendedora");
    if (second && top.score - second.score < 7 && opposite(top.scenario, second.scenario)) {
      scenario = "indecisao";
    } else {
      scenario = top.scenario;
    }
  } else if (scores.indecision >= 40) {
    scenario = "indecisao";
  }
  const scenarioBias = (s) => {
    if (s === "reversao_alta" || s === "continuacao_alta" || s === "exaustao_vendedora") return "bullish";
    if (s === "reversao_baixa" || s === "continuacao_baixa" || s === "exaustao_compradora") return "bearish";
    return "neutral";
  };
  const maxBull = Math.max(scores.continuationUp, scores.reversalUp);
  const maxBear = Math.max(scores.continuationDown, scores.reversalDown);
  let biasScore = Math.round(clamp(maxBull - maxBear, -100, 100));
  if (scenario === "exaustao_compradora") biasScore = -Math.min(60, scores.exhaustionBuyers);
  if (scenario === "exaustao_vendedora") biasScore = Math.min(60, scores.exhaustionSellers);
  if (scenario === "indecisao" || scenario === "sem_vantagem") biasScore = Math.round(biasScore * 0.25);
  const bias = scenario === "sem_vantagem" ? "neutral" : scenario === "indecisao" ? "neutral" : scenarioBias(scenario);
  let sources = 0;
  if (bias === "bullish") {
    if (adv?.trend === "ALTA" || adv?.lastBreak?.direction === "CALL") sources++;
    if (bullDivRecent.length > 0 || hiddenBull.length > 0 || (div?.events ?? []).some((e) => e.direction === "CALL" && recentIndexOk(e.index, n, 10))) sources++;
    if (bullPatterns.length > 0) sources++;
    if (adv?.lastSweep?.direction === "CALL") sources++;
    if (ensemble.fadeDirection === "CALL" || ensemble.consensusDirection === "CALL" && !ensemble.waitGate) sources++;
    if (bb && bb.percentB <= 0.2) sources++;
  } else if (bias === "bearish") {
    if (adv?.trend === "BAIXA" || adv?.lastBreak?.direction === "PUT") sources++;
    if (bearDivRecent.length > 0 || hiddenBear.length > 0 || (div?.events ?? []).some((e) => e.direction === "PUT" && recentIndexOk(e.index, n, 10))) sources++;
    if (bearPatterns.length > 0) sources++;
    if (adv?.lastSweep?.direction === "PUT") sources++;
    if (ensemble.fadeDirection === "PUT" || ensemble.consensusDirection === "PUT" && !ensemble.waitGate) sources++;
    if (bb && bb.percentB >= 0.8) sources++;
  }
  const singlePatternOnly = bias !== "neutral" && sources <= 1;
  const summary = scenario === "sem_vantagem" ? "Sem vantagem direcional clara entre continua\xE7\xE3o, revers\xE3o e exaust\xE3o." : scenario === "indecisao" ? `Indecis\xE3o/equil\xEDbrio entre cen\xE1rios (revers\xE3o alta ${scores.reversalUp}, baixa ${scores.reversalDown}, continua\xE7\xE3o alta ${scores.continuationUp}, baixa ${scores.continuationDown}).` : `Cen\xE1rio principal: ${scenario} (for\xE7a interna ${top?.score ?? 0}/100); exaust\xE3o compradora ${scores.exhaustionBuyers}, vendedora ${scores.exhaustionSellers}${singlePatternOnly ? "; aten\xE7\xE3o: evid\xEAncia apoiada em fonte isolada." : ""}.`;
  const data = {
    scenario,
    reversalUpScore: scores.reversalUp,
    reversalDownScore: scores.reversalDown,
    continuationUpScore: scores.continuationUp,
    continuationDownScore: scores.continuationDown,
    exhaustionBuyersScore: scores.exhaustionBuyers,
    exhaustionSellersScore: scores.exhaustionSellers,
    indecisionScore: scores.indecision,
    evidenceForReversalUp: uniqStrings(evRevUp, 6),
    evidenceForReversalDown: uniqStrings(evRevDown, 6),
    evidenceForContinuationUp: uniqStrings(evContUp, 6),
    evidenceForContinuationDown: uniqStrings(evContDown, 6),
    singlePatternOnly,
    fadeTier: ensemble.fadeTier,
    fadeDirection: ensemble.fadeDirection,
    summary
  };
  const topScore = top?.score ?? 0;
  const confidence = scenario === "sem_vantagem" ? clamp(Math.round(topScore * 0.4), 0, 35) : clamp(Math.round(topScore * 0.72 - (singlePatternOnly ? 16 : 0) - (scenario === "indecisao" ? 10 : 0)), 0, 84);
  const evidence = [
    { label: "Cen\xE1rio", value: `${scenario} \xB7 for\xE7a ${topScore}/100` },
    { label: "Exaust\xE3o (compradora/vendedora)", value: `${scores.exhaustionBuyers}/${scores.exhaustionSellers}` },
    { label: "Revers\xE3o (alta/baixa)", value: `${scores.reversalUp}/${scores.reversalDown}` },
    { label: "Continua\xE7\xE3o (alta/baixa)", value: `${scores.continuationUp}/${scores.continuationDown}` },
    { label: "Fade/exaust\xE3o do ensemble", value: `${ensemble.fadeTier} ${ensemble.fadeDirection} (${ensemble.fadeReasons[0] ?? "sem gatilho"})` }
  ];
  const warnings = uniqStrings([
    ...singlePatternOnly ? ["Evid\xEAncia direcional apoiada em fonte isolada: risco de leitura precipitada."] : [],
    ...ensemble.fadeTier === "tier1" ? ["Exaust\xE3o tier1 detectada pelo ensemble: favorece fade (continua\xE7\xE3o contra o \xFAltimo impulso) apenas com confirma\xE7\xE3o."] : [],
    ...scenario === "exaustao_compradora" || scenario === "exaustao_vendedora" ? ["Exaust\xE3o \xE9 condi\xE7\xE3o de risco, n\xE3o gatilho de revers\xE3o confirmado."] : []
  ], 5);
  const output = {
    status: scenario === "sem_vantagem" || scenario === "indecisao" || singlePatternOnly ? "partial" : "success",
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : [],
    limitations,
    warnings,
    evidence
  };
  return engineResult("reversalExhaustion", startedAt, output);
}

// src/lib/multiEngine/strategyEngine.ts
function invalidationForCategory(category) {
  switch (category) {
    case "trend":
      return "Perda da estrutura de topos/fundos ou fechamento contra a m\xE9dia de refer\xEAncia invalida o voto.";
    case "meanReversion":
      return "Continua\xE7\xE3o do movimento contra a exaust\xE3o (novo extremo sem revers\xE3o) invalida o voto de revers\xE3o.";
    case "structure":
      return "Rompimento/retorno para dentro da zona ou n\xEDvel que gerou o sinal invalida o voto.";
    case "momentum":
      return "Cruzamento contr\xE1rio do oscilador ou perda do n\xEDvel de refer\xEAncia invalida o voto.";
    case "pattern":
      return "Fechamento contra a dire\xE7\xE3o do padr\xE3o invalida o gatilho.";
    case "volume":
      return "Volume n\xE3o confirmar o rompimento (ou aus\xEAncia de volume real) invalida o voto.";
    case "volatility":
      return "Compress\xE3o/expans\xE3o mudar de regime invalida a leitura.";
    default:
      return "Fechamento contr\xE1rio ou perda do gatilho invalida a estrat\xE9gia.";
  }
}
function analyzeStrategiesEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const n = candles.length;
  const limitations = [
    "Ensemble de estrat\xE9gias heur\xEDstico com pesos fixos versionados; n\xE3o \xE9 modelo preditivo validado.",
    "Consenso e concord\xE2ncia internos N\xC3O s\xE3o probabilidade de acerto nem taxa hist\xF3rica.",
    "Estrat\xE9gias de revers\xE3o/exaust\xE3o exigem confirma\xE7\xE3o; espera (waitGate) \xE9 uma sa\xEDda v\xE1lida.",
    "Volume real ausente impede estrat\xE9gias de volume (n\xE3o h\xE1 proxy)."
  ];
  const usedData = ["candles fechados", "estrutura avan\xE7ada", "diverg\xEAncias", "enciclop\xE9dia de padr\xF5es", "RSI/Bollinger matem\xE1ticos", "regime/ADX"];
  if (n < CONFIG.minCandlesForAnalysis) {
    const data2 = {
      strategies: [],
      activeStrategies: 0,
      consensusDirection: "WAIT",
      consensusScore: 0,
      consensusConfidence: 0,
      agreement: 0,
      fadeTier: "none",
      fadeDirection: "WAIT",
      fadeScore: 0,
      fadeOverride: false,
      fadeReasons: [],
      waitGate: true,
      waitReasons: ["Candles fechados insuficientes."],
      reasons: ["Menos de 5 candles fechados."],
      limitations: [...limitations, "S\xE9rie fechada insuficiente."]
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`m\xEDnimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: data2.limitations,
      warnings: ["S\xE9rie fechada insuficiente para estrat\xE9gias."],
      evidence: []
    };
    return engineResult("strategies", startedAt, output2);
  }
  const closes = ctx.derived.closes;
  const regimeMeta = ctx.regime?.result.meta ?? {};
  const rsi14 = lastValue(rsi(closes, 14));
  const bb = bollingerBands(closes, 20, 2)[n - 1] ?? null;
  const patternScoreCall = ctx.encyclopedia.filter((p) => p.direction === "CALL").reduce((a, p) => a + p.score, 0);
  const patternScorePut = ctx.encyclopedia.filter((p) => p.direction === "PUT").reduce((a, p) => a + p.score, 0);
  const trendDir = ctx.trend?.result.direction;
  const emaBias = trendDir === "CALL" || trendDir === "PUT" ? trendDir : null;
  const ensemble = evaluateStrategyEnsemble({
    candles,
    timeframe: ctx.timeframe,
    advancedStructure: ctx.advanced ?? void 0,
    divergences: ctx.divergence ?? void 0,
    encyclopedia: ctx.encyclopedia,
    patternScoreCall,
    patternScorePut,
    structureDirection: ctx.advanced?.bias ?? "WAIT",
    zoneSignalDirection: ctx.structure?.zoneSignal?.direction ?? null,
    emaBias,
    rsiBias: rsi14 === null ? null : rsi14 >= 55 ? "CALL" : rsi14 <= 45 ? "PUT" : "WAIT",
    bollingerBias: bb ? bb.percentB >= 0.5 ? "CALL" : "PUT" : null,
    regimeLabel: String(regimeMeta.regimeLabel ?? ""),
    adx14: typeof regimeMeta.adx14 === "number" ? regimeMeta.adx14 : null
  });
  const strategies = ensemble.strategies.map((s) => {
    const bias2 = directionToBias(s.direction);
    const sign = bias2 === "bullish" ? 1 : bias2 === "bearish" ? -1 : 0;
    return {
      id: s.id,
      label: s.label,
      category: s.category,
      direction: s.direction,
      bias: bias2,
      active: s.active,
      strength: round(clamp(s.strength, 0, 1), 3),
      weight: round(s.weight, 3),
      contribution: s.active ? round(sign * clamp(s.strength, 0, 1) * s.weight, 3) : 0,
      detail: s.detail,
      invalidation: invalidationForCategory(s.category)
    };
  });
  const activeStrategies = strategies.filter((s) => s.active).length;
  const consensusDirection = ensemble.consensusDirection;
  const directional = consensusDirection === "CALL" || consensusDirection === "PUT";
  const bias = ensemble.waitGate || !directional ? "neutral" : directionToBias(consensusDirection);
  const biasScore = bias === "bullish" ? Math.round(ensemble.consensusConfidence) : bias === "bearish" ? -Math.round(ensemble.consensusConfidence) : 0;
  const data = {
    strategies,
    activeStrategies,
    consensusDirection,
    consensusScore: round(ensemble.consensusScore, 3),
    consensusConfidence: round(ensemble.consensusConfidence, 0),
    agreement: round(ensemble.agreement, 3),
    fadeTier: ensemble.fadeTier,
    fadeDirection: ensemble.fadeDirection,
    fadeScore: round(ensemble.fadeScore, 0),
    fadeOverride: ensemble.fadeOverride,
    fadeReasons: ensemble.fadeReasons,
    waitGate: ensemble.waitGate,
    waitReasons: ensemble.waitReasons,
    reasons: ensemble.reasons,
    limitations
  };
  const confidence = ensemble.waitGate ? Math.min(40, ensemble.consensusConfidence) : ensemble.consensusConfidence;
  const evidence = [
    { label: "Estrat\xE9gias ativas", value: `${activeStrategies}/${strategies.length}` },
    { label: "Consenso do ensemble", value: `${consensusDirection} \xB7 confian\xE7a interna ${round(ensemble.consensusConfidence, 0)} \xB7 concord\xE2ncia ${round(ensemble.agreement, 2)}` },
    { label: "Gate de espera", value: ensemble.waitGate ? `WAIT (${ensemble.waitReasons[0] ?? "sem gatilho"})` : "liberado" },
    { label: "Exaust\xE3o/fade", value: `${ensemble.fadeTier} ${ensemble.fadeDirection}${ensemble.fadeOverride ? " (override)" : ""}` },
    ...ensemble.evidences.slice(0, 4).map((e) => ({ label: e.label, value: e.value }))
  ];
  const status = ensemble.waitGate || !directional ? "partial" : "success";
  const output = {
    status,
    data,
    bias,
    biasScore,
    confidence: clamp(Math.round(confidence), 0, 88),
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings([
      ...!ctx.volumes ? ["volume real (estrat\xE9gias de volume)"] : [],
      ...ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : []
    ], 4),
    limitations,
    warnings: uniqStrings([
      ...ensemble.waitGate ? ["Gate de espera ativo: ensemble n\xE3o libera sinal direcional."] : [],
      ...ensemble.fadeOverride ? ["Override de exaust\xE3o aplicado pelo ensemble; confirma\xE7\xE3o adicional necess\xE1ria."] : [],
      ...n < 35 ? ["Menos de 35 candles: parte das estrat\xE9gias pode estar limitada."] : []
    ], 5),
    evidence
  };
  return engineResult("strategies", startedAt, output);
}

// src/lib/multiEngine/volatilityRiskEngine.ts
function stdDev2(values) {
  if (values.length < 2) return 0;
  const mean2 = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, v) => a + (v - mean2) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}
function analyzeVolatilityRiskEngine(ctx) {
  const startedAt = Date.now();
  const candles = ctx.candles;
  const n = candles.length;
  const tfKey = ["M1", "M2", "M5", "M15", "M30"].find((k) => k === ctx.timeframe) ?? "UNKNOWN";
  const thresholds = CONFIG.volatility;
  const high = thresholds.atrPctHigh[tfKey] ?? thresholds.atrPctHigh.UNKNOWN;
  const low = thresholds.atrPctLow[tfKey] ?? thresholds.atrPctLow.UNKNOWN;
  const riskNotes = [
    `Limiares de ATR% para ${tfKey}: alta >= ${high}%, baixa <= ${low}% (config versionada).`,
    "Volatilidade n\xE3o indica dire\xE7\xE3o; eleva o risco de stop/entrada e reduz a confiabilidade de leituras curtas."
  ];
  if (n < CONFIG.minCandlesForAnalysis) {
    const data2 = {
      atr14: null,
      atrPct: null,
      realizedVolatility: null,
      bollingerBandwidth: null,
      rangeExpansion: null,
      volatilityState: "indefinida",
      riskLevel: "alto",
      riskNotes: uniqStrings([...riskNotes, "Menos de 5 candles fechados: volatilidade n\xE3o mensur\xE1vel; risco de leitura alto."], 6),
      confidenceCap: 30,
      suggestedCaution: true
    };
    const output2 = {
      status: "insufficient_data",
      data: data2,
      bias: "no_edge",
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData: ["candles fechados"],
      unavailableData: ["m\xEDnimo de 5 candles fechados"],
      limitations: ["Sem candles suficientes n\xE3o h\xE1 medida de volatilidade.", 'N\xEDvel de risco "alto" \xE9 postura conservadora por falta de dados, n\xE3o uma medida de ATR.'],
      warnings: ["Volatilidade indispon\xEDvel: dados insuficientes."],
      evidence: []
    };
    return engineResult("volatilityRisk", startedAt, output2);
  }
  const { closes, highs, lows } = ctx.derived;
  const last = candles[n - 1];
  const atrArr = atr(highs, lows, closes, 14);
  const atr14 = lastValue(atrArr);
  const atrPct = atr14 !== null && Math.abs(last.close) > 0 ? atr14 / Math.abs(last.close) * 100 : null;
  const returns20 = ctx.derived.returns.slice(-20).filter((r) => Number.isFinite(r));
  const realizedVolatility = returns20.length >= 5 ? stdDev2(returns20) * 100 : null;
  const bbArr = bollingerBands(closes, 20, 2);
  const bbLast = bbArr[n - 1] ?? null;
  const bollingerBandwidth = bbLast?.bandwidth ?? null;
  const prevRanges = candles.slice(Math.max(0, n - 15), -1);
  const prevAvgRange = prevRanges.length > 0 ? prevRanges.reduce((a, c) => a + c.range, 0) / prevRanges.length : ctx.averageRange;
  const rangeExpansion = prevAvgRange > 0 ? last.range / prevAvgRange : null;
  let volatilityState = "indefinida";
  if (atrPct !== null) {
    if (atrPct >= high) volatilityState = "alta";
    else if (atrPct <= low && (rangeExpansion === null || rangeExpansion < 1.25)) volatilityState = "baixa";
    else volatilityState = "normal";
  }
  let riskLevel = "baixo";
  if (atrPct !== null) {
    if (atrPct >= high * 1.6 || rangeExpansion !== null && rangeExpansion >= 2.6) riskLevel = "extremo";
    else if (atrPct >= high || rangeExpansion !== null && rangeExpansion >= 1.8) riskLevel = "alto";
    else if (atrPct >= low * 1.5 || rangeExpansion !== null && rangeExpansion >= 1.25) riskLevel = "moderado";
  } else {
    riskLevel = "moderado";
  }
  if (n < 20) {
    riskNotes.push("Menos de 20 candles: ATR/Bollinger menos est\xE1veis; risco efetivo incerto.");
    if (riskLevel === "baixo") riskLevel = "moderado";
  }
  if (ctx.formingCandle) riskNotes.push("Candle em forma\xE7\xE3o exclu\xEDdo: a volatilidade do candle corrente pode mudar at\xE9 o fechamento.");
  if (ctx.pixelMetrics && ctx.pixelMetrics.noiseScore > 70) {
    riskNotes.push("Ru\xEDdo de imagem elevado pode inflar ranges extra\xEDdos e a volatilidade medida.");
  }
  let cap = 100;
  if (volatilityState === "alta") cap -= 18;
  if (riskLevel === "alto") cap -= 10;
  if (riskLevel === "extremo") cap -= 24;
  if (rangeExpansion !== null && rangeExpansion >= 1.8) cap -= 8;
  if (n < 20) cap -= 12;
  if (ctx.baseDataQuality < 50) cap -= 10;
  if (ctx.formingCandle) cap -= 4;
  cap = Math.round(clamp(cap, 35, 100));
  const suggestedCaution = riskLevel === "alto" || riskLevel === "extremo" || volatilityState === "alta" || rangeExpansion !== null && rangeExpansion >= 1.8;
  if (suggestedCaution) riskNotes.push("Cautela sugerida: evitar entradas imediatas em candle de expans\xE3o; aguardar fechamento/confirma\xE7\xE3o.");
  const data = {
    atr14: atr14 === null ? null : round(atr14, 8),
    atrPct: atrPct === null ? null : round(atrPct, 4),
    realizedVolatility: realizedVolatility === null ? null : round(realizedVolatility, 4),
    bollingerBandwidth: bollingerBandwidth === null ? null : round(bollingerBandwidth, 4),
    rangeExpansion: rangeExpansion === null ? null : round(rangeExpansion, 2),
    volatilityState,
    riskLevel,
    riskNotes: uniqStrings(riskNotes, 10),
    confidenceCap: cap,
    suggestedCaution
  };
  const evidence = [
    { label: "ATR 14 / ATR%", value: `${atr14 === null ? "N/D" : round(atr14, 5)} / ${atrPct === null ? "N/D" : round(atrPct, 3) + "%"}` },
    { label: "Estado de volatilidade", value: `${volatilityState} (limiares ${low}%\u2013${high}% em ${tfKey})` },
    { label: "Expans\xE3o do range atual", value: rangeExpansion === null ? "N/D" : `${round(rangeExpansion, 2)}x a m\xE9dia recente` },
    { label: "Volatilidade realizada (20)", value: realizedVolatility === null ? "N/D" : `${round(realizedVolatility, 3)}% por barra` },
    { label: "Bollinger bandwidth", value: bollingerBandwidth === null ? "N/D" : `${round(bollingerBandwidth, 2)}%` },
    { label: "N\xEDvel de risco / teto de confian\xE7a", value: `${riskLevel} / ${cap}` }
  ];
  const confidence = clamp(Math.round(45 + (atr14 !== null ? 20 : 0) + (n >= 20 ? 12 : 0) - (riskLevel === "extremo" ? 10 : 0)), 0, 82);
  const output = {
    status: n < 20 || atr14 === null ? "partial" : "success",
    data,
    bias: "neutral",
    biasScore: 0,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.8), 0, 100), 0),
    usedData: ["candles fechados", "ATR 14", "retornos realizados", "Bollinger bandwidth", "expans\xE3o de range"],
    unavailableData: uniqStrings([
      ...atr14 === null ? ["ATR 14"] : [],
      ...realizedVolatility === null ? ["retornos suficientes para volatilidade realizada"] : [],
      ...bollingerBandwidth === null ? ["Bollinger 20 (>=20 candles)"] : [],
      ...ctx.formingCandle ? ["fechamento do candle em forma\xE7\xE3o"] : []
    ], 4),
    limitations: [
      "Motor de volatilidade/risco n\xE3o emite dire\xE7\xE3o (vi\xE9s neutro por defini\xE7\xE3o).",
      "Limiares ATR% s\xE3o heur\xEDsticos versionados por timeframe e n\xE3o calibrados por ativo.",
      "Volatilidade realizada usa retornos em escala de pixel normalizada (sem pre\xE7o absoluto)."
    ],
    warnings: uniqStrings([
      ...suggestedCaution ? [`Cautela: risco ${riskLevel}, volatilidade ${volatilityState}${rangeExpansion !== null && rangeExpansion >= 1.8 ? `, range ${round(rangeExpansion, 2)}x` : ""}.`] : [],
      ...n < 20 ? ["Menos de 20 candles: medida de volatilidade menos confi\xE1vel."] : []
    ], 5),
    evidence
  };
  return engineResult("volatilityRisk", startedAt, output);
}

// src/lib/multiEngine/nextM1Engine.ts
var WEIGHTS = {
  trendRegime: 0.17,
  movingAverages: 0.11,
  indicators: 0.13,
  candlesticks: 0.12,
  priceAction: 0.14,
  supportResistance: 0.1,
  chartPatterns: 0.08,
  strategies: 0.09,
  reversalExhaustion: 0.05,
  volume: 0.01
};
function evidenceReasons(res, max = 2) {
  if (!res) return [];
  const out = [];
  for (const e of res.evidence || []) {
    const text = `${e.label}: ${e.value}`;
    if (!out.includes(text)) out.push(text);
    if (out.length >= max) break;
  }
  return out;
}
function buildComponent(id, label, res, score, extraReasons = []) {
  const usable = !!res && res.data !== null && (res.status === "success" || res.status === "partial") && score !== null && Number.isFinite(score);
  return {
    id,
    label,
    weight: WEIGHTS[id],
    available: usable,
    score: usable ? Math.round(clamp(score, -100, 100)) : 0,
    reasons: uniqStrings([
      ...extraReasons,
      ...usable && typeof res?.data?.summary === "string" ? [res.data.summary] : [],
      ...evidenceReasons(res, 2),
      ...res ? res.warnings.slice(0, 1) : []
    ], 5)
  };
}
function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}
function analyzeNextM1Engine(ctx, inputs) {
  const startedAt = Date.now();
  const n = ctx.candles.length;
  const limitations = [
    "Previs\xE3o do pr\xF3ximo candle M1 \xE9 heur\xEDstica interna baseada em candles fechados; N\xC3O \xE9 probabilidade calibrada nem garantia.",
    "Os valores de probabilityUp/Down/Neutral s\xE3o pseudo-probabilidades N\xC3O calibradas (log\xEDstica sobre score interno) e ficam nulos quando o motor se abst\xE9m.",
    "Sem feed ao vivo/OCR: o timeframe e a escala v\xEAm da extra\xE7\xE3o/contexto; o candle em forma\xE7\xE3o n\xE3o \xE9 tratado como fechado.",
    "Absten\xE7\xE3o (no_edge/neutral) \xE9 sa\xEDda v\xE1lida quando n\xE3o h\xE1 evid\xEAncia suficiente ou h\xE1 conflito relevante."
  ];
  const usedData = ["candles fechados", "motores: tend\xEAncia/regime, m\xE9dias, indicadores, candlesticks, price action, S/R, figuras, estrat\xE9gias, revers\xE3o, volume", "qualidade da imagem"];
  const unavailableData = [];
  if (!ctx.volumes) unavailableData.push("volume real (componente de volume sem peso efetivo)");
  if (ctx.timeframe !== "M1") unavailableData.push(`timeframe M1 (gr\xE1fico em ${ctx.timeframe}; proje\xE7\xE3o reduzida)`);
  if (ctx.formingCandle) unavailableData.push("fechamento do candle em forma\xE7\xE3o");
  limitations.push("Sem OCR, segundos restantes at\xE9 o fechamento do candle M1 n\xE3o s\xE3o conhecidos; a proje\xE7\xE3o n\xE3o usa temporiza\xE7\xE3o intra-candle.");
  const imageRes = inputs.imageQuality;
  const qualityReport = imageRes.data;
  const canAnalyze = ctx.extraction.ok && !!qualityReport?.canAnalyze && imageRes.status !== "insufficient_data" && imageRes.status !== "error" && imageRes.status !== "timeout";
  const last = ctx.lastClosed;
  const volRisk = inputs.volatilityRisk?.data ?? null;
  const volatilityState = volRisk?.volatilityState ?? "indefinida";
  const volCap = typeof volRisk?.confidenceCap === "number" ? volRisk.confidenceCap : null;
  const sr = inputs.supportResistance?.data ?? null;
  const nearbyLevels = {
    support: sr?.nearestSupport && last ? {
      price: sr.nearestSupport.price,
      distance: round(Math.abs(last.close - sr.nearestSupport.price), 8),
      distanceInAtr: sr.nearestSupport.distanceInAtr ?? (ctx.averageRange > 0 ? round(Math.abs(last.close - sr.nearestSupport.price) / ctx.averageRange, 2) : null)
    } : null,
    resistance: sr?.nearestResistance && last ? {
      price: sr.nearestResistance.price,
      distance: round(Math.abs(sr.nearestResistance.price - last.close), 8),
      distanceInAtr: sr.nearestResistance.distanceInAtr ?? (ctx.averageRange > 0 ? round(Math.abs(sr.nearestResistance.price - last.close) / ctx.averageRange, 2) : null)
    } : null
  };
  const regimeLabel = String(ctx.regime?.result.meta?.regimeLabel ?? (inputs.trendRegime.data?.regimeLabel ?? "Regime n\xE3o classificado"));
  const regimeChopStrong = !!inputs.trendRegime.data?.regimeChopStrong || /lateral|chop|consola|range/i.test(regimeLabel);
  const targetDefinition = "Dire\xE7\xE3o do pr\xF3ximo candle M1 (fechamento vs abertura) com base nos candles fechados vis\xEDveis; n\xE3o \xE9 previs\xE3o de pre\xE7o absoluto nem de payout.";
  const evaluationBasis = `${n} candle(s) fechado(s) em ${ctx.timeframe}${ctx.formingCandle ? "; candle em forma\xE7\xE3o exclu\xEDdo da decis\xE3o" : "; nenhum candle em forma\xE7\xE3o identificado"}${ctx.timeframe !== "M1" ? `; timeframe do gr\xE1fico diferente de M1 (${ctx.timeframe})` : ""}.`;
  const modelVersion = `${MULTI_ENGINE_MODEL_VERSION}:nextM1@${CONFIG.engineVersions.nextM1}`;
  const componentsRaw = [
    buildComponent("trendRegime", "Tend\xEAncia e regime", inputs.trendRegime, inputs.trendRegime?.data ? inputs.trendRegime.biasScore : null),
    buildComponent("movingAverages", "M\xE9dias m\xF3veis", inputs.movingAverages, inputs.movingAverages?.data ? inputs.movingAverages.biasScore : null),
    buildComponent("indicators", "Indicadores t\xE9cnicos", inputs.indicators, inputs.indicators?.data ? inputs.indicators.biasScore : null),
    buildComponent("candlesticks", "Candlesticks", inputs.candlesticks, inputs.candlesticks?.data ? inputs.candlesticks.biasScore : null),
    buildComponent("priceAction", "Price action / estrutura", inputs.priceAction, inputs.priceAction?.data ? inputs.priceAction.biasScore : null),
    buildComponent("supportResistance", "Suporte / resist\xEAncia", inputs.supportResistance, inputs.supportResistance?.data ? inputs.supportResistance.biasScore : null, sr?.breakoutRisk === "alto" ? ["Risco de rompimento alto nas zonas pr\xF3ximas."] : []),
    buildComponent("chartPatterns", "Figuras gr\xE1ficas", inputs.chartPatterns, inputs.chartPatterns?.data ? inputs.chartPatterns.biasScore : null),
    buildComponent("strategies", "Estrat\xE9gias (ensemble)", inputs.strategies, inputs.strategies?.data ? inputs.strategies.biasScore : null, inputs.strategies?.data?.waitGate ? [`Gate de espera: ${inputs.strategies.data.waitReasons[0] ?? "sem gatilho"}`] : []),
    buildComponent("reversalExhaustion", "Revers\xE3o / exaust\xE3o / continua\xE7\xE3o", inputs.reversalExhaustion, inputs.reversalExhaustion?.data ? inputs.reversalExhaustion.biasScore : null),
    buildComponent("volume", "Volume (real)", inputs.volume, inputs.volume?.data?.available ? inputs.volume.biasScore : null)
  ];
  const availableWeight = componentsRaw.filter((c) => c.available).reduce((a, c) => a + c.weight, 0);
  const weightedSum = componentsRaw.filter((c) => c.available).reduce((a, c) => a + c.score / 100 * c.weight, 0);
  const rawScore = availableWeight > 0 ? weightedSum / availableWeight * 100 : 0;
  const directional = componentsRaw.filter((c) => c.available && Math.abs(c.score) >= 8);
  const bullWeight = directional.filter((c) => c.score > 0).reduce((a, c) => a + c.weight, 0);
  const bearWeight = directional.filter((c) => c.score < 0).reduce((a, c) => a + c.weight, 0);
  const totalDirWeight = bullWeight + bearWeight;
  const conflictRatio = totalDirWeight > 0 ? Math.min(bullWeight, bearWeight) / totalDirWeight : 0;
  const dominantSign = rawScore >= 0 ? 1 : -1;
  const alignedWeight = directional.filter((c) => Math.sign(c.score) === dominantSign).reduce((a, c) => a + c.weight, 0);
  const opposedWeight = totalDirWeight - alignedWeight;
  const agreement = totalDirWeight > 0 ? alignedWeight / totalDirWeight : 0;
  const reasonsForAbstention = [];
  let abstain = false;
  if (!canAnalyze) {
    abstain = true;
    reasonsForAbstention.push("Imagem/extra\xE7\xE3o n\xE3o aprovada para an\xE1lise (qualidade insuficiente ou extra\xE7\xE3o inv\xE1lida).");
  }
  if (n < CONFIG.minClosedCandlesForDecision) {
    abstain = true;
    reasonsForAbstention.push(`Candles fechados insuficientes (${n} < ${CONFIG.minClosedCandlesForDecision}).`);
  }
  if (ctx.baseDataQuality < CONFIG.consensusThresholds.minDataQuality) {
    abstain = true;
    reasonsForAbstention.push(`Qualidade de dados abaixo do m\xEDnimo (${ctx.baseDataQuality} < ${CONFIG.consensusThresholds.minDataQuality}).`);
  }
  if (availableWeight <= 0) {
    abstain = true;
    reasonsForAbstention.push("Nenhum motor componente produziu leitura utiliz\xE1vel.");
  }
  const thresholdNorm = regimeChopStrong ? CONFIG.nextM1.minScoreOutsideLateral : CONFIG.nextM1.minScoreToSignal;
  const threshold = thresholdNorm * 100;
  const absScore = Math.abs(rawScore);
  let predictedDirection = "no_edge";
  let score = 0;
  if (abstain) {
    predictedDirection = "no_edge";
    score = 0;
  } else if (conflictRatio > 0.5) {
    if (conflictRatio > 0.62 || absScore < threshold * 0.75) {
      predictedDirection = "no_edge";
      score = 0;
      reasonsForAbstention.push(`Conflito entre componentes equilibrado (${(conflictRatio * 100).toFixed(0)}% de peso em oposi\xE7\xE3o) sem vantagem clara.`);
    } else {
      predictedDirection = "neutral";
      score = Math.round(rawScore);
      reasonsForAbstention.push(`Conflito relevante entre componentes (${(conflictRatio * 100).toFixed(0)}% de peso em oposi\xE7\xE3o): leitura neutra, sem a\xE7\xE3o.`);
    }
  } else if (absScore < threshold) {
    predictedDirection = "no_edge";
    score = 0;
    reasonsForAbstention.push(`Score interno ${absScore.toFixed(1)} abaixo do m\xEDnimo ${threshold.toFixed(0)} (${regimeChopStrong ? "regime lateral exige mais evid\xEAncia" : "sem vantagem suficiente"}).`);
  } else {
    predictedDirection = rawScore > 0 ? "bullish" : "bearish";
    score = Math.round(rawScore);
  }
  if (predictedDirection === "no_edge" || predictedDirection === "neutral") {
    if (reasonsForAbstention.length === 0) reasonsForAbstention.push("Sem vantagem direcional suficiente; absten\xE7\xE3o.");
  }
  const penalties = [];
  let penaltyPoints = 0;
  if (ctx.formingCandle) {
    penaltyPoints += CONFIG.nextM1.formingCandlePenalty;
    penalties.push(`Candle em forma\xE7\xE3o exclu\xEDdo (-${CONFIG.nextM1.formingCandlePenalty})`);
  }
  if (ctx.timeframe !== "M1") {
    penaltyPoints += 8;
    penalties.push("Timeframe do gr\xE1fico diferente de M1 (-8)");
  }
  if (ctx.candles.length < 20) {
    penaltyPoints += 8;
    penalties.push("Menos de 20 candles fechados (-8)");
  }
  if (volatilityState === "alta") {
    penaltyPoints += CONFIG.nextM1.highVolatilityPenalty;
    penalties.push(`Volatilidade alta (-${CONFIG.nextM1.highVolatilityPenalty})`);
  }
  if (volRisk?.riskLevel === "extremo") {
    penaltyPoints += 10;
    penalties.push("Risco extremo de volatilidade (-10)");
  }
  if (conflictRatio > 0.35) {
    penaltyPoints += CONFIG.nextM1.conflictPenalty;
    penalties.push(`Conflito entre componentes (-${CONFIG.nextM1.conflictPenalty})`);
  }
  if (sr?.breakoutRisk === "alto") {
    penaltyPoints += 6;
    penalties.push("Pre\xE7o pr\xF3ximo de zona relevante com risco de rompimento (-6)");
  }
  if (ctx.pixelMetrics && ctx.pixelMetrics.noiseScore > 70) {
    penaltyPoints += 5;
    penalties.push("Ru\xEDdo elevado na imagem (-5)");
  }
  const baseConfidence = clamp(
    absScore * 0.5 + agreement * 28 + ctx.baseDataQuality / 100 * 18 + availableWeight * 6,
    0,
    100
  );
  let rawConfidence = Math.round(clamp(baseConfidence - penaltyPoints, 0, 85));
  if (volCap !== null) rawConfidence = Math.min(rawConfidence, volCap);
  const minConfidence = CONFIG.nextM1.minConfidenceToSignal;
  if ((predictedDirection === "bullish" || predictedDirection === "bearish") && rawConfidence < minConfidence) {
    reasonsForAbstention.push(`Confian\xE7a interna insuficiente (${rawConfidence} < ${minConfidence}) para sinal direcional; absten\xE7\xE3o.`);
    predictedDirection = "no_edge";
    score = 0;
  }
  let confidenceScore = rawConfidence;
  if (predictedDirection === "no_edge") confidenceScore = Math.min(confidenceScore, 18);
  else if (predictedDirection === "neutral") confidenceScore = Math.min(confidenceScore, 35);
  confidenceScore = Math.round(clamp(confidenceScore, 0, 100));
  const componentOut = componentsRaw.map((c) => ({
    id: c.id,
    label: c.label,
    weight: c.weight,
    available: c.available,
    score: c.score,
    contribution: c.available && availableWeight > 0 ? round(c.score / 100 * (c.weight / availableWeight) * 100, 2) : 0,
    reasons: c.reasons
  }));
  const directionBias = predictedDirection === "bullish" ? 1 : predictedDirection === "bearish" ? -1 : 0;
  const evidenceForUp = [];
  const evidenceForDown = [];
  for (const c of componentsRaw) {
    if (!c.available || Math.abs(c.score) < 8) continue;
    const text = `${c.label}: ${c.score > 0 ? "+" : ""}${c.score} (${c.reasons[0] ?? "sem detalhe"})`;
    if (c.score > 0) evidenceForUp.push(text);
    else evidenceForDown.push(text);
  }
  const conflictingEvidence = [];
  if (directionBias !== 0) {
    for (const c of componentsRaw) {
      if (c.available && Math.abs(c.score) >= 15 && Math.sign(c.score) === -directionBias) {
        conflictingEvidence.push(`${c.label} contradiz a dire\xE7\xE3o (${c.score > 0 ? "+" : ""}${c.score}).`);
      }
    }
  } else {
    if (evidenceForUp.length > 0 && evidenceForDown.length > 0) {
      conflictingEvidence.push(`Componentes divididos: ${evidenceForUp.length} com vi\xE9s de alta e ${evidenceForDown.length} com vi\xE9s de baixa.`);
    }
  }
  if (sr?.breakoutRisk === "alto") conflictingEvidence.push("Risco de rompimento alto: pre\xE7o pr\xF3ximo de zona de suporte/resist\xEAncia.");
  if (inputs.strategies?.data?.waitGate) conflictingEvidence.push(`Ensemble de estrat\xE9gias em espera: ${inputs.strategies.data.waitReasons[0] ?? "sem gatilho"}.`);
  if (inputs.trendRegime?.data && inputs.trendRegime.data.regimeChopStrong) conflictingEvidence.push("Regime lateral/chop reduz a confiabilidade direcional.");
  let probabilityUp = null;
  let probabilityDown = null;
  let probabilityNeutral = null;
  if (predictedDirection !== "no_edge") {
    const p = sigmoid(score / 22);
    const neutralMass = predictedDirection === "neutral" ? clamp(0.35 + (threshold - absScore) / 120, 0.3, 0.5) : clamp(0.14 - absScore / 100 * 0.05, 0.08, 0.14);
    const remaining = 1 - neutralMass;
    probabilityUp = round(remaining * p, 4);
    probabilityDown = round(remaining * (1 - p), 4);
    probabilityNeutral = round(1 - probabilityUp - probabilityDown, 4);
  }
  const dataQuality = Math.round(clamp(
    ctx.baseDataQuality * (0.65 + 0.35 * Math.min(1, availableWeight / 0.7)) - (n < 20 ? 8 : 0),
    0,
    100
  ));
  const data = {
    predictedDirection,
    legacyDirection: predictedDirection === "bullish" ? "CALL" : predictedDirection === "bearish" ? "PUT" : "WAIT",
    probabilityUp,
    probabilityDown,
    probabilityNeutral,
    calibrationStatus: "uncalibrated_heuristic",
    probabilityNote: "Pseudo-probabilidades internas N\xC3O calibradas (log\xEDstica sobre score heur\xEDstico); n\xE3o representam taxa de acerto real nem foram validadas out-of-sample. Nulas quando h\xE1 absten\xE7\xE3o (no_edge).",
    confidenceScore,
    score: predictedDirection === "no_edge" ? 0 : score,
    components: componentOut,
    evidenceForUp: evidenceForUp.slice(0, 8),
    evidenceForDown: evidenceForDown.slice(0, 8),
    conflictingEvidence: uniqStrings(conflictingEvidence, 8),
    marketRegime: regimeLabel,
    nearbyLevels,
    volatilityState,
    dataQuality,
    reasonsForAbstention: uniqStrings(reasonsForAbstention, 6),
    expectedHorizon: "pr\xF3ximo candle M1",
    targetDefinition,
    formingCandlePresent: !!ctx.formingCandle,
    evaluationBasis,
    modelVersion
  };
  const bias = predictedDirection === "bullish" ? "bullish" : predictedDirection === "bearish" ? "bearish" : predictedDirection === "neutral" ? "neutral" : "no_edge";
  const status = !canAnalyze || n < CONFIG.minClosedCandlesForDecision ? "insufficient_data" : predictedDirection === "bullish" || predictedDirection === "bearish" ? ctx.formingCandle || ctx.timeframe !== "M1" || conflictRatio > 0.3 ? "partial" : "success" : "partial";
  const evidence = [
    { label: "Dire\xE7\xE3o prevista (M1)", value: `${predictedDirection} (legado ${data.legacyDirection})` },
    { label: "Score interno", value: `${score > 0 ? "+" : ""}${score} (limiar ${threshold.toFixed(0)}; n\xE3o \xE9 probabilidade)` },
    { label: "Componentes dispon\xEDveis", value: `${componentsRaw.filter((c) => c.available).length}/${componentsRaw.length} \xB7 peso dispon\xEDvel ${round(availableWeight, 2)}` },
    { label: "Concord\xE2ncia / conflito", value: `${(agreement * 100).toFixed(0)}% alinhado \xB7 ${(conflictRatio * 100).toFixed(0)}% em oposi\xE7\xE3o` },
    { label: "Confian\xE7a interna", value: `${confidenceScore}/100 (heur\xEDstica, n\xE3o calibrada)` },
    ...penalties.length > 0 ? [{ label: "Penaliza\xE7\xF5es aplicadas", value: penalties.join("; ") }] : [],
    ...reasonsForAbstention.length > 0 ? [{ label: "Absten\xE7\xE3o", value: reasonsForAbstention.join(" ") }] : [],
    ...probabilityUp !== null ? [{ label: "Pseudo-probabilidades (N\xC3O calibradas)", value: `alta ${probabilityUp}, baixa ${probabilityDown}, neutro ${probabilityNeutral}` }] : [{ label: "Pseudo-probabilidades", value: "nulas (absten\xE7\xE3o)" }]
  ];
  const warnings = uniqStrings([
    ...predictedDirection === "no_edge" ? ["Motor M1 absteve-se: sem vantagem direcional suficiente."] : [],
    ...predictedDirection === "neutral" ? ["Conflito entre componentes: leitura neutra, sem a\xE7\xE3o."] : [],
    ...ctx.timeframe !== "M1" ? [`Gr\xE1fico em ${ctx.timeframe}: proje\xE7\xE3o para M1 \xE9 aproxima\xE7\xE3o com confian\xE7a reduzida.`] : [],
    ...ctx.formingCandle ? ["Candle em forma\xE7\xE3o presente: confian\xE7a penalizada; leitura do candle atual \xE9 provis\xF3ria."] : [],
    ...regimeChopStrong ? ["Regime lateral/chop: limiar de sinal mais exigente."] : []
  ], 6);
  const output = {
    status,
    data,
    bias,
    biasScore: predictedDirection === "bullish" ? score : predictedDirection === "bearish" ? score : 0,
    confidence: confidenceScore,
    dataQuality,
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: uniqStrings(unavailableData, 5),
    limitations: [
      ...limitations,
      ...ctx.timeframe !== "M1" ? [`Timeframe do gr\xE1fico \xE9 ${ctx.timeframe}; a previs\xE3o M1 n\xE3o usa candles M1 reais.`] : [],
      ...ctx.formingCandle ? ["Candle em forma\xE7\xE3o n\xE3o foi considerado fechado; a proje\xE7\xE3o n\xE3o sabe se ele fechar\xE1 na dire\xE7\xE3o atual."] : []
    ],
    warnings,
    evidence
  };
  return engineResult("nextM1", startedAt, output);
}

// src/lib/multiEngine/consensusEngine.ts
function buildLegacyEngineSummary(ctx) {
  const lr = ctx.legacyResult;
  if (!lr) {
    return {
      present: false,
      engineVersion: null,
      schemaVersion: null,
      signal: null,
      direction: null,
      consensusDirection: null,
      setupQuality: null,
      blocked: false,
      blockReasons: [],
      nextCandleDirection: null,
      nextCandleBias: null,
      nextCandleConfidence: null,
      nextCandleTriggerStatus: null,
      dataIntegrityAction: null,
      summary: "Resultado legado ausente nesta execu\xE7\xE3o."
    };
  }
  const c = lr.consensus;
  const proj = lr.nextCandleProjection;
  const blockReasons = uniqStrings([
    ...c?.blockReasons ?? [],
    ...lr.dataIntegrity?.recommendedAction === "NO_TRADE" ? [`Integridade dos dados: NO_TRADE (${lr.dataIntegrity.status ?? "bloqueado"}).`] : []
  ], 8);
  const blocked = !!(c?.blocked || c?.noTrade || lr.dataIntegrity?.recommendedAction === "NO_TRADE" || blockReasons.length > 0);
  const summary = `Legado ${lr.direction} \xB7 sinal ${lr.signal} \xB7 qualidade ${c?.setupQuality ?? lr.setupQualityScore ?? "N/D"}${blocked ? ` \xB7 bloqueado (${blockReasons[0] ?? "sem gatilho"})` : ""}; proje\xE7\xE3o pr\xF3ximo candle ${proj?.direction ?? "N/D"}${proj?.triggerStatus ? ` (${proj.triggerStatus})` : ""}.`;
  return {
    present: true,
    engineVersion: lr.engineVersion ?? null,
    schemaVersion: lr.schemaVersion ?? null,
    signal: lr.signal ?? null,
    direction: lr.direction ?? null,
    consensusDirection: c?.direction ?? null,
    setupQuality: typeof (c?.setupQuality ?? lr.setupQualityScore) === "number" ? round(Number(c?.setupQuality ?? lr.setupQualityScore), 0) : null,
    blocked,
    blockReasons,
    nextCandleDirection: proj?.direction ?? null,
    nextCandleBias: proj?.bias ?? null,
    nextCandleConfidence: typeof proj?.confidence === "number" ? round(proj.confidence, 0) : null,
    nextCandleTriggerStatus: proj?.triggerStatus ?? null,
    dataIntegrityAction: lr.dataIntegrity?.recommendedAction ?? null,
    summary
  };
}
function confidenceFactor(confidence) {
  return 0.4 + 0.6 * clamp(confidence / 100, 0, 1);
}
function qualityFactor(dataQuality) {
  return 0.35 + 0.65 * clamp(dataQuality / 100, 0, 1);
}
function rawVoteFromEngine(source, res) {
  const family = CONFIG.consensusFamilies[source] ?? "other";
  const weight = CONFIG.consensusWeights[source] ?? 0;
  const usable = res.data !== null && (res.status === "success" || res.status === "partial");
  const bias = usable ? res.bias : "no_edge";
  const included = usable && weight > 0;
  let note = `Status ${res.status}`;
  if (res.status === "insufficient_data" || res.status === "unavailable") note = `${res.status}: ${res.limitations[0] ?? "sem dados suficientes"}`;
  else if (res.status === "error" || res.status === "timeout") note = `${res.status}: ${res.error ?? res.limitations[0] ?? "falha isolada"}`;
  else if (bias === "neutral" || bias === "no_edge") note = `${res.status}: sem dire\xE7\xE3o (${res.bias.toUpperCase()}) \u2014 n\xE3o soma dire\xE7\xE3o`;
  return {
    source,
    family,
    bias,
    rawBiasScore: Math.round(res.biasScore),
    confidence: Math.round(res.confidence),
    dataQuality: Math.round(res.dataQuality),
    status: res.status,
    weight,
    included,
    note
  };
}
function legacyVote(ctx, legacy) {
  const weight = CONFIG.consensusWeights.legacy;
  if (!legacy.present) {
    return {
      source: "legacy",
      family: "legacy",
      bias: "no_edge",
      rawBiasScore: 0,
      confidence: 0,
      dataQuality: 0,
      status: "unavailable",
      weight,
      included: false,
      note: "Resultado legado ausente."
    };
  }
  const dir = legacy.consensusDirection;
  const noTrade = legacy.dataIntegrityAction === "NO_TRADE";
  const blocked = legacy.blocked;
  const usable = !blocked && (dir === "CALL" || dir === "PUT") && legacy.setupQuality !== null;
  const bias = usable ? dir === "CALL" ? "bullish" : "bearish" : "neutral";
  const q = legacy.setupQuality ?? 0;
  const rawBiasScore = usable ? dir === "CALL" ? q : -q : 0;
  const note = noTrade ? `Bloqueio legado NO_TRADE preservado: ${legacy.blockReasons[0] ?? "integridade dos dados"}.` : blocked ? `Legado bloqueado (${legacy.blockReasons[0] ?? "sem gatilho/confirma\xE7\xE3o"}); n\xE3o vota dire\xE7\xE3o.` : usable ? `Consenso legado ${dir} com qualidade interna ${q}; proje\xE7\xE3o pr\xF3ximo candle ${legacy.nextCandleDirection ?? "N/D"}.` : `Legado em ${legacy.direction ?? "WAIT"} sem gatilho direcional; proje\xE7\xE3o ${legacy.nextCandleDirection ?? "N/D"} (vi\xE9s ${legacy.nextCandleBias ?? "N/D"}) n\xE3o alterada.`;
  return {
    source: "legacy",
    family: "legacy",
    bias,
    rawBiasScore,
    confidence: q,
    dataQuality: Math.round(ctx.extraction.qualityScore),
    status: blocked ? "partial" : "success",
    weight,
    included: true,
    note
  };
}
function analyzeConsensusEngine(ctx, inputs, ablation) {
  const startedAt = Date.now();
  const legacy = buildLegacyEngineSummary(ctx);
  const rawVotes = [legacyVote(ctx, legacy)];
  const engineEntries = [
    ["trendRegime", inputs.trendRegime],
    ["movingAverages", inputs.movingAverages],
    ["priceAction", inputs.priceAction],
    ["supportResistance", inputs.supportResistance],
    ["chartPatterns", inputs.chartPatterns],
    ["candlesticks", inputs.candlesticks],
    ["indicators", inputs.indicators],
    ["reversalExhaustion", inputs.reversalExhaustion],
    ["strategies", inputs.strategies],
    ["volume", inputs.volume],
    ["volatilityRisk", inputs.volatilityRisk]
  ];
  for (const [source, res] of engineEntries) rawVotes.push(rawVoteFromEngine(source, res));
  const excludedSources = new Set((ablation?.excludeSources ?? []).map((s) => String(s)));
  const activeVotes = excludedSources.size > 0 ? rawVotes.filter((v) => !excludedSources.has(v.source)) : rawVotes;
  const working = activeVotes.map((v) => {
    const sign = v.bias === "bullish" ? 1 : v.bias === "bearish" ? -1 : 0;
    const magnitude = clamp(Math.abs(v.rawBiasScore) / 100, 0, 1);
    const reliability = confidenceFactor(v.confidence) * qualityFactor(v.dataQuality);
    const signedContribution = v.included && sign !== 0 ? sign * magnitude * v.weight * reliability : 0;
    return { ...v, directionSign: sign, reliability, signedContribution, cappedContribution: 0 };
  });
  const familyRawAbs = {};
  for (const v of working) {
    if (!v.included) continue;
    familyRawAbs[v.family] = (familyRawAbs[v.family] ?? 0) + Math.abs(v.signedContribution);
  }
  const familyScores = {};
  const familyCaps = {};
  for (const v of working) {
    if (!v.included) continue;
    const cap = CONFIG.consensusFamilyCaps[v.family] ?? 1;
    familyCaps[v.family] = cap;
    const rawAbs = familyRawAbs[v.family] ?? 0;
    const scale = rawAbs > cap ? cap / rawAbs : 1;
    v.cappedContribution = v.signedContribution * scale;
    familyScores[v.family] = (familyScores[v.family] ?? 0) + v.cappedContribution;
  }
  for (const f of Object.keys(familyScores)) familyScores[f] = round(familyScores[f], 4);
  const included = working.filter((v) => v.included);
  const totalIncludedWeight = included.reduce((a, v) => a + v.weight, 0);
  const cappedSum = included.reduce((a, v) => a + v.cappedContribution, 0);
  const normalizedScore = totalIncludedWeight > 0 ? cappedSum / totalIncludedWeight * 100 : 0;
  const score = Math.round(clamp(normalizedScore, -100, 100));
  const absScore = Math.abs(score);
  const bullVotes = included.filter((v) => v.bias === "bullish");
  const bearVotes = included.filter((v) => v.bias === "bearish");
  const neutralVotes = included.filter((v) => v.bias === "neutral" || v.bias === "no_edge");
  const bullWeight = bullVotes.reduce((a, v) => a + v.weight, 0);
  const bearWeight = bearVotes.reduce((a, v) => a + v.weight, 0);
  const neutralWeight = neutralVotes.reduce((a, v) => a + v.weight, 0);
  const directionalWeight = bullWeight + bearWeight;
  const supportSide = cappedSum >= 0 ? "bullish" : "bearish";
  const alignedWeight = supportSide === "bullish" ? bullWeight : bearWeight;
  const opposedWeight = supportSide === "bullish" ? bearWeight : bullWeight;
  let supportingContribution = 0;
  let opposingContribution = 0;
  for (const v of included) {
    if (v.bias !== "bullish" && v.bias !== "bearish") continue;
    if (v.bias === supportSide) supportingContribution += Math.abs(v.cappedContribution);
    else opposingContribution += Math.abs(v.cappedContribution);
  }
  const directionalContribution = supportingContribution + opposingContribution;
  const agreement = directionalContribution > 0 ? supportingContribution / directionalContribution : 0;
  const oppositionShare = directionalContribution > 0 ? opposingContribution / directionalContribution : 0;
  const regimeMeta = ctx.regime?.result.meta ?? {};
  const regimeLabel = String(regimeMeta.regimeLabel ?? "");
  const regimeChopStrong = !!regimeMeta.chopStrong || /chop|lateral|consolida|range/i.test(regimeLabel);
  const nextM1NoEdge = inputs.nextM1.status === "insufficient_data" || inputs.nextM1.status === "error" || inputs.nextM1.status === "timeout" || inputs.nextM1.data?.predictedDirection === "no_edge";
  const weightedQuality = included.length > 0 ? included.reduce((a, v) => a + v.weight * v.dataQuality, 0) / Math.max(1e-4, included.reduce((a, v) => a + v.weight, 0)) : 0;
  const alignedFamilies = Object.entries(familyScores).filter(([family, val]) => family !== "risk" && Math.abs(val) >= 0.06 && val > 0 === (supportSide === "bullish")).map(([family]) => family);
  const abstentionReasons = [];
  const conflicts = [];
  const minConfidenceForAction = ablation?.minConfidenceForAction === void 0 ? CONFIG.consensusThresholds.minConfidenceForAction : ablation.minConfidenceForAction === null ? 0 : clamp(Number.isFinite(ablation.minConfidenceForAction) ? Number(ablation.minConfidenceForAction) : 0, 0, 100);
  if (legacy.dataIntegrityAction === "NO_TRADE" && !ablation?.ignoreLegacyNoTradeVeto) {
    abstentionReasons.push("Bloqueio legado NO_TRADE (integridade dos dados) preservado.");
  }
  if (!ctx.extraction.ok || inputs.imageQuality.data?.canAnalyze === false || inputs.imageQuality.status === "insufficient_data") {
    abstentionReasons.push("Imagem/extra\xE7\xE3o n\xE3o aprovada para an\xE1lise (qualidade insuficiente).");
  }
  if (ctx.closedCount < CONFIG.minClosedCandlesForDecision) {
    abstentionReasons.push(`Candles fechados insuficientes (${ctx.closedCount} < ${CONFIG.minClosedCandlesForDecision}).`);
  }
  if (included.length === 0 || directionalWeight === 0) {
    abstentionReasons.push("Nenhum motor com vi\xE9s direcional utiliz\xE1vel.");
  } else if (weightedQuality < CONFIG.consensusThresholds.minDataQuality) {
    abstentionReasons.push(`Qualidade m\xE9dia dos dados abaixo do m\xEDnimo (${weightedQuality.toFixed(0)} < ${CONFIG.consensusThresholds.minDataQuality}).`);
  }
  const baseThreshold = CONFIG.consensusThresholds.minNormalizedScore * 100;
  const threshold = regimeChopStrong ? baseThreshold * 1.75 : baseThreshold;
  if (absScore < threshold) {
    abstentionReasons.push(`Score absoluto ${absScore.toFixed(0)} abaixo do m\xEDnimo ${threshold.toFixed(0)}${regimeChopStrong ? " (regime lateral/chop exige mais evid\xEAncia)" : ""}.`);
  } else if (regimeChopStrong) {
    conflicts.push(`Regime lateral/chop: score ${score > 0 ? "+" : ""}${score} passou do m\xEDnimo refor\xE7ado ${threshold.toFixed(0)}, mas a convic\xE7\xE3o \xE9 limitada.`);
  }
  if (directionalContribution > 0 && agreement < CONFIG.consensusThresholds.minAgreement) {
    abstentionReasons.push(`Concord\xE2ncia direcional insuficiente (${(agreement * 100).toFixed(0)}% < ${Math.round(CONFIG.consensusThresholds.minAgreement * 100)}%).`);
  }
  if (alignedFamilies.length < CONFIG.consensusThresholds.minAlignedFamilies) {
    abstentionReasons.push(`Fam\xEDlias independentes alinhadas insuficientes (${alignedFamilies.length} < ${CONFIG.consensusThresholds.minAlignedFamilies}).`);
  }
  if (oppositionShare > CONFIG.consensusThresholds.conflictRatioBlock) {
    abstentionReasons.push(`Oposi\xE7\xE3o relevante entre motores (${(oppositionShare * 100).toFixed(0)}% de peso contr\xE1rio ao sinal).`);
  }
  const famEntries = Object.entries(familyScores).filter(([f]) => f !== "risk");
  const posFam = famEntries.filter(([, v]) => v > 0.04).sort((a, b) => b[1] - a[1]);
  const negFam = famEntries.filter(([, v]) => v < -0.04).sort((a, b) => a[1] - b[1]);
  if (posFam.length > 0 && negFam.length > 0) {
    conflicts.push(`Fam\xEDlias divergem: ${posFam.slice(0, 2).map(([f, v]) => `${f} +${v.toFixed(2)}`).join(", ")} vs ${negFam.slice(0, 2).map(([f, v]) => `${f} ${v.toFixed(2)}`).join(", ")}.`);
  }
  if (legacy.blocked && legacy.dataIntegrityAction !== "NO_TRADE") {
    conflicts.push(`Resultado legado bloqueado (${legacy.blockReasons[0] ?? "sem gatilho"}); preservado sem altera\xE7\xE3o.`);
  }
  if (legacy.present && legacy.consensusDirection && legacy.consensusDirection !== "WAIT") {
    const legacySide = legacy.consensusDirection === "CALL" ? "bullish" : "bearish";
    if (legacySide !== supportSide && absScore >= threshold) {
      conflicts.push(`Consenso legado (${legacy.consensusDirection}) difere do lado do consenso multi-motor (${supportSide === "bullish" ? "CALL" : "PUT"}).`);
    }
  }
  for (const c of inputs.nextM1.data?.conflictingEvidence ?? []) conflicts.push(`M1: ${c}`);
  if (nextM1NoEdge) {
    const m1Reason = inputs.nextM1.data?.reasonsForAbstention?.[0] ?? inputs.nextM1.error ?? "sem vantagem/insufici\xEAncia";
    conflicts.push(`Previs\xE3o M1 absteve-se (${m1Reason}).`);
  }
  const conflictList = uniqStrings(conflicts, 10);
  let action = abstentionReasons.length === 0 ? supportSide === "bullish" ? "CALL" : "PUT" : "WAIT";
  let direction = action !== "WAIT" ? action === "CALL" ? "bullish" : "bearish" : weightedQuality <= 0 || directionalWeight === 0 || ctx.closedCount < CONFIG.minClosedCandlesForDecision ? "no_edge" : "neutral";
  let confidenceInternal = Math.round(clamp(
    absScore * 0.42 + agreement * 24 + Math.min(18, alignedFamilies.length * 4) + weightedQuality / 100 * 14 + Math.min(6, included.length * 0.6),
    0,
    88
  ));
  confidenceInternal = Math.min(confidenceInternal, Math.round(22 + absScore * 1.65));
  if (regimeChopStrong) confidenceInternal = Math.min(confidenceInternal - 8, 45);
  if (nextM1NoEdge) confidenceInternal = Math.min(confidenceInternal - 8, 50);
  const riskCap = inputs.volatilityRisk?.data?.confidenceCap;
  if (typeof riskCap === "number" && Number.isFinite(riskCap)) confidenceInternal = Math.min(confidenceInternal, riskCap);
  confidenceInternal = Math.round(clamp(confidenceInternal, 0, 100));
  if (action !== "WAIT" && confidenceInternal < minConfidenceForAction) {
    abstentionReasons.push(`Confian\xE7a interna insuficiente para a\xE7\xE3o direcional (${confidenceInternal} < ${minConfidenceForAction}).`);
    const noEdge = weightedQuality <= 0 || directionalWeight === 0 || ctx.closedCount < CONFIG.minClosedCandlesForDecision;
    action = "WAIT";
    direction = noEdge ? "no_edge" : "neutral";
  }
  if (action === "WAIT") confidenceInternal = Math.min(confidenceInternal, 38);
  const votes = working.map((v) => ({
    source: v.source,
    family: v.family,
    direction: v.bias,
    rawBiasScore: v.rawBiasScore,
    confidence: v.confidence,
    dataQuality: v.dataQuality,
    status: v.status,
    weight: v.weight,
    signedContribution: round(v.signedContribution, 4),
    cappedContribution: round(v.cappedContribution, 4),
    included: v.included,
    note: v.note
  }));
  const factorText = (v) => `${v.source}: ${v.bias === "bullish" ? "alta" : v.bias === "bearish" ? "baixa" : "neutro"} (score ${v.rawBiasScore > 0 ? "+" : ""}${v.rawBiasScore}, confian\xE7a interna ${v.confidence}, contrib. ${v.cappedContribution >= 0 ? "+" : ""}${v.cappedContribution.toFixed(2)})`;
  const factorsForUp = working.filter((v) => v.included && v.bias === "bullish").sort((a, b) => b.cappedContribution - a.cappedContribution).slice(0, 6).map(factorText);
  const factorsForDown = working.filter((v) => v.included && v.bias === "bearish").sort((a, b) => a.cappedContribution - b.cappedContribution).slice(0, 6).map(factorText);
  const reliabilityNotes = [
    `Pesos e tetos por fam\xEDlia versionados (${CONFIG.version}); nextM1 n\xE3o vota no consenso (evita dupla contagem e circularidade).`,
    "Concord\xE2ncia (ponderada por contribui\xE7\xE3o), score e confian\xE7a interna s\xE3o heur\xEDsticos; N\xC3O s\xE3o probabilidade calibrada nem taxa hist\xF3rica de acerto.",
    "Fatores de confiabilidade combinam confian\xE7a interna e qualidade de dados de cada motor; fam\xEDlias limitam redund\xE2ncia (ex.: RSI+Momentum+MACD).",
    "Resultado legado permanece intacto e \xE9 considerado como voto/gate de seguran\xE7a (NO_TRADE)."
  ];
  const explanation = action === "WAIT" ? `Consenso multi-motor em WAIT/absten\xE7\xE3o (dire\xE7\xE3o ${direction}, score ${score}). Motivos: ${abstentionReasons.slice(0, 3).join(" ")}` : `Consenso multi-motor ${action} (${direction}) com score interno ${score > 0 ? "+" : ""}${score} e confian\xE7a interna ${confidenceInternal}/100 (N\xC3O \xE9 probabilidade). ${alignedFamilies.length} fam\xEDlia(s) alinhada(s): ${alignedFamilies.join(", ")}; concord\xE2ncia ${(agreement * 100).toFixed(0)}%; oposi\xE7\xE3o ${(oppositionShare * 100).toFixed(0)}%.`;
  const data = {
    direction,
    action,
    score,
    confidenceInternal,
    agreement: round(agreement, 3),
    alignedWeight: round(alignedWeight, 3),
    opposedWeight: round(opposedWeight, 3),
    neutralWeight: round(neutralWeight, 3),
    votes,
    familyScores,
    familyCaps,
    conflicts: conflictList,
    abstentionReasons: uniqStrings(abstentionReasons, 8),
    factorsForUp,
    factorsForDown,
    explanation,
    calibratedProbability: null,
    historicalWinRate: null,
    reliability: {
      level: "nao_validada",
      notes: reliabilityNotes
    },
    weightsVersion: CONFIG.version,
    legacyPreserved: true
  };
  const evidence = [
    { label: "A\xE7\xE3o multi-motor", value: `${action} (${direction}) \xB7 score interno ${score > 0 ? "+" : ""}${score}` },
    { label: "Confian\xE7a interna", value: `${confidenceInternal}/100 (heur\xEDstica, n\xE3o calibrada)` },
    { label: "Concord\xE2ncia / oposi\xE7\xE3o", value: `${(agreement * 100).toFixed(0)}% / ${(oppositionShare * 100).toFixed(0)}%` },
    { label: "Fam\xEDlias alinhadas", value: alignedFamilies.length > 0 ? alignedFamilies.join(", ") : "nenhuma" },
    { label: "Legado preservado", value: legacy.present ? `${legacy.direction ?? "N/D"} \xB7 ${legacy.blocked ? "bloqueado" : "n\xE3o bloqueado"}` : "ausente" },
    ...data.abstentionReasons.length > 0 ? [{ label: "Absten\xE7\xE3o", value: data.abstentionReasons[0] }] : []
  ];
  const warnings = uniqStrings([
    ...data.abstentionReasons.slice(0, 3).map((r) => `WAIT: ${r}`),
    ...data.conflicts.length > 0 ? [data.conflicts[0]] : [],
    "Probabilidade calibrada e taxa hist\xF3rica permanecem nulas (nenhum modelo validado)."
  ], 6);
  const status = included.length === 0 ? "insufficient_data" : action === "WAIT" ? "partial" : data.conflicts.length > 1 ? "partial" : "success";
  const output = {
    status,
    data,
    bias: direction,
    biasScore: action === "WAIT" ? 0 : score,
    confidence: confidenceInternal,
    dataQuality: Math.round(clamp(weightedQuality, 0, 100)),
    usedData: ["votos dos motores", "resultado legado", "qualidade da imagem", "pesos/tetos por fam\xEDlia"],
    unavailableData: ["probabilidade calibrada (nenhum modelo validado)", "taxa hist\xF3rica de acerto"],
    limitations: [
      "Consenso multi-motor \xE9 uma camada adicional consultiva; n\xE3o altera o resultado legado nem garante acerto.",
      "Probabilidades calibradas e win rate hist\xF3rico s\xE3o nulos at\xE9 valida\xE7\xE3o estat\xEDstica externa.",
      "Pesos e tetos s\xE3o heur\xEDsticos versionados, n\xE3o ajustados por backtest validado nesta entrega."
    ],
    warnings,
    evidence
  };
  return engineResult("consensus", startedAt, output);
}

// src/lib/multiEngine/orchestrator.ts
var analysisCounter = 0;
async function runEngine(engineId, ctx, fn, options, override) {
  const startedAt = Date.now();
  const timeoutMs = options.engineTimeoutMs?.[engineId] ?? options.timeoutMs ?? CONFIG.defaultTimeoutMs;
  try {
    const runner = override ?? fn;
    const res = await runWithTimeout(() => runner(ctx), timeoutMs, CONFIG.engineNames[engineId]);
    if (!res || typeof res !== "object" || typeof res.status !== "string" || typeof res.engineId !== "string") {
      throw new Error("Motor retornou resultado inv\xE1lido.");
    }
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isTimeout = err && typeof err === "object" && err.name === "TimeoutError" || /excedeu o tempo limite/i.test(message);
    const status = isTimeout ? "timeout" : "error";
    const fallback = failedEngineResult(engineId, startedAt, status, `${isTimeout ? "Timeout" : "Erro"}: ${message}`, 0);
    return fallback;
  }
}
function extractionSummaryOf(ctx) {
  return {
    candleCount: ctx.allCandles.length,
    closedCandleCount: ctx.closedCount,
    formingCandleIndex: ctx.formingCandle ? ctx.formingCandle.index : null,
    scale: ctx.extraction.scale,
    chartAreaFound: !!ctx.extraction.chartArea,
    notes: uniqStrings([
      ...ctx.extraction.notes || [],
      ...ctx.volumesNotes,
      ...ctx.formingCandle ? ["Candle em forma\xE7\xE3o identificado e exclu\xEDdo da s\xE9rie de decis\xE3o."] : ["Nenhum candle em forma\xE7\xE3o identificado; todos os candles vis\xEDveis tratados como fechados."]
    ], 12)
  };
}
function marketOverviewOf(ctx, inputs) {
  const closes = ctx.derived.closes;
  const n = closes.length;
  const last = n > 0 ? closes[n - 1] : null;
  const c5 = n >= 6 ? closes[n - 6] : null;
  const c20 = n >= 21 ? closes[n - 21] : null;
  const change5 = last !== null && c5 !== null ? safePctChange(last, c5) : null;
  const change20 = last !== null && c20 !== null ? safePctChange(last, c20) : null;
  const change5InAtr = last !== null && c5 !== null && ctx.averageRange > 0 ? (last - c5) / ctx.averageRange : null;
  const sr = inputs.supportResistance.data;
  const support = sr?.nearestSupport?.price ?? ctx.structure?.support ?? null;
  const resistance = sr?.nearestResistance?.price ?? ctx.structure?.resistance ?? null;
  const lastClosed = ctx.lastClosed;
  return {
    lastClose: last,
    lastClosedCandleIndex: lastClosed ? lastClosed.index : null,
    formingCandleIndex: ctx.formingCandle ? ctx.formingCandle.index : null,
    candleCount: ctx.allCandles.length,
    closedCandleCount: ctx.closedCount,
    timeframe: ctx.timeframe,
    priceScale: ctx.extraction.scale,
    change5: change5 === null ? null : Math.round(change5 * 100) / 100,
    change20: change20 === null ? null : Math.round(change20 * 100) / 100,
    change5InAtr: change5InAtr === null ? null : Math.round(change5InAtr * 100) / 100,
    support: support === null ? null : Math.round(support * 1e8) / 1e8,
    resistance: resistance === null ? null : Math.round(resistance * 1e8) / 1e8,
    trendLabel: inputs.trend.data?.dominantTrend ?? "INDEFINIDA",
    regimeLabel: inputs.trend.data?.regimeLabel ?? String(ctx.regime?.result.meta?.regimeLabel ?? "Regime n\xE3o classificado"),
    volatilityState: inputs.volatilityRisk.data?.volatilityState ?? "indefinida",
    volumeAvailable: !!inputs.volume.data?.available
  };
}
async function runMultiEngineAnalysis(input, runOptions = {}) {
  const analysisTime = input.analysisTime ?? /* @__PURE__ */ new Date();
  const ctx = buildSharedContext({ ...input, analysisTime });
  const overrides = runOptions.overrides ?? {};
  const run2 = (id, fn) => runEngine(id, ctx, fn, runOptions, overrides[id]);
  const [
    imageQuality,
    candlesticks,
    trendRegime,
    priceAction,
    supportResistance,
    chartPatterns,
    indicators,
    movingAverages,
    volume,
    reversalExhaustion,
    strategies,
    volatilityRisk
  ] = await Promise.all([
    run2("imageQuality", (c) => analyzeImageQuality({ extraction: c.extraction, pixelMetrics: c.pixelMetrics })),
    run2("candlesticks", analyzeCandlesticksEngine),
    run2("trendRegime", analyzeTrendEngine),
    run2("priceAction", analyzePriceActionEngine),
    run2("supportResistance", analyzeSupportResistanceEngine),
    run2("chartPatterns", analyzeChartPatternEngine),
    run2("indicators", analyzeIndicatorsEngine),
    run2("movingAverages", analyzeMovingAveragesEngine),
    run2("volume", analyzeVolumeEngine),
    run2("reversalExhaustion", analyzeReversalEngine),
    run2("strategies", analyzeStrategiesEngine),
    run2("volatilityRisk", analyzeVolatilityRiskEngine)
  ]);
  const engineInputs = {
    imageQuality,
    candlesticks,
    trendRegime,
    priceAction,
    supportResistance,
    chartPatterns,
    indicators,
    movingAverages,
    volume,
    reversalExhaustion,
    strategies,
    volatilityRisk
  };
  const nextM1 = await run2("nextM1", (c) => analyzeNextM1Engine(c, engineInputs));
  const consensus = await run2("consensus", (c) => analyzeConsensusEngine(c, { ...engineInputs, nextM1 }));
  const allResults = [
    ["imageQuality", imageQuality],
    ["candlesticks", candlesticks],
    ["trendRegime", trendRegime],
    ["priceAction", priceAction],
    ["supportResistance", supportResistance],
    ["chartPatterns", chartPatterns],
    ["indicators", indicators],
    ["movingAverages", movingAverages],
    ["volume", volume],
    ["reversalExhaustion", reversalExhaustion],
    ["strategies", strategies],
    ["volatilityRisk", volatilityRisk],
    ["nextM1", nextM1],
    ["consensus", consensus]
  ];
  const enginesResults = {};
  for (const [id, res] of allResults) enginesResults[id] = res;
  const engineStatuses = allResults.map(([id, res]) => ({
    engineId: id,
    status: res.status,
    durationMs: res.durationMs,
    dataQuality: res.dataQuality,
    bias: res.bias,
    ...res.error ? { error: res.error } : {}
  }));
  const failures2 = allResults.filter(([, r]) => r.status === "error" || r.status === "timeout");
  const warnings = uniqStrings([
    ...allResults.flatMap(([, r]) => r.warnings || []),
    ...failures2.map(([id, r]) => `Motor ${id}: ${r.status} \u2014 ${r.error ?? r.limitations[0] ?? "falha isolada"}`),
    ...ctx.formingCandle ? ["Candle em forma\xE7\xE3o presente: leituras do candle atual s\xE3o provis\xF3rias e ele foi exclu\xEDdo da decis\xE3o dos novos motores."] : [],
    ...ctx.extraction.timeframe === "UNKNOWN" ? ["Timeframe n\xE3o identificado na extra\xE7\xE3o: confian\xE7a reduzida."] : []
  ], 24);
  const limitations = uniqStrings([
    "Camada multi-motor adicional e consultiva; n\xE3o altera dire\xE7\xE3o/consenso legados nem garante resultados.",
    "Sem OCR/feed ao vivo: eixos, segundos restantes e pre\xE7os absolutos n\xE3o s\xE3o lidos; escala em pixels normalizada.",
    "Confian\xE7a/score s\xE3o heur\xEDsticos internos; probabilidade calibrada e win rate hist\xF3rico permanecem nulos.",
    "Previs\xE3o M1 \xE9 para o pr\xF3ximo candle M1 com base nos candles fechados vis\xEDveis; n\xE3o h\xE1 valida\xE7\xE3o estat\xEDstica out-of-sample nesta entrega.",
    ...failures2.length > 0 ? [`${failures2.length} motor(es) falharam ou expiraram; resultado agregado mantido com degrada\xE7\xE3o expl\xEDcita.`] : []
  ], 12);
  const generatedAt = analysisTime.toISOString();
  const seed = `${analysisTime.getTime()}:${ctx.extraction.imageWidth}x${ctx.extraction.imageHeight}:${ctx.allCandles.length}:${ctx.timeframe}:${ctx.lastClosed?.close ?? "na"}:${++analysisCounter}`;
  const analysisId = makeAnalysisId(analysisTime, seed);
  const analysis = {
    analysisId,
    generatedAt,
    modelVersion: MULTI_ENGINE_MODEL_VERSION,
    configVersion: CONFIG.version,
    timeframe: ctx.timeframe,
    imageQuality,
    extractionSummary: extractionSummaryOf(ctx),
    legacyEngineResult: buildLegacyEngineSummary(ctx),
    marketOverview: marketOverviewOf(ctx, { trend: trendRegime, supportResistance, volatilityRisk, volume }),
    dominantTrend: trendRegime.data?.dominantTrend ?? "INDEFINIDA",
    recentTrend: trendRegime.data?.recentTrend ?? "INDEFINIDA",
    marketRegime: trendRegime.data?.marketRegime ?? "INDISPON\xCDVEL",
    candlestickPatterns: candlesticks,
    chartPatterns,
    supportZones: supportResistance.data?.supportZones ?? [],
    resistanceZones: supportResistance.data?.resistanceZones ?? [],
    movingAverageAnalysis: movingAverages,
    indicatorAnalysis: indicators,
    volumeAnalysis: volume,
    priceActionAnalysis: priceAction,
    reversalOrContinuation: reversalExhaustion,
    strategies,
    volatilityRisk,
    trendAnalysis: trendRegime,
    supportResistance,
    nextM1Prediction: nextM1,
    consensus,
    enginesResults,
    engineStatuses,
    confidence: consensus.confidence,
    confidenceNote: "Confian\xE7a interna heur\xEDstica do consenso multi-motor (0-100). N\xC3O \xE9 probabilidade calibrada nem taxa hist\xF3rica de acerto.",
    limitations,
    warnings,
    calibratedProbability: null,
    historicalWinRate: null
  };
  return analysis;
}
async function attachMultiEngineToResult(input) {
  return runMultiEngineAnalysis({
    extraction: input.extraction,
    candles: input.candles,
    visualRecognition: input.visualRecognition,
    realVolumes: input.realVolumes,
    legacyResult: input.legacyResult,
    analysisTime: input.analysisTime,
    timeoutMs: input.timeoutMs
  });
}

// src/lib/engine/types.ts
var RESULT_SCHEMA_VERSION = "2.0.0";

// src/lib/engine/vision.ts
function buildVisualSpecialist(extraction, recognition) {
  const candles = extraction.candles;
  const last = candles[candles.length - 1];
  const green = candles.filter((c) => c.color === "green").length;
  const red = candles.filter((c) => c.color === "red").length;
  const doji = candles.filter((c) => c.color === "doji").length;
  const recent = candles.slice(-5);
  const recentGreen = recent.filter((c) => c.color === "green").length;
  const recentRed = recent.filter((c) => c.color === "red").length;
  let direction = "WAIT";
  if (recentGreen >= 4 && recentRed <= 1) direction = "CALL";
  else if (recentRed >= 4 && recentGreen <= 1) direction = "PUT";
  else if (last?.color === "green" && recentGreen > recentRed + 1) direction = "CALL";
  else if (last?.color === "red" && recentRed > recentGreen + 1) direction = "PUT";
  const evidences = [
    { label: "Candles detectados", value: String(candles.length) },
    { label: "Verdes / Vermelhos / Doji", value: `${green} / ${red} / ${doji}` },
    { label: "\xDAltimos 5 candles", value: `${recentGreen} verdes, ${recentRed} vermelhos` },
    { label: "Escala", value: extraction.scale === "pixel-normalized" ? "Normalizada por pixels (estimativa visual)" : "Estimada por eixo" },
    { label: "\xC1rea do gr\xE1fico", value: extraction.chartArea ? `${extraction.chartArea.width}x${extraction.chartArea.height}px` : "N\xE3o identificada" }
  ];
  if (last) {
    evidences.push({ label: "\xDAltimo candle", value: `${last.color.toUpperCase()} (O:${last.open.toFixed(4)} H:${last.high.toFixed(4)} L:${last.low.toFixed(4)} C:${last.close.toFixed(4)})` });
    evidences.push({ label: "\xDAltimo candle em forma\xE7\xE3o", value: last.possiblyForming ? "Poss\xEDvel" : "N\xE3o aparente" });
  }
  const missing = [];
  if (candles.length < 10) missing.push("Poucos candles detectados para leitura visual confi\xE1vel.");
  if (extraction.scale === "pixel-normalized") missing.push("Escala de pre\xE7o real n\xE3o confirmada por OCR/eixo (usando normaliza\xE7\xE3o visual).");
  if (extraction.timeframe === "UNKNOWN") missing.push("Timeframe n\xE3o identificado automaticamente na imagem.");
  if (extraction.marketType === "unknown") missing.push("Tipo de mercado (OTC/standard) n\xE3o identificado automaticamente.");
  if (recognition) {
    const identified = recognition.indicators.filter((i) => i.status === "IDENTIFICADO");
    const partial = recognition.indicators.filter((i) => i.status === "PARCIAL");
    evidences.push({ label: "Reconhecimento de indicadores (cores)", value: `${identified.length} identificado(s), ${partial.length} parcial(is)` });
    evidences.push({ label: "Plataforma (paleta)", value: `${recognition.platformUsed}${recognition.platformAutoDetected ? " (auto)" : " (manual)"}` });
    if (recognition.platformDetected && recognition.platformDetected !== "unknown") {
      evidences.push({ label: "Plataforma detectada", value: recognition.platformDetected });
    }
    evidences.push({ label: "Legenda detectada", value: recognition.legend.detected ? `Sim (${recognition.legend.entries.length} entrada(s))` : "N\xE3o" });
    if (recognition.panels.length > 0) {
      evidences.push({ label: "Pain\xE9is detectados", value: recognition.panels.map((p) => p.kind).join(", ") });
    }
    for (const ind of recognition.indicators) {
      const conf = ind.confidenceReasons?.length ? ` | motivos: ${ind.confidenceReasons.filter((r) => r.impact !== 0).slice(0, 3).map((r) => `${r.factor}:${r.impact > 0 ? "+" : ""}${r.impact}`).join(", ")}` : "";
      const legend = ind.legendMatch?.matched ? ` | legenda:${ind.legendMatch.text ?? "ok"}` : "";
      const amb = ind.ambiguous ? " | amb\xEDguo/candidato" : "";
      evidences.push({ label: `${ind.name}`, value: `${ind.status}${ind.detectedColor ? ` (${ind.detectedColor})` : ""}${legend}${amb}${conf}` });
    }
    if (recognition.warnings.length > 0) {
      missing.push(...recognition.warnings.slice(0, 4));
    }
  }
  return {
    id: "visual",
    name: "IA 01 - Vis\xE3o do Gr\xE1fico",
    role: "Extra\xE7\xE3o visual de candles, OHLC aproximado e reconhecimento de indicadores por cor/posi\xE7\xE3o/geometria/legenda",
    status: extraction.ok ? "ok" : "blocked",
    direction,
    technicalConfidence: clamp2(Math.round(extraction.qualityScore * 0.55 + (recognition?.overallQuality ?? 0) * 0.2), 0, 85),
    dataQuality: clamp2(Math.round(extraction.qualityScore * 0.75 + (recognition?.overallQuality ?? 0) * 0.25), 0, 100),
    evidences,
    missing,
    justification: [
      `Extra\xE7\xE3o visual concluiu com ${candles.length} candles detectados.`,
      recognition ? `Reconhecimento de indicadores por cor: ${recognition.indicators.filter((i) => i.status === "IDENTIFICADO").length} identificado(s), ${recognition.indicators.filter((i) => i.status === "PARCIAL").length} parcial(is).` : "",
      recognition ? `Plataforma: ${recognition.platformUsed}${recognition.platformAutoDetected ? " (auto)" : " (manual)"}; legenda: ${recognition.legend.detected ? "detectada" : "n\xE3o detectada"}.` : "",
      extraction.notes[0] ?? "",
      extraction.qualityIssues[0] ?? "",
      "A dire\xE7\xE3o visual isolada n\xE3o \xE9 confirma\xE7\xE3o de entrada; serve como base para os demais especialistas."
    ].filter(Boolean).join(" "),
    meta: {
      imageWidth: extraction.imageWidth,
      imageHeight: extraction.imageHeight,
      candlesDetected: candles.length,
      qualityScore: extraction.qualityScore,
      colorRecognition: recognition ?? null
    }
  };
}

// src/lib/engine/momentum.ts
function findSwingLows(values, lookback = 40) {
  const start = Math.max(2, values.length - lookback);
  const idx = [];
  for (let i = start; i < values.length - 2; i++) {
    const left1 = values[i - 1];
    const left2 = values[i - 2] ?? left1;
    const right1 = values[i + 1];
    const right2 = values[i + 2] ?? right1;
    const isPivot = values[i] < left1 && values[i] < right1 && values[i] <= left2 && values[i] <= right2;
    if (isPivot) idx.push(i);
  }
  if (idx.length < 2) {
    const idx1 = [];
    for (let i = Math.max(1, values.length - lookback); i < values.length - 1; i++) {
      if (values[i] < values[i - 1] && values[i] < values[i + 1]) idx1.push(i);
    }
    return idx1;
  }
  return idx;
}
function findSwingHighs(values, lookback = 40) {
  const start = Math.max(2, values.length - lookback);
  const idx = [];
  for (let i = start; i < values.length - 2; i++) {
    const left1 = values[i - 1];
    const left2 = values[i - 2] ?? left1;
    const right1 = values[i + 1];
    const right2 = values[i + 2] ?? right1;
    const isPivot = values[i] > left1 && values[i] > right1 && values[i] >= left2 && values[i] >= right2;
    if (isPivot) idx.push(i);
  }
  if (idx.length < 2) {
    const idx1 = [];
    for (let i = Math.max(1, values.length - lookback); i < values.length - 1; i++) {
      if (values[i] > values[i - 1] && values[i] > values[i + 1]) idx1.push(i);
    }
    return idx1;
  }
  return idx;
}
function classifyDivergenceStrength(priceDeltaAbs, rsiDeltaAbs, barsApart, localRange) {
  const priceDeltaPct = localRange > 0 ? priceDeltaAbs / localRange * 100 : 0;
  const strong = barsApart >= 8 && rsiDeltaAbs >= 6 && priceDeltaPct >= 8;
  const medium = barsApart >= 5 && rsiDeltaAbs >= 3 && priceDeltaPct >= 3;
  return strong || medium && rsiDeltaAbs >= 8 ? "forte" : "fraca";
}
function analyzeMomentum(candles, visual, options) {
  const closes = candles.map((c) => c.close);
  const rsi14Series = rsi(closes, 14);
  const rsi7Series = rsi(closes, 7);
  const rsi14 = lastValue(rsi14Series);
  const rsi7 = lastValue(rsi7Series);
  const rsi14Prev = prevValue(rsi14Series, 1);
  const rsi7Prev = prevValue(rsi7Series, 1);
  const regimeLabel = String(options?.regimeLabel ?? "");
  const regimeChopStrong = !!options?.regimeChopStrong;
  const regimeAvoid = !!options?.regimeAvoid;
  const isChoppyRegime = regimeChopStrong || regimeAvoid || /lateral|chop|consolida|range/i.test(regimeLabel);
  const evidences = [];
  const missing = [];
  const reasons = [];
  const hasCalculatedRsi = rsi14 !== null;
  const hasVisualRsi = !!visual?.rsiVisual?.rsiLineDetected;
  const rsiSource = hasCalculatedRsi && hasVisualRsi ? "both" : hasCalculatedRsi ? "calculated" : hasVisualRsi ? "visual" : "none";
  if (rsi14 === null) missing.push("RSI 14 indispon\xEDvel (poucos candles).");
  if (rsi7 === null) missing.push("RSI 7 indispon\xEDvel (poucos candles).");
  if (rsi14 !== null) evidences.push({ label: "RSI 14 (calculado)", value: formatNum(rsi14, 2) });
  if (rsi7 !== null) evidences.push({ label: "RSI 7 (r\xE1pido, calculado)", value: formatNum(rsi7, 2) });
  evidences.push({ label: "Fonte RSI (6.3)", value: rsiSource === "both" ? "Calculado + Visual confirmado" : rsiSource === "calculated" ? "Calculado (local)" : rsiSource === "visual" ? "Visual (sem num\xE9rico confi\xE1vel)" : "Indispon\xEDvel" });
  let bullPoints = 0;
  let bearPoints = 0;
  reasons.push("Regra (6.2): RSI em sobrecompra/sobrevenda N\xC3O \xE9 gatilho isolado; s\xF3 contexto + confirma\xE7\xE3o.");
  if (rsi14 !== null) {
    if (rsi14 < 30) {
      reasons.push("RSI 14 em sobrevenda (< 30) \u2014 contexto, n\xE3o gatilho de compra.");
      evidences.push({ label: "Zona RSI 14", value: "Sobrevenda (contexto, sem gatilho)" });
    } else if (rsi14 > 70) {
      reasons.push("RSI 14 em sobrecompra (> 70) \u2014 contexto, n\xE3o gatilho de venda.");
      evidences.push({ label: "Zona RSI 14", value: "Sobrecompra (contexto, sem gatilho)" });
    } else {
      evidences.push({ label: "Zona RSI 14", value: "Neutra" });
    }
    if (rsi14Prev !== null) {
      const delta = rsi14 - rsi14Prev;
      if (delta > 0.5) {
        bullPoints += 1;
        reasons.push("RSI 14 subindo (momentum comprador aumentando).");
      } else if (delta < -0.5) {
        bearPoints += 1;
        reasons.push("RSI 14 caindo (momentum vendedor aumentando).");
      } else reasons.push("RSI 14 praticamente est\xE1vel.");
      if (rsi14Prev < 30 && rsi14 >= 30) {
        bullPoints += 1.5;
        reasons.push("RSI 14 saindo da sobrevenda (gatilho de recupera\xE7\xE3o confirmado por movimento).");
      }
      if (rsi14Prev > 70 && rsi14 <= 70) {
        bearPoints += 1.5;
        reasons.push("RSI 14 saindo da sobrecompra (gatilho de perda de for\xE7a confirmado por movimento).");
      }
      if (rsi14Prev <= 35 && rsi14 > rsi14Prev && rsi14 < 50) {
        bullPoints += 0.5;
        reasons.push("RSI 14 recuperando a partir de zona baixa.");
      }
      if (rsi14Prev >= 65 && rsi14 < rsi14Prev && rsi14 > 50) {
        bearPoints += 0.5;
        reasons.push("RSI 14 recuando a partir de zona alta.");
      }
    }
    if (rsi14 > 50 && rsi14 <= 70) {
      bullPoints += 0.2;
      reasons.push("RSI 14 acima de 50 (vi\xE9s comprador).");
    }
    if (rsi14 < 50 && rsi14 >= 30) {
      bearPoints += 0.2;
      reasons.push("RSI 14 abaixo de 50 (vi\xE9s vendedor).");
    }
  }
  if (rsi7 !== null && rsi7Prev !== null) {
    const delta7 = rsi7 - rsi7Prev;
    if (delta7 > 0.5) {
      bullPoints += 0.5;
      reasons.push("RSI 7 (r\xE1pido) confirma acelera\xE7\xE3o para cima.");
    } else if (delta7 < -0.5) {
      bearPoints += 0.5;
      reasons.push("RSI 7 (r\xE1pido) confirma acelera\xE7\xE3o para baixo.");
    }
  }
  let bullishDivergence = false;
  let bearishDivergence = false;
  let hiddenBullishDivergence = false;
  let hiddenBearishDivergence = false;
  let bullishDivergenceStrength = null;
  let bearishDivergenceStrength = null;
  let hiddenBullishDivergenceStrength = null;
  let hiddenBearishDivergenceStrength = null;
  const divergenceNotes = [];
  const lookback = 40;
  const closesSliceStart = Math.max(0, closes.length - lookback);
  const closesSlice = closes.slice(closesSliceStart);
  const rsiSlice = rsi14Series.slice(closesSliceStart).map((v) => v ?? 50);
  const localRange = closesSlice.length > 0 ? Math.max(...closesSlice) - Math.min(...closesSlice) : 0;
  const minBarsApart = 5;
  const minRsiDelta = 3;
  if (isChoppyRegime) {
    reasons.push(`Regime ${regimeLabel || "lateral/choppy"}: diverg\xEAncias RSI ser\xE3o ignoradas/reduzidas por alto risco de falso positivo.`);
  }
  if (closesSlice.length >= 12 && !isChoppyRegime) {
    const lows = findSwingLows(closesSlice, lookback);
    const highs = findSwingHighs(closesSlice, lookback);
    if (lows.length >= 2) {
      const a = lows[lows.length - 2];
      const b = lows[lows.length - 1];
      const barsApart = Math.abs(b - a);
      const priceDelta = closesSlice[b] - closesSlice[a];
      const rsiDelta = rsiSlice[b] - rsiSlice[a];
      const priceDeltaAbs = Math.abs(priceDelta);
      const rsiDeltaAbs = Math.abs(rsiDelta);
      const clearEnough = barsApart >= minBarsApart && rsiDeltaAbs >= minRsiDelta && (localRange <= 0 || priceDeltaAbs / localRange * 100 >= 2);
      if (clearEnough && priceDelta < 0 && rsiDelta > 0) {
        const strength = classifyDivergenceStrength(priceDeltaAbs, rsiDeltaAbs, barsApart, localRange);
        bullishDivergence = true;
        bullishDivergenceStrength = strength;
        bullPoints += strength === "forte" ? 2 : 0.8;
        divergenceNotes.push(`Bullish regular (${strength}) barras=${barsApart}, \u0394RSI=${formatNum(rsiDelta, 2)}, \u0394Pre\xE7o=${formatNum(priceDelta, 5)}`);
        reasons.push(`Diverg\xEAncia de alta REGULAR (${strength}): pre\xE7o fez fundo mais baixo enquanto RSI fez fundo mais alto (piv\xF4s claros, dist\xE2ncia ${barsApart} barras).`);
      }
      if (clearEnough && priceDelta > 0 && rsiDelta < 0) {
        const strength = classifyDivergenceStrength(priceDeltaAbs, rsiDeltaAbs, barsApart, localRange);
        hiddenBullishDivergence = true;
        hiddenBullishDivergenceStrength = strength;
        bullPoints += strength === "forte" ? 1.2 : 0.5;
        divergenceNotes.push(`Bullish oculta (${strength}) barras=${barsApart}, \u0394RSI=${formatNum(rsiDelta, 2)}, \u0394Pre\xE7o=${formatNum(priceDelta, 5)}`);
        reasons.push(`Diverg\xEAncia de alta OCULTA (${strength}): pre\xE7o fez fundo mais alto enquanto RSI fez fundo mais baixo (continua\xE7\xE3o poss\xEDvel).`);
      }
    }
    if (highs.length >= 2) {
      const a = highs[highs.length - 2];
      const b = highs[highs.length - 1];
      const barsApart = Math.abs(b - a);
      const priceDelta = closesSlice[b] - closesSlice[a];
      const rsiDelta = rsiSlice[b] - rsiSlice[a];
      const priceDeltaAbs = Math.abs(priceDelta);
      const rsiDeltaAbs = Math.abs(rsiDelta);
      const clearEnough = barsApart >= minBarsApart && rsiDeltaAbs >= minRsiDelta && (localRange <= 0 || priceDeltaAbs / localRange * 100 >= 2);
      if (clearEnough && priceDelta > 0 && rsiDelta < 0) {
        const strength = classifyDivergenceStrength(priceDeltaAbs, rsiDeltaAbs, barsApart, localRange);
        bearishDivergence = true;
        bearishDivergenceStrength = strength;
        bearPoints += strength === "forte" ? 2 : 0.8;
        divergenceNotes.push(`Bearish regular (${strength}) barras=${barsApart}, \u0394RSI=${formatNum(rsiDelta, 2)}, \u0394Pre\xE7o=${formatNum(priceDelta, 5)}`);
        reasons.push(`Diverg\xEAncia de baixa REGULAR (${strength}): pre\xE7o fez topo mais alto enquanto RSI fez topo mais baixo (piv\xF4s claros, dist\xE2ncia ${barsApart} barras).`);
      }
      if (clearEnough && priceDelta < 0 && rsiDelta > 0) {
        const strength = classifyDivergenceStrength(priceDeltaAbs, rsiDeltaAbs, barsApart, localRange);
        hiddenBearishDivergence = true;
        hiddenBearishDivergenceStrength = strength;
        bearPoints += strength === "forte" ? 1.2 : 0.5;
        divergenceNotes.push(`Bearish oculta (${strength}) barras=${barsApart}, \u0394RSI=${formatNum(rsiDelta, 2)}, \u0394Pre\xE7o=${formatNum(priceDelta, 5)}`);
        reasons.push(`Diverg\xEAncia de baixa OCULTA (${strength}): pre\xE7o fez topo mais baixo enquanto RSI fez topo mais alto (continua\xE7\xE3o poss\xEDvel).`);
      }
    }
  } else if (closesSlice.length >= 12 && isChoppyRegime) {
    divergenceNotes.push("Diverg\xEAncias suprimidas por regime lateral/choppy (6.1).");
  }
  evidences.push({ label: "Diverg\xEAncia de alta (regular)", value: bullishDivergence ? `Detectada (${bullishDivergenceStrength})` : "N\xE3o detectada" });
  evidences.push({ label: "Diverg\xEAncia de baixa (regular)", value: bearishDivergence ? `Detectada (${bearishDivergenceStrength})` : "N\xE3o detectada" });
  evidences.push({ label: "Diverg\xEAncia alta oculta", value: hiddenBullishDivergence ? `Detectada (${hiddenBullishDivergenceStrength})` : "N\xE3o detectada" });
  evidences.push({ label: "Diverg\xEAncia baixa oculta", value: hiddenBearishDivergence ? `Detectada (${hiddenBearishDivergenceStrength})` : "N\xE3o detectada" });
  if (divergenceNotes.length > 0) evidences.push({ label: "Detalhe diverg\xEAncias (6.1)", value: divergenceNotes.slice(0, 2).join(" | ") });
  if (visual) {
    const rv = visual.rsiVisual;
    const rsiLine = visual.indicators.find((i) => i.indicator === "RSI");
    const obLine = visual.indicators.find((i) => i.indicator === "RSI_OB");
    const osLine = visual.indicators.find((i) => i.indicator === "RSI_OS");
    if (rsiLine?.status !== "NAO_IDENTIFICADO") {
      evidences.push({ label: "RSI visual (linha)", value: `${rsiLine?.status ?? "N/D"}${rsiLine?.detectedColor ? ` (${rsiLine.detectedColor})` : ""}` });
    } else {
      missing.push("Linha RSI n\xE3o identificada visualmente no painel (usando RSI calculado pelos candles extra\xEDdos quando dispon\xEDvel).");
    }
    if (obLine && obLine.status !== "NAO_IDENTIFICADO") evidences.push({ label: "Linha sobrecompra (70) visual", value: obLine.status });
    if (osLine && osLine.status !== "NAO_IDENTIFICADO") evidences.push({ label: "Linha sobrevenda (30) visual", value: osLine.status });
    if (rv.rsiLineDetected) {
      const posMap = { above_70: "Acima de 70 (sobrecompra)", near_70: "Pr\xF3ximo de 70", between: "Entre 30 e 70", near_30: "Pr\xF3ximo de 30", below_30: "Abaixo de 30 (sobrevenda)", unknown: "Indeterminada" };
      evidences.push({ label: "Posi\xE7\xE3o visual do RSI", value: posMap[rv.position] ?? rv.position });
      evidences.push({ label: "Dire\xE7\xE3o visual do RSI", value: rv.direction === "up" ? "Subindo" : rv.direction === "down" ? "Caindo" : rv.direction === "flat" ? "Est\xE1vel" : "Indeterminada" });
      reasons.push(`RSI visual: posi\xE7\xE3o ${posMap[rv.position] ?? rv.position}, dire\xE7\xE3o ${rv.direction} (confirma\xE7\xE3o visual).`);
      if (rv.direction === "up") {
        bullPoints += 0.4;
        reasons.push("RSI visual subindo (confirma\xE7\xE3o visual de momentum).");
      }
      if (rv.direction === "down") {
        bearPoints += 0.4;
        reasons.push("RSI visual caindo (confirma\xE7\xE3o visual de momentum).");
      }
      if (rv.leavingOversold) {
        bullPoints += 0.8;
        reasons.push("RSI visual saindo de regi\xE3o de sobrevenda/30.");
      }
      if (rv.leavingOverbought) {
        bearPoints += 0.8;
        reasons.push("RSI visual saindo de regi\xE3o de sobrecompra/70.");
      }
      if (rv.position === "below_30" && !rv.leavingOversold && rv.direction !== "up") reasons.push("RSI visual em sobrevenda, mas sem gatilho de recupera\xE7\xE3o (n\xE3o antecipar CALL).");
      if (rv.position === "above_70" && !rv.leavingOverbought && rv.direction !== "down") reasons.push("RSI visual em sobrecompra, mas sem gatilho de perda de for\xE7a (n\xE3o antecipar PUT).");
    }
  }
  const diff = Math.abs(bullPoints - bearPoints);
  let direction = "WAIT";
  if (rsi14 === null && !visual?.rsiVisual.rsiLineDetected) {
    direction = "WAIT";
  } else if (diff < 0.8) {
    direction = "WAIT";
    reasons.push("Momentum sem confirma\xE7\xE3o direcional suficiente.");
  } else if (bullPoints > bearPoints) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  if (rsi14 !== null && rsi14 < 30 && direction === "PUT") {
    reasons.push("RSI est\xE1 em sobrevenda, mas a dire\xE7\xE3o do momentum ainda n\xE3o confirmou revers\xE3o para CALL; sinal n\xE3o deve ser antecipado.");
  }
  if (rsi14 !== null && rsi14 > 70 && direction === "CALL") {
    reasons.push("RSI est\xE1 em sobrecompra, mas a dire\xE7\xE3o do momentum ainda n\xE3o confirmou revers\xE3o para PUT; sinal n\xE3o deve ser antecipado.");
  }
  if (rsi14 !== null && rsi14 < 30 && direction === "CALL" && !(rsi14Prev !== null && rsi14Prev < 30 && rsi14 >= 30)) {
    reasons.push("CALL em contexto de sobrevenda: s\xF3 \xE9 v\xE1lido por confirma\xE7\xE3o de recupera\xE7\xE3o/outros gatilhos, nunca por sobrevenda isolada.");
  }
  if (rsi14 !== null && rsi14 > 70 && direction === "PUT" && !(rsi14Prev !== null && rsi14Prev > 70 && rsi14 <= 70)) {
    reasons.push("PUT em contexto de sobrecompra: s\xF3 \xE9 v\xE1lido por confirma\xE7\xE3o de perda de for\xE7a/outros gatilhos, nunca por sobrecompra isolada.");
  }
  const dataQuality = clamp2(Math.round((candles.length >= 30 ? 95 : candles.length >= 20 ? 70 : 35) - missing.length * 15), 0, 100);
  const technicalConfidence = clamp2(Math.round(45 + diff * 11 + (dataQuality - 50) * 0.15), 0, 94);
  return {
    rsi14Series,
    rsi7Series,
    result: {
      id: "momentum",
      name: "IA 03 \u2014 Momentum (RSI)",
      role: "RSI 14/7, sobrecompra/sobrevenda, diverg\xEAncias regulares/ocultas e dire\xE7\xE3o do momentum",
      status: rsi14 === null && !visual?.rsiVisual.rsiLineDetected ? "blocked" : "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        rsi14,
        rsi7,
        rsi14Prev,
        rsi7Prev,
        bullishDivergence,
        bearishDivergence,
        hiddenBullishDivergence,
        hiddenBearishDivergence,
        bullishDivergenceStrength,
        bearishDivergenceStrength,
        hiddenBullishDivergenceStrength,
        hiddenBearishDivergenceStrength,
        divergenceNotes,
        bullPoints,
        bearPoints,
        rsiVisual: visual?.rsiVisual ?? null,
        // 6.2
        overboughtOversoldIsTrigger: false,
        // 6.3
        rsiSource,
        rsiCalculatedAvailable: hasCalculatedRsi,
        rsiVisualAvailable: hasVisualRsi,
        // 6.4
        stochRsiUsed: false,
        stochRsiNote: "StochRSI n\xE3o aplicado ao consenso (aguarda calibra\xE7\xE3o A/B).",
        regimeLabel: regimeLabel || null,
        isChoppyRegime
      }
    }
  };
}

// src/lib/engine/bollinger.ts
function percentileRank(values, value) {
  if (values.length === 0) return 50;
  const sorted = [...values].sort((a, b) => a - b);
  let count = 0;
  for (const v of sorted) {
    if (v <= value) count++;
  }
  return count / sorted.length * 100;
}
function analyzeBollinger(candles, visual, options) {
  const closes = candles.map((c) => c.close);
  const series = bollingerBands(closes, 20, 2);
  const altSeries = bollingerBands(closes, 20, 2.5);
  const narrowSeries = bollingerBands(closes, 20, 1.5);
  const last = series[series.length - 1] ?? null;
  const prev = series[series.length - 2] ?? null;
  const lastAlt = altSeries[altSeries.length - 1] ?? null;
  const lastNarrow = narrowSeries[narrowSeries.length - 1] ?? null;
  const candle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];
  const regimeLabel = String(options?.regimeLabel ?? "");
  const regimeAvoid = !!options?.regimeAvoid;
  const regimeChopStrong = !!options?.regimeChopStrong;
  const marketCondition = String(options?.marketCondition ?? "");
  const isRangeRegime = regimeChopStrong || regimeAvoid || /lateral|range|consolida|chop/i.test(regimeLabel);
  const isStrongTrendUp = /tend[eê]ncia forte de alta/i.test(regimeLabel) || marketCondition === "TREND_UP";
  const isStrongTrendDown = /tend[eê]ncia forte de baixa/i.test(regimeLabel) || marketCondition === "TREND_DOWN";
  const isStrongTrend = isStrongTrendUp || isStrongTrendDown;
  const evidences = [];
  const missing = [];
  const reasons = [];
  if (!last || !candle) {
    missing.push("Bandas de Bollinger indispon\xEDveis (poucos candles).");
    return {
      series,
      result: {
        id: "bollinger",
        name: "IA 04 \u2014 Bollinger Bands",
        role: "Volatilidade, toque/rejei\xE7\xE3o nas bandas, squeeze e expans\xE3o",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: 20,
        evidences,
        missing,
        justification: "Bandas de Bollinger n\xE3o puderam ser calculadas com seguran\xE7a."
      }
    };
  }
  evidences.push({ label: "Banda superior (20,2)", value: formatNum(last.upper, 4) });
  evidences.push({ label: "Banda m\xE9dia (20)", value: formatNum(last.middle, 4) });
  evidences.push({ label: "Banda inferior (20,2)", value: formatNum(last.lower, 4) });
  evidences.push({ label: "%B", value: formatNum(last.percentB, 3) });
  evidences.push({ label: "Bandwidth", value: formatNum(last.bandwidth, 4) });
  if (lastNarrow) {
    evidences.push({ label: "Bandas (20,1.5) contexto", value: `${formatNum(lastNarrow.lower, 4)} / ${formatNum(lastNarrow.upper, 4)}` });
  }
  if (lastAlt) {
    evidences.push({ label: "Bandas (20,2.5) contexto", value: `${formatNum(lastAlt.lower, 4)} / ${formatNum(lastAlt.upper, 4)}` });
  }
  const close = candle.close;
  const high = candle.high;
  const low = candle.low;
  const range = Math.max(candle.range, 1e-4);
  const touchedUpper = high >= last.upper;
  const touchedLower = low <= last.lower;
  const closedAboveUpper = close > last.upper;
  const closedBelowLower = close < last.lower;
  const closedInside = close <= last.upper && close >= last.lower;
  const prevTouchedUpper = prevCandle && prev ? prevCandle.high >= prev.upper : false;
  const prevTouchedLower = prevCandle && prev ? prevCandle.low <= prev.lower : false;
  const prevClosedOutsideUpper = prevCandle && prev ? prevCandle.close > prev.upper : false;
  const prevClosedOutsideLower = prevCandle && prev ? prevCandle.close < prev.lower : false;
  let bullPoints = 0;
  let bearPoints = 0;
  const historicalBandwidths = series.map((v) => v?.bandwidth).filter((v) => typeof v === "number");
  const lookbackBw = historicalBandwidths.slice(-80);
  const bwPercentile = percentileRank(lookbackBw, last.bandwidth);
  const recentBandwidths = historicalBandwidths.slice(-10);
  const avgBandwidth = recentBandwidths.length ? recentBandwidths.reduce((a, b) => a + b, 0) / recentBandwidths.length : last.bandwidth;
  const squeezeByPercentile = lookbackBw.length >= 20 ? bwPercentile <= 20 : last.bandwidth < avgBandwidth * 0.75;
  const squeeze = squeezeByPercentile;
  const expansion = last.bandwidth > avgBandwidth * 1.25;
  evidences.push({ label: "Percentil de Bandwidth (7.2)", value: lookbackBw.length >= 20 ? `${formatNum(bwPercentile, 1)}%` : "N/D (hist\xF3rico insuficiente)" });
  if (squeeze) reasons.push(`Bandas comprimidas (squeeze real por percentil${lookbackBw.length >= 20 ? ` ${formatNum(bwPercentile, 1)}%` : ""}): volatilidade historicamente baixa, poss\xEDvel movimento forte.`);
  if (expansion) reasons.push("Bandas expandidas: volatilidade elevada; rompimentos podem ser continua\xE7\xE3o, n\xE3o revers\xE3o autom\xE1tica.");
  if (!squeeze && !expansion) reasons.push("Volatilidade das bandas em faixa intermedi\xE1ria.");
  const upperWickRatio = (high - Math.max(candle.open, candle.close)) / range;
  const lowerWickRatio = (Math.min(candle.open, candle.close) - low) / range;
  const closedBackInsideUpper = close < last.upper;
  const closedBackInsideLower = close > last.lower;
  const upperRejection = touchedUpper && closedBackInsideUpper && upperWickRatio >= 0.25;
  const lowerRejection = touchedLower && closedBackInsideLower && lowerWickRatio >= 0.25;
  if (touchedUpper) reasons.push("Pre\xE7o tocou/rompeu a banda superior.");
  if (touchedLower) reasons.push("Pre\xE7o tocou/rompeu a banda inferior.");
  const regimeNoteParts = [];
  if (isRangeRegime) regimeNoteParts.push("Regime lateral/range: priorizar retorno \xE0 m\xE9dia com confirma\xE7\xE3o.");
  if (isStrongTrendUp) regimeNoteParts.push("Regime tend\xEAncia forte de alta: priorizar walk/follow-through; bloquear revers\xE3o precoce em topo.");
  if (isStrongTrendDown) regimeNoteParts.push("Regime tend\xEAncia forte de baixa: priorizar walk/follow-through; bloquear revers\xE3o precoce em fundo.");
  if (regimeNoteParts.length > 0) {
    reasons.push(`Contexto por regime (7.1): ${regimeNoteParts.join(" ")}`);
    evidences.push({ label: "Regime BB (7.1)", value: isRangeRegime ? "Range (mean-reversion)" : isStrongTrend ? "Tend\xEAncia forte (follow-through)" : "Neutro" });
  } else {
    evidences.push({ label: "Regime BB (7.1)", value: "Neutro/indefinido" });
  }
  if (upperRejection) {
    if (isStrongTrendUp) {
      bearPoints += 0.2;
      reasons.push("Rejei\xE7\xE3o na banda superior detectada, mas BLOQUEADA para revers\xE3o por regime de tend\xEAncia forte de alta (evitar top-picking precoce).");
    } else {
      const weight = isRangeRegime ? 1.8 : 1.2;
      bearPoints += weight;
      reasons.push(`Rejei\xE7\xE3o confirmada na banda superior (pavio ${(upperWickRatio * 100).toFixed(0)}% + fechamento de volta na banda).${isRangeRegime ? " Contexto de range favorece retorno \xE0 m\xE9dia." : ""}`);
    }
  }
  if (lowerRejection) {
    if (isStrongTrendDown) {
      bullPoints += 0.2;
      reasons.push("Rejei\xE7\xE3o na banda inferior detectada, mas BLOQUEADA para revers\xE3o por regime de tend\xEAncia forte de baixa (evitar bottom-picking precoce).");
    } else {
      const weight = isRangeRegime ? 1.8 : 1.2;
      bullPoints += weight;
      reasons.push(`Rejei\xE7\xE3o confirmada na banda inferior (pavio ${(lowerWickRatio * 100).toFixed(0)}% + fechamento de volta na banda).${isRangeRegime ? " Contexto de range favorece retorno \xE0 m\xE9dia." : ""}`);
    }
  }
  if (touchedUpper && !upperRejection) {
    reasons.push("Toque na banda superior SEM rejei\xE7\xE3o confirmada: n\xE3o \xE9 gatilho de revers\xE3o (7.3).");
  }
  if (touchedLower && !lowerRejection) {
    reasons.push("Toque na banda inferior SEM rejei\xE7\xE3o confirmada: n\xE3o \xE9 gatilho de revers\xE3o (7.3).");
  }
  if (prevClosedOutsideUpper && closedInside && close < (prevCandle?.close ?? close)) {
    if (isStrongTrendUp) {
      bearPoints += 0.3;
      reasons.push("Retorno para dentro da banda superior ap\xF3s fechamento fora, mas em tend\xEAncia forte de alta conta pouco (pode ser s\xF3 pausa).");
    } else {
      bearPoints += isRangeRegime ? 1.4 : 1;
      reasons.push("Pre\xE7o retornou para dentro da banda superior ap\xF3s fechar fora (poss\xEDvel exaust\xE3o de alta / retorno \xE0 m\xE9dia).");
    }
  }
  if (prevClosedOutsideLower && closedInside && close > (prevCandle?.close ?? close)) {
    if (isStrongTrendDown) {
      bullPoints += 0.3;
      reasons.push("Retorno para dentro da banda inferior ap\xF3s fechamento fora, mas em tend\xEAncia forte de baixa conta pouco (pode ser s\xF3 pausa).");
    } else {
      bullPoints += isRangeRegime ? 1.4 : 1;
      reasons.push("Pre\xE7o retornou para dentro da banda inferior ap\xF3s fechar fora (poss\xEDvel exaust\xE3o de baixa / retorno \xE0 m\xE9dia).");
    }
  }
  const strongBullBody = candle.color === "green" && candle.body > range * 0.55;
  const strongBearBody = candle.color === "red" && candle.body > range * 0.55;
  const walkingUpper = touchedUpper && strongBullBody && close >= last.upper * 0.999;
  const walkingLower = touchedLower && strongBearBody && close <= last.lower * 1.001;
  if (walkingUpper) {
    const w = isStrongTrendUp ? 1 : 0.4;
    bullPoints += w;
    reasons.push(`Walking the band superior (continua\xE7\xE3o de alta)${isStrongTrendUp ? " \u2014 favorecido pelo regime de tend\xEAncia forte." : "."}`);
    if (isStrongTrendUp) {
      bearPoints = Math.min(bearPoints, 0.4);
    }
  }
  if (walkingLower) {
    const w = isStrongTrendDown ? 1 : 0.4;
    bearPoints += w;
    reasons.push(`Walking the band inferior (continua\xE7\xE3o de baixa)${isStrongTrendDown ? " \u2014 favorecido pelo regime de tend\xEAncia forte." : "."}`);
    if (isStrongTrendDown) {
      bullPoints = Math.min(bullPoints, 0.4);
    }
  }
  if (close > last.middle) {
    reasons.push("Pre\xE7o acima da banda m\xE9dia (vi\xE9s comprador no contexto das bandas).");
  } else if (close < last.middle) {
    reasons.push("Pre\xE7o abaixo da banda m\xE9dia (vi\xE9s vendedor no contexto das bandas).");
  }
  if (prevTouchedUpper && !touchedUpper && close < last.middle) {
    bearPoints += isRangeRegime ? 0.5 : 0.2;
    reasons.push("Pre\xE7o se afastou da banda superior em dire\xE7\xE3o \xE0 m\xE9dia.");
  }
  if (prevTouchedLower && !touchedLower && close > last.middle) {
    bullPoints += isRangeRegime ? 0.5 : 0.2;
    reasons.push("Pre\xE7o se afastou da banda inferior em dire\xE7\xE3o \xE0 m\xE9dia.");
  }
  const bandPositionParts = [];
  bandPositionParts.push(close > last.upper ? "acima BB(2.0)" : close < last.lower ? "abaixo BB(2.0)" : close >= last.middle ? "entre m\xE9dia e BB superior (2.0)" : "entre m\xE9dia e BB inferior (2.0)");
  if (lastNarrow) {
    bandPositionParts.push(close > lastNarrow.upper ? "acima BB(1.5)" : close < lastNarrow.lower ? "abaixo BB(1.5)" : "dentro BB(1.5)");
  }
  if (lastAlt) {
    bandPositionParts.push(close > lastAlt.upper ? "acima BB(2.5)" : close < lastAlt.lower ? "abaixo BB(2.5)" : "dentro BB(2.5)");
  }
  evidences.push({ label: "Posi\xE7\xE3o relativa \xE0s bandas (7.4)", value: bandPositionParts.join(" | ") });
  if (visual) {
    const vb = visual.bollingerVisual;
    const upperLine = visual.indicators.find((i) => i.indicator === "BB_UPPER");
    const middleLine = visual.indicators.find((i) => i.indicator === "BB_MIDDLE");
    const lowerLine = visual.indicators.find((i) => i.indicator === "BB_LOWER");
    const bbVisualCount = [upperLine, middleLine, lowerLine].filter((l) => l && l.status !== "NAO_IDENTIFICADO").length;
    if (bbVisualCount > 0) {
      evidences.push({ label: "BB reconhecidas visualmente", value: [upperLine, middleLine, lowerLine].filter((l) => l && l.status !== "NAO_IDENTIFICADO").map((l) => `${l.name} (${l.status})`).join(", ") });
      reasons.push(`Reconhecimento visual de Bollinger: ${bbVisualCount}/3 linhas identificadas.`);
    } else {
      missing.push("Bandas de Bollinger n\xE3o identificadas visualmente por cor/posi\xE7\xE3o (usando BB calculada pelos candles extra\xEDdos).");
    }
    if (vb.rejectionLower) {
      if (isStrongTrendDown) {
        bullPoints += 0.2;
        reasons.push("Visual: rejei\xE7\xE3o na banda inferior, mas regime de tend\xEAncia forte de baixa limita revers\xE3o.");
      } else {
        bullPoints += isRangeRegime ? 1 : 0.7;
        reasons.push("Visual: rejei\xE7\xE3o confirmada na banda inferior (pre\xE7o tocou/regi\xE3o inferior e fechou para dentro).");
      }
    }
    if (vb.rejectionUpper) {
      if (isStrongTrendUp) {
        bearPoints += 0.2;
        reasons.push("Visual: rejei\xE7\xE3o na banda superior, mas regime de tend\xEAncia forte de alta limita revers\xE3o.");
      } else {
        bearPoints += isRangeRegime ? 1 : 0.7;
        reasons.push("Visual: rejei\xE7\xE3o confirmada na banda superior (pre\xE7o tocou/regi\xE3o superior e fechou para dentro).");
      }
    }
    if (vb.priceOutsideLower && !vb.rejectionLower) {
      reasons.push("Visual: pre\xE7o fora/abaixo da banda inferior (sem rejei\xE7\xE3o confirmada; pode ser continua\xE7\xE3o).");
    }
    if (vb.priceOutsideUpper && !vb.rejectionUpper) {
      reasons.push("Visual: pre\xE7o fora/acima da banda superior (sem rejei\xE7\xE3o confirmada; pode ser continua\xE7\xE3o).");
    }
    if (vb.walkingLower) {
      bearPoints += isStrongTrendDown ? 0.4 : 0.1;
      reasons.push("Visual: pre\xE7o caminhando junto \xE0 banda inferior (continua\xE7\xE3o baixista poss\xEDvel).");
    }
    if (vb.walkingUpper) {
      bullPoints += isStrongTrendUp ? 0.4 : 0.1;
      reasons.push("Visual: pre\xE7o caminhando junto \xE0 banda superior (continua\xE7\xE3o altista poss\xEDvel).");
    }
    if (vb.squeeze === true) {
      reasons.push("Visual: poss\xEDvel squeeze/contra\xE7\xE3o das bandas.");
    }
    if (vb.expansion === true) {
      reasons.push("Visual: poss\xEDvel expans\xE3o das bandas.");
    }
    if (vb.priceNearUpper) evidences.push({ label: "Visual: pre\xE7o perto banda superior", value: "Sim" });
    if (vb.priceNearLower) evidences.push({ label: "Visual: pre\xE7o perto banda inferior", value: "Sim" });
  }
  const diff = Math.abs(bullPoints - bearPoints);
  let direction = "WAIT";
  if (diff < 0.8) {
    direction = "WAIT";
    reasons.push("Sem sinal de revers\xE3o/continua\xE7\xE3o suficientemente claro pelas bandas.");
  } else if (bullPoints > bearPoints) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  if ((touchedUpper || touchedLower) && diff < 1.2) {
    reasons.push("Toque na banda sozinho n\xE3o \xE9 gatilho; \xE9 necess\xE1ria confirma\xE7\xE3o adicional (rejei\xE7\xE3o/retorno/estrutura).");
  }
  if (isStrongTrendUp && direction === "PUT" && !upperRejection) {
    direction = "WAIT";
    reasons.push("Regime de tend\xEAncia forte de alta: BB n\xE3o confirma revers\xE3o para PUT sem rejei\xE7\xE3o forte.");
  }
  if (isStrongTrendDown && direction === "CALL" && !lowerRejection) {
    direction = "WAIT";
    reasons.push("Regime de tend\xEAncia forte de baixa: BB n\xE3o confirma revers\xE3o para CALL sem rejei\xE7\xE3o forte.");
  }
  const dataQuality = clamp2(Math.round(candles.length >= 30 ? 95 : candles.length >= 20 ? 75 : 35), 0, 100);
  let technicalConfidence = clamp2(Math.round(44 + diff * 12 + (dataQuality - 50) * 0.15), 0, 92);
  if (isRangeRegime && diff < 1.5) technicalConfidence = clamp2(technicalConfidence - 8, 0, 92);
  if (isStrongTrend && (isStrongTrendUp && direction === "PUT" || isStrongTrendDown && direction === "CALL")) {
    technicalConfidence = clamp2(technicalConfidence - 10, 0, 92);
  }
  evidences.push({ label: "Toque banda superior", value: touchedUpper ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Toque banda inferior", value: touchedLower ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Rejei\xE7\xE3o superior confirmada (7.3)", value: upperRejection ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Rejei\xE7\xE3o inferior confirmada (7.3)", value: lowerRejection ? "Sim" : "N\xE3o" });
  evidences.push({ label: "Squeeze (percentil)", value: squeeze ? `Sim (${formatNum(bwPercentile, 1)}%)` : "N\xE3o" });
  evidences.push({ label: "Expans\xE3o", value: expansion ? "Sim" : "N\xE3o" });
  return {
    series,
    result: {
      id: "bollinger",
      name: "IA 04 \u2014 Bollinger Bands",
      role: "Volatilidade, rejei\xE7\xE3o nas bandas e contexto de continua\xE7\xE3o/revers\xE3o",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        upper: last.upper,
        middle: last.middle,
        lower: last.lower,
        percentB: last.percentB,
        bandwidth: last.bandwidth,
        upper15: lastNarrow?.upper ?? null,
        lower15: lastNarrow?.lower ?? null,
        upper25: lastAlt?.upper ?? null,
        lower25: lastAlt?.lower ?? null,
        touchedUpper,
        touchedLower,
        upperRejection,
        lowerRejection,
        squeeze,
        expansion,
        bandwidthPercentile: bwPercentile,
        squeezeByPercentile,
        walkingUpper,
        walkingLower,
        regimeLabel: regimeLabel || null,
        marketCondition: marketCondition || null,
        isRangeRegime,
        isStrongTrendUp,
        isStrongTrendDown,
        visual: visual?.bollingerVisual ?? null
      }
    }
  };
}

// src/lib/engine/ml.ts
var DEFAULT_ML_POLICY = {
  minSamplesTotal: 120,
  minSamplesPerClass: 30,
  minSamplesPerRegime: 15,
  minWalkForwardWindows: 2,
  maxDriftScoreForUse: 70,
  minCalibrationImprovement: 0
};
var MODEL_STORAGE_KEY = "nexus-trader-ml-model-v2";
var DATASET_STORAGE_KEY = "nexus-trader-ml-dataset-v2";
var LEGACY_MODEL_STORAGE_KEY = "nexus-trader-ml-model-v1";
var LEGACY_DATASET_STORAGE_KEY = "nexus-trader-ml-dataset-v1";
var FEATURE_NAMES_V1 = [
  "close_minus_ema20",
  "ema20_minus_ema50",
  "ema20_slope",
  "rsi14_norm",
  "rsi14_delta",
  "bb_percent_b",
  "bb_bandwidth",
  "body_pct",
  "upper_wick_pct",
  "lower_wick_pct",
  "return_1",
  "return_3",
  "atr_norm",
  "range_norm",
  "trend_slope_20"
];
var FEATURE_NAMES_V2 = [
  ...FEATURE_NAMES_V1,
  // 20.2
  "adx_norm",
  "atr_pct_norm",
  "efficiency_ratio",
  "dist_support_norm",
  "dist_resistance_norm",
  "rr_ratio_norm",
  "conflict_score",
  "confluence_family_score",
  "regime_trend_flag",
  "regime_chop_flag"
];
function sigmoid2(z) {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}
function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] ?? 0) * (b[i] ?? 0);
  return s;
}
function safeNum(v, fallback = 0) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function clip(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function hasStorage() {
  return typeof localStorage !== "undefined";
}
function meanArr(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function inferRegimeLabel(adx14, er, atrPct) {
  if (adx14 !== null && adx14 < 18 && (er === null || er < 0.25)) return "LATERAL_CHOP";
  if (adx14 !== null && adx14 >= 25) return "TENDENCIA";
  if (atrPct !== null && atrPct > 1.2) return "VOLATIL_ALTA";
  return "TRANSICAO";
}
function extractFeatures(candles, context = {}, schema = "v2") {
  if (candles.length < 60) return null;
  const closes = candles.map((c2) => c2.close);
  const highs = candles.map((c2) => c2.high);
  const lows = candles.map((c2) => c2.low);
  const ema20Arr = ema(closes, 20);
  const ema50Arr = ema(closes, 50);
  const rsi14Arr = rsi(closes, 14);
  const bbArr = bollingerBands(closes, 20, 2);
  const atr14Arr = atr(highs, lows, closes, 14);
  const i = candles.length - 1;
  const c = candles[i];
  const prev = candles[i - 1];
  const prev3 = candles[i - 3];
  const e20 = ema20Arr[i];
  const e50 = ema50Arr[i];
  const e20prev = ema20Arr[i - 1];
  const r = rsi14Arr[i];
  const rPrev = rsi14Arr[i - 1];
  const b = bbArr[i];
  const a = atr14Arr[i];
  const slope20 = linearRegressionSlope(closes, 20);
  if (e20 == null || e50 == null || e20prev == null || r == null || rPrev == null || !b || a == null || !prev || !prev3 || slope20 == null) {
    return null;
  }
  const range = Math.max(c.range, 1e-4);
  const atrNorm = a / Math.max(Math.abs(c.close), 1e-4);
  const base = [
    clip((c.close - e20) / Math.max(Math.abs(e20), 1e-4), -0.2, 0.2),
    clip((e20 - e50) / Math.max(Math.abs(e50), 1e-4), -0.2, 0.2),
    clip((e20 - e20prev) / Math.max(Math.abs(e20prev), 1e-4), -0.05, 0.05),
    clip((r - 50) / 50, -1, 1),
    clip((r - rPrev) / 50, -1, 1),
    clip(b.percentB, -1.5, 2.5),
    clip(b.bandwidth / 10, -2, 2),
    clip(c.body / range, 0, 1),
    clip(c.upperWick / range, 0, 1),
    clip(c.lowerWick / range, 0, 1),
    clip((c.close - prev.close) / Math.max(Math.abs(prev.close), 1e-4), -0.1, 0.1),
    clip((c.close - prev3.close) / Math.max(Math.abs(prev3.close), 1e-4), -0.2, 0.2),
    clip(atrNorm, 0, 0.1),
    clip(range / Math.max(Math.abs(c.close), 1e-4), 0, 0.1),
    clip(slope20 / Math.max(Math.abs(c.close), 1e-4), -0.05, 0.05)
  ];
  if (schema === "v1") {
    if (base.some((v) => !Number.isFinite(v))) return null;
    return { features: base };
  }
  const adxArr = adx(highs, lows, closes, 14);
  const adx14 = context.adx14 ?? adxArr[i] ?? null;
  const atrPctArr = atrPercent(atr14Arr, closes);
  const atrPctVal = context.atrPct ?? atrPctArr[i] ?? atrNorm * 100;
  const er = context.efficiencyRatio ?? kaufmanEfficiencyRatio(closes, 10) ?? null;
  const support = context.support ?? null;
  const resistance = context.resistance ?? null;
  const distSupportNorm = support !== null && Number.isFinite(support) ? clip((c.close - support) / Math.max(Math.abs(c.close), 1e-4), -0.2, 0.2) : 0;
  const distResistanceNorm = resistance !== null && Number.isFinite(resistance) ? clip((resistance - c.close) / Math.max(Math.abs(c.close), 1e-4), -0.2, 0.2) : 0;
  const rr = context.rrRatio ?? null;
  const rrNorm = rr === null ? 0 : clip((rr - 1) / 2, -1, 2);
  const conflictScore = clip(safeNum(context.conflictScore, 0), 0, 1);
  const confluenceFamilyScore = clip(safeNum(context.confluenceFamilyScore, 0), -1, 1);
  const regimeLabel = context.regimeLabel ?? inferRegimeLabel(adx14, er, atrPctVal);
  const regimeTrendFlag = /tend|alta|baixa|bull|bear/i.test(regimeLabel) && !/chop|lateral|range/i.test(regimeLabel) ? c.close >= (e20 ?? c.close) ? 1 : -1 : 0;
  const regimeChopFlag = context.regimeChop ?? /chop|lateral|range|consolida/i.test(regimeLabel) ? 1 : 0;
  const v2 = [
    ...base,
    clip(safeNum(adx14, 20) / 100, 0, 1),
    clip(safeNum(atrPctVal, 0) / 5, 0, 1),
    clip(safeNum(er, 0), 0, 1),
    distSupportNorm,
    distResistanceNorm,
    rrNorm,
    conflictScore,
    confluenceFamilyScore,
    regimeTrendFlag,
    regimeChopFlag
  ];
  if (v2.some((v) => !Number.isFinite(v))) return null;
  return {
    features: v2,
    meta: {
      adx14: safeNum(adx14, 0),
      atrPct: safeNum(atrPctVal, 0),
      efficiencyRatio: safeNum(er, 0),
      rrRatio: safeNum(rr, 0),
      conflictScore,
      confluenceFamilyScore,
      regimeTrendFlag,
      regimeChopFlag
    }
  };
}
function predictProbabilityRaw(weights, features) {
  const x = [1, ...features];
  return sigmoid2(dot(weights, x));
}
function applyCalibration(p, cal) {
  if (!cal) return p;
  const eps = 1e-6;
  const logit = Math.log(Math.min(1 - eps, Math.max(eps, p)) / (1 - Math.min(1 - eps, Math.max(eps, p))));
  return sigmoid2(cal.a * logit + cal.b);
}
function detectDrift(model, recentSamples) {
  if (!model?.trainingStats || recentSamples.length < 20) {
    return { status: "insufficient", score: 0, details: ["Amostras recentes insuficientes para drift."], comparedSamples: recentSamples.length };
  }
  const stats = model.trainingStats;
  const n = Math.min(stats.mean.length, recentSamples[0].features.length);
  let accum = 0;
  let counted = 0;
  const details = [];
  for (let i = 0; i < n; i++) {
    const recentMean = meanArr(recentSamples.map((s) => s.features[i] ?? 0));
    const baseStd = stats.std[i] || 1e-6;
    const z = Math.abs((recentMean - stats.mean[i]) / baseStd);
    accum += z;
    counted++;
    if (z >= 2) {
      const name = model.featureNames[i] ?? `f${i}`;
      details.push(`${name}: z=${formatNum(z, 2)}`);
    }
  }
  const avgZ = counted > 0 ? accum / counted : 0;
  const score = clamp2(Math.round(avgZ * 35), 0, 100);
  const status = score >= 70 ? "high" : score >= 40 ? "warning" : "ok";
  if (details.length === 0) details.push("Sem drift relevante por feature.");
  return { status, score, details: details.slice(0, 8), comparedSamples: recentSamples.length };
}
function predictEnsemble(model, features) {
  if (model.ensembleWeights && model.ensembleWeights.length > 0) {
    const probs = model.ensembleWeights.map((w) => predictProbabilityRaw(w, features));
    return probs.reduce((a, b) => a + b, 0) / probs.length;
  }
  return predictProbabilityRaw(model.weights, features);
}
function loadModel() {
  try {
    if (!hasStorage()) return null;
    const raw = localStorage.getItem(MODEL_STORAGE_KEY) || localStorage.getItem(LEGACY_MODEL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed?.weights)) return null;
    if (parsed.version !== 2) {
      return {
        type: "logistic_regression",
        version: 2,
        featureSchema: Array.isArray(parsed.featureNames) && parsed.featureNames.length === FEATURE_NAMES_V2.length ? "v2" : "v1",
        featureNames: Array.isArray(parsed.featureNames) ? parsed.featureNames : FEATURE_NAMES_V1,
        weights: parsed.weights,
        trainedAt: parsed.trainedAt || (/* @__PURE__ */ new Date()).toISOString(),
        datasetSize: parsed.datasetSize || 0,
        trainSize: parsed.trainSize || 0,
        validationSize: parsed.validationSize || 0,
        testSize: parsed.testSize || 0,
        metrics: parsed.metrics || null,
        calibration: null,
        walkForward: [],
        trainingStats: void 0,
        minCriteria: { passed: false, reasons: ["Modelo legado sem crit\xE9rios m\xEDnimos v2."] },
        notes: [...parsed.notes || [], "Modelo legado migrado para leitura; retreinar recomendado."]
      };
    }
    return parsed;
  } catch {
    return null;
  }
}
function loadDataset() {
  try {
    if (!hasStorage()) return [];
    const raw = localStorage.getItem(DATASET_STORAGE_KEY) || localStorage.getItem(LEGACY_DATASET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((s) => ({
      ...s,
      marketType: s.marketType ?? "unknown",
      source: s.source ?? "unknown",
      featureSchema: s.featureSchema ?? ((s.features?.length ?? 0) >= FEATURE_NAMES_V2.length ? "v2" : "v1")
    }));
  } catch {
    return [];
  }
}
function topContributions(model, features, topN = 6) {
  const names = model.featureNames || FEATURE_NAMES_V2;
  const weights = model.weights || [];
  const items = [];
  for (let i = 0; i < Math.min(features.length, names.length); i++) {
    const value = features[i] ?? 0;
    const weight = weights[i + 1] ?? 0;
    const contribution = weight * value;
    items.push({
      name: names[i],
      value,
      weight,
      contribution,
      direction: contribution > 5e-4 ? "CALL" : contribution < -5e-4 ? "PUT" : "NEUTRAL"
    });
  }
  return items.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)).slice(0, topN);
}
function featureVectorForModel(model, candles, context) {
  const schema = model.featureSchema || (model.featureNames?.length === FEATURE_NAMES_V2.length ? "v2" : "v1");
  const fv = extractFeatures(candles, context, schema);
  if (!fv) return null;
  const expected = (model.weights?.length ?? fv.features.length + 1) - 1;
  if (expected === fv.features.length) return fv;
  if (expected > fv.features.length) {
    return { ...fv, features: [...fv.features, ...Array(expected - fv.features.length).fill(0)] };
  }
  return { ...fv, features: fv.features.slice(0, expected) };
}
function predictionFromModel(model, features) {
  const pUpRaw = clamp2(predictEnsemble(model, features), 1e-6, 0.999999);
  const canCalibrate = !!(model.calibration && (model.calibration.improved || (model.calibration.brierAfter ?? 1) <= (model.calibration.brierBefore ?? 1)));
  const pUp = canCalibrate ? clamp2(applyCalibration(pUpRaw, model.calibration), 1e-6, 0.999999) : pUpRaw;
  return { pUpRaw, pUp, calibrated: canCalibrate };
}
function analyzeML(candles, context = {}) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  const fv = extractFeatures(candles, context, "v2");
  if (!fv) {
    return {
      probability: null,
      id: "ml",
      name: "IA 08 - ML Estat\xEDstico",
      role: "Classificador estat\xEDstico (regress\xE3o log\xEDstica / calibra\xE7\xE3o / walk-forward)",
      status: "blocked",
      direction: "WAIT",
      technicalConfidence: 0,
      dataQuality: 15,
      evidences,
      missing: ["N\xE3o foi poss\xEDvel extrair features suficientes (m\xEDnimo ~60 candles com indicadores v\xE1lidos)."],
      justification: "Features insuficientes para classifica\xE7\xE3o estat\xEDstica.",
      meta: { trained: false, featureSchema: "v2", featureNames: FEATURE_NAMES_V2 }
    };
  }
  evidences.push({ label: "Features extra\xEDdas", value: `${fv.features.length} (${"v2"})` });
  evidences.push({ label: "Modelo", value: "Regress\xE3o Log\xEDstica (JS puro) + calibra\xE7\xE3o Platt" });
  const model = loadModel();
  if (!model) {
    reasons.push("Nenhum modelo treinado foi encontrado no ambiente local.");
    reasons.push("Pol\xEDtica: s\xF3 usar dados reais rotulados (OHLC/resultado real), separados por ativo/timeframe/OTC-real.");
    reasons.push("Enquanto n\xE3o houver treino v\xE1lido, nenhuma probabilidade estat\xEDstica calibrada ser\xE1 emitida.");
    evidences.push({ label: "Estado do modelo", value: "N\xC3O TREINADO" });
    missing.push("Modelo n\xE3o treinado (sem dados hist\xF3ricos rotulados suficientes).");
    return {
      probability: null,
      id: "ml",
      name: "IA 08 - ML Estat\xEDstico",
      role: "Classificador estat\xEDstico (regress\xE3o log\xEDstica / calibra\xE7\xE3o / walk-forward)",
      status: "not_trained",
      direction: "WAIT",
      technicalConfidence: 0,
      dataQuality: clamp2(Math.round(candles.length / 80 * 100), 0, 100),
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: { trained: false, featureSchema: "v2", featureNames: FEATURE_NAMES_V2, policy: DEFAULT_ML_POLICY }
    };
  }
  const criteria = model.minCriteria ?? { passed: model.datasetSize >= DEFAULT_ML_POLICY.minSamplesTotal, reasons: [] };
  const dataset = loadDataset();
  const recent = dataset.slice(-Math.min(120, dataset.length));
  const drift = detectDrift(model, recent);
  const driftBlocks = drift.status === "high" && drift.comparedSamples >= 20;
  if (!criteria.passed) {
    evidences.push({ label: "Estado do modelo", value: "INSUFICIENTE (crit\xE9rios m\xEDnimos)" });
    missing.push(...criteria.reasons.length ? criteria.reasons : ["Crit\xE9rios m\xEDnimos n\xE3o atendidos."]);
    return {
      probability: null,
      id: "ml",
      name: "IA 08 - ML Estat\xEDstico",
      role: "Classificador estat\xEDstico (regress\xE3o log\xEDstica / calibra\xE7\xE3o / walk-forward)",
      status: "not_trained",
      direction: "WAIT",
      technicalConfidence: 0,
      dataQuality: clamp2(Math.round(candles.length / 80 * 100), 0, 100),
      evidences,
      missing,
      justification: `Modelo existente, mas crit\xE9rios m\xEDnimos n\xE3o atendidos. ${criteria.reasons.join(" ")}`,
      meta: { trained: true, readyForProduction: false, criteria, drift, featureSchema: model.featureSchema, modelVersion: model.version }
    };
  }
  const modelFv = featureVectorForModel(model, candles, context) || fv;
  const { pUpRaw, pUp, calibrated } = predictionFromModel(model, modelFv.features);
  const pDown = 1 - pUp;
  const direction = pUp >= 0.55 ? "CALL" : pDown >= 0.55 ? "PUT" : "WAIT";
  const probability = Math.max(pUp, pDown);
  const contributions = topContributions(model, modelFv.features, 6);
  evidences.push({ label: "Estado do modelo", value: driftBlocks ? "DRIFT ALTO (probabilidade bloqueada)" : "TREINADO (local)" });
  evidences.push({ label: "Schema de features", value: model.featureSchema });
  evidences.push({ label: "Prob. alta (CALL)", value: `${formatNum(pUp * 100, 2)}%${calibrated ? " (calibrada)" : " (bruta)"}` });
  evidences.push({ label: "Prob. baixa (PUT)", value: `${formatNum(pDown * 100, 2)}%${calibrated ? " (calibrada)" : " (bruta)"}` });
  evidences.push({ label: "Amostras treino/val/teste", value: `${model.trainSize}/${model.validationSize}/${model.testSize}` });
  if (model.metrics?.accuracy != null) evidences.push({ label: "Acur\xE1cia (teste)", value: `${formatNum(model.metrics.accuracy * 100, 2)}%` });
  if (model.metrics?.brierScore != null) evidences.push({ label: "Brier (teste)", value: formatNum(model.metrics.brierScore, 4) });
  if (model.metrics?.logLoss != null) evidences.push({ label: "LogLoss (teste)", value: formatNum(model.metrics.logLoss, 4) });
  evidences.push({ label: "Calibra\xE7\xE3o", value: calibrated ? `Platt ativa (A=${formatNum(model.calibration?.a ?? 0, 3)}, B=${formatNum(model.calibration?.b ?? 0, 3)})` : "N\xE3o aplicada/sem melhora" });
  evidences.push({ label: "Drift", value: `${drift.status} (${drift.score}/100)` });
  if (model.walkForward?.length) evidences.push({ label: "Walk-forward", value: `${model.walkForward.length} janela(s)` });
  if (model.selectedBy) evidences.push({ label: "Modelo selecionado", value: model.selectedBy });
  for (const c of contributions.slice(0, 4)) {
    evidences.push({ label: `Contribui\xE7\xE3o ${c.name}`, value: `${c.direction} (${formatNum(c.contribution, 4)})`, detail: `peso=${formatNum(c.weight, 4)} valor=${formatNum(c.value, 4)}` });
  }
  reasons.push(`Modelo local ${model.type} treinado em ${model.datasetSize} amostras (split cronol\xF3gico).`);
  reasons.push(`Probabilidade estimada (bruta): CALL ${formatNum(pUpRaw * 100, 2)}% / PUT ${formatNum((1 - pUpRaw) * 100, 2)}%.`);
  reasons.push(calibrated ? `Probabilidade calibrada (Platt): CALL ${formatNum(pUp * 100, 2)}% / PUT ${formatNum(pDown * 100, 2)}%.` : "Calibra\xE7\xE3o indispon\xEDvel ou sem melhora; usando probabilidade bruta apenas internamente.");
  if (drift.status !== "ok") reasons.push(`Drift ${drift.status} (score ${drift.score}/100): ${drift.details.slice(0, 2).join(" | ")}`);
  if (direction === "WAIT") reasons.push("Probabilidade abaixo do limiar m\xEDnimo de decis\xE3o (55%) - sa\xEDda WAIT.");
  reasons.push("Esta probabilidade \xE9 estat\xEDstica do modelo local e depende da qualidade/representatividade dos dados de treino.");
  const readyForProduction = criteria.passed && calibrated && !driftBlocks && model.testSize >= 20;
  const status = driftBlocks ? "blocked" : "ok";
  if (driftBlocks) {
    missing.push("Drift alto detectado: probabilidade bloqueada at\xE9 retreino/revalida\xE7\xE3o.");
  }
  if (!calibrated) {
    missing.push("Calibra\xE7\xE3o n\xE3o validada: probabilidade calibrada n\xE3o dispon\xEDvel para exibi\xE7\xE3o.");
  }
  return {
    probability: readyForProduction ? probability : null,
    id: "ml",
    name: "IA 08 - ML Estat\xEDstico",
    role: "Classificador estat\xEDstico (regress\xE3o log\xEDstica / calibra\xE7\xE3o / walk-forward)",
    status,
    direction: driftBlocks ? "WAIT" : direction,
    technicalConfidence: readyForProduction ? clamp2(Math.round(probability * 100), 0, 95) : 0,
    dataQuality: clamp2(Math.round(candles.length / 80 * 100), 0, 100),
    evidences,
    missing,
    justification: reasons.join(" "),
    meta: {
      trained: true,
      pUp,
      pDown,
      pUpRaw,
      calibrated,
      readyForProduction,
      criteria,
      drift,
      featureSchema: model.featureSchema,
      featureNames: model.featureNames,
      topContributions: contributions,
      trainedAt: model.trainedAt,
      metrics: model.metrics,
      walkForward: model.walkForward,
      calibration: model.calibration,
      selectedBy: model.selectedBy,
      modelType: model.type,
      modelVersion: model.version
    }
  };
}

// src/lib/engine/consensus.ts
function getModeConfig(mode) {
  switch (mode) {
    case "agressivo":
      return { mode, minFamilies: 2, minQuality: 42, minGap: 0.4, minRR: 0.8, maxOppositeRatio: 0.85, minSupportCountBase: 2 };
    case "moderado":
      return { mode, minFamilies: 3, minQuality: 48, minGap: 0.55, minRR: 1, maxOppositeRatio: 0.75, minSupportCountBase: 2 };
    case "conservador":
    default:
      return { mode: "conservador", minFamilies: 3, minQuality: 55, minGap: 0.75, minRR: 1.2, maxOppositeRatio: 0.65, minSupportCountBase: 2 };
  }
}
function dirToSignal(direction) {
  if (direction === "CALL") return "BUY";
  if (direction === "PUT") return "SELL";
  return "HOLD";
}
function get(name, specialists) {
  return specialists.find((s) => s.id === name);
}
function getMeta(meta) {
  if (!meta || typeof meta !== "object") return {};
  return meta;
}
function addFactor(factors, factor) {
  factors.push(factor);
}
function weightFor(r, opts) {
  const base = {
    trend: 1.2,
    momentum: 1,
    bollinger: 0.9,
    priceAction: 1.25,
    structure: 1,
    regime: 0.7,
    ml: 0.7,
    smolvlm: 0.35,
    chronos: 0.35,
    visual: 0.25,
    macd: 1.15,
    stochastic: 1.1,
    scalper: 1.25,
    master: 1.6,
    advancedMomentum: 1.1,
    volumeFlow: 1,
    nextCandle: 1.35,
    confirmation: 0,
    dataIntegrity: 0
  };
  let b = base[r.id] ?? 0.5;
  if (r.id === "macd") {
    const tf = opts?.timeframe ?? "UNKNOWN";
    const strongTrend = typeof opts?.adx14 === "number" && opts.adx14 >= 25 && !opts?.regimeAvoid;
    const chop = !!opts?.regimeChopStrong || !!opts?.regimeAvoid;
    if (tf === "M1") b *= 0.75;
    else if (tf === "M5") b *= strongTrend ? 1.1 : 0.95;
    else b *= 0.9;
    if (chop) b *= 0.8;
    if (strongTrend && (tf === "M5" || tf === "M15")) b *= 1.05;
  }
  if (r.id === "stochastic") {
    const strongTrend = typeof opts?.adx14 === "number" && opts.adx14 >= 28;
    const chop = !!opts?.regimeChopStrong;
    if (strongTrend) b *= 0.75;
    if (chop) b *= 0.85;
  }
  if (r.id === "volumeFlow") {
    const inconclusive = !!r.meta?.inconclusiveProxy;
    if (inconclusive) b *= 0.6;
  }
  const qualityFactor2 = clamp2(r.dataQuality / 100, 0.25, 1);
  const confFactor = clamp2(r.technicalConfidence / 100, 0.2, 1);
  if (r.status !== "ok") return 0;
  let w = b * qualityFactor2 * (0.55 + confFactor * 0.45);
  if (r.id === "trend" && opts?.trendPenaltyFactor != null) {
    w *= clamp2(opts.trendPenaltyFactor, 0.2, 1);
  }
  if (r.id === "priceAction" && opts?.paCapFactor != null) {
    w *= clamp2(opts.paCapFactor, 0.2, 1);
  }
  return w;
}
function familyOf(specialistId) {
  switch (specialistId) {
    case "trend":
      return "trend";
    case "momentum":
    case "macd":
    case "stochastic":
    case "advancedMomentum":
    case "scalper":
      return "momentum";
    case "bollinger":
      return "volatility";
    case "structure":
      return "structure";
    case "priceAction":
      return "priceAction";
    case "volumeFlow":
      return "flow";
    case "regime":
      return "regime";
    case "confirmation":
      return "confirmation";
    // nextCandle/ml/smolvlm/chronos/master/visual/dataIntegrity: não contam como família independente de confluência
    default:
      return null;
  }
}
function computeRR(direction, price, support, resistance) {
  if (price === null || support === null || resistance === null) return null;
  if (direction === "CALL") {
    const reward = resistance - price;
    const risk2 = price - support;
    if (risk2 <= 0 || reward <= 0) return null;
    return reward / risk2;
  }
  if (direction === "PUT") {
    const reward = price - support;
    const risk2 = resistance - price;
    if (risk2 <= 0 || reward <= 0) return null;
    return reward / risk2;
  }
  return null;
}
function formatRR(rr) {
  if (rr === null || !Number.isFinite(rr)) return "N/D";
  return `1:${formatNum(rr, 2)}`;
}
function unique(arr) {
  return Array.from(new Set(arr));
}
function mean(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function isFiniteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function buildConsensus(input) {
  const { extraction, specialists, candles } = input;
  const modeConfig = getModeConfig(input.riskProfile ?? "conservador");
  const blockReasons = [];
  const reasons = [];
  const conflicts = [];
  if (!extraction.ok || extraction.candles.length < 5) {
    blockReasons.push("Imagem/gr\xE1fico insuficiente: n\xE3o foi poss\xEDvel extrair candles suficientes para an\xE1lise confi\xE1vel.");
  }
  if (extraction.qualityScore < 20) {
    blockReasons.push(`Qualidade da imagem muito baixa (${extraction.qualityScore}%).`);
  }
  const softWarnings = [];
  if (extraction.qualityScore < 35) softWarnings.push(`Qualidade da imagem baixa (${extraction.qualityScore}%).`);
  if (extraction.candles.length < 20) softWarnings.push(`Poucos candles detectados (${extraction.candles.length}) - an\xE1lise com menor confirma\xE7\xE3o hist\xF3rica.`);
  if (extraction.marketType === "otc") softWarnings.push("Mercado OTC: maior imprevisibilidade/manipula\xE7\xE3o poss\xEDvel. Operar com cautela redobrada.");
  if (extraction.timeframe === "UNKNOWN") softWarnings.push("Timeframe n\xE3o identificado automaticamente; confirme o tempo gr\xE1fico antes de executar.");
  const lastCandle = candles[candles.length - 1];
  if (lastCandle?.possiblyForming) {
    softWarnings.push("\xDAltimo candle possivelmente em forma\xE7\xE3o; priorize confirma\xE7\xE3o no fechamento.");
  }
  const trend = get("trend", specialists);
  const momentum2 = get("momentum", specialists);
  const boll = get("bollinger", specialists);
  const pa = get("priceAction", specialists);
  const structure = get("structure", specialists);
  const regime = get("regime", specialists);
  const ml = get("ml", specialists);
  const macdSpec = get("macd", specialists);
  const stochSpec = get("stochastic", specialists);
  const scalperSpec = get("scalper", specialists);
  const masterSpec = get("master", specialists);
  const advSpec = get("advancedMomentum", specialists);
  const flowSpec = get("volumeFlow", specialists);
  const nextCandleSpec = get("nextCandle", specialists);
  const confirmationSpec = get("confirmation", specialists);
  const dataIntegritySpec = get("dataIntegrity", specialists);
  const dataIntegrityMeta = getMeta(dataIntegritySpec?.meta);
  const integrityReport = dataIntegrityMeta.report || null;
  const integrityAction = String(integrityReport?.recommendedAction ?? "");
  const integrityDataClass = String(integrityReport?.dataClass ?? "");
  if (integrityAction === "NO_TRADE" || integrityDataClass === "corrompido") {
    blockReasons.push(`Integridade dos dados bloqueou opera\xE7\xE3o (${integrityAction || "NO_TRADE"} / ${integrityDataClass || "corrompido"}).`);
  }
  const essentialOk = [trend, momentum2, boll, pa, structure, regime, macdSpec, stochSpec, scalperSpec, masterSpec, advSpec, flowSpec, nextCandleSpec].filter((s) => s && s.status === "ok").length;
  if (essentialOk < 3) {
    blockReasons.push("Especialistas essenciais insuficientes com dados v\xE1lidos para formar consenso.");
  }
  const regimeMeta = getMeta(regime?.meta);
  const regimeAvoid = !!regimeMeta?.avoid;
  const regimeLabel = String(regimeMeta?.regimeLabel ?? "");
  const regimeChopStrong = !!regimeMeta?.chopStrong || /lateral|chop|consolida|baixa volatilidade/i.test(regimeLabel);
  const regimeEfficiency = isFiniteNumber(regimeMeta?.efficiency) ? regimeMeta.efficiency : isFiniteNumber(regimeMeta?.directionalEfficiency) ? regimeMeta.directionalEfficiency : null;
  const regimeAlternations = isFiniteNumber(regimeMeta?.alternations) ? regimeMeta.alternations : null;
  const adx14 = isFiniteNumber(regimeMeta?.adx14) ? regimeMeta.adx14 : null;
  const regimeSlopeNorm = isFiniteNumber(regimeMeta?.slopeNorm) ? regimeMeta.slopeNorm : null;
  const regimeAtrPct = isFiniteNumber(regimeMeta?.atrPct) ? regimeMeta.atrPct : null;
  const regimeZScore = isFiniteNumber(regimeMeta?.priceZScore) ? regimeMeta.priceZScore : null;
  const regimeExtremeZ = !!regimeMeta?.extremeZ || regimeZScore !== null && Math.abs(regimeZScore) >= 2.2;
  const microTrendInMacroRange = !!regimeMeta?.microTrendInMacroRange;
  const regimeTransition = typeof regimeMeta?.regimeTransition === "string" ? regimeMeta.regimeTransition : null;
  if (regimeAvoid) {
    softWarnings.push(`Regime desfavor\xE1vel: ${String(regimeMeta?.avoidReason ?? regimeMeta?.regimeLabel ?? "condi\xE7\xE3o de mercado n\xE3o ideal")}.`);
  }
  if (microTrendInMacroRange) {
    softWarnings.push(`Microtend\xEAncia dentro de macro lateral (${String(regimeMeta?.microTrendDirection ?? "N/D")}): risco maior, exigir confirma\xE7\xE3o extra.`);
  }
  if (regimeTransition && regimeTransition !== "STABLE") {
    softWarnings.push(`Transi\xE7\xE3o de regime: ${regimeTransition}.`);
  }
  const structureMeta = getMeta(structure?.meta);
  const structureRangeDetected = !!structureMeta?.rangeDetected;
  const structureLabelMeta = typeof structureMeta?.structureLabel === "string" ? structureMeta.structureLabel : null;
  const structureAmbiguousRange = !structureRangeDetected && structureLabelMeta === "RANGE";
  if (structureRangeDetected) {
    softWarnings.push(`Estrutura em RANGE/consolida\xE7\xE3o (${structureLabelMeta ?? "RANGE"}): priorizar WAIT ou rea\xE7\xE3o nos limites com confirma\xE7\xE3o.`);
  } else if (structureAmbiguousRange) {
    softWarnings.push(`Estrutura amb\xEDgua (RANGE sem caixa confirmada): reduzir convic\xE7\xE3o e exigir confirma\xE7\xE3o extra.`);
  }
  const regimeIsRangeOrChop = regimeChopStrong || structureRangeDetected || /lateral|range|chop|consolida/i.test(regimeLabel);
  const adxLow = adx14 !== null ? adx14 < 20 : false;
  const efficiencyLow = regimeEfficiency !== null ? regimeEfficiency < 0.25 : false;
  const alternationHigh = regimeAlternations !== null ? regimeAlternations >= 3 : false;
  const hardChopBlock = regimeIsRangeOrChop && (adxLow || efficiencyLow || alternationHigh);
  let hardChopReason = null;
  if (hardChopBlock) {
    const chopReasons = [];
    if (adxLow) chopReasons.push(`ADX baixo (${formatNum(adx14, 1)})`);
    if (efficiencyLow) chopReasons.push(`efici\xEAncia direcional baixa (${formatNum(regimeEfficiency * 100, 1)}%)`);
    if (alternationHigh) chopReasons.push(`altern\xE2ncia alta (${regimeAlternations})`);
    if (chopReasons.length === 0) chopReasons.push("condi\xE7\xE3o de chop/range detectada");
    hardChopReason = `Bloqueio P0 (range/chop): regime ${regimeLabel || "range/chop"} com ${chopReasons.join(" + ")}. WAIT/NO_TRADE.`;
  }
  const trendMetaEarly = getMeta(trend?.meta);
  const trendRegimePenaltyFromTrend = typeof trendMetaEarly?.regimePenaltyFactor === "number" ? trendMetaEarly.regimePenaltyFactor : null;
  const isRegimeChoppyOrRange = regimeChopStrong || regimeAvoid || regimeIsRangeOrChop;
  const trendPenaltyFactor = regimeChopStrong ? Math.min(0.45, trendRegimePenaltyFromTrend ?? 0.45) : isRegimeChoppyOrRange ? Math.min(0.65, trendRegimePenaltyFromTrend ?? 0.65) : 1;
  const paMetaEarly = getMeta(pa?.meta);
  const paRawBull = isFiniteNumber(paMetaEarly?.rawBullPoints) ? paMetaEarly.rawBullPoints : null;
  const paRawBear = isFiniteNumber(paMetaEarly?.rawBearPoints) ? paMetaEarly.rawBearPoints : null;
  const paBull = isFiniteNumber(paMetaEarly?.bullPoints) ? paMetaEarly.bullPoints : null;
  const paBear = isFiniteNumber(paMetaEarly?.bearPoints) ? paMetaEarly.bearPoints : null;
  const paRawMax = Math.max(paRawBull ?? 0, paRawBear ?? 0);
  const paCappedMax = Math.max(paBull ?? 0, paBear ?? 0);
  const paCapFactor = paRawMax > 0 ? clamp2((paCappedMax > 0 ? paCappedMax : 2.5) / paRawMax, 0.2, 1) : 1;
  const evaluable = specialists.filter((s) => s.status === "ok" && !["visual", "confirmation", "dataIntegrity", "master"].includes(s.id));
  const macroTrend = trendMetaEarly?.macroTrend || null;
  const microTrend = trendMetaEarly?.microTrend || null;
  const macroDir = macroTrend?.direction;
  const microDir = microTrend?.direction;
  const macroMicroConflict = !!(macroDir && microDir && macroDir !== "WAIT" && microDir !== "WAIT" && macroDir !== microDir);
  const macroMicroAligned = !!(macroDir && microDir && macroDir !== "WAIT" && macroDir === microDir);
  let trendPenaltyFinal = trendPenaltyFactor;
  if (macroMicroConflict) {
    trendPenaltyFinal = Math.min(trendPenaltyFinal, 0.7);
    reasons.push(`Tend\xEAncia macro (${macroDir}) x micro (${microDir}) em conflito: peso da tend\xEAncia reduzido no consenso.`);
  } else if (macroMicroAligned) {
    reasons.push(`Tend\xEAncia macro/micro alinhadas (${macroDir}).`);
  } else {
    reasons.push(`Tend\xEAncia macro/micro sem alinhamento forte (macro=${macroDir ?? "N/D"}, micro=${microDir ?? "N/D"}).`);
  }
  const weightCtx = { trendPenaltyFactor: trendPenaltyFinal, paCapFactor, timeframe: extraction.timeframe, regimeLabel, regimeAvoid, regimeChopStrong, adx14 };
  if (trendPenaltyFinal < 1) {
    reasons.push(`Peso da tend\xEAncia reduzido no consenso (fator ${formatNum(trendPenaltyFinal, 2)})${isRegimeChoppyOrRange ? " por regime lateral/choppy" : ""}${macroMicroConflict ? " + conflito macro/micro" : ""}.`);
  }
  if (paCapFactor < 1) {
    reasons.push(`Contribui\xE7\xE3o de Price Action limitada no consenso (fator ${formatNum(paCapFactor, 2)}; teto de fam\xEDlia aplicado).`);
  }
  const callVotes = evaluable.filter((s) => s.direction === "CALL");
  const putVotes = evaluable.filter((s) => s.direction === "PUT");
  const waitVotes = evaluable.filter((s) => s.direction === "WAIT");
  function scoreDirectionByFamily(dir) {
    let score = 0;
    const localSeen = {};
    for (const s of evaluable) {
      const fid = familyOf(s.id) || s.id;
      const seen = localSeen[fid] ?? 0;
      const redundancyFactor = seen === 0 ? 1 : seen === 1 ? 0.55 : seen === 2 ? 0.35 : 0.2;
      localSeen[fid] = seen + 1;
      const w = weightFor(s, weightCtx) * redundancyFactor;
      if (s.direction === dir) score += w;
      else if (s.direction === "WAIT") score += w * 0.1;
      else score -= w * 0.18;
    }
    const seenConf = {};
    for (const s of evaluable) {
      const fid = familyOf(s.id) || s.id;
      const seen = seenConf[fid] ?? 0;
      seenConf[fid] = seen + 1;
      const red = seen === 0 ? 1 : seen === 1 ? 0.5 : 0.25;
      if (s.direction === dir) score += s.technicalConfidence / 100 * 0.45 * red;
      else if (s.direction !== "WAIT") score -= s.technicalConfidence / 100 * 0.08 * red;
    }
    return score;
  }
  const callScore = scoreDirectionByFamily("CALL");
  const putScore = scoreDirectionByFamily("PUT");
  const nextBull = nextCandleSpec?.direction === "CALL";
  const nextBear = nextCandleSpec?.direction === "PUT";
  const nextMeta = getMeta(nextCandleSpec?.meta);
  const nextConf = isFiniteNumber(nextMeta?.nextCandleConfidence) ? nextMeta.nextCandleConfidence : nextCandleSpec?.technicalConfidence ?? 0;
  const nextTriggerConfirmed = nextMeta?.triggerConfirmed === true;
  const nextLastForming = nextMeta?.lastCandleForming === true;
  const nextBiasMeta = typeof nextMeta?.nextCandleBias === "string" ? nextMeta.nextCandleBias : nextCandleSpec?.direction ?? "WAIT";
  const nextStrongBull = nextBull && nextConf >= 60;
  const nextStrongBear = nextBear && nextConf >= 60;
  const nextStagnation = nextMeta?.stagnation === true;
  const nextTriggerLabel = typeof nextMeta?.triggerLabel === "string" ? nextMeta.triggerLabel : null;
  const nextTrendProbable = typeof nextMeta?.trendProbable === "string" ? nextMeta.trendProbable : null;
  const nextPaStrong = nextCandleSpec?.status === "ok" && nextTriggerConfirmed && (nextBull || nextBear) && !nextStagnation && nextConf >= 60;
  const nextPaDir = nextPaStrong ? nextBull ? "CALL" : "PUT" : "WAIT";
  const nextTriggerStatusRaw = typeof nextMeta?.triggerStatus === "string" ? nextMeta.triggerStatus : null;
  const nextTriggerStatus = nextTriggerStatusRaw === "confirmed" || nextTriggerStatusRaw === "provisional" ? nextTriggerStatusRaw : nextPaStrong ? nextLastForming ? "provisional" : "confirmed" : "wait";
  const nextChronology = nextMeta?.chronology && typeof nextMeta.chronology === "object" ? nextMeta.chronology : null;
  const nextMarketDirection = typeof nextMeta?.marketDirection === "string" ? nextMeta.marketDirection : null;
  if (hardChopReason && !nextPaStrong) blockReasons.push(hardChopReason);
  let direction = "WAIT";
  if (callScore > putScore + 0.35) direction = "CALL";
  else if (putScore > callScore + 0.35) direction = "PUT";
  if (nextPaStrong) {
    if (direction !== nextPaDir) {
      reasons.push(`Dire\xE7\xE3o ${nextPaDir} definida pelo gatilho forte de Pr\xF3ximo Candle (Price Action puro${nextTriggerLabel ? `: ${nextTriggerLabel}` : ""}, ${nextConf}%). Indicadores externos ausentes/divergentes n\xE3o bloqueiam.`);
    }
    direction = nextPaDir;
  }
  const paOverride = nextPaStrong && direction === nextPaDir;
  let supportScore = 0;
  let opposeScore = 0;
  let neutralScore = 0;
  for (const s of callVotes) {
    if (direction === "CALL") supportScore += weightFor(s, weightCtx);
    else if (direction === "PUT") opposeScore += weightFor(s, weightCtx);
  }
  for (const s of putVotes) {
    if (direction === "PUT") supportScore += weightFor(s, weightCtx);
    else if (direction === "CALL") opposeScore += weightFor(s, weightCtx);
  }
  for (const s of waitVotes) neutralScore += weightFor(s, weightCtx);
  const dominantCount = direction === "CALL" ? callVotes.length : direction === "PUT" ? putVotes.length : 0;
  const oppositeCount = direction === "CALL" ? putVotes.length : direction === "PUT" ? callVotes.length : 0;
  if (oppositeCount > 0 && dominantCount > 0) {
    conflicts.push(`Conflito direcional: ${callVotes.length} especialista(s) apontam CALL, ${putVotes.length} apontam PUT, ${waitVotes.length} aguardam.`);
  }
  const supportingIds = evaluable.filter((s) => s.direction === direction && direction !== "WAIT").map((s) => s.id);
  const hasTrend = supportingIds.includes("trend");
  const hasMomentum = supportingIds.includes("momentum");
  const hasBB = supportingIds.includes("bollinger");
  const hasPA = supportingIds.includes("priceAction");
  const hasStructure = supportingIds.includes("structure");
  const hasMacd = supportingIds.includes("macd");
  const hasStoch = supportingIds.includes("stochastic");
  const hasScalper = supportingIds.includes("scalper");
  const hasAdv = supportingIds.includes("advancedMomentum");
  const hasFlow = supportingIds.includes("volumeFlow");
  const hasNextCandle = supportingIds.includes("nextCandle");
  const hasTrendFam = hasTrend;
  const hasMomentumFam = hasMomentum || hasAdv || hasMacd || hasStoch || hasScalper;
  const hasVolBBFam = hasBB;
  const hasStructureFam = hasStructure;
  const hasPAFam = hasPA;
  const hasFlowFam = hasFlow;
  const hasRegimeFam = supportingIds.includes("regime") && direction !== "WAIT" && !regimeAvoid;
  const hasConfFam = confirmationSpec?.status === "ok" && confirmationSpec.direction === direction && direction !== "WAIT";
  const familiesSupporting = [];
  if (hasTrendFam) familiesSupporting.push("trend");
  if (hasMomentumFam) familiesSupporting.push("momentum");
  if (hasVolBBFam) familiesSupporting.push("volatility");
  if (hasStructureFam) familiesSupporting.push("structure");
  if (hasPAFam) familiesSupporting.push("priceAction");
  if (hasFlowFam) familiesSupporting.push("flow");
  if (hasRegimeFam) familiesSupporting.push("regime");
  if (hasConfFam) familiesSupporting.push("confirmation");
  const familyCount = familiesSupporting.length;
  const independentSupportCount = familyCount;
  const trendMeta = getMeta(trend?.meta);
  const momMeta = getMeta(momentum2?.meta);
  const bbMeta = getMeta(boll?.meta);
  const paMeta = getMeta(pa?.meta);
  const masterMeta = getMeta(masterSpec?.meta);
  const ema20 = isFiniteNumber(trendMeta.ema20) ? trendMeta.ema20 : null;
  const ema50 = isFiniteNumber(trendMeta.ema50) ? trendMeta.ema50 : null;
  const rsi14 = isFiniteNumber(momMeta.rsi14) ? momMeta.rsi14 : null;
  const rsi14Prev = isFiniteNumber(momMeta.rsi14Prev) ? momMeta.rsi14Prev : null;
  const price = candles[candles.length - 1]?.close ?? null;
  const callTrendOk = price !== null && ema20 !== null && ema50 !== null ? price > ema20 && ema20 >= ema50 * 0.999 : false;
  const putTrendOk = price !== null && ema20 !== null && ema50 !== null ? price < ema20 && ema20 <= ema50 * 1.001 : false;
  const callMomentumOk = rsi14 !== null && rsi14Prev !== null ? rsi14 > rsi14Prev && rsi14 < 72 && rsi14 > 28 : false;
  const putMomentumOk = rsi14 !== null && rsi14Prev !== null ? rsi14 < rsi14Prev && rsi14 > 28 && rsi14 < 72 : false;
  const lastClose = candles[candles.length - 1]?.close ?? null;
  const bbLower = isFiniteNumber(bbMeta.lower) ? bbMeta.lower : null;
  const bbUpper = isFiniteNumber(bbMeta.upper) ? bbMeta.upper : null;
  const bbPercentB = isFiniteNumber(bbMeta.percentB) ? bbMeta.percentB : null;
  const bbBandwidth = isFiniteNumber(bbMeta.bandwidth) ? bbMeta.bandwidth : null;
  const callBBok = !!bbMeta.lowerRejection || !!bbMeta.touchedLower && lastClose !== null && bbLower !== null && lastClose >= bbLower || bbPercentB !== null && bbPercentB <= 0.25;
  const putBBok = !!bbMeta.upperRejection || !!bbMeta.touchedUpper && lastClose !== null && bbUpper !== null && lastClose <= bbUpper || bbPercentB !== null && bbPercentB >= 0.75;
  const paPatterns = Array.isArray(paMeta.patterns) ? paMeta.patterns : [];
  const callPAok = paPatterns.some((p) => p.direction === "CALL");
  const putPAok = paPatterns.some((p) => p.direction === "PUT");
  const callPAConfirmed = paPatterns.some((p) => p.direction === "CALL" && p.confirmed);
  const putPAConfirmed = paPatterns.some((p) => p.direction === "PUT" && p.confirmed);
  const macdBull = macdSpec?.direction === "CALL";
  const macdBear = macdSpec?.direction === "PUT";
  const stochBull = stochSpec?.direction === "CALL";
  const stochBear = stochSpec?.direction === "PUT";
  const scalperBull = scalperSpec?.direction === "CALL";
  const scalperBear = scalperSpec?.direction === "PUT";
  const advBull = advSpec?.direction === "CALL";
  const advBear = advSpec?.direction === "PUT";
  const flowBull = flowSpec?.direction === "CALL";
  const flowBear = flowSpec?.direction === "PUT";
  const prevCandle = candles.length >= 2 ? candles[candles.length - 2] : null;
  const avgBody = mean(candles.slice(-20).map((c) => c.body));
  const avgRange2 = mean(candles.slice(-20).map((c) => c.range));
  const lastRange = lastCandle?.range ?? 0;
  const lastBody = lastCandle?.body ?? 0;
  const isExpansion = avgRange2 > 0 ? lastRange > avgRange2 * 1.25 : false;
  const isStrongBody = avgBody > 0 ? lastBody > avgBody * 1.1 : lastBody > 0;
  const closedOutsideUpper = lastClose !== null && input.resistance !== null && lastClose > input.resistance;
  const closedOutsideLower = lastClose !== null && input.support !== null && lastClose < input.support;
  const returnedInsideUpper = lastClose !== null && input.resistance !== null && prevCandle !== null ? prevCandle.close > input.resistance && lastClose <= input.resistance : false;
  const returnedInsideLower = lastClose !== null && input.support !== null && prevCandle !== null ? prevCandle.close < input.support && lastClose >= input.support : false;
  const fakeoutDetected = !!structureMeta?.fakeoutDetected;
  const bbSqueeze = !!bbMeta?.squeeze || !!bbMeta?.bandwidthSqueeze;
  const bbExpansion = !!bbMeta?.expansion || bbBandwidth !== null && bbBandwidth > 0.01;
  const breakoutCall = structureRangeDetected && isExpansion && closedOutsideUpper && !returnedInsideUpper && !fakeoutDetected && (macdBull || scalperBull || hasFlow) && (isStrongBody || bbExpansion);
  const breakoutPut = structureRangeDetected && isExpansion && closedOutsideLower && !returnedInsideLower && !fakeoutDetected && (macdBear || scalperBear || hasFlow) && (isStrongBody || bbExpansion);
  const pullbackCall = callTrendOk && !isRegimeChoppyOrRange && (rsi14 !== null ? rsi14 >= 40 && rsi14 <= 60 : true) && (callMomentumOk || macdBull || stochBull) && (callPAConfirmed || callBBok || hasStructure);
  const pullbackPut = putTrendOk && !isRegimeChoppyOrRange && (rsi14 !== null ? rsi14 >= 40 && rsi14 <= 60 : true) && (putMomentumOk || macdBear || stochBear) && (putPAConfirmed || putBBok || hasStructure);
  const rsiOversold = rsi14 !== null && rsi14 <= 32;
  const rsiOverbought = rsi14 !== null && rsi14 >= 68;
  const nearSupport = lastClose !== null && input.support !== null ? Math.abs(lastClose - input.support) <= Math.max(lastRange * 0.8, Math.abs(lastClose) * 15e-4) : !!bbMeta.lowerRejection;
  const nearResistance = lastClose !== null && input.resistance !== null ? Math.abs(lastClose - input.resistance) <= Math.max(lastRange * 0.8, Math.abs(lastClose) * 15e-4) : !!bbMeta.upperRejection;
  const reversalPatternCall = paPatterns.some((p) => p.direction === "CALL" && p.confirmed && /engolfo|martelo|hammer|pin.?bar|morning|estrela.*manh|harami.*alta|piercing/i.test(String(p.name ?? "")));
  const reversalPatternPut = paPatterns.some((p) => p.direction === "PUT" && p.confirmed && /engolfo|shooting|estrela.*cadente|pin.?bar|evening|estrela.*noite|harami.*baixa|dark.?cloud|enforcad/i.test(String(p.name ?? "")));
  const exhaustionCall = rsiOversold || !!bbMeta.lowerRejection || bbPercentB !== null && bbPercentB <= 0.1;
  const exhaustionPut = rsiOverbought || !!bbMeta.upperRejection || bbPercentB !== null && bbPercentB >= 0.9;
  const confirmCall = callMomentumOk || macdBull || stochBull || confirmationSpec?.direction === "CALL";
  const confirmPut = putMomentumOk || macdBear || stochBear || confirmationSpec?.direction === "PUT";
  const reversalCall = exhaustionCall && nearSupport && reversalPatternCall && confirmCall;
  const reversalPut = exhaustionPut && nearResistance && reversalPatternPut && confirmPut;
  const trendFollowCall = callTrendOk && (macdBull || callMomentumOk || hasFlow) && (hasStructure || callBBok || callPAok);
  const trendFollowPut = putTrendOk && (macdBear || putMomentumOk || hasFlow) && (hasStructure || putBBok || putPAok);
  const rsiBbCall = callBBok && (rsiOversold || callMomentumOk) || !!bbMeta.lowerRejection && (rsiOversold || rsi14 !== null && rsi14 < 50);
  const rsiBbPut = putBBok && (rsiOverbought || putMomentumOk) || !!bbMeta.upperRejection && (rsiOverbought || rsi14 !== null && rsi14 > 50);
  const nextCandleCall = nextBull && nextTriggerConfirmed && nextConf >= 60;
  const nextCandlePut = nextBear && nextTriggerConfirmed && nextConf >= 60;
  const playbooksCall = unique([
    breakoutCall && "BREAKOUT",
    pullbackCall && "PULLBACK",
    reversalCall && "REVERSAL",
    trendFollowCall && "TREND_FOLLOWING",
    rsiBbCall && "RSI_BB_REVERSION",
    nextCandleCall && "NEXT_CANDLE_CONFIRMED"
  ].filter(Boolean));
  const playbooksPut = unique([
    breakoutPut && "BREAKOUT",
    pullbackPut && "PULLBACK",
    reversalPut && "REVERSAL",
    trendFollowPut && "TREND_FOLLOWING",
    rsiBbPut && "RSI_BB_REVERSION",
    nextCandlePut && "NEXT_CANDLE_CONFIRMED"
  ].filter(Boolean));
  reasons.push(`Especialistas avali\xE1veis: ${evaluable.length}. CALL: ${callVotes.length}, PUT: ${putVotes.length}, WAIT: ${waitVotes.length}.`);
  reasons.push(`Fam\xEDlias independentes suportando (${direction || "WAIT"}): ${independentSupportCount}/8 [${familiesSupporting.join(", ") || "nenhuma"}].`);
  reasons.push(`Score ponderado: CALL ${formatNum(callScore, 2)} x PUT ${formatNum(putScore, 2)} (gap ${formatNum(Math.abs(callScore - putScore), 2)}).`);
  reasons.push(`Modo de opera\xE7\xE3o: ${modeConfig.mode} (m\xEDn. fam\xEDlias=${modeConfig.minFamilies}, m\xEDn. qualidade=${modeConfig.minQuality}, m\xEDn. gap=${modeConfig.minGap}, m\xEDn. R/R=${modeConfig.minRR}).`);
  reasons.push("Calend\xE1rio econ\xF4mico: n\xE3o verificado (sem integra\xE7\xE3o de not\xEDcias nesta an\xE1lise). N\xE3o assumir aus\xEAncia de evento de alto impacto.");
  if (nextCandleSpec && nextCandleSpec.status === "ok") {
    reasons.push(`Pr\xF3ximo candle projetado: ${nextCandleSpec.direction} (${nextConf}% confian\xE7a t\xE9cnica).`);
    if (nextTriggerStatus === "provisional") {
      reasons.push(nextLastForming ? "Gatilho em leitura provis\xF3ria: candle atual ainda em forma\xE7\xE3o \u2014 confirmar no fechamento antes de executar." : "Gatilho em leitura provis\xF3ria: padr\xE3o ainda aguardando confirma\xE7\xE3o \u2014 confirmar no pr\xF3ximo candle antes de executar.");
    }
    if (nextChronology && typeof nextChronology.currentVsClosed === "string" && nextChronology.currentVsClosed.length > 0) {
      reasons.push(`Leitura cronol\xF3gica (atual x \xFAltimo fechado): ${nextChronology.currentVsClosed}.`);
    }
    if (nextMarketDirection) reasons.push(`Rumo do mercado (cronologia): ${nextMarketDirection}.`);
  }
  const momentumFamilyMembers = evaluable.filter((s) => familyOf(s.id) === "momentum");
  const momentumAgree = momentumFamilyMembers.filter((s) => direction !== "WAIT" && s.direction === direction);
  const momentumOppose = momentumFamilyMembers.filter((s) => direction !== "WAIT" && s.direction !== "WAIT" && s.direction !== direction);
  const momentumRedundant = momentumAgree.length >= 3 && !hasStructureFam && !hasRegimeFam;
  const redundancyPenalty = momentumRedundant ? 8 : momentumAgree.length >= 4 && (!hasStructureFam || !hasRegimeFam) ? 5 : 0;
  if (momentumRedundant) {
    reasons.push(`Penalidade por redund\xE2ncia: ${momentumAgree.length} votos de momentum concordam (${momentumAgree.map((s) => s.id).join(", ")}), mas estrutura/regime n\xE3o confirmam.`);
  }
  if (direction === "CALL") {
    reasons.push(`Conflu\xEAncia CALL: tend\xEAncia=${callTrendOk ? "ok" : "fraca"}, momentum=${callMomentumOk ? "ok" : "fraco"}, BB=${callBBok ? "ok" : "neutra"}, PA=${callPAok ? callPAConfirmed ? "confirmada" : "sinal" : "sem gatilho"}, MACD=${macdBull ? "ok" : "neutro"}, Estoc\xE1stico=${stochBull ? "ok" : "neutro"}, ADV=${advBull ? "ok" : "neutro"}, Fluxo=${flowBull ? "ok" : "neutro"}, Scalper=${scalperBull ? "ok" : "neutro"}, Estrutura=${hasStructure ? "ok" : "neutra"}, Regime=${hasRegimeFam ? "ok" : "neutro"}.`);
  } else if (direction === "PUT") {
    reasons.push(`Conflu\xEAncia PUT: tend\xEAncia=${putTrendOk ? "ok" : "fraca"}, momentum=${putMomentumOk ? "ok" : "fraco"}, BB=${putBBok ? "ok" : "neutra"}, PA=${putPAok ? putPAConfirmed ? "confirmada" : "sinal" : "sem gatilho"}, MACD=${macdBear ? "ok" : "neutro"}, Estoc\xE1stico=${stochBear ? "ok" : "neutro"}, ADV=${advBear ? "ok" : "neutro"}, Fluxo=${flowBear ? "ok" : "neutro"}, Scalper=${scalperBear ? "ok" : "neutro"}, Estrutura=${hasStructure ? "ok" : "neutra"}, Regime=${hasRegimeFam ? "ok" : "neutro"}.`);
  }
  if (playbooksCall.length > 0) reasons.push(`Playbooks CALL detectados (crit\xE9rios completos): ${playbooksCall.join(", ")}.`);
  if (playbooksPut.length > 0) reasons.push(`Playbooks PUT detectados (crit\xE9rios completos): ${playbooksPut.join(", ")}.`);
  const fastBull = callMomentumOk || stochBull || scalperBull || callPAok || nextBull;
  const fastBear = putMomentumOk || stochBear || scalperBear || putPAok || nextBear;
  const macdLagConflict = macdBear && fastBull && !macdBull || macdBull && fastBear && !macdBear;
  if (macdLagConflict) {
    const msg = `MACD atrasado / conflito de lat\xEAncia: MACD (${macdSpec?.direction ?? "N/D"}) diverge de gatilhos r\xE1pidos (${fastBull ? "CALL" : "PUT"}). Em M1, priorizar PA/estrutura/fluxo com confirma\xE7\xE3o.`;
    reasons.push(msg);
    conflicts.push(msg);
    if (macdSpec) {
      macdSpec.evidences = [...macdSpec.evidences || [], { label: "MACD atrasado (lat\xEAncia)", value: "Sim", detail: `MACD ${macdSpec.direction} vs gatilho r\xE1pido ${fastBull ? "CALL" : "PUT"}` }];
      macdSpec.justification = `${macdSpec.justification} ${msg}`;
      macdSpec.meta = { ...macdSpec.meta || {}, latencyConflict: true, latencyConflictSide: fastBull ? "CALL" : "PUT", macdLagging: true };
    }
  } else if (macdSpec) {
    macdSpec.meta = { ...macdSpec.meta || {}, latencyConflict: false, macdLagging: false };
  }
  if (scalperSpec && regimeMeta) {
    scalperSpec.meta = { ...scalperSpec.meta || {}, regimeEfficiency, regimeAlternations };
  }
  let blocked = blockReasons.length > 0;
  let finalDirection = "WAIT";
  let rrRatio = null;
  if (direction === "CALL" || direction === "PUT") {
    rrRatio = computeRR(direction, lastClose, input.support, input.resistance);
  }
  if (!blocked) {
    const confirmationMetaEarly = getMeta(confirmationSpec?.meta);
    const confirmationVerdictEarly = typeof confirmationMetaEarly.verdict === "string" ? confirmationMetaEarly.verdict : null;
    const confirmationOk = confirmationVerdictEarly === "OK";
    const dirPlaybooks = direction === "CALL" ? playbooksCall : direction === "PUT" ? playbooksPut : [];
    const exceptionalConfluence = dirPlaybooks.length >= 2 && independentSupportCount >= Math.max(4, modeConfig.minFamilies + 1) && confirmationOk && !microTrendInMacroRange && oppositeCount <= 1;
    if (paOverride) {
      softWarnings.push(`Gatilho forte de Pr\xF3ximo Candle (Price Action puro${nextTriggerLabel ? `: ${nextTriggerLabel}` : ""}) prevalece sobre bloqueios de indicadores/regime; confirme no fechamento do candle.`);
    } else if (regimeChopStrong && !hardChopBlock) {
      if (!exceptionalConfluence) {
        blockReasons.push("Regime em lateral/chop forte: opera\xE7\xE3o bloqueada (evitar sinais falsos em mercado sem dire\xE7\xE3o).");
      } else {
        softWarnings.push("Regime lateral/chop forte, mas conflu\xEAncia excepcional detectada - apenas com confirma\xE7\xE3o e cautela m\xE1xima.");
      }
    }
    if (!paOverride && structureRangeDetected && !regimeChopStrong && !exceptionalConfluence) {
      blockReasons.push("Estrutura em RANGE (caixa lateral) sem rompimento confirmado: aguardar rea\xE7\xE3o nos limites com confirma\xE7\xE3o.");
    }
    if (microTrendInMacroRange && !regimeChopStrong) {
      softWarnings.push("Microtend\xEAncia em macro lateral: qualidade limitada e confirma\xE7\xE3o obrigat\xF3ria.");
      if (!paOverride && (dirPlaybooks.length < 2 || !confirmationOk || independentSupportCount < Math.max(3, modeConfig.minFamilies))) {
        blockReasons.push("Microtend\xEAncia em macro lateral sem conflu\xEAncia/confirma\xE7\xE3o excepcional: aguardar.");
      }
    }
    if (regimeExtremeZ && regimeZScore !== null) {
      softWarnings.push(`Z-score de pre\xE7o extremo (${formatNum(regimeZScore, 2)}): risco de estiramento/mean reversion.`);
    }
    if (regimeSlopeNorm !== null && Math.abs(regimeSlopeNorm) < 0.01 && (adx14 !== null && adx14 < 18)) {
      softWarnings.push(`Slope normalizado muito baixo (${formatNum(regimeSlopeNorm, 4)}%/bar): mercado sem inclina\xE7\xE3o direcional clara.`);
    }
    if (regimeEfficiency !== null && regimeEfficiency < 0.2 && (adx14 !== null && adx14 < 22)) {
      if (paOverride) softWarnings.push("Efici\xEAncia direcional baixa/ADX baixo (indicador externo): aviso, n\xE3o bloqueia o gatilho de Price Action.");
      else blockReasons.push("Efici\xEAncia direcional muito baixa com ADX baixo: contexto de chop, n\xE3o operar.");
    }
    const callFast = [callMomentumOk, callBBok, callPAok, macdBull, stochBull, scalperBull, advBull, flowBull, nextBull].filter(Boolean).length;
    const putFast = [putMomentumOk, putBBok, putPAok, macdBear, stochBear, scalperBear, advBear, flowBear, nextBear].filter(Boolean).length;
    const callContext = [callTrendOk, hasStructure, hasBB, hasMacd, hasAdv, hasFlow, hasNextCandle].filter(Boolean).length;
    const putContext = [putTrendOk, hasStructure, hasBB, hasMacd, hasAdv, hasFlow, hasNextCandle].filter(Boolean).length;
    const noTradeChop = bbPercentB !== null && bbPercentB > 0.4 && bbPercentB < 0.6 && !callPAConfirmed && !putPAConfirmed && !macdBull && !macdBear;
    const weakConsensus = Math.abs(callScore - putScore) < 0.35;
    if (direction === "CALL") {
      const hasFastTrigger = callFast >= 2;
      const hasContext = callContext >= 1 || independentSupportCount >= modeConfig.minSupportCountBase;
      const hasPlaybook = playbooksCall.length >= 1;
      const strongContradiction = putTrendOk && putPAConfirmed && putBBok && oppositeCount >= 3;
      const softContradiction = oppositeCount >= Math.max(3, dominantCount) || dominantCount > 0 && oppositeCount / dominantCount > modeConfig.maxOppositeRatio;
      if (paOverride) {
        if (strongContradiction || softContradiction) softWarnings.push("Indicadores externos divergentes do gatilho de Price Action: diverg\xEAncia registrada, sem bloquear (decis\xE3o soberana do pr\xF3ximo candle).");
        if (rrRatio !== null && rrRatio < modeConfig.minRR) softWarnings.push(`R/R insuficiente para CALL (${formatRR(rrRatio)} < 1:${formatNum(modeConfig.minRR, 2)}): aviso, n\xE3o bloqueia o gatilho de Price Action.`);
        if (independentSupportCount < modeConfig.minFamilies) softWarnings.push(`Poucas fam\xEDlias independentes (${independentSupportCount}/${modeConfig.minFamilies}), mas gatilho de Pr\xF3ximo Candle confirmado por Price Action.`);
      } else {
        if (!hasFastTrigger && !hasPlaybook) blockReasons.push("CALL sem gatilho r\xE1pido suficiente (m\xEDnimo 2 confirma\xE7\xF5es r\xE1pidas) ou playbook v\xE1lido.");
        if (!hasContext) blockReasons.push("CALL sem contexto m\xEDnimo (tend\xEAncia/estrutura/BB/MACD/pr\xF3ximo candle).");
        if (independentSupportCount < modeConfig.minFamilies) blockReasons.push(`Conflu\xEAncia independente insuficiente para CALL (${independentSupportCount}/${modeConfig.minFamilies} fam\xEDlias m\xEDnimas).`);
        if (strongContradiction) blockReasons.push("Contradi\xE7\xE3o forte contra CALL (tend\xEAncia/PA/BB opostos).");
        if (softContradiction) blockReasons.push("Muitos especialistas/fam\xEDlias em dire\xE7\xE3o oposta para CALL.");
        if (regimeAvoid && !hasFastTrigger && playbooksCall.length < 2) blockReasons.push("Regime desfavor\xE1vel e sem gatilho r\xE1pido forte para CALL.");
        if (noTradeChop && weakConsensus && playbooksCall.length === 0) blockReasons.push("Zona de indecis\xE3o (meio da Bollinger + sem gatilho claro).");
        if (playbooksCall.length === 0 && callFast < 3) blockReasons.push("Nenhum playbook CALL com crit\xE9rios completos detectado (ex.: BREAKOUT, PULLBACK, REVERSAL).");
        if (rrRatio !== null && rrRatio < modeConfig.minRR) blockReasons.push(`R/R insuficiente para CALL (${formatRR(rrRatio)} < 1:${formatNum(modeConfig.minRR, 2)}).`);
      }
      if (rrRatio === null && (input.support === null || input.resistance === null)) softWarnings.push("R/R n\xE3o calcul\xE1vel (suporte/resist\xEAncia ausentes): reduzir convic\xE7\xE3o.");
      if (blockReasons.length === 0) finalDirection = "CALL";
    } else if (direction === "PUT") {
      const hasFastTrigger = putFast >= 2;
      const hasContext = putContext >= 1 || independentSupportCount >= modeConfig.minSupportCountBase;
      const hasPlaybook = playbooksPut.length >= 1;
      const strongContradiction = callTrendOk && callPAConfirmed && callBBok && oppositeCount >= 3;
      const softContradiction = oppositeCount >= Math.max(3, dominantCount) || dominantCount > 0 && oppositeCount / dominantCount > modeConfig.maxOppositeRatio;
      if (paOverride) {
        if (strongContradiction || softContradiction) softWarnings.push("Indicadores externos divergentes do gatilho de Price Action: diverg\xEAncia registrada, sem bloquear (decis\xE3o soberana do pr\xF3ximo candle).");
        if (rrRatio !== null && rrRatio < modeConfig.minRR) softWarnings.push(`R/R insuficiente para PUT (${formatRR(rrRatio)} < 1:${formatNum(modeConfig.minRR, 2)}): aviso, n\xE3o bloqueia o gatilho de Price Action.`);
        if (independentSupportCount < modeConfig.minFamilies) softWarnings.push(`Poucas fam\xEDlias independentes (${independentSupportCount}/${modeConfig.minFamilies}), mas gatilho de Pr\xF3ximo Candle confirmado por Price Action.`);
      } else {
        if (!hasFastTrigger && !hasPlaybook) blockReasons.push("PUT sem gatilho r\xE1pido suficiente (m\xEDnimo 2 confirma\xE7\xF5es r\xE1pidas) ou playbook v\xE1lido.");
        if (!hasContext) blockReasons.push("PUT sem contexto m\xEDnimo (tend\xEAncia/estrutura/BB/MACD/pr\xF3ximo candle).");
        if (independentSupportCount < modeConfig.minFamilies) blockReasons.push(`Conflu\xEAncia independente insuficiente para PUT (${independentSupportCount}/${modeConfig.minFamilies} fam\xEDlias m\xEDnimas).`);
        if (strongContradiction) blockReasons.push("Contradi\xE7\xE3o forte contra PUT (tend\xEAncia/PA/BB opostos).");
        if (softContradiction) blockReasons.push("Muitos especialistas/fam\xEDlias em dire\xE7\xE3o oposta para PUT.");
        if (regimeAvoid && !hasFastTrigger && playbooksPut.length < 2) blockReasons.push("Regime desfavor\xE1vel e sem gatilho r\xE1pido forte para PUT.");
        if (noTradeChop && weakConsensus && playbooksPut.length === 0) blockReasons.push("Zona de indecis\xE3o (meio da Bollinger + sem gatilho claro).");
        if (playbooksPut.length === 0 && putFast < 3) blockReasons.push("Nenhum playbook PUT com crit\xE9rios completos detectado (ex.: BREAKOUT, PULLBACK, REVERSAL).");
        if (rrRatio !== null && rrRatio < modeConfig.minRR) blockReasons.push(`R/R insuficiente para PUT (${formatRR(rrRatio)} < 1:${formatNum(modeConfig.minRR, 2)}).`);
      }
      if (rrRatio === null && (input.support === null || input.resistance === null)) softWarnings.push("R/R n\xE3o calcul\xE1vel (suporte/resist\xEAncia ausentes): reduzir convic\xE7\xE3o.");
      if (blockReasons.length === 0) finalDirection = "PUT";
    } else {
      blockReasons.push("Sem dire\xE7\xE3o dominante entre os especialistas.");
    }
  }
  if (finalDirection !== "WAIT" && rrRatio !== null && rrRatio < modeConfig.minRR && !paOverride) {
    const rrMsg = `R/R insuficiente (${formatRR(rrRatio)} < 1:${formatNum(modeConfig.minRR, 2)}).`;
    if (!blockReasons.some((b) => b.includes("R/R insuficiente"))) blockReasons.push(rrMsg);
    finalDirection = "WAIT";
  }
  if (paOverride && finalDirection !== "WAIT") {
    const hardBlockRe = /Imagem\/gráfico insuficiente|Qualidade da imagem muito baixa|Integridade dos dados bloqueou|Especialistas essenciais insuficientes/i;
    const kept = blockReasons.filter((b) => hardBlockRe.test(b));
    blockReasons.length = 0;
    blockReasons.push(...kept);
  }
  blocked = blockReasons.length > 0 || finalDirection === "WAIT";
  if (finalDirection === "WAIT" && !reasons.some((r) => r.includes("WAIT"))) {
    reasons.push("Decis\xE3o final: WAIT (aguardar). Melhor n\xE3o operar sem conflu\xEAncia validada.");
  }
  const supportTotal = supportScore + opposeScore + neutralScore;
  const agreementRatio = supportTotal > 0 ? supportScore / supportTotal : 0;
  const conflictPenalty = oppositeCount * 6 + conflicts.length * 4 + (regimeAvoid ? 6 : 0);
  const qualityPenalty = clamp2((40 - extraction.qualityScore) * 0.5, 0, 18) + (extraction.candles.length < 20 ? 6 : 0) + (extraction.marketType === "otc" ? 8 : 0);
  const alignmentBonus = (hasTrendFam ? 2 : 0) + (hasMomentumFam ? 1.5 : 0) + (hasVolBBFam ? 0.8 : 0) + (hasStructureFam ? 1.5 : 0) + (hasPAFam ? 1.5 : 0) + (hasFlowFam ? 0.8 : 0) + (hasRegimeFam ? 1 : 0) + (hasConfFam ? 1.2 : 0);
  const scoreGap = Math.abs(callScore - putScore);
  const gapBonus = clamp2(scoreGap * 3.2, 0, 10);
  const playbookBonus = finalDirection === "CALL" ? Math.min(12, playbooksCall.length * 6) : finalDirection === "PUT" ? Math.min(12, playbooksPut.length * 6) : 0;
  const noPlaybookNow = finalDirection !== "WAIT" && (finalDirection === "CALL" && playbooksCall.length === 0 || finalDirection === "PUT" && playbooksPut.length === 0);
  const noPlaybookPenalty = noPlaybookNow ? 10 : 0;
  const chopPenalty = adx14 !== null && adx14 < 18 && familyCount <= 3 ? 10 : 0;
  const weakGapPenalty = scoreGap < 0.6 ? 10 : scoreGap < 1 ? 5 : 0;
  let rrPenalty = 0;
  if (rrRatio !== null) {
    if (rrRatio < 1) rrPenalty += 14;
    else if (rrRatio < modeConfig.minRR) rrPenalty += 10;
    else if (rrRatio < 1.5) rrPenalty += 3;
  } else if (finalDirection !== "WAIT") {
    rrPenalty += 5;
  }
  const fakeoutPenalty = fakeoutDetected ? 8 : 0;
  const formingCandlePenalty = lastCandle?.possiblyForming ? 6 : 0;
  const unknownTfPenalty = extraction.timeframe === "UNKNOWN" ? 4 : 0;
  const ambiguousStructurePenalty = structureAmbiguousRange && !structureRangeDetected ? 4 : 0;
  const transitionPenalty = regimeTransition && regimeTransition !== "STABLE" ? 4 : 0;
  const macroMicroConflictPenalty = macroMicroConflict ? 6 : 0;
  const lowFamilyPenalty = independentSupportCount <= 2 ? 6 : independentSupportCount === 3 ? 2 : 0;
  let setupQuality = Math.round(
    16 + agreementRatio * 24 + familyCount * 3.8 + alignmentBonus + gapBonus + playbookBonus + (finalDirection !== "WAIT" ? 6 : 0) - conflictPenalty - qualityPenalty - chopPenalty - weakGapPenalty - noPlaybookPenalty - redundancyPenalty - rrPenalty - fakeoutPenalty - formingCandlePenalty - unknownTfPenalty - ambiguousStructurePenalty - transitionPenalty - macroMicroConflictPenalty - lowFamilyPenalty
  );
  setupQuality = clamp2(setupQuality, 0, 99);
  const rawSetupQuality = setupQuality;
  const caps = [];
  const dataPartial = extraction.qualityScore < 40 || extraction.candles.length < 20 || extraction.ok === false;
  caps.push({ code: "DATA_PARTIAL", maxScore: 60, applied: dataPartial, reason: "Dados parciais (qualidade/candles insuficientes)." });
  const conflictStructural = conflicts.length >= 1 || oppositeCount >= Math.max(3, dominantCount) || regimeChopStrong && oppositeCount >= 1 || macroMicroConflict;
  caps.push({ code: "CONFLICT_STRUCTURAL", maxScore: 55, applied: conflictStructural, reason: "Conflito estrutural (dire\xE7\xF5es opostas/macro-micro/regime conflitante)." });
  caps.push({ code: "REGIME_UNFAVORABLE", maxScore: 50, applied: regimeAvoid, reason: "Regime desfavor\xE1vel (chop/lateral/volatilidade hostil)." });
  caps.push({ code: "CANDLE_FORMING", maxScore: 55, applied: !!lastCandle?.possiblyForming, reason: "\xDAltimo candle possivelmente em forma\xE7\xE3o." });
  caps.push({ code: "NO_PLAYBOOK", maxScore: 60, applied: noPlaybookNow, reason: "Sem playbook com crit\xE9rios completos." });
  const ambiguous = dataPartial || conflictStructural || regimeAvoid || !!lastCandle?.possiblyForming || noPlaybookNow || extraction.timeframe === "UNKNOWN" || rrRatio === null || hardChopBlock || structureAmbiguousRange || independentSupportCount < modeConfig.minFamilies;
  caps.push({ code: "AMBIGUOUS_CONTEXT", maxScore: 60, applied: ambiguous && !dataPartial && !conflictStructural && !regimeAvoid && !lastCandle?.possiblyForming && !noPlaybookNow, reason: "Contexto amb\xEDguo (TF desconhecido, R/R ausente, chop, suporte fraco ou estrutura amb\xEDgua)." });
  const capApplies = (cap) => cap.applied && (!paOverride || cap.code === "DATA_PARTIAL");
  for (const cap of caps) {
    if (capApplies(cap)) setupQuality = Math.min(setupQuality, cap.maxScore);
  }
  if (hardChopBlock && !paOverride) setupQuality = Math.min(setupQuality, 45);
  if (microTrendInMacroRange && !paOverride) setupQuality = Math.min(setupQuality, 55);
  if (blocked) setupQuality = Math.min(setupQuality, 55);
  const confirmationMeta = getMeta(confirmationSpec?.meta);
  const confirmationVerdict = typeof confirmationMeta.verdict === "string" ? confirmationMeta.verdict : null;
  const confirmationScore = isFiniteNumber(confirmationMeta.confirmationScore) ? confirmationMeta.confirmationScore : null;
  const confirmationRiskFlags = Array.isArray(confirmationMeta.riskFlags) ? confirmationMeta.riskFlags : [];
  const confirmationContradictions = Array.isArray(confirmationMeta.contradictions) ? confirmationMeta.contradictions : [];
  const confirmationConfirmations = Array.isArray(confirmationMeta.confirmations) ? confirmationMeta.confirmations : [];
  if (confirmationScore !== null) {
    const delta = Math.round((confirmationScore - 50) * 0.12);
    setupQuality = clamp2(setupQuality + delta, 0, 99);
    for (const cap of caps) {
      if (capApplies(cap)) setupQuality = Math.min(setupQuality, cap.maxScore);
    }
    if (hardChopBlock && !paOverride) setupQuality = Math.min(setupQuality, 45);
    if (blocked) setupQuality = Math.min(setupQuality, 55);
  }
  if (confirmationVerdict === "NO_TRADE") {
    blockReasons.push("M\xF3dulo de confirma\xE7\xE3o recomendou N\xC3O OPERAR devido a risco/qualidade de dados.");
    if (finalDirection !== "WAIT") {
      finalDirection = "WAIT";
      setupQuality = Math.min(setupQuality, 45);
    }
  } else if (confirmationVerdict === "WAIT_CONFIRMATION" && finalDirection !== "WAIT") {
    blockReasons.push("M\xF3dulo de confirma\xE7\xE3o recomendou AGUARDAR CONFIRMA\xC7\xC3O antes de entrar.");
    finalDirection = "WAIT";
    setupQuality = Math.min(setupQuality, 55);
  }
  if (!blocked && finalDirection !== "WAIT") {
    if (paOverride) {
      const paFloor = clamp2(Math.round(52 + nextConf * 0.36), 62, 86);
      setupQuality = Math.max(setupQuality, paFloor);
      softWarnings.push(`Sinal ${finalDirection} sustentado por gatilho forte de Pr\xF3ximo Candle (Price Action puro${nextTriggerLabel ? `: ${nextTriggerLabel}` : ""}, confian\xE7a ${nextConf}%).`);
    } else {
      const minQuality = regimeAvoid ? Math.max(modeConfig.minQuality, 60) : modeConfig.minQuality;
      const minGap = regimeAvoid ? Math.max(modeConfig.minGap, 1) : modeConfig.minGap;
      if (setupQuality < minQuality || scoreGap < minGap) {
        blockReasons.push(`Sinal ${finalDirection} fraco ap\xF3s calibra\xE7\xE3o (qualidade ${setupQuality}/100, gap ${formatNum(scoreGap, 2)}, m\xEDnimos ${minQuality}/${formatNum(minGap, 2)}). WAIT recomendado.`);
        finalDirection = "WAIT";
        blocked = true;
        setupQuality = Math.min(setupQuality, 50);
      }
      if (finalDirection !== "WAIT" && independentSupportCount < modeConfig.minFamilies) {
        blockReasons.push(`Conflu\xEAncia por fam\xEDlias insuficiente (${independentSupportCount}/${modeConfig.minFamilies}). WAIT recomendado.`);
        finalDirection = "WAIT";
        blocked = true;
        setupQuality = Math.min(setupQuality, 50);
      }
    }
  }
  blocked = blockReasons.length > 0 || finalDirection === "WAIT";
  for (const cap of caps) {
    if (capApplies(cap)) setupQuality = Math.min(setupQuality, cap.maxScore);
  }
  if (hardChopBlock && !paOverride) setupQuality = Math.min(setupQuality, 45);
  if (blocked) setupQuality = Math.min(setupQuality, 55);
  if (paOverride && !blocked) {
    setupQuality = clamp2(Math.max(setupQuality, Math.round(52 + nextConf * 0.36)), 60, 88);
  }
  if (setupQuality >= 90) {
    const hasPlaybookForDir = finalDirection === "CALL" && playbooksCall.length > 0 || finalDirection === "PUT" && playbooksPut.length > 0;
    const exceptional = !ambiguous && !blocked && !dataPartial && !conflictStructural && !regimeAvoid && !macroMicroConflict && !fakeoutDetected && !lastCandle?.possiblyForming && extraction.timeframe !== "UNKNOWN" && independentSupportCount >= 5 && hasPlaybookForDir && conflicts.length === 0 && rrRatio != null && rrRatio >= 1.5 && scoreGap >= 1.4 && confirmationVerdict === "OK";
    if (!exceptional) {
      setupQuality = Math.min(setupQuality, 84);
    }
  }
  const mlMeta = getMeta(ml?.meta);
  const pUp = isFiniteNumber(mlMeta.pUp) ? mlMeta.pUp : null;
  const mlReady = !!mlMeta.readyForProduction;
  const statisticalProbability = ml && ml.status === "ok" && pUp != null && mlReady ? finalDirection === "CALL" ? pUp : finalDirection === "PUT" ? 1 - pUp : null : null;
  const confidenceLabel = statisticalProbability != null ? `Qualidade do setup ${setupQuality}/100; probabilidade estat\xEDstica calibrada do modelo local ${(statisticalProbability * 100).toFixed(1)}% (n\xE3o \xE9 garantia).` : `Qualidade do setup ${setupQuality}/100 (sem probabilidade estat\xEDstica calibrada validada).`;
  const masterOpportunity = isFiniteNumber(masterMeta.opportunityScore) ? masterMeta.opportunityScore : null;
  const familyAlignmentScore = clamp2(Math.round(familyCount / 8 * 100), 0, 100);
  const derivedOpportunity = clamp2(Math.round(setupQuality * 0.75 + familyAlignmentScore * 0.15 + agreementRatio * 100 * 0.1), 0, 98);
  let opportunityScore = masterOpportunity !== null ? clamp2(Math.round(derivedOpportunity * 0.8 + Math.min(masterOpportunity, 85) * 0.2), 0, 98) : derivedOpportunity;
  const regimeBad = regimeAvoid || regimeChopStrong;
  if (blocked) opportunityScore = Math.min(opportunityScore, 45);
  if (regimeBad) opportunityScore = Math.min(opportunityScore, 50);
  if (conflictStructural) opportunityScore = Math.min(opportunityScore, 45);
  if (dataPartial) opportunityScore = Math.min(opportunityScore, 55);
  if (finalDirection === "WAIT") opportunityScore = Math.min(opportunityScore, 55);
  if (ambiguous) opportunityScore = Math.min(opportunityScore, 58);
  if (noPlaybookNow) opportunityScore = Math.min(opportunityScore, 55);
  let signalSpeed = "LENTO";
  const hasFastTriggerSignal = finalDirection === "CALL" && [macdBull, stochBull, scalperBull, callPAok, callMomentumOk].filter(Boolean).length >= 2 || finalDirection === "PUT" && [macdBear, stochBear, scalperBear, putPAok, putMomentumOk].filter(Boolean).length >= 2;
  if (finalDirection !== "WAIT" && hasFastTriggerSignal && setupQuality >= Math.max(55, modeConfig.minQuality)) signalSpeed = "RAPIDO";
  else if (finalDirection !== "WAIT" && setupQuality >= Math.max(45, modeConfig.minQuality - 5)) signalSpeed = "MODERADO";
  else signalSpeed = "LENTO";
  let entryWindow = null;
  let expirationSuggestion = null;
  let expirationBasis = null;
  let expirationMinutes = null;
  let expirationSeconds = null;
  let expirationAlt = null;
  let entryTimeExact = null;
  let entryTimeBasis = null;
  if (!blocked && finalDirection !== "WAIT") {
    const tf = extraction.timeframe;
    if (tf === "UNKNOWN") {
      entryWindow = "Aguardar fechamento do candle atual e confirmar gatilho no pr\xF3ximo candle fechado. Confirmar timeframe antes de executar.";
      expirationSuggestion = "Faixa curta/m\xE9dia (1-2 candles) dependente do timeframe real. Confirmar TF antes de definir expira\xE7\xE3o.";
      expirationAlt = "Sem expira\xE7\xE3o determin\xEDstica enquanto o timeframe n\xE3o estiver confirmado.";
      expirationBasis = `Base: an\xE1lise local (qualidade ${setupQuality}/100, fam\xEDlias ${independentSupportCount}/8, velocidade ${signalSpeed}). TF desconhecido => usar faixa, n\xE3o valor fixo.`;
      expirationMinutes = null;
      expirationSeconds = null;
    } else {
      const tfLabel = tf;
      const tfMinutesMap = { M1: 1, M2: 2, M5: 5, M15: 15, M30: 30 };
      const tfMin = tfMinutesMap[tf] ?? 1;
      const candlesHorizon = signalSpeed === "RAPIDO" ? 1 : signalSpeed === "MODERADO" ? 2 : 2;
      const minMin = tfMin * candlesHorizon;
      const maxMin = tfMin * (candlesHorizon + 1);
      const altMin = tfMin * 2;
      const altMax = tfMin * 3;
      entryWindow = nextTriggerStatus === "provisional" ? nextLastForming ? `Aguardar fechamento do candle atual (${tfLabel}) \u2014 gatilho ainda provis\xF3rio \u2014 e confirmar antes de entrar.` : `Aguardar confirma\xE7\xE3o do padr\xE3o (${tfLabel}) no pr\xF3ximo candle antes de entrar.` : `Aguardar fechamento do candle atual (${tfLabel}) e confirmar gatilho antes de entrar.`;
      expirationSuggestion = `Faixa: ${minMin}-${maxMin} min (${candlesHorizon}-${candlesHorizon + 1} candles em ${tfLabel}), conforme confirma\xE7\xE3o.`;
      expirationAlt = `Alternativa conservadora: ${altMin}-${altMax} min (2-3 candles).`;
      expirationMinutes = minMin;
      expirationSeconds = minMin * 60;
      expirationBasis = `Base: an\xE1lise local (qualidade ${setupQuality}/100, fam\xEDlias ${independentSupportCount}/8, velocidade ${signalSpeed}, R/R ${formatRR(rrRatio)}, TF ${tfLabel}${nextTriggerStatus === "provisional" ? nextLastForming ? ", gatilho provis\xF3rio (candle atual em forma\xE7\xE3o)" : ", gatilho provis\xF3rio (padr\xE3o aguardando confirma\xE7\xE3o)" : ""}). Faixa dependente do TF informado, sem sincroniza\xE7\xE3o de rel\xF3gio com a corretora.`;
    }
    entryTimeExact = null;
    entryTimeBasis = "Sem hor\xE1rio exato: n\xE3o h\xE1 sincroniza\xE7\xE3o de rel\xF3gio com a corretora. Use o fechamento do candle atual como refer\xEAncia.";
  } else {
    entryWindow = "Sem entrada: aguardar fechamento do candle atual e nova confirma\xE7\xE3o.";
    expirationSuggestion = null;
    expirationAlt = null;
    expirationBasis = null;
    expirationMinutes = null;
    expirationSeconds = null;
    entryTimeExact = null;
    entryTimeBasis = null;
  }
  const masterExpMin = isFiniteNumber(masterMeta.expirationMinutes) ? masterMeta.expirationMinutes : null;
  const masterExpAlt = typeof masterMeta.expirationAlt === "string" ? masterMeta.expirationAlt : null;
  if (!blocked && finalDirection !== "WAIT" && masterExpMin && !expirationMinutes && extraction.timeframe !== "UNKNOWN") {
    expirationMinutes = masterExpMin;
    expirationSeconds = masterExpMin * 60;
    expirationSuggestion = `Faixa sugerida: ~${masterExpMin} min (refer\xEAncia master, dependente do TF ${extraction.timeframe}).`;
    expirationAlt = masterExpAlt || expirationAlt;
  }
  const matchedPlaybooks = finalDirection === "CALL" ? playbooksCall : finalDirection === "PUT" ? playbooksPut : [];
  if (matchedPlaybooks.length > 0) {
    reasons.push(`Playbooks confirmados (${finalDirection}): ${matchedPlaybooks.join(", ")}.`);
  } else if (finalDirection !== "WAIT") {
    reasons.push(`Nenhum playbook cl\xE1ssico com crit\xE9rios completos para ${finalDirection} (sinal baseado em conflu\xEAncia parcial).`);
  }
  const confirmationBlocks = confirmationVerdict === "NO_TRADE" || confirmationVerdict === "WAIT_CONFIRMATION";
  const integrityBlocks = integrityAction === "NO_TRADE" || integrityDataClass === "corrompido";
  if (confirmationBlocks || integrityBlocks) {
    if (finalDirection !== "WAIT") {
      blockReasons.push(`Bloqueio soberano: ${confirmationBlocks ? `confirma\xE7\xE3o=${confirmationVerdict}` : `integridade=${integrityAction || integrityDataClass}`}. Dire\xE7\xE3o ${finalDirection} rebaixada para WAIT.`);
      finalDirection = "WAIT";
    }
    blocked = true;
    if (confirmationVerdict === "NO_TRADE" || integrityBlocks) setupQuality = Math.min(setupQuality, 45);
    else setupQuality = Math.min(setupQuality, 55);
    entryWindow = "Sem entrada: bloqueio soberano (confirma\xE7\xE3o/integridade). Aguardar nova an\xE1lise.";
    expirationSuggestion = null;
    expirationBasis = null;
    expirationMinutes = null;
    expirationSeconds = null;
    expirationAlt = null;
    entryTimeExact = null;
    entryTimeBasis = null;
    signalSpeed = "LENTO";
    opportunityScore = Math.min(opportunityScore, confirmationVerdict === "NO_TRADE" || integrityBlocks ? 45 : 55);
  }
  if (!blocked && finalDirection !== "WAIT" && extraction.timeframe === "UNKNOWN") {
    expirationSeconds = null;
    expirationMinutes = null;
    expirationSuggestion = "Faixa curta/m\xE9dia (1-2 candles) ap\xF3s confirma\xE7\xE3o do TF real - sem expira\xE7\xE3o determin\xEDstica.";
    expirationAlt = "Aguardar confirma\xE7\xE3o do timeframe antes de definir expira\xE7\xE3o.";
    expirationBasis = `Base: an\xE1lise local (qualidade ${setupQuality}/100, fam\xEDlias ${independentSupportCount}/8, velocidade ${signalSpeed}) com TF desconhecido.`;
  }
  const confluenceFactors = [];
  addFactor(confluenceFactors, { name: "Tend\xEAncia (EMAs)", direction: trend?.direction ?? "WAIT", weight: 1.2, active: trend?.status === "ok", detail: `${String(trendMeta.trendLabel ?? trend?.justification ?? "\u2014")} | Macro: ${String(trendMeta?.macroTrend?.label ?? "N/D")} | Micro: ${String(trendMeta?.microTrend?.label ?? "N/D")}`, category: "trend" });
  addFactor(confluenceFactors, { name: "RSI/Momentum", direction: momentum2?.direction ?? "WAIT", weight: 1, active: momentum2?.status === "ok", detail: `RSI ${rsi14 != null ? formatNum(rsi14, 2) : "N/D"}`, category: "momentum" });
  addFactor(confluenceFactors, { name: "Bollinger", direction: boll?.direction ?? "WAIT", weight: 0.9, active: boll?.status === "ok", detail: `%B ${bbPercentB != null ? formatNum(bbPercentB, 3) : "N/D"}`, category: "volatility" });
  addFactor(confluenceFactors, { name: "MACD", direction: macdSpec?.direction ?? "WAIT", weight: 1.15, active: macdSpec?.status === "ok", detail: "Converg\xEAncia/diverg\xEAncia de m\xE9dias", category: "momentum" });
  addFactor(confluenceFactors, { name: "Estoc\xE1stico", direction: stochSpec?.direction ?? "WAIT", weight: 1.1, active: stochSpec?.status === "ok", detail: "Oscilador estoc\xE1stico", category: "momentum" });
  addFactor(confluenceFactors, { name: "Price Action", direction: pa?.direction ?? "WAIT", weight: 1.25, active: pa?.status === "ok", detail: `${paPatterns.length} padr\xE3o(\xF5es)`, category: "priceAction" });
  addFactor(confluenceFactors, { name: "Estrutura S/R", direction: structure?.direction ?? "WAIT", weight: 1, active: structure?.status === "ok", detail: `${structureLabelMeta ?? "N/D"}${structureRangeDetected ? " (RANGE)" : ""} | MTF: ${String(structureMeta?.mtfConflict ?? "unknown")}`, category: "structure" });
  addFactor(confluenceFactors, { name: "Fluxo/Volume (proxy quando aplic\xE1vel)", direction: flowSpec?.direction ?? "WAIT", weight: 1, active: flowSpec?.status === "ok", detail: `Fluxo${flowSpec?.meta?.source === "real" ? " (fonte: volume)" : " (proxy)"}${flowSpec?.meta?.inconclusiveProxy ? " - inconclusivo" : ""}`, category: "flow" });
  addFactor(confluenceFactors, { name: "Pr\xF3ximo Candle", direction: nextCandleSpec?.direction ?? "WAIT", weight: 1.35, active: nextCandleSpec?.status === "ok", detail: `${nextCandleSpec?.direction ?? "WAIT"} ${nextConf}%`, category: "trend" });
  addFactor(confluenceFactors, { name: "Regime/Volatilidade", direction: regime?.direction ?? "WAIT", weight: 0.7, active: regime?.status === "ok", detail: String(regimeMeta.regimeLabel ?? "\u2014"), category: "volatility" });
  const buyFactors = confluenceFactors.filter((f) => f.active && f.direction === "CALL");
  const sellFactors = confluenceFactors.filter((f) => f.active && f.direction === "PUT");
  const buyStrength = clamp2(Math.round(buyFactors.reduce((a, f) => a + f.weight, 0) / Math.max(1, confluenceFactors.filter((f) => f.active).reduce((a, f) => a + f.weight, 0)) * 100), 0, 100);
  const sellStrength = clamp2(Math.round(sellFactors.reduce((a, f) => a + f.weight, 0) / Math.max(1, confluenceFactors.filter((f) => f.active).reduce((a, f) => a + f.weight, 0)) * 100), 0, 100);
  const confluenceScore = clamp2(Math.round(Math.max(buyStrength, sellStrength) * 0.7 + independentSupportCount * 3 + agreementRatio * 20), 0, 100);
  const confluenceLabel = confluenceScore >= 70 ? "ALTA" : confluenceScore >= 45 ? "MEDIA" : "BAIXA";
  const confluence = {
    score: confluenceScore,
    label: confluenceLabel,
    buyStrength,
    sellStrength,
    confirmations: confirmationConfirmations.length > 0 ? confirmationConfirmations.slice(0, 12) : reasons.filter((r) => /confirm|alinhad|concorda/i.test(r)).slice(0, 8),
    contradictions: [...conflicts, ...confirmationContradictions].slice(0, 12),
    riskFlags: [...softWarnings, ...confirmationRiskFlags].slice(0, 12),
    factors: confluenceFactors
  };
  const trendState = String(trendMeta.trendLabel ?? (direction === "CALL" ? "Alta" : direction === "PUT" ? "Baixa" : "Lateral/indefinida"));
  const volatilityState = String(regimeMeta.regimeLabel ?? "Indefinido");
  const regimeTransitionInfo = regimeTransition && regimeTransition !== "STABLE" ? ` | Transi\xE7\xE3o: ${regimeTransition}` : "";
  const rsiState = rsi14 == null ? "N/D" : rsi14 >= 70 ? "Sobrecompra" : rsi14 <= 30 ? "Sobrevenda" : rsi14 >= 55 ? "For\xE7a compradora" : rsi14 <= 45 ? "For\xE7a vendedora" : "Neutro";
  const emaState = trendMeta.emaStackBull ? "Alinhamento perfeito de alta" : trendMeta.emaStackBear ? "Alinhamento perfeito de baixa" : ema20 != null && ema50 != null ? ema20 > ema50 ? "EMA20 acima da EMA50" : ema20 < ema50 ? "EMA20 abaixo da EMA50" : "EMAs pr\xF3ximas" : "Indispon\xEDvel";
  const bbState = typeof bbMeta.percentB === "number" ? bbMeta.percentB >= 0.85 ? "Topo da banda / sobre-extens\xE3o" : bbMeta.percentB <= 0.15 ? "Fundo da banda / sobre-extens\xE3o" : bbMeta.percentB >= 0.55 ? "Regi\xE3o superior" : bbMeta.percentB <= 0.45 ? "Regi\xE3o inferior" : "Regi\xE3o m\xE9dia" : "Indispon\xEDvel";
  const buyerPressure = flowSpec?.direction === "CALL" ? "Dominante" : flowSpec?.direction === "PUT" ? "Fraca" : "Equilibrada";
  const sellerPressure = flowSpec?.direction === "PUT" ? "Dominante" : flowSpec?.direction === "CALL" ? "Fraca" : "Equilibrada";
  const regimeNoTrade = (regimeAvoid || regimeChopStrong) && blocked;
  let noTrade = confirmationVerdict === "NO_TRADE" || integrityAction === "NO_TRADE" || integrityDataClass === "corrompido" || extraction.qualityScore < 20 || extraction.candles.length < 5 || regimeNoTrade || hardChopBlock && !paOverride;
  const recommendedAction = noTrade ? "NO_TRADE" : blocked ? confirmationVerdict === "WAIT_CONFIRMATION" ? "WAIT_CONFIRMATION" : "WAIT" : finalDirection;
  const recommendationReason = noTrade ? `NO_TRADE \u2014 ${blockReasons.slice(0, 2).join(" ") || "Dados/contexto insuficientes ou risco elevado."}` : blocked ? `WAIT \u2014 ${blockReasons.slice(0, 2).join(" ") || conflicts.slice(0, 1).join(" ") || "Aguardar confirma\xE7\xE3o adicional."}` : `${finalDirection} \u2014 cen\xE1rio com qualidade ${setupQuality}/100 e conflu\xEAncia ${confluenceLabel.toLowerCase()}.`;
  const explanation = [
    `O mercado apresenta ${trendState.toLowerCase()} (${volatilityState.toLowerCase()}${regimeTransitionInfo.toLowerCase()}).`,
    ema20 != null && ema50 != null ? `EMA 20 ${ema20 > ema50 ? "acima" : ema20 < ema50 ? "abaixo" : "pr\xF3xima"} da EMA 50, indicando ${ema20 > ema50 ? "vi\xE9s comprador" : ema20 < ema50 ? "vi\xE9s vendedor" : "equil\xEDbrio"} no curto prazo.` : "EMAs insuficientes para contexto completo.",
    rsi14 != null ? `RSI(14) em ${formatNum(rsi14, 2)} (${rsiState.toLowerCase()}).` : "RSI indispon\xEDvel.",
    `Bollinger: ${bbState.toLowerCase()}.`,
    `Press\xE3o compradora ${buyerPressure.toLowerCase()} / vendedora ${sellerPressure.toLowerCase()}.`,
    regimeTransition && regimeTransition !== "STABLE" ? `Transi\xE7\xE3o de regime: ${regimeTransition}.` : "Regime sem transi\xE7\xE3o recente relevante.",
    nextCandleSpec?.status === "ok" ? `Proje\xE7\xE3o do pr\xF3ximo candle: ${nextCandleSpec.direction === "WAIT" ? "neutra" : nextCandleSpec.direction} (${nextConf}%).` : "Proje\xE7\xE3o do pr\xF3ximo candle indispon\xEDvel.",
    `Recomenda\xE7\xE3o: ${recommendedAction === "NO_TRADE" ? "N\xC3O OPERAR" : recommendedAction === "WAIT_CONFIRMATION" ? "AGUARDAR CONFIRMA\xC7\xC3O" : recommendedAction}.${(blocked || noTrade) && blockReasons[0] ? ` Motivo: ${blockReasons[0]}` : ""}`
  ].join(" ");
  const diagnostics = {
    marketState: `${volatilityState}${regimeTransitionInfo}`,
    trendState,
    buyerPressure,
    sellerPressure,
    volatilityState,
    rsiState,
    emaState,
    bbState,
    topRisks: [...blockReasons.slice(0, 3), ...softWarnings.slice(0, 2), ...confirmationRiskFlags.slice(0, 2)].slice(0, 6),
    recommendedAction,
    recommendationReason,
    explanation
  };
  const familyScores = ["trend", "momentum", "volatility", "structure", "priceAction", "flow", "regime", "confirmation"].map((fam) => {
    const famMembers = evaluable.filter((s) => familyOf(s.id) === fam);
    const supporting = famMembers.filter((s) => finalDirection !== "WAIT" && s.direction === finalDirection);
    const opposing = famMembers.filter((s) => finalDirection !== "WAIT" && s.direction !== "WAIT" && s.direction !== finalDirection);
    const active = fam === "confirmation" ? confirmationSpec?.status === "ok" : famMembers.length > 0;
    const dir = fam === "confirmation" ? confirmationSpec?.direction ?? "WAIT" : supporting.length > opposing.length ? finalDirection !== "WAIT" ? finalDirection : "WAIT" : opposing.length > supporting.length ? finalDirection === "CALL" ? "PUT" : finalDirection === "PUT" ? "CALL" : "WAIT" : "WAIT";
    const score = famMembers.reduce((acc, s) => acc + (s.direction === finalDirection && finalDirection !== "WAIT" ? 1 : s.direction !== "WAIT" && finalDirection !== "WAIT" && s.direction !== finalDirection ? -1 : 0), 0);
    const weighted = famMembers.reduce((acc, s, idx) => {
      const red = idx === 0 ? 1 : idx === 1 ? 0.55 : 0.35;
      const base = weightFor(s, weightCtx);
      if (finalDirection !== "WAIT" && s.direction === finalDirection) return acc + base * red;
      if (finalDirection !== "WAIT" && s.direction !== "WAIT" && s.direction !== finalDirection) return acc - base * red * 0.5;
      return acc;
    }, 0);
    return {
      family: fam,
      direction: dir,
      score,
      weightedScore: Number(weighted.toFixed(3)),
      activeSpecialists: famMembers.map((s) => s.id),
      supportingSpecialists: supporting.map((s) => s.id),
      opposingSpecialists: opposing.map((s) => s.id),
      note: fam === "momentum" ? `${famMembers.length} indicador(es) contam como 1 fam\xEDlia.` : void 0
    };
  });
  const familiesOpposing = familyScores.filter((f) => f.direction !== "WAIT" && finalDirection !== "WAIT" && f.direction !== finalDirection && f.opposingSpecialists.length > 0).map((f) => f.family);
  const familiesNeutral = ["trend", "momentum", "volatility", "structure", "priceAction", "flow", "regime", "confirmation"].filter((f) => !familiesSupporting.includes(f) && !familiesOpposing.includes(f));
  const finalReason = noTrade ? blockReasons[0] || "NO_TRADE por risco/contexto." : blocked ? blockReasons[0] || "WAIT por falta de conflu\xEAncia/confirmacao." : `${finalDirection} com ${independentSupportCount}/8 fam\xEDlias, qualidade ${setupQuality}/100, R/R ${formatRR(rrRatio)}.`;
  const audit = {
    mode: modeConfig.mode,
    familyScores,
    familiesSupporting,
    familiesOpposing,
    familiesNeutral,
    independentSupportCount,
    minFamiliesRequired: modeConfig.minFamilies,
    rawSetupQuality,
    finalSetupQuality: setupQuality,
    capsApplied: caps.filter((c) => c.applied),
    redundancyPenalty,
    rrRatio,
    rrMin: modeConfig.minRR,
    scoreGap: Number(scoreGap.toFixed(3)),
    blocks: unique(blockReasons),
    finalReason,
    hardChopBlock,
    paFastPath: paOverride,
    paTriggerLabel: nextTriggerLabel,
    paTrendProbable: nextTrendProbable,
    playbooksDetected: finalDirection === "CALL" ? playbooksCall : finalDirection === "PUT" ? playbooksPut : unique([...playbooksCall, ...playbooksPut])
  };
  for (const w of softWarnings) reasons.push(`Aviso: ${w}`);
  for (const w of confirmationContradictions.slice(0, 4)) reasons.push(`Confirma\xE7\xE3o/contradi\xE7\xE3o: ${w}`);
  for (const w of confirmationRiskFlags.slice(0, 4)) reasons.push(`Risco (confirma\xE7\xE3o): ${w}`);
  const scoreExplainParts = [];
  scoreExplainParts.push(`concord\xE2ncia=${formatNum(agreementRatio * 100, 0)}%`);
  scoreExplainParts.push(`fam\xEDlias independentes=${familyCount}/8`);
  if (alignmentBonus > 0) scoreExplainParts.push(`alinhamento familiar=+${formatNum(alignmentBonus, 1)}`);
  if (gapBonus > 0) scoreExplainParts.push(`gap dire\xE7\xE3o=+${formatNum(gapBonus, 1)}`);
  if (playbookBonus > 0) scoreExplainParts.push(`playbook=+${playbookBonus}`);
  if (conflictPenalty > 0) scoreExplainParts.push(`conflitos=-${formatNum(conflictPenalty, 1)}`);
  if (qualityPenalty > 0) scoreExplainParts.push(`qualidade/dados=-${formatNum(qualityPenalty, 1)}`);
  if (chopPenalty > 0) scoreExplainParts.push(`chop/lateral=-${chopPenalty}`);
  if (weakGapPenalty > 0) scoreExplainParts.push(`gap fraco=-${weakGapPenalty}`);
  if (noPlaybookPenalty > 0) scoreExplainParts.push(`sem playbook=-${noPlaybookPenalty}`);
  if (redundancyPenalty > 0) scoreExplainParts.push(`redund\xE2ncia=-${redundancyPenalty}`);
  if (rrPenalty > 0) scoreExplainParts.push(`R/R=-${rrPenalty}`);
  if (fakeoutPenalty > 0) scoreExplainParts.push(`fakeout=-${fakeoutPenalty}`);
  if (formingCandlePenalty > 0) scoreExplainParts.push(`candle em forma\xE7\xE3o=-${formingCandlePenalty}`);
  if (unknownTfPenalty > 0) scoreExplainParts.push(`TF desconhecido=-${unknownTfPenalty}`);
  if (ambiguousStructurePenalty > 0) scoreExplainParts.push(`estrutura amb\xEDgua=-${ambiguousStructurePenalty}`);
  if (transitionPenalty > 0) scoreExplainParts.push(`transi\xE7\xE3o de regime=-${transitionPenalty}`);
  if (macroMicroConflictPenalty > 0) scoreExplainParts.push(`conflito macro/micro=-${macroMicroConflictPenalty}`);
  if (lowFamilyPenalty > 0) scoreExplainParts.push(`poucas fam\xEDlias=-${lowFamilyPenalty}`);
  if (rawSetupQuality !== setupQuality) scoreExplainParts.push(`cap aplicado: ${rawSetupQuality}->${setupQuality}`);
  if (blocked) scoreExplainParts.push("bloqueio final aplicado");
  reasons.push(`Composi\xE7\xE3o do score (${setupQuality}/100, qualidade t\xE9cnica; N\xC3O \xE9 probabilidade de acerto): ${scoreExplainParts.join(", ")}.`);
  const nextDir = nextCandleSpec?.direction ?? "WAIT";
  const nextConfDisplay = nextConf;
  const nextBias = typeof nextMeta?.nextCandleBias === "string" ? nextMeta.nextCandleBias : nextDir;
  const aiSummary = finalDirection === "WAIT" ? `Sem entrada clara agora. ${recommendedAction === "NO_TRADE" ? "N\xC3O OPERAR" : "Aguardar confirma\xE7\xE3o"} (${independentSupportCount}/8 fam\xEDlias, qualidade ${setupQuality}/100). Pr\xF3ximo candle: vi\xE9s ${nextBias} (${nextConfDisplay}%)${nextBias !== "WAIT" ? " - sem gatilho/conflu\xEAncia suficiente para entrada." : "."}` : `${finalDirection} detectado com ${independentSupportCount}/8 fam\xEDlias, qualidade ${setupQuality}/100, modo ${signalSpeed}${matchedPlaybooks.length ? `, playbooks: ${matchedPlaybooks.join("+")}` : ""}. R/R ${formatRR(rrRatio)}. Entrada: aguardar fechamento do candle atual.`;
  const consensus = {
    signal: dirToSignal(finalDirection),
    direction: finalDirection,
    setupQuality,
    statisticalProbability,
    confidenceLabel,
    blocked,
    blockReasons: blocked ? unique(blockReasons) : [],
    reasons,
    conflicts,
    agreementCount: dominantCount,
    totalEvaluated: evaluable.length,
    supportScore: Number(supportScore.toFixed(2)),
    opposeScore: Number(opposeScore.toFixed(2)),
    neutralScore: Number(neutralScore.toFixed(2)),
    entryWindow,
    expirationSuggestion,
    expirationBasis,
    opportunityScore,
    opportunityLabel: "Qualidade do setup (n\xE3o \xE9 probabilidade de acerto)",
    signalSpeed,
    expirationMinutes,
    expirationSeconds,
    expirationAlt,
    aiSummary,
    entryTimeExact,
    entryTimeBasis,
    nextCandleDirection: nextDir,
    nextCandleConfidence: nextConfDisplay,
    nextCandleBias: nextBias,
    nextCandleTriggerStatus: nextTriggerStatus,
    nextCandleMarketDirection: nextMarketDirection === "ALTA" || nextMarketDirection === "BAIXA" || nextMarketDirection === "LATERAL" ? nextMarketDirection : null,
    confluence,
    diagnostics,
    noTrade,
    noTradeReason: noTrade ? blockReasons[0] || "Contexto desfavor\xE1vel/qualidade insuficiente." : null,
    confirmationChecklist: Array.isArray(confirmationMeta.checklist) ? confirmationMeta.checklist : [],
    riskItems: Array.isArray(confirmationMeta.riskItems) ? confirmationMeta.riskItems : [],
    riskProfile: modeConfig.mode,
    audit,
    rrRatio,
    mode: modeConfig.mode
  };
  return consensus;
}

// src/lib/engine/optionalModels.ts
function getSmolVLMStatus() {
  const hasWebGPU = typeof navigator !== "undefined" && "gpu" in navigator;
  const hasWasm = typeof WebAssembly !== "undefined";
  return {
    id: "smolvlm",
    available: false,
    loaded: false,
    reason: "Modelo visual opcional n\xE3o carregado (nenhum runtime/modelo local configurado).",
    details: [
      "Reposit\xF3rio alvo: https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct",
      `WebGPU dispon\xEDvel no navegador: ${hasWebGPU ? "sim" : "n\xE3o"}.`,
      `WebAssembly dispon\xEDvel: ${hasWasm ? "sim" : "n\xE3o"}.`,
      "Integra\xE7\xE3o prevista: Transformers.js + ONNX Runtime Web (WebGPU/WASM) com carregamento sob demanda.",
      "Por padr\xE3o fica desativado para n\xE3o bloquear a an\xE1lise principal e n\xE3o depender de download externo."
    ]
  };
}
function getChronosStatus(candles) {
  const hasSeries = candles.length >= 64;
  return {
    id: "chronos",
    available: false,
    loaded: false,
    reason: "Modelo de s\xE9rie temporal opcional n\xE3o integrado ao runtime local.",
    details: [
      "Reposit\xF3rio alvo: https://huggingface.co/amazon/chronos-2",
      `S\xE9rie OHLC estruturada dispon\xEDvel: ${hasSeries ? `sim (${candles.length} candles)` : `insuficiente (${candles.length} candles)`}.`,
      "Chronos-2 requer runtime compat\xEDvel para infer\xEAncia de s\xE9ries temporais (normalmente Python/modelo dedicado).",
      "N\xE3o \xE9 executado sobre imagem PNG; s\xF3 pode ser usado com dados OHLC estruturados.",
      "Mantido como adaptador opcional/desacoplado; o motor principal funciona sem ele."
    ]
  };
}
async function analyzeWithSmolVLM(_imageDataUrl) {
  const status = getSmolVLMStatus();
  return {
    id: "smolvlm",
    name: "IA Visual Opcional \u2014 SmolVLM-256M",
    role: "Interpreta\xE7\xE3o visual secund\xE1ria (opcional, n\xE3o bloqueante)",
    status: "unavailable",
    direction: "WAIT",
    technicalConfidence: 0,
    dataQuality: 0,
    evidences: status.details.map((d) => ({ label: "Status", value: d })),
    missing: [status.reason],
    justification: `${status.reason} Este m\xF3dulo n\xE3o emite confirma\xE7\xE3o financeira.`,
    meta: { optional: true, model: "HuggingFaceTB/SmolVLM-256M-Instruct" }
  };
}
async function analyzeWithChronos(candles) {
  const status = getChronosStatus(candles);
  return {
    id: "chronos",
    name: "IA Temporal Opcional \u2014 Chronos-2",
    role: "Previs\xE3o probabil\xEDstica de s\xE9rie temporal (opcional, n\xE3o bloqueante)",
    status: "unavailable",
    direction: "WAIT",
    technicalConfidence: 0,
    dataQuality: candles.length >= 64 ? 60 : 20,
    evidences: status.details.map((d) => ({ label: "Status", value: d })),
    missing: [status.reason],
    justification: `${status.reason} Quando integrado, deve receber OHLC estruturado (n\xE3o imagem).`,
    meta: { optional: true, model: "amazon/chronos-2", candles: candles.length }
  };
}

// src/lib/engine/macd.ts
function resolveMacdParams(options) {
  const requested = options?.profile ?? "auto";
  const tf = options?.timeframe;
  const profile = requested === "scalp" || requested === "swing" ? requested : tf === "M1" ? "scalp" : "swing";
  const defaults = profile === "scalp" ? { fast: 8, slow: 17, signal: 9 } : { fast: 12, slow: 26, signal: 9 };
  const fast = typeof options?.fastPeriod === "number" && options.fastPeriod > 1 ? Math.floor(options.fastPeriod) : defaults.fast;
  const slowRaw = typeof options?.slowPeriod === "number" && options.slowPeriod > 2 ? Math.floor(options.slowPeriod) : defaults.slow;
  const slow = slowRaw > fast ? slowRaw : fast + 1;
  const signal = typeof options?.signalPeriod === "number" && options.signalPeriod > 1 ? Math.floor(options.signalPeriod) : defaults.signal;
  return { fast, slow, signal, profile };
}
function analyzeMacd(candles, options) {
  const { fast, slow, signal, profile } = resolveMacdParams(options);
  const closes = candles.map((c) => c.close);
  const series = macd(closes, fast, slow, signal);
  const last = series[series.length - 1] ?? null;
  const prev = series[series.length - 2] ?? null;
  const prev2 = series[series.length - 3] ?? null;
  const evidences = [];
  const missing = [];
  const reasons = [];
  const tf = options?.timeframe ?? "UNKNOWN";
  const isM1 = tf === "M1";
  const adx14 = typeof options?.adx14 === "number" ? options.adx14 : null;
  const strongTrend = adx14 !== null && adx14 >= 25 && !options?.regimeAvoid;
  const regimeChoppy = !!options?.regimeAvoid || !!options?.regimeChopStrong;
  if (!last) {
    missing.push(`MACD indispon\xEDvel (poucos candles para EMA ${fast}/${slow}/${signal}).`);
    return {
      series,
      result: {
        id: "macd",
        name: "IA 09 \u2013 MACD",
        role: "Converg\xEAncia/diverg\xEAncia de m\xE9dias (MACD, sinal e histograma)",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: Math.min(40, Math.round(candles.length / Math.max(40, slow + signal) * 100)),
        evidences,
        missing,
        justification: "MACD n\xE3o p\xF4de ser calculado com seguran\xE7a.",
        meta: { fast, slow, signal, profile, timeframe: tf }
      }
    };
  }
  evidences.push({ label: "MACD", value: formatNum(last.macd, 5) });
  evidences.push({ label: "Sinal", value: formatNum(last.signal, 5) });
  evidences.push({ label: "Histograma", value: formatNum(last.histogram, 5) });
  if (prev) evidences.push({ label: "Histograma anterior", value: formatNum(prev.histogram, 5) });
  evidences.push({ label: "Par\xE2metros", value: `${fast}/${slow}/${signal}` });
  evidences.push({ label: "Perfil MACD", value: profile });
  if (options?.timeframe) evidences.push({ label: "Timeframe", value: String(options.timeframe) });
  let bull = 0;
  let bear = 0;
  if (prev) {
    const delta = last.histogram - prev.histogram;
    if (last.histogram > 0 && delta > 0) {
      bull += 1.5;
      reasons.push("Histograma MACD positivo e crescente (momentum comprador acelerando).");
    } else if (last.histogram > 0 && delta < 0) {
      bull += 0.4;
      reasons.push("Histograma MACD positivo, mas perdendo for\xE7a.");
    } else if (last.histogram < 0 && delta < 0) {
      bear += 1.5;
      reasons.push("Histograma MACD negativo e caindo (momentum vendedor acelerando).");
    } else if (last.histogram < 0 && delta > 0) {
      bear += 0.4;
      reasons.push("Histograma MACD negativo, mas perdendo for\xE7a de queda.");
    }
    if (prev.histogram <= 0 && last.histogram > 0) {
      bull += 2;
      reasons.push("Cruzamento bullish do MACD (histograma cruzou para cima do zero).");
    }
    if (prev.histogram >= 0 && last.histogram < 0) {
      bear += 2;
      reasons.push("Cruzamento bearish do MACD (histograma cruzou para baixo do zero).");
    }
    if (prev.macd <= prev.signal && last.macd > last.signal) {
      bull += 1.2;
      reasons.push("Linha MACD cruzou acima da linha de sinal.");
    }
    if (prev.macd >= prev.signal && last.macd < last.signal) {
      bear += 1.2;
      reasons.push("Linha MACD cruzou abaixo da linha de sinal.");
    }
  }
  if (last.macd > 0 && last.signal > 0) {
    bull += 0.4;
    reasons.push("MACD e sinal acima de zero (vi\xE9s comprador).");
  }
  if (last.macd < 0 && last.signal < 0) {
    bear += 0.4;
    reasons.push("MACD e sinal abaixo de zero (vi\xE9s vendedor).");
  }
  if (prev && prev2) {
    const d1 = prev.histogram - prev2.histogram;
    const d2 = last.histogram - prev.histogram;
    if (d2 > 0 && d1 > 0) {
      bull += 0.5;
      reasons.push("Acelera\xE7\xE3o positiva do histograma por 2 barras.");
    }
    if (d2 < 0 && d1 < 0) {
      bear += 0.5;
      reasons.push("Acelera\xE7\xE3o negativa do histograma por 2 barras.");
    }
  }
  let confidencePenalty = 0;
  if (isM1) {
    confidencePenalty += 8;
    reasons.push("Timeframe M1: MACD tratado como indicador mais atrasado (peso/confian\xE7a reduzidos para scalping).");
  } else if ((tf === "M5" || tf === "M15" || tf === "M30") && strongTrend) {
    reasons.push("MACD favorecido em contexto de tend\xEAncia (M5+ com ADX forte).");
  }
  if (regimeChoppy) {
    confidencePenalty += 6;
    reasons.push("Regime lateral/choppy: sinais de MACD t\xEAm confiabilidade reduzida.");
  }
  const diff = Math.abs(bull - bear);
  let direction = "WAIT";
  if (diff < 0.6) {
    direction = "WAIT";
    reasons.push("MACD sem vantagem direcional clara no momento.");
  } else if (bull > bear) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  const latencyRisk = isM1 || regimeChoppy;
  if (latencyRisk) {
    evidences.push({ label: "Lat\xEAncia MACD", value: isM1 ? "Alta em M1" : "Elevada em regime choppy" });
  }
  const dataQuality = clamp2(Math.round(candles.length >= 60 ? 95 : candles.length >= 40 ? 75 : 45), 0, 100);
  const technicalConfidence = clamp2(Math.round(45 + diff * 12 + (dataQuality - 50) * 0.1 - confidencePenalty + ((tf === "M5" || tf === "M15" || tf === "M30") && strongTrend ? 4 : 0)), 0, 93);
  return {
    series,
    result: {
      id: "macd",
      name: "IA 09 \u2013 MACD",
      role: "MACD (12,26,9), cruzamentos, histograma e acelera\xE7\xE3o",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        macd: last.macd,
        signal: last.signal,
        histogram: last.histogram,
        bull,
        bear,
        fast,
        slow,
        signalPeriod: signal,
        profile,
        timeframe: tf,
        adx14,
        strongTrend,
        regimeChoppy,
        latencyRisk
      }
    }
  };
}

// src/lib/engine/stochastic.ts
function isNearLevel(price, level, tolerance) {
  return Math.abs(price - level) <= tolerance;
}
function analyzeStochastic(candles, options) {
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const closes = candles.map((c) => c.close);
  const series = stochastic(highs, lows, closes, 14, 3, 3);
  const last = series[series.length - 1] ?? null;
  const prev = series[series.length - 2] ?? null;
  const evidences = [];
  const missing = [];
  const reasons = [];
  if (!last) {
    missing.push("Estoc\xE1stico indispon\xEDvel (poucos candles).");
    return {
      series,
      result: {
        id: "stochastic",
        name: "IA 10 \u2013 Estoc\xE1stico",
        role: "Estoc\xE1stico (14,3,3) para sobrecompra/sobrevenda e cruzamentos r\xE1pidos",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: Math.min(40, Math.round(candles.length / 25 * 100)),
        evidences,
        missing,
        justification: "Estoc\xE1stico n\xE3o p\xF4de ser calculado com seguran\xE7a."
      }
    };
  }
  const lastCandle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];
  const price = lastCandle?.close ?? closes[closes.length - 1];
  const priceRange = Math.max(1e-4, Math.max(...highs.slice(-30)) - Math.min(...lows.slice(-30)));
  const srTolerance = priceRange * 0.015;
  const adx14 = typeof options?.adx14 === "number" ? options.adx14 : null;
  const trendDirection = options?.trendDirection;
  const strongUptrend = trendDirection === "CALL" && (adx14 !== null && adx14 >= 25 || /TENDENCIA_ALTA/i.test(String(options?.marketCondition ?? "")));
  const strongDowntrend = trendDirection === "PUT" && (adx14 !== null && adx14 >= 25 || /TENDENCIA_BAIXA/i.test(String(options?.marketCondition ?? "")));
  const strongTrend = strongUptrend || strongDowntrend;
  const support = typeof options?.support === "number" ? options.support : null;
  const resistance = typeof options?.resistance === "number" ? options.resistance : null;
  const nearSupport = support !== null && isNearLevel(price, support, srTolerance);
  const nearResistance = resistance !== null && isNearLevel(price, resistance, srTolerance);
  const bullishRejection = !!lastCandle && (lastCandle.lowerWick > lastCandle.body * 1.1 || (prevCandle ? prevCandle.low < (support ?? -Infinity) + srTolerance && lastCandle.close > prevCandle.close : false));
  const bearishRejection = !!lastCandle && (lastCandle.upperWick > lastCandle.body * 1.1 || (prevCandle ? prevCandle.high > (resistance ?? Infinity) - srTolerance && lastCandle.close < prevCandle.close : false));
  const bullishExhaustion = bullishRejection || nearSupport;
  const bearishExhaustion = bearishRejection || nearResistance;
  evidences.push({ label: "%K", value: formatNum(last.k, 2) });
  evidences.push({ label: "%D", value: formatNum(last.d, 2) });
  if (prev) {
    evidences.push({ label: "%K anterior", value: formatNum(prev.k, 2) });
    evidences.push({ label: "%D anterior", value: formatNum(prev.d, 2) });
  }
  let bull = 0;
  let bear = 0;
  const inOversold = last.k < 20 || last.d < 20;
  const inOverbought = last.k > 80 || last.d > 80;
  const leavingOversold = prev ? (prev.k <= 20 || prev.d <= 20) && (last.k > prev.k && last.k > last.d) : false;
  const leavingOverbought = prev ? (prev.k >= 80 || prev.d >= 80) && (last.k < prev.k && last.k < last.d) : false;
  if (inOversold) {
    reasons.push("Estoc\xE1stico em regi\xE3o de sobrevenda (<20).");
    evidences.push({ label: "Zona", value: "Sobrevenda" });
  } else if (inOverbought) {
    reasons.push("Estoc\xE1stico em regi\xE3o de sobrecompra (>80).");
    evidences.push({ label: "Zona", value: "Sobrecompra" });
  } else {
    evidences.push({ label: "Zona", value: "Neutra" });
  }
  const crossBull = !!(prev && prev.k <= prev.d && last.k > last.d);
  const crossBear = !!(prev && prev.k >= prev.d && last.k < last.d);
  const crossZoneLabel = (k, d) => {
    if (k <= 20 || d <= 20) return "em_zona_sobrevenda";
    if (k >= 80 || d >= 80) return "em_zona_sobrecompra";
    return "fora_de_zona";
  };
  if (crossBull) {
    const zone = crossZoneLabel(last.k, last.d);
    evidences.push({ label: "Cruzamento", value: `Bullish ${zone === "fora_de_zona" ? "fora de zona" : zone === "em_zona_sobrevenda" ? "em zona de sobrevenda" : "em zona de sobrecompra"}` });
  } else if (crossBear) {
    const zone = crossZoneLabel(last.k, last.d);
    evidences.push({ label: "Cruzamento", value: `Bearish ${zone === "fora_de_zona" ? "fora de zona" : zone === "em_zona_sobrecompra" ? "em zona de sobrecompra" : "em zona de sobrevenda"}` });
  } else {
    evidences.push({ label: "Cruzamento", value: "Sem cruzamento" });
  }
  const callReversalContext = bullishExhaustion || nearSupport || bullishRejection;
  const putReversalContext = bearishExhaustion || nearResistance || bearishRejection;
  if (leavingOversold) {
    if (callReversalContext) {
      bull += 2;
      reasons.push("Estoc\xE1stico saindo da sobrevenda com contexto (S/R/rejei\xE7\xE3o/exaust\xE3o) \u2014 gatilho de CALL.");
    } else {
      bull += 0.6;
      reasons.push("Estoc\xE1stico saindo da sobrevenda, mas sem contexto de S/R/rejei\xE7\xE3o/exaust\xE3o \u2014 sinal reduzido (n\xE3o isolado).");
      missing.push("Confirma\xE7\xE3o de contexto para revers\xE3o de sobrevenda (suporte/rejei\xE7\xE3o/exaust\xE3o).");
    }
  }
  if (leavingOverbought) {
    if (putReversalContext) {
      bear += 2;
      reasons.push("Estoc\xE1stico saindo da sobrecompra com contexto (S/R/rejei\xE7\xE3o/exaust\xE3o) \u2014 gatilho de PUT.");
    } else {
      bear += 0.6;
      reasons.push("Estoc\xE1stico saindo da sobrecompra, mas sem contexto de S/R/rejei\xE7\xE3o/exaust\xE3o \u2014 sinal reduzido (n\xE3o isolado).");
      missing.push("Confirma\xE7\xE3o de contexto para revers\xE3o de sobrecompra (resist\xEAncia/rejei\xE7\xE3o/exaust\xE3o).");
    }
  }
  if (prev) {
    if (crossBull && last.k < 80) {
      const inZone = last.k <= 25 || last.d <= 25;
      const strongTrendAgainst = strongDowntrend && !callReversalContext;
      if (strongTrendAgainst) {
        bull += 0.2;
        reasons.push("Cruzamento bullish em tend\xEAncia de baixa forte sem contexto \u2014 ignorado como sinal principal.");
      } else {
        bull += inZone ? 1.2 : 0.7;
        reasons.push(inZone ? "Cruzamento bullish %K acima de %D em zona de sobrevenda (maior relev\xE2ncia)." : "Cruzamento bullish %K acima de %D fora de zona (relev\xE2ncia moderada).");
      }
    }
    if (crossBear && last.k > 20) {
      const inZone = last.k >= 75 || last.d >= 75;
      const strongTrendAgainst = strongUptrend && !putReversalContext;
      if (strongTrendAgainst) {
        bear += 0.2;
        reasons.push("Cruzamento bearish em tend\xEAncia de alta forte sem contexto \u2014 ignorado como sinal principal.");
      } else {
        bear += inZone ? 1.2 : 0.7;
        reasons.push(inZone ? "Cruzamento bearish %K abaixo de %D em zona de sobrecompra (maior relev\xE2ncia)." : "Cruzamento bearish %K abaixo de %D fora de zona (relev\xE2ncia moderada).");
      }
    }
    if (last.k > prev.k) {
      bull += 0.25;
      reasons.push("%K subindo.");
    }
    if (last.k < prev.k) {
      bear += 0.25;
      reasons.push("%K caindo.");
    }
  }
  if (!inOversold && !inOverbought) {
    if (last.k > last.d && last.k > 50) {
      bull += 0.4;
      reasons.push("Estoc\xE1stico acima de 50 com %K > %D (press\xE3o compradora).");
    }
    if (last.k < last.d && last.k < 50) {
      bear += 0.4;
      reasons.push("Estoc\xE1stico abaixo de 50 com %K < %D (press\xE3o vendedora).");
    }
  }
  if (last.k < 10 && prev && last.k > prev.k) {
    if (callReversalContext) {
      bull += 0.8;
      reasons.push("Rejei\xE7\xE3o extrema em sobrevenda profunda com contexto (revers\xE3o r\xE1pida poss\xEDvel).");
    } else {
      bull += 0.25;
      reasons.push("Rejei\xE7\xE3o extrema em sobrevenda profunda, mas sem contexto \u2014 peso reduzido.");
    }
  }
  if (last.k > 90 && prev && last.k < prev.k) {
    if (putReversalContext) {
      bear += 0.8;
      reasons.push("Rejei\xE7\xE3o extrema em sobrecompra profunda com contexto (revers\xE3o r\xE1pida poss\xEDvel).");
    } else {
      bear += 0.25;
      reasons.push("Rejei\xE7\xE3o extrema em sobrecompra profunda, mas sem contexto \u2014 peso reduzido.");
    }
  }
  if (strongUptrend) {
    if (bear > 0 && !putReversalContext) {
      reasons.push("Tend\xEAncia de alta forte: estoc\xE1stico sobrecomprado n\xE3o gera PUT sozinho sem S/R/rejei\xE7\xE3o/exaust\xE3o.");
      bear *= 0.25;
    } else if (bear > 0 && putReversalContext) {
      reasons.push("Tend\xEAncia de alta forte: sinal de PUT por estoc\xE1stico s\xF3 mantido com contexto e peso reduzido.");
      bear *= 0.6;
    }
    if (inOversold && callReversalContext) {
      bull += 0.4;
      reasons.push("Pullback em tend\xEAncia de alta com estoc\xE1stico sobrevenda + contexto: favorece continua\xE7\xE3o de CALL.");
    }
  }
  if (strongDowntrend) {
    if (bull > 0 && !callReversalContext) {
      reasons.push("Tend\xEAncia de baixa forte: estoc\xE1stico sobrevendido n\xE3o gera CALL sozinho sem S/R/rejei\xE7\xE3o/exaust\xE3o.");
      bull *= 0.25;
    } else if (bull > 0 && callReversalContext) {
      reasons.push("Tend\xEAncia de baixa forte: sinal de CALL por estoc\xE1stico s\xF3 mantido com contexto e peso reduzido.");
      bull *= 0.6;
    }
    if (inOverbought && putReversalContext) {
      bear += 0.4;
      reasons.push("Pullback em tend\xEAncia de baixa com estoc\xE1stico sobrecompra + contexto: favorece continua\xE7\xE3o de PUT.");
    }
  }
  let trendPenaltyFactor = 1;
  if (strongTrend) {
    trendPenaltyFactor = 0.75;
    reasons.push(`Tend\xEAncia forte detectada (ADX ${adx14 !== null ? formatNum(adx14, 1) : "N/D"}): peso do estoc\xE1stico reduzido.`);
  } else if (adx14 !== null && adx14 >= 28) {
    trendPenaltyFactor = 0.8;
    reasons.push(`ADX alto (${formatNum(adx14, 1)}): peso do estoc\xE1stico reduzido.`);
  }
  bull *= trendPenaltyFactor;
  bear *= trendPenaltyFactor;
  const diff = Math.abs(bull - bear);
  let direction = "WAIT";
  const threshold = strongTrend ? 0.8 : 0.6;
  if (diff < threshold) {
    direction = "WAIT";
    reasons.push("Estoc\xE1stico sem gatilho direcional claro.");
  } else if (bull > bear) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  if (strongUptrend && inOverbought && !putReversalContext && direction === "PUT") {
    direction = "WAIT";
    reasons.push("Prote\xE7\xE3o anti-sinal isolado: sobrecompra em tend\xEAncia de alta forte sem contexto n\xE3o gera PUT.");
  }
  if (strongDowntrend && inOversold && !callReversalContext && direction === "CALL") {
    direction = "WAIT";
    reasons.push("Prote\xE7\xE3o anti-sinal isolado: sobrevenda em tend\xEAncia de baixa forte sem contexto n\xE3o gera CALL.");
  }
  const dataQuality = clamp2(Math.round(candles.length >= 40 ? 95 : candles.length >= 20 ? 75 : 45), 0, 100);
  const technicalConfidence = clamp2(Math.round(44 + diff * 12 + (dataQuality - 50) * 0.1 - (strongTrend ? 6 : 0)), 0, 94);
  return {
    series,
    result: {
      id: "stochastic",
      name: "IA 10 \u2013 Estoc\xE1stico",
      role: "Estoc\xE1stico (14,3,3), cruzamentos e zonas extremas para entrada r\xE1pida",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        k: last.k,
        d: last.d,
        bull,
        bear,
        inOversold,
        inOverbought,
        crossBull,
        crossBear,
        crossZone: crossBull || crossBear ? crossZoneLabel(last.k, last.d) : null,
        trendDirection: trendDirection ?? null,
        strongTrend,
        strongUptrend,
        strongDowntrend,
        adx14,
        nearSupport,
        nearResistance,
        bullishRejection,
        bearishRejection,
        callReversalContext,
        putReversalContext,
        trendPenaltyFactor,
        usedContextGate: true
      }
    }
  };
}

// src/lib/engine/scalper.ts
function analyzeScalper(candles, context = {}) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  const mode = context.mode ?? "conservador";
  const minDiff = mode === "agressivo" ? 0.6 : 0.8;
  const minAlignedDiff = mode === "agressivo" ? 0.8 : 1;
  if (candles.length < 12) {
    return {
      result: {
        id: "scalper",
        name: "IA 11 \u2014 Scalper R\xE1pido",
        role: "Leitura r\xE1pida de micro-tend\xEAncia (EMA 9/21, RSI 7, momentum e candle atual) \u2014 apenas confirma setup alinhado",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: 20,
        evidences,
        missing: ["Poucos candles para an\xE1lise r\xE1pida."],
        justification: "Dados insuficientes para o m\xF3dulo scalper.",
        meta: { mode, isolated: true }
      }
    };
  }
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const prev2 = candles[candles.length - 3];
  const recent3 = candles.slice(-3);
  const recent5 = candles.slice(-5);
  const ema9 = ema(closes, 9);
  const ema21 = ema(closes, 21);
  const rsi7 = rsi(closes, 7);
  const bb = bollingerBands(closes, 20, 2);
  const e9 = lastValue(ema9);
  const e9Prev = prevValue(ema9, 1);
  const e21 = lastValue(ema21);
  const e21Prev = prevValue(ema21, 1);
  const r7 = lastValue(rsi7);
  const r7Prev = prevValue(rsi7, 1);
  const bbLast = bb[bb.length - 1] ?? null;
  const microSlope = linearRegressionSlope(closes, Math.min(8, closes.length));
  const roc3 = roc(closes, 3);
  const roc3Last = lastValue(roc3);
  const adx14 = lastValue(adx(highs, lows, closes, 14));
  const effWindow = closes.slice(-10);
  let pathSum = 0;
  for (let i = 1; i < effWindow.length; i++) pathSum += Math.abs(effWindow[i] - effWindow[i - 1]);
  const netMove = effWindow.length > 1 ? Math.abs(effWindow[effWindow.length - 1] - effWindow[0]) : 0;
  const localEfficiency = pathSum > 0 ? netMove / pathSum : 0;
  const efficiency = typeof context.efficiency === "number" ? context.efficiency : localEfficiency;
  const last6 = candles.slice(-6);
  let localAlternations = 0;
  for (let i = 1; i < last6.length; i++) {
    const a = last6[i - 1].color;
    const b = last6[i].color;
    if (a === "green" && b === "red" || a === "red" && b === "green") localAlternations++;
  }
  const alternations = typeof context.alternations === "number" ? context.alternations : localAlternations;
  const adxVal = typeof context.adx14 === "number" ? context.adx14 : adx14;
  const chopByEfficiency = efficiency < 0.2;
  const chopByAlternation = alternations >= 4;
  const chopByAdx = adxVal !== null ? adxVal < 18 : false;
  const isChoppy = context.regimeChopStrong === true || chopByEfficiency || chopByAlternation && chopByAdx || alternations >= 4 && chopByEfficiency;
  evidences.push({ label: "Modo scalper", value: mode.toUpperCase() });
  evidences.push({ label: "Efici\xEAncia direcional (10)", value: `${formatNum(efficiency * 100, 1)}%` });
  evidences.push({ label: "Altern\xE2ncia recente (6 candles)", value: String(alternations) });
  if (adxVal !== null) evidences.push({ label: "ADX 14 (contexto)", value: formatNum(adxVal, 2) });
  if (isChoppy) {
    reasons.push(`Scalper bloqueado em chop: efici\xEAncia ${formatNum(efficiency * 100, 1)}%, altern\xE2ncia ${alternations}${adxVal !== null ? `, ADX ${formatNum(adxVal, 1)}` : ""}.`);
  }
  let bull = 0;
  let bear = 0;
  if (e9 !== null && e21 !== null) {
    evidences.push({ label: "EMA 9", value: formatNum(e9, 4) });
    evidences.push({ label: "EMA 21", value: formatNum(e21, 4) });
    if (e9 > e21) {
      bull += 1;
      reasons.push("EMA 9 acima da EMA 21 (micro-tend\xEAncia de alta).");
    } else if (e9 < e21) {
      bear += 1;
      reasons.push("EMA 9 abaixo da EMA 21 (micro-tend\xEAncia de baixa).");
    }
    if (e9Prev !== null && e21Prev !== null) {
      if (e9Prev <= e21Prev && e9 > e21) {
        bull += 1.8;
        reasons.push("Cruzamento r\xE1pido bullish EMA 9 x EMA 21 (gatilho de CALL).");
      }
      if (e9Prev >= e21Prev && e9 < e21) {
        bear += 1.8;
        reasons.push("Cruzamento r\xE1pido bearish EMA 9 x EMA 21 (gatilho de PUT).");
      }
    }
    if (last.close > e9 && e9 > e21) {
      bull += 0.5;
      reasons.push("Pre\xE7o acima da EMA 9 em alinhamento comprador.");
    }
    if (last.close < e9 && e9 < e21) {
      bear += 0.5;
      reasons.push("Pre\xE7o abaixo da EMA 9 em alinhamento vendedor.");
    }
  } else {
    missing.push("EMA 9/21 indispon\xEDvel para leitura r\xE1pida.");
  }
  if (r7 !== null) {
    evidences.push({ label: "RSI 7", value: formatNum(r7, 2) });
    if (r7Prev !== null) {
      if (r7Prev < 35 && r7 > r7Prev) {
        bull += 1.4;
        reasons.push("RSI 7 saindo de zona baixa (recupera\xE7\xE3o r\xE1pida para CALL).");
      }
      if (r7Prev > 65 && r7 < r7Prev) {
        bear += 1.4;
        reasons.push("RSI 7 saindo de zona alta (queda r\xE1pida para PUT).");
      }
      if (r7 > r7Prev && r7 >= 45 && r7 <= 70) {
        bull += 0.4;
        reasons.push("RSI 7 subindo em zona favor\xE1vel.");
      }
      if (r7 < r7Prev && r7 <= 55 && r7 >= 30) {
        bear += 0.4;
        reasons.push("RSI 7 caindo em zona favor\xE1vel.");
      }
    }
    if (r7 > 75) {
      reasons.push("RSI 7 em sobrecompra extrema (cautela para CALL).");
      if (directionHint(r7, r7Prev) !== "up") bear += 0.3;
    }
    if (r7 < 25) {
      reasons.push("RSI 7 em sobrevenda extrema (cautela para PUT).");
      if (directionHint(r7, r7Prev) !== "down") bull += 0.3;
    }
  } else {
    missing.push("RSI 7 indispon\xEDvel.");
  }
  if (microSlope !== null) {
    evidences.push({ label: "Inclina\xE7\xE3o micro (8 candles)", value: formatNum(microSlope, 6) });
    if (microSlope > 4e-4) {
      bull += 0.7;
      reasons.push("Micro-tend\xEAncia inclinada para cima.");
    } else if (microSlope < -4e-4) {
      bear += 0.7;
      reasons.push("Micro-tend\xEAncia inclinada para baixo.");
    }
  }
  if (roc3Last !== null) {
    evidences.push({ label: "ROC 3", value: `${formatNum(roc3Last, 3)}%` });
    if (roc3Last > 0.05) {
      bull += 0.5;
      reasons.push("ROC(3) positivo (press\xE3o compradora recente).");
    }
    if (roc3Last < -0.05) {
      bear += 0.5;
      reasons.push("ROC(3) negativo (press\xE3o vendedora recente).");
    }
  }
  const lastBodyPct = last.range > 0 ? last.body / last.range : 0;
  evidences.push({ label: "\xDAltimo candle", value: `${last.color.toUpperCase()} corpo ${formatNum(lastBodyPct * 100, 1)}%` });
  if (last.color === "green" && lastBodyPct >= 0.55) {
    bull += 0.8;
    reasons.push("\xDAltimo candle verde de for\xE7a (corpo dominante).");
  }
  if (last.color === "red" && lastBodyPct >= 0.55) {
    bear += 0.8;
    reasons.push("\xDAltimo candle vermelho de for\xE7a (corpo dominante).");
  }
  if (last.color === "green" && last.lowerWick > last.body * 0.8) {
    bull += 0.5;
    reasons.push("Rejei\xE7\xE3o inferior no \xFAltimo candle (pavio comprador).");
  }
  if (last.color === "red" && last.upperWick > last.body * 0.8) {
    bear += 0.5;
    reasons.push("Rejei\xE7\xE3o superior no \xFAltimo candle (pavio vendedor).");
  }
  const green3 = recent3.filter((c) => c.color === "green").length;
  const red3 = recent3.filter((c) => c.color === "red").length;
  evidences.push({ label: "\xDAltimos 3 candles", value: `${green3} verdes / ${red3} vermelhos` });
  if (green3 >= 2 && last.color === "green") {
    bull += 0.6;
    reasons.push("Sequ\xEAncia recente favor\xE1vel a CALL (maioria verde).");
  }
  if (red3 >= 2 && last.color === "red") {
    bear += 0.6;
    reasons.push("Sequ\xEAncia recente favor\xE1vel a PUT (maioria vermelha).");
  }
  const green5 = recent5.filter((c) => c.color === "green").length;
  const red5 = recent5.filter((c) => c.color === "red").length;
  if (green5 >= 4) {
    bull += 0.4;
    reasons.push("Press\xE3o compradora dominante nos \xFAltimos 5 candles.");
  }
  if (red5 >= 4) {
    bear += 0.4;
    reasons.push("Press\xE3o vendedora dominante nos \xFAltimos 5 candles.");
  }
  if (bbLast) {
    const pb = bbLast.percentB;
    evidences.push({ label: "BB %B (r\xE1pido)", value: formatNum(pb, 3) });
    if (pb <= 0.15 && last.close > prev.close) {
      bull += 0.8;
      reasons.push("Pre\xE7o reagindo na regi\xE3o inferior da Bollinger (%B baixo) \u2014 oportunidade de CALL.");
    }
    if (pb >= 0.85 && last.close < prev.close) {
      bear += 0.8;
      reasons.push("Pre\xE7o reagindo na regi\xE3o superior da Bollinger (%B alto) \u2014 oportunidade de PUT.");
    }
  }
  if (prev2) {
    if (prev.color === "red" && last.color === "green" && last.close >= prev.open && last.open <= prev.close) {
      bull += 1;
      reasons.push("Engolfo de alta no candle atual/anterior (gatilho r\xE1pido).");
    }
    if (prev.color === "green" && last.color === "red" && last.close <= prev.open && last.open >= prev.close) {
      bear += 1;
      reasons.push("Engolfo de baixa no candle atual/anterior (gatilho r\xE1pido).");
    }
  }
  if (mode === "conservador") {
    const noisePenalty = (alternations >= 3 ? 0.15 : 0) + (efficiency < 0.35 ? 0.1 : 0);
    if (noisePenalty > 0) {
      bull = Math.max(0, bull - noisePenalty);
      bear = Math.max(0, bear - noisePenalty);
      reasons.push(`Modo conservador: penalidade de ru\xEDdo aplicada (${formatNum(noisePenalty, 2)}).`);
    }
  }
  const diff = Math.abs(bull - bear);
  let rawDirection = "WAIT";
  if (diff < minDiff) {
    rawDirection = "WAIT";
    reasons.push("Micro-sinal insuficiente para entrada r\xE1pida.");
  } else if (bull > bear) {
    rawDirection = "CALL";
  } else {
    rawDirection = "PUT";
  }
  const trendDir = context.trendDirection ?? "WAIT";
  const structureDir = context.structureDirection ?? "WAIT";
  const hasContext = context.trendDirection !== void 0 || context.structureDirection !== void 0 || context.regimeAvoid !== void 0 || context.regimeChopStrong !== void 0;
  const alignedByTrend = rawDirection !== "WAIT" && trendDir === rawDirection;
  const alignedByStructure = rawDirection !== "WAIT" && structureDir === rawDirection;
  const conflictingByTrend = rawDirection !== "WAIT" && trendDir !== "WAIT" && trendDir !== rawDirection;
  const conflictingByStructure = rawDirection !== "WAIT" && structureDir !== "WAIT" && structureDir !== rawDirection;
  const hasAlignment = alignedByTrend || alignedByStructure;
  const hasConflict = conflictingByTrend || conflictingByStructure;
  const regimeBad = context.regimeAvoid === true || context.regimeChopStrong === true;
  let direction = rawDirection;
  let blockedByIsolation = false;
  if (rawDirection !== "WAIT") {
    if (!hasContext) {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push("Scalper isolado sem contexto de tend\xEAncia/estrutura/regime: WAIT (n\xE3o decide sozinho).");
    } else if (regimeBad) {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push("Regime desfavor\xE1vel/chop: scalper n\xE3o confirma entrada.");
    } else if (isChoppy) {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push("Contexto de chop detectado: scalper retorna NEUTRAL.");
    } else if (!hasAlignment) {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push("Sem alinhamento com tend\xEAncia/estrutura: scalper n\xE3o confirma setup isolado.");
    } else if (hasConflict && mode === "conservador") {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push("Conflito com tend\xEAncia/estrutura em modo conservador: scalper aguarda.");
    } else if (diff < minAlignedDiff && mode === "conservador") {
      direction = "WAIT";
      blockedByIsolation = true;
      reasons.push(`Sinal r\xE1pido insuficiente para confirma\xE7\xE3o no modo conservador (diff ${formatNum(diff, 2)} < ${minAlignedDiff}).`);
    }
  }
  if (isChoppy && rawDirection !== "WAIT") {
    direction = "WAIT";
    blockedByIsolation = true;
  }
  const dataQuality = clamp2(Math.round(candles.length >= 40 ? 95 : candles.length >= 20 ? 75 : 50), 0, 100);
  const technicalConfidence = direction === "WAIT" ? clamp2(Math.round(35 + Math.min(diff, 1.2) * 8), 0, 55) : clamp2(Math.round(48 + diff * 10 + (dataQuality - 50) * 0.1), 0, 94);
  return {
    result: {
      id: "scalper",
      name: "IA 11 \u2014 Scalper R\xE1pido",
      role: "Detec\xE7\xE3o r\xE1pida de micro-sinal (EMA 9/21, RSI 7, ROC, sequ\xEAncia) \u2014 confirma apenas setup alinhado",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        bull,
        bear,
        ema9: e9,
        ema21: e21,
        rsi7: r7,
        microSlope,
        roc3: roc3Last,
        mode,
        rawDirection,
        alignedByTrend,
        alignedByStructure,
        hasAlignment,
        hasContext,
        regimeBad,
        isChoppy,
        efficiency,
        alternations,
        adx14: adxVal,
        blockedByIsolation
      }
    }
  };
}
function directionHint(curr, prev) {
  if (prev === null) return "flat";
  if (curr > prev + 0.2) return "up";
  if (curr < prev - 0.2) return "down";
  return "flat";
}

// src/lib/engine/masterDecision.ts
function analyzeMasterDecision(candles, context = {}) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  if (candles.length < 15) {
    return {
      expirationMinutes: null,
      expirationAlt: null,
      signalSpeed: "LENTO",
      opportunityScore: 0,
      result: {
        id: "master",
        name: "IA 12 \u2014 Master Decision (Resumo de Contexto)",
        role: "IA mestre de resumo/contexto (n\xE3o decide sozinha; o Consenso \xE9 a decis\xE3o final)",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: 20,
        evidences,
        missing: ["Poucos candles para resumo mestre."],
        justification: "Dados insuficientes para o motor mestre.",
        meta: { roleType: "context_summary", opportunityLabel: "Qualidade do setup (n\xE3o \xE9 probabilidade de acerto)" }
      }
    };
  }
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const ema9 = ema(closes, 9);
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const e9 = lastValue(ema9);
  const e20 = lastValue(ema20);
  const e50 = lastValue(ema50);
  const rsi14 = rsi(closes, 14);
  const r7series = rsi(closes, 7);
  const r14 = lastValue(rsi14);
  const r14p = prevValue(rsi14, 1);
  const r7 = lastValue(r7series);
  const r7p = prevValue(r7series, 1);
  const macdSeries = macd(closes, 12, 26, 9);
  const m = macdSeries[macdSeries.length - 1] ?? null;
  const mp = macdSeries[macdSeries.length - 2] ?? null;
  const stoch = stochastic(highs, lows, closes, 14, 3, 3);
  const st = stoch[stoch.length - 1] ?? null;
  const stp = stoch[stoch.length - 2] ?? null;
  const bb = bollingerBands(closes, 20, 2);
  const bbLast = bb[bb.length - 1] ?? null;
  const atr14 = lastValue(atr(highs, lows, closes, 14));
  const adx14 = lastValue(adx(highs, lows, closes, 14));
  const slope8 = linearRegressionSlope(closes, Math.min(8, closes.length));
  const slope20 = linearRegressionSlope(closes, Math.min(20, closes.length));
  let bull = 0;
  let bear = 0;
  const tags = [];
  if (e9 !== null && e20 !== null && e50 !== null) {
    if (e9 > e20 && e20 > e50) {
      bull += 1.5;
      tags.push("tend\xEAncia alta alinhada (EMA9>20>50)");
    } else if (e9 < e20 && e20 < e50) {
      bear += 1.5;
      tags.push("tend\xEAncia baixa alinhada (EMA9<20<50)");
    } else if (e9 > e20) {
      bull += 0.5;
      tags.push("micro-alta EMA9>20");
    } else if (e9 < e20) {
      bear += 0.5;
      tags.push("micro-baixa EMA9<20");
    }
    evidences.push({ label: "Alinhamento EMAs", value: e9 > e20 && e20 > e50 ? "Alta" : e9 < e20 && e20 < e50 ? "Baixa" : "Misto" });
  } else {
    missing.push("EMAs insuficientes para alinhamento completo.");
  }
  if (e20 !== null) {
    if (last.close > e20) bull += 0.4;
    else bear += 0.4;
  }
  if (slope8 !== null) {
    if (slope8 > 3e-4) {
      bull += 0.6;
      reasons.push("Inclina\xE7\xE3o curta para cima.");
    } else if (slope8 < -3e-4) {
      bear += 0.6;
      reasons.push("Inclina\xE7\xE3o curta para baixo.");
    }
  }
  if (slope20 !== null) {
    if (slope20 > 4e-4) {
      bull += 0.4;
    } else if (slope20 < -4e-4) {
      bear += 0.4;
    }
  }
  if (r14 !== null) {
    evidences.push({ label: "RSI 14", value: formatNum(r14, 2) });
    if (r14p !== null) {
      if (r14p <= 35 && r14 > r14p) {
        bull += 1.2;
        reasons.push("RSI 14 recuperando de zona baixa.");
        tags.push("RSI recuperando");
      }
      if (r14p >= 65 && r14 < r14p) {
        bear += 1.2;
        reasons.push("RSI 14 caindo de zona alta.");
        tags.push("RSI rejeitando");
      }
    }
    if (r14 >= 50 && r14 <= 70) {
      bull += 0.3;
    }
    if (r14 <= 50 && r14 >= 30) {
      bear += 0.3;
    }
  }
  if (r7 !== null && r7p !== null) {
    if (r7 > r7p && r7 < 75) {
      bull += 0.4;
    }
    if (r7 < r7p && r7 > 25) {
      bear += 0.4;
    }
  }
  if (m) {
    evidences.push({ label: "MACD histograma", value: formatNum(m.histogram, 5) });
    if (m.histogram > 0) bull += 0.5;
    else bear += 0.5;
    if (mp) {
      if (mp.histogram <= 0 && m.histogram > 0) {
        bull += 1.4;
        reasons.push("Cruzamento MACD bullish.");
        tags.push("MACD cruzou pra cima");
      }
      if (mp.histogram >= 0 && m.histogram < 0) {
        bear += 1.4;
        reasons.push("Cruzamento MACD bearish.");
        tags.push("MACD cruzou pra baixo");
      }
      if (m.histogram > mp.histogram) bull += 0.3;
      if (m.histogram < mp.histogram) bear += 0.3;
    }
  } else {
    missing.push("MACD indispon\xEDvel.");
  }
  if (st) {
    evidences.push({ label: "Estoc\xE1stico %K/%D", value: `${formatNum(st.k, 1)} / ${formatNum(st.d, 1)}` });
    if (stp) {
      if (stp.k <= stp.d && st.k > st.d && st.k < 85) {
        bull += 1;
        reasons.push("Cruzamento estoc\xE1stico bullish.");
        tags.push("stoch cruzou pra cima");
      }
      if (stp.k >= stp.d && st.k < st.d && st.k > 15) {
        bear += 1;
        reasons.push("Cruzamento estoc\xE1stico bearish.");
        tags.push("stoch cruzou pra baixo");
      }
    }
    if (st.k < 20 && st.k > (stp?.k ?? st.k - 1)) {
      bull += 0.6;
      reasons.push("Estoc\xE1stico saindo de sobrevenda.");
    }
    if (st.k > 80 && st.k < (stp?.k ?? st.k + 1)) {
      bear += 0.6;
      reasons.push("Estoc\xE1stico saindo de sobrecompra.");
    }
  } else {
    missing.push("Estoc\xE1stico indispon\xEDvel.");
  }
  if (bbLast) {
    evidences.push({ label: "BB %B", value: formatNum(bbLast.percentB, 3) });
    if (bbLast.percentB <= 0.15 && last.close > prev.close) {
      bull += 0.9;
      reasons.push("Rea\xE7\xE3o na banda inferior de Bollinger.");
      tags.push("rea\xE7\xE3o banda inferior");
    }
    if (bbLast.percentB >= 0.85 && last.close < prev.close) {
      bear += 0.9;
      reasons.push("Rejei\xE7\xE3o na banda superior de Bollinger.");
      tags.push("rejei\xE7\xE3o banda superior");
    }
    if (bbLast.percentB > 0.55 && bbLast.percentB < 0.95 && last.close > prev.close) bull += 0.2;
    if (bbLast.percentB < 0.45 && bbLast.percentB > 0.05 && last.close < prev.close) bear += 0.2;
  }
  const lastBodyPct = last.range > 0 ? last.body / last.range : 0;
  if (last.color === "green" && lastBodyPct > 0.55) {
    bull += 0.7;
    reasons.push("Candle atual verde de for\xE7a.");
  }
  if (last.color === "red" && lastBodyPct > 0.55) {
    bear += 0.7;
    reasons.push("Candle atual vermelho de for\xE7a.");
  }
  if (prev.color === "red" && last.color === "green" && last.close >= prev.open) {
    bull += 0.9;
    reasons.push("Engolfo de alta recente.");
    tags.push("engolfo alta");
  }
  if (prev.color === "green" && last.color === "red" && last.close <= prev.open) {
    bear += 0.9;
    reasons.push("Engolfo de baixa recente.");
    tags.push("engolfo baixa");
  }
  if (last.lowerWick > last.body * 1.5 && last.close > last.open) {
    bull += 0.5;
    reasons.push("Rejei\xE7\xE3o inferior no candle atual.");
  }
  if (last.upperWick > last.body * 1.5 && last.close < last.open) {
    bear += 0.5;
    reasons.push("Rejei\xE7\xE3o superior no candle atual.");
  }
  const last3 = candles.slice(-3);
  const green3 = last3.filter((c) => c.color === "green").length;
  const red3 = last3.filter((c) => c.color === "red").length;
  if (green3 >= 2 && last.close > candles[candles.length - 3].close) {
    bull += 0.5;
    reasons.push("Sequ\xEAncia de 3 candles favorece alta.");
  }
  if (red3 >= 2 && last.close < candles[candles.length - 3].close) {
    bear += 0.5;
    reasons.push("Sequ\xEAncia de 3 candles favorece baixa.");
  }
  if (green3 === 3) {
    bull += 0.3;
    tags.push("3 candles verdes");
  }
  if (red3 === 3) {
    bear += 0.3;
    tags.push("3 candles vermelhos");
  }
  let regimeLabel = "Indefinido";
  if (adx14 !== null) {
    evidences.push({ label: "ADX 14", value: formatNum(adx14, 2) });
    if (adx14 >= 25) {
      reasons.push(`ADX ${formatNum(adx14, 1)} indica tend\xEAncia com for\xE7a.`);
      regimeLabel = "Tend\xEAncia";
    } else if (adx14 < 18) {
      reasons.push(`ADX ${formatNum(adx14, 1)} indica mercado lateral/fraco.`);
      regimeLabel = "Lateral";
    } else {
      regimeLabel = "Transi\xE7\xE3o";
    }
  }
  const atrPct = atr14 !== null ? atr14 / Math.max(Math.abs(last.close), 1e-4) * 100 : null;
  if (atr14 !== null) {
    evidences.push({ label: "ATR 14 (%)", value: `${formatNum(atrPct ?? 0, 3)}%` });
  }
  if (last.color === "green" && prev.color === "green" && last.close > prev.close) {
    bull += 0.5;
    reasons.push("Continuidade de 2 candles verdes com fechamento ascendente favorece pr\xF3ximo candle de alta.");
  }
  if (last.color === "red" && prev.color === "red" && last.close < prev.close) {
    bear += 0.5;
    reasons.push("Continuidade de 2 candles vermelhos com fechamento descendente favorece pr\xF3ximo candle de baixa.");
  }
  if (r7 !== null && r7p !== null && r14 !== null && r14p !== null) {
    if (r7 > r7p && r14 >= r14p && r7 > 50) {
      bull += 0.3;
      reasons.push("RSI 7/14 em acelera\xE7\xE3o conjunta para cima (vi\xE9s do pr\xF3ximo candle: CALL).");
    }
    if (r7 < r7p && r14 <= r14p && r7 < 50) {
      bear += 0.3;
      reasons.push("RSI 7/14 em acelera\xE7\xE3o conjunta para baixo (vi\xE9s do pr\xF3ximo candle: PUT).");
    }
  }
  const total = bull + bear;
  const diff = Math.abs(bull - bear);
  const dominance = total > 0 ? diff / total : 0;
  let direction = "WAIT";
  if (diff < 0.8) {
    direction = "WAIT";
    reasons.push("Conflu\xEAncia insuficiente para sinal mestre.");
  } else if (bull > bear) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  const rawOpportunity = 28 + diff * 7 + dominance * 18 + tags.length * 2;
  let opportunityScore = clamp2(Math.round(rawOpportunity), 0, 95);
  const dataPartial = context.dataPartial === true || context.qualityScore !== void 0 && context.qualityScore < 45;
  const regimeBad = context.regimeAvoid === true || context.regimeChopStrong === true || regimeLabel === "Lateral";
  const conflictStructural = context.conflictStructural === true;
  let opportunityCap = 88;
  if (dataPartial) opportunityCap = Math.min(opportunityCap, 50);
  if (regimeBad) opportunityCap = Math.min(opportunityCap, 48);
  if (conflictStructural) opportunityCap = Math.min(opportunityCap, 45);
  if (direction === "WAIT") opportunityCap = Math.min(opportunityCap, 50);
  opportunityScore = Math.min(opportunityScore, opportunityCap);
  if (opportunityCap < 88) {
    reasons.push(`Score heuristico limitado por contexto (cap ${opportunityCap}; regime=${regimeBad ? "desfavoravel" : "ok"}, conflito=${conflictStructural ? "sim" : "nao"}, dados=${dataPartial ? "parciais" : "ok"}).`);
  }
  let signalSpeed = "MODERADO";
  const hasFastTrigger = tags.some((t) => /cruzou|engolfo|reação banda|rejeição banda|RSI recuperando|RSI rejeitando/.test(t));
  if (hasFastTrigger && diff >= 2 && !regimeBad) signalSpeed = "RAPIDO";
  else if (diff < 1.5 || regimeBad) signalSpeed = "LENTO";
  let expirationMinutes = null;
  let expirationAlt = null;
  const strongSignal = diff >= 2.5 && dominance >= 0.35;
  const mediumSignal = diff >= 1.2;
  const tf = context.timeframe ?? "UNKNOWN";
  const tfLabel = tf === "UNKNOWN" ? "TF desconhecido" : tf;
  evidences.push({ label: "Timeframe (contexto)", value: tfLabel });
  evidences.push({ label: "Regime (contexto)", value: context.regimeLabel ?? regimeLabel });
  evidences.push({ label: "ATR % (evid\xEAncia)", value: atrPct !== null ? `${formatNum(atrPct, 3)}%` : "N/D" });
  if (direction !== "WAIT") {
    if (tf === "UNKNOWN") {
      expirationMinutes = null;
      if (strongSignal && !regimeBad) {
        expirationAlt = "curta (1-2 min) | m\xE9dia (3-5 min) \u2014 confirmar timeframe antes de operar";
        reasons.push("Expira\xE7\xE3o sugerida em faixa (TF desconhecido): curta/m\xE9dia conforme confirma\xE7\xE3o.");
      } else {
        expirationAlt = "curta/m\xE9dia (1-5 min) \u2014 aguardar confirma\xE7\xE3o e validar timeframe";
        reasons.push("Expira\xE7\xE3o sugerida em faixa curta/m\xE9dia (TF desconhecido/sinal moderado).");
      }
    } else {
      const base = tf === "M1" ? 1 : 5;
      const atrHigh = (atrPct ?? 0) >= 0.08;
      if (strongSignal && signalSpeed === "RAPIDO" && !regimeBad && atrHigh) {
        expirationMinutes = base;
        expirationAlt = tf === "M1" ? "2 minutos (conservadora)" : "3 minutos (agressiva)";
        reasons.push(`Expira\xE7\xE3o sugerida: ${base} min (TF ${tf}, sinal forte, ATR suficiente, regime ok).`);
      } else if (strongSignal && !regimeBad) {
        expirationMinutes = tf === "M1" ? 2 : 5;
        expirationAlt = tf === "M1" ? "1 minuto (agressiva) / 5 minutos (conservadora)" : "3 minutos (agressiva) / 10 minutos (conservadora)";
        reasons.push(`Expira\xE7\xE3o sugerida: ${expirationMinutes} min (TF ${tf}, sinal forte, volatilidade/regime moderados).`);
      } else if (mediumSignal) {
        expirationMinutes = tf === "M1" ? 3 : 5;
        expirationAlt = "Aguardar confirma\xE7\xE3o adicional";
        reasons.push(`Expira\xE7\xE3o sugerida: ${expirationMinutes} min (TF ${tf}, sinal moderado).`);
      } else {
        expirationMinutes = tf === "M1" ? 5 : 5;
        expirationAlt = "Aguardar confirma\xE7\xE3o";
        reasons.push(`Expira\xE7\xE3o sugerida: ${expirationMinutes} min (TF ${tf}, sinal fraco; priorizar confirma\xE7\xE3o).`);
      }
    }
  }
  evidences.push({ label: "Pontua\xE7\xE3o CALL", value: formatNum(bull, 2) });
  evidences.push({ label: "Pontua\xE7\xE3o PUT", value: formatNum(bear, 2) });
  evidences.push({ label: "Oportunidade (heur\xEDstica)", value: `${opportunityScore}/100 (n\xE3o \xE9 probabilidade de acerto)` });
  evidences.push({ label: "Velocidade", value: signalSpeed });
  evidences.push({ label: "Tags de conflu\xEAncia", value: tags.length > 0 ? tags.slice(0, 6).join(", ") : "nenhuma" });
  if (expirationAlt) evidences.push({ label: "Expira\xE7\xE3o (faixa/alternativa)", value: expirationAlt });
  const dataQuality = clamp2(Math.round(candles.length >= 60 ? 96 : candles.length >= 30 ? 78 : 55) - missing.length * 6, 0, 100);
  const technicalConfidence = clamp2(Math.round(48 + diff * 9 + dominance * 15 + (dataQuality - 50) * 0.1), 0, 96);
  return {
    expirationMinutes,
    expirationAlt,
    signalSpeed,
    opportunityScore,
    result: {
      id: "master",
      name: "IA 12 \u2014 Master Decision (Resumo de Contexto)",
      role: "IA mestre de resumo/contexto (n\xE3o decide sozinha; o Consenso \xE9 a decis\xE3o final)",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        bull,
        bear,
        diff,
        dominance,
        regimeLabel,
        tags,
        adx14,
        atr14,
        atrPct,
        slope8,
        slope20,
        expirationMinutes,
        expirationAlt,
        signalSpeed,
        opportunityScore,
        opportunityCap,
        opportunityLabel: "Qualidade do setup (n\xE3o \xE9 probabilidade de acerto)",
        roleType: "context_summary",
        timeframe: tf,
        blockedByRegime: regimeBad,
        blockedByConflict: conflictStructural,
        blockedByData: dataPartial
      }
    }
  };
}

// src/lib/engine/advancedMomentum.ts
function analyzeAdvancedMomentum(candles) {
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const closes = candles.map((c) => c.close);
  const cciSeries = cci(highs, lows, closes, 20);
  const wrSeries = williamsR(highs, lows, closes, 14);
  const vwapSeries = vwapProxy(highs, lows, closes, 20);
  const roc5 = roc(closes, 5);
  const cciLast = lastValue(cciSeries);
  const cciPrev = prevValue(cciSeries, 1);
  const wrLast = lastValue(wrSeries);
  const wrPrev = prevValue(wrSeries, 1);
  const vwapLast = lastValue(vwapSeries);
  const vwapPrev = prevValue(vwapSeries, 1);
  const rocLast = lastValue(roc5);
  const rocPrev = prevValue(roc5, 1);
  const price = closes[closes.length - 1];
  const evidences = [];
  const missing = [];
  const reasons = [];
  let bull = 0;
  let bear = 0;
  let momFamilyBull = 0;
  let momFamilyBear = 0;
  const MOM_FAMILY_CAP = 2.5;
  if (cciLast == null) missing.push("CCI(20) indispon\xEDvel.");
  else {
    evidences.push({ label: "CCI (20)", value: formatNum(cciLast, 2) });
    if (cciLast > 100) {
      momFamilyBull += 0.8;
      reasons.push("CCI acima de +100 (for\xE7a compradora).");
    }
    if (cciLast < -100) {
      momFamilyBear += 0.8;
      reasons.push("CCI abaixo de -100 (for\xE7a vendedora).");
    }
    if (cciPrev != null) {
      if (cciPrev <= -100 && cciLast > cciPrev) {
        momFamilyBull += 1;
        reasons.push("CCI saindo de zona vendida extrema.");
      }
      if (cciPrev >= 100 && cciLast < cciPrev) {
        momFamilyBear += 1;
        reasons.push("CCI saindo de zona comprada extrema.");
      }
      if (cciPrev <= 0 && cciLast > 0) {
        momFamilyBull += 0.6;
        reasons.push("CCI cruzou acima de zero.");
      }
      if (cciPrev >= 0 && cciLast < 0) {
        momFamilyBear += 0.6;
        reasons.push("CCI cruzou abaixo de zero.");
      }
    }
  }
  if (wrLast == null) missing.push("Williams %R indispon\xEDvel.");
  else {
    evidences.push({ label: "Williams %R (14)", value: formatNum(wrLast, 2) });
    if (wrLast < -80) {
      momFamilyBull += 0.5;
      reasons.push("Williams %R em sobrevenda (potencial rea\xE7\xE3o).");
    }
    if (wrLast > -20) {
      momFamilyBear += 0.5;
      reasons.push("Williams %R em sobrecompra (potencial rea\xE7\xE3o).");
    }
    if (wrPrev != null) {
      if (wrPrev <= -80 && wrLast > wrPrev) {
        momFamilyBull += 0.8;
        reasons.push("Williams %R saindo de sobrevenda.");
      }
      if (wrPrev >= -20 && wrLast < wrPrev) {
        momFamilyBear += 0.8;
        reasons.push("Williams %R saindo de sobrecompra.");
      }
    }
  }
  if (rocLast == null) missing.push("ROC(5) indispon\xEDvel.");
  else {
    evidences.push({ label: "ROC (5)", value: `${formatNum(rocLast, 3)}%` });
    if (rocLast > 0.05) {
      momFamilyBull += 0.4;
      reasons.push("ROC positivo (momentum de alta).");
    }
    if (rocLast < -0.05) {
      momFamilyBear += 0.4;
      reasons.push("ROC negativo (momentum de baixa).");
    }
    if (rocPrev != null) {
      if (rocLast > rocPrev) momFamilyBull += 0.15;
      if (rocLast < rocPrev) momFamilyBear += 0.15;
    }
  }
  const famBullApplied = clamp2(momFamilyBull, 0, MOM_FAMILY_CAP);
  const famBearApplied = clamp2(momFamilyBear, 0, MOM_FAMILY_CAP);
  bull += famBullApplied;
  bear += famBearApplied;
  evidences.push({
    label: "Fam\xEDlia momentum (CCI/W%R/ROC)",
    value: `\u2191${formatNum(famBullApplied, 2)} / \u2193${formatNum(famBearApplied, 2)} (cap ${MOM_FAMILY_CAP})`,
    detail: `Bruto \u2191${formatNum(momFamilyBull, 2)} \u2193${formatNum(momFamilyBear, 2)} \u2014 teto aplicado para evitar redund\xE2ncia.`
  });
  let vwapBull = 0;
  let vwapBear = 0;
  const VWAP_PROXY_CAP = 0.35;
  if (vwapLast == null || price == null) {
    missing.push("VWAP proxy indispon\xEDvel.");
  } else {
    evidences.push({ label: "VWAP proxy (20, sem volume real)", value: formatNum(vwapLast, 5) });
    evidences.push({ label: "Pre\xE7o vs VWAP proxy", value: price >= vwapLast ? "Acima (proxy)" : "Abaixo (proxy)" });
    if (price > vwapLast) {
      vwapBull += 0.25;
      reasons.push("Pre\xE7o acima do VWAP proxy (sinal fraco, sem volume real).");
    } else {
      vwapBear += 0.25;
      reasons.push("Pre\xE7o abaixo do VWAP proxy (sinal fraco, sem volume real).");
    }
    if (vwapPrev != null) {
      if (vwapLast > vwapPrev) vwapBull += 0.1;
      else if (vwapLast < vwapPrev) vwapBear += 0.1;
    }
    vwapBull = clamp2(vwapBull, 0, VWAP_PROXY_CAP);
    vwapBear = clamp2(vwapBear, 0, VWAP_PROXY_CAP);
    bull += vwapBull;
    bear += vwapBear;
    evidences.push({
      label: "Peso VWAP proxy (limitado)",
      value: `\u2191${formatNum(vwapBull, 2)} / \u2193${formatNum(vwapBear, 2)} (cap ${VWAP_PROXY_CAP})`,
      detail: "VWAP sem volume real da corretora; n\xE3o recebe peso alto."
    });
  }
  const diff = Math.abs(bull - bear);
  let direction = "WAIT";
  if (diff < 0.7) {
    direction = "WAIT";
    reasons.push("Momentum avan\xE7ado sem vantagem clara.");
  } else if (bull > bear) direction = "CALL";
  else direction = "PUT";
  const dataQuality = clamp2(Math.round(candles.length >= 60 ? 95 : candles.length >= 30 ? 75 : 45) - missing.length * 8, 0, 100);
  const technicalConfidence = clamp2(Math.round(45 + diff * 11 + (dataQuality - 50) * 0.1), 0, 94);
  return {
    result: {
      id: "advancedMomentum",
      name: "IA 13 \u2014 Momentum Avan\xE7ado",
      role: "CCI, Williams %R, ROC (fam\xEDlia momentum) + VWAP proxy (peso limitado, sem volume real)",
      status: missing.length >= 3 ? "blocked" : "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: {
        cci: cciLast,
        williamsR: wrLast,
        vwap: vwapLast,
        vwapProxy: vwapLast,
        vwapIsProxy: true,
        roc5: rocLast,
        bull,
        bear,
        familyMomentum: {
          rawBull: momFamilyBull,
          rawBear: momFamilyBear,
          appliedBull: famBullApplied,
          appliedBear: famBearApplied,
          cap: MOM_FAMILY_CAP
        },
        vwapContribution: { bull: vwapBull, bear: vwapBear, cap: VWAP_PROXY_CAP, proxy: true }
      }
    }
  };
}

// src/lib/engine/volumeFlow.ts
function std(values) {
  if (values.length < 2) return 0;
  const mean2 = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean2) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}
function analyzeVolumeFlow(candles, options) {
  const closes = candles.map((c) => c.close);
  const ranges = candles.map((c) => c.range);
  const evidences = [];
  const missing = [];
  const reasons = [];
  let bull = 0;
  let bear = 0;
  if (candles.length < 10) {
    return {
      result: {
        id: "volumeFlow",
        name: "IA 14 \u2013 Fluxo por Range (proxy)",
        role: "Press\xE3o compradora/vendedora por range, corpo, pavios e OBV (proxy por range)",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: 20,
        evidences,
        missing: ["Poucos candles para fluxo."],
        justification: "Dados insuficientes."
      }
    };
  }
  const last = candles[candles.length - 1];
  const recent5 = candles.slice(-5);
  const recent10 = candles.slice(-10);
  const realVolumes = Array.isArray(options?.realVolumes) && options.realVolumes.length === candles.length ? options.realVolumes.map((v) => Number.isFinite(v) && v >= 0 ? v : 0) : null;
  const source = realVolumes ? "real" : "proxy";
  const sourceLabel = source === "real" ? "Volume da fonte" : "Proxy por range";
  evidences.push({ label: "Fonte do fluxo", value: sourceLabel });
  if (source === "proxy") {
    reasons.push("Fluxo estimado por range/corpo dos candles (proxy). Sem tick volume da corretora.");
  } else {
    reasons.push("Fluxo calculado com volume fornecido pela fonte de dados.");
  }
  const volumes = realVolumes ?? ranges;
  const avgRange2 = recent10.reduce((a, c) => a + c.range, 0) / recent10.length || 1e-4;
  const recentRanges = recent10.map((c) => c.range);
  const rangeMean = recentRanges.reduce((a, b) => a + b, 0) / Math.max(1, recentRanges.length);
  const rangeStd = std(recentRanges);
  const rangeCv = rangeMean > 0 ? rangeStd / rangeMean : 0;
  const avgBody = recent10.reduce((a, c) => a + c.body, 0) / recent10.length;
  const bodyRatio = avgBody / avgRange2;
  const bodyStd = std(recent10.map((c) => c.body));
  const bodyCv = avgBody > 0 ? bodyStd / avgBody : 0;
  const uniformRanges = rangeCv < 0.12;
  const uniformBodies = bodyCv < 0.2;
  const inconclusiveProxy = source === "proxy" && (uniformRanges && uniformBodies || rangeMean <= 1e-6);
  evidences.push({ label: "Uniformidade range (CV)", value: formatNum(rangeCv, 3) });
  evidences.push({ label: "Uniformidade corpo (CV)", value: formatNum(bodyCv, 3) });
  if (inconclusiveProxy) {
    reasons.push("Proxy inconclusivo: candles com range/corpo muito uniformes (sem evid\xEAncia confi\xE1vel de fluxo).");
    evidences.push({ label: "Proxy inconclusivo", value: "Sim" });
  } else {
    evidences.push({ label: "Proxy inconclusivo", value: "N\xE3o" });
  }
  const recentVol5 = candles.slice(-5).map((c, i) => {
    const idx = candles.length - 5 + i;
    return Math.max(1e-4, volumes[idx] ?? c.range);
  });
  const greenVol = recent5.reduce((acc, c, i) => acc + (c.color === "green" ? recentVol5[i] : 0), 0);
  const redVol = recent5.reduce((acc, c, i) => acc + (c.color === "red" ? recentVol5[i] : 0), 0);
  const totalVol = greenVol + redVol || 1e-4;
  const buyPressure = greenVol / totalVol;
  const sellPressure = redVol / totalVol;
  evidences.push({ label: "Press\xE3o compra (5 candles)", value: `${formatNum(buyPressure * 100, 1)}%` });
  evidences.push({ label: "Press\xE3o venda (5 candles)", value: `${formatNum(sellPressure * 100, 1)}%` });
  if (!inconclusiveProxy) {
    if (buyPressure >= 0.62) {
      bull += 1.2;
      reasons.push("Press\xE3o compradora dominante nos \xFAltimos candles.");
    }
    if (sellPressure >= 0.62) {
      bear += 1.2;
      reasons.push("Press\xE3o vendedora dominante nos \xFAltimos candles.");
    }
  }
  evidences.push({ label: "Body/Range m\xE9dio (10)", value: `${formatNum(bodyRatio * 100, 1)}%` });
  if (bodyRatio > 0.55) reasons.push("Corpos dominantes (mercado direcional).");
  else reasons.push("Muitos pavios/indecis\xE3o (mercado cauteloso).");
  if (last.color === "green" && last.body > avgBody * 1.1) {
    bull += 0.8;
    reasons.push("\xDAltimo candle verde com corpo acima da m\xE9dia (agress\xE3o compradora).");
  }
  if (last.color === "red" && last.body > avgBody * 1.1) {
    bear += 0.8;
    reasons.push("\xDAltimo candle vermelho com corpo acima da m\xE9dia (agress\xE3o vendedora).");
  }
  let absorptionNote = null;
  let absorptionDir = null;
  if (last.lowerWick > last.body * 1.3 && last.upperWick < last.lowerWick * 0.7) {
    absorptionDir = "bull";
    absorptionNote = "Poss\xEDvel absor\xE7\xE3o/exaust\xE3o vendedora (pavio inferior longo) \u2014 evid\xEAncia secund\xE1ria.";
  }
  if (last.upperWick > last.body * 1.3 && last.lowerWick < last.upperWick * 0.7) {
    absorptionDir = "bear";
    absorptionNote = "Poss\xEDvel absor\xE7\xE3o/exaust\xE3o compradora (pavio superior longo) \u2014 evid\xEAncia secund\xE1ria.";
  }
  if (absorptionNote && absorptionDir) {
    evidences.push({ label: "Absor\xE7\xE3o/Exaust\xE3o (proxy)", value: absorptionDir === "bull" ? "Compra (secund\xE1ria)" : "Venda (secund\xE1ria)" });
    reasons.push(absorptionNote);
    const hasPrimarySupport = absorptionDir === "bull" ? bull > 0 || buyPressure >= 0.55 : bear > 0 || sellPressure >= 0.55;
    if (hasPrimarySupport && !inconclusiveProxy) {
      if (absorptionDir === "bull") bull += 0.35;
      else bear += 0.35;
      reasons.push("Absor\xE7\xE3o/exaust\xE3o considerada apenas como confirma\xE7\xE3o secund\xE1ria (n\xE3o isolada).");
    } else {
      reasons.push("Sinal de absor\xE7\xE3o/exaust\xE3o ignorado para dire\xE7\xE3o (sem suporte prim\xE1rio / proxy inconclusivo).");
    }
  }
  const obv = obvProxy(closes, volumes);
  const obvLast = lastValue(obv);
  const obvPrev = prevValue(obv, 1);
  const obvEma = ema(obv.map((v) => v ?? 0), 10);
  const obvEmaLast = lastValue(obvEma);
  if (obvLast != null && obvEmaLast != null) {
    evidences.push({ label: source === "real" ? "OBV (real)" : "OBV (proxy)", value: formatNum(obvLast, 4) });
    if (!inconclusiveProxy) {
      if (obvLast > obvEmaLast) {
        bull += 0.6;
        reasons.push(`${source === "real" ? "OBV" : "OBV (proxy)"} acima da m\xE9dia (fluxo comprador).`);
      } else {
        bear += 0.6;
        reasons.push(`${source === "real" ? "OBV" : "OBV (proxy)"} abaixo da m\xE9dia (fluxo vendedor).`);
      }
      if (obvPrev != null) {
        if (obvLast > obvPrev) bull += 0.2;
        if (obvLast < obvPrev) bear += 0.2;
      }
    } else {
      reasons.push("OBV ignorado para dire\xE7\xE3o por proxy inconclusivo.");
    }
  } else {
    missing.push(source === "real" ? "OBV indispon\xEDvel." : "OBV (proxy) indispon\xEDvel.");
  }
  let consecGreen = 0, consecRed = 0;
  for (let i = candles.length - 1; i >= 0; i--) {
    if (candles[i].color === "green") {
      if (consecRed > 0) break;
      consecGreen++;
    } else if (candles[i].color === "red") {
      if (consecGreen > 0) break;
      consecRed++;
    } else break;
  }
  if (consecGreen >= 3) {
    bull += 0.6;
    evidences.push({ label: "Sequ\xEAncia verde", value: String(consecGreen) });
    reasons.push(`${consecGreen} candles verdes consecutivos.`);
  }
  if (consecRed >= 3) {
    bear += 0.6;
    evidences.push({ label: "Sequ\xEAncia vermelha", value: String(consecRed) });
    reasons.push(`${consecRed} candles vermelhos consecutivos.`);
  }
  const diff = Math.abs(bull - bear);
  let direction = "WAIT";
  if (inconclusiveProxy) {
    direction = "WAIT";
    reasons.push("Proxy inconclusivo: dire\xE7\xE3o neutra para evitar infla\xE7\xE3o de conflu\xEAncia.");
  } else if (diff < 0.7) {
    direction = "WAIT";
    reasons.push("Fluxo sem domin\xE2ncia clara.");
  } else if (bull > bear) {
    direction = "CALL";
  } else {
    direction = "PUT";
  }
  const dataQualityBase = candles.length >= 40 ? 95 : candles.length >= 20 ? 75 : 50;
  const dataQuality = clamp2(Math.round(dataQualityBase - (inconclusiveProxy ? 15 : 0)), 0, 100);
  const technicalConfidence = clamp2(Math.round(45 + diff * 12 - (inconclusiveProxy ? 12 : 0)), 0, 93);
  return {
    result: {
      id: "volumeFlow",
      name: "IA 14 \u2013 Fluxo por Range (proxy)",
      role: "Press\xE3o compradora/vendedora por range, corpo, pavios e OBV (proxy por range; usa volume da fonte quando dispon\xEDvel)",
      status: "ok",
      direction,
      technicalConfidence,
      dataQuality,
      evidences,
      missing,
      justification: reasons.join(" "),
      meta: { buyPressure, sellPressure, bodyRatio, obv: obvLast, obvProxy: obvLast, volumeProxy: source === "proxy", source, inconclusiveProxy, bull, bear }
    }
  };
}

// src/lib/engine/nextCandle.ts
function avg3(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function bodyPct3(c) {
  return c.range > 0 ? c.body / c.range : 0;
}
function upperPct2(c) {
  return c.range > 0 ? c.upperWick / c.range : 0;
}
function lowerPct2(c) {
  return c.range > 0 ? c.lowerWick / c.range : 0;
}
function signedStrength(c) {
  const dir = c.color === "green" ? 1 : c.color === "red" ? -1 : 0;
  const dominance = clamp2(bodyPct3(c) * 1.2 + (c.range > 0 ? Math.max(c.upperWick, c.lowerWick) / c.range * -0.1 : 0), 0, 1);
  return dir * dominance;
}
function momentumLabel(score) {
  if (score >= 68) return "FORTE";
  if (score >= 48) return "MODERADA";
  return "FRACA";
}
function isBull2(c) {
  return c.color === "green";
}
function isBear2(c) {
  return c.color === "red";
}
function isDoji3(c) {
  return c.range > 0 && bodyPct3(c) <= 0.15 && Math.abs(upperPct2(c) - lowerPct2(c)) < 0.2;
}
function candleClosePos(c) {
  return c.range > 0 ? (c.close - c.low) / c.range : 0.5;
}
function candleDirectionOf(c) {
  return c.color === "green" ? "CALL" : c.color === "red" ? "PUT" : "WAIT";
}
function chronologyItem(c, index, label, forming) {
  return {
    index,
    label,
    color: c.color,
    forming,
    bodyPct: bodyPct3(c),
    upperPct: upperPct2(c),
    lowerPct: lowerPct2(c),
    closePos: candleClosePos(c),
    direction: candleDirectionOf(c),
    close: c.close,
    high: c.high,
    low: c.low
  };
}
function patternFamily(name) {
  const n = name.toLowerCase();
  if (/engolf|engulf/.test(n)) return "engulfing";
  if (/martelo|hammer|pin bar de alta|pin bar comprador|long lower shadow|dragonfly|inverted hammer/.test(n)) return "hammer";
  if (/shooting|pin bar de baixa|pin bar vendedor|long upper shadow|gravestone|hanging man|estrela cadente/.test(n)) return "shooting";
  if (/doji|spinning/.test(n)) return "doji";
  if (/harami/.test(n)) return "harami";
  if (/tweezer/.test(n)) return "tweezer";
  if (/morning|evening|estrela da manhã|estrela da noite/.test(n)) return "star";
  if (/three white|três soldados/.test(n)) return "three-white";
  if (/three black|três corvos|bearish 3/.test(n)) return "three-black";
  if (/marubozu/.test(n)) return "marubozu";
  if (/inside bar/.test(n)) return "inside";
  if (/fakeout|falso rompimento|falha de rompimento/.test(n)) return "fakeout";
  if (/continuação de (alta|baixa)|bullish 3 continues|bearish 3 continues|mat hold/.test(n)) return "continuation";
  return n;
}
function sequenceLetter(c) {
  return c.color === "green" ? "G" : c.color === "red" ? "R" : "D";
}
function swingStructure(seq) {
  if (seq.length < 2) return { higherHighs: false, higherLows: false, lowerHighs: false, lowerLows: false };
  let upHigh = 0;
  let dnHigh = 0;
  let upLow = 0;
  let dnLow = 0;
  for (let i = 1; i < seq.length; i++) {
    if (seq[i].high > seq[i - 1].high) upHigh++;
    else if (seq[i].high < seq[i - 1].high) dnHigh++;
    if (seq[i].low > seq[i - 1].low) upLow++;
    else if (seq[i].low < seq[i - 1].low) dnLow++;
  }
  return {
    higherHighs: upHigh > dnHigh,
    higherLows: upLow > dnLow,
    lowerHighs: dnHigh > upHigh,
    lowerLows: dnLow > upLow
  };
}
function makeUnavailableProjection(reason) {
  return {
    direction: "WAIT",
    bias: "WAIT",
    biasConfidence: 0,
    confidenceRange: { min: 0, max: 20 },
    triggerConfirmed: false,
    outputLabel: "SCORE_HEURISTICO",
    confidence: 0,
    projectedClose: null,
    projectedHigh: null,
    projectedLow: null,
    projectedColor: "doji",
    magnitude: "FRACA",
    reasoning: [reason],
    scenarios: {
      bull: {
        probability: 33.3,
        heuristicScore: 33.3,
        target: null,
        description: "Continuidade/recupera\xE7\xE3o compradora s\xF3 pode ser avaliada com dados v\xE1lidos.",
        confirmation: "Fechamento acima da m\xE1xima do \xFAltimo candle com corpo comprador e sem rejei\xE7\xE3o superior forte.",
        invalidation: "Perda da m\xEDnima de refer\xEAncia ou rejei\xE7\xE3o superior clara."
      },
      bear: {
        probability: 33.3,
        heuristicScore: 33.3,
        target: null,
        description: "Continuidade/press\xE3o vendedora s\xF3 pode ser avaliada com dados v\xE1lidos.",
        confirmation: "Fechamento abaixo da m\xEDnima do \xFAltimo candle com corpo vendedor e sem rejei\xE7\xE3o inferior forte.",
        invalidation: "Rejei\xE7\xE3o inferior clara ou recupera\xE7\xE3o acima da m\xE1xima de refer\xEAncia."
      },
      neutral: {
        probability: 33.4,
        heuristicScore: 33.4,
        description: "Aguardar mais dados/confirma\xE7\xE3o; sem base confi\xE1vel para projetar.",
        confirmation: "Novo candle fechar com range pequeno e pavios em ambos os lados.",
        invalidation: "Rompimento com corpo forte e fechamento fora da faixa de consolida\xE7\xE3o."
      }
    },
    candles: [],
    basis: ["Insufici\xEAncia de dados"],
    observed: ["Dados insuficientes ou qualidade baixa para leitura confi\xE1vel do \xFAltimo candle."],
    interpretation: ["Sem interpreta\xE7\xE3o t\xE9cnica confi\xE1vel no estado atual."],
    hypothesis: ["Hip\xF3tese suspensa at\xE9 haver candles/dados v\xE1lidos."],
    whatConfirms: ["Aguardar novo candle fechado com leitura v\xE1lida."],
    whatInvalidates: ["Qualquer conclus\xE3o for\xE7ada sem dados v\xE1lidos (deve permanecer WAIT)."]
  };
}
function detectPlaybook(last, prev, prev2, ctx) {
  const hits = [];
  const lastBody = bodyPct3(last);
  const prevBody = prev ? bodyPct3(prev) : 0;
  const lastUp = upperPct2(last);
  const lastLow = lowerPct2(last);
  const refHigh = Math.max(last.high, prev?.high ?? last.high);
  const refLow = Math.min(last.low, prev?.low ?? last.low);
  if (prev && isBear2(prev) && isBull2(last) && last.close >= prev.open && last.open <= prev.close && last.body > prev.body * 1.05) {
    hits.push({
      name: "Engolfo de Alta",
      direction: "CALL",
      score: 1.6 + (ctx.nearSupport || ctx.trendUp ? 0.4 : 0),
      confirmation: `Pr\xF3ximo candle abrir/segurar acima de ${formatNum(refHigh, 5)} ou romper a m\xE1xima com corpo verde.`,
      invalidation: `Fechar abaixo de ${formatNum(refLow, 5)} anulando a revers\xE3o.`,
      why: "Candle atual verde engolfou o corpo do candle anterior vermelho (revers\xE3o/continua\xE7\xE3o compradora)."
    });
  }
  if (prev && isBull2(prev) && isBear2(last) && last.close <= prev.open && last.open >= prev.close && last.body > prev.body * 1.05) {
    hits.push({
      name: "Engolfo de Baixa",
      direction: "PUT",
      score: 1.6 + (ctx.nearResistance || ctx.trendDown ? 0.4 : 0),
      confirmation: `Pr\xF3ximo candle romper/fechar abaixo de ${formatNum(refLow, 5)} com corpo vermelho.`,
      invalidation: `Fechar acima de ${formatNum(refHigh, 5)} anulando a revers\xE3o.`,
      why: "Candle atual vermelho engolfou o corpo do candle anterior verde (revers\xE3o/continua\xE7\xE3o vendedora)."
    });
  }
  const hammerLike = lastLow >= 0.45 && lastBody <= 0.35 && lastUp <= 0.25 && last.close >= last.open - last.range * 0.1;
  if (hammerLike) {
    hits.push({
      name: ctx.nearSupport ? "Martelo (Hammer) em suporte" : "Pin Bar comprador (rejei\xE7\xE3o inferior)",
      direction: "CALL",
      score: 1.2 + (ctx.nearSupport ? 0.6 : 0) + (ctx.trendDown ? 0.1 : 0),
      confirmation: `Pr\xF3ximo candle fechar acima da m\xE1xima do martelo (${formatNum(last.high, 5)}).`,
      invalidation: `Perda da m\xEDnima ${formatNum(last.low, 5)} (rejei\xE7\xE3o falhou).`,
      why: "Pavio inferior longo mostra rejei\xE7\xE3o de pre\xE7os baixos; compradores defenderam a regi\xE3o."
    });
  }
  const shootingLike = lastUp >= 0.45 && lastBody <= 0.35 && lastLow <= 0.25 && last.close <= last.open + last.range * 0.1;
  if (shootingLike) {
    hits.push({
      name: ctx.nearResistance ? "Shooting Star em resist\xEAncia" : "Pin Bar vendedor (rejei\xE7\xE3o superior)",
      direction: "PUT",
      score: 1.2 + (ctx.nearResistance ? 0.6 : 0) + (ctx.trendUp ? 0.1 : 0),
      confirmation: `Pr\xF3ximo candle fechar abaixo da m\xEDnima da estrela (${formatNum(last.low, 5)}).`,
      invalidation: `Rompimento acima de ${formatNum(last.high, 5)} (rejei\xE7\xE3o falhou).`,
      why: "Pavio superior longo mostra rejei\xE7\xE3o de pre\xE7os altos; vendedores defenderam a regi\xE3o."
    });
  }
  if (isBull2(last) && lastBody >= 0.72 && lastUp <= 0.12 && lastLow <= 0.12) {
    hits.push({
      name: "Marubozu de Alta (for\xE7a compradora)",
      direction: "CALL",
      score: 1.1 + (ctx.trendUp ? 0.3 : 0),
      confirmation: "Continua\xE7\xE3o se o pr\xF3ximo candle n\xE3o devolver mais de 50% do corpo.",
      invalidation: `Fechamento abaixo do meio do candle (${formatNum((last.open + last.close) / 2, 5)}).`,
      why: "Corpo dominante verde com pavios m\xEDnimos indica controle comprador."
    });
  }
  if (isBear2(last) && lastBody >= 0.72 && lastUp <= 0.12 && lastLow <= 0.12) {
    hits.push({
      name: "Marubozu de Baixa (for\xE7a vendedora)",
      direction: "PUT",
      score: 1.1 + (ctx.trendDown ? 0.3 : 0),
      confirmation: "Continua\xE7\xE3o se o pr\xF3ximo candle n\xE3o devolver mais de 50% do corpo.",
      invalidation: `Fechamento acima do meio do candle (${formatNum((last.open + last.close) / 2, 5)}).`,
      why: "Corpo dominante vermelho com pavios m\xEDnimos indica controle vendedor."
    });
  }
  if (isDoji3(last)) {
    hits.push({
      name: "Doji (indecis\xE3o)",
      direction: "WAIT",
      score: 0.8,
      confirmation: "S\xF3 operar ap\xF3s rompimento confirmado da m\xE1xima/m\xEDnima do doji.",
      invalidation: "Entrar no meio do range do doji sem confirma\xE7\xE3o.",
      why: "Abertura e fechamento pr\xF3ximos indicam equil\xEDbrio; pr\xF3ximo candle precisa romper."
    });
  }
  if (prev && isBear2(prev) && isBull2(last) && last.open > prev.close && last.close < prev.open && last.body < prev.body * 0.7) {
    hits.push({
      name: "Harami de Alta",
      direction: "CALL",
      score: 0.85 + (ctx.nearSupport ? 0.25 : 0),
      confirmation: `Rompimento da m\xE1xima do candle m\xE3e (${formatNum(prev.high, 5)}).`,
      invalidation: `Perda da m\xEDnima ${formatNum(prev.low, 5)}.`,
      why: "Corpo comprador pequeno dentro do corpo vendedor anterior (desacelera\xE7\xE3o da queda)."
    });
  }
  if (prev && isBull2(prev) && isBear2(last) && last.open < prev.close && last.close > prev.open && last.body < prev.body * 0.7) {
    hits.push({
      name: "Harami de Baixa",
      direction: "PUT",
      score: 0.85 + (ctx.nearResistance ? 0.25 : 0),
      confirmation: `Rompimento da m\xEDnima do candle m\xE3e (${formatNum(prev.low, 5)}).`,
      invalidation: `Rompimento da m\xE1xima ${formatNum(prev.high, 5)}.`,
      why: "Corpo vendedor pequeno dentro do corpo comprador anterior (desacelera\xE7\xE3o da alta)."
    });
  }
  if (prev) {
    const tol = Math.max(last.range, prev.range) * 0.1;
    if (Math.abs(last.low - prev.low) <= tol && lastLow > 0.35 && prev.range > 0 && (prev.low - Math.min(prev.open, prev.close)) / prev.range > 0.25) {
      hits.push({
        name: "Tweezer Bottom (fundo duplo de pavio)",
        direction: "CALL",
        score: 0.9 + (ctx.nearSupport ? 0.3 : 0),
        confirmation: `Fechamento acima de ${formatNum(Math.max(last.high, prev.high), 5)}.`,
        invalidation: `Nova m\xEDnima abaixo de ${formatNum(Math.min(last.low, prev.low), 5)}.`,
        why: "Duas m\xEDnimas pr\xF3ximas com rejei\xE7\xE3o inferior indicam defesa de pre\xE7o."
      });
    }
    if (Math.abs(last.high - prev.high) <= tol && lastUp > 0.35 && prev.range > 0 && (prev.high - Math.max(prev.open, prev.close)) / prev.range > 0.25) {
      hits.push({
        name: "Tweezer Top (topo duplo de pavio)",
        direction: "PUT",
        score: 0.9 + (ctx.nearResistance ? 0.3 : 0),
        confirmation: `Fechamento abaixo de ${formatNum(Math.min(last.low, prev.low), 5)}.`,
        invalidation: `Nova m\xE1xima acima de ${formatNum(Math.max(last.high, prev.high), 5)}.`,
        why: "Duas m\xE1ximas pr\xF3ximas com rejei\xE7\xE3o superior indicam press\xE3o vendedora."
      });
    }
  }
  if (prev && prev2) {
    const smallMid = prev.range > 0 && bodyPct3(prev) <= 0.35;
    const strongFirstBear = isBear2(prev2) && prev2.range > 0 && bodyPct3(prev2) >= 0.45;
    const strongFirstBull = isBull2(prev2) && prev2.range > 0 && bodyPct3(prev2) >= 0.45;
    if (strongFirstBear && smallMid && isBull2(last) && lastBody >= 0.35 && last.close > (prev2.open + prev2.close) / 2) {
      hits.push({
        name: "Morning Star (estrela da manh\xE3)",
        direction: "CALL",
        score: 1.45,
        confirmation: "Continua\xE7\xE3o acima da m\xE1xima do \xFAltimo candle.",
        invalidation: `Retorno abaixo de ${formatNum(prev2.low, 5)}.`,
        why: "Padr\xE3o de 3 candles: candle vermelho forte, indecis\xE3o no fundo e recupera\xE7\xE3o compradora com corpo."
      });
    }
    if (strongFirstBull && smallMid && isBear2(last) && lastBody >= 0.35 && last.close < (prev2.open + prev2.close) / 2) {
      hits.push({
        name: "Evening Star (estrela da noite)",
        direction: "PUT",
        score: 1.45,
        confirmation: "Continua\xE7\xE3o abaixo da m\xEDnima do \xFAltimo candle.",
        invalidation: `Retorno acima de ${formatNum(prev2.high, 5)}.`,
        why: "Padr\xE3o de 3 candles: candle verde forte, indecis\xE3o no topo e perda compradora com corpo."
      });
    }
  }
  if (prev && prev2) {
    if (isBull2(prev2) && isBull2(prev) && isBull2(last) && prev.close > prev2.close && last.close > prev.close && bodyPct3(prev2) >= 0.45 && prevBody >= 0.45 && lastBody >= 0.45 && lastUp <= 0.3) {
      hits.push({
        name: "Tr\xEAs Soldados Brancos (continua\xE7\xE3o de alta)",
        direction: "CALL",
        score: 1.35,
        confirmation: "Pr\xF3ximo candle manter fechamento acima da m\xE9dia dos corpos.",
        invalidation: "Candle de revers\xE3o (engolfo de baixa) ou fechamento abaixo da m\xEDnima do \xFAltimo.",
        why: "Sequ\xEAncia de 3 candles verdes fortes com fechamentos ascendentes e pouco pavio superior."
      });
    }
    if (isBear2(prev2) && isBear2(prev) && isBear2(last) && prev.close < prev2.close && last.close < prev.close && bodyPct3(prev2) >= 0.45 && prevBody >= 0.45 && lastBody >= 0.45 && lastLow <= 0.3) {
      hits.push({
        name: "Tr\xEAs Corvos Negros (continua\xE7\xE3o de baixa)",
        direction: "PUT",
        score: 1.35,
        confirmation: "Pr\xF3ximo candle manter fechamento abaixo da m\xE9dia dos corpos.",
        invalidation: "Candle de revers\xE3o (engolfo de alta) ou fechamento acima da m\xE1xima do \xFAltimo.",
        why: "Sequ\xEAncia de 3 candles vermelhos fortes com fechamentos descendentes e pouco pavio inferior."
      });
    }
  }
  if (prev && isBull2(prev) && isBear2(last) && prev.high > (prev2?.high ?? prev.high) && last.close < prev.open && lastUp > 0.3) {
    hits.push({
      name: "Falso rompimento de alta (fakeout)",
      direction: "PUT",
      score: 1 + (ctx.nearResistance ? 0.3 : 0),
      confirmation: `Perda da m\xEDnima ${formatNum(last.low, 5)}.`,
      invalidation: `Recupera\xE7\xE3o acima de ${formatNum(prev.high, 5)}.`,
      why: "Rompimento para cima falhou e o candle atual fechou contra o rompimento."
    });
  }
  if (prev && isBear2(prev) && isBull2(last) && prev.low < (prev2?.low ?? prev.low) && last.close > prev.open && lastLow > 0.3) {
    hits.push({
      name: "Falso rompimento de baixa (fakeout)",
      direction: "CALL",
      score: 1 + (ctx.nearSupport ? 0.3 : 0),
      confirmation: `Rompimento da m\xE1xima ${formatNum(last.high, 5)}.`,
      invalidation: `Perda da m\xEDnima ${formatNum(prev.low, 5)}.`,
      why: "Rompimento para baixo falhou e o candle atual fechou contra o rompimento."
    });
  }
  if (ctx.trendUp && isBull2(last) && lastBody >= 0.45 && last.close > (prev?.close ?? last.open)) {
    hits.push({
      name: "Continua\xE7\xE3o de Alta (tend\xEAncia + candle comprador)",
      direction: "CALL",
      score: 0.7,
      confirmation: "Pr\xF3ximo candle n\xE3o devolver a m\xE1xima/m\xEDnima do atual e fechar acima.",
      invalidation: `Fechamento abaixo de ${formatNum(last.low, 5)}.`,
      why: "Tend\xEAncia de alta e candle atual fechou comprador com corpo relevante."
    });
  }
  if (ctx.trendDown && isBear2(last) && lastBody >= 0.45 && last.close < (prev?.close ?? last.open)) {
    hits.push({
      name: "Continua\xE7\xE3o de Baixa (tend\xEAncia + candle vendedor)",
      direction: "PUT",
      score: 0.7,
      confirmation: "Pr\xF3ximo candle n\xE3o devolver a m\xE1xima/m\xEDnima do atual e fechar abaixo.",
      invalidation: `Fechamento acima de ${formatNum(last.high, 5)}.`,
      why: "Tend\xEAncia de baixa e candle atual fechou vendedor com corpo relevante."
    });
  }
  if (prev && last.high <= prev.high && last.low >= prev.low) {
    hits.push({
      name: "Inside Bar (compress\xE3o)",
      direction: "WAIT",
      score: 0.7,
      confirmation: `Rompimento da m\xE1xima ${formatNum(prev.high, 5)} (compra) ou m\xEDnima ${formatNum(prev.low, 5)} (venda).`,
      invalidation: "Operar antes do rompimento do candle m\xE3e.",
      why: "Candle atual dentro do range do anterior; mercado comprimido, aguardar dire\xE7\xE3o."
    });
  }
  return hits;
}
function analyzeNextCandle(candles, context = {}) {
  const evidences = [];
  const missing = [];
  const reasons = [];
  const basis = [];
  const qualityScore = typeof context.qualityScore === "number" ? context.qualityScore : null;
  const lastCandleForming = context.lastCandleForming === true || !!candles[candles.length - 1]?.possiblyForming;
  const dataBlocked = context.dataIntegrityAction === "NO_TRADE";
  const secondsLeft = typeof context.secondsLeft === "number" ? context.secondsLeft : null;
  if (candles.length < 5 || dataBlocked || qualityScore !== null && qualityScore < 25) {
    const reason = dataBlocked ? "Integridade dos dados bloqueou proje\xE7\xE3o (NO_TRADE)." : qualityScore !== null && qualityScore < 25 ? `Qualidade visual insuficiente (${qualityScore}%) para proje\xE7\xE3o confi\xE1vel.` : "Poucos candles para projetar o pr\xF3ximo candle com seguran\xE7a.";
    const projection2 = makeUnavailableProjection(reason);
    return {
      projection: projection2,
      result: {
        id: "nextCandle",
        name: "IA 15 \u2014 Pr\xF3ximo Candle (Proje\xE7\xE3o)",
        role: "Projeta o pr\xF3ximo candle com base em Price Action (padr\xF5es, estrutura e zonas S/D) \u2014 score heur\xEDstico, n\xE3o probabilidade real calibrada",
        status: "blocked",
        direction: "WAIT",
        technicalConfidence: 0,
        dataQuality: Math.round(Math.min(candles.length, 12) / 12 * 100),
        evidences,
        missing: ["Dados insuficientes/baixa qualidade para proje\xE7\xE3o."],
        justification: reason,
        meta: { projection: projection2, outputLabel: "SCORE_HEURISTICO" }
      }
    };
  }
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const nCandles = candles.length;
  const last = candles[nCandles - 1];
  const prev = candles[nCandles - 2];
  const prev2 = candles[nCandles - 3];
  const last5 = candles.slice(-5);
  const last3 = candles.slice(-3);
  const currentIsForming = lastCandleForming;
  const lastClosedIdx = currentIsForming ? nCandles - 2 : nCandles - 1;
  const lastClosedCandle = candles[Math.max(0, lastClosedIdx)];
  const prevClosedCandle = currentIsForming ? candles[Math.max(0, nCandles - 3)] : candles[Math.max(0, nCandles - 2)];
  const prev2ClosedCandle = currentIsForming ? candles[Math.max(0, nCandles - 4)] : candles[Math.max(0, nCandles - 3)];
  const closedSeries = currentIsForming ? candles.slice(0, -1) : candles;
  const relationRef = currentIsForming ? lastClosedCandle : prev;
  const lastBody = bodyPct3(last);
  const lastUp = upperPct2(last);
  const lastLow = lowerPct2(last);
  const prevBody = prev ? bodyPct3(prev) : 0;
  const lastClosed = !lastCandleForming && !(secondsLeft !== null && secondsLeft > 20);
  const closingSoon = secondsLeft !== null ? secondsLeft <= 15 : !lastCandleForming;
  const formingProvisional = lastCandleForming || secondsLeft !== null && secondsLeft > 20;
  evidences.push({ label: "Candle atual (cor)", value: last.color === "green" ? "Verde (alta)" : last.color === "red" ? "Vermelho (baixa)" : "Doji" });
  evidences.push({ label: "Corpo do candle atual", value: `${formatNum(lastBody * 100, 1)}% do range` });
  evidences.push({ label: "Pavio sup/inf (atual)", value: `${formatNum(lastUp * 100, 1)}% / ${formatNum(lastLow * 100, 1)}%` });
  if (prev) evidences.push({ label: "Candle anterior (cor)", value: prev.color === "green" ? "Verde" : prev.color === "red" ? "Vermelho" : "Doji" });
  if (secondsLeft !== null) evidences.push({ label: "Tempo p/ fechar (M1)", value: `${secondsLeft}s ${secondsLeft <= 15 ? "(quase fechando - leitura mais confi\xE1vel)" : "(ainda formando)"}` });
  else evidences.push({ label: "Status do candle atual", value: lastCandleForming ? "Possivelmente em forma\xE7\xE3o (leitura provis\xF3ria)" : "Considerado fechado/est\xE1vel para leitura" });
  evidences.push({ label: "Abordagem", value: "Price Action + estrutura + zonas S/D com indicadores visuais (EMA/Bollinger/RSI) como conflu\xEAncia quando reconhecidos; aus\xEAncia de indicadores n\xE3o bloqueia" });
  basis.push("An\xE1lise Price Action + estrutura + zonas S/D (indicadores visuais entram como conflu\xEAncia quando dispon\xEDveis)");
  if (formingProvisional) {
    reasons.push("Candle atual em forma\xE7\xE3o/leitura provis\xF3ria: vi\xE9s projetado com confirma\xE7\xE3o pendente no fechamento.");
    basis.push("Candle em forma\xE7\xE3o (leitura provis\xF3ria)");
  } else if (closingSoon) {
    basis.push("Candle atual quase fechando (<=15s) / leitura est\xE1vel");
  }
  const recentHigh = Math.max(...last5.map((c) => c.high));
  const recentLow = Math.min(...last5.map((c) => c.low));
  const range5 = Math.max(recentHigh - recentLow, 1e-4);
  const rangeAll = Math.max(Math.max(...highs) - Math.min(...lows), 1e-4);
  const avgRange5 = avg3(last5.map((c) => c.range));
  const rangeTight = avgRange5 > 0 && range5 / (avgRange5 * 3) < 0.6;
  const supportCtx = typeof context.support === "number" && Number.isFinite(context.support) ? context.support : null;
  const resistanceCtx = typeof context.resistance === "number" && Number.isFinite(context.resistance) ? context.resistance : null;
  const nearSupportLocal = (last.low - recentLow) / range5 <= 0.28 || (last.close - recentLow) / range5 <= 0.25;
  const nearResistanceLocal = (recentHigh - last.high) / range5 <= 0.28 || (recentHigh - last.close) / range5 <= 0.25;
  const nearSupportStruct = supportCtx !== null && Math.abs(last.low - supportCtx) <= Math.max(range5 * 0.22, rangeAll * 0.02) || supportCtx !== null && Math.abs(last.close - supportCtx) <= Math.max(range5 * 0.25, rangeAll * 0.025);
  const nearResistanceStruct = resistanceCtx !== null && Math.abs(last.high - resistanceCtx) <= Math.max(range5 * 0.22, rangeAll * 0.02) || resistanceCtx !== null && Math.abs(last.close - resistanceCtx) <= Math.max(range5 * 0.25, rangeAll * 0.025);
  const rawStructTrend = String(context.structureTrend ?? "").toUpperCase();
  const isAltaForte = /ALTA_FORTE|CONTINUAÇÃO DE ALTA|CONTINUACAO DE ALTA/.test(rawStructTrend);
  const isBaixaForte = /BAIXA_FORTE|CONTINUAÇÃO DE BAIXA|CONTINUACAO DE BAIXA/.test(rawStructTrend);
  const isRevTopo = /REVERSAO_TOPO|REVERSÃO DE BAIXA|REVERSAO DE BAIXA/.test(rawStructTrend);
  const isRevFundo = /REVERSAO_FUNDO|REVERSÃO DE ALTA|REVERSAO DE ALTA/.test(rawStructTrend);
  const isPullAlta = /PULLBACK_ALTA|PULLBACK EM TENDÊNCIA DE ALTA/.test(rawStructTrend);
  const isPullBaixa = /PULLBACK_BAIXA|PULLBACK EM TENDÊNCIA DE BAIXA/.test(rawStructTrend);
  const isLateralStruct = /LATERAL|RANGE|INDEFINIDO/.test(rawStructTrend);
  const trendUpLocal = closes[closes.length - 1] - closes[Math.max(0, closes.length - 8)] > range5 * 0.08;
  const trendDownLocal = closes[Math.max(0, closes.length - 8)] - closes[closes.length - 1] > range5 * 0.08;
  const closeShift8 = closes[closes.length - 1] - closes[Math.max(0, closes.length - 8)];
  const avgRangeTypical = Math.max(avg3(last5.map((c) => c.range)), 1e-4);
  const strongTrendUpLocal = closeShift8 > avgRangeTypical * 0.75;
  const strongTrendDownLocal = closeShift8 < -avgRangeTypical * 0.75;
  const structureUp = isAltaForte || isPullAlta || isRevFundo || context.structureDirection === "CALL";
  const structureDown = isBaixaForte || isPullBaixa || isRevTopo || context.structureDirection === "PUT";
  const trendUp = trendUpLocal || structureUp && !isLateralStruct;
  const trendDown = trendDownLocal || structureDown && !isLateralStruct;
  const closedTail = closedSeries.slice(-5);
  const closedTail4 = closedSeries.slice(-4);
  const swing = swingStructure(closedTail4);
  const closedSeqNet = closedTail.length >= 2 ? closedTail[closedTail.length - 1].close - closedTail[0].close : 0;
  const closedAvgRange = Math.max(avg3(closedTail.map((c) => c.range)), 1e-4);
  const closedBulls = closedTail.filter(isBull2).length;
  const closedBears = closedTail.filter(isBear2).length;
  const upStructure = swing.higherHighs && swing.higherLows;
  const downStructure = swing.lowerHighs && swing.lowerLows;
  let closedTrend = "LATERAL";
  if (closedSeqNet > closedAvgRange * 0.5 && (upStructure || closedBulls > closedBears) || upStructure && closedBulls > closedBears && closedSeqNet > 0) {
    closedTrend = "ALTA";
  } else if (closedSeqNet < -closedAvgRange * 0.5 && (downStructure || closedBears > closedBulls) || downStructure && closedBears > closedBulls && closedSeqNet < 0) {
    closedTrend = "BAIXA";
  }
  const sequenceStrength = closedTrend !== "LATERAL" && Math.abs(closedSeqNet) > closedAvgRange * 1.6 && (closedTrend === "ALTA" && upStructure || closedTrend === "BAIXA" && downStructure) ? "FORTE" : closedTrend !== "LATERAL" && Math.abs(closedSeqNet) > closedAvgRange * 0.6 ? "MODERADA" : "FRACA";
  const curColor = candleDirectionOf(last);
  const refColor = relationRef ? candleDirectionOf(relationRef) : "WAIT";
  const formingTag = currentIsForming ? " em forma\xE7\xE3o" : "";
  let currentVsClosed = "";
  if (relationRef) {
    if (curColor === "CALL" && refColor === "PUT") {
      currentVsClosed = last.close > relationRef.open ? `revers\xE3o compradora${formingTag}: candle atual recuperou o corpo do candle anterior` : last.close > relationRef.close ? `recupera\xE7\xE3o parcial${formingTag}: candle atual comprador ainda dentro do corpo do candle anterior` : `tentativa de revers\xE3o compradora${formingTag}: candle atual ainda n\xE3o recuperou o fechamento anterior`;
    } else if (curColor === "PUT" && refColor === "CALL") {
      currentVsClosed = last.close < relationRef.open ? `revers\xE3o vendedora${formingTag}: candle atual perdeu o corpo do candle anterior` : last.close < relationRef.close ? `rejei\xE7\xE3o vendedora${formingTag}: candle atual vendedor ainda dentro do corpo do candle anterior` : `tentativa de revers\xE3o vendedora${formingTag}: candle atual ainda n\xE3o perdeu o fechamento anterior`;
    } else if (curColor === "CALL" && refColor === "CALL") {
      currentVsClosed = last.close > relationRef.close ? `continuidade compradora${formingTag}: fechamento acima do candle anterior` : `perda de for\xE7a compradora${formingTag}: fechamento abaixo do candle anterior`;
    } else if (curColor === "PUT" && refColor === "PUT") {
      currentVsClosed = last.close < relationRef.close ? `continuidade vendedora${formingTag}: fechamento abaixo do candle anterior` : `perda de for\xE7a vendedora${formingTag}: fechamento acima do candle anterior`;
    } else {
      currentVsClosed = `rela\xE7\xE3o indefinida${formingTag} (candle atual ${last.color}, anterior ${relationRef.color})`;
    }
    if (last.high > relationRef.high && last.close < relationRef.high) currentVsClosed += "; rompeu a m\xE1xima anterior mas devolveu (rejei\xE7\xE3o superior)";
    if (last.low < relationRef.low && last.close > relationRef.low) currentVsClosed += "; rompeu a m\xEDnima anterior mas recuperou (rejei\xE7\xE3o inferior)";
  }
  let rumoScore = 0;
  const rumoParts = [];
  if (closedTrend === "ALTA") {
    rumoScore += 1.2;
    rumoParts.push(`sequ\xEAncia fechada com saldo comprador (${closedBulls}G x ${closedBears}R)`);
  } else if (closedTrend === "BAIXA") {
    rumoScore -= 1.2;
    rumoParts.push(`sequ\xEAncia fechada com saldo vendedor (${closedBears}R x ${closedBulls}G)`);
  } else rumoParts.push("sequ\xEAncia fechada lateral/mista");
  if (upStructure) {
    rumoScore += 0.4;
    rumoParts.push("topos e fundos ascendentes");
  }
  if (downStructure) {
    rumoScore -= 0.4;
    rumoParts.push("topos e fundos descendentes");
  }
  if (curColor === "CALL") {
    rumoScore += 0.5;
    rumoParts.push(`candle atual comprador${formingTag}`);
  } else if (curColor === "PUT") {
    rumoScore -= 0.5;
    rumoParts.push(`candle atual vendedor${formingTag}`);
  }
  if (relationRef) {
    if (last.close > relationRef.close) {
      rumoScore += 0.3;
      rumoParts.push("pre\xE7o acima do fechamento anterior");
    } else if (last.close < relationRef.close) {
      rumoScore -= 0.3;
      rumoParts.push("pre\xE7o abaixo do fechamento anterior");
    }
  }
  if (trendUpLocal) {
    rumoScore += 0.4;
    rumoParts.push("deslocamento local positivo");
  } else if (trendDownLocal) {
    rumoScore -= 0.4;
    rumoParts.push("deslocamento local negativo");
  }
  if (strongTrendUpLocal) rumoScore += 0.3;
  else if (strongTrendDownLocal) rumoScore -= 0.3;
  if (structureUp && !isLateralStruct) {
    rumoScore += 0.4;
    rumoParts.push("estrutura de alta");
  } else if (structureDown && !isLateralStruct) {
    rumoScore -= 0.4;
    rumoParts.push("estrutura de baixa");
  }
  if (lastUp >= 0.5 && lastBody <= 0.35 && rumoScore > 0) {
    rumoScore -= 0.6;
    rumoParts.push("rejei\xE7\xE3o superior forte no candle atual");
  }
  if (lastLow >= 0.5 && lastBody <= 0.35 && rumoScore < 0) {
    rumoScore += 0.6;
    rumoParts.push("rejei\xE7\xE3o inferior forte no candle atual");
  }
  const marketDirection = rumoScore >= 0.8 ? "ALTA" : rumoScore <= -0.8 ? "BAIXA" : "LATERAL";
  const marketDirectionReason = `Rumo ${marketDirection === "ALTA" ? "de alta" : marketDirection === "BAIXA" ? "de baixa" : "lateral/indefinido"} (${Math.abs(rumoScore) >= 2 ? "for\xE7a forte" : marketDirection !== "LATERAL" ? "for\xE7a moderada" : "sem domin\xE2ncia"}): ${rumoParts.join("; ")}.`;
  evidences.push({ label: "Cronologia (atual x -1)", value: `${currentVsClosed}.` });
  evidences.push({ label: "Rumo do mercado (cronologia)", value: marketDirectionReason });
  const supplyZones = Array.isArray(context.supplyZones) ? context.supplyZones : [];
  const demandZones = Array.isArray(context.demandZones) ? context.demandZones : [];
  const pickTouched = (zones) => {
    for (const z of zones) {
      if (!z || !Number.isFinite(z.top) || !Number.isFinite(z.bottom)) continue;
      const tolZ = Math.max((z.top - z.bottom) * 0.25, rangeAll * 4e-3);
      if (last.low <= z.top + tolZ && last.high >= z.bottom - tolZ) return z;
    }
    return null;
  };
  const touchedSupplyZone = pickTouched(supplyZones);
  const touchedDemandZone = pickTouched(demandZones);
  let zoneTouched = context.zoneTouched ?? null;
  if (!zoneTouched) {
    if (context.zoneSignal?.direction === "PUT" || touchedSupplyZone) zoneTouched = "supply";
    else if (context.zoneSignal?.direction === "CALL" || touchedDemandZone) zoneTouched = "demand";
  }
  const zoneSignal = context.zoneSignal && (context.zoneSignal.direction === "CALL" || context.zoneSignal.direction === "PUT") ? context.zoneSignal : null;
  const nearSupport = nearSupportLocal || nearSupportStruct || zoneTouched === "demand";
  const nearResistance = nearResistanceLocal || nearResistanceStruct || zoneTouched === "supply";
  const inDemandZone = zoneTouched === "demand" || zoneSignal?.direction === "CALL";
  const inSupplyZone = zoneTouched === "supply" || zoneSignal?.direction === "PUT";
  const demandZoneLabel = touchedDemandZone?.label ?? (zoneSignal?.direction === "CALL" ? zoneSignal.zoneLabel ?? null : null);
  const supplyZoneLabel = touchedSupplyZone?.label ?? (zoneSignal?.direction === "PUT" ? zoneSignal.zoneLabel ?? null : null);
  evidences.push({ label: "Zona no range recente", value: nearSupport ? "Perto do suporte/demanda" : nearResistance ? "Perto da resist\xEAncia/supply" : "Meio do range" });
  evidences.push({ label: "Contexto local", value: trendUp ? "Tend\xEAncia/press\xE3o de alta" : trendDown ? "Tend\xEAncia/press\xE3o de baixa" : "Lateral/indefinido" });
  if (rawStructTrend) evidences.push({ label: "Tend\xEAncia estrutural (contexto)", value: rawStructTrend });
  const visual = context.visual ?? null;
  const va = visual?.emaAlignment ?? null;
  const vb = visual?.bollingerVisual ?? null;
  const vr = visual?.rsiVisual ?? null;
  const emaFlags = va ? [va.priceAboveEma20, va.priceAboveEma50, va.ema20AboveEma50, va.ema50AboveEma100, va.ema20AboveEma100] : [];
  const emaKnown = emaFlags.filter((v) => v === true || v === false).length;
  const emaBullVotes = emaFlags.filter((v) => v === true).length;
  const emaBearVotes = emaFlags.filter((v) => v === false).length;
  const emaVisual = emaKnown >= 2;
  const emaBullAligned = emaVisual && emaBullVotes >= 3 && emaBullVotes > emaBearVotes;
  const emaBearAligned = emaVisual && emaBearVotes >= 3 && emaBearVotes > emaBullVotes;
  const pullbackEmaBull = emaVisual && va?.ema20AboveEma50 === true && va?.ema50AboveEma100 === true && va?.priceAboveEma20 === false && va?.priceAboveEma50 === true;
  const pullbackEmaBear = emaVisual && va?.ema20AboveEma50 === false && va?.ema50AboveEma100 === false && va?.priceAboveEma20 === true && va?.priceAboveEma50 === false;
  const emaSlopeBull = va?.ema20Slope === "up" || va?.ema50Slope === "up" || va?.ema100Slope === "up";
  const emaSlopeBear = va?.ema20Slope === "down" || va?.ema50Slope === "down" || va?.ema100Slope === "down";
  const bbDetected = !!vb && (vb.upperDetected || vb.middleDetected || vb.lowerDetected);
  const bbBullTouch = !!vb && (vb.rejectionLower === true || vb.priceOutsideLower === true || vb.priceNearLower === true && vb.rejectionLower !== false);
  const bbBearTouch = !!vb && (vb.rejectionUpper === true || vb.priceOutsideUpper === true || vb.priceNearUpper === true && vb.rejectionUpper !== false);
  const rsiAvailable = !!vr && vr.rsiLineDetected;
  const rsiBull = rsiAvailable && (vr.position === "below_30" || vr.position === "near_30" || vr.leavingOversold === true);
  const rsiBear = rsiAvailable && (vr.position === "above_70" || vr.position === "near_70" || vr.leavingOverbought === true);
  const chartFigures = Array.isArray(context.chartFigures) ? context.chartFigures : [];
  const figureBullConfirmed = chartFigures.filter((f) => f.direction === "CALL" && f.confirmed);
  const figureBearConfirmed = chartFigures.filter((f) => f.direction === "PUT" && f.confirmed);
  const figureBullForming = chartFigures.filter((f) => f.direction === "CALL" && !f.confirmed);
  const figureBearForming = chartFigures.filter((f) => f.direction === "PUT" && !f.confirmed);
  const locationCall = inDemandZone || nearSupport || nearSupportStruct || pullbackEmaBull || bbBullTouch;
  const locationPut = inSupplyZone || nearResistance || nearResistanceStruct || pullbackEmaBear || bbBearTouch;
  const patternLocationMult = (dir) => {
    let mult = 1;
    if (dir === "CALL") {
      if (inDemandZone) mult += 0.2;
      else if (nearSupportStruct || nearSupportLocal) mult += 0.08;
      if (pullbackEmaBull) mult += 0.14;
      if (bbBullTouch) mult += 0.1;
      if (emaBullAligned) mult += 0.05;
    } else {
      if (inSupplyZone) mult += 0.2;
      else if (nearResistanceStruct || nearResistanceLocal) mult += 0.08;
      if (pullbackEmaBear) mult += 0.14;
      if (bbBearTouch) mult += 0.1;
      if (emaBearAligned) mult += 0.05;
    }
    return Math.min(1.35, mult);
  };
  const indicatorConfluence = [];
  if (emaVisual) {
    indicatorConfluence.push(
      emaBullAligned ? "EMAs alinhadas em alta (EMA20 > EMA50 > EMA100, pre\xE7o acima)" : emaBearAligned ? "EMAs alinhadas em baixa (EMA100 < EMA50 < EMA20, pre\xE7o abaixo)" : "EMAs entrela\xE7adas/sem alinhamento claro"
    );
    if (pullbackEmaBull) indicatorConfluence.push("Pullback comprador \xE0 EMA20/50 (pre\xE7o recuou \xE0 EMA20 e segura acima da EMA50)");
    if (pullbackEmaBear) indicatorConfluence.push("Pullback vendedor \xE0 EMA20/50 (pre\xE7o subiu \xE0 EMA20 e permanece abaixo da EMA50)");
  } else {
    indicatorConfluence.push("Leitura 100% Price Action (indicadores n\xE3o reconhecidos na imagem)");
  }
  if (bbDetected) {
    if (bbBullTouch) indicatorConfluence.push("Pre\xE7o na banda inferior de Bollinger (rejei\xE7\xE3o/toque)");
    if (bbBearTouch) indicatorConfluence.push("Pre\xE7o na banda superior de Bollinger (rejei\xE7\xE3o/toque)");
  }
  if (rsiAvailable) {
    if (rsiBull) indicatorConfluence.push(`RSI em zona de sobrevenda (${vr.position})`);
    if (rsiBear) indicatorConfluence.push(`RSI em zona de sobrecompra (${vr.position})`);
  }
  const locationConfluence = [];
  if (inDemandZone) locationConfluence.push(`Zona de Demanda${demandZoneLabel ? ` (${demandZoneLabel})` : ""}`);
  if (inSupplyZone) locationConfluence.push(`Zona de Supply${supplyZoneLabel ? ` (${supplyZoneLabel})` : ""}`);
  if (!inDemandZone && nearSupport) locationConfluence.push(nearSupportStruct && supportCtx !== null ? `Suporte ${formatNum(supportCtx, 4)}` : "Suporte local (m\xEDnima recente)");
  if (!inSupplyZone && nearResistance) locationConfluence.push(nearResistanceStruct && resistanceCtx !== null ? `Resist\xEAncia ${formatNum(resistanceCtx, 4)}` : "Resist\xEAncia local (m\xE1xima recente)");
  if (bbBullTouch) locationConfluence.push("Banda inferior de Bollinger");
  if (bbBearTouch) locationConfluence.push("Banda superior de Bollinger");
  if (pullbackEmaBull) locationConfluence.push("Pullback \xE0 EMA20/50 em tend\xEAncia de alta");
  if (pullbackEmaBear) locationConfluence.push("Pullback \xE0 EMA20/50 em tend\xEAncia de baixa");
  evidences.push({ label: "Indicadores visuais (conflu\xEAncia)", value: indicatorConfluence.join(" | ") });
  if (locationConfluence.length > 0) evidences.push({ label: "Conflu\xEAncia de localiza\xE7\xE3o", value: locationConfluence.join(" | ") });
  if (chartFigures.length > 0) {
    evidences.push({ label: "Figuras gr\xE1ficas", value: chartFigures.map((f) => `${f.name} (${f.direction}${f.confirmed ? ", confirmada" : ", em forma\xE7\xE3o"})`).join(" | ") });
  }
  let bull = 0;
  let bear = 0;
  const lastSigned = signedStrength(last);
  if (lastSigned > 0.15) {
    bull += 1.35 * lastSigned;
    reasons.push("Candle atual comprador (corpo verde com for\xE7a).");
  }
  if (lastSigned < -0.15) {
    bear += 1.35 * Math.abs(lastSigned);
    reasons.push("Candle atual vendedor (corpo vermelho com for\xE7a).");
  }
  if (lastLow >= 0.42 && last.close >= last.open - last.range * 0.05) {
    bull += 1.1 + (nearSupport ? 0.35 : 0);
    reasons.push("Rejei\xE7\xE3o inferior forte no candle atual (pavio de compra) \u2014 favorece pr\xF3xima vela de alta.");
  }
  if (lastUp >= 0.42 && last.close <= last.open + last.range * 0.05) {
    bear += 1.1 + (nearResistance ? 0.35 : 0);
    reasons.push("Rejei\xE7\xE3o superior forte no candle atual (pavio de venda) \u2014 favorece pr\xF3xima vela de baixa.");
  }
  const closePos = last.range > 0 ? (last.close - last.low) / last.range : 0.5;
  if (closePos >= 0.72) {
    bull += 0.5;
    reasons.push("Fechamento do candle atual pr\xF3ximo da m\xE1xima (press\xE3o compradora).");
  }
  if (closePos <= 0.28 && !(lastLow >= 0.42)) {
    bear += 0.5;
    reasons.push("Fechamento do candle atual pr\xF3ximo da m\xEDnima (press\xE3o vendedora).");
  }
  if (prev) {
    if (isBull2(last) && isBear2(prev) && last.close > prev.open) {
      bull += 0.85;
      reasons.push("Candle atual reverteu e superou o candle anterior (mudan\xE7a de controle para compradores).");
    }
    if (isBear2(last) && isBull2(prev) && last.close < prev.open) {
      bear += 0.85;
      reasons.push("Candle atual reverteu e perdeu o candle anterior (mudan\xE7a de controle para vendedores).");
    }
    if (isBull2(last) && isBull2(prev) && last.close > prev.close) {
      bull += 0.5;
      reasons.push("Continuidade compradora: atual verde fechando acima do anterior.");
    }
    if (isBear2(last) && isBear2(prev) && last.close < prev.close) {
      bear += 0.5;
      reasons.push("Continuidade vendedora: atual vermelho fechando abaixo do anterior.");
    }
    if (isBull2(prev) && prevBody >= 0.5 && isBear2(last) && last.close < (prev.open + prev.close) / 2) {
      bear += 0.55;
      reasons.push("Candle atual devolveu grande parte da alta anterior (fraqueza compradora).");
    }
    if (isBear2(prev) && prevBody >= 0.5 && isBull2(last) && last.close > (prev.open + prev.close) / 2) {
      bull += 0.55;
      reasons.push("Candle atual devolveu grande parte da queda anterior (fraqueza vendedora).");
    }
  }
  const legacyPlaybook = detectPlaybook(last, prev, prev2, { nearSupport, nearResistance, trendUp, trendDown, rangeTight });
  const patternCtx = {
    nearSupport,
    nearResistance,
    inSupplyZone,
    inDemandZone,
    trendUp: trendUpLocal || isAltaForte || isPullAlta,
    trendDown: trendDownLocal || isBaixaForte || isPullBaixa,
    supplyZoneLabel,
    demandZoneLabel
  };
  const patternMatches = detectAllPatterns(candles, patternCtx);
  const guideHits = [];
  const currentCandleLabel = currentIsForming ? "Candle atual (0) \u2014 em forma\xE7\xE3o" : "Candle atual (0) \u2014 fechado";
  const closedCandleLabel = "Candle -1 (\xFAltimo fechado)";
  const legacyLabel = (h) => {
    const n = h.name;
    if (/Engolfo de Alta/i.test(n)) return `Bullish Engulfing${inDemandZone ? " em Zona de Demand" : nearSupport ? " em Suporte" : ""}`;
    if (/Engolfo de Baixa/i.test(n)) return `Bearish Engulfing${inSupplyZone ? " em Zona de Supply" : nearResistance ? " em Resist\xEAncia" : ""}`;
    if (/Martelo/i.test(n)) return "Hammer + Rejei\xE7\xE3o de Suporte";
    if (/Pin Bar comprador/i.test(n)) return "Pin Bar de Alta (Rejei\xE7\xE3o Inferior)";
    if (/Shooting Star/i.test(n)) return "Shooting Star em Resist\xEAncia";
    if (/Pin Bar vendedor/i.test(n)) return "Pin Bar de Baixa (Rejei\xE7\xE3o Superior)";
    if (/Marubozu de Alta/i.test(n)) return "Bullish Marubozu";
    if (/Marubozu de Baixa/i.test(n)) return "Bearish Marubozu";
    if (/Doji/i.test(n)) return "Doji (Indecis\xE3o)";
    if (/Harami de Alta/i.test(n)) return "Bullish Harami";
    if (/Harami de Baixa/i.test(n)) return "Bearish Harami";
    if (/Tweezer Bottom/i.test(n)) return "Tweezer Bottoms";
    if (/Tweezer Top/i.test(n)) return "Tweezer Tops";
    if (/Morning Star/i.test(n)) return "Morning Star";
    if (/Evening Star/i.test(n)) return "Evening Star";
    if (/Três Soldados Brancos/i.test(n)) return "Three White Soldiers (Continua\xE7\xE3o de Alta)";
    if (/Três Corvos Negros/i.test(n)) return "Three Black Crows (Continua\xE7\xE3o de Baixa)";
    if (/Falso rompimento de alta/i.test(n)) return "Falha de Rompimento (Fakeout de Alta)";
    if (/Falso rompimento de baixa/i.test(n)) return "Falha de Rompimento (Fakeout de Baixa)";
    if (/Continuação de Alta/i.test(n)) return "Continua\xE7\xE3o de Fluxo de Alta";
    if (/Continuação de Baixa/i.test(n)) return "Continua\xE7\xE3o de Fluxo de Baixa";
    if (/Inside Bar/i.test(n)) return "Inside Bar (Compress\xE3o)";
    return n;
  };
  const isDuplicatePattern = (m) => {
    return legacyPlaybook.some((h) => {
      if (h.direction !== m.direction && !(h.direction === "WAIT" && m.direction === "WAIT")) return false;
      const hn = h.name.toLowerCase();
      const mn = m.name.toLowerCase();
      if (/engolf/.test(hn) && /engulf/.test(mn)) return true;
      if (/martelo|pin bar comprador/.test(hn) && /^(hammer|pin bar de alta|long lower shadow|dragonfly doji|inverted hammer)$/.test(mn)) return true;
      if (/shooting star|pin bar vendedor/.test(hn) && /^(shooting star|pin bar de baixa|long upper shadow|gravestone doji|hanging man)$/.test(mn)) return true;
      if (/doji/.test(hn) && /doji|spinning top/.test(mn)) return true;
      if (/harami/.test(hn) && /harami/.test(mn)) return true;
      if (/tweezer/.test(hn) && /tweezer/.test(mn)) return true;
      if (/morning star|evening star/.test(hn) && /morning star|morning doji|evening star|evening doji/.test(mn)) return true;
      if (/três soldados/.test(hn) && /three white soldiers/.test(mn)) return true;
      if (/três corvos/.test(hn) && /three black crows|bearish 3 continues/.test(mn)) return true;
      if (/marubozu/.test(hn) && /marubozu/.test(mn)) return true;
      return false;
    });
  };
  let playbookBull = 0;
  let playbookBear = 0;
  const patternScoreByDir = { CALL: 0, PUT: 0, WAIT: 0 };
  for (const h of legacyPlaybook) {
    const label = legacyLabel(h);
    const locMult2 = h.direction === "WAIT" ? 1 : patternLocationMult(h.direction);
    const score = (h.score + (h.direction === "CALL" && inDemandZone ? 0.25 : h.direction === "PUT" && inSupplyZone ? 0.25 : 0)) * locMult2;
    if (h.direction === "CALL") {
      playbookBull += score;
      patternScoreByDir.CALL = Math.max(patternScoreByDir.CALL, score);
    } else if (h.direction === "PUT") {
      playbookBear += score;
      patternScoreByDir.PUT = Math.max(patternScoreByDir.PUT, score);
    } else {
      bull *= 0.94;
      bear *= 0.94;
      patternScoreByDir.WAIT = Math.max(patternScoreByDir.WAIT, score);
    }
    reasons.push(`Padr\xE3o: ${h.name} \u2014 ${h.why}`);
    evidences.push({ label: `Playbook: ${h.name}`, value: `${h.direction} (score ${formatNum(score, 2)})` });
    const legacyCategory = /inside bar|doji/i.test(h.name) ? "indecision" : /três soldados|três corvos|continuação/i.test(h.name) ? "continuation" : "reversal";
    const legacyConfirmed = !/harami|tweezer|inside bar/i.test(h.name);
    const legacyStatus = currentIsForming ? "provisional" : legacyConfirmed ? "confirmed" : "provisional";
    guideHits.push({ name: h.name, direction: h.direction, score, confirmation: h.confirmation, invalidation: h.invalidation, why: h.why, triggerLabel: label, source: "legacy", confirmed: legacyConfirmed, category: legacyCategory, status: legacyStatus, candleLabel: currentCandleLabel });
  }
  for (const m of patternMatches) {
    if (isDuplicatePattern(m)) continue;
    const libraryStatus = currentIsForming ? "provisional" : m.confirmed ? "confirmed" : "provisional";
    if (m.direction === "WAIT") {
      if (!guideHits.some((g) => g.name.toLowerCase() === m.name.toLowerCase())) {
        guideHits.push({ name: m.name, direction: m.direction, score: m.score, confirmation: m.confirmation, invalidation: m.invalidation, why: m.why, triggerLabel: m.triggerLabel, source: "library", confirmed: m.confirmed, category: m.category, status: libraryStatus, candleLabel: currentCandleLabel });
      }
      continue;
    }
    const weakUnconfirmed = !m.confirmed && /harami|long lower shadow|long upper shadow|tweezer|hanging man|inverted hammer|pin bar/i.test(m.name.toLowerCase());
    const locMult2 = patternLocationMult(m.direction);
    const score = m.score * 0.9 * (weakUnconfirmed ? 0.55 : 1) * locMult2;
    if (m.direction === "CALL") {
      bull += score;
      patternScoreByDir.CALL = Math.max(patternScoreByDir.CALL, score);
    } else {
      bear += score;
      patternScoreByDir.PUT = Math.max(patternScoreByDir.PUT, score);
    }
    const locTag = locMult2 >= 1.15 ? `, peso m\xE1ximo em localiza\xE7\xE3o-chave x${formatNum(locMult2, 2)}` : "";
    reasons.push(`Padr\xE3o (biblioteca): ${m.name} \u2014 ${m.why}`);
    evidences.push({ label: `Padr\xE3o: ${m.name}`, value: `${m.direction} (${m.category}, score ${formatNum(m.score, 2)}${weakUnconfirmed ? ", n\xE3o confirmado" : ""}${locTag})` });
    guideHits.push({ name: m.name, direction: m.direction, score, confirmation: m.confirmation, invalidation: m.invalidation, why: m.why, triggerLabel: m.triggerLabel, source: "library", confirmed: m.confirmed, category: m.category, status: libraryStatus, candleLabel: currentCandleLabel });
  }
  const seenFamilies = /* @__PURE__ */ new Set();
  for (const g of guideHits) seenFamilies.add(`${g.direction}:${patternFamily(g.name)}`);
  const confirmedClosedExtra = [];
  if (currentIsForming && closedSeries.length >= 3) {
    const closedPlaybookCtx = { nearSupport, nearResistance, trendUp, trendDown, rangeTight };
    const closedLegacy = detectPlaybook(lastClosedCandle, prevClosedCandle, prev2ClosedCandle, closedPlaybookCtx);
    for (const h of closedLegacy) {
      if (h.direction === "WAIT") continue;
      const famKey = `${h.direction}:${patternFamily(h.name)}`;
      const duplicateFamily = seenFamilies.has(famKey);
      if (!duplicateFamily) seenFamilies.add(famKey);
      const label = legacyLabel(h);
      const locMult2 = patternLocationMult(h.direction);
      const rawScore = (h.score * 0.8 + (h.direction === "CALL" && inDemandZone ? 0.2 : h.direction === "PUT" && inSupplyZone ? 0.2 : 0)) * locMult2;
      const score = rawScore;
      const category = /inside bar|doji/i.test(h.name) ? "indecision" : /três soldados|três corvos|continuação/i.test(h.name) ? "continuation" : "reversal";
      const closedHit = { name: h.name, direction: h.direction, score, confirmation: h.confirmation, invalidation: h.invalidation, why: h.why, triggerLabel: label, source: "legacy", confirmed: true, category, status: "confirmed", candleLabel: closedCandleLabel };
      if (duplicateFamily) {
        confirmedClosedExtra.push(closedHit);
        evidences.push({ label: `Padr\xE3o confirmado (-1): ${h.name}`, value: `${h.direction} (confirmado no candle fechado; fam\xEDlia j\xE1 contabilizada no candle atual \u2014 sem dupla contagem)` });
        continue;
      }
      if (h.direction === "CALL") {
        bull += score;
        patternScoreByDir.CALL = Math.max(patternScoreByDir.CALL, score);
      } else {
        bear += score;
        patternScoreByDir.PUT = Math.max(patternScoreByDir.PUT, score);
      }
      reasons.push(`Padr\xE3o confirmado no candle -1 (\xFAltimo fechado): ${h.name} \u2014 ${h.why}`);
      evidences.push({ label: `Padr\xE3o confirmado (-1): ${h.name}`, value: `${h.direction} (score ${formatNum(score, 2)})` });
      guideHits.push(closedHit);
    }
    const closedMatches = detectAllPatterns(closedSeries, patternCtx);
    for (const m of closedMatches) {
      if (m.direction === "WAIT") continue;
      const famKey = `${m.direction}:${patternFamily(m.name)}`;
      const duplicateFamily = seenFamilies.has(famKey);
      if (!duplicateFamily) seenFamilies.add(famKey);
      const weakClosed = !m.confirmed && /harami|long lower shadow|long upper shadow|tweezer|hanging man|inverted hammer|pin bar/i.test(m.name.toLowerCase());
      const locMult2 = patternLocationMult(m.direction);
      const score = m.score * 0.72 * locMult2 * (m.confirmed ? 1 : weakClosed ? 0.6 : 0.8);
      const closedHit = { name: m.name, direction: m.direction, score, confirmation: m.confirmation, invalidation: m.invalidation, why: m.why, triggerLabel: m.triggerLabel, source: "library", confirmed: true, category: m.category, status: "confirmed", candleLabel: closedCandleLabel };
      if (duplicateFamily) {
        confirmedClosedExtra.push(closedHit);
        evidences.push({ label: `Padr\xE3o confirmado (-1): ${m.name}`, value: `${m.direction} (${m.category}, confirmado no candle fechado; fam\xEDlia j\xE1 contabilizada no candle atual \u2014 sem dupla contagem)` });
        continue;
      }
      if (m.direction === "CALL") {
        bull += score;
        patternScoreByDir.CALL = Math.max(patternScoreByDir.CALL, score);
      } else {
        bear += score;
        patternScoreByDir.PUT = Math.max(patternScoreByDir.PUT, score);
      }
      reasons.push(`Padr\xE3o confirmado no candle -1 (\xFAltimo fechado): ${m.name} \u2014 ${m.why}`);
      evidences.push({ label: `Padr\xE3o confirmado (-1): ${m.name}`, value: `${m.direction} (${m.category}, score ${formatNum(score, 2)})` });
      guideHits.push(closedHit);
    }
  }
  bull += playbookBull;
  bear += playbookBear;
  const encyclopediaCtx = {
    nearSupport,
    nearResistance,
    inSupplyZone,
    inDemandZone,
    trendUp: trendUpLocal || isAltaForte || isPullAlta,
    trendDown: trendDownLocal || isBaixaForte || isPullBaixa,
    supplyZoneLabel,
    demandZoneLabel
  };
  const encyclopediaMatches = detectEncyclopediaPatterns(candles, encyclopediaCtx);
  const ENCY_FAMILY = {
    hammer: "hammer",
    inverted_hammer: "hammer",
    dragonfly_doji: "hammer",
    takuri: "hammer",
    pin_bar_bull: "hammer",
    hanging_man: "shooting",
    shooting_star: "shooting",
    gravestone_doji: "shooting",
    pin_bar_bear: "shooting",
    doji: "doji",
    long_legged_doji: "doji",
    four_price_doji: "doji",
    spinning_top: "doji",
    high_wave: "doji",
    rickshaw_man: "doji",
    bullish_spinning_top: "doji",
    bearish_spinning_top: "doji",
    bullish_engulfing: "engulfing",
    bearish_engulfing: "engulfing",
    bullish_harami: "harami",
    bearish_harami: "harami",
    bullish_harami_cross: "harami",
    bearish_harami_cross: "harami",
    homing_pigeon: "harami",
    tweezer_bottom: "tweezer",
    tweezer_top: "tweezer",
    morning_star: "star",
    morning_doji_star: "star",
    evening_star: "star",
    evening_doji_star: "star",
    abandoned_baby_bull: "star",
    abandoned_baby_bear: "star",
    three_white_soldiers: "three-white",
    three_black_crows: "three-black",
    marubozu_bull: "marubozu",
    marubozu_bear: "marubozu",
    closing_marubozu_bull: "marubozu",
    closing_marubozu_bear: "marubozu",
    opening_marubozu_bull: "marubozu",
    opening_marubozu_bear: "marubozu",
    inside_bar: "inside",
    outside_bar: "inside",
    rising_three_methods: "continuation",
    falling_three_methods: "continuation",
    bullish_mat_hold: "continuation",
    bearish_mat_hold: "continuation"
  };
  const encyExistingFamilies = new Set(guideHits.map((g) => `${g.direction}:${patternFamily(g.name)}`));
  for (const m of encyclopediaMatches) {
    if (m.direction === "WAIT") continue;
    const fam = ENCY_FAMILY[m.id] ?? patternFamily(m.name);
    const famKey = `${m.direction}:${fam}`;
    if (encyExistingFamilies.has(famKey)) continue;
    encyExistingFamilies.add(famKey);
    const locMult2 = patternLocationMult(m.direction);
    const score = m.score * 0.9 * locMult2;
    if (m.direction === "CALL") {
      bull += score;
      patternScoreByDir.CALL = Math.max(patternScoreByDir.CALL, score);
    } else {
      bear += score;
      patternScoreByDir.PUT = Math.max(patternScoreByDir.PUT, score);
    }
    const status = currentIsForming ? "provisional" : m.confirmed ? "confirmed" : "provisional";
    const cat = m.category === "indecision" ? "indecision" : m.category.startsWith("reversal") ? "reversal" : "continuation";
    reasons.push(`Padr\xE3o (enciclop\xE9dia): ${m.namePt} (${m.name}) \u2014 ${m.detail}.`);
    evidences.push({ label: `Padr\xE3o (enciclop\xE9dia): ${m.name}`, value: `${m.direction} (${m.category}, tier ${m.quality}, score ${formatNum(score, 2)}, ${m.confirmed ? "confirmado" : "aguardando confirma\xE7\xE3o"})` });
    guideHits.push({
      name: m.name,
      direction: m.direction,
      score,
      confirmation: m.confirmation,
      invalidation: m.invalidation,
      why: m.why,
      triggerLabel: m.triggerLabel,
      source: "encyclopedia",
      confirmed: m.confirmed,
      category: cat,
      status,
      candleLabel: currentCandleLabel
    });
  }
  if (encyclopediaMatches.length > 0) {
    evidences.push({ label: "Enciclop\xE9dia de padr\xF5es (candle atual)", value: encyclopediaMatches.slice(0, 6).map((m) => `${m.name} [${m.direction}, tier ${m.quality}, ${formatNum(m.score, 2)}]`).join(" | ") });
  }
  const advancedStructure = analyzeAdvancedStructure(candles);
  if (advancedStructure.score > 0.15) {
    const w = clamp2(advancedStructure.score, 0, 2.5) * 0.34;
    bull += w;
    reasons.push(`Estrutura avan\xE7ada (${advancedStructure.trend}, score ${formatNum(advancedStructure.score, 2)}): vi\xE9s de alta \u2014${advancedStructure.lastBreak ? ` ${advancedStructure.lastBreak.detail};` : ""}${advancedStructure.lastSweep ? ` ${advancedStructure.lastSweep.detail};` : ""} peso +${formatNum(w, 2)}.`);
  } else if (advancedStructure.score < -0.15) {
    const w = clamp2(-advancedStructure.score, 0, 2.5) * 0.34;
    bear += w;
    reasons.push(`Estrutura avan\xE7ada (${advancedStructure.trend}, score ${formatNum(advancedStructure.score, 2)}): vi\xE9s de baixa \u2014${advancedStructure.lastBreak ? ` ${advancedStructure.lastBreak.detail};` : ""}${advancedStructure.lastSweep ? ` ${advancedStructure.lastSweep.detail};` : ""} peso +${formatNum(w, 2)}.`);
  }
  for (const ev of advancedStructure.evidences) evidences.push(ev);
  const divergences = analyzeDivergences(candles);
  if (divergences.score > 0.12) {
    bull += clamp2(divergences.score, 0, 1.8) * 0.5;
    for (const r of divergences.reasons) reasons.push(r);
  } else if (divergences.score < -0.12) {
    bear += clamp2(-divergences.score, 0, 1.8) * 0.5;
    for (const r of divergences.reasons) reasons.push(r);
  }
  for (const ev of divergences.evidences) evidences.push(ev);
  if (zoneSignal) {
    const zScore2 = Math.max(1.5, zoneSignal.score ?? 1.5);
    if (zoneSignal.direction === "CALL") bull += zScore2;
    else bear += zScore2;
    patternScoreByDir[zoneSignal.direction] = Math.max(patternScoreByDir[zoneSignal.direction], zScore2 + 0.3);
    reasons.push(`Gatilho em zona S/D: ${zoneSignal.patternLabel ?? zoneSignal.label ?? "revers\xE3o confirmada"} \u2014 ${zoneSignal.explanation ?? "rejei\xE7\xE3o confirmada na zona"}`);
    evidences.push({ label: "Gatilho em zona Supply/Demand", value: `${zoneSignal.patternLabel ?? zoneSignal.label ?? "Confirma\xE7\xE3o"} \u2192 ${zoneSignal.direction}` });
  }
  if (guideHits.length > 0) basis.push(`Price Action aplicado (${guideHits.length} padr\xE3o(\xF5es) detectado(s) na biblioteca/playbook)`);
  else {
    missing.push("Nenhum padr\xE3o cl\xE1ssico forte detectado no candle atual/anterior (decis\xE3o por estrutura/fluxo).");
    basis.push("Sem padr\xE3o cl\xE1ssico forte; decis\xE3o por estrutura + fluxo de candles");
  }
  if (isAltaForte) {
    bull += 0.95;
    reasons.push("Estrutura de ALTA FORTE (topos e fundos ascendentes + inclina\xE7\xE3o positiva).");
  } else if (isBaixaForte) {
    bear += 0.95;
    reasons.push("Estrutura de BAIXA FORTE (topos e fundos descendentes + inclina\xE7\xE3o negativa).");
  } else if (isPullAlta) {
    bull += 0.55;
    reasons.push("Pullback em tend\xEAncia de alta: corre\xE7\xE3o dentro da estrutura compradora.");
  } else if (isPullBaixa) {
    bear += 0.55;
    reasons.push("Pullback em tend\xEAncia de baixa: corre\xE7\xE3o dentro da estrutura vendedora.");
  } else if (isRevFundo) {
    bull += 1;
    reasons.push("Revers\xE3o de fundo detectada na estrutura (perda de for\xE7a vendedora).");
  } else if (isRevTopo) {
    bear += 1;
    reasons.push("Revers\xE3o de topo detectada na estrutura (perda de for\xE7a compradora).");
  } else if (isLateralStruct) {
    bull *= 0.96;
    bear *= 0.96;
  }
  const strongReversalFor = (dir) => {
    if (zoneSignal && zoneSignal.direction === dir) return true;
    return guideHits.some((g) => {
      if (g.direction !== dir || !g.confirmed || g.score < 1.2) return false;
      if (g.source === "legacy") return /engolfo|martelo|morning star|evening star|estrela|shooting|pin bar|falso rompimento/i.test(g.name);
      return g.category === "reversal";
    });
  };
  const leadSide = bull > bear ? "CALL" : bear > bull ? "PUT" : "WAIT";
  const counterToStrong = leadSide === "CALL" && isBaixaForte && !isRevFundo && !strongReversalFor("CALL") || leadSide === "PUT" && isAltaForte && !isRevTopo && !strongReversalFor("PUT");
  if (counterToStrong) {
    if (leadSide === "CALL") bull *= 0.35;
    else bear *= 0.35;
    reasons.push(`Sinal ${leadSide} contra estrutura forte oposta sem padr\xE3o de revers\xE3o confirmado/gatilho em zona: peso reduzido (corre\xE7\xE3o fraca).`);
    basis.push("Contra-tend\xEAncia estrutural sem confirma\xE7\xE3o de revers\xE3o");
  }
  if (emaBullAligned) {
    bull += 0.35;
    reasons.push("Indicadores: EMAs alinhadas em alta (EMA20 > EMA50 > EMA100 e pre\xE7o acima).");
  }
  if (emaBearAligned) {
    bear += 0.35;
    reasons.push("Indicadores: EMAs alinhadas em baixa (EMA100 < EMA50 < EMA20 e pre\xE7o abaixo).");
  }
  if (emaBullAligned && emaSlopeBull) bull += 0.1;
  if (emaBearAligned && emaSlopeBear) bear += 0.1;
  if (pullbackEmaBull) {
    bull += 0.4;
    reasons.push("Pullback \xE0 EMA20/50 em tend\xEAncia de alta: regi\xE3o favor\xE1vel \xE0 retomada compradora.");
  }
  if (pullbackEmaBear) {
    bear += 0.4;
    reasons.push("Pullback \xE0 EMA20/50 em tend\xEAncia de baixa: regi\xE3o favor\xE1vel \xE0 retomada vendedora.");
  }
  if (bbBullTouch) {
    bull += 0.3;
    reasons.push("Pre\xE7o na banda inferior de Bollinger: regi\xE3o de rea\xE7\xE3o compradora.");
  }
  if (bbBearTouch) {
    bear += 0.3;
    reasons.push("Pre\xE7o na banda superior de Bollinger: regi\xE3o de rea\xE7\xE3o vendedora.");
  }
  if (rsiBull && (bull >= bear || nearSupport)) {
    bull += 0.15;
    reasons.push("RSI em sobrevenda/rea\xE7\xE3o: favorece revers\xE3o ou retomada compradora.");
  }
  if (rsiBear && (bear >= bull || nearResistance)) {
    bear += 0.15;
    reasons.push("RSI em sobrecompra/rea\xE7\xE3o: favorece revers\xE3o ou retomada vendedora.");
  }
  for (const fig of figureBullConfirmed) {
    const w = clamp2(0.28 + fig.strength * 0.3, 0.28, 0.58);
    bull += w;
    reasons.push(`Figura gr\xE1fica: ${fig.name} confirmada (${fig.direction}) \u2014 ${fig.description}`);
    evidences.push({ label: `Figura gr\xE1fica: ${fig.name}`, value: `${fig.direction} confirmada (for\xE7a ${formatNum(fig.strength, 2)}, peso +${formatNum(w, 2)})` });
  }
  for (const fig of figureBearConfirmed) {
    const w = clamp2(0.28 + fig.strength * 0.3, 0.28, 0.58);
    bear += w;
    reasons.push(`Figura gr\xE1fica: ${fig.name} confirmada (${fig.direction}) \u2014 ${fig.description}`);
    evidences.push({ label: `Figura gr\xE1fica: ${fig.name}`, value: `${fig.direction} confirmada (for\xE7a ${formatNum(fig.strength, 2)}, peso +${formatNum(w, 2)})` });
  }
  if (figureBullForming.length > 0) {
    bull += 0.1;
    reasons.push(`Figura em forma\xE7\xE3o (${figureBullForming.map((f) => f.name).join(", ")}): aguardando rompimento/confirma\xE7\xE3o.`);
  }
  if (figureBearForming.length > 0) {
    bear += 0.1;
    reasons.push(`Figura em forma\xE7\xE3o (${figureBearForming.map((f) => f.name).join(", ")}): aguardando rompimento/confirma\xE7\xE3o.`);
  }
  const hasIndicatorConfluence = emaBullAligned || pullbackEmaBull || bbBullTouch || (emaBearAligned || pullbackEmaBear || bbBearTouch) || chartFigures.length > 0 || rsiAvailable;
  if (hasIndicatorConfluence) {
    basis.push("Conflu\xEAncia por localiza\xE7\xE3o: indicadores visuais (EMA/Bollinger/RSI) e figuras gr\xE1ficas quando reconhecidos");
  }
  const adxSeries = adx(highs, lows, closes, 14);
  const adx14v = lastValue(adxSeries);
  if (adx14v !== null) evidences.push({ label: "ADX 14 [diagn\xF3stico]", value: formatNum(adx14v, 2) });
  const emaBias = emaVisual ? emaBullAligned ? "CALL" : emaBearAligned ? "PUT" : null : null;
  const rsiVisualBias = rsiAvailable ? rsiBull ? "CALL" : rsiBear ? "PUT" : null : null;
  const bollBias = bbBullTouch ? "CALL" : bbBearTouch ? "PUT" : null;
  const ensemble = evaluateStrategyEnsemble({
    candles,
    timeframe: context.timeframe,
    advancedStructure,
    divergences,
    encyclopedia: encyclopediaMatches,
    patternScoreCall: patternScoreByDir.CALL,
    patternScorePut: patternScoreByDir.PUT,
    structureDirection: context.structureDirection,
    zoneSignalDirection: zoneSignal?.direction ?? null,
    emaBias,
    rsiBias: rsiVisualBias,
    bollingerBias: bollBias,
    regimeLabel: String(context.structureTrend ?? ""),
    adx14: adx14v
  });
  let fadeOverrideDir = "WAIT";
  const fadeTier = ensemble.fadeTier;
  if (ensemble.fadeDirection !== "WAIT" && fadeTier !== "none") {
    const fadeDir = ensemble.fadeDirection;
    const alignedDir = lastSigned > 0 ? "CALL" : lastSigned < 0 ? "PUT" : "WAIT";
    if (fadeTier === "tier1" || fadeTier === "tier2") {
      if (alignedDir === "CALL") bull *= 0.38;
      else if (alignedDir === "PUT") bear *= 0.38;
      const w = fadeTier === "tier1" ? 4.1 : 3.1;
      if (fadeDir === "CALL") bull += w;
      else bear += w;
      fadeOverrideDir = fadeDir;
    } else if (fadeTier === "tier3") {
      if (alignedDir === "CALL") bull *= 0.5;
      else if (alignedDir === "PUT") bear *= 0.5;
      const w = 2.35;
      if (fadeDir === "CALL") bull += w;
      else bear += w;
      fadeOverrideDir = fadeDir;
    } else if (fadeTier === "watch") {
      const w = 0.55;
      if (fadeDir === "CALL") bull += w;
      else bear += w;
    }
    if (fadeTier === "tier1" || fadeTier === "tier2" || fadeTier === "tier3") {
      const lead = 1.25;
      if (fadeDir === "PUT") bear = Math.max(bear, bull + lead);
      else bull = Math.max(bull, bear + lead);
    }
    reasons.push(`Modelo de exaust\xE3o (${fadeTier.toUpperCase()}): ${ensemble.fadeReasons.join("; ")} \u2014 vi\xE9s contr\xE1rio ao candle de cl\xEDmax (${fadeDir}) com peso refor\xE7ado.`);
    evidences.push({ label: "Exaust\xE3o/cl\xEDmax (revers\xE3o \xE0 m\xE9dia)", value: `${fadeTier.toUpperCase()} \u2192 ${fadeDir} | ${ensemble.fadeReasons.join("; ")}` });
  }
  for (const ev of ensemble.evidences) evidences.push(ev);
  const microSlope5 = linearRegressionSlope(closes, Math.min(5, closes.length));
  const microSlope8 = linearRegressionSlope(closes, Math.min(8, closes.length));
  const last6 = candles.slice(-6);
  let alternations = 0;
  for (let i = 1; i < last6.length; i++) {
    const a = last6[i - 1].color;
    const b = last6[i].color;
    if (a === "green" && b === "red" || a === "red" && b === "green") alternations++;
  }
  const erWindow = closes.slice(-10);
  let pathSum = 0;
  for (let i = 1; i < erWindow.length; i++) pathSum += Math.abs(erWindow[i] - erWindow[i - 1]);
  const netMove = erWindow.length > 1 ? Math.abs(erWindow[erWindow.length - 1] - erWindow[0]) : 0;
  const efficiency = pathSum > 0 ? netMove / pathSum : 0;
  evidences.push({ label: "Efici\xEAncia direcional (10)", value: `${formatNum(efficiency * 100, 1)}%` });
  evidences.push({ label: "Altern\xE2ncias (6 candles)", value: String(alternations) });
  if (alternations >= 4) {
    bull *= 0.82;
    bear *= 0.82;
    reasons.push(`Mercado com altern\xE2ncia/indecis\xE3o (${alternations} altern\xE2ncias recentes) \u2014 confian\xE7a reduzida.`);
    basis.push("Penalidade por chop/altern\xE2ncia");
  } else if (alternations >= 3) {
    bull *= 0.9;
    bear *= 0.9;
    reasons.push(`Altern\xE2ncia moderada (${alternations} altern\xE2ncias recentes).`);
  }
  if (efficiency < 0.2) {
    bull *= 0.84;
    bear *= 0.84;
    reasons.push(`Baixa efici\xEAncia direcional (${formatNum(efficiency * 100, 1)}%) \u2014 ru\xEDdo alto.`);
    basis.push("Efici\xEAncia direcional baixa");
  } else if (efficiency < 0.35) {
    bull *= 0.93;
    bear *= 0.93;
    reasons.push(`Efici\xEAncia direcional moderada (${formatNum(efficiency * 100, 1)}%).`);
  }
  const contradiction = bull > 1 && bear > 1 ? Math.min(bull, bear) / Math.max(bull, bear) : 0;
  if (contradiction > 0.75) {
    bull *= 0.92;
    bear *= 0.92;
    reasons.push("Sinais mistos entre alta e baixa: proje\xE7\xE3o menos confi\xE1vel.");
  }
  const isIndecisionCandle = (c) => {
    if (c.range <= 0) return false;
    const b = bodyPct3(c);
    if (b <= 0.15) return true;
    return b <= 0.28 && upperPct2(c) >= 0.22 && lowerPct2(c) >= 0.22;
  };
  const last3Indecision = last3.length >= 3 && last3.every((c) => isIndecisionCandle(c) && bodyPct3(c) <= 0.28);
  const noBodyLast3 = last3.length >= 3 && last3.every((c) => bodyPct3(c) <= 0.24);
  const touchingKeyLevel = zoneSignal !== null || zoneTouched !== null || nearSupportStruct || nearResistanceStruct || (last.low - recentLow) / range5 <= 0.1 || (recentHigh - last.high) / range5 <= 0.1;
  const stagnation = last3Indecision && noBodyLast3 && !touchingKeyLevel;
  if (stagnation) {
    reasons.push("Estagna\xE7\xE3o extrema: 3+ candles de indecis\xE3o (Doji/Spinning Top) sem corpo relevante e sem toque em zona relevante \u2014 aguardar rompimento.");
    basis.push("Estagna\xE7\xE3o extrema (3+ Doji/Spinning Top sem corpo)");
  }
  const diff = Math.abs(bull - bear);
  const total = bull + bear;
  const dominance = total > 0 ? diff / total : 0;
  const side = bull > bear ? "CALL" : bear > bull ? "PUT" : "WAIT";
  const fadeTrigger = fadeOverrideDir !== "WAIT" && side === fadeOverrideDir;
  const isolatedDoji = lastBody <= 0.15 && Math.abs(lastUp - lastLow) < 0.35 && !zoneSignal && !locationCall && !locationPut && patternScoreByDir.CALL < 1.25 && patternScoreByDir.PUT < 1.25 && !strongTrendUpLocal && !strongTrendDownLocal && !isAltaForte && !isBaixaForte && !isRevFundo && !isRevTopo && !isPullAlta && !isPullBaixa;
  const strongChop = alternations >= 4 && efficiency < 0.2;
  const chopBlocked = strongChop && !zoneSignal && patternScoreByDir.CALL < 1.25 && patternScoreByDir.PUT < 1.25;
  const mixedStructure = context.structureConflict === true || isLateralStruct && /estrutura mista|topos ascendentes.*fundos descendentes|topos descendentes.*fundos ascendentes/i.test(String(context.structureExplanation ?? ""));
  const confirmedSideTrigger = side !== "WAIT" && (strongReversalFor(side) || fadeTrigger);
  const lastInsideBar = !!prev && last.high <= prev.high && last.low >= prev.low;
  const insideBarWait = lastInsideBar && !zoneSignal && !confirmedSideTrigger;
  const volatileMixedWait = mixedStructure && !confirmedSideTrigger;
  const contextWait = insideBarWait || volatileMixedWait;
  let bias = stagnation || isolatedDoji || chopBlocked || contextWait || diff < 0.3 ? "WAIT" : side;
  let direction = "WAIT";
  if (!stagnation && !isolatedDoji && !chopBlocked && !contextWait && diff >= 0.85 && side !== "WAIT") direction = side;
  if (isolatedDoji) reasons.push("Doji isolado sem contexto de zona/tend\xEAncia: abertura e fechamento equivalentes, sem gatilho direcional.");
  if (chopBlocked) reasons.push("Chop forte (altern\xE2ncia alta + efici\xEAncia direcional baixa) sem padr\xE3o/gatilho de zona dominante \u2014 aguardar rompimento com corpo.");
  if (insideBarWait) reasons.push("Inside Bar / Harami sem confirma\xE7\xE3o de rompimento (candle atual dentro do range anterior) \u2014 aguardar rompimento do candle m\xE3e.");
  if (volatileMixedWait) reasons.push("Estrutura mista/vol\xE1til (topos e fundos em expans\xE3o contradit\xF3ria) sem gatilho confirmado \u2014 aguardar defini\xE7\xE3o direcional.");
  const qualityLow = qualityScore !== null ? qualityScore < 40 : false;
  if (qualityLow) {
    reasons.push(`Qualidade visual baixa (${qualityScore}%) reduz confiabilidade do gatilho.`);
    basis.push("Qualidade visual baixa");
    direction = "WAIT";
  }
  const winningDir = direction !== "WAIT" ? direction : bias;
  const winningPatternScore = winningDir === "CALL" ? patternScoreByDir.CALL : winningDir === "PUT" ? patternScoreByDir.PUT : 0;
  const strongPattern = winningDir !== "WAIT" && winningPatternScore >= 1.2;
  const zoneAligned = !!zoneSignal && zoneSignal.direction === winningDir;
  const structureAligned = winningDir === "CALL" && (isAltaForte || isPullAlta || isRevFundo || context.structureDirection === "CALL" && !isLateralStruct) || winningDir === "PUT" && (isBaixaForte || isPullBaixa || isRevTopo || context.structureDirection === "PUT" && !isLateralStruct) || winningDir === "CALL" && (trendUpLocal || !trendDownLocal && nearSupport) || winningDir === "PUT" && (trendDownLocal || !trendUpLocal && nearResistance);
  let confidence = Math.round(
    40 + diff * 8.2 + dominance * 23 + Math.min(candles.length, 80) * 0.08 + (strongPattern ? 6 : 0) + (zoneAligned ? 7 : 0) + (structureAligned ? 4 : 0) + (winningDir !== "WAIT" && guideHits.some((g) => g.direction === winningDir && g.score >= 1.3) && strongPattern ? 2 : 0)
  );
  if (alternations >= 4) confidence -= 7;
  else if (alternations >= 3) confidence -= 3;
  if (efficiency < 0.2) confidence -= 7;
  else if (efficiency < 0.35) confidence -= 3;
  if (contradiction > 0.75) confidence -= 5;
  if (formingProvisional) confidence -= 4;
  if (qualityLow) confidence -= 8;
  if (direction !== "WAIT" && ensemble.consensusDirection === direction) {
    confidence += Math.round(2 + Math.min(3, Math.abs(ensemble.consensusScore) * 4));
  } else if (direction !== "WAIT" && ensemble.consensusDirection !== "WAIT" && ensemble.consensusDirection !== direction) {
    confidence -= 5;
  }
  if (direction !== "WAIT" && fadeTrigger && direction === fadeOverrideDir) {
    confidence += fadeTier === "tier1" ? 7 : fadeTier === "tier2" ? 5 : 3;
  }
  confidence = clamp2(confidence, 15, 88);
  if (stagnation || chopBlocked || insideBarWait) confidence = Math.min(confidence, 50);
  if (volatileMixedWait) confidence = Math.min(confidence, 45);
  if (direction === "WAIT") confidence = Math.min(confidence, 55);
  const triggerConfirmed = direction !== "WAIT" && !qualityLow && !stagnation && confidence >= 55 && diff >= 0.85;
  if (!triggerConfirmed && direction !== "WAIT") {
    reasons.push(`Vi\xE9s ${direction} detectado, mas sem gatilho confirmado (filtro de qualidade) \u2014 aguardar.`);
    direction = "WAIT";
  }
  let bullProb = 50 + (bull - bear) * 6.2;
  bullProb = clamp2(bullProb, 10, 90);
  const indecision = stagnation ? 26 : lastBody < 0.2 ? 12 : lastBody < 0.35 ? 7 : 4;
  const neutralProbRaw = clamp2(indecision + (direction === "WAIT" ? 10 : 0) + (alternations >= 4 ? 5 : 0), 4, 46);
  const rem = 100 - neutralProbRaw;
  bullProb = clamp2(bullProb / 100 * rem, 4, 96);
  let bearProb = clamp2(rem - bullProb, 4, 96);
  const sumP = bullProb + bearProb + neutralProbRaw;
  const nBull = bullProb / sumP * 100;
  const nBear = bearProb / sumP * 100;
  const nNeutral = neutralProbRaw / sumP * 100;
  const baseDir = direction !== "WAIT" ? direction : bias !== "WAIT" ? bias : "WAIT";
  const projectedColor = direction === "CALL" ? "green" : direction === "PUT" ? "red" : "doji";
  const magnitude = momentumLabel(confidence);
  const uncertainty = clamp2(
    5 + (alternations >= 4 ? 6 : alternations >= 3 ? 3 : 0) + (contradiction > 0.75 ? 4 : 0) + (formingProvisional ? 6 : 0) + (qualityLow ? 5 : 0) + (efficiency < 0.35 ? 4 : 0) + (stagnation ? 6 : 0),
    4,
    18
  );
  const confidenceRange = { min: clamp2(confidence - uncertainty, 5, 95), max: clamp2(confidence + uncertainty, 5, 99) };
  const lastClose = last.close;
  const directionSign = baseDir === "CALL" ? 1 : baseDir === "PUT" ? -1 : 0;
  const move = projRangeOf(last5) * (0.35 + dominance * 0.45) * directionSign;
  const projectedClose = clamp2(lastClose + move, 0, 1);
  const projectedOpen = lastClose;
  const projRange = projRangeOf(last5);
  const wickExtraUp = projRange * (baseDir === "PUT" ? 0.28 : 0.18);
  const wickExtraDn = projRange * (baseDir === "CALL" ? 0.28 : 0.18);
  const projectedHigh = clamp2(Math.max(projectedOpen, projectedClose) + wickExtraUp, 0, 1);
  const projectedLow = clamp2(Math.min(projectedOpen, projectedClose) - wickExtraDn, 0, 1);
  const candlesProjection = buildNextCandles({
    baseClose: projectedClose,
    baseRange: projRange,
    direction: baseDir,
    confidence,
    bullProb: nBull,
    bearProb: nBear,
    slope: microSlope5 ?? 0
  });
  const horizons = buildHorizons({
    direction: baseDir,
    confidence,
    bullProb: nBull,
    bearProb: nBear,
    neutralProb: nNeutral,
    baseRange: projRange,
    dominance,
    contradiction,
    isChoppy: alternations >= 4,
    efficiency,
    macroConflict: false,
    reasons
  });
  const deriveLocalTrend = (dir) => {
    if (!dir || dir === "WAIT") return "LATERAL";
    if (trendUp) return dir === "CALL" ? "CONTINUA\xC7\xC3O DE ALTA" : "PULLBACK EM TEND\xCANCIA DE ALTA";
    if (trendDown) return dir === "PUT" ? "CONTINUA\xC7\xC3O DE BAIXA" : "REVERS\xC3O DE ALTA";
    if (dir === "CALL") return nearSupport || isRevFundo ? "REVERS\xC3O DE ALTA" : "CONTINUA\xC7\xC3O DE ALTA";
    return nearResistance || isRevTopo ? "REVERS\xC3O DE BAIXA" : "CONTINUA\xC7\xC3O DE BAIXA";
  };
  let trendProbable;
  if (fadeTrigger && direction === fadeOverrideDir) trendProbable = fadeOverrideDir === "PUT" ? "REVERS\xC3O DE BAIXA" : "REVERS\xC3O DE ALTA";
  else if (isAltaForte) trendProbable = "CONTINUA\xC7\xC3O DE ALTA";
  else if (isBaixaForte) trendProbable = "CONTINUA\xC7\xC3O DE BAIXA";
  else if (isRevTopo) trendProbable = "REVERS\xC3O DE BAIXA";
  else if (isRevFundo) trendProbable = "REVERS\xC3O DE ALTA";
  else if (isPullAlta) trendProbable = "PULLBACK EM TEND\xCANCIA DE ALTA";
  else if (isPullBaixa) trendProbable = "PULLBACK EM TEND\xCANCIA DE BAIXA";
  else if (marketDirection !== "LATERAL") {
    const actionable = direction !== "WAIT" ? direction : bias;
    if (actionable === "CALL") trendProbable = marketDirection === "ALTA" ? "CONTINUA\xC7\xC3O DE ALTA" : "REVERS\xC3O DE ALTA";
    else if (actionable === "PUT") trendProbable = marketDirection === "BAIXA" ? "CONTINUA\xC7\xC3O DE BAIXA" : "REVERS\xC3O DE BAIXA";
    else trendProbable = marketDirection === "ALTA" ? "CONTINUA\xC7\xC3O DE ALTA" : "CONTINUA\xC7\xC3O DE BAIXA";
  } else trendProbable = deriveLocalTrend(direction !== "WAIT" ? direction : bias);
  const zoneType = zoneSignal ? zoneSignal.direction === "PUT" ? "supply" : "demand" : zoneTouched ? zoneTouched : nearSupportStruct || nearSupportLocal ? "support" : nearResistanceStruct || nearResistanceLocal ? "resistance" : "none";
  const zoneLabel = zoneType === "supply" ? supplyZoneLabel ?? "Zona de Supply" : zoneType === "demand" ? demandZoneLabel ?? "Zona de Demanda" : zoneType === "support" ? supportCtx !== null ? `Suporte ${formatNum(supportCtx, 4)}` : "Suporte local (m\xEDnima recente)" : zoneType === "resistance" ? resistanceCtx !== null ? `Resist\xEAncia ${formatNum(resistanceCtx, 4)}` : "Resist\xEAncia local (m\xE1xima recente)" : "Sem zona relevante";
  const zone = {
    type: zoneType,
    label: zoneLabel,
    touched: zoneTouched !== null || !!zoneSignal || touchingKeyLevel,
    signal: zoneSignal ? zoneSignal.patternLabel ?? zoneSignal.label ?? "Revers\xE3o confirmada na zona" : null
  };
  const winningGuide = guideHits.filter((g) => g.direction === winningDir && g.direction !== "WAIT").sort((a, b) => b.score - a.score)[0];
  let triggerLabel;
  if (direction === "WAIT" && stagnation) triggerLabel = "Estagna\xE7\xE3o: Dojis/Spinning Tops sem corpo (aguardar rompimento)";
  else if (direction === "WAIT" && volatileMixedWait) triggerLabel = "Estrutura mista/vol\xE1til sem gatilho confirmado (aguardar)";
  else if (direction === "WAIT" && insideBarWait) triggerLabel = "Inside Bar / Harami sem confirma\xE7\xE3o (aguardar rompimento)";
  else if (direction === "WAIT") triggerLabel = bias !== "WAIT" ? `Vi\xE9s ${bias === "CALL" ? "de Alta" : "de Baixa"} sem confirma\xE7\xE3o` : "Sem gatilho confirmado";
  else if (zoneAligned && zoneSignal) triggerLabel = zoneSignal.patternLabel ?? zoneSignal.label ?? "Revers\xE3o confirmada em zona S/D";
  else if (fadeTrigger && direction === fadeOverrideDir) triggerLabel = fadeOverrideDir === "PUT" ? "Exaust\xE3o compradora (cl\xEDmax) \u2014 revers\xE3o para baixa" : "Exaust\xE3o vendedora (cl\xEDmax) \u2014 revers\xE3o para alta";
  else if (winningGuide) triggerLabel = winningGuide.triggerLabel || winningGuide.name;
  else if (direction === "CALL") triggerLabel = trendUp ? "Continua\xE7\xE3o de Fluxo de Alta" : "Fluxo Comprador (Price Action)";
  else triggerLabel = trendDown ? "Continua\xE7\xE3o de Fluxo de Baixa" : "Fluxo Vendedor (Price Action)";
  let triggerStatus;
  let triggerBasis;
  if (direction === "WAIT") {
    triggerStatus = "wait";
    triggerBasis = bias !== "WAIT" ? `Vi\xE9s ${bias} sem gatilho confirmado (aguardar fechamento)` : "Sem gatilho direcional confirmado";
  } else if (zoneAligned && zoneSignal) {
    triggerStatus = "confirmed";
    triggerBasis = `Gatilho confirmado em zona S/D (${zoneSignal.zoneLabel ?? zoneLabel})`;
  } else if (fadeTrigger && direction === fadeOverrideDir) {
    triggerStatus = currentIsForming ? "provisional" : "confirmed";
    triggerBasis = `Modelo de exaust\xE3o (${fadeTier.toUpperCase()}) ap\xF3s cl\xEDmax de ${fadeOverrideDir === "PUT" ? "alta" : "baixa"}: ${ensemble.fadeReasons[0] ?? "extens\xE3o de curto prazo"}`;
  } else if (winningGuide) {
    triggerStatus = winningGuide.status;
    triggerBasis = winningGuide.status === "confirmed" ? `Padr\xE3o confirmado no ${winningGuide.candleLabel}: ${winningGuide.name}` : currentIsForming ? `Padr\xE3o em forma\xE7\xE3o no ${winningGuide.candleLabel}: ${winningGuide.name} (depende do fechamento do candle atual)` : `Padr\xE3o aguardando confirma\xE7\xE3o no ${winningGuide.candleLabel}: ${winningGuide.name}`;
  } else {
    triggerStatus = currentIsForming ? "provisional" : "confirmed";
    triggerBasis = currentIsForming ? "Fluxo do candle atual em forma\xE7\xE3o (leitura provis\xF3ria)" : "Fluxo/estrutura do candle atual fechado";
  }
  const toChronPattern = (g) => ({
    name: g.name,
    direction: g.direction,
    triggerLabel: g.triggerLabel,
    score: Number(g.score.toFixed(2)),
    status: g.status,
    candleLabel: g.candleLabel,
    category: g.category,
    why: g.why
  });
  const confirmedPatterns = [...guideHits.filter((g) => g.status === "confirmed"), ...confirmedClosedExtra].sort((a, b) => b.score - a.score).map(toChronPattern);
  const provisionalPatterns = guideHits.filter((g) => g.status === "provisional").sort((a, b) => b.score - a.score).map(toChronPattern);
  const currentItem = chronologyItem(last, nCandles - 1, currentIsForming ? "Candle atual (0) \u2014 em forma\xE7\xE3o" : "Candle atual (0) \u2014 \xFAltimo fechado", currentIsForming);
  const lastClosedItem = currentIsForming ? chronologyItem(lastClosedCandle, lastClosedIdx, "Candle -1 (\xFAltimo fechado)", false) : chronologyItem(last, lastClosedIdx, "Candle 0 (\xFAltimo fechado \u2014 igual ao atual)", false);
  const previousItems = [];
  if (currentIsForming) {
    for (let k = 2; k <= 5; k++) {
      const idx = lastClosedIdx - (k - 1);
      if (idx < 0) break;
      previousItems.push(chronologyItem(candles[idx], idx, `Candle -${k}`, false));
    }
  } else {
    for (let k = 1; k <= 4; k++) {
      const idx = lastClosedIdx - k;
      if (idx < 0) break;
      previousItems.push(chronologyItem(candles[idx], idx, `Candle -${k}`, false));
    }
  }
  const closedSequence = closedTail.slice(-5).map(sequenceLetter).join(" ");
  const sequence = currentIsForming ? `${closedSequence} [${sequenceLetter(last)}*]` : closedTail.slice(-6).map(sequenceLetter).join(" ");
  const timeframeUsed = context.timeframe && context.timeframe !== "UNKNOWN" ? context.timeframe : "UNKNOWN";
  const tfMinutes = { M1: 1, M2: 2, M5: 5, M15: 15, M30: 30 };
  let expirationHint;
  if (direction === "WAIT") {
    expirationHint = "Sem entrada: aguardar o fechamento do candle atual e um novo gatilho confirmado.";
  } else if (timeframeUsed === "UNKNOWN") {
    expirationHint = "Timeframe n\xE3o informado: confirmar M1/M2/M5/M15/M30 para expira\xE7\xE3o determin\xEDstica; refer\xEAncia provis\xF3ria de 1 candle ap\xF3s o fechamento.";
  } else {
    const mins = tfMinutes[timeframeUsed] ?? 1;
    expirationHint = triggerStatus === "provisional" ? currentIsForming ? `Confirmar no fechamento do candle atual (${timeframeUsed}): expira\xE7\xE3o de ${mins} min (1 candle) se o gatilho se mantiver; alternativa ${mins * 2} min.` : `Padr\xE3o ainda aguardando confirma\xE7\xE3o (${timeframeUsed}): expira\xE7\xE3o de ${mins} min (1 candle) somente ap\xF3s a confirma\xE7\xE3o; alternativa ${mins * 2} min.` : `Gatilho confirmado: expira\xE7\xE3o de ${mins} min (1 candle em ${timeframeUsed}); alternativa conservadora ${mins * 2} min.`;
  }
  const signalLabel2 = direction === "CALL" ? "COMPRA (ALTA)" : direction === "PUT" ? "VENDA (BAIXA)" : "AGUARDAR";
  const chronology = {
    current: currentItem,
    lastClosed: lastClosedItem,
    previous: previousItems,
    sequence,
    closedSequence,
    sequenceDirection: closedTrend,
    sequenceStrength,
    structure: swing,
    currentVsClosed,
    marketDirection,
    marketDirectionReason,
    closedTrend,
    confirmedPatterns,
    provisionalPatterns,
    triggerStatus,
    triggerBasis,
    timeframeUsed,
    expirationHint,
    signalLabel: signalLabel2
  };
  evidences.push({ label: "Sequ\xEAncia cronol\xF3gica (fechados \u2192 atual)", value: `${sequence} | estrutura: ${upStructure ? "topos/fundos ascendentes" : downStructure ? "topos/fundos descendentes" : "sem HH/HL ou LH/LL claros"} | rumo: ${marketDirection}` });
  evidences.push({ label: "Status do gatilho (confirmado x provis\xF3rio)", value: `${triggerStatus === "confirmed" ? "CONFIRMADO em candle fechado" : triggerStatus === "provisional" ? currentIsForming ? "PROVIS\xD3RIO (depende do fechamento do candle atual)" : "PROVIS\xD3RIO (padr\xE3o aguardando confirma\xE7\xE3o)" : "AGUARDAR"} \u2014 ${triggerBasis}` });
  evidences.push({ label: "Padr\xF5es confirmados (-1) / provis\xF3rios (0)", value: `Confirmados: ${confirmedPatterns.slice(0, 3).map((p) => `${p.name} (${p.direction})`).join(", ") || "nenhum"} | Provis\xF3rios: ${provisionalPatterns.slice(0, 3).map((p) => `${p.name} (${p.direction})`).join(", ") || "nenhum"}` });
  evidences.push({ label: "Orienta\xE7\xE3o de expira\xE7\xE3o (timeframe)", value: expirationHint });
  const trendExplanation = (() => {
    const ctxExpl = typeof context.structureExplanation === "string" && context.structureExplanation.trim().length > 0;
    const parts = [];
    if (ctxExpl && !isLateralStruct) parts.push(context.structureExplanation.trim());
    else {
      const topo = trendUp ? "topos e fundos ascendentes" : trendDown ? "topos e fundos descendentes" : "topos/fundos laterais sem sequ\xEAncia dominante";
      parts.push(`Leitura Price Action: ${topo}; movimento recente ${trendUp ? "comprador" : trendDown ? "vendedor" : "lateral"} nos \xFAltimos candles.`);
    }
    if (zoneSignal) parts.push(`Gatilho confirmado: ${zoneSignal.patternLabel ?? "padr\xE3o de revers\xE3o"} (${zoneSignal.zoneLabel ?? zoneLabel}).`);
    else if (zoneTouched) parts.push(`Pre\xE7o em ${zoneType === "supply" ? "Zona de Supply" : "Zona de Demanda"} (${zoneLabel})${zone.signal ? "" : " aguardando candle de confirma\xE7\xE3o"}.`);
    else if (zoneType === "support") parts.push(`Pre\xE7o testando suporte (${zoneLabel}).`);
    else if (zoneType === "resistance") parts.push(`Pre\xE7o testando resist\xEAncia (${zoneLabel}).`);
    parts.push(`Leitura cronol\xF3gica: ${currentVsClosed}; rumo ${marketDirection === "ALTA" ? "de alta" : marketDirection === "BAIXA" ? "de baixa" : "lateral/indefinido"} (${closedTrend === "ALTA" ? "sequ\xEAncia fechada compradora" : closedTrend === "BAIXA" ? "sequ\xEAncia fechada vendedora" : "sequ\xEAncia fechada mista"}).`);
    if (trendProbable.includes("PULLBACK")) parts.push("Corre\xE7\xE3o curta dentro da tend\xEAncia principal; retomada esperada se o suporte/resist\xEAncia da estrutura segurar.");
    if (stagnation) parts.push("Mercado sem corpo direcional (3+ Dojis/Spinning Tops) \u2014 aguardar rompimento com corpo.");
    if (emaVisual) parts.push(emaBullAligned ? "Indicadores: EMAs alinhadas em alta (EMA20 > EMA50 > EMA100)." : emaBearAligned ? "Indicadores: EMAs alinhadas em baixa (EMA100 < EMA50 < EMA20)." : "Indicadores: EMAs sem alinhamento claro.");
    if (chartFigures.length > 0) {
      const fig = chartFigures[0];
      parts.push(`Figura gr\xE1fica: ${fig.name} (${fig.direction}${fig.confirmed ? ", confirmada" : ", em forma\xE7\xE3o"}).`);
    }
    return parts.join(" ");
  })();
  const entryTiming = direction === "WAIT" ? "AGUARDAR" : formingProvisional ? "AP\xD3S FECHAMENTO DO CANDLE" : secondsLeft !== null && secondsLeft <= 15 ? "NO PR\xD3XIMO CANDLE" : lastClosed ? "IMEDIATA" : "AP\xD3S FECHAMENTO DO CANDLE";
  const refClose = last.close;
  const refHigh = last.high;
  const refLow = last.low;
  const observed = [
    `Candle ATUAL (0${currentIsForming ? " \u2014 em forma\xE7\xE3o" : " \u2014 fechado"}, ${last.color === "green" ? "verde" : last.color === "red" ? "vermelho" : "doji"}): corpo ${formatNum(lastBody * 100, 1)}%, pavio sup ${formatNum(lastUp * 100, 1)}%, pavio inf ${formatNum(lastLow * 100, 1)}%, fechamento relativo ${formatNum(closePos * 100, 0)}% do range.`,
    prev ? `Candle ${currentIsForming ? "-1 (\xFAltimo fechado)" : "ANTERIOR (-1)"} (${prev.color === "green" ? "verde" : prev.color === "red" ? "vermelho" : "doji"}): corpo ${formatNum(prevBody * 100, 1)}%. Rela\xE7\xE3o atual x -1: ${currentVsClosed}.` : "Candle anterior indispon\xEDvel.",
    `Sequ\xEAncia fechada (\xFAltimos 5): ${closedSequence || "N/D"} | estrutura: ${upStructure ? "topos/fundos ascendentes" : downStructure ? "topos/fundos descendentes" : "sem HH/HL ou LH/LL claros"} | rumo: ${marketDirection}.`,
    `Contexto: ${trendUp ? "tend\xEAncia/press\xE3o de alta" : trendDown ? "tend\xEAncia/press\xE3o de baixa" : "lateral"} | zona: ${zoneType === "none" ? "meio do range" : zoneLabel} | efici\xEAncia ${formatNum(efficiency * 100, 1)}% | altern\xE2ncias ${alternations}.`,
    `Padr\xF5es/estrutura: ${guideHits.slice(0, 4).map((g) => `${g.name} (${g.direction}${g.status === "provisional" ? ", provis\xF3rio" : ", confirmado"})`).join(", ") || "nenhum padr\xE3o cl\xE1ssico forte"} | tend\xEAncia prov\xE1vel: ${trendProbable}.`
  ];
  const interpretation = [
    `Vi\xE9s heur\xEDstico: ${bias}${triggerConfirmed ? triggerStatus === "provisional" ? currentIsForming ? " (gatilho provis\xF3rio \u2014 confirmar no fechamento do candle atual)" : " (gatilho provis\xF3rio \u2014 padr\xE3o aguardando confirma\xE7\xE3o)" : " (gatilho confirmado em candle fechado)" : " (sem gatilho \u2014 aguardar confirma\xE7\xE3o)"}. Dire\xE7\xE3o acion\xE1vel: ${direction}.`,
    `Gatilho principal: ${triggerLabel} (${triggerBasis}).`,
    `Leitura cronol\xF3gica: ${currentVsClosed || "sem rela\xE7\xE3o clara entre candle atual e -1"}; rumo do mercado: ${marketDirection} (${closedTrend === "ALTA" ? "sequ\xEAncia fechada compradora" : closedTrend === "BAIXA" ? "sequ\xEAncia fechada vendedora" : "sequ\xEAncia fechada mista"}).`,
    stagnation ? "Estagna\xE7\xE3o extrema detectada: 3+ Dojis/Spinning Tops sem corpo e sem toque em zona relevante." : "Sem estagna\xE7\xE3o extrema: h\xE1 corpo/fluxo ou toque em zona relevante.",
    formingProvisional ? "Candle atual em forma\xE7\xE3o/leitura provis\xF3ria: confirma\xE7\xE3o depende do fechamento." : "Candle atual considerado est\xE1vel para leitura.",
    formingProvisional ? "Candle em forma\xE7\xE3o: vi\xE9s projetado de forma provis\xF3ria; priorizar entrada ap\xF3s fechamento." : `Momento de entrada sugerido: ${entryTiming}.`
  ];
  if (guideHits.length > 0) {
    interpretation.push(`Padr\xF5es confirmados no \xFAltimo fechado (-1): ${confirmedPatterns.slice(0, 3).map((p) => p.name).join(", ") || "nenhum"}. Provis\xF3rios no candle atual (0): ${provisionalPatterns.slice(0, 3).map((p) => p.name).join(", ") || "nenhum"}.`);
  }
  interpretation.push(`Orienta\xE7\xE3o de expira\xE7\xE3o: ${expirationHint}`);
  const hypothesis = [
    `Cen\xE1rio 1 (continua\xE7\xE3o ${baseDir === "CALL" ? "de alta" : baseDir === "PUT" ? "de baixa" : "neutra"}): pr\xF3ximo candle rompe a refer\xEAncia com corpo e fecha fora dela.`,
    "Cen\xE1rio 2 (corre\xE7\xE3o/pullback): o pre\xE7o devolve parte do movimento e busca a zona de origem.",
    "Cen\xE1rio 3 (revers\xE3o): falha no rompimento + pavio de rejei\xE7\xE3o + fechamento contra o candle atual."
  ];
  const whatConfirms = [];
  const whatInvalidates = [];
  if (bias === "CALL" || direction === "WAIT" && trendProbable.includes("ALTA")) {
    whatConfirms.push(`Fechamento do pr\xF3ximo candle acima de ${formatNum(refHigh, 5)} com corpo verde e pavio superior pequeno.`);
    whatInvalidates.push(`Fechamento abaixo de ${formatNum(refLow, 5)} ou pavio superior forte rejeitando a m\xE1xima.`);
  } else if (bias === "PUT" || direction === "WAIT" && trendProbable.includes("BAIXA")) {
    whatConfirms.push(`Fechamento do pr\xF3ximo candle abaixo de ${formatNum(refLow, 5)} com corpo vermelho e pavio inferior pequeno.`);
    whatInvalidates.push(`Fechamento acima de ${formatNum(refHigh, 5)} ou pavio inferior forte rejeitando a m\xEDnima.`);
  } else {
    whatConfirms.push("Aguardar rompimento confirmado de um lado do range com corpo (sem pavio de rejei\xE7\xE3o).");
    whatInvalidates.push("Entrar sem rompimento confirmado em contexto neutro/lateral.");
  }
  whatInvalidates.push("Se o candle atual ainda estiver formando, a leitura \xE9 provis\xF3ria: confirmar no fechamento.");
  const bullScenario = {
    probability: Number(nBull.toFixed(1)),
    heuristicScore: Number(nBull.toFixed(1)),
    target: clamp2(refClose + projRange * (0.4 + dominance * 0.4), 0, 1),
    description: bias === "CALL" ? "Continuidade compradora: pr\xF3ximo candle expande acima da m\xE1xima de refer\xEAncia com corpo verde." : "Corre\xE7\xE3o/revers\xE3o compradora: rejei\xE7\xE3o da m\xEDnima e recupera\xE7\xE3o acima da refer\xEAncia.",
    confirmation: `Fechamento acima de ${formatNum(refHigh, 5)} com corpo comprador.`,
    invalidation: `Perda de ${formatNum(refLow, 5)} ou pavio superior forte com fechamento fraco.`
  };
  const bearScenario = {
    probability: Number(nBear.toFixed(1)),
    heuristicScore: Number(nBear.toFixed(1)),
    target: clamp2(refClose - projRange * (0.4 + dominance * 0.4), 0, 1),
    description: bias === "PUT" ? "Continuidade vendedora: pr\xF3ximo candle expande abaixo da m\xEDnima de refer\xEAncia com corpo vermelho." : "Corre\xE7\xE3o/revers\xE3o vendedora: rejei\xE7\xE3o da m\xE1xima e perda da refer\xEAncia.",
    confirmation: `Fechamento abaixo de ${formatNum(refLow, 5)} com corpo vendedor.`,
    invalidation: `Recupera\xE7\xE3o acima de ${formatNum(refHigh, 5)} ou pavio inferior forte.`
  };
  const neutralScenario = {
    probability: Number(nNeutral.toFixed(1)),
    heuristicScore: Number(nNeutral.toFixed(1)),
    description: "Consolida\xE7\xE3o/indecis\xE3o: candle pequeno, pavios nos dois lados ou perman\xEAncia no range.",
    confirmation: "Candle fechar dentro do range anterior com corpo reduzido.",
    invalidation: "Rompimento com corpo forte e fechamento fora do range."
  };
  const playbookGuide = guideHits.slice(0, 8).map((p) => ({
    name: p.name,
    direction: p.direction,
    confirmation: p.confirmation,
    invalidation: p.invalidation,
    why: p.why
  }));
  const patternMatchesOut = guideHits.map((g) => ({
    name: g.name,
    direction: g.direction,
    score: Number(g.score.toFixed(2)),
    triggerLabel: g.triggerLabel,
    source: g.source,
    why: g.why,
    status: g.status,
    candleLabel: g.candleLabel
  }));
  const encyclopediaOut = encyclopediaMatches.map((m) => ({
    id: m.id,
    name: m.name,
    namePt: m.namePt,
    direction: m.direction,
    category: m.category,
    candleCount: m.candleCount,
    score: m.score,
    reliability: m.reliability,
    confirmed: m.confirmed,
    triggerLabel: m.triggerLabel,
    why: m.why
  }));
  const advancedStructureOut = {
    trend: advancedStructure.trend,
    trendStrength: Number(advancedStructure.trendStrength.toFixed(3)),
    bias: advancedStructure.bias,
    score: Number(advancedStructure.score.toFixed(2)),
    lastBreakKind: advancedStructure.lastBreak?.kind ?? null,
    lastBreakDetail: advancedStructure.lastBreak?.detail ?? null,
    lastSweepDirection: advancedStructure.lastSweep?.direction ?? null,
    lastSweepDetail: advancedStructure.lastSweep?.detail ?? null,
    nearestSupport: advancedStructure.nearestSupport?.price ?? null,
    nearestResistance: advancedStructure.nearestResistance?.price ?? null,
    trendlines: advancedStructure.trendlines.map((t) => t.detail),
    supplyDemand: advancedStructure.supplyDemand.map((z) => z.detail),
    fibonacciZone: advancedStructure.fibonacci?.zone ?? null,
    fibonacciRetracement: advancedStructure.fibonacci ? Number(advancedStructure.fibonacci.retracement.toFixed(4)) : null,
    measuredMove: advancedStructure.measuredMove?.detail ?? null
  };
  const divergencesOut = {
    bias: divergences.bias,
    score: Number(divergences.score.toFixed(2)),
    rsi14: divergences.rsi14,
    rsi7: divergences.rsi7,
    rsiZone: divergences.rsiZone,
    macdHistogram: divergences.macdHistogram,
    events: divergences.events.slice(0, 6).map((e) => ({
      indicator: e.indicator,
      kind: e.kind,
      direction: e.direction,
      strength: Number(e.strength.toFixed(2)),
      detail: e.detail
    }))
  };
  const ensembleOut = {
    consensusScore: Number(ensemble.consensusScore.toFixed(3)),
    consensusDirection: ensemble.consensusDirection,
    consensusConfidence: ensemble.consensusConfidence,
    agreement: Number(ensemble.agreement.toFixed(3)),
    fadeTier: ensemble.fadeTier,
    fadeDirection: ensemble.fadeDirection,
    fadeScore: Number(ensemble.fadeScore.toFixed(3)),
    fadeReasons: ensemble.fadeReasons,
    strategies: ensemble.strategies.map((v) => ({
      id: v.id,
      label: v.label,
      direction: v.direction,
      strength: v.strength,
      weight: v.weight,
      active: v.active,
      detail: v.detail
    }))
  };
  const projection = {
    direction,
    bias,
    biasConfidence: clamp2(Math.round(38 + diff * 9 + dominance * 26), 15, 92),
    confidenceRange,
    triggerConfirmed,
    triggerStatus,
    chronology,
    marketDirection,
    marketDirectionReason,
    expirationHint,
    outputLabel: "SCORE_HEURISTICO",
    confidence,
    projectedClose,
    projectedHigh,
    projectedLow,
    projectedColor,
    magnitude,
    reasoning: reasons.slice(0, 16),
    scenarios: { bull: bullScenario, bear: bearScenario, neutral: neutralScenario },
    candles: candlesProjection,
    horizons,
    basis: (basis.length ? basis : ["Candle atual/anterior + Price Action + estrutura + zonas S/D"]).concat(["Sa\xEDda heur\xEDstica (n\xE3o calibrada como probabilidade real)"]),
    observed,
    interpretation,
    hypothesis,
    whatConfirms,
    whatInvalidates,
    triggerLabel,
    trendProbable,
    trendExplanation,
    zone,
    stagnation,
    entryTiming,
    projectedOHLC: { open: projectedOpen, high: projectedHigh, low: projectedLow, close: projectedClose },
    patternMatches: patternMatchesOut,
    chartFigures: chartFigures.map((f) => ({ name: f.name, direction: f.direction, status: f.status, confirmed: f.confirmed, description: f.description })),
    locationConfluence,
    indicatorConfluence,
    encyclopediaPatterns: encyclopediaOut,
    advancedStructure: advancedStructureOut,
    divergences: divergencesOut,
    ensemble: ensembleOut
  };
  evidences.push({ label: "Vi\xE9s heur\xEDstico", value: bias });
  evidences.push({ label: "Dire\xE7\xE3o acion\xE1vel (gatilho)", value: direction });
  evidences.push({ label: "Gatilho / padr\xE3o principal", value: triggerLabel });
  evidences.push({ label: "Tend\xEAncia prov\xE1vel", value: trendProbable });
  evidences.push({ label: "Ensemble multiestrat\xE9gia (consenso)", value: `${ensembleOut.consensusDirection} (score ${formatNum(ensembleOut.consensusScore, 2)}, confian\xE7a heur\xEDstica ${ensembleOut.consensusConfidence}%, concord\xE2ncia ${formatNum(ensembleOut.agreement * 100, 0)}%)${ensembleOut.fadeTier !== "none" ? ` | exaust\xE3o ${ensembleOut.fadeTier} \u2192 ${ensembleOut.fadeDirection}` : ""}` });
  evidences.push({ label: "Estrutura avan\xE7ada (resumo)", value: `${advancedStructureOut.trend} (for\xE7a ${formatNum(advancedStructureOut.trendStrength, 2)}) | vi\xE9s ${advancedStructureOut.bias} (score ${formatNum(advancedStructureOut.score, 2)})${advancedStructureOut.lastBreakKind ? ` | \xFAltimo evento ${advancedStructureOut.lastBreakKind}` : ""}${advancedStructureOut.fibonacciZone ? ` | Fib ${formatNum((advancedStructureOut.fibonacciRetracement ?? 0) * 100, 1)}% (${advancedStructureOut.fibonacciZone})` : ""}` });
  evidences.push({ label: "Zona acionada", value: `${zone.label}${zone.touched ? " (tocada)" : ""}${zone.signal ? ` \u2014 ${zone.signal}` : ""}` });
  evidences.push({ label: "Score heur\xEDstico da proje\xE7\xE3o", value: `${confidence}% (faixa ${confidenceRange.min}-${confidenceRange.max}%)` });
  evidences.push({ label: "For\xE7a", value: magnitude });
  evidences.push({ label: "Momento de entrada", value: entryTiming });
  evidences.push({ label: "Score Alta/Baixa/Neutra", value: `${nBull.toFixed(1)}% / ${nBear.toFixed(1)}% / ${nNeutral.toFixed(1)}%` });
  evidences.push({ label: "Confirma cen\xE1rio principal", value: whatConfirms[0] || "N/D" });
  evidences.push({ label: "Invalida cen\xE1rio principal", value: whatInvalidates[0] || "N/D" });
  const result = {
    id: "nextCandle",
    name: "IA 15 \u2014 Pr\xF3ximo Candle (Proje\xE7\xE3o)",
    role: "Projeta o pr\xF3ximo candle com Price Action (padr\xF5es + estrutura + zonas S/D), sem depender de indicadores externos (score heur\xEDstico)",
    status: "ok",
    direction,
    technicalConfidence: confidence,
    dataQuality: clamp2(Math.round(Math.min(candles.length, 80) / 80 * 100), 25, 100),
    evidences,
    missing,
    justification: [
      `Pr\xF3ximo candle (heur\xEDstico, Price Action): vi\xE9s ${bias}, dire\xE7\xE3o acion\xE1vel ${direction} (${confidence}%, faixa ${confidenceRange.min}-${confidenceRange.max}%, for\xE7a ${magnitude.toLowerCase()}).`,
      `Gatilho: ${triggerLabel}. Tend\xEAncia prov\xE1vel: ${trendProbable}.`,
      `Base principal: candle atual (${last.color}${currentIsForming ? ", em forma\xE7\xE3o" : ""}) x candle -1 (${lastClosedCandle.color}) \u2014 ${currentVsClosed || "sem rela\xE7\xE3o clara"}; rumo ${marketDirection}; gatilho ${triggerStatus === "provisional" ? "provis\xF3rio (confirmar no fechamento)" : triggerStatus === "confirmed" ? "confirmado em candle fechado" : "aguardando"}.`,
      ...reasons.slice(0, 4)
    ].join(" "),
    meta: {
      bullScore: bull,
      bearScore: bear,
      diff,
      dominance,
      projection,
      nextCandleDirection: direction,
      nextCandleBias: bias,
      nextCandleConfidence: confidence,
      confidenceRange,
      triggerConfirmed,
      triggerLabel,
      trendProbable,
      trendExplanation,
      zone,
      stagnation,
      entryTiming,
      outputLabel: "SCORE_HEURISTICO",
      adx14: adx14v,
      efficiency,
      alternations,
      lastCandleForming,
      secondsLeft,
      triggerStatus,
      triggerBasis,
      chronology,
      marketDirection,
      marketDirectionReason,
      expirationHint,
      playbook: playbookGuide,
      patternMatches: patternMatchesOut,
      chartFigures: chartFigures.map((f) => ({ name: f.name, direction: f.direction, status: f.status, confirmed: f.confirmed, description: f.description })),
      locationConfluence,
      indicatorConfluence,
      encyclopediaPatterns: encyclopediaOut,
      advancedStructure: advancedStructureOut,
      divergences: divergencesOut,
      ensemble: ensembleOut,
      projectedOHLC: { open: projectedOpen, high: projectedHigh, low: projectedLow, close: projectedClose }
    }
  };
  return { result, projection };
  function projRangeOf(cs) {
    const atr14arr = atr(highs, lows, closes, 14);
    const atrLast = lastValue(atr14arr);
    const avgR = avg3(cs.map((c) => c.range));
    return atrLast ?? avgR ?? last.range;
  }
}
function buildNextCandles(params) {
  const out = [];
  const { baseClose, baseRange, direction, confidence, bullProb, bearProb, slope: slope2 } = params;
  for (let i = 1; i <= 3; i++) {
    const decay = i === 1 ? 1 : i === 2 ? 0.78 : 0.62;
    const localConf = clamp2(Math.round(confidence * decay - (i - 1) * 4), 20, 95);
    let dir = direction;
    if (i > 1) {
      const gap = Math.abs(bullProb - bearProb);
      if (gap < 8) dir = "WAIT";
      else if (direction === "WAIT") dir = bullProb > bearProb ? "CALL" : "PUT";
      else dir = direction;
      if (i === 3 && Math.abs(slope2) < baseRange * 0.01 && localConf < 55) dir = "WAIT";
    }
    const color = dir === "CALL" ? "green" : dir === "PUT" ? "red" : "doji";
    const estRange = baseRange * (i === 1 ? 1 : i === 2 ? 0.92 : 0.85);
    const note = i === 1 ? dir === "WAIT" ? "Pr\xF3ximo candle tende a indecis\xE3o/pequena oscila\xE7\xE3o." : `Pr\xF3ximo candle tende a ${dir === "CALL" ? "alta" : "baixa"} com base no candle atual/anterior.` : i === 2 ? dir === "WAIT" ? "Segundo candle pode consolidar antes de definir dire\xE7\xE3o." : `Segundo candle pode manter ${dir === "CALL" ? "press\xE3o compradora" : "press\xE3o vendedora"} se o primeiro confirmar.` : dir === "WAIT" ? "Terceiro candle com maior incerteza; use confirma\xE7\xE3o." : `Terceiro candle projeta continua\xE7\xE3o ${dir === "CALL" ? "altista" : "baixista"}, por\xE9m com incerteza maior.`;
    out.push({ index: i, direction: dir, color, confidence: localConf, estimatedRange: Number(estRange.toFixed(6)), note });
  }
  return out;
}
function buildHorizons(params) {
  const { direction, confidence, bullProb, bearProb, neutralProb, baseRange, dominance, contradiction, isChoppy, efficiency, macroConflict, reasons } = params;
  const horizons = [1, 2, 3, 5];
  return horizons.map((h) => {
    const decay = h === 1 ? 1 : h === 2 ? 0.84 : h === 3 ? 0.7 : 0.52;
    const uncertaintyBoost = h === 1 ? 0 : h === 2 ? 4 : h === 3 ? 8 : 14;
    let pBull = 33.34 + (bullProb - 33.34) * decay;
    let pBear = 33.34 + (bearProb - 33.34) * decay;
    let pNeutral = 100 - pBull - pBear;
    pNeutral = clamp2(pNeutral + uncertaintyBoost + (isChoppy ? 4 : 0) + (contradiction > 0.72 ? 3 : 0) + (efficiency < 0.2 ? 4 : 0), 5, 60);
    const rem = 100 - pNeutral;
    const bullShare = pBull + pBear > 0 ? pBull / (pBull + pBear) : 0.5;
    pBull = clamp2(rem * bullShare, 5, 90);
    pBear = clamp2(rem - pBull, 5, 90);
    const sum2 = pBull + pBear + pNeutral;
    pBull = pBull / sum2 * 100;
    pBear = pBear / sum2 * 100;
    pNeutral = pNeutral / sum2 * 100;
    let dir = direction;
    const top = Math.max(pBull, pBear, pNeutral);
    const gap = Math.abs(pBull - pBear);
    if (pNeutral === top || gap < (h <= 2 ? 6 : 10)) dir = "WAIT";
    else dir = pBull > pBear ? "CALL" : "PUT";
    const conf = clamp2(Math.round(confidence * decay - (isChoppy ? 8 : 0) - (macroConflict ? 4 : 0) - (contradiction > 0.72 ? 4 : 0)), 15, 95);
    const magnitude = conf >= 68 ? "FORTE" : conf >= 48 ? "MODERADA" : "FRACA";
    const rangeEstimate = Number((baseRange * (h === 1 ? 1 : h === 2 ? 1.25 : h === 3 ? 1.55 : 2.1)).toFixed(6));
    const rationale = [];
    if (dir === "CALL") rationale.push("Score heur\xEDstico de alta supera baixa no horizonte, com base no candle atual/anterior + contexto.");
    else if (dir === "PUT") rationale.push("Score heur\xEDstico de baixa supera alta no horizonte, com base no candle atual/anterior + contexto.");
    else rationale.push("Sem vantagem heur\xEDstica clara no horizonte (scores pr\xF3ximos ou neutralidade elevada).");
    if (h >= 3) rationale.push("Incerteza aumenta com o horizonte; usar confirma\xE7\xE3o de candles fechados.");
    if (dominance > 0.35 && dir !== "WAIT") rationale.push("Domin\xE2ncia direcional presente no curto prazo.");
    if (reasons.length > 0) rationale.push(reasons[Math.min(2, reasons.length - 1)]);
    const risks = [];
    if (isChoppy) risks.push("Mercado lateral/choppy pode invalidar a proje\xE7\xE3o.");
    if (contradiction > 0.72) risks.push("Sinais contradit\xF3rios entre indicadores.");
    if (macroConflict) risks.push("Conflito entre micro e macro tend\xEAncia.");
    if (efficiency < 0.2) risks.push("Baixa efici\xEAncia direcional (ru\xEDdo alto).");
    if (h >= 3) risks.push("Horizonte maior reduz confiabilidade da estimativa.");
    if (risks.length === 0) risks.push("Mesmo com conflu\xEAncia, ru\xEDdo/eventos podem alterar o pr\xF3ximo candle.");
    return {
      horizon: h,
      direction: dir,
      confidence: conf,
      probabilityUp: Number(pBull.toFixed(1)),
      probabilityDown: Number(pBear.toFixed(1)),
      probabilityNeutral: Number(pNeutral.toFixed(1)),
      heuristicScoreUp: Number(pBull.toFixed(1)),
      heuristicScoreDown: Number(pBear.toFixed(1)),
      heuristicScoreNeutral: Number(pNeutral.toFixed(1)),
      expectedMagnitude: magnitude,
      rangeEstimate,
      rationale: rationale.slice(0, 4),
      risks: risks.slice(0, 4)
    };
  });
}

// src/lib/engine/dataIntegrity.ts
function sevAction(severity) {
  if (severity === "BLOQUEIA") return "NO_TRADE";
  if (severity === "ALERTA") return "TRADE_COM_CAUTELA";
  return "OK";
}
function actionRank(a) {
  if (a === "NO_TRADE") return 3;
  if (a === "TRADE_COM_CAUTELA") return 2;
  return 1;
}
function maxAction(a, b) {
  return actionRank(a) >= actionRank(b) ? a : b;
}
function fingerprintExtraction(extraction, candles) {
  const base = {
    v: 1,
    w: extraction.imageWidth,
    h: extraction.imageHeight,
    area: extraction.chartArea ? [extraction.chartArea.x, extraction.chartArea.y, extraction.chartArea.width, extraction.chartArea.height] : null,
    n: candles.length,
    scale: extraction.scale,
    // Round to reduce floating noise but keep stable for same extraction output
    c: candles.map((c) => [
      Math.round(c.x * 1e3) / 1e3,
      Math.round(c.open * 1e5) / 1e5,
      Math.round(c.high * 1e5) / 1e5,
      Math.round(c.low * 1e5) / 1e5,
      Math.round(c.close * 1e5) / 1e5,
      c.color[0],
      c.possiblyForming ? 1 : 0
    ])
  };
  const str = JSON.stringify(base);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  return {
    hash: `fnv1a32-${hex}`,
    version: "1",
    candleCount: candles.length,
    width: extraction.imageWidth,
    height: extraction.imageHeight,
    chartArea: extraction.chartArea
  };
}
function computeModuleReadiness(extraction, candles) {
  const n = candles.length;
  const hasCandles = n > 0;
  const ok = extraction.ok;
  const defs = [
    { module: "trend", minCandles: 20, min: 20, extraReason: "EMA50/estrutura exigem hist\xC3\xB3rico m\xC3\xADnimo." },
    { module: "momentum", minCandles: 15, min: 15, extraReason: "RSI/ROC precisam de sequ\xC3\xAAncia m\xC3\xADnima." },
    { module: "bollinger", minCandles: 20, min: 20, extraReason: "Bollinger(20,2) exige 20 candles." },
    { module: "structure", minCandles: 15, min: 15, extraReason: "Piv\xC3\xB4s/suporte-resist\xC3\xAAncia exigem swing points." },
    { module: "priceAction", minCandles: 5, min: 5, extraReason: "Padr\xC3\xB5es de candle exigem ao menos 5 candles." },
    { module: "volumeFlow", minCandles: 10, min: 10, extraReason: "Fluxo por range precisa de hist\xC3\xB3rico m\xC3\xADnimo." },
    { module: "macd", minCandles: 35, min: 35, extraReason: "MACD(12,26,9) precisa de 35+ candles." },
    { module: "stochastic", minCandles: 20, min: 20, extraReason: "Estoc\xC3\xA1stico(14,3,3) precisa de 20 candles." },
    { module: "divergence", minCandles: 30, min: 30, extraReason: "Diverg\xC3\xAAncia RSI/pre\xC3\xA7o precisa de piv\xC3\xB4s e hist\xC3\xB3rico." },
    { module: "nextCandle", minCandles: 10, min: 10, extraReason: "Proje\xC3\xA7\xC3\xA3o precisa de sequ\xC3\xAAncia recente confi\xC3\xA1vel." },
    { module: "visualRecognition", minCandles: 1, min: 1, extraReason: "Depende da imagem/gr\xC3\xA1fico detect\xC3\xA1vel." }
  ];
  return defs.map((d) => {
    const availableCandles = n;
    const baseReady = ok && hasCandles && n >= d.min;
    let ready = baseReady;
    let reason = ready ? `Pronto (${n} candles dispon\xC3\xADveis, m\xC3\xADnimo ${d.min}).` : !ok ? "Extra\xC3\xA7\xC3\xA3o n\xC3\xA3o confi\xC3\xA1vel." : n < d.min ? `Dados insuficientes: ${n}/${d.min} candles. ${d.extraReason}` : `Sem dados suficientes. ${d.extraReason}`;
    if (d.module === "visualRecognition") {
      ready = !!extraction.chartArea && n >= 1;
      reason = ready ? "\xC3\x81rea do gr\xC3\xA1fico detectada para reconhecimento visual." : "\xC3\x81rea do gr\xC3\xA1fico n\xC3\xA3o detectada com seguran\xC3\xA7a.";
    }
    return { module: d.module, ready, reason, minCandles: d.min, availableCandles };
  });
}
function analyzeDataIntegrity(extraction, candles) {
  const issues = [];
  const checks = [];
  const anomalies = [];
  let score = 100;
  const addCheck = (name, ok, detail, penalty = 0, severity = ok ? "INFO" : "ALERTA", action, code) => {
    const finalAction = action ?? (ok ? "OK" : sevAction(severity));
    checks.push({ name, ok, detail, severity: ok ? "INFO" : severity, action: ok ? "OK" : finalAction, code });
    if (!ok) {
      issues.push(`[${severity}] ${detail}`);
      score -= penalty;
    }
  };
  addCheck(
    "Extra\xC3\xA7\xC3\xA3o OK",
    extraction.ok,
    extraction.ok ? "Extra\xC3\xA7\xC3\xA3o visual concluiu com dados m\xC3\xADnimos." : "Extra\xC3\xA7\xC3\xA3o visual n\xC3\xA3o produziu dados m\xC3\xADnimos confi\xC3\xA1veis.",
    35,
    extraction.ok ? "INFO" : "BLOQUEIA",
    extraction.ok ? "OK" : "NO_TRADE",
    "EXTRACTION_OK"
  );
  addCheck(
    "\xC3\x81rea do gr\xC3\xA1fico detectada",
    !!extraction.chartArea,
    extraction.chartArea ? "\xC3\x81rea do gr\xC3\xA1fico identificada." : "\xC3\x81rea do gr\xC3\xA1fico n\xC3\xA3o identificada com seguran\xC3\xA7a.",
    10,
    extraction.chartArea ? "INFO" : "ALERTA",
    extraction.chartArea ? "OK" : "TRADE_COM_CAUTELA",
    "CHART_AREA"
  );
  const minCandlesHard = candles.length >= 5;
  const minCandlesRecommended = candles.length >= 10;
  addCheck(
    "Candles detectados",
    minCandlesRecommended,
    `Candles detectados: ${candles.length}.`,
    minCandlesRecommended ? 0 : minCandlesHard ? 15 : 30,
    minCandlesHard ? "ALERTA" : "BLOQUEIA",
    minCandlesHard ? "TRADE_COM_CAUTELA" : "NO_TRADE",
    "CANDLE_COUNT"
  );
  const qualityOk = extraction.qualityScore >= 35;
  addCheck(
    "Qualidade da imagem",
    qualityOk,
    `Qualidade da imagem: ${extraction.qualityScore}%.`,
    qualityOk ? 0 : extraction.qualityScore >= 20 ? 15 : 25,
    extraction.qualityScore < 20 ? "BLOQUEIA" : "ALERTA",
    extraction.qualityScore < 20 ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "IMAGE_QUALITY"
  );
  let invalidCandleCount = 0;
  let duplicateXCount = 0;
  let zeroRangeCount = 0;
  let outOfBoundsCount = 0;
  const seenX = /* @__PURE__ */ new Set();
  for (const c of candles) {
    const finite = [c.open, c.high, c.low, c.close, c.range, c.body].every(Number.isFinite);
    const ohlcOk = c.high >= Math.max(c.open, c.close) - 1e-4 && c.low <= Math.min(c.open, c.close) + 1e-4 && c.high >= c.low;
    const rangeOk = c.range >= 0 && c.body >= 0 && c.upperWick >= -1e-4 && c.lowerWick >= -1e-4;
    if (!finite || !ohlcOk || !rangeOk) invalidCandleCount++;
    if (c.range <= 1e-5) zeroRangeCount++;
    if (c.open < -0.01 || c.open > 1.01 || c.close < -0.01 || c.close > 1.01 || c.high < -0.01 || c.high > 1.01 || c.low < -0.01 || c.low > 1.01) outOfBoundsCount++;
    const xr = Math.round(c.x);
    if (seenX.has(xr)) duplicateXCount++;
    seenX.add(xr);
  }
  addCheck(
    "OHLC coerente",
    invalidCandleCount === 0,
    invalidCandleCount === 0 ? "Nenhum candle com OHLC inconsistente." : `${invalidCandleCount} candle(s) com OHLC inconsistente/valores inv\xC3\xA1lidos.`,
    invalidCandleCount === 0 ? 0 : Math.min(20, invalidCandleCount * 2),
    invalidCandleCount > Math.max(2, candles.length * 0.15) ? "BLOQUEIA" : "ALERTA",
    invalidCandleCount > Math.max(2, candles.length * 0.15) ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "OHLC_COHERENCE"
  );
  addCheck(
    "Ranges v\xC3\xA1lidos",
    zeroRangeCount <= Math.max(1, Math.floor(candles.length * 0.1)),
    zeroRangeCount === 0 ? "Nenhum candle com range zero." : `${zeroRangeCount} candle(s) com range praticamente zero (poss\xC3\xADvel ru\xC3\xADdo/doji extremo).`,
    zeroRangeCount <= Math.max(1, Math.floor(candles.length * 0.1)) ? 0 : 8,
    "ALERTA",
    "TRADE_COM_CAUTELA",
    "ZERO_RANGE"
  );
  addCheck(
    "Escala normalizada",
    outOfBoundsCount === 0,
    outOfBoundsCount === 0 ? "Valores dentro da escala normalizada esperada." : `${outOfBoundsCount} candle(s) fora da escala normalizada (0-1).`,
    outOfBoundsCount === 0 ? 0 : 10,
    outOfBoundsCount > Math.max(2, candles.length * 0.1) ? "BLOQUEIA" : "ALERTA",
    outOfBoundsCount > Math.max(2, candles.length * 0.1) ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "SCALE_BOUNDS"
  );
  addCheck(
    "Duplicidade de posi\xC3\xA7\xC3\xA3o X",
    duplicateXCount <= Math.max(1, Math.floor(candles.length * 0.1)),
    duplicateXCount === 0 ? "Sem duplicidade relevante de posi\xC3\xA7\xC3\xB5es de candles." : `${duplicateXCount} poss\xC3\xADvel(is) duplicidade(s) de posi\xC3\xA7\xC3\xA3o X (pode indicar sobreposi\xC3\xA7\xC3\xA3o/ru\xC3\xADdo).`,
    duplicateXCount <= Math.max(1, Math.floor(candles.length * 0.1)) ? 0 : 6,
    "ALERTA",
    "TRADE_COM_CAUTELA",
    "DUPLICATE_X"
  );
  let orderIssues = 0;
  for (let i = 1; i < candles.length; i++) {
    if (candles[i].x < candles[i - 1].x) orderIssues++;
  }
  addCheck(
    "Ordem temporal/espacial",
    orderIssues === 0,
    orderIssues === 0 ? "Sequ\xC3\xAAncia de candles em ordem consistente." : `${orderIssues} invers\xC3\xA3o(\xC3\xB5es) de ordem detectadas na sequ\xC3\xAAncia de candles.`,
    orderIssues === 0 ? 0 : 10,
    orderIssues > 3 ? "BLOQUEIA" : "ALERTA",
    orderIssues > 3 ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "ORDER"
  );
  const ranges = candles.map((c) => c.range).filter((v) => Number.isFinite(v));
  const closes = candles.map((c) => c.close).filter((v) => Number.isFinite(v));
  const medianRange = ranges.length ? [...ranges].sort((a, b) => a - b)[Math.floor(ranges.length / 2)] : 0;
  const meanRange = ranges.length ? avg(ranges) : 0;
  const atrProxy = ranges.length >= 14 ? avg(ranges.slice(-14)) : meanRange;
  const outlierThreshold = Math.max(atrProxy * 3, medianRange * 4, 0.12);
  let outlierCount = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (c.range > outlierThreshold && c.range > 0.05) {
      outlierCount++;
      anomalies.push({
        type: "outlier_range",
        severity: "ALERTA",
        action: "TRADE_COM_CAUTELA",
        detail: `Candle ${i} com range outlier (${c.range.toFixed(5)} > limiar ${outlierThreshold.toFixed(5)}; ATR proxy ${atrProxy.toFixed(5)}).`,
        candleIndex: i
      });
    }
  }
  addCheck(
    "Outliers de range",
    outlierCount === 0,
    outlierCount === 0 ? "Sem candles com range outlier extremo." : `${outlierCount} candle(s) com range outlier (poss\xC3\xADvel distor\xC3\xA7\xC3\xA3o de escala/ru\xC3\xADdo).`,
    outlierCount === 0 ? 0 : Math.min(12, outlierCount * 3),
    outlierCount > Math.max(2, candles.length * 0.1) ? "BLOQUEIA" : "ALERTA",
    outlierCount > Math.max(2, candles.length * 0.1) ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "OUTLIER_RANGE"
  );
  let gapCount = 0;
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1];
    const cur = candles[i];
    const gap = Math.abs(cur.open - prev.close);
    const gapLimit = Math.max(atrProxy * 3, medianRange * 4, 0.15);
    if (gap > gapLimit) {
      gapCount++;
      anomalies.push({
        type: "impossible_gap",
        severity: "ALERTA",
        action: "TRADE_COM_CAUTELA",
        detail: `Gap anormal entre candle ${i - 1} e ${i} (gap ${gap.toFixed(5)} > limiar ${gapLimit.toFixed(5)}).`,
        candleIndex: i
      });
    }
  }
  addCheck(
    "Gaps anormais",
    gapCount === 0,
    gapCount === 0 ? "Sem gaps imposs\xC3\xADveis/anormais na sequ\xC3\xAAncia." : `${gapCount} gap(s) anormal(is) detectado(s) entre candles.`,
    gapCount === 0 ? 0 : Math.min(12, gapCount * 4),
    gapCount > 2 ? "BLOQUEIA" : "ALERTA",
    gapCount > 2 ? "NO_TRADE" : "TRADE_COM_CAUTELA",
    "IMPOSSIBLE_GAP"
  );
  const closeStd = closes.length >= 5 ? stdDev(closes.slice(-Math.min(30, closes.length))) : 0;
  const rangeStd = ranges.length >= 5 ? stdDev(ranges.slice(-Math.min(30, ranges.length))) : 0;
  const uniqueCloses = new Set(closes.map((v) => v.toFixed(5))).size;
  const uniqueRanges = new Set(ranges.map((v) => v.toFixed(5))).size;
  const lowVariance = closes.length >= 10 && closeStd < 2e-3 && rangeStd < 1e-3;
  const staticLike = closes.length >= 10 && (uniqueCloses <= Math.max(2, Math.floor(closes.length * 0.1)) || uniqueRanges <= 2);
  const nonChartLike = !extraction.ok || candles.length < 5 || extraction.qualityScore < 15 && candles.length < 10;
  const corruptedLike = invalidCandleCount > Math.max(3, candles.length * 0.25) || outOfBoundsCount > Math.max(3, candles.length * 0.25);
  if (lowVariance || staticLike) {
    anomalies.push({
      type: "static_sequence",
      severity: "BLOQUEIA",
      action: "NO_TRADE",
      detail: `Sequ\xC3\xAAncia com baixa vari\xC3\xA2ncia (closeStd=${closeStd.toFixed(6)}, rangeStd=${rangeStd.toFixed(6)}, uniqueCloses=${uniqueCloses}, uniqueRanges=${uniqueRanges}). Poss\xC3\xADvel imagem est\xC3\xA1tica/ru\xC3\xADdo.`
    });
  }
  if (corruptedLike) {
    anomalies.push({
      type: "corrupted_data",
      severity: "BLOQUEIA",
      action: "NO_TRADE",
      detail: `Dados corrompidos/inconsistentes (invalidOHLC=${invalidCandleCount}, outOfBounds=${outOfBoundsCount}).`
    });
  }
  if (nonChartLike) {
    anomalies.push({
      type: "non_chart",
      severity: "BLOQUEIA",
      action: "NO_TRADE",
      detail: `Imagem provavelmente n\xC3\xA3o \xC3\xA9 gr\xC3\xA1fico v\xC3\xA1lido (ok=${extraction.ok}, candles=${candles.length}, qualidade=${extraction.qualityScore}).`
    });
  }
  addCheck(
    "Vari\xC3\xA2ncia m\xC3\xADnima (anti-est\xC3\xA1tico)",
    !(lowVariance || staticLike),
    !(lowVariance || staticLike) ? `Varia\xC3\xA7\xC3\xA3o de pre\xC3\xA7o compat\xC3\xADvel com gr\xC3\xA1fico (closeStd=${closeStd.toFixed(6)}).` : `Sequ\xC3\xAAncia com baixa vari\xC3\xA2ncia / aspecto est\xC3\xA1tico (closeStd=${closeStd.toFixed(6)}, rangeStd=${rangeStd.toFixed(6)}).`,
    !(lowVariance || staticLike) ? 0 : 30,
    "BLOQUEIA",
    "NO_TRADE",
    "STATIC_SEQUENCE"
  );
  addCheck(
    "Imagem parece gr\xC3\xA1fico v\xC3\xA1lido",
    !nonChartLike,
    !nonChartLike ? "Sinais m\xC3\xADnimos compat\xC3\xADveis com gr\xC3\xA1fico de candles." : "Sinais insuficientes de gr\xC3\xA1fico v\xC3\xA1lido (poss\xC3\xADvel imagem n\xC3\xA3o-gr\xC3\xA1fico/corrompida).",
    !nonChartLike ? 0 : 35,
    "BLOQUEIA",
    "NO_TRADE",
    "NON_CHART"
  );
  for (const qi of extraction.qualityIssues) {
    issues.push(`[ALERTA] Qualidade extra\xC3\xA7\xC3\xA3o: ${qi}`);
    score -= 3;
    anomalies.push({
      type: "scale_distortion",
      severity: "ALERTA",
      action: "TRADE_COM_CAUTELA",
      detail: `Qualidade extra\xC3\xA7\xC3\xA3o: ${qi}`
    });
  }
  const last = candles[candles.length - 1];
  if (last?.possiblyForming) {
    issues.push("[ALERTA] \xC3\u0161ltimo candle possivelmente em forma\xC3\xA7\xC3\xA3o; confirma\xC3\xA7\xC3\xA3o no fechamento \xC3\xA9 recomendada.");
    score -= 6;
    checks.push({ name: "\xC3\u0161ltimo candle fechado", ok: false, detail: "\xC3\u0161ltimo candle possivelmente em forma\xC3\xA7\xC3\xA3o (borda/incompleto).", severity: "ALERTA", action: "TRADE_COM_CAUTELA", code: "LAST_CANDLE_FORMING" });
    anomalies.push({
      type: "insufficient_data",
      severity: "ALERTA",
      action: "TRADE_COM_CAUTELA",
      detail: "\xC3\u0161ltimo candle possivelmente em forma\xC3\xA7\xC3\xA3o (borda direita).",
      candleIndex: candles.length - 1
    });
  } else {
    checks.push({ name: "\xC3\u0161ltimo candle fechado", ok: true, detail: "Sem ind\xC3\xADcio forte de candle incompleto na borda direita.", severity: "INFO", action: "OK", code: "LAST_CANDLE_FORMING" });
  }
  const moduleReadiness = computeModuleReadiness(extraction, candles);
  const notReady = moduleReadiness.filter((m) => !m.ready);
  if (notReady.length > 0) {
    issues.push(`[INFO] M\xC3\xB3dulos sem dados m\xC3\xADnimos: ${notReady.map((m) => m.module).join(", ")}.`);
  }
  const fingerprint = fingerprintExtraction(extraction, candles);
  score = clamp2(Math.round(score), 0, 100);
  let recommendedAction = "OK";
  for (const c of checks) {
    if (!c.ok && c.action) recommendedAction = maxAction(recommendedAction, c.action);
  }
  for (const a of anomalies) {
    recommendedAction = maxAction(recommendedAction, a.action);
  }
  if (corruptedLike || nonChartLike || (lowVariance || staticLike)) recommendedAction = "NO_TRADE";
  if (candles.length < 5 || !extraction.ok) recommendedAction = "NO_TRADE";
  const severitySummary = {
    bloqueia: checks.filter((c) => !c.ok && c.severity === "BLOQUEIA").length + anomalies.filter((a) => a.severity === "BLOQUEIA").length,
    alerta: checks.filter((c) => !c.ok && c.severity === "ALERTA").length + anomalies.filter((a) => a.severity === "ALERTA").length,
    info: checks.filter((c) => c.severity === "INFO").length
  };
  const dataClass = corruptedLike || nonChartLike || (lowVariance || staticLike) ? "corrompido" : !extraction.ok || candles.length < 10 ? "insuficiente" : "suficiente";
  const status = recommendedAction === "NO_TRADE" ? "critical" : recommendedAction === "TRADE_COM_CAUTELA" || score < 75 ? "warning" : "ok";
  const report = {
    status,
    score,
    issues: Array.from(new Set(issues)),
    checks,
    recommendedAction,
    severitySummary,
    anomalies,
    moduleReadiness,
    fingerprint,
    dataClass
  };
  const topAnomalies = anomalies.slice(0, 4).map((a) => a.detail);
  const blockedModules = moduleReadiness.filter((m) => !m.ready).map((m) => m.module);
  const result = {
    id: "dataIntegrity",
    name: "IA 00 - Integridade dos Dados",
    role: "Valida qualidade dos dados extra\xC3\xADdos (OHLC, duplicidade, ordem, completude, outliers e prontid\xC3\xA3o por m\xC3\xB3dulo)",
    status: status === "critical" ? "blocked" : "ok",
    direction: "WAIT",
    technicalConfidence: score,
    dataQuality: score,
    evidences: [
      { label: "Status integridade", value: status.toUpperCase() },
      { label: "Score integridade", value: `${score}/100` },
      { label: "A\xC3\xA7\xC3\xA3o recomendada", value: recommendedAction },
      { label: "Classe dos dados", value: dataClass },
      { label: "Candles v\xC3\xA1lidos (amostra)", value: `${Math.max(0, candles.length - invalidCandleCount)}/${candles.length}` },
      { label: "Duplicidades X", value: String(duplicateXCount) },
      { label: "Inconsist\xC3\xAAncias OHLC", value: String(invalidCandleCount) },
      { label: "Anomalias detectadas", value: String(anomalies.length) },
      { label: "M\xC3\xB3dulos sem prontid\xC3\xA3o", value: blockedModules.length > 0 ? blockedModules.join(", ") : "nenhum" },
      { label: "Fingerprint extra\xC3\xA7\xC3\xA3o", value: fingerprint.hash }
    ],
    missing: [
      ...report.issues.filter((i) => /nÃ£o identificad|insuficiente|incompleto|formaÃ§Ã£o|corrompid|nÃ£o-grÃ¡fico/i.test(i)).slice(0, 8),
      ...notReady.slice(0, 6).map((m) => `M\xC3\xB3dulo ${m.module}: ${m.reason}`)
    ],
    justification: report.issues.length === 0 ? "Dados visuais consistentes para an\xC3\xA1lise. Ainda assim, a extra\xC3\xA7\xC3\xA3o \xC3\xA9 baseada em imagem (normaliza\xC3\xA7\xC3\xA3o visual), n\xC3\xA3o em feed oficial da corretora." : `Foram detectados pontos de aten\xC3\xA7\xC3\xA3o na integridade dos dados (${recommendedAction}): ${[...report.issues.slice(0, 4), ...topAnomalies].slice(0, 5).join(" | ")}`,
    meta: { report }
  };
  return { report, result };
}

// src/lib/engine/confirmation.ts
function getMeta2(s) {
  return s?.meta && typeof s.meta === "object" ? s.meta : {};
}
function risk(type, severity, message, code) {
  return { type, severity, message, code };
}
function profileThresholds(profile) {
  switch (profile) {
    case "agressivo":
      return {
        minAgreement: 0.35,
        maxContradictions: 3,
        maxRiskFlags: 6,
        minConfluence: 2,
        minRR: 0.8,
        qualityNoTrade: 15,
        chopAdxMax: 14,
        chopBandwidthMax: 8e-3
      };
    case "moderado":
      return {
        minAgreement: 0.4,
        maxContradictions: 2,
        maxRiskFlags: 5,
        minConfluence: 2,
        minRR: 1,
        qualityNoTrade: 18,
        chopAdxMax: 16,
        chopBandwidthMax: 0.01
      };
    case "conservador":
    default:
      return {
        minAgreement: 0.45,
        maxContradictions: 2,
        maxRiskFlags: 4,
        minConfluence: 3,
        minRR: 1.2,
        qualityNoTrade: 20,
        chopAdxMax: 18,
        chopBandwidthMax: 0.012
      };
  }
}
function analyzeConfirmation(input) {
  const { specialists, candles, extraction, dataIntegrity } = input;
  const riskProfile = input.riskProfile ?? "conservador";
  const th = profileThresholds(riskProfile);
  const evidences = [];
  const missing = [];
  const reasons = [];
  const riskFlags = [];
  const confirmations = [];
  const contradictions = [];
  const riskItems = [];
  const checklist = [];
  const usable = specialists.filter((s) => s.status === "ok" && !["visual", "confirmation", "dataIntegrity"].includes(s.id));
  const calls = usable.filter((s) => s.direction === "CALL");
  const puts = usable.filter((s) => s.direction === "PUT");
  const waits = usable.filter((s) => s.direction === "WAIT");
  evidences.push({ label: "Especialistas utiliz\xE1veis", value: String(usable.length) });
  evidences.push({ label: "CALL / PUT / WAIT", value: `${calls.length} / ${puts.length} / ${waits.length}` });
  evidences.push({ label: "Perfil de risco", value: riskProfile });
  const nextSpec = specialists.find((s) => s.id === "nextCandle");
  const nextSpecMeta = getMeta2(nextSpec);
  const nextSpecConf = typeof nextSpecMeta.nextCandleConfidence === "number" ? nextSpecMeta.nextCandleConfidence : nextSpec?.technicalConfidence ?? 0;
  const nextSpecDir = nextSpec?.direction === "CALL" || nextSpec?.direction === "PUT" ? nextSpec.direction : "WAIT";
  const paStrongTrigger = nextSpec?.status === "ok" && nextSpecMeta.triggerConfirmed === true && nextSpecMeta.stagnation !== true && nextSpecDir !== "WAIT" && nextSpecConf >= 60;
  const tallyDominant = calls.length > puts.length ? "CALL" : puts.length > calls.length ? "PUT" : "WAIT";
  const dominant = paStrongTrigger ? nextSpecDir : tallyDominant;
  const dominantCount = dominant === "CALL" ? calls.length : dominant === "PUT" ? puts.length : 0;
  const oppositeCount = dominant === "CALL" ? puts.length : dominant === "PUT" ? calls.length : Math.max(calls.length, puts.length);
  const agreementRatio = paStrongTrigger ? Math.max(usable.length > 0 ? dominantCount / usable.length : 0, 0.5) : usable.length > 0 ? dominantCount / usable.length : 0;
  if (paStrongTrigger) {
    confirmations.push(`Gatilho forte de Pr\xF3ximo Candle (${nextSpecDir}, ${nextSpecConf}%): ${String(nextSpecMeta.triggerLabel ?? "padr\xE3o de Price Action confirmado")}.`);
  }
  if (dominant !== "WAIT") {
    evidences.push({ label: "Dire\xE7\xE3o dominante", value: `${dominant} (${dominantCount}/${usable.length})` });
    evidences.push({ label: "Concord\xE2ncia", value: `${formatNum(agreementRatio * 100, 1)}%` });
  } else {
    evidences.push({ label: "Dire\xE7\xE3o dominante", value: "Sem domin\xE2ncia" });
  }
  if (dataIntegrity.recommendedAction === "NO_TRADE" || dataIntegrity.dataClass === "corrompido" || dataIntegrity.status === "critical") {
    const msg = `Integridade dos dados cr\xEDtica (${dataIntegrity.score}/100, a\xE7\xE3o=${dataIntegrity.recommendedAction}, classe=${dataIntegrity.dataClass}).`;
    riskFlags.push(msg);
    contradictions.push("Dados insuficientes/corrompidos para confirmar qualquer sinal.");
    riskItems.push(risk("RISCO_DADO", "BLOQUEIA", msg, "DATA_INTEGRITY_CRITICAL"));
  } else if (dataIntegrity.status === "warning" || dataIntegrity.recommendedAction === "TRADE_COM_CAUTELA") {
    const msg = `Integridade dos dados com alertas (${dataIntegrity.score}/100, a\xE7\xE3o=${dataIntegrity.recommendedAction}).`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_DADO", "ALERTA", msg, "DATA_INTEGRITY_WARNING"));
  } else {
    confirmations.push(`Integridade dos dados aceit\xE1vel (${dataIntegrity.score}/100).`);
  }
  if (dataIntegrity.anomalies?.length) {
    for (const a of dataIntegrity.anomalies.slice(0, 4)) {
      const msg = `Anomalia [${a.severity}] ${a.type}: ${a.detail}`;
      riskFlags.push(msg);
      riskItems.push(risk("RISCO_DADO", a.severity, msg, `ANOMALY_${a.type.toUpperCase()}`));
    }
  }
  const blockedModules = (dataIntegrity.moduleReadiness ?? []).filter((m) => !m.ready);
  if (blockedModules.length > 0) {
    missing.push(...blockedModules.slice(0, 6).map((m) => `M\xF3dulo ${m.module} sem dados m\xEDnimos: ${m.reason}`));
    const msg = `M\xF3dulos sem prontid\xE3o: ${blockedModules.map((m) => m.module).join(", ")}`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_DADO", "ALERTA", msg, "MODULES_NOT_READY"));
  }
  if (extraction.qualityScore < 35) {
    const msg = `Qualidade visual baixa (${extraction.qualityScore}%).`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_DADO", extraction.qualityScore < th.qualityNoTrade ? "BLOQUEIA" : "ALERTA", msg, "LOW_IMAGE_QUALITY"));
  }
  if (candles.length < 20) {
    const shortSampleBlocks = candles.length < 12 && !(paStrongTrigger && candles.length >= 8);
    const msg = shortSampleBlocks ? `Amostra curta (${candles.length} candles).` : `Amostra curta (${candles.length} candles): leitura sustentada por gatilho forte de Price Action, por\xE9m abaixo do ideal (20 candles).`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_DADO", shortSampleBlocks ? "BLOQUEIA" : "ALERTA", msg, "SHORT_SAMPLE"));
  }
  if (extraction.timeframe === "UNKNOWN") {
    const msg = "Timeframe n\xE3o identificado (expira\xE7\xE3o/entrada devem ser confirmadas manualmente).";
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_EXECUCAO", "ALERTA", msg, "UNKNOWN_TIMEFRAME"));
  }
  if (extraction.marketType === "otc") {
    const msg = "Mercado OTC: maior ru\xEDdo/manipula\xE7\xE3o potencial.";
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "OTC_MARKET"));
  }
  const last = candles[candles.length - 1];
  const candleClosed = !last?.possiblyForming;
  if (last?.possiblyForming) {
    const msg = "\xDAltimo candle possivelmente em forma\xE7\xE3o.";
    riskFlags.push(msg);
    contradictions.push("Sinal sem confirma\xE7\xE3o do fechamento do candle atual.");
    riskItems.push(risk("RISCO_EXECUCAO", "ALERTA", msg, "CANDLE_FORMING"));
  } else {
    confirmations.push("\xDAltimo candle aparenta estar fechado (sem flag de forma\xE7\xE3o).");
  }
  if (dominant !== "WAIT" && oppositeCount > 0) {
    const ratioOpp = oppositeCount / Math.max(1, dominantCount);
    if (ratioOpp >= 0.7) {
      const msg = `Alta contradi\xE7\xE3o: ${oppositeCount} especialista(s) contra ${dominantCount} a favor.`;
      contradictions.push(msg);
      riskItems.push(risk("RISCO_CONFLITO", "BLOQUEIA", msg, "HIGH_CONTRADICTION"));
    } else if (ratioOpp >= 0.4) {
      const msg = `Contradi\xE7\xE3o moderada: ${oppositeCount} especialista(s) na dire\xE7\xE3o oposta.`;
      contradictions.push(msg);
      riskItems.push(risk("RISCO_CONFLITO", "ALERTA", msg, "MODERATE_CONTRADICTION"));
    }
  }
  const regime = specialists.find((s) => s.id === "regime");
  const regimeMeta = getMeta2(regime);
  const regimeAvoid = input.regimeAvoid ?? !!regimeMeta.avoid;
  const regimeLabel = input.regimeLabel ?? String(regimeMeta.regimeLabel ?? "");
  const adx14 = input.adx14 ?? (typeof regimeMeta.adx14 === "number" ? regimeMeta.adx14 : null);
  if (regime?.status === "ok" && regimeAvoid) {
    const msg = `Regime desfavor\xE1vel: ${String(regimeMeta.avoidReason ?? regimeMeta.regimeLabel ?? "evitar")}.`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_MERCADO", "BLOQUEIA", msg, "REGIME_AVOID"));
  } else if (regime?.status === "ok") {
    confirmations.push(`Regime n\xE3o bloqueante (${regimeLabel || "ok"}).`);
  }
  const trend = specialists.find((s) => s.id === "trend");
  const pa = specialists.find((s) => s.id === "priceAction");
  const structure = specialists.find((s) => s.id === "structure");
  if (trend?.status === "ok" && pa?.status === "ok" && trend.direction !== "WAIT" && pa.direction !== "WAIT" && trend.direction !== pa.direction) {
    const msg = `Tend\xEAncia (${trend.direction}) e Price Action (${pa.direction}) em conflito.`;
    contradictions.push(msg);
    riskItems.push(risk("RISCO_CONFLITO", "ALERTA", msg, "TREND_PA_CONFLICT"));
  }
  if (trend?.status === "ok" && structure?.status === "ok" && trend.direction !== "WAIT" && structure.direction !== "WAIT" && trend.direction !== structure.direction) {
    const msg = `Tend\xEAncia (${trend.direction}) e Estrutura (${structure.direction}) em conflito.`;
    contradictions.push(msg);
    riskItems.push(risk("RISCO_CONFLITO", "ALERTA", msg, "TREND_STRUCTURE_CONFLICT"));
  }
  const momentum2 = specialists.find((s) => s.id === "momentum");
  const mMeta = getMeta2(momentum2);
  const rsi14 = typeof mMeta.rsi14 === "number" ? mMeta.rsi14 : null;
  const rsi14Prev = typeof mMeta.rsi14Prev === "number" ? mMeta.rsi14Prev : null;
  if (rsi14 !== null) {
    if (rsi14 > 70 && dominant === "CALL" && !(rsi14Prev !== null && rsi14 < rsi14Prev)) {
      const msg = "RSI em sobrecompra sem confirma\xE7\xE3o de queda; CALL pode estar atrasado.";
      riskFlags.push(msg);
      riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "RSI_OVERBOUGHT_NO_TURN"));
    }
    if (rsi14 < 30 && dominant === "PUT" && !(rsi14Prev !== null && rsi14 > rsi14Prev)) {
      const msg = "RSI em sobrevenda sem confirma\xE7\xE3o de alta; PUT pode estar atrasado.";
      riskFlags.push(msg);
      riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "RSI_OVERSOLD_NO_TURN"));
    }
  }
  const boll = specialists.find((s) => s.id === "bollinger");
  const bMeta = getMeta2(boll);
  const touchedUpper = !!bMeta.touchedUpper;
  const touchedLower = !!bMeta.touchedLower;
  const upperRejection = !!bMeta.upperRejection;
  const lowerRejection = !!bMeta.lowerRejection;
  if (dominant === "CALL" && touchedUpper && !lowerRejection) {
    const msg = "Pre\xE7o tocou banda superior; CALL sem rejei\xE7\xE3o inferior/retorno claro.";
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "UPPER_TOUCH_NO_REJECTION"));
  }
  if (dominant === "PUT" && touchedLower && !upperRejection) {
    const msg = "Pre\xE7o tocou banda inferior; PUT sem rejei\xE7\xE3o superior/retorno claro.";
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "LOWER_TOUCH_NO_REJECTION"));
  }
  const paMeta = getMeta2(pa);
  const patterns = Array.isArray(paMeta.patterns) ? paMeta.patterns : [];
  const directionalPatterns = patterns.filter((p) => p?.direction === dominant && dominant !== "WAIT");
  const confirmedDirectional = directionalPatterns.filter((p) => p?.confirmed);
  if (dominant !== "WAIT" && directionalPatterns.length > 0 && confirmedDirectional.length === 0) {
    const msg = `Padr\xF5es de ${dominant} detectados, mas sem confirma\xE7\xE3o forte.`;
    riskFlags.push(msg);
    riskItems.push(risk("RISCO_CONFLITO", "ALERTA", msg, "PA_UNCONFIRMED"));
  }
  if (confirmedDirectional.length > 0) confirmations.push(`Price Action com ${confirmedDirectional.length} padr\xE3o(\xF5es) confirmado(s) a favor de ${dominant}.`);
  if (trend?.status === "ok" && trend.direction === dominant && dominant !== "WAIT") {
    confirmations.push(`Tend\xEAncia alinhada com ${dominant}.`);
  }
  if (structure?.status === "ok" && structure.direction === dominant && dominant !== "WAIT") {
    confirmations.push(`Estrutura alinhada com ${dominant}.`);
  }
  const next = specialists.find((s) => s.id === "nextCandle");
  if (next?.status === "ok" && dominant !== "WAIT" && next.direction !== "WAIT" && next.direction !== dominant) {
    const msg = `Pr\xF3ximo candle projetado (${next.direction}) diverge da dire\xE7\xE3o dominante (${dominant}).`;
    contradictions.push(msg);
    riskItems.push(risk("RISCO_CONFLITO", "ALERTA", msg, "NEXT_CANDLE_DIVERGENCE"));
  } else if (next?.status === "ok" && dominant !== "WAIT" && next.direction === dominant) {
    confirmations.push(`Proje\xE7\xE3o do pr\xF3ximo candle concorda com ${dominant}.`);
  }
  const tMeta = getMeta2(trend);
  const distEma20Pct = typeof tMeta.distEma20Pct === "number" ? tMeta.distEma20Pct : null;
  if (distEma20Pct !== null) {
    if (dominant === "CALL" && distEma20Pct > 1.5) {
      const msg = "Pre\xE7o esticado acima da EMA 20 (risco de corre\xE7\xE3o).";
      riskFlags.push(msg);
      riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "OVEREXTENDED_UP"));
    }
    if (dominant === "PUT" && distEma20Pct < -1.5) {
      const msg = "Pre\xE7o esticado abaixo da EMA 20 (risco de corre\xE7\xE3o).";
      riskFlags.push(msg);
      riskItems.push(risk("RISCO_MERCADO", "ALERTA", msg, "OVEREXTENDED_DOWN"));
    }
  }
  const bbPercentB = input.bbPercentB ?? (typeof bMeta.percentB === "number" ? bMeta.percentB : null);
  const bbBandwidth = input.bbBandwidth ?? (typeof bMeta.bandwidth === "number" ? bMeta.bandwidth : null);
  const hasClearTrigger = input.hasClearTrigger ?? (paStrongTrigger || confirmedDirectional.length > 0 || dominant !== "WAIT" && agreementRatio >= 0.55);
  const inMiddleRange = bbPercentB !== null && bbPercentB >= 0.4 && bbPercentB <= 0.6;
  const lowAdx = adx14 !== null && adx14 < th.chopAdxMax;
  const narrowBands = bbBandwidth !== null && bbBandwidth < th.chopBandwidthMax;
  const noTradeZone = inMiddleRange && lowAdx && narrowBands && !hasClearTrigger;
  if (noTradeZone) {
    const msg = `No-trade zone detectada: pre\xE7o no meio da faixa (BB%B ${bbPercentB !== null ? formatNum(bbPercentB, 2) : "N/D"}), ADX baixo (${adx14 !== null ? formatNum(adx14, 1) : "N/D"}), bandas estreitas (${bbBandwidth !== null ? formatNum(bbBandwidth, 4) : "N/D"}) e sem gatilho claro.`;
    riskFlags.push(msg);
    contradictions.push("Condi\xE7\xE3o de n\xE3o-opera\xE7\xE3o: mercado sem borda estat\xEDstica clara.");
    riskItems.push(risk("RISCO_MERCADO", "BLOQUEIA", msg, "NO_TRADE_ZONE"));
  }
  const rr = typeof input.riskRewardRatio === "number" ? input.riskRewardRatio : null;
  const rrOk = rr === null ? null : rr >= th.minRR;
  const confluenceOk = dominantCount >= th.minConfluence && agreementRatio >= th.minAgreement;
  const noCriticalConflict = !riskItems.some((r) => r.type === "RISCO_CONFLITO" && r.severity === "BLOQUEIA") && !(dominant !== "WAIT" && oppositeCount >= Math.max(2, dominantCount));
  const regimeOk = !regimeAvoid;
  const checklistItems = [
    { id: "candle_closed", label: "Candle fechado (n\xE3o em forma\xE7\xE3o)", ok: candleClosed, detail: candleClosed ? "\xDAltimo candle n\xE3o marcado como em forma\xE7\xE3o." : "\xDAltimo candle possivelmente em forma\xE7\xE3o.", critical: true },
    { id: "regime_ok", label: "Regime de mercado favor\xE1vel", ok: regimeOk, detail: regimeOk ? `Regime ok (${regimeLabel || "n\xE3o bloqueante"}).` : `Regime desfavor\xE1vel (${regimeLabel || "bloqueado"}).`, critical: true },
    { id: "no_critical_conflict", label: "Sem conflito cr\xEDtico entre especialistas", ok: noCriticalConflict, detail: noCriticalConflict ? "Sem conflito cr\xEDtico detectado." : "Conflito cr\xEDtico/domin\xE2ncia fraca detectado.", critical: true },
    { id: "rr_min", label: `Risco/Retorno m\xEDnimo (${th.minRR.toFixed(2)})`, ok: rrOk === null ? false : rrOk, detail: rr === null ? "R/R n\xE3o dispon\xEDvel (marcado como n\xE3o confirmado)." : `R/R estimado ${formatNum(rr, 2)} ${rrOk ? ">= " : "< "}${th.minRR.toFixed(2)}.`, critical: false },
    { id: "confluence_min", label: `Conflu\xEAncia m\xEDnima (${th.minConfluence} especialistas / ${(th.minAgreement * 100).toFixed(0)}%)`, ok: confluenceOk, detail: `Dominante ${dominant} com ${dominantCount}/${usable.length} (${formatNum(agreementRatio * 100, 1)}%).`, critical: true },
    { id: "no_trade_zone", label: "Fora de zona de n\xE3o-opera\xE7\xE3o", ok: !noTradeZone, detail: noTradeZone ? "Pre\xE7o no meio + ADX baixo + bandas estreitas + sem gatilho." : "Sem no-trade zone detectada.", critical: true }
  ];
  checklist.push(...checklistItems);
  const confirmationScore = clamp2(Math.round(confirmations.length * 10 - contradictions.length * 12 - riskFlags.length * 6 + agreementRatio * 35), 0, 100);
  let verdict = "OK";
  const criticalDataRisk = riskItems.some((r) => r.type === "RISCO_DADO" && r.severity === "BLOQUEIA");
  if (dataIntegrity.recommendedAction === "NO_TRADE" || dataIntegrity.dataClass === "corrompido" || dataIntegrity.status === "critical" || extraction.qualityScore < th.qualityNoTrade || candles.length < 5 || noTradeZone) {
    verdict = "NO_TRADE";
  } else if (paStrongTrigger && !criticalDataRisk) {
    verdict = "OK";
  } else if (contradictions.length >= th.maxContradictions || riskFlags.length >= th.maxRiskFlags || dominant !== "WAIT" && agreementRatio < th.minAgreement || !candleClosed || !noCriticalConflict) {
    verdict = "WAIT_CONFIRMATION";
  } else if (dominant === "WAIT") {
    verdict = "WAIT_CONFIRMATION";
  }
  if (verdict === "NO_TRADE") reasons.push("Condi\xE7\xF5es de dados/contexto insuficientes: N\xC3O OPERAR.");
  else if (verdict === "WAIT_CONFIRMATION") reasons.push("Existem confirma\xE7\xF5es insuficientes ou conflitos relevantes: AGUARDAR CONFIRMA\xC7\xC3O.");
  else reasons.push("Conflu\xEAncia e confirma\xE7\xF5es m\xEDnimas atendidas (ainda sem garantia de resultado).");
  evidences.push({ label: "Confirma\xE7\xF5es", value: String(confirmations.length) });
  evidences.push({ label: "Contradi\xE7\xF5es", value: String(contradictions.length) });
  evidences.push({ label: "Alertas de risco", value: String(riskFlags.length) });
  evidences.push({ label: "Score de confirma\xE7\xE3o", value: `${confirmationScore}/100` });
  evidences.push({ label: "Veredito", value: verdict });
  evidences.push({ label: "Integridade (a\xE7\xE3o)", value: dataIntegrity.recommendedAction });
  evidences.push({ label: "Classe dos dados", value: dataIntegrity.dataClass });
  evidences.push({ label: "No-trade zone", value: noTradeZone ? "SIM" : "N\xC3O" });
  for (const c of confirmations.slice(0, 8)) reasons.push(`Confirma\xE7\xE3o: ${c}`);
  for (const c of contradictions.slice(0, 8)) reasons.push(`Contradi\xE7\xE3o: ${c}`);
  for (const r of riskFlags.slice(0, 10)) reasons.push(`Risco: ${r}`);
  const dataQuality = clamp2(Math.round(dataIntegrity.score * 0.5 + extraction.qualityScore * 0.3 + Math.min(candles.length, 80) / 80 * 20), 0, 100);
  const sovereign = verdict === "NO_TRADE" || verdict === "WAIT_CONFIRMATION";
  return {
    id: "confirmation",
    name: "IA 06 - Confirma\xE7\xE3o & Risco",
    role: "Valida conflu\xEAncia, contradi\xE7\xF5es, riscos e no-trade zone (veredito soberano)",
    status: "ok",
    direction: "WAIT",
    technicalConfidence: confirmationScore,
    dataQuality,
    evidences,
    missing,
    justification: reasons.join(" "),
    meta: {
      verdict,
      dominant,
      confirmationScore,
      confirmations,
      contradictions,
      riskFlags,
      agreementRatio,
      riskProfile,
      thresholds: th,
      checklist,
      riskItems,
      noTradeZone,
      candleClosed,
      sovereign,
      // 18.1: sinal explícito para camadas posteriores
      blocksExecution: sovereign
    }
  };
}

// src/lib/engine/blockCodes.ts
function classifyBlockReason(reason) {
  const r = String(reason || "").toLowerCase();
  if (!r.trim()) return "OTHER";
  if (r.includes("timeout") || r.includes("tempo limite")) return "TIMEOUT_STAGE";
  const isConfluenceLow = r.includes("conflu");
  if (!isConfluenceLow && (r.includes("dados insuficientes") || r.includes("amostra insuficiente") || r.includes("insuficiente para an") || r.includes("insuficiente para dec") || r.includes("insuficiente para operar") || r.includes("insuficiente para aval"))) return "INSUFFICIENT_DATA";
  if (r.includes("poucos candles") || r.includes("sem candles") || r.includes("nenhum candle") || r.includes("no candles")) return "NO_CANDLES";
  if (r.includes("qualidade") && (r.includes("imagem") || r.includes("baixa"))) return "IMAGE_QUALITY_LOW";
  if (r.includes("extra\xE7") || r.includes("falha ao analisar") || r.includes("n\xE3o foi poss\xEDvel analisar")) return "EXTRACTION_FAILED";
  if (r.includes("chop")) return "REGIME_CHOP";
  if (r.includes("regime") || r.includes("transi\xE7") || r.includes("lateral")) return "REGIME_TRANSITION";
  if (r.includes("conflito estrutural") || r.includes("conflito forte") || r.includes("conflito moderado")) return "CONFLICT_STRUCTURAL";
  if (r.includes("conflu")) return "LOW_CONFLUENCE";
  if (r.includes("rr") || r.includes("risco/retorno") || r.includes("risco retorno")) return "RR_INSUFFICIENT";
  if (r.includes("gatilho") || r.includes("trigger")) return "NO_TRIGGER";
  if (r.includes("no_trade") || r.includes("n\xE3o operar")) return "RISK_NO_TRADE";
  if (r.includes("wait_confirmation") || r.includes("aguardar confirma")) return "RISK_WAIT_CONFIRMATION";
  if (r.includes("integridade") || r.includes("corromp")) return "DATA_INTEGRITY_CRITICAL";
  if (r.includes("cap ") || r.includes("limitado") || r.includes("cap aplicado")) return "CAP_APPLIED";
  if (r.includes("insuficiente")) return "INSUFFICIENT_DATA";
  return "OTHER";
}
function classifyBlockReasons(reasons) {
  const out = /* @__PURE__ */ new Set();
  for (const r of reasons || []) out.add(classifyBlockReason(r));
  return Array.from(out);
}
function mergeBlockCodes(...lists) {
  const out = /* @__PURE__ */ new Set();
  for (const list of lists) {
    for (const code of list || []) out.add(code);
  }
  return Array.from(out);
}

// src/lib/engine/index.ts
var DEFAULT_STAGE_TIMEOUT_MS = 0;
function makeStages() {
  return [
    { id: "loading", label: "CARREGANDO GR\xC1FICO", status: "pending" },
    { id: "visual", label: "VIS\xC3O: LENDO CANDLES", status: "pending" },
    { id: "integrity", label: "VALIDA\xC7\xC3O: INTEGRIDADE DOS DADOS", status: "pending" },
    { id: "colors", label: "VIS\xC3O: RECONHECENDO INDICADORES", status: "pending" },
    { id: "trend", label: "TEND\xCANCIA (EMA/ESTRUTURA)", status: "pending" },
    { id: "indicators", label: "MOMENTUM (RSI/BOLLINGER/CCI/W%R)", status: "pending" },
    { id: "macd", label: "MACD + ESTOC\xC1STICO", status: "pending" },
    { id: "priceAction", label: "PRICE ACTION + ESTRUTURA + FLUXO", status: "pending" },
    { id: "scalper", label: "SCALPER R\xC1PIDO (MICRO-SINAL)", status: "pending" },
    { id: "nextCandle", label: "PR\xD3XIMO CANDLE (PROJE\xC7\xC3O)", status: "pending" },
    { id: "confirmation", label: "CONFIRMA\xC7\xC3O (RISCOS/CONTRADI\xC7\xD5ES)", status: "pending" },
    { id: "consensus", label: "CONSENSO: CONFLU\xCANCIA FINAL", status: "pending" },
    { id: "ml", label: "ESTAT\xCDSTICA (ML/OPCIONAIS)", status: "pending" },
    { id: "done", label: "SINAL PRONTO", status: "pending" }
  ];
}
function updateStage(stages, id, patch) {
  return stages.map((s) => s.id === id ? { ...s, ...patch } : s);
}
function markStageRunning(stages, id, detail) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return updateStage(stages, id, { status: "running", detail, startedAt: now, endedAt: void 0, error: void 0, timedOut: false });
}
function markStageDone(stages, id, detail, status = "done") {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  return stages.map((s) => {
    if (s.id !== id) return s;
    const started = s.startedAt ? Date.parse(s.startedAt) : NaN;
    const ended = Date.parse(nowIso);
    const durationMs = Number.isFinite(started) ? Math.max(0, ended - started) : s.durationMs;
    return { ...s, status, detail: detail ?? s.detail, endedAt: nowIso, durationMs };
  });
}
function markStageError(stages, id, error, timedOut = false) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  return stages.map((s) => {
    if (s.id !== id) return s;
    const started = s.startedAt ? Date.parse(s.startedAt) : NaN;
    const ended = Date.parse(nowIso);
    const durationMs = Number.isFinite(started) ? Math.max(0, ended - started) : s.durationMs;
    return { ...s, status: "error", detail: error, error, timedOut, endedAt: nowIso, durationMs };
  });
}
function signalToTrend(signal) {
  if (signal === "BUY") return "ALTA";
  if (signal === "SELL") return "BAIXA";
  return "LATERAL";
}
function buildNextCandleLegacyPatterns(nextCandleResult) {
  const meta = nextCandleResult?.meta;
  const matches = Array.isArray(meta?.patternMatches) ? meta.patternMatches : [];
  const out = [];
  for (const m of matches) {
    if (!m || !m.name) continue;
    const label = String(m.triggerLabel || m.name);
    if (out.some((p) => p.name === label || p.name === m.name)) continue;
    const score = typeof m.score === "number" && Number.isFinite(m.score) ? m.score : 1;
    out.push({
      name: label,
      description: `Biblioteca Price Action (${m.direction ?? "WAIT"}${m.source === "library" ? ", padr\xE3o cl\xE1ssico" : ", playbook"}): ${label}.`,
      direction: m.direction === "CALL" || m.direction === "PUT" || m.direction === "WAIT" ? m.direction : "WAIT",
      confidence: Math.max(0, Math.min(100, Math.round(score * 45))),
      triggerLabel: label
    });
  }
  return out;
}
function buildLegacyPatterns(pa, extraPatterns = []) {
  const meta = pa.meta;
  const patterns = Array.isArray(meta?.patterns) ? meta.patterns : [];
  const names = [
    "Martelo (Hammer)",
    "Martelo invertido",
    "Estrela cadente (Shooting Star)",
    "Engolfo de alta",
    "Engolfo de baixa",
    "Doji",
    "Dragonfly Doji",
    "Gravestone Doji",
    "Harami de alta",
    "Harami de baixa",
    "Piercing Line",
    "Dark Cloud Cover",
    "Morning Star",
    "Evening Star",
    "Tr\xEAs Soldados Brancos",
    "Tr\xEAs Corvos Negros",
    "Marubozu de alta",
    "Marubozu de baixa",
    "Pin Bar comprador",
    "Pin Bar vendedor",
    "Inside Bar",
    "Outside Bar",
    "Rising Three Methods",
    "Falling Three Methods",
    "Falso rompimento de alta",
    "Falso rompimento de baixa",
    // Biblioteca completa de padrões (nomes em inglês)
    "Bullish Engulfing",
    "Bearish Engulfing",
    "Hammer",
    "Inverted Hammer",
    "Shooting Star",
    "Hanging Man",
    "Bullish Harami",
    "Bearish Harami",
    "Bullish Harami Cross",
    "Bearish Harami Cross",
    "Tweezer Bottoms",
    "Tweezer Tops",
    "Bullish Kicking",
    "Bearish Kicking",
    "Morning Doji Star",
    "Evening Doji Star",
    "Three White Soldiers",
    "Three Black Crows",
    "Three Inside Up",
    "Three Inside Down",
    "Three Outside Up",
    "Three Outside Down",
    "Advance Block",
    "Bearish Abandoned Baby",
    "Bullish Belt Hold",
    "Matching Low",
    "Ladder Bottom",
    "Unique Three-River Bottom",
    "Bullish Three Line Strike",
    "Bearish Three Line Strike",
    "Bearish 3 Continues",
    "Side-by-Side White Lines",
    "Mat Hold",
    "Separating Lines",
    "In Neck",
    "On Neck",
    "Upside Tasuki Gap",
    "Downside Tasuki Gap",
    "Window Rising",
    "Window Falling",
    "Long Lower Shadow",
    "Long Upper Shadow",
    "Spinning Top"
  ];
  const out = [];
  const findPattern = (name) => patterns.find((p) => p.name === name || p.name?.includes(name) || name.includes(p.name));
  for (const name of names) {
    const hit = findPattern(name);
    const extra = !hit ? extraPatterns.find((p) => p.name === name || p.name.includes(name) || name.includes(p.name)) : void 0;
    out.push({
      name,
      description: hit?.detail || patternDescription(name) || extra?.description || "Padr\xE3o da biblioteca de Price Action.",
      detected: !!hit || !!extra,
      confidence: hit ? Math.round(hit.confidence) : extra ? extra.confidence : void 0,
      quality: hit?.quality,
      potential: !!hit?.potential || !!extra && extra.direction !== "WAIT",
      contextAdjusted: !!hit?.contextAdjusted
    });
  }
  for (const hit of patterns) {
    if (!out.some((p) => p.name === hit.name)) {
      out.push({
        name: hit.name,
        description: hit.detail,
        detected: true,
        confidence: Math.round(hit.confidence),
        quality: hit.quality,
        potential: !!hit.potential,
        contextAdjusted: !!hit.contextAdjusted
      });
    }
  }
  for (const extra of extraPatterns) {
    if (!out.some((p) => p.name === extra.name)) {
      out.push({
        name: extra.name,
        description: extra.description,
        detected: true,
        confidence: extra.confidence,
        potential: extra.direction !== "WAIT",
        contextAdjusted: true
      });
    }
  }
  return out;
}
function patternDescription(name) {
  const map = {
    "Martelo (Hammer)": "Rejei\xE7\xE3o inferior com corpo pequeno pr\xF3ximo ao topo do candle.",
    "Martelo invertido": "Sombra superior longa ap\xF3s queda; requer confirma\xE7\xE3o.",
    "Estrela cadente (Shooting Star)": "Rejei\xE7\xE3o superior ap\xF3s alta; poss\xEDvel revers\xE3o baixista.",
    "Engolfo de alta": "Candle de alta engolfa o corpo do candle de baixa anterior.",
    "Engolfo de baixa": "Candle de baixa engolfa o corpo do candle de alta anterior.",
    "Doji": "Indecis\xE3o: abertura e fechamento pr\xF3ximos.",
    "Dragonfly Doji": "Doji com pavio inferior longo; poss\xEDvel rejei\xE7\xE3o de baixa.",
    "Gravestone Doji": "Doji com pavio superior longo; poss\xEDvel rejei\xE7\xE3o de alta.",
    "Harami de alta": "Corpo pequeno de alta dentro do corpo de baixa anterior.",
    "Harami de baixa": "Corpo pequeno de baixa dentro do corpo de alta anterior.",
    "Piercing Line": "Candle de alta fecha acima da metade do candle de baixa anterior.",
    "Dark Cloud Cover": "Candle de baixa fecha abaixo da metade do candle de alta anterior.",
    "Morning Star": "Padr\xE3o de revers\xE3o de alta em 3 candles.",
    "Evening Star": "Padr\xE3o de revers\xE3o de baixa em 3 candles.",
    "Tr\xEAs Soldados Brancos": "Sequ\xEAncia de 3 candles verdes fortes.",
    "Tr\xEAs Corvos Negros": "Sequ\xEAncia de 3 candles vermelhos fortes.",
    "Marubozu de alta": "Candle verde com corpo dominante e pavios m\xEDnimos.",
    "Marubozu de baixa": "Candle vermelho com corpo dominante e pavios m\xEDnimos.",
    "Pin Bar comprador": "Longa sombra inferior com rejei\xE7\xE3o de pre\xE7os baixos.",
    "Pin Bar vendedor": "Longa sombra superior com rejei\xE7\xE3o de pre\xE7os altos.",
    "Inside Bar": "Compress\xE3o dentro do candle anterior.",
    "Outside Bar": "Expans\xE3o que rompe m\xE1xima/m\xEDnima do candle anterior.",
    "Rising Three Methods": "Continua\xE7\xE3o de alta ap\xF3s pausa corretiva curta.",
    "Falling Three Methods": "Continua\xE7\xE3o de baixa ap\xF3s pausa corretiva curta.",
    "Falso rompimento de alta": "Rompimento acima da resist\xEAncia que falha e retorna ao range.",
    "Falso rompimento de baixa": "Rompimento abaixo do suporte que falha e retorna ao range."
  };
  return map[name] || "Padr\xE3o monitorado pelo motor de price action.";
}
function buildLegacyIndicators(trend, momentum2, boll, regime, visualRecognition, macdR, stochR, advR, flowR) {
  const tMeta = trend.meta;
  const mMeta = momentum2.meta;
  const bMeta = boll.meta;
  const rMeta = regime.meta;
  const macdMeta = macdR?.meta || {};
  const stochMeta = stochR?.meta || {};
  const advMeta = advR?.meta || {};
  const ema20 = typeof tMeta?.ema20 === "number" ? tMeta.ema20 : null;
  const ema50 = typeof tMeta?.ema50 === "number" ? tMeta.ema50 : null;
  const ema100 = typeof tMeta?.ema100 === "number" ? tMeta.ema100 : null;
  const ema200 = typeof tMeta?.ema200 === "number" ? tMeta.ema200 : null;
  const slope20 = typeof tMeta?.slope20 === "number" ? tMeta.slope20 : null;
  const rsi14 = typeof mMeta?.rsi14 === "number" ? mMeta.rsi14 : null;
  const rsi7 = typeof mMeta?.rsi7 === "number" ? mMeta.rsi7 : null;
  const percentB = typeof bMeta?.percentB === "number" ? bMeta.percentB : null;
  const bandwidth = typeof bMeta?.bandwidth === "number" ? bMeta.bandwidth : null;
  const trendSignal = trend.direction === "CALL" ? "ALTA" : trend.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const momSignal = momentum2.direction === "CALL" ? "ALTA" : momentum2.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const bbSignal = boll.direction === "CALL" ? "ALTA" : boll.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const macdSignal = macdR?.direction === "CALL" ? "ALTA" : macdR?.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const stochSignal = stochR?.direction === "CALL" ? "ALTA" : stochR?.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const advSignal = advR?.direction === "CALL" ? "ALTA" : advR?.direction === "PUT" ? "BAIXA" : "NEUTRO";
  const base = [
    {
      name: "RSI (14)",
      signal: momSignal,
      description: momentum2.justification.split(". ").slice(0, 2).join(". ") || "Leitura de momentum RSI 14.",
      value: rsi14 !== null ? formatNum(rsi14, 2) : "N/D"
    },
    {
      name: "RSI (7)",
      signal: rsi7 !== null ? rsi7 > 55 ? "ALTA" : rsi7 < 45 ? "BAIXA" : "NEUTRO" : "NEUTRO",
      description: "RSI r\xE1pido para confirma\xE7\xE3o de momentum.",
      value: rsi7 !== null ? formatNum(rsi7, 2) : "N/D"
    },
    {
      name: "EMA 20",
      signal: trendSignal,
      description: ema20 !== null ? `EMA 20 ${slope20 !== null && slope20 > 0 ? "subindo" : slope20 !== null && slope20 < 0 ? "caindo" : "est\xE1vel"}.` : "EMA 20 indispon\xEDvel.",
      value: ema20 !== null ? formatNum(ema20, 4) : "N/D"
    },
    {
      name: "EMA 50",
      signal: trendSignal,
      description: ema50 !== null ? ema20 !== null && ema20 > ema50 ? "EMA 20 acima da EMA 50." : ema20 !== null && ema20 < ema50 ? "EMA 20 abaixo da EMA 50." : "EMAs pr\xF3ximas." : "EMA 50 indispon\xEDvel.",
      value: ema50 !== null ? formatNum(ema50, 4) : "N/D"
    },
    {
      name: "EMA 100",
      signal: ema100 !== null && ema50 !== null ? ema50 > ema100 ? "ALTA" : ema50 < ema100 ? "BAIXA" : "NEUTRO" : "NEUTRO",
      description: ema100 !== null ? "EMA 100 usada como contexto de tend\xEAncia intermedi\xE1ria." : "EMA 100 indispon\xEDvel.",
      value: ema100 !== null ? formatNum(ema100, 4) : "N/D"
    },
    {
      name: "EMA 200",
      signal: ema200 !== null && ema100 !== null ? ema100 > ema200 ? "ALTA" : ema100 < ema200 ? "BAIXA" : "NEUTRO" : "NEUTRO",
      description: ema200 !== null ? "EMA 200 usada como vi\xE9s estrutural de longo prazo." : "EMA 200 indispon\xEDvel (poucos candles).",
      value: ema200 !== null ? formatNum(ema200, 4) : "N/D"
    },
    {
      name: (() => {
        const f = typeof macdMeta?.fast === "number" ? macdMeta.fast : 12;
        const s = typeof macdMeta?.slow === "number" ? macdMeta.slow : 26;
        const sig = typeof macdMeta?.signalPeriod === "number" ? macdMeta.signalPeriod : 9;
        return `MACD (${f},${s},${sig})`;
      })(),
      signal: macdSignal,
      description: macdR?.justification?.split(". ").slice(0, 2).join(". ") || "Converg\xEAncia/diverg\xEAncia de m\xE9dias.",
      value: typeof macdMeta?.histogram === "number" ? formatNum(macdMeta.histogram, 5) : "N/D"
    },
    {
      name: "Estoc\xE1stico (14,3,3)",
      signal: stochSignal,
      description: stochR?.justification?.split(". ").slice(0, 2).join(". ") || "Oscilador estoc\xE1stico para entradas r\xE1pidas.",
      value: typeof stochMeta?.k === "number" ? `K ${formatNum(stochMeta.k, 1)} / D ${formatNum(stochMeta.d, 1)}` : "N/D"
    },
    {
      name: "Bollinger %B (20,2)",
      signal: bbSignal,
      description: boll.justification.split(". ").slice(0, 2).join(". ") || "Posi\xE7\xE3o relativa \xE0s bandas.",
      value: percentB !== null ? formatNum(percentB, 3) : "N/D"
    },
    {
      name: "ADX (14)",
      signal: "NEUTRO",
      description: rMeta?.regimeLabel ? `Regime: ${rMeta.regimeLabel}` : "For\xE7a de tend\xEAncia (ADX).",
      value: typeof rMeta?.adx14 === "number" ? formatNum(rMeta.adx14, 2) : "N/D"
    },
    {
      name: "ATR (14)",
      signal: "NEUTRO",
      description: "Volatilidade m\xE9dia (ATR).",
      value: typeof rMeta?.atr14 === "number" ? formatNum(rMeta.atr14, 5) : "N/D"
    },
    {
      name: "CCI (20)",
      signal: advSignal,
      description: "Commodity Channel Index (contexto de momentum).",
      value: typeof advMeta?.cci === "number" ? formatNum(advMeta.cci, 2) : "N/D"
    },
    {
      name: "Williams %R (14)",
      signal: typeof advMeta?.williamsR === "number" ? advMeta.williamsR < -80 ? "ALTA" : advMeta.williamsR > -20 ? "BAIXA" : "NEUTRO" : "NEUTRO",
      description: "Oscilador Williams %R.",
      value: typeof advMeta?.williamsR === "number" ? formatNum(advMeta.williamsR, 2) : "N/D"
    },
    {
      name: "VWAP (proxy, sem tick volume)",
      signal: typeof advMeta?.vwapProxy === "number" ? advSignal === "ALTA" ? "ALTA" : advSignal === "BAIXA" ? "BAIXA" : "NEUTRO" : "NEUTRO",
      description: "VWAP proxy calculado sem tick volume da corretora (aproxima\xE7\xE3o por range). N\xE3o usar como VWAP institucional.",
      value: typeof advMeta?.vwapProxy === "number" ? formatNum(advMeta.vwapProxy, 5) : typeof advMeta?.vwap === "number" ? formatNum(advMeta.vwap, 5) : "N/D"
    },
    {
      name: flowR?.meta?.source === "real" ? "OBV / Fluxo (volume da fonte)" : "OBV / Fluxo por Range (proxy)",
      signal: flowR?.direction === "CALL" ? "ALTA" : flowR?.direction === "PUT" ? "BAIXA" : "NEUTRO",
      description: flowR?.meta?.source === "real" ? "Fluxo calculado com volume fornecido pela fonte de dados." : "Proxy de fluxo baseado em range/corpo do candle (sem tick volume da corretora).",
      value: flowR?.meta?.source === "real" ? typeof flowR?.meta?.obv === "number" ? formatNum((flowR?.meta).obv, 4) : "Volume da fonte" : flowR?.meta?.inconclusiveProxy ? "Proxy inconclusivo (neutro)" : "Proxy por range"
    },
    {
      name: "Volatilidade (BB Bandwidth)",
      signal: "NEUTRO",
      description: rMeta?.regimeLabel ? `Regime: ${rMeta.regimeLabel}` : "Leitura de volatilidade por bandwidth.",
      value: bandwidth !== null ? formatNum(bandwidth, 4) : "N/D"
    }
  ];
  if (visualRecognition) {
    const vr = visualRecognition;
    const ema20v = vr.indicators.find((i) => i.indicator === "EMA20");
    const ema50v = vr.indicators.find((i) => i.indicator === "EMA50");
    const ema100v = vr.indicators.find((i) => i.indicator === "EMA100");
    const bbU = vr.indicators.find((i) => i.indicator === "BB_UPPER");
    const bbM = vr.indicators.find((i) => i.indicator === "BB_MIDDLE");
    const bbL = vr.indicators.find((i) => i.indicator === "BB_LOWER");
    const rsiV = vr.indicators.find((i) => i.indicator === "RSI");
    const mapStatus = (s) => s === "IDENTIFICADO" ? "ALTA" : s === "PARCIAL" ? "NEUTRO" : "BAIXA";
    base.push({ name: "Visual EMA 20 (cor)", signal: mapStatus(ema20v?.status), description: `Reconhecimento visual por cor/posi\xE7\xE3o (${ema20v?.expectedColor ?? "#FFD700"}).`, value: ema20v?.status ?? "N/D" });
    base.push({ name: "Visual EMA 50 (cor)", signal: mapStatus(ema50v?.status), description: `Reconhecimento visual por cor/posi\xE7\xE3o (${ema50v?.expectedColor ?? "#00BFFF"}).`, value: ema50v?.status ?? "N/D" });
    base.push({ name: "Visual EMA 100 (cor)", signal: mapStatus(ema100v?.status), description: `Reconhecimento visual por cor/posi\xE7\xE3o (${ema100v?.expectedColor ?? "#FF8C00"}).`, value: ema100v?.status ?? "N/D" });
    base.push({ name: "Visual BB Superior", signal: mapStatus(bbU?.status), description: "Banda superior identificada por cor/posi\xE7\xE3o/continuidade.", value: bbU?.status ?? "N/D" });
    base.push({ name: "Visual BB M\xE9dia", signal: mapStatus(bbM?.status), description: "Banda m\xE9dia identificada por cor/posi\xE7\xE3o/continuidade.", value: bbM?.status ?? "N/D" });
    base.push({ name: "Visual BB Inferior", signal: mapStatus(bbL?.status), description: "Banda inferior identificada por cor/posi\xE7\xE3o/continuidade.", value: bbL?.status ?? "N/D" });
    base.push({ name: "Visual RSI (linha)", signal: mapStatus(rsiV?.status), description: `Posi\xE7\xE3o visual: ${vr.rsiVisual.position}. Dire\xE7\xE3o: ${vr.rsiVisual.direction}. Sem valor num\xE9rico fabricado.`, value: rsiV?.status ?? "N/D" });
  }
  return base;
}
function buildRecommendation(direction, consensusReason, entryWindow, expirationSuggestion, setupQuality, nextCandleDirection, nextCandleConfidence, recommendedAction) {
  const nextPart = nextCandleDirection ? ` Proje\xE7\xE3o do pr\xF3ximo candle: ${nextCandleDirection}${typeof nextCandleConfidence === "number" ? ` (${nextCandleConfidence}%)` : ""}.` : "";
  if (recommendedAction === "NO_TRADE") {
    const reason = consensusReason.startsWith("NO_TRADE") ? consensusReason : `NO_TRADE \u2014 ${consensusReason}`;
    return `${reason}${nextPart}`;
  }
  if (recommendedAction === "WAIT_CONFIRMATION" || direction === "WAIT") {
    const reason = consensusReason.startsWith("WAIT") ? consensusReason : `WAIT \u2014 ${consensusReason}`;
    return `${reason}${nextPart} Aguardar confirma\xE7\xE3o no candle fechado.`;
  }
  const action = direction === "CALL" ? "CALL (compra)" : "PUT (venda)";
  const window = entryWindow ?? "Aguardar confirma\xE7\xE3o do pr\xF3ximo candle fechado.";
  const exp = expirationSuggestion ? ` Expira\xE7\xE3o sugerida (faixa): ${expirationSuggestion}.` : "";
  return `${action} identificado. Qualidade do setup: ${setupQuality}/100 (n\xE3o \xE9 probabilidade de acerto).${nextPart} ${window}${exp}`;
}
function buildSummary(direction, specialists, consensusBlockReasons, nextCandleDirection, nextCandleConfidence) {
  const trend = specialists.find((s) => s.id === "trend");
  const mom = specialists.find((s) => s.id === "momentum");
  const pa = specialists.find((s) => s.id === "priceAction");
  const macd2 = specialists.find((s) => s.id === "macd");
  const stoch = specialists.find((s) => s.id === "stochastic");
  const scalper = specialists.find((s) => s.id === "scalper");
  const master = specialists.find((s) => s.id === "master");
  const nextCandle = specialists.find((s) => s.id === "nextCandle");
  const confirmation = specialists.find((s) => s.id === "confirmation");
  const parts = [];
  parts.push(`Decis\xE3o: ${direction}.`);
  if (master) parts.push(`Master (resumo, n\xE3o decide): ${master.direction} (${master.technicalConfidence}% confian\xE7a t\xE9cnica).`);
  const nextBiasMeta = nextCandle?.meta?.nextCandleBias;
  if (nextCandleDirection) parts.push(`Pr\xF3ximo candle: vi\xE9s ${nextBiasMeta ?? nextCandleDirection}, acion\xE1vel ${nextCandleDirection}${typeof nextCandleConfidence === "number" ? ` (${nextCandleConfidence}%)` : ""}.`);
  else if (nextCandle) parts.push(`Pr\xF3ximo candle: vi\xE9s ${nextCandle.meta?.nextCandleBias ?? nextCandle.direction}, acion\xE1vel ${nextCandle.direction} (${nextCandle.technicalConfidence}%).`);
  if (trend) parts.push(`Tend\xEAncia: ${trend.direction}.`);
  if (mom) parts.push(`Momentum RSI: ${mom.direction}.`);
  if (macd2) parts.push(`MACD: ${macd2.direction}.`);
  if (stoch) parts.push(`Estoc\xE1stico: ${stoch.direction}.`);
  if (scalper) parts.push(`Scalper: ${scalper.direction}.`);
  if (pa) parts.push(`Price Action: ${priceActionSummary(pa)}.`);
  if (confirmation) parts.push(`Confirma\xE7\xE3o: ${confirmation.meta?.verdict ?? "N/D"} (${confirmation.technicalConfidence}%).`);
  if (consensusBlockReasons.length > 0) parts.push(`Avisos: ${consensusBlockReasons.slice(0, 2).join(" ")}`);
  return parts.join(" ");
}
function priceActionSummary(pa) {
  const meta = pa.meta;
  const patterns = Array.isArray(meta?.patterns) ? meta.patterns : [];
  if (patterns.length === 0) return "sem gatilho forte";
  return patterns.slice(0, 2).map((p) => p.name).join(", ");
}
function formatLevel(value, scale = "pixel-normalized") {
  if (value === null || !Number.isFinite(value)) return "N/D (escala visual)";
  if (scale === "axis-estimated") return formatNum(value, 4);
  const pct = clamp2(value * 100, 0, 100);
  return `Zona relativa ${formatNum(pct, 1)}%`;
}
function computeRiskReward(direction, price, support, resistance) {
  if (price === null || support === null || resistance === null) return "N/D";
  if (direction === "CALL") {
    const reward = resistance - price;
    const risk2 = price - support;
    if (risk2 <= 0 || reward <= 0) return "N/D";
    return `1:${formatNum(reward / risk2, 2)}`;
  }
  if (direction === "PUT") {
    const reward = price - support;
    const risk2 = resistance - price;
    if (risk2 <= 0 || reward <= 0) return "N/D";
    return `1:${formatNum(reward / risk2, 2)}`;
  }
  return "N/D";
}
function isAbortError(err) {
  return !!err && typeof err === "object" && (err.name === "AbortError" || err.code === "ABORT_ERR");
}
function makeAbortError(message = "An\xE1lise cancelada.") {
  const err = new Error(message);
  err.name = "AbortError";
  return err;
}
async function withTimeoutAndSignal(work, opts) {
  const timeoutMs = Math.max(0, Number(opts.timeoutMs || 0));
  if (opts.signal?.aborted) throw makeAbortError(`Etapa ${opts.stageId} cancelada antes de iniciar.`);
  let timeoutHandle = null;
  let abortHandler = null;
  const timeoutPromise = timeoutMs > 0 ? new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const err = new Error(`Timeout na etapa ${opts.stageId} ap\xF3s ${timeoutMs}ms.`);
      err.name = "TimeoutError";
      reject(err);
    }, timeoutMs);
  }) : null;
  const abortPromise = opts.signal ? new Promise((_, reject) => {
    abortHandler = () => reject(makeAbortError(`Etapa ${opts.stageId} cancelada.`));
    opts.signal.addEventListener("abort", abortHandler, { once: true });
  }) : null;
  try {
    const workPromise = Promise.resolve().then(work);
    const racers = [workPromise];
    if (timeoutPromise) racers.push(timeoutPromise);
    if (abortPromise) racers.push(abortPromise);
    return await Promise.race(racers);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    if (opts.signal && abortHandler) opts.signal.removeEventListener("abort", abortHandler);
  }
}
async function runStage(params) {
  params.setStages(markStageRunning(params.getStages(), params.id, params.detail));
  params.emit();
  try {
    const value = await withTimeoutAndSignal(params.work, { timeoutMs: params.timeoutMs, signal: params.signal, stageId: params.id });
    const detail = params.onSuccessDetail?.(value);
    params.setStages(markStageDone(params.getStages(), params.id, detail));
    params.emit();
    return value;
  } catch (error) {
    const msg = params.onErrorDetail?.(error) || (error instanceof Error ? error.message : String(error));
    const timedOut = !!error && typeof error === "object" && error.name === "TimeoutError";
    params.setStages(markStageError(params.getStages(), params.id, msg, timedOut));
    params.emit();
    throw error;
  }
}
function buildEmptyVisualRecognition(extraction, options) {
  return {
    engine: "NEXUS COLOR RECOGNITION ENGINE",
    status: "unavailable",
    overallQuality: 0,
    notes: ["Reconhecimento visual n\xE3o executado (modo r\xE1pido/teste ou entrada sem imagem)."],
    warnings: [],
    indicators: [],
    emaAlignment: {
      ema20AboveEma50: null,
      ema20AboveEma100: null,
      ema50AboveEma100: null,
      priceAboveEma20: null,
      priceAboveEma50: null,
      ema20Slope: null,
      ema50Slope: null,
      ema100Slope: null,
      separation: null,
      cross20_50: null,
      cross50_100: null,
      cross20_50Index: null,
      cross50_100Index: null
    },
    bollingerVisual: {
      upperDetected: false,
      middleDetected: false,
      lowerDetected: false,
      priceNearUpper: null,
      priceNearLower: null,
      priceOutsideUpper: null,
      priceOutsideLower: null,
      squeeze: null,
      expansion: null,
      rejectionUpper: null,
      rejectionLower: null,
      walkingUpper: null,
      walkingLower: null
    },
    rsiVisual: {
      rsiLineDetected: false,
      overboughtLineDetected: false,
      oversoldLineDetected: false,
      position: "unknown",
      direction: "unknown",
      leavingOverbought: null,
      leavingOversold: null,
      valueEstimateAllowed: false
    },
    platformUsed: options.platform && options.platform !== "auto" ? options.platform : "generic",
    platformDetected: "unknown",
    platformAutoDetected: options.platform == null || options.platform === "auto",
    legend: { detected: false, entries: [], notes: [] },
    panels: [],
    recognitionMode: options.recognitionMode ?? "hybrid"
  };
}
function computeTimings(stages) {
  const byStage = {};
  let totalMs = 0;
  for (const s of stages) {
    if (typeof s.durationMs === "number" && Number.isFinite(s.durationMs)) {
      byStage[s.id] = s.durationMs;
      totalMs += s.durationMs;
    }
  }
  return { totalMs, byStage };
}
function buildSnapshot(params) {
  const includeImage = !!params.options.snapshotIncludeImage || params.options.executionProfile === "auditoria";
  return {
    snapshotVersion: "1.0",
    createdAt: params.createdAt,
    input: {
      imageDataUrl: includeImage ? params.inputMeta?.imageDataUrl ?? null : null,
      imageHash: params.inputMeta?.imageHash ?? null,
      fileName: params.inputMeta?.fileName ?? null,
      userContext: params.options.userContext,
      options: {
        platform: params.options.platform,
        recognitionMode: params.options.recognitionMode,
        riskProfile: params.options.riskProfile,
        executionProfile: params.options.executionProfile
      }
    },
    extraction: params.extraction,
    visualRecognition: params.visualRecognition,
    specialists: params.specialists,
    consensus: params.consensus,
    result: params.result,
    timings: computeTimings(params.stages)
  };
}
function normalizeUserContext(options, extraction) {
  const uc = options.userContext || {};
  return {
    asset: uc.asset ?? extraction.asset ?? null,
    timeframe: uc.timeframe ?? extraction.timeframe ?? null,
    marketType: uc.marketType ?? extraction.marketType ?? "unknown",
    platform: uc.platform ?? options.platform ?? "auto",
    payout: typeof uc.payout === "number" && Number.isFinite(uc.payout) ? uc.payout : null,
    notes: uc.notes ?? null
  };
}
function applyCanonicalScores(result) {
  result.consensus.setupQualityScore = result.consensus.setupQuality;
  result.consensus.calibratedProbability = result.consensus.statisticalProbability ?? null;
  result.setupQualityScore = result.consensus.setupQuality;
  result.confidence = result.consensus.setupQuality;
  result.calibratedProbability = result.consensus.statisticalProbability ?? null;
  result.heuristicDirectionScore = result.consensus.direction === "WAIT" ? 0 : Math.round(clamp2(result.consensus.setupQuality, 0, 100));
  const blockCodes = mergeBlockCodes(
    result.consensus.blockCodes,
    classifyBlockReasons(result.consensus.blockReasons),
    result.consensus.audit?.blockCodes
  );
  result.consensus.blockCodes = blockCodes;
  if (result.consensus.audit) {
    result.consensus.audit.blockCodes = mergeBlockCodes(result.consensus.audit.blockCodes, blockCodes);
  }
}
async function analyzeChartFromExtraction(input) {
  const options = input.options ?? {};
  const executionProfile = options.executionProfile ?? "completo";
  const recognitionMode = options.recognitionMode ?? "hybrid";
  const platform = options.platform ?? "auto";
  const analysisStartedAt = input.analysisTime ?? /* @__PURE__ */ new Date();
  const stageTimeoutMs = options.stageTimeoutMs ?? DEFAULT_STAGE_TIMEOUT_MS;
  let stages = makeStages();
  const emit = () => input.onStage?.([...stages]);
  const setStages = (next) => {
    stages = next;
  };
  emit();
  stages = markStageRunning(stages, "loading", "Carregando dados da an\xE1lise...");
  emit();
  stages = markStageDone(stages, "loading", "Dados carregados");
  stages = markStageRunning(stages, "visual", "Usando extra\xE7\xE3o fornecida...");
  emit();
  const rawExtraction = input.extraction;
  const requestedTimeframe = options.userContext?.timeframe;
  const effectiveTimeframe = requestedTimeframe && requestedTimeframe !== "UNKNOWN" ? requestedTimeframe : rawExtraction.timeframe;
  const extraction = effectiveTimeframe === rawExtraction.timeframe ? rawExtraction : {
    ...rawExtraction,
    timeframe: effectiveTimeframe,
    timeframeReason: `Timeframe informado pelo usu\xE1rio (${effectiveTimeframe}); extra\xE7\xE3o autom\xE1tica: ${rawExtraction.timeframe}.`
  };
  stages = markStageDone(stages, "visual", extraction.ok ? `${extraction.candles.length} candles detectados (extra\xE7\xE3o fornecida)` : `${extraction.candles.length} candles detectados (extra\xE7\xE3o com falhas)`, extraction.ok ? "done" : "error");
  emit();
  const shouldSaveSnapshot = true;
  let snapshot;
  try {
    const dataIntegrity = await runStage({
      getStages: () => stages,
      id: "integrity",
      detail: "Validando OHLC, ordem, duplicidades e qualidade...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => analyzeDataIntegrity(extraction, extraction.candles),
      onSuccessDetail: (v) => `Integridade ${v.report.score}/100 (${v.report.status})`
    });
    const visualRecognition = await runStage({
      getStages: () => stages,
      id: "colors",
      detail: recognitionMode === "visual_only" ? "Usando reconhecimento visual fornecido (modo visual)..." : "Usando reconhecimento visual fornecido...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => input.visualRecognition ?? buildEmptyVisualRecognition(extraction, options),
      onSuccessDetail: (vr) => {
        const recognizedCount = vr.indicators.filter((i) => i.status === "IDENTIFICADO").length;
        const partialCount = vr.indicators.filter((i) => i.status === "PARCIAL").length;
        return `${recognizedCount} identificado(s), ${partialCount} parcial(is) | plataforma ${vr.platformUsed}${vr.platformAutoDetected ? " (auto)" : ""} | ${recognitionMode === "visual_only" ? "modo visual" : "modo h\xEDbrido"}`;
      }
    });
    const visualSpecialist = buildVisualSpecialist(extraction, visualRecognition);
    const candles = input.candles ?? extraction.candles;
    const derived = buildDerivedSeriesCache(candles);
    const closes = derived.closes;
    const lastClose = closes[closes.length - 1] ?? null;
    const regime = analyzeRegime(candles, { timeframe: extraction.timeframe });
    let higherTFBias = null;
    let higherTFStructureLabel = null;
    const mtfGroupSize = extraction.timeframe === "M1" ? 5 : extraction.timeframe === "M5" ? 3 : 0;
    if (mtfGroupSize > 1 && candles.length >= Math.max(30, mtfGroupSize * 8)) {
      const higherCandles = aggregateCandles(candles, mtfGroupSize);
      if (higherCandles.length >= 12) {
        const higherTF = analyzeStructure(higherCandles, null, {
          scale: extraction.scale,
          timeframe: extraction.timeframe === "M1" ? "M5" : "M15"
        });
        higherTFBias = higherTF.result.direction;
        higherTFStructureLabel = extraction.timeframe === "M1" ? "M5 (agregado)" : "M15 (agregado)";
        if (higherTF.structureLabel === "INDEFINIDO" && higherTFBias === "WAIT") {
          higherTFStructureLabel = `${higherTFStructureLabel} indefinido`;
        }
      }
    }
    const structure = analyzeStructure(candles, visualRecognition, {
      scale: extraction.scale,
      timeframe: extraction.timeframe,
      higherTFBias,
      higherTFStructureLabel
    });
    const regimeMeta = regime.result?.meta ?? {};
    const regimeContext = {
      timeframe: extraction.timeframe,
      regimeLabel: String(regimeMeta?.regimeLabel ?? ""),
      regimeAvoid: !!regimeMeta?.avoid,
      regimeChopStrong: !!regimeMeta?.chopStrong,
      adx14: typeof regimeMeta?.adx14 === "number" ? regimeMeta.adx14 : null,
      atrPct: typeof regimeMeta?.atrPct === "number" ? regimeMeta.atrPct : null
    };
    const trend = await runStage({
      getStages: () => stages,
      id: "trend",
      detail: "Calculando EMA 9/20/50/100/200 e contexto de tend\xEAncia...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => analyzeTrend(candles, visualRecognition, regimeContext),
      onSuccessDetail: (v) => String(v.result.meta?.trendLabel ?? v.result.direction)
    });
    const { momentum: momentum2, boll, advanced } = await runStage({
      getStages: () => stages,
      id: "indicators",
      detail: "Calculando RSI, Bollinger, CCI, Williams %R e VWAP...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const momentum3 = analyzeMomentum(candles, visualRecognition, {
          timeframe: extraction.timeframe,
          regimeLabel: regimeContext.regimeLabel,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong
        });
        const boll2 = analyzeBollinger(candles, visualRecognition, {
          timeframe: extraction.timeframe,
          regimeLabel: regimeContext.regimeLabel,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          marketCondition: String(trend.result.meta?.marketCondition ?? "")
        });
        const advanced2 = analyzeAdvancedMomentum(candles);
        return { momentum: momentum3, boll: boll2, advanced: advanced2 };
      },
      onSuccessDetail: (v) => `RSI ${v.momentum.result.direction}, BB ${v.boll.result.direction}, ADV ${v.advanced.result.direction}`
    });
    const { macdRes, stochRes } = await runStage({
      getStages: () => stages,
      id: "macd",
      detail: "Calculando MACD e Estoc\xE1stico...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const macdRes2 = analyzeMacd(candles, {
          timeframe: extraction.timeframe,
          regimeLabel: regimeContext.regimeLabel,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          adx14: regimeContext.adx14
        });
        const stochRes2 = analyzeStochastic(candles, {
          timeframe: extraction.timeframe,
          regimeLabel: regimeContext.regimeLabel,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          adx14: regimeContext.adx14,
          support: structure.support,
          resistance: structure.resistance,
          trendDirection: trend.result.direction,
          marketCondition: String(trend.result.meta?.marketCondition ?? "")
        });
        return { macdRes: macdRes2, stochRes: stochRes2 };
      },
      onSuccessDetail: (v) => `MACD ${v.macdRes.result.direction}, Estoc\xE1stico ${v.stochRes.result.direction}`
    });
    const { pa, flow } = await runStage({
      getStages: () => stages,
      id: "priceAction",
      detail: "Validando padr\xF5es, estrutura, regime e fluxo...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const pa2 = analyzePriceAction(candles, visualRecognition, {
          timeframe: extraction.timeframe,
          regimeLabel: regimeContext.regimeLabel,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          support: structure.support,
          resistance: structure.resistance,
          marketCondition: String(trend.result.meta?.marketCondition ?? "")
        });
        const flow2 = analyzeVolumeFlow(candles, { timeframe: extraction.timeframe, realVolumes: options.realVolumes });
        return { pa: pa2, flow: flow2 };
      },
      onSuccessDetail: (v) => `PA ${v.pa.direction}, Estrutura ${structure.result.direction}, Fluxo ${v.flow.result.direction}`
    });
    const { scalper, master } = await runStage({
      getStages: () => stages,
      id: "scalper",
      detail: "Detectando micro-sinal (confirma\xE7\xE3o de setup alinhado)...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const scalper2 = analyzeScalper(candles, {
          trendDirection: trend.result.direction,
          structureDirection: structure.result.direction,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          adx14: regimeContext.adx14,
          mode: options.riskProfile === "agressivo" ? "agressivo" : "conservador"
        });
        const trendDirForMaster = trend.result.direction;
        const structureDirForMaster = structure.result.direction;
        const conflictStructuralForMaster = trendDirForMaster !== "WAIT" && structureDirForMaster !== "WAIT" && trendDirForMaster !== structureDirForMaster || regimeContext.regimeChopStrong && (trendDirForMaster === "CALL" && structureDirForMaster === "PUT" || trendDirForMaster === "PUT" && structureDirForMaster === "CALL");
        const master2 = analyzeMasterDecision(candles, {
          timeframe: extraction.timeframe,
          regimeAvoid: regimeContext.regimeAvoid,
          regimeChopStrong: regimeContext.regimeChopStrong,
          regimeLabel: regimeContext.regimeLabel,
          conflictStructural: conflictStructuralForMaster,
          dataPartial: extraction.qualityScore < 40 || extraction.candles.length < 20 || !extraction.ok,
          qualityScore: extraction.qualityScore
        });
        return { scalper: scalper2, master: master2 };
      },
      onSuccessDetail: (v) => `Scalper ${v.scalper.result.direction} (${v.scalper.result.meta?.mode ?? "conservador"}), Master ${v.master.result.direction} (resumo)`
    });
    const nextCandle = await runStage({
      getStages: () => stages,
      id: "nextCandle",
      detail: "Projetando pr\xF3ximo candle (atual + anterior) e cen\xE1rios 1/2/3/5...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => analyzeNextCandle(candles, {
        qualityScore: extraction.qualityScore,
        dataIntegrityAction: dataIntegrity.report.recommendedAction,
        lastCandleForming: candles[candles.length - 1]?.possiblyForming,
        timeframe: extraction.timeframe,
        secondsLeft: null,
        support: structure.support,
        resistance: structure.resistance,
        structureTrend: structure.trendClassification,
        structureDirection: structure.result.direction,
        structureExplanation: structure.trendExplanation,
        structureConflict: structure.structureConflict,
        supplyZones: structure.supplyZones,
        demandZones: structure.demandZones,
        zoneSignal: structure.zoneSignal,
        zoneTouched: structure.zoneTouched,
        visual: visualRecognition,
        chartFigures: structure.chartFigures
      }),
      onSuccessDetail: (v) => `vi\xE9s ${v.projection.bias} | acion\xE1vel ${v.projection.direction} | ${v.projection.confidence}% (${v.projection.confidenceRange.min}-${v.projection.confidenceRange.max}%)`
    });
    const { ml, smolvlm, chronos } = await runStage({
      getStages: () => stages,
      id: "ml",
      detail: executionProfile === "rapido" ? "Verificando modelo estat\xEDstico (modo r\xE1pido)..." : "Verificando modelo estat\xEDstico e adapters opcionais...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: async () => {
        const preMlSpecialists = [trend.result, momentum2.result, boll.result, advanced.result, macdRes.result, stochRes.result, pa, structure.result, regime.result, flow.result, scalper.result, nextCandle.result];
        const preMlOk = preMlSpecialists.filter((s) => s.status === "ok");
        const preMlCalls = preMlOk.filter((s) => s.direction === "CALL").length;
        const preMlPuts = preMlOk.filter((s) => s.direction === "PUT").length;
        const preMlDir = preMlCalls > preMlPuts ? "CALL" : preMlPuts > preMlCalls ? "PUT" : "WAIT";
        const preMlOpp = preMlDir === "CALL" ? preMlPuts : preMlDir === "PUT" ? preMlCalls : Math.max(preMlCalls, preMlPuts);
        const preMlDom = Math.max(preMlCalls, preMlPuts);
        const preMlConflictScore = preMlDom > 0 ? clamp2(preMlOpp / preMlDom, 0, 1) : 0;
        const preMlConfluenceFamilyScore = (() => {
          const momentumDirs = [momentum2.result, macdRes.result, stochRes.result, advanced.result, scalper.result];
          const momentumDir = momentumDirs.some((s) => s.direction === "CALL") && !momentumDirs.some((s) => s.direction === "PUT") ? "CALL" : momentumDirs.some((s) => s.direction === "PUT") && !momentumDirs.some((s) => s.direction === "CALL") ? "PUT" : "WAIT";
          const fams = {
            trend: trend.result.direction,
            momentum: momentumDir,
            volatility: boll.result.direction,
            structure: structure.result.direction,
            pa: pa.direction,
            flow: flow.result.direction,
            regime: regime.result.meta?.avoid ? "WAIT" : regime.result.direction
          };
          const vals = Object.values(fams);
          const c = vals.filter((v) => v === "CALL").length;
          const p = vals.filter((v) => v === "PUT").length;
          return clamp2((c - p) / Math.max(1, vals.length), -1, 1);
        })();
        const mlRr = (() => {
          if (lastClose === null || structure.support === null || structure.resistance === null) return null;
          if (preMlDir === "CALL") {
            const risk2 = lastClose - structure.support;
            const reward = structure.resistance - lastClose;
            return risk2 > 0 && reward > 0 ? reward / risk2 : null;
          }
          if (preMlDir === "PUT") {
            const risk2 = structure.resistance - lastClose;
            const reward = lastClose - structure.support;
            return risk2 > 0 && reward > 0 ? reward / risk2 : null;
          }
          return null;
        })();
        const ml2 = analyzeML(candles, {
          adx14: regime.result.meta?.adx14 ?? null,
          atrPct: regime.result.meta?.atrPct ?? null,
          efficiencyRatio: regime.result.meta?.efficiency ?? null,
          support: structure.support,
          resistance: structure.resistance,
          rrRatio: mlRr,
          conflictScore: preMlConflictScore,
          confluenceFamilyScore: preMlConfluenceFamilyScore,
          regimeLabel: String(regime.result.meta?.regimeLabel ?? ""),
          regimeChop: !!regime.result.meta?.chopStrong || !!regime.result.meta?.avoid,
          marketType: extraction.marketType,
          timeframe: extraction.timeframe
        });
        if (executionProfile === "rapido") {
          const skipped = (name, role) => ({
            id: name,
            name,
            role,
            status: "skipped",
            direction: "WAIT",
            technicalConfidence: 0,
            dataQuality: 0,
            evidences: [],
            missing: ["Modo r\xE1pido: adapter opcional n\xE3o executado."],
            justification: "Adapter opcional pulado no perfil r\xE1pido."
          });
          return { ml: ml2, smolvlm: skipped("smolvlm", "Adapter opcional SmolVLM (n\xE3o executado no modo r\xE1pido)"), chronos: skipped("chronos", "Adapter opcional Chronos (n\xE3o executado no modo r\xE1pido)") };
        }
        const [smolvlm2, chronos2] = await Promise.all([
          analyzeWithSmolVLM(input.inputMeta?.imageDataUrl ?? ""),
          analyzeWithChronos(candles)
        ]);
        return { ml: ml2, smolvlm: smolvlm2, chronos: chronos2 };
      },
      onSuccessDetail: (v) => v.ml.status === "not_trained" ? "ML n\xE3o treinado / crit\xE9rios insuficientes" : v.ml.status === "blocked" ? `ML bloqueado (${v.ml.meta?.drift?.status === "high" ? "drift alto" : "dados/crit\xE9rio"})` : `ML ${v.ml.direction} (${v.ml.technicalConfidence}%)`
    });
    const confirmation = await runStage({
      getStages: () => stages,
      id: "confirmation",
      detail: "Validando conflu\xEAncia, contradi\xE7\xF5es e riscos...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const visualOnly = recognitionMode === "visual_only";
        const markSkippedVisualOnly = (r) => {
          if (!visualOnly) return r;
          return {
            ...r,
            status: "skipped",
            direction: "WAIT",
            technicalConfidence: 0,
            justification: "[Modo somente evid\xEAncia visual] Indicador calculado desativado neste modo. " + (r.justification || ""),
            missing: [...r.missing || [], "Modo somente evid\xEAncia visual ativo: use o reconhecimento visual (cor/legenda/pain\xE9is)."],
            meta: { ...r.meta || {}, skippedByVisualOnlyMode: true }
          };
        };
        const trendR = visualOnly ? markSkippedVisualOnly(trend.result) : trend.result;
        const momentumR = visualOnly ? markSkippedVisualOnly(momentum2.result) : momentum2.result;
        const bollR = visualOnly ? markSkippedVisualOnly(boll.result) : boll.result;
        const advancedR = visualOnly ? markSkippedVisualOnly(advanced.result) : advanced.result;
        const macdR = visualOnly ? markSkippedVisualOnly(macdRes.result) : macdRes.result;
        const stochR = visualOnly ? markSkippedVisualOnly(stochRes.result) : stochRes.result;
        const paR = visualOnly ? markSkippedVisualOnly(pa) : pa;
        const structureR = visualOnly ? markSkippedVisualOnly(structure.result) : structure.result;
        const regimeR = visualOnly ? markSkippedVisualOnly(regime.result) : regime.result;
        const flowR = visualOnly ? markSkippedVisualOnly(flow.result) : flow.result;
        const scalperR = visualOnly ? markSkippedVisualOnly(scalper.result) : scalper.result;
        const masterR = visualOnly ? markSkippedVisualOnly(master.result) : master.result;
        const nextCandleR = visualOnly ? markSkippedVisualOnly(nextCandle.result) : nextCandle.result;
        const mlR = visualOnly ? markSkippedVisualOnly(ml) : ml;
        const smolR = visualOnly ? markSkippedVisualOnly(smolvlm) : smolvlm;
        const chronosR = visualOnly ? markSkippedVisualOnly(chronos) : chronos;
        const preConsensusSpecialists2 = [
          dataIntegrity.result,
          visualSpecialist,
          trendR,
          momentumR,
          bollR,
          advancedR,
          macdR,
          stochR,
          paR,
          structureR,
          regimeR,
          flowR,
          scalperR,
          masterR,
          nextCandleR,
          mlR,
          smolR,
          chronosR
        ];
        const bbLast = boll.series[boll.series.length - 1] ?? null;
        const bbPercentB = typeof boll.result.meta?.percentB === "number" ? boll.result.meta.percentB : bbLast?.percentB ?? null;
        const bbBandwidth = typeof boll.result.meta?.bandwidth === "number" ? boll.result.meta.bandwidth : bbLast?.bandwidth ?? null;
        const preDirs = preConsensusSpecialists2.filter((s) => s.status === "ok" && !["visual", "confirmation", "dataIntegrity", "master"].includes(s.id));
        const preCalls = preDirs.filter((s) => s.direction === "CALL").length;
        const prePuts = preDirs.filter((s) => s.direction === "PUT").length;
        const preDominant = preCalls > prePuts ? "CALL" : prePuts > preCalls ? "PUT" : "WAIT";
        const preAgree = preDirs.length > 0 ? Math.max(preCalls, prePuts) / preDirs.length : 0;
        const preRR = computeRiskReward(preDominant, lastClose, structure.support, structure.resistance);
        const preRRRatio = (() => {
          if (!preRR || preRR === "N/D") return null;
          const m = preRR.match(/1\s*:\s*([0-9.]+)/);
          return m ? Number(m[1]) : null;
        })();
        const paMeta = pa.meta || {};
        const paPatterns = Array.isArray(paMeta.patterns) ? paMeta.patterns : [];
        const hasClearTrigger = nextCandle.projection.triggerConfirmed === true || paPatterns.some((p) => p?.confirmed && p?.direction === preDominant && preDominant !== "WAIT") || preAgree >= 0.6;
        const confirmation2 = analyzeConfirmation({
          specialists: preConsensusSpecialists2,
          candles,
          extraction,
          dataIntegrity: dataIntegrity.report,
          riskProfile: options.riskProfile ?? "conservador",
          riskRewardRatio: preRRRatio,
          regimeAvoid: regimeContext.regimeAvoid || regimeContext.regimeChopStrong,
          regimeLabel: regimeContext.regimeLabel,
          adx14: regimeContext.adx14,
          bbPercentB,
          bbBandwidth,
          hasClearTrigger
        });
        return { confirmation: confirmation2, preConsensusSpecialists: preConsensusSpecialists2 };
      },
      onSuccessDetail: (v) => `${v.confirmation.meta?.verdict ?? "OK"} \u2022 score ${v.confirmation.technicalConfidence}% \u2022 ${v.confirmation.meta?.riskProfile ?? "conservador"}`
    });
    const { confirmation: confirmationResult, preConsensusSpecialists } = confirmation;
    const consensusBundle = await runStage({
      getStages: () => stages,
      id: "consensus",
      detail: "Combinando especialistas e gerando decis\xE3o final...",
      emit,
      setStages,
      timeoutMs: stageTimeoutMs,
      signal: options.signal,
      work: () => {
        const specialists2 = [...preConsensusSpecialists, confirmationResult];
        const consensus2 = buildConsensus({
          extraction,
          specialists: specialists2,
          candles,
          support: structure.support,
          resistance: structure.resistance,
          analysisTime: analysisStartedAt,
          riskProfile: options.riskProfile ?? "conservador"
        });
        return { specialists: specialists2, consensus: consensus2 };
      },
      onSuccessDetail: (v) => `${v.consensus.direction} (conflu\xEAncia ${v.consensus.agreementCount}/${v.consensus.totalEvaluated}, qualidade ${v.consensus.setupQuality})`
    });
    const { specialists, consensus } = consensusBundle;
    const signal = consensus.signal;
    const trendLabel = signalToTrend(signal);
    const summary = buildSummary(consensus.direction, specialists, consensus.blockReasons, nextCandle.projection.direction, nextCandle.projection.confidence);
    const summaryNote = consensus.diagnostics?.recommendationReason ?? (consensus.blockReasons.length > 0 ? `Avisos: ${consensus.blockReasons[0]}` : consensus.entryWindow ?? "Aguardar confirma\xE7\xE3o de candle fechado.");
    const recommendation = buildRecommendation(
      consensus.direction,
      consensus.diagnostics?.recommendationReason ?? consensus.reasons[0] ?? "",
      consensus.entryWindow,
      consensus.expirationSuggestion,
      consensus.setupQuality,
      nextCandle.projection.direction,
      nextCandle.projection.confidence,
      consensus.diagnostics?.recommendedAction
    );
    const legacyPatterns = buildLegacyPatterns(pa, buildNextCandleLegacyPatterns(nextCandle.result));
    const trendForLegacy = specialists.find((s) => s.id === "trend") ?? trend.result;
    const momentumForLegacy = specialists.find((s) => s.id === "momentum") ?? momentum2.result;
    const bollForLegacy = specialists.find((s) => s.id === "bollinger") ?? boll.result;
    const regimeForLegacy = specialists.find((s) => s.id === "regime") ?? regime.result;
    const macdForLegacy = specialists.find((s) => s.id === "macd") ?? macdRes.result;
    const stochForLegacy = specialists.find((s) => s.id === "stochastic") ?? stochRes.result;
    const advForLegacy = specialists.find((s) => s.id === "advancedMomentum") ?? advanced.result;
    const flowForLegacy = specialists.find((s) => s.id === "volumeFlow") ?? flow.result;
    const legacyIndicatorsFinal = buildLegacyIndicators(trendForLegacy, momentumForLegacy, bollForLegacy, regimeForLegacy, visualRecognition, macdForLegacy, stochForLegacy, advForLegacy, flowForLegacy);
    const supportStr = structure.supportLabel && structure.supportLabel !== "N/D" ? structure.supportLabel : formatLevel(structure.support, extraction.scale);
    const resistanceStr = structure.resistanceLabel && structure.resistanceLabel !== "N/D" ? structure.resistanceLabel : formatLevel(structure.resistance, extraction.scale);
    const riskReward = computeRiskReward(consensus.direction, lastClose, structure.support, structure.resistance);
    stages = markStageDone(stages, "done", `${consensus.direction} \u2022 Expira\xE7\xE3o: ${consensus.expirationSuggestion ?? "N/D"}`);
    emit();
    const lastCandle = candles[candles.length - 1];
    const atr14 = regime.result.meta?.atr14 ?? null;
    const atrPct = typeof atr14 === "number" && lastCandle ? atr14 / Math.max(Math.abs(lastCandle.close), 1e-4) * 100 : null;
    const result = {
      signal,
      confidence: consensus.setupQuality,
      trend: trendLabel,
      support: supportStr,
      resistance: resistanceStr,
      riskReward,
      breakout: pa.justification.toLowerCase().includes("rompimento") || structure.result.evidences.some((e) => e.label === "BOS" || e.label === "Falso rompimento"),
      entryTime: getBrasiliaTimeFull(analysisStartedAt),
      duration: consensus.expirationSeconds ? consensus.expirationSeconds === 60 ? "1 min" : `${consensus.expirationSeconds} seg` : consensus.expirationMinutes ? `${consensus.expirationMinutes} min` : extraction.timeframe === "M5" ? "5 min" : extraction.timeframe === "M1" ? "1 min" : "N/D",
      durationLabel: consensus.expirationSuggestion ?? (extraction.timeframe === "M5" ? "5 MINUTOS" : extraction.timeframe === "M1" ? "1 MINUTO" : "TIMEFRAME N/D"),
      recommendation,
      summary,
      summaryNote,
      patterns: legacyPatterns,
      indicators: legacyIndicatorsFinal,
      direction: consensus.direction,
      timeframe: extraction.timeframe,
      timeframeReason: extraction.timeframeReason,
      marketType: extraction.marketType,
      imageQuality: extraction.qualityScore,
      imageQualityIssues: extraction.qualityIssues,
      extraction: {
        candlesDetected: extraction.candles.length,
        scale: extraction.scale,
        chartAreaFound: !!extraction.chartArea,
        notes: extraction.notes,
        visionMeta: extraction.visionMeta
      },
      visualRecognition,
      indicatorsSnapshot: {
        ema20: trend.result.meta?.ema20 ?? null,
        ema50: trend.result.meta?.ema50 ?? null,
        ema100: trend.result.meta?.ema100 ?? null,
        ema200: trend.result.meta?.ema200 ?? null,
        ema20Prev: trend.result.meta?.ema20Prev ?? null,
        ema50Prev: trend.result.meta?.ema50Prev ?? null,
        ema200Prev: trend.result.meta?.ema200Prev ?? null,
        emaSlope20: trend.result.meta?.slope20 ?? null,
        emaSlope50: trend.result.meta?.slope50 ?? null,
        emaSlope200: trend.result.meta?.slope200 ?? null,
        rsi14: momentum2.result.meta?.rsi14 ?? null,
        rsi7: momentum2.result.meta?.rsi7 ?? null,
        rsi14Prev: momentum2.result.meta?.rsi14Prev ?? null,
        rsi7Prev: momentum2.result.meta?.rsi7Prev ?? null,
        bb: boll.series[boll.series.length - 1] ? {
          period: 20,
          stdDev: 2,
          upper: boll.result.meta?.upper ?? boll.series[boll.series.length - 1].upper,
          middle: boll.result.meta?.middle ?? boll.series[boll.series.length - 1].middle,
          lower: boll.result.meta?.lower ?? boll.series[boll.series.length - 1].lower,
          bandwidth: boll.result.meta?.bandwidth ?? boll.series[boll.series.length - 1].bandwidth,
          percentB: boll.result.meta?.percentB ?? boll.series[boll.series.length - 1].percentB
        } : null,
        atr14: regime.result.meta?.atr14 ?? null,
        adx14: regime.result.meta?.adx14 ?? null,
        macdHistogram: macdRes.result.meta?.histogram ?? null,
        macdSignal: macdRes.result.meta?.signal ?? null,
        macdLine: macdRes.result.meta?.macd ?? null,
        stochK: stochRes.result.meta?.k ?? null,
        stochD: stochRes.result.meta?.d ?? null,
        cci20: advanced.result.meta?.cci ?? null,
        williamsR: advanced.result.meta?.williamsR ?? null,
        vwap: advanced.result.meta?.vwap ?? null,
        atrPct,
        atrPctOfRange: regime.result.meta?.atrPct ?? atrPct,
        priceZScore: regime.result.meta?.priceZScore ?? advanced.result.meta?.priceZScore ?? null,
        slopeNorm: regime.result.meta?.slopeNorm ?? trend.result.meta?.slopeNorm ?? null,
        efficiencyRatio: regime.result.meta?.efficiency ?? null,
        vwapIsProxy: true,
        obvIsProxy: flow.result.meta?.source !== "real",
        volumeIsProxy: flow.result.meta?.source !== "real"
      },
      specialists,
      consensus,
      nextCandleProjection: nextCandle.projection,
      stages: [...stages],
      generatedAt: analysisStartedAt.toISOString(),
      engineVersion: "3.13.0-ampliacao-enciclopedia-estrutura-ensemble",
      schemaVersion: RESULT_SCHEMA_VERSION,
      isSimulated: false,
      dataIntegrity: dataIntegrity.report,
      confluence: consensus.confluence,
      diagnostics: consensus.diagnostics,
      engineWarnings: [...consensus.blockReasons || [], ...(dataIntegrity.report.issues || []).slice(0, 4)].slice(0, 10),
      recognitionMode,
      userContext: normalizeUserContext(options, extraction),
      setupQualityScore: consensus.setupQuality,
      heuristicDirectionScore: consensus.direction === "WAIT" ? 0 : consensus.setupQuality,
      calibratedProbability: consensus.statisticalProbability ?? null,
      executionProfile
    };
    applyCanonicalScores(result);
    try {
      result.multiEngine = await attachMultiEngineToResult({
        extraction,
        candles,
        visualRecognition,
        realVolumes: options.realVolumes,
        legacyResult: result,
        analysisTime: analysisStartedAt
      });
    } catch (multiEngineError) {
      const msg = multiEngineError instanceof Error ? multiEngineError.message : String(multiEngineError);
      result.engineWarnings = [...result.engineWarnings ?? [], `Subsistema multi-motor indispon\xEDvel: ${msg}`].slice(-12);
    }
    if (shouldSaveSnapshot) {
      snapshot = buildSnapshot({
        createdAt: result.generatedAt,
        inputMeta: input.inputMeta,
        extraction,
        visualRecognition,
        specialists,
        consensus,
        result: null,
        stages,
        options: { ...options, executionProfile }
      });
      snapshot.result = { ...result, snapshot: void 0 };
      result.snapshot = snapshot;
    }
    return result;
  } catch (error) {
    if (isAbortError(error) || error && typeof error === "object" && error.name === "TimeoutError") {
      const msg = error instanceof Error ? error.message : String(error);
      const running = stages.find((s) => s.status === "running");
      if (running) {
        stages = markStageError(stages, running.id, msg, error?.name === "TimeoutError");
      }
      stages = markStageDone(stages, "done", `Falha: ${msg}`, "error");
      emit();
    }
    throw error;
  }
}

// src/__test_multi_engine__.ts
var passed = 0;
var failed = 0;
var failures = [];
function check(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`PASS | ${name}${detail ? ` | ${detail}` : ""}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`FAIL | ${name}${detail ? ` | ${detail}` : ""}`);
  }
}
var FIXED_TIME = /* @__PURE__ */ new Date("2026-12-23T12:00:00.000Z");
function mkCandle(i, open, close, high, low, forming = false) {
  const bodyTop = Math.max(open, close);
  const bodyBottom = Math.min(open, close);
  return {
    index: i,
    x: i * 10,
    open,
    close,
    high,
    low,
    bodyTop,
    bodyBottom,
    wickTop: high,
    wickBottom: low,
    color: close > open ? "green" : close < open ? "red" : "doji",
    range: Math.max(1e-4, high - low),
    body: Math.abs(close - open),
    upperWick: Math.max(0, high - bodyTop),
    lowerWick: Math.max(0, bodyBottom - low),
    possiblyForming: forming
  };
}
var CYCLE_OFFSETS = [0.01, 6e-3, -3e-3, -4e-3, 9e-3, 7e-3, -3e-3, -4e-3, 0.011, 8e-3, 6e-3, 4e-3];
function trendSeries(n, dir) {
  const out = [];
  let p = dir === 1 ? 0.3 : 0.75;
  for (let i = 0; i < n; i++) {
    const off = CYCLE_OFFSETS[i % CYCLE_OFFSETS.length] * dir;
    const o = p;
    const c = p + off;
    out.push(mkCandle(i, o, c, Math.max(o, c) + 2e-3, Math.min(o, c) - (dir === 1 ? 15e-4 : 4e-3)));
    p = c - dir * 1e-3;
  }
  return out;
}
function upSeries(n = 90) {
  return trendSeries(n, 1);
}
function downSeries(n = 90) {
  return trendSeries(n, -1);
}
function flatSeries(n = 90) {
  const out = [];
  let p = 0.5;
  for (let i = 0; i < n; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const o = p;
    const c = p + dir * 4e-3;
    out.push(mkCandle(i, o, c, Math.max(o, c) + 3e-3, Math.min(o, c) - 3e-3));
    p = c;
  }
  return out;
}
function climaxUpSeries() {
  const base = upSeries(60);
  let p = base[base.length - 1].close;
  const out = base.slice();
  for (let k = 0; k < 7; k++) {
    const i = out.length;
    const o = p;
    const c = p + 0.025;
    out.push(mkCandle(i, o, c, c + 0.035, o - 1e-3));
    p = c;
  }
  return out;
}
function makeExtraction(candles, overrides = {}) {
  const lo = candles.length ? Math.min(...candles.map((c) => c.low)) : 0;
  const hi = candles.length ? Math.max(...candles.map((c) => c.high)) : 1;
  return {
    ok: candles.length >= 10,
    imageWidth: 1e3,
    imageHeight: 600,
    chartArea: { x: 20, y: 20, width: 960, height: 540 },
    candles,
    priceMin: lo,
    priceMax: hi,
    scale: "pixel-normalized",
    timeframe: "M1",
    timeframeReason: "teste",
    asset: "TEST",
    marketType: "standard",
    qualityScore: 88,
    qualityIssues: [],
    notes: ["fixture sint\xE9tica"],
    ...overrides
  };
}
function makeInput(candles, opts = {}) {
  const cs = opts.formingLast ? candles.map((c, i) => i === candles.length - 1 ? { ...c, possiblyForming: true } : c) : candles;
  const ex = makeExtraction(cs, { timeframe: opts.timeframe ?? "M1", ...opts.extraction ?? {} });
  if (opts.formingLast) {
    ex.visionMeta = {
      formingCandleDetected: true,
      formingCandleIndex: cs[cs.length - 1].index,
      chronology: {
        currentCandleIndex: cs[cs.length - 1].index,
        lastClosedCandleIndex: cs[cs.length - 2].index,
        previousCandleIndexes: cs.slice(0, -1).map((c) => c.index),
        detectionBasis: "teste",
        sequence: "teste"
      }
    };
  }
  return {
    extraction: ex,
    candles: cs,
    visualRecognition: opts.visualRecognition ?? null,
    realVolumes: opts.realVolumes,
    legacyResult: opts.legacyResult ?? null,
    analysisTime: opts.analysisTime ?? FIXED_TIME
  };
}
function makePixelBuffer(w, h, mode) {
  const buf = new Uint8ClampedArray(w * h * 4);
  let seed = 123456789;
  const rnd = () => {
    seed = 1103515245 * seed + 12345 & 2147483647;
    return seed / 2147483647;
  };
  const clamp8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let r = 128, g = 128, b = 128;
      if (mode !== "blank") {
        const isGreen3 = Math.floor(x / 12) % 2 === 0;
        if (isGreen3) {
          r = 20;
          g = 190;
          b = 90;
        } else {
          r = 220;
          g = 50;
          b = 60;
        }
        if (y % 37 < 2) {
          r = 240;
          g = 240;
          b = 240;
        }
        if (mode === "noisy") {
          r = clamp8(r + (rnd() - 0.5) * 190);
          g = clamp8(g + (rnd() - 0.5) * 190);
          b = clamp8(b + (rnd() - 0.5) * 190);
        }
      }
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    }
  }
  return buf;
}
function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}
var VALID_STATUS = ["success", "partial", "insufficient_data", "unavailable", "error", "timeout"];
async function run() {
  const stripesBuf = makePixelBuffer(500, 400, "stripes");
  const metrics = computePixelMetrics(500, 400, stripesBuf, FIXED_TIME);
  check("pixelMetrics: calcula m\xE9tricas v\xE1lidas", !!metrics && metrics.width === 500 && metrics.height === 400 && metrics.sampledPixels > 0);
  check(
    "pixelMetrics: campos num\xE9ricos dentro das faixas",
    !!metrics && metrics.contrast > 20 && metrics.sharpnessScore > 5 && metrics.sharpnessScore <= 100 && metrics.noiseScore >= 0 && metrics.noiseScore <= 100 && metrics.colorFraction > 0.5 && metrics.darkFraction >= 0 && metrics.darkFraction <= 1 && metrics.brightFraction >= 0 && metrics.brightFraction <= 1 && metrics.brightness > 0 && metrics.brightness < 255,
    metrics ? `contrast=${metrics.contrast} sharp=${metrics.sharpnessScore} noise=${metrics.noiseScore}` : ""
  );
  check("pixelMetrics: computedAt usa rel\xF3gio injetado", metrics?.computedAt === FIXED_TIME.toISOString());
  check("pixelMetrics: determin\xEDstico com mesma entrada", JSON.stringify(metrics) === JSON.stringify(computePixelMetrics(500, 400, stripesBuf, FIXED_TIME)));
  check("pixelMetrics: retorna null para dimens\xF5es inv\xE1lidas", computePixelMetrics(0, 400, stripesBuf) === null);
  check("pixelMetrics: retorna null para buffer curto", computePixelMetrics(500, 400, new Uint8ClampedArray(20)) === null);
  const blankMetrics = computePixelMetrics(500, 400, makePixelBuffer(500, 400, "blank"), FIXED_TIME);
  check("pixelMetrics: imagem chapada tem contraste ~0 e sem cor", blankMetrics.contrast < 1 && blankMetrics.sharpnessScore < 1 && blankMetrics.colorFraction === 0, `contrast=${blankMetrics.contrast}`);
  const noisyMetrics = computePixelMetrics(500, 400, makePixelBuffer(500, 400, "noisy"), FIXED_TIME);
  check("pixelMetrics: ru\xEDdo aleat\xF3rio eleva noiseScore vs listras", noisyMetrics.noiseScore > (metrics?.noiseScore ?? 0), `${noisyMetrics.noiseScore} > ${metrics?.noiseScore}`);
  const candlesUp = upSeries(90);
  const exGood = makeExtraction(candlesUp);
  const iqGood = analyzeImageQuality({ extraction: exGood, pixelMetrics: metrics });
  check("imageQuality: boa imagem + 90 candles => canAnalyze", iqGood.data?.canAnalyze === true && (iqGood.data?.grade === "Boa" || iqGood.data?.grade === "Excelente") && iqGood.status !== "insufficient_data", `score=${iqGood.data?.imageQualityScore} grade=${iqGood.data?.grade}`);
  check("imageQuality: m\xE9tricas de pixel anexadas ao laudo", iqGood.data?.metrics?.width === 500 && iqGood.data?.metrics?.sharpnessScore === metrics?.sharpnessScore);
  const iqBlank = analyzeImageQuality({ extraction: exGood, pixelMetrics: blankMetrics });
  check("imageQuality: imagem sem sinal visual => n\xE3o analis\xE1vel", iqBlank.data?.canAnalyze === false && iqBlank.data?.grade === "Insuficiente" && iqBlank.status === "insufficient_data" && iqBlank.bias === "no_edge", `score=${iqBlank.data?.imageQualityScore}`);
  check("imageQuality: alerta de sinal visual ausente presente", (iqBlank.data?.imageWarnings ?? []).some((w) => /sem sinal visual|contraste|nitidez/i.test(w)));
  const iqNoMetrics = analyzeImageQuality({ extraction: exGood });
  check("imageQuality: sem m\xE9tricas de pixel => limita\xE7\xE3o expl\xEDcita, n\xE3o inventa m\xE9tricas", iqNoMetrics.data?.metrics === null && iqNoMetrics.limitations.some((l) => /Métricas de pixel indisponíveis/i.test(l)) && iqNoMetrics.data?.canAnalyze === true);
  const exInvalid = makeExtraction(candlesUp, { ok: false });
  const iqInvalid = analyzeImageQuality({ extraction: exInvalid });
  check("imageQuality: extra\xE7\xE3o inv\xE1lida (ok=false) => bloqueia e limita score", iqInvalid.data?.canAnalyze === false && (iqInvalid.data?.imageQualityScore ?? 99) <= 25 && iqInvalid.status === "insufficient_data");
  const exShort = makeExtraction(upSeries(3));
  const iqShort = analyzeImageQuality({ extraction: exShort });
  check("imageQuality: <5 candles => n\xE3o analis\xE1vel", iqShort.data?.canAnalyze === false && iqShort.data?.grade === "Insuficiente" && iqShort.status === "insufficient_data");
  const ctxUp = buildSharedContext(makeInput(candlesUp));
  check("contexto: todos os candles fechados quando nenhum em forma\xE7\xE3o", ctxUp.closedCount === 90 && ctxUp.formingCandle === null && ctxUp.candles.length === 90);
  const vols = candlesUp.map((c, i) => 100 + i % 5 * 20 + (c.color === "green" ? 40 : 0));
  const ctxForming = buildSharedContext(makeInput(candlesUp, { formingLast: true, realVolumes: vols }));
  check("contexto: candle em forma\xE7\xE3o exclu\xEDdo da s\xE9rie de decis\xE3o", ctxForming.closedCount === 89 && ctxForming.formingCandle?.index === 89 && ctxForming.candles.every((c) => !c.possiblyForming));
  check("contexto: volume real alinhado aos candles fechados", ctxForming.volumes?.length === 89 && ctxForming.volumes?.[0] === vols[0] && ctxForming.volumes?.[88] === vols[88] && ctxForming.realVolumesProvided);
  const ctxBadVols = buildSharedContext(makeInput(candlesUp, { realVolumes: vols.slice(0, -1) }));
  check("contexto: volume com tamanho inv\xE1lido \xE9 ignorado (sem proxy)", ctxBadVols.volumes === null && ctxBadVols.volumesNotes.some((n) => /Volume real ignorado/i.test(n)));
  const csRes = analyzeCandlesticksEngine(ctxUp);
  const csFindings = csRes.data?.findings ?? [];
  check("candlesticks: status e achados presentes na alta sint\xE9tica", csRes.status === "success" || csRes.status === "partial");
  check("candlesticks: achados mapeados com contrato completo", csFindings.length > 0 && csFindings.every((f) => f.patternName && f.patternNamePt && ["bullish", "bearish", "neutral"].includes(f.directionBias) && f.strengthScore >= 0 && f.strengthScore <= 1 && f.confirmationStatus !== void 0 && f.candleIndexes.every((idx) => idx >= 0 && idx < 90)), `${csFindings.length} achados`);
  check("candlesticks: limite de achados respeitado", csFindings.length <= CONFIG.maxFindings);
  check("candlesticks: vi\xE9s de alta na tend\xEAncia sint\xE9tica", csRes.bias === "bullish" && (csRes.biasScore ?? 0) > 0, `bias=${csRes.bias} score=${csRes.biasScore}`);
  check("candlesticks: aviso de correla\xE7\xE3o/sobreposi\xE7\xE3o presente", typeof csRes.data?.correlatedWarning === "string" && csRes.data.correlatedWarning.length > 0);
  const csShort = analyzeCandlesticksEngine(buildSharedContext(makeInput(upSeries(3))));
  check("candlesticks: <5 candles => insufficient_data sem vi\xE9s", csShort.status === "insufficient_data" && csShort.bias === "no_edge" && (csShort.data?.findings.length ?? -1) === 0);
  const csDown = analyzeCandlesticksEngine(buildSharedContext(makeInput(downSeries(90))));
  check("candlesticks: vi\xE9s de baixa na queda sint\xE9tica", csDown.bias === "bearish" && (csDown.biasScore ?? 0) < 0, `bias=${csDown.bias} score=${csDown.biasScore}`);
  const trendUp = analyzeTrendEngine(ctxUp);
  check("trend: alta sint\xE9tica classificada ALTA/bullish", trendUp.data?.dominantTrend === "ALTA" && trendUp.bias === "bullish" && (trendUp.biasScore ?? 0) > 15, `score=${trendUp.biasScore} strength=${trendUp.data?.trendStrength}`);
  check("trend: estrutura, swings e evid\xEAncias presentes", trendUp.data?.structureTrend === "ALTA" && trendUp.data.swings.length > 0 && trendUp.evidence.length >= 3 && trendUp.data?.marketRegime !== "INDISPON\xCDVEL");
  const trendDown = analyzeTrendEngine(buildSharedContext(makeInput(downSeries(90))));
  check("trend: baixa sint\xE9tica classificada BAIXA/bearish", trendDown.data?.dominantTrend === "BAIXA" && trendDown.bias === "bearish" && (trendDown.biasScore ?? 0) < -15, `score=${trendDown.biasScore}`);
  const trendFlat = analyzeTrendEngine(buildSharedContext(makeInput(flatSeries(90))));
  check("trend: lateral/chop detectado no mercado plano", trendFlat.data?.regimeChopStrong === true && /lateral|chop/i.test(trendFlat.data?.regimeLabel ?? ""), trendFlat.data?.regimeLabel);
  check("trend: convic\xE7\xE3o limitada no regime chop", Math.abs(trendFlat.biasScore ?? 99) < Math.abs(trendUp.biasScore ?? 0));
  const trendShort = analyzeTrendEngine(buildSharedContext(makeInput(upSeries(3))));
  check("trend: <5 candles => insufficient_data/INDEFINIDA", trendShort.status === "insufficient_data" && trendShort.data?.dominantTrend === "INDEFINIDA" && trendShort.bias === "no_edge");
  const paUp = analyzePriceActionEngine(ctxUp);
  const paEvents = paUp.data?.events ?? [];
  check("priceAction: eventos e score coerentes na alta", (paUp.status === "success" || paUp.status === "partial") && paEvents.length > 0 && isNum(paUp.data?.scoreNet) && Math.abs(paUp.data.scoreNet) <= 100, `eventos=${paEvents.length} score=${paUp.data?.scoreNet}`);
  check("priceAction: eventos t\xEAm dire\xE7\xE3o e \xEDndice dentro da s\xE9rie fechada", paEvents.every((e) => ["bullish", "bearish", "neutral"].includes(e.direction) && e.index >= 0 && e.index < 90 && e.strength >= 0 && e.strength <= 1));
  check("priceAction: score final de alta \xE9 positivo", (paUp.data?.scoreNet ?? -1) > 0 && paUp.bias === "bullish", `bias=${paUp.bias} score=${paUp.data?.scoreNet}`);
  const paShort = analyzePriceActionEngine(buildSharedContext(makeInput(upSeries(3))));
  check("priceAction: <5 candles => insufficient_data", paShort.status === "insufficient_data" && paShort.bias === "no_edge" && (paShort.data?.events.length ?? -1) === 0);
  const srUp = analyzeSupportResistanceEngine(ctxUp);
  check("S/R: n\xEDveis e zonas mapeados na alta", (srUp.status === "success" || srUp.status === "partial") && srUp.data?.nearestSupport !== null && srUp.data?.nearestResistance !== null, `sup=${srUp.data?.nearestSupport?.price} res=${srUp.data?.nearestResistance?.price}`);
  check("S/R: zonas com dist\xE2ncias e for\xE7as v\xE1lidas", [...srUp.data?.supportZones ?? [], ...srUp.data?.resistanceZones ?? []].every((z) => isNum(z.price) && z.touches >= 1 && z.strength >= 0 && z.distance >= 0 && (z.distanceInAtr === null || z.distanceInAtr >= 0)));
  check("S/R: breakoutRisk em enum v\xE1lido e evid\xEAncias presentes", ["baixo", "moderado", "alto"].includes(srUp.data?.breakoutRisk ?? "") && srUp.evidence.length >= 2);
  check("S/R: zonas de oferta/demanda e trendlines s\xE3o arrays", Array.isArray(srUp.data?.supplyZones) && Array.isArray(srUp.data?.demandZones) && Array.isArray(srUp.data?.trendlines));
  const srShort = analyzeSupportResistanceEngine(buildSharedContext(makeInput(upSeries(3))));
  check("S/R: <5 candles => insufficient_data sem n\xEDveis inventados", srShort.status === "insufficient_data" && srShort.data?.nearestSupport === null && srShort.data?.nearestResistance === null && srShort.data?.breakoutRisk === "alto");
  const cpUp = analyzeChartPatternEngine(ctxUp);
  const cpPatterns = cpUp.data?.patterns ?? [];
  check("chartPatterns: detec\xE7\xE3o heur\xEDstica na alta sint\xE9tica", (cpUp.status === "success" || cpUp.status === "partial") && cpPatterns.length > 0, cpPatterns.map((p) => p.id).join(","));
  check("chartPatterns: parti\xE7\xE3o confirmed/forming consistente", (cpUp.data?.confirmedPatterns.length ?? 0) + (cpUp.data?.formingPatterns.length ?? 0) === cpPatterns.length);
  check("chartPatterns: ids \xFAnicos, for\xE7a 0-1 e \xEDndices na s\xE9rie", new Set(cpPatterns.map((p) => p.id)).size === cpPatterns.length && cpPatterns.every((p) => p.strengthScore >= 0 && p.strengthScore <= 1 && (p.source === "legacy" || p.source === "geometry") && p.candleIndexes.every((idx) => idx >= 0 && idx < 90) && p.limitations.length > 0));
  check("chartPatterns: netScore dentro de -100..100 e coerente com dire\xE7\xE3o", Math.abs(cpUp.data?.netScore ?? 999) <= 100 && ["bullish", "bearish", "neutral"].includes(cpUp.data?.netDirection ?? ""));
  check("chartPatterns: figuras incluem confirma\xE7\xE3o expl\xEDcita/invalida\xE7\xE3o", cpPatterns.every((p) => p.invalidation.length > 0 && p.geometry.length > 0 && (p.confirmationStatus === "confirmed" || p.confirmationStatus === "forming")));
  const cpShort = analyzeChartPatternEngine(buildSharedContext(makeInput(upSeries(3))));
  check("chartPatterns: <5 candles => insufficient_data", cpShort.status === "insufficient_data" && (cpShort.data?.patterns.length ?? -1) === 0);
  const indUp = analyzeIndicatorsEngine(ctxUp);
  const indUpData = indUp.data;
  check("indicators: leituras dispon\xEDveis na alta", indUpData.readings.length > 8 && indUpData.rsi14 !== null && indUpData.rsi14 > 50 && isNum(indUpData.macd.line) && isNum(indUpData.adx14) && isNum(indUpData.bollinger.percentB), `RSI14=${indUpData.rsi14} ADX=${indUpData.adx14}`);
  check("indicators: VWAP/OBV indispon\xEDveis sem volume real", indUpData.vwap === null && indUpData.obv === null && indUpData.volumeAvailable === false && indUpData.readings.find((r) => r.id === "vwap")?.available === false);
  check("indicators: limita\xE7\xE3o e nota de redund\xE2ncia presentes", indUp.limitations.some((l) => /volume real/i.test(l)) && indUpData.redundancyNotes.some((n) => /Volume real ausente|família de momento/i.test(n)));
  check("indicators: biasScore dentro da faixa e agrupamentos presentes", Math.abs(indUp.biasScore ?? 999) <= 100 && Object.keys(indUpData.groupedBias).length === 5 && (indUp.status === "success" || indUp.status === "partial"));
  const ctxWithVol = buildSharedContext(makeInput(candlesUp, { realVolumes: vols }));
  const indVol = analyzeIndicatorsEngine(ctxWithVol);
  check("indicators: com volume real calcula VWAP/OBV finitos", indVol.data?.volumeAvailable === true && isNum(indVol.data?.vwap) && isNum(indVol.data?.obv) && indVol.data?.readings.find((r) => r.id === "vwap")?.available === true);
  check("indicators: leitura OBV reflete volume real", indVol.data?.readings.find((r) => r.id === "obv")?.available === true);
  const indFlat = analyzeIndicatorsEngine(buildSharedContext(makeInput(flatSeries(90))));
  check("indicators: vi\xE9s atenuado em s\xE9rie lateral/ruidosa", Math.abs(indFlat.biasScore ?? 100) <= 55, `flat bias=${indFlat.biasScore}`);
  const indShort = analyzeIndicatorsEngine(buildSharedContext(makeInput(upSeries(3))));
  check("indicators: <5 candles => insufficient_data", indShort.status === "insufficient_data" && indShort.bias === "no_edge" && indShort.data?.rsi14 === null && indShort.data?.macd.line === null);
  const maUp = analyzeMovingAveragesEngine(ctxUp);
  const ema20 = maUp.data?.rows.find((r) => r.id === "ema20");
  const ema50 = maUp.data?.rows.find((r) => r.id === "ema50");
  const ema200 = maUp.data?.rows.find((r) => r.id === "ema200");
  check("movingAverages: 8 linhas (EMA/SMA) e alinhamento bullish na alta", maUp.data?.rows.length === 8 && maUp.data?.alignment.order === "bullish" && maUp.data?.alignment.priceAboveEma20 === true && maUp.bias === "bullish", `order=${maUp.data?.alignment.order} score=${maUp.biasScore}`);
  check("movingAverages: EMA20 > EMA50 > EMA100 na alta", isNum(ema20?.value) && isNum(ema50?.value) && ema20.value > ema50.value && maUp.data?.alignment.ema20AboveEma50 === true);
  check("movingAverages: EMA200 indispon\xEDvel com 90 candles (sem inven\xE7\xE3o)", ema200?.available === false && ema200?.value === null && maUp.status === "partial" && maUp.unavailableData.some((u) => /EMA200/.test(u)));
  check("movingAverages: cruzamentos e resumo de inclina\xE7\xE3o presentes", Array.isArray(maUp.data?.crosses) && typeof maUp.data?.slopeSummary === "string" && maUp.data.slopeSummary.length > 0);
  const maDown = analyzeMovingAveragesEngine(buildSharedContext(makeInput(downSeries(90))));
  check("movingAverages: alinhamento bearish na queda", maDown.data?.alignment.order === "bearish" && maDown.bias === "bearish" && (maDown.biasScore ?? 0) < 0, `score=${maDown.biasScore}`);
  const maLong = analyzeMovingAveragesEngine(buildSharedContext(makeInput(upSeries(220))));
  check("movingAverages: EMA200 dispon\xEDvel com 220 candles", maLong.data?.rows.find((r) => r.id === "ema200")?.available === true && maLong.status === "success");
  const visConflict = { emaAlignment: { ema20AboveEma50: false, ema50AboveEma100: false, cross20_50: "bearish" }, indicators: [], legend: { entries: [] } };
  const maVis = analyzeMovingAveragesEngine(buildSharedContext(makeInput(candlesUp, { visualRecognition: visConflict })));
  check("movingAverages: diverg\xEAncia visual vs calculado gera aviso", maVis.warnings.some((w) => /diverge do calculado/i.test(w)) && maVis.data?.visualLines.length === 0);
  const maShort = analyzeMovingAveragesEngine(buildSharedContext(makeInput(upSeries(3))));
  check("movingAverages: <5 candles => insufficient_data", maShort.status === "insufficient_data" && maShort.bias === "no_edge" && (maShort.data?.rows.length ?? -1) === 0);
  const volNone = analyzeVolumeEngine(ctxUp);
  check("volume: sem s\xE9rie real => unavailable e sem valores fabricados", volNone.status === "unavailable" && volNone.bias === "no_edge" && volNone.biasScore === 0 && volNone.data?.available === false && volNone.data?.lastVolume === null && volNone.data?.averageVolume20 === null && volNone.data?.relativeVolume === null && (volNone.data?.spikes.length ?? -1) === 0, `status=${volNone.status}`);
  check("volume: notas explicam aus\xEAncia e n\xE3o uso de proxy", (volNone.data?.notes ?? []).some((n) => /proxy/i.test(n)));
  const volVisual = analyzeVolumeEngine(buildSharedContext(makeInput(candlesUp, { visualRecognition: { volumeVisual: { detected: true, barsDetected: 42, dominantColor: "green", status: "OK", increasing: true } } })));
  check("volume: barras visuais sem s\xE9rie => partial, sem n\xFAmeros inventados", volVisual.status === "partial" && volVisual.data?.available === false && volVisual.bias === "neutral" && volVisual.biasScore === 0 && volVisual.data?.lastVolume === null && (volVisual.confidence ?? 99) <= 15);
  const volReal = analyzeVolumeEngine(ctxWithVol);
  check("volume: com volume real => dispon\xEDvel, relativo e OBV calculados", volReal.status === "success" && volReal.data?.available === true && volReal.data?.source === "provided" && volReal.data?.barsAnalyzed === 90 && isNum(volReal.data?.lastVolume) && isNum(volReal.data?.averageVolume20) && isNum(volReal.data?.relativeVolume) && volReal.data?.obvSlope !== "desconhecida");
  check("volume: vi\xE9s comprador com volume real crescente na alta", volReal.bias === "bullish" && (volReal.biasScore ?? 0) > 0, `bias=${volReal.bias} score=${volReal.biasScore} relVol=${volReal.data?.relativeVolume}`);
  check("volume: relativeVolume e upDownVolumeRatio finitos", isNum(volReal.data?.relativeVolume) && (volReal.data?.upDownVolumeRatio === null || isNum(volReal.data?.upDownVolumeRatio)));
  const volInvalidLen = analyzeVolumeEngine(ctxBadVols);
  check("volume: s\xE9rie de tamanho inv\xE1lido n\xE3o \xE9 usada", volInvalidLen.status === "unavailable" && volInvalidLen.data?.available === false);
  const volTooShort = analyzeVolumeEngine(buildSharedContext(makeInput(upSeries(3), { realVolumes: [1, 2, 3] })));
  check("volume: <5 candles => unavailable sem n\xFAmeros", volTooShort.status === "unavailable" && volTooShort.data?.available === false && volTooShort.data?.lastVolume === null);
  const revUp = analyzeReversalEngine(ctxUp);
  check("reversal: cen\xE1rio e scores presentes na alta", (revUp.status === "success" || revUp.status === "partial") && isNum(revUp.biasScore) && Math.abs(revUp.biasScore) <= 100 && typeof revUp.data?.scenario === "string" && revUp.data.continuationUpScore >= revUp.data.continuationDownScore, `scenario=${revUp.data?.scenario} score=${revUp.biasScore}`);
  check("reversal: vi\xE9s de continua\xE7\xE3o de alta na tend\xEAncia", revUp.data?.scenario === "continuacao_alta" && revUp.bias === "bullish");
  check("reversal: evid\xEAncias de continua\xE7\xE3o de alta presentes", (revUp.data?.evidenceForContinuationUp.length ?? 0) > 0 && Array.isArray(revUp.data?.evidenceForContinuationDown));
  const revClimax = analyzeReversalEngine(buildSharedContext(makeInput(climaxUpSeries())));
  check("reversal: cl\xEDmax comprador eleva exaust\xE3o compradora", (revClimax.data?.exhaustionBuyersScore ?? 0) > 0 && (revClimax.data?.evidenceForReversalDown.length ?? 0) > 0, `exBuy=${revClimax.data?.exhaustionBuyersScore} scenario=${revClimax.data?.scenario}`);
  const revShort = analyzeReversalEngine(buildSharedContext(makeInput(upSeries(3))));
  check("reversal: <5 candles => insufficient_data/sem_vantagem", revShort.status === "insufficient_data" && revShort.data?.scenario === "sem_vantagem" && revShort.bias === "no_edge");
  const stratUp = analyzeStrategiesEngine(ctxUp);
  const strategies = stratUp.data?.strategies ?? [];
  check("strategies: ensemble mapeado com estrat\xE9gias e dire\xE7\xE3o", strategies.length > 0 && strategies.every((s) => typeof s.id === "string" && s.weight > 0 && s.strength >= 0 && s.strength <= 1 && isNum(s.contribution) && ["CALL", "PUT", "WAIT"].includes(s.direction)), `${strategies.length} estrat\xE9gias`);
  check("strategies: contagem de ativas consistente", strategies.filter((s) => s.active).length === stratUp.data?.activeStrategies);
  check("strategies: vi\xE9s de alta na tend\xEAncia sint\xE9tica", stratUp.bias === "bullish" && (stratUp.biasScore ?? 0) > 0 && stratUp.data?.consensusDirection === "CALL", `dir=${stratUp.data?.consensusDirection} conf=${stratUp.data?.consensusConfidence}`);
  check("strategies: agreement e confian\xE7a em faixas v\xE1lidas", (stratUp.data?.agreement ?? -1) >= 0 && (stratUp.data?.agreement ?? 2) <= 1 && (stratUp.data?.consensusConfidence ?? -1) >= 0 && (stratUp.data?.consensusConfidence ?? 101) <= 100);
  const stratShort = analyzeStrategiesEngine(buildSharedContext(makeInput(upSeries(3))));
  check("strategies: <5 candles => insufficient_data com waitGate", stratShort.status === "insufficient_data" && stratShort.data?.waitGate === true && stratShort.bias === "no_edge" && (stratShort.data?.strategies.length ?? -1) === 0);
  const volRiskUp = analyzeVolatilityRiskEngine(ctxUp);
  const vr = volRiskUp.data;
  check("volatilityRisk: ATR/volatilidade mensur\xE1veis na s\xE9rie", isNum(vr.atr14) && isNum(vr.atrPct) && isNum(vr.realizedVolatility) && isNum(vr.bollingerBandwidth) && isNum(vr.rangeExpansion), `ATR%=${vr.atrPct} state=${vr.volatilityState} risk=${vr.riskLevel}`);
  check("volatilityRisk: motor \xE9 neutro por defini\xE7\xE3o (n\xE3o vota dire\xE7\xE3o)", volRiskUp.bias === "neutral" && volRiskUp.biasScore === 0);
  check("volatilityRisk: teto de confian\xE7a e notas presentes", isNum(vr.confidenceCap) && vr.confidenceCap >= 0 && vr.confidenceCap <= 100 && vr.riskNotes.length > 0 && ["alta", "normal", "baixa", "indefinida"].includes(vr.volatilityState));
  check("volatilityRisk: evid\xEAncias num\xE9ricas presentes", volRiskUp.evidence.length >= 4 && volRiskUp.limitations.length >= 2);
  const calm = [];
  let pc = 0.5;
  for (let i = 0; i < 70; i++) {
    const o = pc;
    const c = pc + (i % 2 === 0 ? 6e-4 : -4e-4);
    calm.push(mkCandle(i, o, c, Math.max(o, c) + 8e-4, Math.min(o, c) - 8e-4));
    pc = c;
  }
  const explode = calm.map((c) => ({ ...c }));
  const lastCalm = explode[explode.length - 1];
  explode[explode.length - 1] = mkCandle(lastCalm.index, lastCalm.open, lastCalm.close + 0.02, lastCalm.high + 0.03, lastCalm.low - 0.02);
  const vrCalm = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(calm, { timeframe: "M15" })));
  const vrExplode = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(explode, { timeframe: "M15" })));
  check("volatilityRisk: expans\xE3o de range eleva risco e reduz teto de confian\xE7a", (vrExplode.data?.riskLevel === "alto" || vrExplode.data?.riskLevel === "extremo") && vrExplode.data.confidenceCap <= vrCalm.data.confidenceCap && vrExplode.data?.suggestedCaution === true, `calm=${vrCalm.data?.riskLevel}/${vrCalm.data?.confidenceCap} explode=${vrExplode.data?.riskLevel}/${vrExplode.data?.confidenceCap}`);
  const vrShort = analyzeVolatilityRiskEngine(buildSharedContext(makeInput(upSeries(3))));
  check("volatilityRisk: <5 candles => insufficient_data/risco alto conservador", vrShort.status === "insufficient_data" && vrShort.bias === "no_edge" && vrShort.data?.atr14 === null && vrShort.data?.riskLevel === "alto");
  const upInput = makeInput(candlesUp);
  const upInputSnapshot = JSON.stringify({ candles: upInput.candles, extraction: upInput.extraction });
  const up = await runMultiEngineAnalysis(upInput);
  check("orquestrador: n\xE3o muta candles/extra\xE7\xE3o de entrada", JSON.stringify({ candles: upInput.candles, extraction: upInput.extraction }) === upInputSnapshot);
  check("orquestrador: analysisId \xFAnico no formato NEX-ME", /^NEX-ME-[a-z0-9]+-[a-z0-9]+$/.test(up.analysisId) && up.analysisId.length <= 48, up.analysisId);
  check("orquestrador: vers\xF5es e hor\xE1rio preenchidos", up.modelVersion === MULTI_ENGINE_MODEL_VERSION && up.configVersion === CONFIG.version && up.generatedAt === FIXED_TIME.toISOString());
  check("orquestrador: serializ\xE1vel em JSON (sem refer\xEAncias circulares)", (() => {
    try {
      return JSON.stringify(up).length > 1e3;
    } catch {
      return false;
    }
  })());
  check("orquestrador: 14 motores com status v\xE1lidos", up.engineStatuses.length === 14 && up.engineStatuses.every((s) => VALID_STATUS.includes(s.status) && isNum(s.durationMs) && s.durationMs >= 0), up.engineStatuses.map((s) => s.engineId).join(","));
  check("orquestrador: enginesResults cont\xE9m todos os motores", Object.keys(up.enginesResults).length === 14 && ["imageQuality", "candlesticks", "trendRegime", "priceAction", "supportResistance", "chartPatterns", "indicators", "movingAverages", "volume", "reversalExhaustion", "strategies", "volatilityRisk", "nextM1", "consensus"].every((id) => id in up.enginesResults));
  check("orquestrador: mercado e extra\xE7\xE3o resumidos", up.marketOverview.closedCandleCount === 90 && up.extractionSummary.closedCandleCount === 90 && up.marketOverview.timeframe === "M1" && up.marketOverview.volumeAvailable === false);
  check("orquestrador: confian\xE7a calibrada/win rate permanecem nulos", up.calibratedProbability === null && up.historicalWinRate === null && up.consensus.data?.calibratedProbability === null && up.consensus.data?.historicalWinRate === null);
  const nUp = up.nextM1Prediction;
  const nUpData = nUp.data;
  const pSumUp = (nUpData.probabilityUp ?? 0) + (nUpData.probabilityDown ?? 0) + (nUpData.probabilityNeutral ?? 0);
  check("nextM1: previs\xE3o de alta com alvo e horizonte expl\xEDcitos", nUpData.predictedDirection === "bullish" && nUpData.legacyDirection === "CALL" && nUpData.expectedHorizon === "pr\xF3ximo candle M1" && /M1/.test(nUpData.targetDefinition), `dir=${nUpData.predictedDirection} score=${nUpData.score} conf=${nUpData.confidenceScore}`);
  check("nextM1: probabilidades marcadas como N\xC3O calibradas", nUpData.calibrationStatus === "uncalibrated_heuristic" && /NÃO calibradas/i.test(nUpData.probabilityNote) && isNum(nUpData.probabilityUp) && isNum(nUpData.probabilityDown) && isNum(nUpData.probabilityNeutral) && nUpData.probabilityUp > nUpData.probabilityDown && Math.abs(pSumUp - 1) < 2e-3, `p=${nUpData.probabilityUp}/${nUpData.probabilityDown}/${nUpData.probabilityNeutral}`);
  check("nextM1: componentes, evid\xEAncias e n\xEDveis presentes", nUpData.components.length === 10 && nUpData.components.every((c) => isNum(c.contribution)) && nUpData.evidenceForUp.length > 0 && nUpData.conflictingEvidence.length >= 0 && "support" in nUpData.nearbyLevels && "resistance" in nUpData.nearbyLevels);
  check("nextM1: confian\xE7a interna distinta de probabilidade e dentro de 0-100", nUp.confidence >= 0 && nUp.confidence <= 100 && nUpData.confidenceScore === nUp.confidence && !("calibratedProbability" in nUpData));
  check("nextM1: avalia\xE7\xE3o declara base de candles fechados", /candle\(s\) fechado\(s\)/.test(nUpData.evaluationBasis) && nUpData.formingCandlePresent === false);
  const cUp = up.consensus;
  const cUpData = cUp.data;
  check("consensus: CALL/bullish na alta com score e confian\xE7a internos", cUpData.action === "CALL" && cUpData.direction === "bullish" && cUpData.score > 0 && cUpData.confidenceInternal >= 0 && cUpData.confidenceInternal <= 100, `score=${cUpData.score} conf=${cUpData.confidenceInternal}`);
  check("consensus: votos incluem legado (ausente) + 11 motores", cUpData.votes.length === 12 && cUpData.votes.some((v) => v.source === "legacy" && v.included === false) && cUpData.votes.some((v) => v.source === "trendRegime" && v.included) && cUpData.votes.some((v) => v.source === "volume" && v.included === false));
  check("consensus: nextM1 n\xE3o vota (sem dupla contagem)", !cUpData.votes.some((v) => v.source === "nextM1"));
  check("consensus: tetos de fam\xEDlia respeitados", Object.entries(cUpData.familyScores).every(([f, v]) => Math.abs(v) <= (cUpData.familyCaps[f] ?? 99) + 1e-6) && Object.keys(cUpData.familyScores).length >= 4, JSON.stringify(cUpData.familyScores));
  check("consensus: concord\xE2ncia, pesos e confiabilidade declarados", cUpData.agreement >= 0 && cUpData.agreement <= 1 && cUpData.alignedWeight > 0 && cUpData.reliability.level === "nao_validada" && cUpData.reliability.notes.length >= 3 && cUpData.legacyPreserved === true);
  check("consensus: explica\xE7\xE3o e fatores n\xE3o alegam probabilidade", /NÃO é probabilidade/i.test(cUpData.explanation) && cUpData.factorsForUp.length > 0 && cUpData.factorsForDown.length === 0);
  check("consensus: absten\xE7\xE3o vazia e conflitos ausentes na alta forte", cUpData.abstentionReasons.length === 0 && cUpData.conflicts.length === 0);
  check("consensus: confian\xE7a limitada pelo teto de risco/volatilidade", cUpData.confidenceInternal <= (up.volatilityRisk.data?.confidenceCap ?? 100), `conf=${cUpData.confidenceInternal} cap=${up.volatilityRisk.data?.confidenceCap}`);
  check("consensus: CALL/PUT s\xF3 com confian\xE7a interna >= m\xEDnimo configurado", cUpData.action === "WAIT" || cUpData.confidenceInternal >= CONFIG.consensusThresholds.minConfidenceForAction, `action=${cUpData.action} conf=${cUpData.confidenceInternal} min=${CONFIG.consensusThresholds.minConfidenceForAction}`);
  const down = await runMultiEngineAnalysis(makeInput(downSeries(90)));
  check("nextM1: previs\xE3o de baixa coerente na queda", down.nextM1Prediction.data?.predictedDirection === "bearish" && down.nextM1Prediction.data?.legacyDirection === "PUT" && (down.nextM1Prediction.data?.probabilityDown ?? 0) > (down.nextM1Prediction.data?.probabilityUp ?? 0));
  check("consensus: PUT/bearish na queda", down.consensus.data?.action === "PUT" && down.consensus.data?.direction === "bearish" && (down.consensus.data?.score ?? 0) < 0, `action=${down.consensus.data?.action} score=${down.consensus.data?.score} conf=${down.consensus.data?.confidenceInternal}`);
  check("consensus: PUT na queda respeita confian\xE7a m\xEDnima para a\xE7\xE3o direcional", down.consensus.data?.action === "WAIT" || (down.consensus.data?.confidenceInternal ?? 0) >= CONFIG.consensusThresholds.minConfidenceForAction, `conf=${down.consensus.data?.confidenceInternal}`);
  const flat = await runMultiEngineAnalysis(makeInput(flatSeries(90)));
  const flatM1 = flat.nextM1Prediction.data;
  check("nextM1: mercado plano/lateral se abst\xE9m (no_edge) sem probabilidades fabricadas", flatM1.predictedDirection === "no_edge" && flatM1.legacyDirection === "WAIT" && flatM1.probabilityUp === null && flatM1.probabilityDown === null && flatM1.probabilityNeutral === null && flatM1.score === 0 && flatM1.reasonsForAbstention.length > 0, flatM1.reasonsForAbstention[0] ?? "");
  check("nextM1: motivo de absten\xE7\xE3o cita confian\xE7a/score/regime", flatM1.reasonsForAbstention.some((r) => /confiança|score|regime|conflito|vantagem/i.test(r)));
  check("consensus: mercado plano/lateral => WAIT com motivos expl\xEDcitos", flat.consensus.data?.action === "WAIT" && flat.consensus.data?.direction === "neutral" && (flat.consensus.data?.confidenceInternal ?? 99) <= 38 && (flat.consensus.data?.abstentionReasons.length ?? 0) > 0, `conf=${flat.consensus.data?.confidenceInternal} motivos=${flat.consensus.data?.abstentionReasons.join(" | ")}`);
  check("nextM1: absten\xE7\xE3o do M1 \xE9 registrada como conflito no consenso", flat.consensus.data?.conflicts.some((c) => /Previsão M1 absteve-se/i.test(c)) === true || flat.consensus.data?.action === "WAIT");
  const short = await runMultiEngineAnalysis(makeInput(upSeries(3)));
  check("orquestrador: 3 candles => nenhum motor direcional, consenso WAIT", short.consensus.data?.action === "WAIT" && short.consensus.data?.direction === "no_edge" && short.nextM1Prediction.data?.predictedDirection === "no_edge" && short.nextM1Prediction.status === "insufficient_data");
  check("consenso: absten\xE7\xE3o por candles/imagem/qualidade listada", (short.consensus.data?.abstentionReasons ?? []).some((r) => /Candles fechados insuficientes/i.test(r)) && (short.consensus.data?.abstentionReasons ?? []).some((r) => /Imagem\/extração não aprovada/i.test(r)));
  check("nextM1: absten\xE7\xE3o com probabilidades nulas em dados insuficientes", short.nextM1Prediction.data?.probabilityUp === null && (short.nextM1Prediction.data?.reasonsForAbstention.length ?? 0) > 0 && short.nextM1Prediction.biasScore === 0);
  check("consenso: confian\xE7a baixa/limitada em dados insuficientes", (short.consensus.data?.confidenceInternal ?? 99) <= 38);
  const forming = await runMultiEngineAnalysis(makeInput(candlesUp, { formingLast: true, timeframe: "M5" }));
  const fm = forming.nextM1Prediction.data;
  check("nextM1: candle em forma\xE7\xE3o detectado, exclu\xEDdo e penalizado", fm.formingCandlePresent === true && /excluído/i.test(fm.evaluationBasis) && forming.extractionSummary.closedCandleCount === 89 && forming.extractionSummary.formingCandleIndex === 89);
  check("nextM1: penalty de candle em forma\xE7\xE3o/timeframe aparece nas evid\xEAncias", forming.nextM1Prediction.evidence.some((e) => /formação|M1/i.test(`${e.label} ${e.value}`)) && forming.nextM1Prediction.status === "partial", `status=${forming.nextM1Prediction.status} conf=${forming.nextM1Prediction.confidence}`);
  check("nextM1: confian\xE7a menor com forma\xE7\xE3o/timeframe diferente", forming.nextM1Prediction.confidence < up.nextM1Prediction.confidence, `${forming.nextM1Prediction.confidence} < ${up.nextM1Prediction.confidence}`);
  check("orquestrador: timeframe do gr\xE1fico propagado para consenso/contexto", forming.timeframe === "M5" && forming.marketOverview.timeframe === "M5" && forming.marketOverview.formingCandleIndex === 89);
  const legacyNoTrade = {
    engineVersion: "teste-legado",
    schemaVersion: "teste",
    signal: "WAIT",
    direction: "WAIT",
    consensus: { direction: "CALL", setupQuality: 77, blocked: true, blockReasons: ["NO_TRADE teste de integridade"], noTrade: true },
    nextCandleProjection: { direction: "CALL", bias: "CALL", confidence: 50, triggerStatus: "blocked" },
    dataIntegrity: { recommendedAction: "NO_TRADE", status: "critical" },
    setupQualityScore: 77
  };
  const legacyBefore = JSON.stringify(legacyNoTrade);
  const veto = await runMultiEngineAnalysis(makeInput(candlesUp, { legacyResult: legacyNoTrade }));
  check("consensus: bloqueio legado NO_TRADE for\xE7a WAIT", veto.consensus.data?.action === "WAIT" && veto.consensus.data?.abstentionReasons.some((r) => /NO_TRADE/i.test(r)) === true, veto.consensus.data?.abstentionReasons.join(" | "));
  check("consensus: legado preservado e resumido sem altera\xE7\xE3o", veto.legacyEngineResult.present === true && veto.legacyEngineResult.blocked === true && veto.legacyEngineResult.dataIntegrityAction === "NO_TRADE" && veto.legacyEngineResult.signal === "WAIT" && JSON.stringify(legacyNoTrade) === legacyBefore);
  check("consensus: voto legado neutro registrado com nota de bloqueio", veto.consensus.data?.votes.some((v) => v.source === "legacy" && /NO_TRADE|Bloqueio legado/i.test(v.note)) === true);
  const up2 = await runMultiEngineAnalysis(makeInput(candlesUp));
  check("orquestrador: analysisId \xFAnico entre execu\xE7\xF5es id\xEAnticas", up2.analysisId !== up.analysisId);
  check("orquestrador: resultados determin\xEDsticos exceto analysisId", up2.consensus.data?.action === up.consensus.data?.action && up2.consensus.data?.score === up.consensus.data?.score && up2.nextM1Prediction.data?.predictedDirection === up.nextM1Prediction.data?.predictedDirection && up2.nextM1Prediction.data?.score === up.nextM1Prediction.data?.score);
  const boom = await runMultiEngineAnalysis(upInput, {
    overrides: {
      strategies: () => {
        throw new Error("falha simulada de estrat\xE9gia");
      }
    }
  });
  check("resili\xEAncia: erro em motor isolado => status error com mensagem", boom.enginesResults.strategies.status === "error" && /falha simulada/.test(boom.enginesResults.strategies.error ?? "") && boom.enginesResults.strategies.data === null);
  check("resili\xEAncia: demais motores continuam e consenso \xE9 produzido", boom.enginesResults.trendRegime.status === "success" && ["success", "partial"].includes(boom.consensus.status) && boom.consensus.data !== null && boom.nextM1Prediction.data !== null);
  check("resili\xEAncia: falha aparece em warnings/limitations e status do motor", boom.warnings.some((w) => /strategies/.test(w)) && boom.limitations.some((l) => /falharam|expiraram/i.test(l)) && boom.engineStatuses.find((s) => s.engineId === "strategies")?.status === "error");
  const badReturn = await runMultiEngineAnalysis(upInput, {
    overrides: { volume: (() => ({ nope: true })) }
  });
  check("resili\xEAncia: retorno inv\xE1lido de motor => error (n\xE3o passa silencioso)", badReturn.enginesResults.volume.status === "error" && /inválido/i.test(badReturn.enginesResults.volume.error ?? ""), badReturn.enginesResults.volume.error ?? "");
  let lateResolve = null;
  const timeoutRes = await runMultiEngineAnalysis(upInput, {
    engineTimeoutMs: { movingAverages: 15 },
    overrides: {
      movingAverages: (ctx) => new Promise((resolve) => {
        lateResolve = () => resolve(analyzeMovingAveragesEngine(ctx));
        setTimeout(() => {
          if (lateResolve) lateResolve();
        }, 80);
      })
    }
  });
  check("resili\xEAncia: motor lento => timeout isolado", timeoutRes.enginesResults.movingAverages.status === "timeout" && /excedeu o tempo limite|Timeout/i.test(timeoutRes.enginesResults.movingAverages.error ?? ""), `${timeoutRes.enginesResults.movingAverages.status} em ${timeoutRes.enginesResults.movingAverages.durationMs}ms`);
  check("resili\xEAncia: timeout n\xE3o impede os outros motores nem consenso", timeoutRes.enginesResults.trendRegime.status === "success" && timeoutRes.consensus.data !== null && timeoutRes.engineStatuses.find((s) => s.engineId === "movingAverages")?.status === "timeout");
  check("resili\xEAncia: status timeout \xE9 registrado como falha expl\xEDcita", timeoutRes.warnings.some((w) => /timeout/i.test(w)) && timeoutRes.limitations.some((l) => /falharam|expiraram/i.test(l)));
  if (lateResolve) lateResolve();
  for (let i = 0; i < 3; i++) await runMultiEngineAnalysis(makeInput(candlesUp));
  const tPerf0 = performance.now();
  const RUNS = 15;
  for (let i = 0; i < RUNS; i++) await runMultiEngineAnalysis(makeInput(candlesUp, { analysisTime: new Date(FIXED_TIME.getTime() + i * 1e3) }));
  const avgMs = (performance.now() - tPerf0) / RUNS;
  check("performance: orquestrador completo em m\xE9dia < 250ms (90 candles)", avgMs < 250, `m\xE9dia=${avgMs.toFixed(1)}ms em ${RUNS} execu\xE7\xF5es`);
  const tPix0 = performance.now();
  computePixelMetrics(500, 400, stripesBuf, FIXED_TIME);
  const pixMs = performance.now() - tPix0;
  check("performance: computePixelMetrics(500x400) < 100ms", pixMs < 100, `${pixMs.toFixed(1)}ms`);
  const exLegacy = makeExtraction(candlesUp.map((c) => ({ ...c })));
  const exCandlesBefore = JSON.stringify(exLegacy.candles);
  const legacyOptions = {
    executionProfile: "completo",
    riskProfile: "conservador",
    recognitionMode: "hybrid",
    userContext: { asset: "TEST", timeframe: "M1", marketType: "standard", payout: 85 }
  };
  const legacyA = await analyzeChartFromExtraction({
    extraction: exLegacy,
    candles: exLegacy.candles,
    options: legacyOptions,
    analysisTime: FIXED_TIME
  });
  const legacyB = await analyzeChartFromExtraction({
    extraction: makeExtraction(candlesUp.map((c) => ({ ...c }))),
    candles: candlesUp.map((c) => ({ ...c })),
    options: legacyOptions,
    analysisTime: FIXED_TIME
  });
  check("legado: resultado legado mant\xE9m campos e engineVersion", legacyA.engineVersion === "3.13.0-ampliacao-enciclopedia-estrutura-ensemble" && typeof legacyA.signal === "string" && typeof legacyA.direction === "string" && legacyA.consensus !== void 0 && "nextCandleProjection" in legacyA);
  check("legado: pipeline n\xE3o altera candles de entrada", JSON.stringify(exLegacy.candles) === exCandlesBefore);
  check("legado: multiEngine anexado ao resultado", !!legacyA.multiEngine && legacyA.multiEngine.modelVersion === MULTI_ENGINE_MODEL_VERSION && !!legacyA.multiEngine.consensus.data);
  const legacyCore = (r) => JSON.stringify({
    signal: r.signal,
    direction: r.direction,
    confidence: r.confidence,
    trend: r.trend,
    consensus: r.consensus,
    nextCandleProjection: r.nextCandleProjection,
    setupQualityScore: r.setupQualityScore,
    heuristicDirectionScore: r.heuristicDirectionScore,
    engineVersion: r.engineVersion,
    patterns: r.patterns,
    indicators: r.indicators
  });
  check("legado: campos legados id\xEAnticos entre execu\xE7\xF5es (multiEngine n\xE3o interfere)", legacyCore(legacyA) === legacyCore(legacyB));
  const meA = legacyA.multiEngine;
  check("legado: resumo legado reflete o resultado real", meA.legacyEngineResult.present === true && meA.legacyEngineResult.signal === legacyA.signal && meA.legacyEngineResult.direction === legacyA.direction && meA.legacyEngineResult.engineVersion === legacyA.engineVersion && meA.legacyEngineResult.consensusDirection === legacyA.consensus.direction && meA.legacyEngineResult.nextCandleDirection === (legacyA.nextCandleProjection?.direction ?? null), meA.legacyEngineResult.summary);
  check("legado: consenso multi-motor preserva o legado explicitamente", meA.consensus.data?.legacyPreserved === true && meA.consensus.data?.votes.some((v) => v.source === "legacy") === true);
  check("legado: snapshot/resultado continuam serializ\xE1veis sem ciclo", (() => {
    try {
      return JSON.stringify(legacyA).length > 1e3 && (!legacyA.snapshot || JSON.stringify(legacyA.snapshot).length > 1e3);
    } catch {
      return false;
    }
  })());
  check("legado: analysisId difere entre execu\xE7\xF5es do pipeline", meA.analysisId !== legacyB.multiEngine.analysisId);
  console.log(`
RESULTADO MULTI-ENGINE: ${passed} PASS / ${failed} FAIL`);
  if (failed > 0) {
    console.log("FALHAS:", failures.join(" ; "));
    throw new Error(`${failed} verifica\xE7\xE3o(\xF5es) falharam`);
  }
}
run().catch((err) => {
  console.error(err);
  process.exit(1);
});
