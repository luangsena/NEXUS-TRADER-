import type { BiasDirection, EngineOutput, EngineResult, VolumeEngineData } from './types'
import type { SharedContext } from './sharedContext'
import { clamp, engineResult, round, uniqStrings } from './utils'

export function analyzeVolumeEngine(ctx: SharedContext): EngineResult<VolumeEngineData> {
  const startedAt = Date.now()
  const n = ctx.candles.length
  const vv = ctx.visualRecognition?.volumeVisual
  const visualDetection = {
    detected: !!vv?.detected,
    barsDetected: vv?.barsDetected ?? 0,
    dominantColor: vv?.dominantColor ?? 'unknown',
    status: vv?.status ?? 'NAO_IDENTIFICADO',
  }
  const baseLimitations = [
    'O motor de volume só usa série numérica de volume real fornecida pela fonte.',
    'Proxy por range/corpo NÃO é tratado como volume real; sem volume, o motor se abstém.',
    'Reconhecimento visual de barras de volume não fornece valores numéricos confiáveis sem OCR/série.',
  ]

  if (!ctx.volumes || ctx.volumes.length !== n || n < 5) {
    const visualOnly = visualDetection.detected
    const data: VolumeEngineData = {
      available: false,
      source: 'none',
      barsAnalyzed: 0,
      lastVolume: null,
      averageVolume20: null,
      relativeVolume: null,
      volumeTrend: 'desconhecida',
      spikes: [],
      upDownVolumeRatio: null,
      obvSlope: 'desconhecida',
      priceVolumeDivergence: null,
      accumulationDistribution: 'indefinido',
      visualDetection,
      notes: uniqStrings([
        ...ctx.volumesNotes,
        ...(visualOnly
          ? [`Barras de volume visíveis na imagem (${visualDetection.barsDetected} barras, cor dominante ${visualDetection.dominantColor}), porém sem série numérica: nenhuma conclusão quantitativa de volume é emitida.`]
          : ['Nenhuma barra de volume reconhecida e nenhuma série de volume real fornecida.']),
        ...(vv?.increasing === true ? ['Leitura visual sugere volume crescente, mas sem magnitude numérica; não usada como voto direcional.'] : []),
        ...(vv?.increasing === false ? ['Leitura visual sugere volume não crescente, mas sem magnitude numérica; não usada como voto direcional.'] : []),
        ...(vv?.notes ?? []).slice(0, 3),
      ], 8),
    }
    const status: EngineOutput<VolumeEngineData>['status'] = visualOnly ? 'partial' : 'unavailable'
    const output: EngineOutput<VolumeEngineData> = {
      status,
      data,
      bias: visualOnly ? 'neutral' : 'no_edge',
      biasScore: 0,
      confidence: visualOnly ? 12 : 0,
      dataQuality: visualOnly ? 25 : 0,
      usedData: visualOnly ? ['reconhecimento visual de volume (sem valores)'] : [],
      unavailableData: ['série numérica de volume real (tick/contratos)'],
      limitations: baseLimitations,
      warnings: uniqStrings([
        ...(visualOnly
          ? [`Volume apenas visual (${visualDetection.barsDetected} barras): sem série numérica, motor não quantifica volume relativo.`]
          : ['Sem volume real nem barras visíveis: motor de volume indisponível.']),
        ...(ctx.volumesNotes.length > 0 ? [ctx.volumesNotes[ctx.volumesNotes.length - 1]] : []),
      ], 5),
      evidence: visualOnly
        ? [
            { label: 'Volume visual', value: `${visualDetection.barsDetected} barras · cor ${visualDetection.dominantColor} · status ${visualDetection.status}` },
            { label: 'Volume quantitativo', value: 'indisponível (sem série numérica)' },
          ]
        : [{ label: 'Volume', value: 'indisponível (sem série real nem barras visíveis)' }],
    }
    return engineResult('volume', startedAt, output)
  }

  const volumes = ctx.volumes
  const candles = ctx.candles
  const closes = ctx.derived.closes
  const lastVol = volumes[n - 1]
  const win20 = volumes.slice(-Math.min(20, n))
  const avgVol20 = win20.reduce((a, b) => a + b, 0) / win20.length
  const relativeVolume = avgVol20 > 0 ? lastVol / avgVol20 : null

  let volumeTrend: VolumeEngineData['volumeTrend'] = 'desconhecida'
  if (n >= 10) {
    const last5 = volumes.slice(-5).reduce((a, b) => a + b, 0) / 5
    const prev5 = volumes.slice(-10, -5).reduce((a, b) => a + b, 0) / 5
    if (prev5 > 0) {
      const r = last5 / prev5
      volumeTrend = r > 1.15 ? 'crescente' : r < 0.85 ? 'decrescente' : 'estavel'
    }
  } else if (n >= 5) {
    const first = volumes.slice(0, Math.floor(n / 2)).reduce((a, b) => a + b, 0)
    const second = volumes.slice(Math.floor(n / 2)).reduce((a, b) => a + b, 0)
    volumeTrend = second > first * 1.15 ? 'crescente' : second < first * 0.85 ? 'decrescente' : 'estavel'
  }

  const spikes: VolumeEngineData['spikes'] = []
  const lookStart = Math.max(5, n - 30)
  for (let i = lookStart; i < n; i++) {
    const hist = volumes.slice(Math.max(0, i - 20), i)
    const mean = hist.reduce((a, b) => a + b, 0) / Math.max(1, hist.length)
    if (mean <= 0) continue
    const ratio = volumes[i] / mean
    if (ratio >= 1.8) {
      spikes.push({ index: candles[i].index, ratio: round(ratio, 2), direction: closes[i] >= candles[i].open ? 'CALL' : 'PUT' })
    }
  }

  const last20 = Math.min(20, n)
  let upVol = 0
  let downVol = 0
  for (let i = n - last20; i < n; i++) {
    if (closes[i] > candles[i].open) upVol += volumes[i]
    else if (closes[i] < candles[i].open) downVol += volumes[i]
  }
  const upDownVolumeRatio = downVol > 0 ? round(upVol / downVol, 2) : null

  const obvSeries: number[] = [0]
  let acc = 0
  for (let i = 1; i < n; i++) {
    if (closes[i] > closes[i - 1]) acc += volumes[i]
    else if (closes[i] < closes[i - 1]) acc -= volumes[i]
    obvSeries.push(acc)
  }
  const obvNow = obvSeries[n - 1]
  const back = Math.max(0, n - 1 - 5)
  const obvBack = obvSeries[back]
  const totalVol = volumes.reduce((a, b) => a + b, 0)
  const tol = Math.max(1e-9, totalVol * 0.015)
  const obvSlope: VolumeEngineData['obvSlope'] = obvNow > obvBack + tol ? 'crescente' : obvNow < obvBack - tol ? 'decrescente' : 'estavel'

  // Divergência preço x OBV em janela de até 10 barras.
  let priceVolumeDivergence: string | null = null
  if (n >= 12) {
    const pNow = closes[n - 1]
    const pThen = closes[n - 11]
    const oNow = obvNow
    const oThen = obvSeries[n - 11]
    if (pNow > pThen && oNow < oThen - tol) {
      priceVolumeDivergence = 'Divergência de baixa: preço sobe na janela de 10 barras enquanto OBV cai (participação de volume não confirma a alta).'
    } else if (pNow < pThen && oNow > oThen + tol) {
      priceVolumeDivergence = 'Divergência de alta: preço cai na janela de 10 barras enquanto OBV sobe (volume comprador não confirma a queda).'
    }
  }

  let accumulationDistribution: VolumeEngineData['accumulationDistribution'] = 'indefinido'
  const priceChange10 = n >= 11 ? closes[n - 1] - closes[n - 11] : 0
  if (upVol > downVol * 1.2 && priceChange10 >= 0) accumulationDistribution = 'acumulacao'
  else if (downVol > upVol * 1.2 && priceChange10 <= 0) accumulationDistribution = 'distribuicao'

  let score = 0
  if (upDownVolumeRatio !== null) score += clamp((upDownVolumeRatio - 1) * 35, -30, 30)
  if (obvSlope === 'crescente') score += 20
  else if (obvSlope === 'decrescente') score -= 20
  if (priceVolumeDivergence?.startsWith('Divergência de baixa')) score -= 18
  if (priceVolumeDivergence?.startsWith('Divergência de alta')) score += 18
  if (accumulationDistribution === 'acumulacao') score += 10
  if (accumulationDistribution === 'distribuicao') score -= 10
  if (relativeVolume !== null && relativeVolume > 1.5) {
    const lastCandle = candles[n - 1]
    if (lastCandle.close > lastCandle.open) score += 8
    else if (lastCandle.close < lastCandle.open) score -= 8
  }
  score = Math.round(Math.max(-100, Math.min(100, score)))
  const bias: BiasDirection = score >= 12 ? 'bullish' : score <= -12 ? 'bearish' : 'neutral'

  const notes = uniqStrings([
    `Volume real fornecido: ${n} barras analisadas.`,
    relativeVolume !== null ? `Volume relativo atual ${round(relativeVolume, 2)}x a média de ${win20.length} barras.` : 'Volume médio zero: volume relativo indisponível.',
    ...(priceVolumeDivergence ? [priceVolumeDivergence] : []),
    ...(spikes.length > 0 ? [`${spikes.length} pico(s) de volume (>= 1.8x média recente) na janela recente.`] : ['Nenhum pico de volume >= 1.8x nos últimos 30 candles.']),
    'Volume não é direcional por si só; picos podem indicar exaustão ou continuação conforme o contexto de preço.',
  ], 8)

  const data: VolumeEngineData = {
    available: true,
    source: 'provided',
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
    notes,
  }

  const confidence = Math.round(Math.min(78, 35 + (n >= 20 ? 15 : 5) + (upDownVolumeRatio !== null ? 10 : 0) + (Math.abs(score) > 30 ? 10 : 0)))
  const evidence: EngineOutput<VolumeEngineData>['evidence'] = [
    { label: 'Volume relativo', value: relativeVolume === null ? 'N/D' : `${round(relativeVolume, 2)}x (média ${win20.length} barras)` },
    { label: 'Tendência de volume', value: volumeTrend },
    { label: 'OBV', value: `inclinação ${obvSlope}` },
    { label: 'Relação volume alta/baixa', value: upDownVolumeRatio === null ? 'N/D' : upDownVolumeRatio.toFixed(2) },
    ...(priceVolumeDivergence ? [{ label: 'Divergência preço x volume', value: priceVolumeDivergence }] : []),
    ...(spikes.length > 0 ? [{ label: 'Picos de volume', value: spikes.slice(0, 3).map((s) => `${s.ratio}x`).join(', ') }] : []),
  ]

  const output: EngineOutput<VolumeEngineData> = {
    status: n < 20 ? 'partial' : 'success',
    data,
    bias,
    biasScore: score,
    confidence,
    dataQuality: round(Math.max(35, ctx.baseDataQuality * (n >= 20 ? 1 : 0.85)), 0),
    usedData: ['candles fechados', 'série numérica de volume real fornecida'],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations: baseLimitations,
    warnings: uniqStrings([
      ...(n < 20 ? ['Menos de 20 barras de volume: médias e OBV menos estáveis.'] : []),
      ...(relativeVolume !== null && relativeVolume > 2 ? ['Pico de volume > 2x a média: verificar contexto de exaustão/notícia.'] : []),
    ], 5),
    evidence,
  }
  return engineResult('volume', startedAt, output)
}
