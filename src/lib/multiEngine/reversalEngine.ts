import { bollingerBands, lastValue, rsi } from '../engine/ta'
import { evaluateStrategyEnsemble } from '../engine/strategyEnsemble'
import type { BiasDirection, EngineOutput, EngineResult, ReversalEngineData, ReversalScenario } from './types'
import type { SharedContext } from './sharedContext'
import { CONFIG } from './config'
import { clamp, engineResult, round, uniqStrings } from './utils'

function recentIndexOk(index: number, n: number, lookback = 8): boolean {
  return index >= Math.max(0, n - lookback) && index <= n - 1
}

export function analyzeReversalEngine(ctx: SharedContext): EngineResult<ReversalEngineData> {
  const startedAt = Date.now()
  const candles = ctx.candles
  const n = candles.length
  const limitations = [
    'Exaustão/reversão/continuação usam regras heurísticas sobre candles fechados, estrutura, divergências e volatilidade.',
    'Padrão isolado não confirma reversão; pontuações não são probabilidades.',
    'Divergências e exaustão podem persistir em tendências fortes; a confirmação exige fechamento posterior.',
  ]
  const usedData = ['candles fechados', 'estrutura avançada', 'divergências (RSI/MACD/atividade)', 'enciclopédia de padrões', 'ensemble de estratégias', 'RSI/Bollinger matemáticos']

  if (n < CONFIG.minCandlesForAnalysis) {
    const data: ReversalEngineData = {
      scenario: 'sem_vantagem',
      reversalUpScore: 0, reversalDownScore: 0, continuationUpScore: 0, continuationDownScore: 0,
      exhaustionBuyersScore: 0, exhaustionSellersScore: 0, indecisionScore: 0,
      evidenceForReversalUp: [], evidenceForReversalDown: [],
      evidenceForContinuationUp: [], evidenceForContinuationDown: [],
      singlePatternOnly: false, fadeTier: 'none', fadeDirection: 'WAIT',
      summary: 'Candles fechados insuficientes para avaliar reversão/exaustão.',
    }
    const output: EngineOutput<ReversalEngineData> = {
      status: 'insufficient_data',
      data,
      bias: 'no_edge',
      biasScore: 0,
      confidence: 0,
      dataQuality: round(ctx.baseDataQuality * 0.4, 0),
      usedData,
      unavailableData: [`mínimo de ${CONFIG.minCandlesForAnalysis} candles fechados`],
      limitations: [...limitations, 'Menos de 5 candles fechados.'],
      warnings: ['Série fechada insuficiente para reversão/exaustão.'],
      evidence: [],
    }
    return engineResult('reversalExhaustion', startedAt, output)
  }

  const closes = ctx.derived.closes
  const adv = ctx.advanced
  const div = ctx.divergence
  const regimeMeta: any = ctx.regime?.result.meta ?? {}
  const rsiArr = rsi(closes, 14)
  const rsi14 = lastValue(rsiArr)
  const bbArr = bollingerBands(closes, 20, 2)
  const bb = bbArr[n - 1] ?? null

  const patternScoreCall = ctx.encyclopedia.filter((p) => p.direction === 'CALL').reduce((a, p) => a + p.score, 0)
  const patternScorePut = ctx.encyclopedia.filter((p) => p.direction === 'PUT').reduce((a, p) => a + p.score, 0)
  const ensemble = evaluateStrategyEnsemble({
    candles,
    timeframe: ctx.timeframe,
    advancedStructure: adv ?? undefined,
    divergences: div ?? undefined,
    encyclopedia: ctx.encyclopedia,
    patternScoreCall,
    patternScorePut,
    structureDirection: adv?.bias ?? 'WAIT',
    zoneSignalDirection: ctx.structure?.zoneSignal?.direction ?? null,
    emaBias: ctx.trend?.result.direction && ctx.trend.result.direction !== 'WAIT' ? ctx.trend.result.direction : null,
    rsiBias: rsi14 === null ? null : rsi14 >= 55 ? 'CALL' : rsi14 <= 45 ? 'PUT' : 'WAIT',
    bollingerBias: bb ? (bb.percentB >= 0.5 ? 'CALL' : 'PUT') : null,
    regimeLabel: String(regimeMeta.regimeLabel ?? ''),
    adx14: typeof regimeMeta.adx14 === 'number' ? regimeMeta.adx14 : null,
  })

  const f = ensemble.features
  const evRevUp: string[] = []
  const evRevDown: string[] = []
  const evContUp: string[] = []
  const evContDown: string[] = []

  // ---------- Exaustão compradora ----------
  let exBuyers = 0
  if (f.sign === 1) {
    if (f.run >= 4) { exBuyers += 18; evRevDown.push(`${f.run} candles verdes consecutivos (sequência estendida).`) }
    else if (f.run >= 3) { exBuyers += 10; evRevDown.push(`${f.run} candles verdes consecutivos.`) }
    if (f.bodyPct > 0.65) exBuyers += 8
    if (f.rangeRel > 1.4) { exBuyers += 12; evRevDown.push(`Range do candle atual ${round(f.rangeRel, 2)}x a média de 20 (clímax de volatilidade).`) }
    if (f.upperPct >= 0.35) { exBuyers += 12; evRevDown.push(`Pavio superior ${round(f.upperPct * 100, 0)}% do range (rejeição de máxima).`) }
    if (f.closePos < 0.35) { exBuyers += 10; evRevDown.push('Fechamento próximo da mínima do candle após avanço.') }
  }
  if (f.rsi14 !== null && f.rsi14 >= 70) { exBuyers += 15; evRevDown.push(`RSI 14 em sobrecompra (${round(f.rsi14, 1)}).`) }
  else if (f.rsi14 !== null && f.rsi14 >= 65) { exBuyers += 8; evRevDown.push(`RSI 14 elevado (${round(f.rsi14, 1)}).`) }
  if (f.dev20 >= 2) { exBuyers += 10; evRevDown.push(`Preço ${round(f.dev20, 2)} desvios-padrão acima da média de 20.`) }
  if (f.pos10 >= 0.92) { exBuyers += 8; evRevDown.push('Fechamento no topo do range das últimas 10 barras.') }
  const bearDivRecent = (div?.events ?? []).filter((e) => e.kind === 'regular_bearish' && recentIndexOk(e.index, n, 8))
  if (bearDivRecent.length > 0) {
    exBuyers += Math.min(22, bearDivRecent.reduce((a, e) => a + e.strength * 20, 0))
    evRevDown.push(`Divergência regular de baixa recente (${bearDivRecent.map((e) => e.indicator).join(', ')}).`)
  }
  if (ensemble.fadeTier !== 'none' && ensemble.fadeDirection === 'PUT') {
    const add = ensemble.fadeTier === 'tier1' ? 22 : ensemble.fadeTier === 'tier2' ? 14 : 7
    exBuyers += add
    evRevDown.push(...ensemble.fadeReasons.slice(0, 2).map((r) => `Exaustão compradora (${ensemble.fadeTier}): ${r}`))
  }
  if (adv?.lastSweep) {
    const sw = adv.lastSweep
    if (sw.side === 'high' && !sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      exBuyers += 12
      evRevDown.push(`Varredura de máxima sem recuperação: ${sw.detail}`)
    }
  }

  // ---------- Exaustão vendedora ----------
  let exSellers = 0
  if (f.sign === -1) {
    if (f.run >= 4) { exSellers += 18; evRevUp.push(`${f.run} candles vermelhos consecutivos (sequência estendida).`) }
    else if (f.run >= 3) { exSellers += 10; evRevUp.push(`${f.run} candles vermelhos consecutivos.`) }
    if (f.bodyPct > 0.65) exSellers += 8
    if (f.rangeRel > 1.4) { exSellers += 12; evRevUp.push(`Range do candle atual ${round(f.rangeRel, 2)}x a média de 20 (clímax de volatilidade).`) }
    if (f.lowerPct >= 0.35) { exSellers += 12; evRevUp.push(`Pavio inferior ${round(f.lowerPct * 100, 0)}% do range (rejeição de mínima).`) }
    if (f.closePos > 0.65) { exSellers += 10; evRevUp.push('Fechamento próximo da máxima do candle após queda.') }
  }
  if (f.rsi14 !== null && f.rsi14 <= 30) { exSellers += 15; evRevUp.push(`RSI 14 em sobrevenda (${round(f.rsi14, 1)}).`) }
  else if (f.rsi14 !== null && f.rsi14 <= 35) { exSellers += 8; evRevUp.push(`RSI 14 baixo (${round(f.rsi14, 1)}).`) }
  if (f.dev20 <= -2) { exSellers += 10; evRevUp.push(`Preço ${round(Math.abs(f.dev20), 2)} desvios-padrão abaixo da média de 20.`) }
  if (f.pos10 <= 0.08) { exSellers += 8; evRevUp.push('Fechamento na base do range das últimas 10 barras.') }
  const bullDivRecent = (div?.events ?? []).filter((e) => e.kind === 'regular_bullish' && recentIndexOk(e.index, n, 8))
  if (bullDivRecent.length > 0) {
    exSellers += Math.min(22, bullDivRecent.reduce((a, e) => a + e.strength * 20, 0))
    evRevUp.push(`Divergência regular de alta recente (${bullDivRecent.map((e) => e.indicator).join(', ')}).`)
  }
  if (ensemble.fadeTier !== 'none' && ensemble.fadeDirection === 'CALL') {
    const add = ensemble.fadeTier === 'tier1' ? 22 : ensemble.fadeTier === 'tier2' ? 14 : 7
    exSellers += add
    evRevUp.push(...ensemble.fadeReasons.slice(0, 2).map((r) => `Exaustão vendedora (${ensemble.fadeTier}): ${r}`))
  }
  if (adv?.lastSweep) {
    const sw = adv.lastSweep
    if (sw.side === 'low' && !sw.reclaim && recentIndexOk(sw.index, n, 6)) {
      exSellers += 12
      evRevUp.push(`Varredura de mínima sem recuperação: ${sw.detail}`)
    }
  }

  // ---------- Continuação ----------
  const trendDir = ctx.trend?.result.direction ?? 'WAIT'
  const trendConf = ctx.trend?.result.technicalConfidence ?? 0
  let contUp = 0
  let contDown = 0
  if (adv) {
    if (adv.trend === 'ALTA') { contUp += 22; evContUp.push('Estrutura avançada em tendência de alta.') }
    if (adv.trend === 'BAIXA') { contDown += 22; evContDown.push('Estrutura avançada em tendência de baixa.') }
    if (adv.score > 0.4) { contUp += Math.min(18, adv.score * 8); evContUp.push(`Score estrutural positivo (${round(adv.score, 2)}).`) }
    if (adv.score < -0.4) { contDown += Math.min(18, Math.abs(adv.score) * 8); evContDown.push(`Score estrutural negativo (${round(adv.score, 2)}).`) }
    const recentBreak = adv.lastBreak && recentIndexOk(adv.lastBreak.index, n, 6) ? adv.lastBreak : null
    if (recentBreak?.kind === 'BOS_BULL') { contUp += 14; evContUp.push(`BOS de alta recente: ${recentBreak.detail}`) }
    if (recentBreak?.kind === 'BOS_BEAR') { contDown += 14; evContDown.push(`BOS de baixa recente: ${recentBreak.detail}`) }
    if (recentBreak?.kind === 'CHoCH_BULL') { contUp += 10; evContUp.push(`CHoCH de alta recente: ${recentBreak.detail}`) }
    if (recentBreak?.kind === 'CHoCH_BEAR') { contDown += 10; evContDown.push(`CHoCH de baixa recente: ${recentBreak.detail}`) }
    if (adv.lastSweep && recentIndexOk(adv.lastSweep.index, n, 6) && adv.lastSweep.reclaim) {
      if (adv.lastSweep.direction === 'CALL') { contUp += 10; evContUp.push(`Varredura de mínima com recuperação: ${adv.lastSweep.detail}`) }
      else { contDown += 10; evContDown.push(`Varredura de máxima com recuperação: ${adv.lastSweep.detail}`) }
    }
  }
  if (trendDir === 'CALL') { contUp += Math.min(16, 6 + trendConf * 0.14); evContUp.push(`Tendência legada CALL (confiança interna ${round(trendConf, 0)}).`) }
  if (trendDir === 'PUT') { contDown += Math.min(16, 6 + trendConf * 0.14); evContDown.push(`Tendência legada PUT (confiança interna ${round(trendConf, 0)}).`) }
  if (ensemble.consensusDirection === 'CALL' && !ensemble.waitGate) {
    contUp += Math.min(14, ensemble.consensusConfidence * 0.16)
    if (ensemble.consensusConfidence >= 50) evContUp.push(`Ensemble de estratégias com viés CALL (confiança interna ${round(ensemble.consensusConfidence, 0)}).`)
  }
  if (ensemble.consensusDirection === 'PUT' && !ensemble.waitGate) {
    contDown += Math.min(14, ensemble.consensusConfidence * 0.16)
    if (ensemble.consensusConfidence >= 50) evContDown.push(`Ensemble de estratégias com viés PUT (confiança interna ${round(ensemble.consensusConfidence, 0)}).`)
  }
  const hiddenBull = (div?.events ?? []).filter((e) => e.kind === 'hidden_bullish' && recentIndexOk(e.index, n, 10))
  const hiddenBear = (div?.events ?? []).filter((e) => e.kind === 'hidden_bearish' && recentIndexOk(e.index, n, 10))
  if (hiddenBull.length > 0) { contUp += 10; evContUp.push(`Divergência oculta de alta (${hiddenBull.map((e) => e.indicator).join(', ')}).`) }
  if (hiddenBear.length > 0) { contDown += 10; evContDown.push(`Divergência oculta de baixa (${hiddenBear.map((e) => e.indicator).join(', ')}).`) }

  // ---------- Reversão (com sinais de confirmação) ----------
  const bullPatterns = ctx.encyclopedia.filter((p) => p.direction === 'CALL' && p.category.startsWith('reversal'))
  const bearPatterns = ctx.encyclopedia.filter((p) => p.direction === 'PUT' && p.category.startsWith('reversal'))
  const bullConf = bullPatterns.filter((p) => p.category === 'reversal_bullish')
  const bearConf = bearPatterns.filter((p) => p.category === 'reversal_bearish')
  let revUp = exSellers * 0.55
  let revDown = exBuyers * 0.55
  if (bullConf.length > 0) {
    const top = bullConf[0]
    revUp += clamp(14 + top.strength * 16 + (top.confirmed ? 8 : 0), 10, 34)
    evRevUp.push(`Padrão de reversão de alta: ${top.namePt} (${top.confirmed ? 'confirmado' : 'provisório'}).`)
  }
  if (bearConf.length > 0) {
    const top = bearConf[0]
    revDown += clamp(14 + top.strength * 16 + (top.confirmed ? 8 : 0), 10, 34)
    evRevDown.push(`Padrão de reversão de baixa: ${top.namePt} (${top.confirmed ? 'confirmado' : 'provisório'}).`)
  }
  if (bullDivRecent.length > 0) revUp += 16
  if (bearDivRecent.length > 0) revDown += 16
  if (adv?.lastSweep) {
    const sw = adv.lastSweep
    if (sw.side === 'low' && sw.reclaim && recentIndexOk(sw.index, n, 6)) { revUp += 14; evRevUp.push(`Varredura de mínima com recuperação: ${sw.detail}`) }
    if (sw.side === 'high' && sw.reclaim && recentIndexOk(sw.index, n, 6)) { revDown += 14; evRevDown.push(`Varredura de máxima com recuperação: ${sw.detail}`) }
  }
  if (adv?.nearestSupport && candles[n - 1].low - adv.nearestSupport.price <= ctx.averageRange * 0.6 && f.lowerPct >= 0.3) revUp += 10
  if (adv?.nearestResistance && adv.nearestResistance.price - candles[n - 1].high <= ctx.averageRange * 0.6 && f.upperPct >= 0.3) revDown += 10
  if (bb && bb.percentB <= 0.05) revUp += 10
  if (bb && bb.percentB >= 0.95) revDown += 10
  // Reversão contra tendência estrutural forte exige mais evidência (penalização).
  if (adv?.trend === 'ALTA') revDown *= 0.75
  if (adv?.trend === 'BAIXA') revUp *= 0.75
  if (rsi14 !== null && rsi14 > 55 && adv?.trend === 'ALTA') revDown *= 0.85
  if (rsi14 !== null && rsi14 < 45 && adv?.trend === 'BAIXA') revUp *= 0.85

  const dojiCount = ctx.encyclopedia.filter((p) => p.category === 'indecision').length
  const indecisionScore = Math.round(clamp(dojiCount * 14 + (Math.abs(f.chg5) < 0.35 ? 10 : 0) + (f.bodyPct < 0.25 ? 14 : 0), 0, 90))

  const scores = {
    reversalUp: Math.round(clamp(revUp, 0, 100)),
    reversalDown: Math.round(clamp(revDown, 0, 100)),
    continuationUp: Math.round(clamp(contUp, 0, 100)),
    continuationDown: Math.round(clamp(contDown, 0, 100)),
    exhaustionBuyers: Math.round(clamp(exBuyers, 0, 100)),
    exhaustionSellers: Math.round(clamp(exSellers, 0, 100)),
    indecision: indecisionScore,
  }

  const candidates: Array<{ scenario: ReversalScenario; score: number }> = [
    { scenario: 'reversao_alta', score: scores.reversalUp },
    { scenario: 'reversao_baixa', score: scores.reversalDown },
    { scenario: 'continuacao_alta', score: scores.continuationUp },
    { scenario: 'continuacao_baixa', score: scores.continuationDown },
  ]
  if (scores.exhaustionBuyers >= 45 && scores.reversalDown < 48 && scores.continuationUp < 52) {
    candidates.push({ scenario: 'exaustao_compradora', score: Math.round(scores.exhaustionBuyers * 0.92) })
  }
  if (scores.exhaustionSellers >= 45 && scores.reversalUp < 48 && scores.continuationDown < 52) {
    candidates.push({ scenario: 'exaustao_vendedora', score: Math.round(scores.exhaustionSellers * 0.92) })
  }
  candidates.sort((a, b) => b.score - a.score)
  let scenario: ReversalScenario = 'sem_vantagem'
  const top = candidates[0]
  const second = candidates[1]
  if (top && top.score >= 30) {
    const opposite = (a: ReversalScenario, b: ReversalScenario) =>
      (a.endsWith('alta') || a === 'exaustao_vendedora') !== (b.endsWith('alta') || b === 'exaustao_vendedora')
    if (second && top.score - second.score < 7 && opposite(top.scenario, second.scenario)) {
      scenario = 'indecisao'
    } else {
      scenario = top.scenario
    }
  } else if (scores.indecision >= 40) {
    scenario = 'indecisao'
  }

  const scenarioBias = (s: ReversalScenario): BiasDirection => {
    if (s === 'reversao_alta' || s === 'continuacao_alta' || s === 'exaustao_vendedora') return 'bullish'
    if (s === 'reversao_baixa' || s === 'continuacao_baixa' || s === 'exaustao_compradora') return 'bearish'
    return 'neutral'
  }
  const maxBull = Math.max(scores.continuationUp, scores.reversalUp)
  const maxBear = Math.max(scores.continuationDown, scores.reversalDown)
  let biasScore = Math.round(clamp(maxBull - maxBear, -100, 100))
  if (scenario === 'exaustao_compradora') biasScore = -Math.min(60, scores.exhaustionBuyers)
  if (scenario === 'exaustao_vendedora') biasScore = Math.min(60, scores.exhaustionSellers)
  if (scenario === 'indecisao' || scenario === 'sem_vantagem') biasScore = Math.round(biasScore * 0.25)
  const bias: BiasDirection = scenario === 'sem_vantagem' ? 'neutral' : scenario === 'indecisao' ? 'neutral' : scenarioBias(scenario)

  // Padrão isolado: cenário direcional sustentado por apenas uma fonte independente.
  let sources = 0
  if (bias === 'bullish') {
    if (adv?.trend === 'ALTA' || adv?.lastBreak?.direction === 'CALL') sources++
    if (bullDivRecent.length > 0 || hiddenBull.length > 0 || (div?.events ?? []).some((e) => e.direction === 'CALL' && recentIndexOk(e.index, n, 10))) sources++
    if (bullPatterns.length > 0) sources++
    if (adv?.lastSweep?.direction === 'CALL') sources++
    if (ensemble.fadeDirection === 'CALL' || (ensemble.consensusDirection === 'CALL' && !ensemble.waitGate)) sources++
    if (bb && bb.percentB <= 0.2) sources++
  } else if (bias === 'bearish') {
    if (adv?.trend === 'BAIXA' || adv?.lastBreak?.direction === 'PUT') sources++
    if (bearDivRecent.length > 0 || hiddenBear.length > 0 || (div?.events ?? []).some((e) => e.direction === 'PUT' && recentIndexOk(e.index, n, 10))) sources++
    if (bearPatterns.length > 0) sources++
    if (adv?.lastSweep?.direction === 'PUT') sources++
    if (ensemble.fadeDirection === 'PUT' || (ensemble.consensusDirection === 'PUT' && !ensemble.waitGate)) sources++
    if (bb && bb.percentB >= 0.8) sources++
  }
  const singlePatternOnly = bias !== 'neutral' && sources <= 1

  const summary = scenario === 'sem_vantagem'
    ? 'Sem vantagem direcional clara entre continuação, reversão e exaustão.'
    : scenario === 'indecisao'
      ? `Indecisão/equilíbrio entre cenários (reversão alta ${scores.reversalUp}, baixa ${scores.reversalDown}, continuação alta ${scores.continuationUp}, baixa ${scores.continuationDown}).`
      : `Cenário principal: ${scenario} (força interna ${top?.score ?? 0}/100); exaustão compradora ${scores.exhaustionBuyers}, vendedora ${scores.exhaustionSellers}${singlePatternOnly ? '; atenção: evidência apoiada em fonte isolada.' : ''}.`

  const data: ReversalEngineData = {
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
    summary,
  }

  const topScore = top?.score ?? 0
  const confidence = scenario === 'sem_vantagem'
    ? clamp(Math.round(topScore * 0.4), 0, 35)
    : clamp(Math.round(topScore * 0.72 - (singlePatternOnly ? 16 : 0) - (scenario === 'indecisao' ? 10 : 0)), 0, 84)
  const evidence: EngineOutput<ReversalEngineData>['evidence'] = [
    { label: 'Cenário', value: `${scenario} · força ${topScore}/100` },
    { label: 'Exaustão (compradora/vendedora)', value: `${scores.exhaustionBuyers}/${scores.exhaustionSellers}` },
    { label: 'Reversão (alta/baixa)', value: `${scores.reversalUp}/${scores.reversalDown}` },
    { label: 'Continuação (alta/baixa)', value: `${scores.continuationUp}/${scores.continuationDown}` },
    { label: 'Fade/exaustão do ensemble', value: `${ensemble.fadeTier} ${ensemble.fadeDirection} (${ensemble.fadeReasons[0] ?? 'sem gatilho'})` },
  ]

  const warnings = uniqStrings([
    ...(singlePatternOnly ? ['Evidência direcional apoiada em fonte isolada: risco de leitura precipitada.'] : []),
    ...(ensemble.fadeTier === 'tier1' ? ['Exaustão tier1 detectada pelo ensemble: favorece fade (continuação contra o último impulso) apenas com confirmação.'] : []),
    ...(scenario === 'exaustao_compradora' || scenario === 'exaustao_vendedora' ? ['Exaustão é condição de risco, não gatilho de reversão confirmado.'] : []),
  ], 5)

  const output: EngineOutput<ReversalEngineData> = {
    status: scenario === 'sem_vantagem' || scenario === 'indecisao' || singlePatternOnly ? 'partial' : 'success',
    data,
    bias,
    biasScore,
    confidence,
    dataQuality: round(clamp(ctx.baseDataQuality * (n >= 20 ? 1 : 0.85), 0, 100), 0),
    usedData: [...usedData, `${n} candles fechados`],
    unavailableData: ctx.formingCandle ? ['fechamento do candle em formação'] : [],
    limitations,
    warnings,
    evidence,
  }
  return engineResult('reversalExhaustion', startedAt, output)
}
