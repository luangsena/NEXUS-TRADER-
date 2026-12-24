// src/__test_candle_encyclopedia__.ts
import fs from "node:fs";

// src/lib/engine/utils.ts
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function avg(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}
function formatNum(value, digits = 2) {
  if (value === null || value === void 0 || !Number.isFinite(value)) return "N/D";
  return value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
    score = (entry.tier === "A" ? 0.7 : entry.tier === "B" ? 0.5 : 0.32) * (0.8 + clamp(cand.strength, 0, 1) * 0.35);
  } else {
    const tierBase = entry.tier === "A" ? 1.34 : entry.tier === "B" ? 1.04 : 0.78;
    score = tierBase * (0.72 + clamp(cand.strength, 0, 1) * 0.5) * lm + (cand.bonus ?? 0);
    if (entry.category === "continuation_bullish" && ctx.trendUp) score += 0.1;
    if (entry.category === "continuation_bearish" && ctx.trendDown) score += 0.1;
    if (entry.category === "reversal_bullish" && ctx.trendDown) score += 0.1;
    if (entry.category === "reversal_bearish" && ctx.trendUp) score += 0.1;
    if (entry.category === "reversal_bullish" && ctx.trendUp && !ctx.inDemandZone && !ctx.nearSupport) score -= 0.08;
    if (entry.category === "reversal_bearish" && ctx.trendDown && !ctx.inSupplyZone && !ctx.nearResistance) score -= 0.08;
    if (cand.confirmed === false) score *= 0.86;
    score = clamp(score, 0.25, 2.35);
  }
  const reliability = clamp(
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
    strength: Number(clamp(cand.strength, 0, 1).toFixed(3)),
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
    cands.push({ id, strength: clamp(strength, 0, 1), detail, ...extra });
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
      add("dragonfly_doji", clamp(dnA, 0, 1), `corpo nulo na m\xE1xima e pavio inferior ${Math.round(dnA * 100)}% do range`);
    } else if (bodyA <= 0.04 && upA >= 0.6 && dnA <= 0.16) {
      add("gravestone_doji", clamp(upA, 0, 1), `corpo nulo na m\xEDnima e pavio superior ${Math.round(upA * 100)}% do range`);
    }
    if (upA >= 0.25 && dnA >= 0.25 && Math.abs(closePosA - 0.5) <= 0.14) {
      add("rickshaw_man", 0.5 + Math.min(upA, dnA), `doji com corpo no centro do range (fechamento em ${Math.round(closePosA * 100)}%)`);
    }
    if (longLegs) add("long_legged_doji", clamp(upA + dnA, 0, 1), `pavios longos nos dois lados (${Math.round(upA * 100)}% / ${Math.round(dnA * 100)}%)`);
    add("doji", 0.55 + (1 - bodyA) * 0.3, `corpo ${Math.round(bodyA * 100)}% do range \u2014 equil\xEDbrio entre compra e venda`);
  } else if (bodyA <= 0.3 && upA >= 0.24 && dnA >= 0.24) {
    if (rangeRel >= 1.7) add("high_wave", clamp((rangeRel - 1) / 2, 0, 1), `range ${formatNum(rangeRel, 2)}x a m\xE9dia com corpo pequeno (${Math.round(bodyA * 100)}%) e pavios longos`);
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
    if (dnA >= 0.6 && closePosA >= 0.55) add("pin_bar_bull", clamp(dnA * 0.95 + bodyA * 0.2, 0, 1), `pavio inferior domina ${Math.round(dnA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`);
  }
  if (longUpper) {
    if (upA >= 0.55 && bodyA <= 0.16) add("gravestone_doji", upA, `corpo m\xEDnimo e pavio superior ${Math.round(upA * 100)}% do range`);
    if (closePosA <= 0.48) {
      if (upBefore || closePosA <= 0.3) add("shooting_star", 0.6 + upA * 0.35 + (upBefore ? 0.08 : 0), `pavio superior ${Math.round(upA * 100)}% do range, corpo ${Math.round(bodyA * 100)}% na base, ap\xF3s ${upBefore ? "alta" : "teste de m\xE1ximas"}`);
      if (downBefore) add("inverted_hammer", 0.55 + upA * 0.3, `pavio superior ${Math.round(upA * 100)}% ap\xF3s queda \u2014 teste de altas`, { confirmed: false });
    }
    if (upA >= 0.6 && closePosA <= 0.45) add("pin_bar_bear", clamp(upA * 0.95 + bodyA * 0.2, 0, 1), `pavio superior domina ${Math.round(upA * 100)}% do range e fechamento em ${Math.round(closePosA * 100)}% do range`);
  }
  const noUp = upA <= 0.06;
  const noDn = dnA <= 0.06;
  if (bullA && bodyA >= 0.9) add("marubozu_bull", clamp(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo verde ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`);
  if (bearA && bodyA >= 0.9) add("marubozu_bear", clamp(bodyA + (1 - upA - dnA) * 0.2, 0, 1), `corpo vermelho ${Math.round(bodyA * 100)}% do range, pavios ${Math.round(upA * 100)}%/${Math.round(dnA * 100)}%`);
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
      const ratio = clamp(bodyAabs / Math.max(bodyBabs, 1e-4), 1, 3);
      add("bullish_engulfing", 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo verde (${formatNum(bodyAabs, 4)}) engole o corpo vermelho anterior (${formatNum(bodyBabs, 4)})`);
    }
    if (bullB && bearA && a.close <= b.open && a.open >= b.close && bodyAabs > bodyBabs * 1.02) {
      const ratio = clamp(bodyAabs / Math.max(bodyBabs, 1e-4), 1, 3);
      add("bearish_engulfing", 0.55 + Math.min(0.35, (ratio - 1) * 0.3) + bodyA * 0.15, `corpo vermelho (${formatNum(bodyAabs, 4)}) engole o corpo verde anterior (${formatNum(bodyBabs, 4)})`);
    }
    if (bearB && bodyB >= 0.45 && bullA && a.open < b.close && a.close > midB && a.close < b.open) {
      add("piercing_line", 0.58 + bodyA * 0.25 + clamp((a.close - midB) / Math.max(bodyBabs, 1e-4), 0, 0.3), "candle verde abre abaixo e fecha acima da metade do corpo vermelho anterior");
    }
    if (bullB && bodyB >= 0.45 && bearA && a.open > b.close && a.close < midB && a.close > b.open) {
      add("dark_cloud_cover", 0.58 + bodyA * 0.25 + clamp((midB - a.close) / Math.max(bodyBabs, 1e-4), 0, 0.3), "candle vermelho abre acima e fecha abaixo da metade do corpo verde anterior");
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
      add("tweezer_bottom", 0.55 + clamp(1 - Math.abs(a.low - b.low) / tol, 0, 0.3), `m\xEDnimas praticamente iguais (${formatNum(a.low, 4)} / ${formatNum(b.low, 4)}) em teste de suporte`, { confirmed: false });
    }
    if (bullB && bearA && Math.abs(a.high - b.high) <= tol && b.high >= Math.max(c?.high ?? -Infinity, d?.high ?? -Infinity)) {
      add("tweezer_top", 0.55 + clamp(1 - Math.abs(a.high - b.high) / tol, 0, 0.3), `m\xE1ximas praticamente iguais (${formatNum(a.high, 4)} / ${formatNum(b.high, 4)}) em teste de resist\xEAncia`, { confirmed: false });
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
      const strength = 0.58 + clamp((a.close - midC) / Math.max(bodyCabs, 1e-4), 0, 0.3) + (isDojiC(b) ? 0.06 : 0);
      if (isDojiC(b)) add("morning_doji_star", strength, "vermelho longo + Doji + verde longo fechando acima do meio do primeiro corpo");
      add("morning_star", strength, "vermelho longo + corpo pequeno + verde forte fechando acima da metade do primeiro corpo");
    }
    if (bullC && bC >= 0.48 && middleSmall && botB2 >= botC - tol3 && bearA && bA >= 0.45 && a.close < midC) {
      const strength = 0.58 + clamp((midC - a.close) / Math.max(bodyCabs, 1e-4), 0, 0.3) + (isDojiC(b) ? 0.06 : 0);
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
      add("three_white_soldiers", 0.62 + (smallWicks ? 0.2 : 0) + clamp((a.close - c.open) / Math.max(avgR, 1e-4) * 0.04, 0, 0.15), `tr\xEAs candles verdes consecutivos com fechamentos ascendentes (${formatNum(c.close, 4)} \u2192 ${formatNum(b.close, 4)} \u2192 ${formatNum(a.close, 4)})${smallWicks ? " e pavios superiores curtos" : ""}`);
    }
    if (bearC && bearB && bearA && bC >= 0.45 && bB >= 0.45 && bA >= 0.45 && b.close < c.close && a.close < b.close && botB2 <= botC + tol3 && botOf(a) <= botB2 + tol3) {
      const smallWicks = dC2 <= 0.32 && dB2 <= 0.32 && dA2 <= 0.32;
      add("three_black_crows", 0.62 + (smallWicks ? 0.2 : 0) + clamp((c.open - a.close) / Math.max(avgR, 1e-4) * 0.04, 0, 0.15), `tr\xEAs candles vermelhos consecutivos com fechamentos descendentes (${formatNum(c.close, 4)} \u2192 ${formatNum(b.close, 4)} \u2192 ${formatNum(a.close, 4)})${smallWicks ? " e pavios inferiores curtos" : ""}`);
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
function summarizeEncyclopediaMatches(matches, limit = 5) {
  if (matches.length === 0) return "nenhum padr\xE3o da enciclop\xE9dia";
  return matches.slice(0, limit).map((m) => `${m.namePt} (${m.direction}, ${m.quality}, score ${formatNum(m.score, 2)}, ${m.confirmed ? "confirmado" : "provis\xF3rio"})`).join("; ");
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
function lastValue(values) {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null && Number.isFinite(v)) return v;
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
      confidence: clamp(Math.round(confidence), 20, 95),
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
    const avg3 = Math.max(s / (i - from + 1), 1e-4);
    return c.range / avg3;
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

// src/lib/engine/strategyEnsemble.ts
function computeFeatures(candles) {
  const n = candles.length;
  const last = candles[n - 1];
  const closes = candles.map((c) => c.close);
  const sign = last.close > last.open ? 1 : last.close < last.open ? -1 : 0;
  const range = Math.max(last.range, 1e-4);
  const bodyPct3 = Math.abs(last.close - last.open) / range;
  const closePos = (last.close - last.low) / range;
  const upperPct3 = last.upperWick / range;
  const lowerPct3 = last.lowerWick / range;
  const win = Math.min(20, n);
  let sumR = 0;
  for (let i = n - win; i < n; i++) sumR += candles[i].range;
  const avgRange2 = Math.max(sumR / Math.max(1, win), 1e-4);
  const rangeRel = range / avgRange2;
  let run = 0;
  if (sign !== 0) {
    for (let i = n - 1; i >= 0; i--) {
      const c = candles[i];
      const s = c.close > c.open ? 1 : c.close < c.open ? -1 : 0;
      if (s === sign) run++;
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
  return { sign, run, bodyPct: bodyPct3, rangeRel, closePos, upperPct: upperPct3, lowerPct: lowerPct3, avgRange: avgRange2, rsi14, rsi7, dev20, pos10, chg5 };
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
  const { sign, run, bodyPct: bodyPct3, rangeRel, rsi14, rsi7, dev20, pos10, chg5 } = features;
  const fadeDirection = sign > 0 ? "PUT" : sign < 0 ? "CALL" : "WAIT";
  const rsiExt14 = sign > 0 ? rsi14 !== null && rsi14 >= 70 : rsi14 !== null && rsi14 <= 30;
  const rsiExt7 = sign > 0 ? rsi7 !== null && rsi7 >= 85 : rsi7 !== null && rsi7 <= 15;
  const posExt = sign > 0 ? pos10 >= 0.9 : pos10 <= 0.1;
  const fadeReasons = [];
  let fadeTier = "none";
  let fadeScore = 0;
  if (sign !== 0 && run >= 2 && run <= 6) {
    if (bodyPct3 >= 0.55 && rangeRel >= 1.3 && rsiExt14) {
      fadeTier = "tier1";
      fadeScore = clamp(0.93 + (rsiExt7 ? 0.05 : 0) + (posExt ? 0.03 : 0), 0, 1);
      fadeReasons.push(`cl\xEDmax ${sign > 0 ? "comprador" : "vendedor"}: ${run} candles consecutivos, corpo ${formatNum(bodyPct3 * 100, 0)}% do range, range ${formatNum(rangeRel, 2)}x a m\xE9dia e RSI14 em ${formatNum(rsi14 ?? 50, 1)} (${sign > 0 ? "sobrecompra" : "sobrevenda"})`);
    } else if (bodyPct3 >= 0.55 && rangeRel >= 1.3 && Math.abs(dev20) >= 1) {
      fadeTier = "tier2";
      fadeScore = clamp(0.8 + (rsiExt7 ? 0.05 : 0), 0, 1);
      fadeReasons.push(`extens\xE3o ${sign > 0 ? "compradora" : "vendedora"}: ${run} candles consecutivos, corpo ${formatNum(bodyPct3 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia e desvio de ${formatNum(Math.abs(dev20), 2)}x ATR da SMA20`);
    } else if (run >= 3 && bodyPct3 >= 0.5 && rangeRel >= 1.25) {
      fadeTier = "tier3";
      fadeScore = 0.65;
      fadeReasons.push(`sequ\xEAncia estendida ${sign > 0 ? "de alta" : "de baixa"}: ${run} candles, corpo ${formatNum(bodyPct3 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia`);
    } else if (bodyPct3 >= 0.5 && rangeRel >= 1.15 && (rsiExt14 || rsiExt7 || Math.abs(dev20) >= 1.2 || Math.abs(chg5) >= 1.6)) {
      fadeTier = "watch";
      fadeScore = clamp(0.42 + (rsiExt14 ? 0.05 : 0) + (Math.abs(dev20) >= 1.5 ? 0.04 : 0), 0, 1);
      fadeReasons.push(`aten\xE7\xE3o \xE0 exaust\xE3o: corpo ${formatNum(bodyPct3 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x a m\xE9dia, ${Math.abs(dev20) >= 1.2 ? `desvio ${formatNum(dev20, 2)}x ATR da SMA20` : `RSI7 ${formatNum(rsi7 ?? 50, 1)}`}`);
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
      strength: Number(clamp(strength, 0, 1).toFixed(3)),
      weight,
      active,
      detail
    });
  };
  if (adv) {
    const dir = adv.bias;
    const st = clamp(Math.abs(adv.score) / 1.8, 0, 1);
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
        clamp(Math.abs(tlCall - tlPut) * 0.42, 0.25, 0.8),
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
      clamp(Math.abs(diff) / 2.2, 0, 1),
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
      clamp(Math.abs(diff) / 2, 0, 1),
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
      clamp(Math.abs(div.score) / 1.4, 0, 1),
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
      active ? clamp(0.35 + bodyPct3 * 0.45, 0, 0.9) : 0,
      0.45,
      active ? `candle ${sign > 0 ? "verde" : "vermelho"} com corpo ${formatNum(bodyPct3 * 100, 0)}% do range` : "fluxo do candle neutralizado pelo modelo de exaust\xE3o",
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
      known.length ? clamp(Math.abs(c - p) / Math.max(1, known.length) + 0.25, 0, 0.85) : 0,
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
  let consensusScore = sumW > 0 ? clamp(sumS / sumW, -1, 1) : 0;
  const fadeDirSign = fadeDirection === "CALL" ? 1 : fadeDirection === "PUT" ? -1 : 0;
  if (fadeTier === "tier1") consensusScore = clamp(consensusScore + fadeDirSign * 0.34, -1, 1);
  else if (fadeTier === "tier2") consensusScore = clamp(consensusScore + fadeDirSign * 0.26, -1, 1);
  else if (fadeTier === "tier3") consensusScore = clamp(consensusScore + fadeDirSign * 0.18, -1, 1);
  else if (fadeTier === "watch") consensusScore = clamp(consensusScore + fadeDirSign * 0.06, -1, 1);
  const consensusDirection = consensusScore >= 0.16 ? "CALL" : consensusScore <= -0.16 ? "PUT" : "WAIT";
  const agreement = callW + putW > 0 ? Math.max(callW, putW) / (callW + putW) : 0;
  const activeVotes = votes.filter((v) => v.active && v.strength > 0).length;
  const consensusConfidence = clamp(Math.round(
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
      value: fadeTier === "none" ? `sem cl\xEDmax (run ${run}, corpo ${formatNum(bodyPct3 * 100, 0)}%, range ${formatNum(rangeRel, 2)}x, RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : "N/D"})` : `${fadeTier.toUpperCase()} \u2192 ${fadeDirection} (${fadeReasons.join("; ")})`
    },
    {
      label: "Features de exaust\xE3o",
      value: `run ${run} | corpo ${formatNum(bodyPct3 * 100, 0)}% | rangeRel ${formatNum(rangeRel, 2)} | RSI14 ${rsi14 !== null ? formatNum(rsi14, 1) : "N/D"} | RSI7 ${rsi7 !== null ? formatNum(rsi7, 1) : "N/D"} | dev20 ${formatNum(dev20, 2)} | pos10 ${formatNum(pos10, 2)} | chg5 ${formatNum(chg5, 2)}`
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

// src/lib/engine/nextCandle.ts
function avg2(values) {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function bodyPct2(c) {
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
  const dominance = clamp(bodyPct2(c) * 1.2 + (c.range > 0 ? Math.max(c.upperWick, c.lowerWick) / c.range * -0.1 : 0), 0, 1);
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
function isDoji2(c) {
  return c.range > 0 && bodyPct2(c) <= 0.15 && Math.abs(upperPct2(c) - lowerPct2(c)) < 0.2;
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
    bodyPct: bodyPct2(c),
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
  const lastBody = bodyPct2(last);
  const prevBody = prev ? bodyPct2(prev) : 0;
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
  if (isDoji2(last)) {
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
    const smallMid = prev.range > 0 && bodyPct2(prev) <= 0.35;
    const strongFirstBear = isBear2(prev2) && prev2.range > 0 && bodyPct2(prev2) >= 0.45;
    const strongFirstBull = isBull2(prev2) && prev2.range > 0 && bodyPct2(prev2) >= 0.45;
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
    if (isBull2(prev2) && isBull2(prev) && isBull2(last) && prev.close > prev2.close && last.close > prev.close && bodyPct2(prev2) >= 0.45 && prevBody >= 0.45 && lastBody >= 0.45 && lastUp <= 0.3) {
      hits.push({
        name: "Tr\xEAs Soldados Brancos (continua\xE7\xE3o de alta)",
        direction: "CALL",
        score: 1.35,
        confirmation: "Pr\xF3ximo candle manter fechamento acima da m\xE9dia dos corpos.",
        invalidation: "Candle de revers\xE3o (engolfo de baixa) ou fechamento abaixo da m\xEDnima do \xFAltimo.",
        why: "Sequ\xEAncia de 3 candles verdes fortes com fechamentos ascendentes e pouco pavio superior."
      });
    }
    if (isBear2(prev2) && isBear2(prev) && isBear2(last) && prev.close < prev2.close && last.close < prev.close && bodyPct2(prev2) >= 0.45 && prevBody >= 0.45 && lastBody >= 0.45 && lastLow <= 0.3) {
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
  const lastBody = bodyPct2(last);
  const lastUp = upperPct2(last);
  const lastLow = lowerPct2(last);
  const prevBody = prev ? bodyPct2(prev) : 0;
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
  const avgRange5 = avg2(last5.map((c) => c.range));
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
  const avgRangeTypical = Math.max(avg2(last5.map((c) => c.range)), 1e-4);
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
  const closedAvgRange = Math.max(avg2(closedTail.map((c) => c.range)), 1e-4);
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
    const w = clamp(advancedStructure.score, 0, 2.5) * 0.34;
    bull += w;
    reasons.push(`Estrutura avan\xE7ada (${advancedStructure.trend}, score ${formatNum(advancedStructure.score, 2)}): vi\xE9s de alta \u2014${advancedStructure.lastBreak ? ` ${advancedStructure.lastBreak.detail};` : ""}${advancedStructure.lastSweep ? ` ${advancedStructure.lastSweep.detail};` : ""} peso +${formatNum(w, 2)}.`);
  } else if (advancedStructure.score < -0.15) {
    const w = clamp(-advancedStructure.score, 0, 2.5) * 0.34;
    bear += w;
    reasons.push(`Estrutura avan\xE7ada (${advancedStructure.trend}, score ${formatNum(advancedStructure.score, 2)}): vi\xE9s de baixa \u2014${advancedStructure.lastBreak ? ` ${advancedStructure.lastBreak.detail};` : ""}${advancedStructure.lastSweep ? ` ${advancedStructure.lastSweep.detail};` : ""} peso +${formatNum(w, 2)}.`);
  }
  for (const ev of advancedStructure.evidences) evidences.push(ev);
  const divergences = analyzeDivergences(candles);
  if (divergences.score > 0.12) {
    bull += clamp(divergences.score, 0, 1.8) * 0.5;
    for (const r of divergences.reasons) reasons.push(r);
  } else if (divergences.score < -0.12) {
    bear += clamp(-divergences.score, 0, 1.8) * 0.5;
    for (const r of divergences.reasons) reasons.push(r);
  }
  for (const ev of divergences.evidences) evidences.push(ev);
  if (zoneSignal) {
    const zScore = Math.max(1.5, zoneSignal.score ?? 1.5);
    if (zoneSignal.direction === "CALL") bull += zScore;
    else bear += zScore;
    patternScoreByDir[zoneSignal.direction] = Math.max(patternScoreByDir[zoneSignal.direction], zScore + 0.3);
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
    const w = clamp(0.28 + fig.strength * 0.3, 0.28, 0.58);
    bull += w;
    reasons.push(`Figura gr\xE1fica: ${fig.name} confirmada (${fig.direction}) \u2014 ${fig.description}`);
    evidences.push({ label: `Figura gr\xE1fica: ${fig.name}`, value: `${fig.direction} confirmada (for\xE7a ${formatNum(fig.strength, 2)}, peso +${formatNum(w, 2)})` });
  }
  for (const fig of figureBearConfirmed) {
    const w = clamp(0.28 + fig.strength * 0.3, 0.28, 0.58);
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
    const b = bodyPct2(c);
    if (b <= 0.15) return true;
    return b <= 0.28 && upperPct2(c) >= 0.22 && lowerPct2(c) >= 0.22;
  };
  const last3Indecision = last3.length >= 3 && last3.every((c) => isIndecisionCandle(c) && bodyPct2(c) <= 0.28);
  const noBodyLast3 = last3.length >= 3 && last3.every((c) => bodyPct2(c) <= 0.24);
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
  confidence = clamp(confidence, 15, 88);
  if (stagnation || chopBlocked || insideBarWait) confidence = Math.min(confidence, 50);
  if (volatileMixedWait) confidence = Math.min(confidence, 45);
  if (direction === "WAIT") confidence = Math.min(confidence, 55);
  const triggerConfirmed = direction !== "WAIT" && !qualityLow && !stagnation && confidence >= 55 && diff >= 0.85;
  if (!triggerConfirmed && direction !== "WAIT") {
    reasons.push(`Vi\xE9s ${direction} detectado, mas sem gatilho confirmado (filtro de qualidade) \u2014 aguardar.`);
    direction = "WAIT";
  }
  let bullProb = 50 + (bull - bear) * 6.2;
  bullProb = clamp(bullProb, 10, 90);
  const indecision = stagnation ? 26 : lastBody < 0.2 ? 12 : lastBody < 0.35 ? 7 : 4;
  const neutralProbRaw = clamp(indecision + (direction === "WAIT" ? 10 : 0) + (alternations >= 4 ? 5 : 0), 4, 46);
  const rem = 100 - neutralProbRaw;
  bullProb = clamp(bullProb / 100 * rem, 4, 96);
  let bearProb = clamp(rem - bullProb, 4, 96);
  const sumP = bullProb + bearProb + neutralProbRaw;
  const nBull = bullProb / sumP * 100;
  const nBear = bearProb / sumP * 100;
  const nNeutral = neutralProbRaw / sumP * 100;
  const baseDir = direction !== "WAIT" ? direction : bias !== "WAIT" ? bias : "WAIT";
  const projectedColor = direction === "CALL" ? "green" : direction === "PUT" ? "red" : "doji";
  const magnitude = momentumLabel(confidence);
  const uncertainty = clamp(
    5 + (alternations >= 4 ? 6 : alternations >= 3 ? 3 : 0) + (contradiction > 0.75 ? 4 : 0) + (formingProvisional ? 6 : 0) + (qualityLow ? 5 : 0) + (efficiency < 0.35 ? 4 : 0) + (stagnation ? 6 : 0),
    4,
    18
  );
  const confidenceRange = { min: clamp(confidence - uncertainty, 5, 95), max: clamp(confidence + uncertainty, 5, 99) };
  const lastClose = last.close;
  const directionSign = baseDir === "CALL" ? 1 : baseDir === "PUT" ? -1 : 0;
  const move = projRangeOf(last5) * (0.35 + dominance * 0.45) * directionSign;
  const projectedClose = clamp(lastClose + move, 0, 1);
  const projectedOpen = lastClose;
  const projRange = projRangeOf(last5);
  const wickExtraUp = projRange * (baseDir === "PUT" ? 0.28 : 0.18);
  const wickExtraDn = projRange * (baseDir === "CALL" ? 0.28 : 0.18);
  const projectedHigh = clamp(Math.max(projectedOpen, projectedClose) + wickExtraUp, 0, 1);
  const projectedLow = clamp(Math.min(projectedOpen, projectedClose) - wickExtraDn, 0, 1);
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
  const signalLabel = direction === "CALL" ? "COMPRA (ALTA)" : direction === "PUT" ? "VENDA (BAIXA)" : "AGUARDAR";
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
    signalLabel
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
    target: clamp(refClose + projRange * (0.4 + dominance * 0.4), 0, 1),
    description: bias === "CALL" ? "Continuidade compradora: pr\xF3ximo candle expande acima da m\xE1xima de refer\xEAncia com corpo verde." : "Corre\xE7\xE3o/revers\xE3o compradora: rejei\xE7\xE3o da m\xEDnima e recupera\xE7\xE3o acima da refer\xEAncia.",
    confirmation: `Fechamento acima de ${formatNum(refHigh, 5)} com corpo comprador.`,
    invalidation: `Perda de ${formatNum(refLow, 5)} ou pavio superior forte com fechamento fraco.`
  };
  const bearScenario = {
    probability: Number(nBear.toFixed(1)),
    heuristicScore: Number(nBear.toFixed(1)),
    target: clamp(refClose - projRange * (0.4 + dominance * 0.4), 0, 1),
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
    biasConfidence: clamp(Math.round(38 + diff * 9 + dominance * 26), 15, 92),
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
    dataQuality: clamp(Math.round(Math.min(candles.length, 80) / 80 * 100), 25, 100),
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
    const avgR = avg2(cs.map((c) => c.range));
    return atrLast ?? avgR ?? last.range;
  }
}
function buildNextCandles(params) {
  const out = [];
  const { baseClose, baseRange, direction, confidence, bullProb, bearProb, slope } = params;
  for (let i = 1; i <= 3; i++) {
    const decay = i === 1 ? 1 : i === 2 ? 0.78 : 0.62;
    const localConf = clamp(Math.round(confidence * decay - (i - 1) * 4), 20, 95);
    let dir = direction;
    if (i > 1) {
      const gap = Math.abs(bullProb - bearProb);
      if (gap < 8) dir = "WAIT";
      else if (direction === "WAIT") dir = bullProb > bearProb ? "CALL" : "PUT";
      else dir = direction;
      if (i === 3 && Math.abs(slope) < baseRange * 0.01 && localConf < 55) dir = "WAIT";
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
    pNeutral = clamp(pNeutral + uncertaintyBoost + (isChoppy ? 4 : 0) + (contradiction > 0.72 ? 3 : 0) + (efficiency < 0.2 ? 4 : 0), 5, 60);
    const rem = 100 - pNeutral;
    const bullShare = pBull + pBear > 0 ? pBull / (pBull + pBear) : 0.5;
    pBull = clamp(rem * bullShare, 5, 90);
    pBear = clamp(rem - pBull, 5, 90);
    const sum2 = pBull + pBear + pNeutral;
    pBull = pBull / sum2 * 100;
    pBear = pBear / sum2 * 100;
    pNeutral = pNeutral / sum2 * 100;
    let dir = direction;
    const top = Math.max(pBull, pBear, pNeutral);
    const gap = Math.abs(pBull - pBear);
    if (pNeutral === top || gap < (h <= 2 ? 6 : 10)) dir = "WAIT";
    else dir = pBull > pBear ? "CALL" : "PUT";
    const conf = clamp(Math.round(confidence * decay - (isChoppy ? 8 : 0) - (macroConflict ? 4 : 0) - (contradiction > 0.72 ? 4 : 0)), 15, 95);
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

// src/__test_candle_encyclopedia__.ts
var fails = 0;
function check(name, cond, detail = "") {
  if (!cond) fails++;
  console.log(`${cond ? "PASS" : "FAIL"} | ${name}${detail ? ` | ${detail}` : ""}`);
}
function mk(i, open, close, high, low, forming = false) {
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
    possiblyForming: forming
  };
}
function fromOHLC(rows, formingLast = false) {
  return rows.map(([o, c, h, l], i) => mk(i, o, c, h, l, formingLast && i === rows.length - 1));
}
function has(matches, id, dir) {
  return matches.some((m) => m.id === id && (!dir || m.direction === dir));
}
check("Cat\xE1logo tem >= 100 padr\xF5es", CANDLE_CATALOG_SIZE >= 100, `total=${CANDLE_CATALOG_SIZE}`);
var ids = new Set(CANDLE_PATTERN_CATALOG.map((p) => p.id));
check("IDs do cat\xE1logo s\xE3o \xFAnicos", ids.size === CANDLE_PATTERN_CATALOG.length, `\xFAnicos=${ids.size}`);
check(
  "Todo padr\xE3o tem nome PT, dire\xE7\xE3o v\xE1lida, categoria, candles e descri\xE7\xE3o",
  CANDLE_PATTERN_CATALOG.every((p) => p.name && p.namePt && ["CALL", "PUT", "WAIT"].includes(p.direction) && p.candleCount >= 1 && p.description.length > 15 && ["A", "B", "C"].includes(p.tier))
);
var dirs = { CALL: 0, PUT: 0, WAIT: 0 };
for (const p of CANDLE_PATTERN_CATALOG) dirs[p.direction]++;
check("Cat\xE1logo cobre CALL, PUT e WAIT", dirs.CALL >= 40 && dirs.PUT >= 40 && dirs.WAIT >= 5, JSON.stringify(dirs));
{
  const src = fs.readFileSync("src/lib/engine/candleEncyclopedia.ts", "utf8");
  const detectorIds = new Set([...src.matchAll(/add\('([a-z0-9_]+)'/g)].map((m) => m[1]));
  const catalogIds = CANDLE_PATTERN_CATALOG.map((p) => p.id);
  const semDetector = catalogIds.filter((id) => !detectorIds.has(id));
  const semCatalogo = [...detectorIds].filter((id) => !catalogIds.includes(id));
  check(
    "Cada padr\xE3o do cat\xE1logo tem detector (101/101)",
    detectorIds.size === CANDLE_CATALOG_SIZE && semDetector.length === 0 && semCatalogo.length === 0,
    `detectores=${detectorIds.size} cat\xE1logo=${catalogIds.length} semDetector=${semDetector.join(",") || "nenhum"} semCat\xE1logo=${semCatalogo.join(",") || "nenhum"}`
  );
}
{
  const c = fromOHLC([[0.52, 0.5, 0.525, 0.495], [0.495, 0.535, 0.54, 0.49]]);
  const m = detectEncyclopediaPatterns(c);
  check("Bullish Engulfing detectado (CALL)", has(m, "bullish_engulfing", "CALL"), summarizeEncyclopediaMatches(m, 3));
}
{
  const c = fromOHLC([[0.5, 0.52, 0.525, 0.495], [0.525, 0.485, 0.53, 0.48]]);
  const m = detectEncyclopediaPatterns(c);
  check("Bearish Engulfing detectado (PUT)", has(m, "bearish_engulfing", "PUT"), summarizeEncyclopediaMatches(m, 3));
}
{
  const downtrend = Array.from({ length: 4 }, (_, i) => mk(i, 0.5 - i * 0.01, 0.492 - i * 0.01, 0.502 - i * 0.01, 0.488 - i * 0.01));
  downtrend.push(mk(4, 0.45, 0.452, 0.454, 0.42));
  const m = detectEncyclopediaPatterns(downtrend);
  check("Hammer detectado ap\xF3s queda (CALL)", has(m, "hammer", "CALL"), summarizeEncyclopediaMatches(m, 3));
  const mZone = detectEncyclopediaPatterns(downtrend, { inDemandZone: true, trendDown: true });
  const hammerZone = mZone.find((x) => x.id === "hammer");
  check("Hammer em zona de demanda recebe r\xF3tulo de localiza\xE7\xE3o", !!hammerZone && /Zona de Demand/.test(hammerZone.triggerLabel), hammerZone?.triggerLabel);
}
{
  const uptrend = Array.from({ length: 4 }, (_, i) => mk(i, 0.6 + i * 0.01, 0.612 + i * 0.01, 0.614 + i * 0.01, 0.598 + i * 0.01));
  uptrend.push(mk(4, 0.7, 0.698, 0.735, 0.696));
  const m = detectEncyclopediaPatterns(uptrend);
  check("Shooting Star detectado ap\xF3s alta (PUT)", has(m, "shooting_star", "PUT"), summarizeEncyclopediaMatches(m, 3));
}
{
  const c = fromOHLC([[0.5, 0.5, 0.515, 0.485]]);
  const m = detectEncyclopediaPatterns(c);
  check("Doji detectado como indecis\xE3o (WAIT)", has(m, "doji", "WAIT"), summarizeEncyclopediaMatches(m, 3));
}
{
  const bull = fromOHLC([[0.4, 0.42, 0.423, 0.398], [0.415, 0.44, 0.443, 0.413], [0.435, 0.46, 0.463, 0.433]]);
  const mb = detectEncyclopediaPatterns(bull);
  check("Three White Soldiers detectado (CALL)", has(mb, "three_white_soldiers", "CALL"), summarizeEncyclopediaMatches(mb, 3));
  const bear = fromOHLC([[0.6, 0.58, 0.602, 0.577], [0.585, 0.56, 0.587, 0.557], [0.565, 0.54, 0.567, 0.537]]);
  const ms = detectEncyclopediaPatterns(bear);
  check("Three Black Crows detectado (PUT)", has(ms, "three_black_crows", "PUT"), summarizeEncyclopediaMatches(ms, 3));
}
{
  const ms = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.478, 0.477, 0.482, 0.472], [0.48, 0.515, 0.52, 0.478]]));
  check("Morning Star detectada (CALL)", has(ms, "morning_star", "CALL"), summarizeEncyclopediaMatches(ms, 3));
  const es = detectEncyclopediaPatterns(fromOHLC([[0.48, 0.52, 0.525, 0.475], [0.522, 0.523, 0.528, 0.518], [0.52, 0.485, 0.522, 0.48]]));
  check("Evening Star detectada (PUT)", has(es, "evening_star", "PUT"), summarizeEncyclopediaMatches(es, 3));
}
{
  const p = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.47, 0.505, 0.51, 0.468]]));
  check("Piercing Line detectada (CALL)", has(p, "piercing_line", "CALL"), summarizeEncyclopediaMatches(p, 3));
  const d = detectEncyclopediaPatterns(fromOHLC([[0.48, 0.52, 0.525, 0.475], [0.53, 0.495, 0.532, 0.49]]));
  check("Dark Cloud Cover detectado (PUT)", has(d, "dark_cloud_cover", "PUT"), summarizeEncyclopediaMatches(d, 3));
}
{
  const h = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.49, 0.5, 0.505, 0.485]]));
  check("Bullish Harami detectado como provis\xF3rio (aguarda confirma\xE7\xE3o)", has(h, "bullish_harami", "CALL") && h.find((x) => x.id === "bullish_harami")?.confirmed === false, summarizeEncyclopediaMatches(h, 3));
  const ib = detectEncyclopediaPatterns(fromOHLC([[0.5, 0.52, 0.53, 0.49], [0.505, 0.515, 0.525, 0.495]]));
  check("Inside Bar detectado (WAIT)", has(ib, "inside_bar", "WAIT") && ib.find((x) => x.id === "inside_bar")?.triggerLabel, summarizeEncyclopediaMatches(ib, 3));
}
{
  const tw = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.49, 0.525, 0.48], [0.49, 0.51, 0.515, 0.481]]));
  check("Tweezer Bottom detectado (CALL)", has(tw, "tweezer_bottom", "CALL"), summarizeEncyclopediaMatches(tw, 3));
}
{
  const rtm = detectEncyclopediaPatterns(fromOHLC([
    [0.4, 0.46, 0.465, 0.398],
    [0.455, 0.445, 0.462, 0.438],
    [0.445, 0.452, 0.459, 0.438],
    [0.452, 0.447, 0.458, 0.44],
    [0.447, 0.47, 0.474, 0.445]
  ]));
  check("Rising Three Methods detectado (CALL)", has(rtm, "rising_three_methods", "CALL"), summarizeEncyclopediaMatches(rtm, 4));
}
{
  const ladder = detectEncyclopediaPatterns(fromOHLC([
    [0.52, 0.49, 0.522, 0.488],
    [0.49, 0.46, 0.492, 0.458],
    [0.46, 0.43, 0.462, 0.428],
    [0.43, 0.4, 0.445, 0.395],
    [0.405, 0.435, 0.44, 0.4]
  ]));
  check("Ladder Bottom detectado (CALL)", has(ladder, "ladder_bottom", "CALL"), summarizeEncyclopediaMatches(ladder, 4));
}
{
  const hk = detectEncyclopediaPatterns(fromOHLC([
    [0.5, 0.505, 0.52, 0.48],
    [0.5, 0.5, 0.51, 0.49],
    [0.49, 0.485, 0.495, 0.47],
    [0.485, 0.515, 0.518, 0.483]
  ]));
  check("Hikkake de alta detectado (CALL)", has(hk, "hikkake_bull", "CALL"), summarizeEncyclopediaMatches(hk, 4));
}
{
  const island = detectEncyclopediaPatterns(fromOHLC([
    [0.52, 0.48, 0.53, 0.495],
    [0.48, 0.47, 0.49, 0.46],
    [0.465, 0.475, 0.482, 0.46],
    [0.49, 0.51, 0.515, 0.486]
  ]));
  check("Ilha de revers\xE3o de alta detectada (CALL)", has(island, "island_reversal_bull", "CALL"), summarizeEncyclopediaMatches(island, 4));
}
{
  const gap = detectEncyclopediaPatterns(fromOHLC([[0.4, 0.42, 0.425, 0.398], [0.43, 0.45, 0.455, 0.428]]));
  check("Rising Window (gap de alta) detectado (CALL)", has(gap, "rising_window", "CALL"), summarizeEncyclopediaMatches(gap, 3));
}
{
  const ab = detectEncyclopediaPatterns(fromOHLC([
    [0.4, 0.44, 0.445, 0.398],
    [0.435, 0.46, 0.468, 0.433],
    [0.455, 0.468, 0.485, 0.452]
  ]));
  check("Advance Block detectado (PUT)", has(ab, "advance_block", "PUT"), summarizeEncyclopediaMatches(ab, 3));
}
{
  const ss = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.48, 0.5, 0.505, 0.476], [0.5, 0.48, 0.502, 0.475]]));
  check("Stick Sandwich detectado (CALL)", has(ss, "stick_sandwich", "CALL"), summarizeEncyclopediaMatches(ss, 3));
}
{
  const ti = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.48, 0.525, 0.475], [0.485, 0.5, 0.505, 0.48], [0.5, 0.525, 0.53, 0.498]]));
  check("Three Inside Up detectado (CALL)", has(ti, "three_inside_up", "CALL"), summarizeEncyclopediaMatches(ti, 3));
}
{
  const engulfForming = detectEncyclopediaPatterns(fromOHLC([[0.52, 0.5, 0.525, 0.495], [0.495, 0.535, 0.54, 0.49]], true));
  const m = engulfForming.find((x) => x.id === "bullish_engulfing");
  check("Candle em forma\xE7\xE3o marca padr\xE3o como n\xE3o confirmado", !!m && m.confirmed === false, m ? `confirmed=${m.confirmed}` : "n\xE3o detectado");
}
{
  const series = Array.from({ length: 20 }, (_, i) => mk(i, 0.4 + i * 2e-3, 0.398 + i * 2e-3, 0.404 + i * 2e-3, 0.396 + i * 2e-3));
  series.push(mk(20, 0.44, 0.46, 0.465, 0.438));
  series.push(mk(21, 0.455, 0.45, 0.462, 0.445));
  series.push(mk(22, 0.448, 0.465, 0.47, 0.446));
  const r = analyzeNextCandle(series, { qualityScore: 85, timeframe: "M1" });
  const p = r.projection;
  check("Proje\xE7\xE3o exp\xF5e encyclopediaPatterns", Array.isArray(p.encyclopediaPatterns) && p.encyclopediaPatterns.length > 0, `n=${p.encyclopediaPatterns?.length}`);
  check("Proje\xE7\xE3o exp\xF5e advancedStructure/divergences/ensemble", !!p.advancedStructure && !!p.divergences && !!p.ensemble);
  check("Ensemble exp\xF5e estrat\xE9gias votadas", Array.isArray(p.ensemble?.strategies) && p.ensemble.strategies.length >= 8, `n=${p.ensemble?.strategies.length}`);
  check("Evid\xEAncias incluem ensemble e estrutura avan\xE7ada", r.result.evidences.some((e) => /Ensemble multiestratégia/.test(e.label)) && r.result.evidences.some((e) => /Estrutura avançada/.test(e.label)));
}
if (fails > 0) {
  console.log(`
FAILURES: ${fails}`);
  process.exit(1);
} else {
  console.log("\nALL CANDLE ENCYCLOPEDIA TESTS PASSED");
}
