/**
 * Testes da leitura cronológica (candle atual → -1 → anteriores),
 * padrões confirmados x provisórios, rumo do mercado, timeframe do usuário
 * e renderização do bloco cronológico na UI.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { analyzeNextCandle } from './lib/engine/nextCandle'
import { analyzeChartFromExtraction } from './lib/engine/index'
import { NextCandlePreview } from './components/NextCandlePreview'
import { AnalysisResultView } from './components/AnalysisResultView'
import type { Candle, ChartExtraction, Timeframe } from './lib/engine/types'

let fails = 0
function check(name: string, cond: boolean, detail = '') {
  if (!cond) fails++
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`)
}

function mk(i: number, open: number, close: number, high: number, low: number, forming = false): Candle {
  const bodyTop = Math.max(open, close)
  const bodyBottom = Math.min(open, close)
  return {
    index: i,
    x: i,
    open, close, high, low,
    bodyTop,
    bodyBottom,
    wickTop: high,
    wickBottom: low,
    color: close > open ? 'green' : close < open ? 'red' : 'doji',
    range: Math.max(0.0001, high - low),
    body: Math.abs(close - open),
    upperWick: Math.max(0, high - bodyTop),
    lowerWick: Math.max(0, bodyBottom - low),
    possiblyForming: forming,
  }
}

function trendSeries(count: number, start: number, step: number, formingLast: boolean): Candle[] {
  const arr: Candle[] = []
  let p = start
  for (let i = 0; i < count; i++) {
    const o = p
    const mult = 1 + 0.2 * ((i % 3) - 1) / 2
    const c = p + step * mult
    const wick = Math.abs(step) * (0.25 + 0.1 * ((i % 4) + 1) / 4) + 0.001 * (i % 3)
    const h = Math.max(o, c) + wick
    const l = Math.min(o, c) - wick
    arr.push(mk(i, o, c, h, l, formingLast && i === count - 1))
    p = c
  }
  return arr
}

function rangeSeries(count: number): Candle[] {
  const arr: Candle[] = []
  let p = 0.50
  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1
    const o = p
    const c = p + dir * 0.006
    const h = Math.max(o, c) + 0.004
    const l = Math.min(o, c) - 0.004
    arr.push(mk(i, o, c, h, l, i === count - 1))
    p = c
  }
  return arr
}

function buildExtraction(candles: Candle[], timeframe: Timeframe = 'UNKNOWN', forming = true): ChartExtraction {
  const n = candles.length
  const seq = candles.slice(-8).map((c) => (c.color === 'green' ? 'G' : c.color === 'red' ? 'R' : 'D')).join('')
  return {
    ok: true,
    imageWidth: 1280,
    imageHeight: 720,
    chartArea: { x: 100, y: 100, width: 1000, height: 500 },
    candles,
    priceMin: 0,
    priceMax: 1,
    scale: 'pixel-normalized',
    timeframe,
    timeframeReason: 'teste sintético',
    asset: null,
    marketType: 'unknown',
    qualityScore: 85,
    qualityIssues: [],
    notes: [],
    visionMeta: {
      formingCandleIndex: forming ? n - 1 : null,
      formingCandleDetected: forming,
      chronology: {
        currentCandleIndex: forming ? n - 1 : null,
        lastClosedCandleIndex: forming ? n - 2 : n - 1,
        previousCandleIndexes: [],
        detectionBasis: forming ? 'dotted-line' : 'none',
        sequence: seq,
      },
    },
  }
}

async function main() {
  // === 1) Candle atual em formação: cronologia atual (0) x último fechado (-1) x anteriores ===
  {
    const candles = trendSeries(24, 0.20, 0.008, true)
    const r = analyzeNextCandle(candles, { qualityScore: 84, lastCandleForming: true, timeframe: 'M2' })
    const p = r.projection
    const ch = p.chronology
    check('Formação: cronologia presente na projeção', !!ch)
    if (ch) {
      check('Formação: candle atual é o último candle (em formação)', ch.current.forming === true && ch.current.index === candles.length - 1, `idx=${ch.current.index}`)
      check('Formação: último fechado (-1) é o penúltimo candle', ch.lastClosed.index === candles.length - 2 && ch.lastClosed.forming === false, `idx=${ch.lastClosed.index}`)
      check('Formação: anteriores rotulados como -2, -3...', ch.previous[0]?.label === 'Candle -2' && ch.previous[1]?.label === 'Candle -3', ch.previous.map((x) => x.label).join(', '))
      check('Formação: sequência marca o candle atual com *', ch.sequence.includes('[G*]') && !ch.closedSequence.includes('*'), `seq=${ch.sequence} fechada=${ch.closedSequence}`)
      check('Formação: timeframe do usuário propagado (M2)', ch.timeframeUsed === 'M2' && /M2/.test(ch.expirationHint), `tf=${ch.timeframeUsed} hint=${ch.expirationHint}`)
      check('Formação: gatilho classificado como provisório', ch.triggerStatus === 'provisional', `status=${ch.triggerStatus} dir=${p.direction} trigger=${p.triggerLabel}`)
      check('Formação: entrada somente após fechamento do candle', p.entryTiming === 'APÓS FECHAMENTO DO CANDLE', `entry=${p.entryTiming}`)
      check('Formação: padrões provisórios marcados no candle atual', ch.provisionalPatterns.length > 0 && ch.provisionalPatterns.every((x) => x.status === 'provisional' && /atual/i.test(x.candleLabel)), ch.provisionalPatterns.map((x) => `${x.name}@${x.candleLabel}`).join(' || ') || 'nenhum')
      check('Formação: padrões confirmados marcados no último fechado (-1)', ch.confirmedPatterns.every((x) => x.status === 'confirmed' && /fechado/i.test(x.candleLabel)), ch.confirmedPatterns.map((x) => `${x.name}@${x.candleLabel}`).join(' || ') || 'nenhum')
      check('Formação: rumo de alta na sequência compradora', ch.marketDirection === 'ALTA', `rumo=${ch.marketDirection} reason=${ch.marketDirectionReason}`)
      check('Formação: estrutura com topos e fundos ascendentes (sem contradição)', ch.structure.higherHighs && ch.structure.higherLows && !ch.structure.lowerHighs && !ch.structure.lowerLows, JSON.stringify(ch.structure))
      check('Formação: projeção expõe status/rumo/expiração', p.triggerStatus === 'provisional' && p.marketDirection === 'ALTA' && !!p.expirationHint && !!p.marketDirectionReason)
    }
  }

  // === 2) Último candle fechado: padrões e gatilho confirmados ===
  {
    const candles = trendSeries(24, 0.20, 0.008, false)
    const r = analyzeNextCandle(candles, { qualityScore: 84, lastCandleForming: false, timeframe: 'M1' })
    const p = r.projection
    const ch = p.chronology
    check('Fechado: cronologia presente', !!ch)
    if (ch) {
      check('Fechado: candle atual é o último fechado', ch.current.forming === false && ch.current.index === candles.length - 1 && /fechado/i.test(ch.current.label), `label=${ch.current.label}`)
      check('Fechado: último fechado coincide com o atual', ch.lastClosed.index === candles.length - 1, `idx=${ch.lastClosed.index}`)
      check('Fechado: anteriores rotulados como -1, -2...', ch.previous[0]?.label === 'Candle -1' && ch.previous[1]?.label === 'Candle -2', ch.previous.map((x) => x.label).join(', '))
      check('Fechado: sequência sem marca de formação', !ch.sequence.includes('*'), `seq=${ch.sequence}`)
      check('Fechado: gatilho confirmado (direção acionável)', p.direction !== 'WAIT' && ch.triggerStatus === 'confirmed' && p.triggerStatus === 'confirmed', `dir=${p.direction} status=${ch.triggerStatus} trigger=${p.triggerLabel}`)
      check('Fechado: padrões do candle completo são confirmados', ch.provisionalPatterns.length === 0 && ch.confirmedPatterns.length > 0 && ch.confirmedPatterns.every((x) => x.status === 'confirmed'), `conf=${ch.confirmedPatterns.length} prov=${ch.provisionalPatterns.length}`)
      check('Fechado: expiração M1 coerente', /1 min|1-2 min|2-4 min/.test(ch.expirationHint) && /M1/.test(ch.expirationHint), ch.expirationHint)
    }
  }

  // === 3) Rumo de baixa e lateral: estrutura sem contradição ===
  {
    const down = trendSeries(24, 0.80, -0.008, true)
    const rd = analyzeNextCandle(down, { qualityScore: 84, lastCandleForming: true, timeframe: 'M1' })
    const chd = rd.projection.chronology
    check('Baixa: rumo de baixa na sequência vendedora', !!chd && chd.marketDirection === 'BAIXA', `rumo=${chd?.marketDirection} dir=${rd.projection.direction}`)
    check('Baixa: estrutura com topos e fundos descendentes (sem contradição)', !!chd && chd.structure.lowerHighs && chd.structure.lowerLows && !chd.structure.higherHighs && !chd.structure.higherLows, JSON.stringify(chd?.structure))

    const alt = rangeSeries(24)
    const ra = analyzeNextCandle(alt, { qualityScore: 80, lastCandleForming: true, timeframe: 'M1' })
    const cha = ra.projection.chronology
    check('Lateral: estrutura mutuamente exclusiva (sem HH+LH nem HL+LL)', !!cha && !(cha.structure.higherHighs && cha.structure.lowerHighs) && !(cha.structure.higherLows && cha.structure.lowerLows), JSON.stringify(cha?.structure))
    check('Lateral: rumo lateral ou sem força direcional', !!cha && (cha.marketDirection === 'LATERAL' || ra.projection.direction === 'WAIT'), `rumo=${cha?.marketDirection} dir=${ra.projection.direction}`)
  }

  // === 4) Pipeline: timeframe do usuário tem prioridade e define expiração ===
  const baseCandles = trendSeries(26, 0.18, 0.008, true)
  const baseExtraction = buildExtraction(baseCandles, 'UNKNOWN', true)
  const optionsBase = {
    riskProfile: 'conservador' as const,
    executionProfile: 'completo' as const,
    recognitionMode: 'hybrid' as const,
  }
  let m2Result: Awaited<ReturnType<typeof analyzeChartFromExtraction>> | null = null
  for (const tf of ['M1', 'M2', 'M30'] as const) {
    const res = await analyzeChartFromExtraction({
      extraction: baseExtraction,
      options: { ...optionsBase, userContext: { timeframe: tf } },
    })
    const tfMin = tf === 'M1' ? 1 : tf === 'M2' ? 2 : 30
    const ch = res.nextCandleProjection?.chronology
    check(`Pipeline ${tf}: timeframe efetivo e extração clonada`, res.timeframe === tf && /informado pelo usuário/.test(res.timeframeReason), `tf=${res.timeframe} reason=${res.timeframeReason}`)
    check(`Pipeline ${tf}: cronologia usa o timeframe do usuário`, !!ch && ch.timeframeUsed === tf && (ch.expirationHint.includes(`(${tf})`) || ch.expirationHint.includes(`em ${tf}`)), `chronoTf=${ch?.timeframeUsed} hint=${ch?.expirationHint}`)
    check(`Pipeline ${tf}: consenso propaga rumo e status`, res.consensus.nextCandleMarketDirection === 'ALTA' && (res.consensus.nextCandleTriggerStatus === 'provisional' || res.consensus.nextCandleTriggerStatus === 'confirmed' || res.consensus.nextCandleTriggerStatus === 'wait'), `rumo=${res.consensus.nextCandleMarketDirection} status=${res.consensus.nextCandleTriggerStatus}`)
    const actionable = !res.consensus.blocked && res.consensus.direction !== 'WAIT'
    check(`Pipeline ${tf}: sinal acionável para validar expiração`, actionable, `dir=${res.consensus.direction} q=${res.consensus.setupQuality} blocked=${res.consensus.blocked}`)
    if (actionable) {
      check(`Pipeline ${tf}: expiração em faixa do timeframe`, !!res.consensus.expirationSuggestion && res.consensus.expirationSuggestion.includes(`em ${tf}`) && !!res.consensus.expirationMinutes && res.consensus.expirationMinutes % tfMin === 0, `sug=${res.consensus.expirationSuggestion} min=${res.consensus.expirationMinutes}`)
      check(`Pipeline ${tf}: janela de entrada cita o timeframe e o gatilho provisório`, !!res.consensus.entryWindow && res.consensus.entryWindow.includes(`(${tf})`) && (res.consensus.nextCandleTriggerStatus !== 'provisional' || /provisório/.test(res.consensus.entryWindow)), res.consensus.entryWindow ?? 'null')
    }
    if (tf === 'M2') m2Result = res
  }

  // 4.1) Timeframe do usuário sobrescreve o timeframe extraído (ex.: extração M5, usuário M2)
  {
    const exM5 = buildExtraction(baseCandles, 'M5', true)
    const res = await analyzeChartFromExtraction({ extraction: exM5, options: { ...optionsBase, userContext: { timeframe: 'M2' } } })
    check('Override: usuário M2 prevalece sobre extração M5', res.timeframe === 'M2' && res.nextCandleProjection?.chronology?.timeframeUsed === 'M2', `tf=${res.timeframe} extração=${exM5.timeframe}`)
  }

  // 4.2) Sem timeframe do usuário e extração UNKNOWN => faixa sem valor determinístico
  {
    const res = await analyzeChartFromExtraction({ extraction: buildExtraction(baseCandles, 'UNKNOWN', true), options: { ...optionsBase, userContext: {} } })
    const actionable = !res.consensus.blocked && res.consensus.direction !== 'WAIT'
    check('Sem timeframe: resultado permanece UNKNOWN', res.timeframe === 'UNKNOWN', `tf=${res.timeframe}`)
    if (actionable) {
      check('Sem timeframe: expiração não determinística e pede confirmação de TF', res.consensus.expirationMinutes === null && /TF/i.test(res.consensus.expirationSuggestion ?? '') && /sem expiração determinística/i.test(res.consensus.expirationSuggestion ?? ''), `sug=${res.consensus.expirationSuggestion}`)
    } else {
      check('Sem timeframe: bloqueado/aguardar sem expiração determinística', res.consensus.expirationMinutes === null, `dir=${res.consensus.direction} blocked=${res.consensus.blocked}`)
    }
  }

  // === 5) UI: bloco de leitura cronológica preserva textos e status ===
  if (m2Result) {
    const previewHtml = renderToStaticMarkup(createElement(NextCandlePreview, { result: m2Result }))
    check('UI prévia: bloco de leitura cronológica presente', previewHtml.includes('Leitura cronológica') && previewHtml.includes('Rumo do mercado (cronologia)'), '')
    check('UI prévia: padrões confirmados e provisórios separados', previewHtml.includes('Padrões confirmados') && previewHtml.includes('Padrões provisórios'), '')
    check('UI prévia: timeframe do usuário exibido (M2) e sem "(M1)" fixo', previewHtml.includes('TF: M2') && previewHtml.includes('(M2)') && !previewHtml.includes('(M1)'), '')
    check('UI prévia: status provisório do gatilho visível', previewHtml.includes('PROVISÓRIO'), '')
    check('UI prévia: textos-base preservados', previewHtml.includes('Gatilho / padrão principal') && previewHtml.includes('Tendência provável'), '')

    const html = renderToStaticMarkup(createElement(AnalysisResultView, {
      result: m2Result,
      imageUrl: 'data:image/png;base64,',
      onReset: () => {},
      onSaved: () => {},
      alreadySaved: false,
      revealCountdown: 0,
      signalRevealed: true,
    }))
    check('UI resultado: bloco de leitura cronológica presente', html.includes('Leitura cronológica') && html.includes('Rumo:'), '')
    check('UI resultado: padrões confirmados (-1) e provisórios (0) exibidos', html.includes('Padrões confirmados (-1):') && html.includes('Provisórios (0):'), '')
    check('UI resultado: status provisório e timeframe sem "(M1)" fixo', html.includes('Gatilho provisório (confirmar no fechamento)') && !html.includes('(M1)'), '')
  } else {
    check('UI: resultado M2 disponível para renderização', false, 'm2Result nulo')
  }

  if (fails > 0) {
    console.log(`\nFAILURES: ${fails}`)
    process.exit(1)
  }
  console.log('\nALL CHRONOLOGY / TIMEFRAME TESTS PASSED')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
