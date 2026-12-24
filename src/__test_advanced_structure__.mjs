// src/lib/engine/utils.ts
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function avg(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function formatNum(value, digits = 2) {
  if (value === null || value === void 0 || !Number.isFinite(value)) return "N/D";
  return value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
  const trendStrength = clamp(Math.min(1, Math.abs(nMoveR) / 3) * 0.6 + (structureAgree ? 0.4 : 0.15), 0, 1);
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
    const recency = clamp(1 - (n - 1 - cl.lastIndex) / Math.max(20, n), 0, 1);
    const strength = clamp(cl.count / 4 * 0.7 + recency * 0.3, 0, 1);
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
  const fitLine = (points) => {
    if (points.length < 2) return null;
    const p1 = points[points.length - 2];
    const p2 = points[points.length - 1];
    if (p2.index === p1.index) return null;
    const slope = (p2.price - p1.price) / (p2.index - p1.index);
    return { slope, intercept: p2.price - slope * p2.index };
  };
  const lineTouches = (slope, intercept, type, tolerance) => {
    let count = 0;
    for (let i = Math.max(0, n - 40); i < n; i++) {
      const v = slope * i + intercept;
      const price = type === "high" ? highs[i] : lows[i];
      if (Math.abs(price - v) <= tolerance) count++;
    }
    return count;
  };
  const supportLine = fitLine(swingLows.slice(-3));
  const resistanceLine = fitLine(swingHighs.slice(-3));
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
          const recency = clamp(1 - (n - 1 - k) / 45, 0, 1);
          const strength = clamp(0.45 + Math.min(0.35, impBody / avgR * 0.18) + recency * 0.2, 0, 1);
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
  score = clamp(score, -2.5, 2.5);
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

// src/lib/engine/ta.ts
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
        const strength = clamp((indPrev - indCur) / (threshold * 3), 0.35, 1);
        return { indicator, kind: "regular_bearish", direction: "PUT", index: idx, strength, detail: `pre\xE7o fez topo mais alto (${formatNum(priceCur, 4)} > ${formatNum(pricePrev, 4)}) enquanto ${label} caiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de baixa regular` };
      }
    }
    if (priceCur < pricePrev * 0.9998 && indCur > indPrev + threshold) {
      const strength = clamp((indCur - indPrev) / (threshold * 3), 0.3, 0.9);
      return { indicator, kind: "hidden_bearish", direction: "PUT", index: idx, strength, detail: `pre\xE7o fez topo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de baixa oculta` };
    }
  } else {
    if (priceCur < pricePrev * 0.9998) {
      if (indCur > indPrev + threshold) {
        const strength = clamp((indCur - indPrev) / (threshold * 3), 0.35, 1);
        return { indicator, kind: "regular_bullish", direction: "CALL", index: idx, strength, detail: `pre\xE7o fez fundo mais baixo (${formatNum(priceCur, 4)} < ${formatNum(pricePrev, 4)}) enquanto ${label} subiu (${formatNum(indPrev, 3)} \u2192 ${formatNum(indCur, 3)}) \u2014 diverg\xEAncia de alta regular` };
      }
    }
    if (priceCur > pricePrev * 1.0002 && indCur < indPrev - threshold) {
      const strength = clamp((indPrev - indCur) / (threshold * 3), 0.3, 0.9);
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
    const avg2 = Math.max(s / (i - from + 1), 1e-4);
    return c.range / avg2;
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
  const score = clamp(rawScore, -1.8, 1.8);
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

// src/__test_advanced_structure__.ts
var fails = 0;
function check(name, cond, detail = "") {
  if (!cond) fails++;
  console.log(`${cond ? "PASS" : "FAIL"} | ${name}${detail ? ` | ${detail}` : ""}`);
}
function mk(i, open, close, high, low) {
  const bodyTop = Math.max(open, close);
  const bodyBottom = Math.min(open, close);
  return {
    index: i,
    x: i,
    open,
    close,
    high,
    low,
    bodyTop,
    bodyBottom,
    wickTop: high,
    wickBottom: low,
    color: close > open ? "green" : close < open ? "red" : "doji",
    range: Math.max(high - low, 1e-4),
    body: Math.abs(close - open),
    upperWick: Math.max(0, high - bodyTop),
    lowerWick: Math.max(0, bodyBottom - low),
    possiblyForming: false
  };
}
function fromCloses(closes, wick = 15e-4) {
  return closes.map((close, i) => {
    const prev = i === 0 ? close : closes[i - 1];
    const open = i === 0 ? close - 1e-3 : prev;
    return mk(i, open, close, Math.max(open, close) + wick, Math.min(open, close) - wick);
  });
}
{
  const path = [];
  let p = 0.4;
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) {
      p += 6e-3;
      path.push(p);
    }
    for (let k = 0; k < 3; k++) {
      p -= 25e-4;
      path.push(p);
    }
  }
  const c = fromCloses(path);
  const r = analyzeAdvancedStructure(c);
  check("Alta: tend\xEAncia reconhecida como ALTA", r.trend === "ALTA" && r.score > 0.3, `trend=${r.trend} score=${r.score.toFixed(2)} for\xE7a=${r.trendStrength.toFixed(2)}`);
  check("Alta: vi\xE9s CALL", r.bias === "CALL");
  check("Alta: swings rotulados (HH/HL presentes)", r.swings.some((s) => s.label === "HH") && r.swings.some((s) => s.label === "HL"), r.swings.slice(-6).map((s) => `${s.label}@${s.price.toFixed(4)}`).join(" "));
  check("Alta: ao menos um BOS/CHoCH registrado", r.bos.some((b) => b.kind.startsWith("BOS") || b.kind.startsWith("CHoCH")), r.lastBreak?.detail ?? "nenhum");
  check("Alta: BOS de alta presente", r.bos.some((b) => b.kind === "BOS_BULL" && b.direction === "CALL"));
  check("Alta: Fibonacci calculado com retra\xE7\xE3o em [0,1]", !!r.fibonacci && r.fibonacci.retracement >= 0 && r.fibonacci.retracement <= 1, r.fibonacci ? `ret=${r.fibonacci.retracement.toFixed(3)} zona=${r.fibonacci.zone}` : "null");
  check("Alta: measured move de alta", !!r.measuredMove && r.measuredMove.direction === "CALL" && r.measuredMove.target > 0, r.measuredMove?.detail ?? "null");
  check("Alta: evid\xEAncias e reasons preenchidos", r.evidences.length >= 3 && r.reasons.length >= 2, `ev=${r.evidences.length} reasons=${r.reasons.length}`);
}
{
  const path = [];
  let p = 0.7;
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) {
      p -= 6e-3;
      path.push(p);
    }
    for (let k = 0; k < 3; k++) {
      p += 25e-4;
      path.push(p);
    }
  }
  const c = fromCloses(path);
  const r = analyzeAdvancedStructure(c);
  check("Baixa: tend\xEAncia reconhecida como BAIXA", r.trend === "BAIXA" && r.score < -0.3, `trend=${r.trend} score=${r.score.toFixed(2)}`);
  check("Baixa: vi\xE9s PUT", r.bias === "PUT");
  check("Baixa: swings LL/LH presentes", r.swings.some((s) => s.label === "LL") && r.swings.some((s) => s.label === "LH"), r.swings.slice(-6).map((s) => `${s.label}@${s.price.toFixed(4)}`).join(" "));
  check("Baixa: BOS de baixa presente", r.bos.some((b) => b.kind === "BOS_BEAR" && b.direction === "PUT"));
  check("Baixa: measured move de baixa", !!r.measuredMove && r.measuredMove.direction === "PUT");
}
{
  const cycle = [0.504, 0.502, 0.496, 0.498];
  const path = [];
  for (let i = 0; i < 40; i++) path.push(cycle[i % 4]);
  const r = analyzeAdvancedStructure(fromCloses(path, 1e-3));
  check("Lateral: tend\xEAncia LATERAL (ou for\xE7a baixa)", r.trend === "LATERAL" || r.trendStrength < 0.35, `trend=${r.trend} for\xE7a=${r.trendStrength.toFixed(2)} bias=${r.bias}`);
}
{
  const closes = [0.53, 0.52, 0.51, 0.502, 0.515, 0.53, 0.52, 0.51, 0.502, 0.518, 0.532, 0.52, 0.51, 0.503, 0.52, 0.535, 0.525, 0.515, 0.505, 0.52];
  const c = closes.map((cl, i) => {
    const prev = i === 0 ? cl : closes[i - 1];
    const low = Math.min(prev, cl) - (Math.abs(cl - 0.505) < 4e-3 ? 4e-3 : 1e-3);
    return mk(i, prev, cl, Math.max(prev, cl) + 1e-3, low);
  });
  const r = analyzeAdvancedStructure(c);
  check("S/R: zonas identificadas (>=1)", r.zones.length >= 1, r.zones.map((z) => `${z.kind}@${z.price.toFixed(3)}x${z.touches}`).join(" "));
  check("S/R: suporte mais pr\xF3ximo identificado com toques", !!r.nearestSupport && r.nearestSupport.touches >= 2, r.nearestSupport ? `sup=${r.nearestSupport.price.toFixed(4)} toques=${r.nearestSupport.touches}` : "null");
}
{
  const closes = [0.54, 0.53, 0.52, 0.51, 0.5, 0.51, 0.52, 0.53, 0.52, 0.51, 0.5];
  const c = closes.map((cl, i) => {
    const prev = i === 0 ? cl : closes[i - 1];
    return mk(i, prev, cl, Math.max(prev, cl) + 2e-3, Math.min(prev, cl) - 2e-3);
  });
  c.push(mk(c.length, 0.505, 0.512, 0.514, 0.492));
  c.push(mk(c.length, 0.512, 0.522, 0.524, 0.51));
  const r = analyzeAdvancedStructure(c);
  check("Sweep: varredura de fundo detectada com reclaim (CALL)", !!r.lastSweep && r.lastSweep.side === "low" && r.lastSweep.reclaim === true && r.lastSweep.direction === "CALL", r.lastSweep?.detail ?? "nenhuma");
  check("Sweep: registrada na lista de sweeps", r.sweeps.length >= 1);
}
{
  const path = [];
  let p = 0.42;
  for (let leg = 0; leg < 4; leg++) {
    for (let k = 0; k < 5; k++) {
      p += 7e-3;
      path.push(p);
    }
    for (let k = 0; k < 3; k++) {
      p -= 3e-3;
      path.push(p);
    }
  }
  const c = fromCloses(path);
  const r = analyzeAdvancedStructure(c);
  check("Trendlines/canais: ao menos uma linha de tend\xEAncia detectada", r.trendlines.length >= 1, r.trendlines.map((t) => t.kind).join(", "));
  check("Trendlines: linha de alta com dire\xE7\xE3o CALL", r.trendlines.some((t) => t.direction === "CALL"), r.trendlines.map((t) => `${t.kind}:${t.direction}${t.broken ? "(rompida)" : ""}`).join(" "));
}
{
  const c = [];
  for (let i = 0; i < 10; i++) {
    const up = i % 2 === 0;
    const open = 0.5 + (up ? 0 : 2e-3);
    const close = 0.5 + (up ? 2e-3 : 0);
    c.push(mk(c.length, open, close, 0.504, 0.496));
  }
  c.push(mk(c.length, 0.502, 0.53, 0.532, 0.501));
  c.push(mk(c.length, 0.53, 0.528, 0.533, 0.526));
  c.push(mk(c.length, 0.528, 0.531, 0.534, 0.527));
  const r = analyzeAdvancedStructure(c);
  check("S/D: zona de demanda detectada ap\xF3s base + impulso comprador", r.supplyDemand.some((z) => z.kind === "demand"), r.supplyDemand.map((z) => `${z.kind}@${z.bottom.toFixed(3)}-${z.top.toFixed(3)} (for\xE7a ${z.strength.toFixed(2)})`).join(" ") || "nenhuma");
  check("S/D: detalhe da zona cita base e impulso", r.supplyDemand.some((z) => /base/.test(z.detail) && /impulso/.test(z.detail)), r.supplyDemand[0]?.detail ?? "");
  check("S/D: ao menos uma zona de oferta ou demanda", r.supplyDemand.length >= 1, r.supplyDemand.map((z) => `${z.kind}@${z.bottom.toFixed(3)}-${z.top.toFixed(3)}`).join(" "));
}
{
  const empty = analyzeAdvancedStructure([]);
  check("Vazio: bias WAIT, score 0 e sem exce\xE7\xE3o", empty.bias === "WAIT" && empty.score === 0 && empty.swings.length === 0);
  const one = analyzeAdvancedStructure([mk(0, 0.5, 0.51, 0.515, 0.495)]);
  check("1 candle: bias WAIT e sem exce\xE7\xE3o", one.bias === "WAIT");
  const three = analyzeAdvancedStructure(fromCloses([0.5, 0.51, 0.52]));
  check("3 candles: executa sem exce\xE7\xE3o", typeof three.score === "number" && Number.isFinite(three.score));
}
{
  const path = [];
  let p = 0.4;
  for (let i = 0; i < 45; i++) {
    p += 4e-3;
    path.push(p);
  }
  const d = analyzeDivergences(fromCloses(path, 1e-3));
  check("Diverg\xEAncias: RSI14 calculado e em sobrecompra em alta forte", d.rsi14 !== null && d.rsi14 >= 70 && d.rsiZone === "sobrecompra", `rsi14=${d.rsi14?.toFixed(1)} zona=${d.rsiZone}`);
  check("Diverg\xEAncias: estrutura do resultado completa", Array.isArray(d.events) && !!d.rsi && !!d.macd && !!d.volume && typeof d.score === "number", `eventos=${d.events.length} score=${d.score.toFixed(2)}`);
  check("Diverg\xEAncias: evid\xEAncias presentes", d.evidences.length >= 3);
  check("Diverg\xEAncias: RSI dispon\xEDvel na s\xE9rie de for\xE7a", d.rsi && d.rsi.events !== void 0);
  const emptyD = analyzeDivergences([]);
  check("Diverg\xEAncias: s\xE9rie vazia \u2192 vi\xE9s WAIT e rsi null", emptyD.bias === "WAIT" && emptyD.rsi14 === null && emptyD.events.length === 0);
}
{
  const path = [];
  for (let i = 0; i < 6; i++) path.push(0.4 + (i % 2 ? 1e-3 : -1e-3));
  let p = 0.4;
  for (let i = 0; i < 9; i++) {
    p += 0.012;
    path.push(p);
  }
  p += 6e-3;
  path.push(p);
  for (let i = 0; i < 8; i++) {
    p -= 7e-3;
    path.push(p);
  }
  for (let i = 0; i < 9; i++) {
    p += 65e-4;
    path.push(p);
  }
  p += 3e-3;
  path.push(p);
  p -= 4e-3;
  path.push(p);
  p -= 4e-3;
  path.push(p);
  const d = analyzeDivergences(fromCloses(path, 8e-4));
  const ev = d.events.find((e) => e.indicator === "RSI" && e.kind === "regular_bearish");
  check("Diverg\xEAncia RSI regular baixista detectada (CALL\u2192PUT)", !!ev && ev.direction === "PUT", ev?.detail ?? `eventos=${d.events.map((e) => `${e.indicator}:${e.kind}`).join(",") || "nenhum"}`);
  check("Diverg\xEAncia baixista: vi\xE9s/score n\xE3o positivo", d.bias !== "CALL" && d.score <= 0.05, `bias=${d.bias} score=${d.score.toFixed(2)}`);
}
if (fails > 0) {
  console.log(`
FAILURES: ${fails}`);
  process.exit(1);
} else {
  console.log("\nALL ADVANCED STRUCTURE & DIVERGENCE TESTS PASSED");
}
