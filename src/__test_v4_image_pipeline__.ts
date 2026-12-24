// @ts-nocheck
/**
 * Teste de ponta a ponta da pipeline de imagem (RGBA sintético → extração → motor v4):
 * verifica que os novos módulos (enciclopédia, estrutura avançada, divergências, ensemble)
 * são populados a partir de um gráfico renderizado em pixels e que o sinal final permanece coerente.
 */
import { extractChartFromImageData } from './lib/engine/vision'
import { recognizeVisualIndicatorsFromPixels } from './lib/engine/colorRecognition'
import { analyzeChartFromExtraction } from './lib/engine/index'

type RGBA = [number, number, number, number]
let fails = 0
function check(name: string, cond: boolean, detail = '') {
  if (!cond) fails++
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`)
}
function setPx(buf: Uint8ClampedArray, w: number, h: number, x: number, y: number, c: RGBA) {
  const xi = Math.round(x), yi = Math.round(y)
  if (xi < 0 || yi < 0 || xi >= w || yi >= h) return
  const i = (yi * w + xi) * 4
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = c[3]
}
function drawRect(buf: Uint8ClampedArray, w: number, h: number, x: number, y: number, rw: number, rh: number, c: RGBA) {
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(h, Math.ceil(y + rh)); yy++) {
    for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(w, Math.ceil(x + rw)); xx++) setPx(buf, w, h, xx, yy, c)
  }
}

/** Renderiza um gráfico de candles estilizado (fundo escuro, grade, pavios e corpos). */
function renderChart(direction: 'up' | 'down') {
  const width = 1200, height = 800
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) { data[i * 4] = 14; data[i * 4 + 1] = 16; data[i * 4 + 2] = 24; data[i * 4 + 3] = 255 }
  const chart = { x: 60, y: 60, w: 980, h: 460 }
  const candleW = 12, step = 20, count = 40
  for (let gx = chart.x; gx < chart.x + chart.w; gx += 60) for (let gy = chart.y; gy < chart.y + chart.h; gy += 4) setPx(data, width, height, gx, gy, [40, 45, 55, 255])
  for (let gy = chart.y; gy < chart.y + chart.h; gy += 50) for (let gx = chart.x; gx < chart.x + chart.w; gx += 4) setPx(data, width, height, gx, gy, [40, 45, 55, 255])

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
        // Engolfo de alta no fim do pullback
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
        // Engolfo de baixa no fim do repique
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
    const oY = yOf(r.open), cY = yOf(r.close), hY = yOf(r.high), lY = yOf(r.low)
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

async function runPipeline(direction: 'up' | 'down') {
  const { width, height, data } = renderChart(direction)
  const extraction = extractChartFromImageData(width, height, data)
  const visualRecognition = recognizeVisualIndicatorsFromPixels(width, height, data, extraction)
  const result = await analyzeChartFromExtraction({
    extraction,
    visualRecognition,
    candles: extraction.candles,
    options: { executionProfile: 'completo', riskProfile: 'conservador', recognitionMode: 'hybrid' },
    analysisTime: new Date('2026-12-20T12:00:00-03:00'),
    inputMeta: { imageHash: `synthetic-v4-${direction}`, fileName: `synthetic_v4_${direction}.rgba` },
  })
  return { extraction, result }
}

const up = await runPipeline('up')
{
  const { extraction, result } = up
  const p = result.nextCandleProjection
  check('Imagem ALTA: >= 35 candles extraídos', extraction.candles.length >= 35, `candles=${extraction.candles.length}`)
  check('Imagem ALTA: último candle verde (engolfo de alta)', extraction.candles[extraction.candles.length - 1].close > extraction.candles[extraction.candles.length - 1].open, `cor=${extraction.candles[extraction.candles.length - 1].color}`)
  check('Imagem ALTA: projeção presente e direção CALL', !!p && p.direction === 'CALL', `dir=${p?.direction} conf=${p?.confidence} gatilho=${p?.triggerLabel}`)
  check('Imagem ALTA: confiança acionável (>0 e não WAIT 0/100)', (p?.confidence ?? 0) > 0 && p?.direction !== 'WAIT', `conf=${p?.confidence}`)
  check('Imagem ALTA: enciclopédia de padrões populada na projeção', Array.isArray(p?.encyclopediaPatterns) && p.encyclopediaPatterns.length > 0, (p?.encyclopediaPatterns ?? []).slice(0, 4).map((x) => `${x.id}:${x.direction}`).join(', '))
  check('Imagem ALTA: enciclopédia contém padrão de alta', (p?.encyclopediaPatterns ?? []).some((x) => x.direction === 'CALL'))
  check('Imagem ALTA: estrutura avançada populada (swings/score)', !!p?.advancedStructure && typeof p.advancedStructure.score === 'number', `trend=${p?.advancedStructure?.trend} score=${p?.advancedStructure?.score} bias=${p?.advancedStructure?.bias}`)
  check('Imagem ALTA: divergências populadas com RSI', !!p?.divergences && p.divergences.rsi14 !== null, `rsi14=${p?.divergences?.rsi14} zona=${p?.divergences?.rsiZone} eventos=${p?.divergences?.events?.length}`)
  check('Imagem ALTA: ensemble populado com estratégias votadas', !!p?.ensemble && p.ensemble.strategies.length >= 8, `consenso=${p?.ensemble?.consensusDirection} score=${p?.ensemble?.consensusScore} votos=${p?.ensemble?.strategies?.length}`)
  check('Imagem ALTA: sinal final do consenso = CALL', result.signal === 'CALL' || result.direction === 'CALL', `signal=${result.signal} direction=${result.direction}`)
  const ncSpec = result.specialists.find((s) => s.id === 'nextCandle')
  const evidenceLabels = [...(ncSpec?.evidences ?? []), ...((p?.reasoning ?? []).map((r) => ({ label: r })))]
  check('Imagem ALTA: evidências incluem ensemble e estrutura avançada', evidenceLabels.some((e) => /Ensemble multiestratégia/.test(e.label)) && evidenceLabels.some((e) => /Estrutura avançada/.test(e.label)), (ncSpec?.evidences ?? []).map((e) => e.label).filter((l) => /Ensemble|Estrutura|Exaustão/.test(l)).join(' | '))
  check('Imagem ALTA: engineVersion atualizada (3.13.x)', String(result.engineVersion ?? '').startsWith('3.13.0'), String(result.engineVersion))
}

const down = await runPipeline('down')
{
  const { extraction, result } = down
  const p = result.nextCandleProjection
  check('Imagem BAIXA: >= 35 candles extraídos', extraction.candles.length >= 35, `candles=${extraction.candles.length}`)
  check('Imagem BAIXA: último candle vermelho (engolfo de baixa)', extraction.candles[extraction.candles.length - 1].close < extraction.candles[extraction.candles.length - 1].open, `cor=${extraction.candles[extraction.candles.length - 1].color}`)
  check('Imagem BAIXA: projeção presente e direção PUT', !!p && p.direction === 'PUT', `dir=${p?.direction} conf=${p?.confidence} gatilho=${p?.triggerLabel}`)
  check('Imagem BAIXA: enciclopédia contém padrão de baixa', (p?.encyclopediaPatterns ?? []).some((x) => x.direction === 'PUT'), (p?.encyclopediaPatterns ?? []).slice(0, 4).map((x) => `${x.id}:${x.direction}`).join(', '))
  check('Imagem BAIXA: sinal final do consenso = PUT', result.signal === 'PUT' || result.direction === 'PUT', `signal=${result.signal} direction=${result.direction}`)
}

if (fails > 0) {
  console.log(`\nFAILURES: ${fails}`)
  process.exit(1)
} else {
  console.log('\nALL V4 IMAGE PIPELINE TESTS PASSED')
}
