/**
 * CATÁLOGO DE PADRÕES DE CANDLE — NEXUS TRADER
 *
 * Inventário canônico (referências clássicas de Steve Nison, Thomas Bulkowski,
 * Gregory Morris e Al Brooks) usado pela enciclopédia de padrões. Cada padrão
 * tem direção esperada, categoria, número de candles, tier de confiabilidade
 * histórico-literário (A/B/C — heurístico, NÃO probabilidade medida) e descrição.
 *
 * Este catálogo é 100% offline e determinístico. A detecção fica em
 * `candleEncyclopedia.ts`; o tier é apenas orientação de peso, não promessa de acerto.
 */

export type EncyclopediaCategory =
  | 'reversal_bullish'
  | 'reversal_bearish'
  | 'continuation_bullish'
  | 'continuation_bearish'
  | 'indecision'
  | 'gap'

export interface PatternCatalogEntry {
  id: string
  /** Nome canônico em inglês (também usado como chave de detecção). */
  name: string
  /** Nome em português para exibição/relatório. */
  namePt: string
  direction: 'CALL' | 'PUT' | 'WAIT'
  category: EncyclopediaCategory
  candleCount: number
  tier: 'A' | 'B' | 'C'
  description: string
}

export const CANDLE_PATTERN_CATALOG: PatternCatalogEntry[] = [
  // ───────────────────────── 1 candle — reversão / indecisão ─────────────────────────
  { id: 'hammer', name: 'Hammer', namePt: 'Martelo', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'A', description: 'Corpo pequeno no topo do range e pavio inferior longo (>= 2x corpo) após queda; rejeição de mínimas.' },
  { id: 'inverted_hammer', name: 'Inverted Hammer', namePt: 'Martelo Invertido', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'B', description: 'Corpo pequeno na base do range e pavio superior longo após queda; teste de altas.' },
  { id: 'hanging_man', name: 'Hanging Man', namePt: 'Enforcado (Hanging Man)', direction: 'PUT', category: 'reversal_bearish', candleCount: 1, tier: 'B', description: 'Corpo pequeno no topo e pavio inferior longo após alta; sinal de fraqueza compradora.' },
  { id: 'shooting_star', name: 'Shooting Star', namePt: 'Estrela Cadente', direction: 'PUT', category: 'reversal_bearish', candleCount: 1, tier: 'A', description: 'Corpo pequeno na base e pavio superior longo (>= 2x corpo) após alta; rejeição de máximas.' },
  { id: 'dragonfly_doji', name: 'Dragonfly Doji', namePt: 'Doji Libélula', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'B', description: 'Abertura e fechamento na máxima do range, com pavio inferior longo; rejeição de mínimas.' },
  { id: 'gravestone_doji', name: 'Gravestone Doji', namePt: 'Doji Lápide', direction: 'PUT', category: 'reversal_bearish', candleCount: 1, tier: 'B', description: 'Abertura e fechamento na mínima do range, com pavio superior longo; rejeição de máximas.' },
  { id: 'doji', name: 'Doji', namePt: 'Doji', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'B', description: 'Corpo praticamente nulo (<= 10% do range); equilíbrio entre compradores e vendedores.' },
  { id: 'long_legged_doji', name: 'Long-Legged Doji', namePt: 'Doji de Pernas Longas', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'C', description: 'Doji com pavios longos nos dois lados; volatilidade alta sem definição.' },
  { id: 'four_price_doji', name: 'Four-Price Doji', namePt: 'Doji de Quatro Preços', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'C', description: 'Abertura, máxima, mínima e fechamento praticamente iguais; liquidez/indecisão extrema.' },
  { id: 'spinning_top', name: 'Spinning Top', namePt: 'Pião (Spinning Top)', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'B', description: 'Corpo pequeno e pavios equilibrados; perda de convicção do movimento anterior.' },
  { id: 'high_wave', name: 'High-Wave Candle', namePt: 'Candle de Alta Volatilidade', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'C', description: 'Range muito amplo, corpo pequeno e pavios longos nos dois lados; indecisão volátil.' },
  { id: 'rickshaw_man', name: 'Rickshaw Man', namePt: 'Homem Riquixá', direction: 'WAIT', category: 'indecision', candleCount: 1, tier: 'C', description: 'Doji de pernas longas com corpo no meio do range; indecisão equilibrada.' },
  { id: 'takuri', name: 'Takuri Line', namePt: 'Linha Takuri', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'C', description: 'Corpo pequeno no topo com pavio inferior muito longo (>= 3x corpo); rejeição forte de mínimas.' },
  { id: 'pin_bar_bull', name: 'Bullish Pin Bar', namePt: 'Pin Bar de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'A', description: 'Pavio inferior dominante (>= 60% do range) e fechamento na metade superior; rejeição de suporte.' },
  { id: 'pin_bar_bear', name: 'Bearish Pin Bar', namePt: 'Pin Bar de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 1, tier: 'A', description: 'Pavio superior dominante (>= 60% do range) e fechamento na metade inferior; rejeição de resistência.' },

  // ───────────────────────── 1 candle — força / continuação ─────────────────────────
  { id: 'marubozu_bull', name: 'Bullish Marubozu', namePt: 'Marubozu de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 1, tier: 'B', description: 'Corpo verde >= 90% do range, sem pavios relevantes; controle comprador total.' },
  { id: 'marubozu_bear', name: 'Bearish Marubozu', namePt: 'Marubozu de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 1, tier: 'B', description: 'Corpo vermelho >= 90% do range, sem pavios relevantes; controle vendedor total.' },
  { id: 'closing_marubozu_bull', name: 'Bullish Closing Marubozu', namePt: 'Marubozu de Fechamento de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 1, tier: 'B', description: 'Sem pavio superior, corpo >= 80% do range; fechamento na máxima.' },
  { id: 'closing_marubozu_bear', name: 'Bearish Closing Marubozu', namePt: 'Marubozu de Fechamento de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 1, tier: 'B', description: 'Sem pavio inferior, corpo >= 80% do range; fechamento na mínima.' },
  { id: 'opening_marubozu_bull', name: 'Bullish Opening Marubozu', namePt: 'Marubozu de Abertura de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 1, tier: 'C', description: 'Sem pavio inferior, corpo >= 80% do range; abertura na mínima e fechamento forte.' },
  { id: 'opening_marubozu_bear', name: 'Bearish Opening Marubozu', namePt: 'Marubozu de Abertura de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 1, tier: 'C', description: 'Sem pavio superior, corpo >= 80% do range; abertura na máxima e fechamento fraco.' },
  { id: 'belt_hold_bull', name: 'Bullish Belt Hold', namePt: 'Belt Hold de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 1, tier: 'B', description: 'Abertura na mínima e alta forte com corpo >= 70% do range após queda.' },
  { id: 'belt_hold_bear', name: 'Bearish Belt Hold', namePt: 'Belt Hold de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 1, tier: 'B', description: 'Abertura na máxima e queda forte com corpo >= 70% do range após alta.' },
  { id: 'bullish_spinning_top', name: 'Bullish Spinning Top', namePt: 'Pião de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 1, tier: 'C', description: 'Corpo pequeno verde com pavios nos dois lados em contexto de alta; pausa compradora.' },
  { id: 'bearish_spinning_top', name: 'Bearish Spinning Top', namePt: 'Pião de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 1, tier: 'C', description: 'Corpo pequeno vermelho com pavios nos dois lados em contexto de baixa; pausa vendedora.' },

  // ───────────────────────── 2 candles — reversão ─────────────────────────
  { id: 'bullish_engulfing', name: 'Bullish Engulfing', namePt: 'Engolfo de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'A', description: 'Candle verde engole totalmente o corpo do candle vermelho anterior; mudança de controle.' },
  { id: 'bearish_engulfing', name: 'Bearish Engulfing', namePt: 'Engolfo de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'A', description: 'Candle vermelho engole totalmente o corpo do candle verde anterior; mudança de controle.' },
  { id: 'bullish_harami', name: 'Bullish Harami', namePt: 'Harami de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'B', description: 'Corpo verde pequeno contido no corpo vermelho anterior; desaceleração da queda.' },
  { id: 'bearish_harami', name: 'Bearish Harami', namePt: 'Harami de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'B', description: 'Corpo vermelho pequeno contido no corpo verde anterior; desaceleração da alta.' },
  { id: 'bullish_harami_cross', name: 'Bullish Harami Cross', namePt: 'Harami Cross de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'B', description: 'Doji contido no corpo vermelho anterior; indecisão que enfraquece a queda.' },
  { id: 'bearish_harami_cross', name: 'Bearish Harami Cross', namePt: 'Harami Cross de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'B', description: 'Doji contido no corpo verde anterior; indecisão que enfraquece a alta.' },
  { id: 'piercing_line', name: 'Piercing Line', namePt: 'Linha Perfurante', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'A', description: 'Candle verde abre abaixo e fecha acima da metade do corpo vermelho anterior.' },
  { id: 'dark_cloud_cover', name: 'Dark Cloud Cover', namePt: 'Nuvem Negra', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'A', description: 'Candle vermelho abre acima e fecha abaixo da metade do corpo verde anterior.' },
  { id: 'bullish_counterattack', name: 'Bullish Counterattack Lines', namePt: 'Contra-Ataque de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'B', description: 'Candle verde fecha na altura do fechamento do vermelho anterior após gap de baixa.' },
  { id: 'bearish_counterattack', name: 'Bearish Counterattack Lines', namePt: 'Contra-Ataque de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'B', description: 'Candle vermelho fecha na altura do fechamento do verde anterior após gap de alta.' },
  { id: 'tweezer_bottom', name: 'Tweezer Bottom', namePt: 'Tweezer Bottom', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'B', description: 'Duas mínimas praticamente iguais testando suporte; rejeição dupla.' },
  { id: 'tweezer_top', name: 'Tweezer Top', namePt: 'Tweezer Top', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'B', description: 'Duas máximas praticamente iguais testando resistência; rejeição dupla.' },
  { id: 'matching_low', name: 'Matching Low', namePt: 'Fundo Igual (Matching Low)', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'C', description: 'Dois candles vermelhos com fechamentos iguais; suporte sendo defendido.' },
  { id: 'matching_high', name: 'Matching High', namePt: 'Topo Igual (Matching High)', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'C', description: 'Dois candles verdes com fechamentos iguais; resistência sendo defendida.' },
  { id: 'bullish_kicker', name: 'Bullish Kicker', namePt: 'Kicker de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'A', description: 'Gap de abertura em alta após candle vermelho, com candle verde forte; reversão abrupta.' },
  { id: 'bearish_kicker', name: 'Bearish Kicker', namePt: 'Kicker de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'A', description: 'Gap de abertura em baixa após candle verde, com candle vermelho forte; reversão abrupta.' },
  { id: 'homing_pigeon', name: 'Homing Pigeon', namePt: 'Pombo Mensageiro', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'C', description: 'Candle verde pequeno contido no corpo do vermelho anterior em tendência de baixa.' },
  { id: 'bullish_belt_hold_pair', name: 'Bullish Belt Hold Pair', namePt: 'Par Belt Hold de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'C', description: 'Sequência de rejeição com abertura na mínima e fechamento forte.' },

  // ───────────────────────── 2 candles — continuação / separação ─────────────────────────
  { id: 'bullish_separating_lines', name: 'Bullish Separating Lines', namePt: 'Linhas Separadoras de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 2, tier: 'C', description: 'Candle verde abre na abertura do vermelho anterior e fecha acima; retomada compradora.' },
  { id: 'bearish_separating_lines', name: 'Bearish Separating Lines', namePt: 'Linhas Separadoras de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 2, tier: 'C', description: 'Candle vermelho abre na abertura do verde anterior e fecha abaixo; retomada vendedora.' },
  { id: 'bullish_on_neck', name: 'Bullish On-Neck', namePt: 'On-Neck de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 2, tier: 'C', description: 'Candle verde fecha na mínima do vermelho anterior; suporte de continuação.' },
  { id: 'bearish_on_neck', name: 'Bearish On-Neck', namePt: 'On-Neck de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 2, tier: 'C', description: 'Candle vermelho fecha na máxima do verde anterior; resistência de continuação.' },
  { id: 'in_neck', name: 'In-Neck Pattern', namePt: 'Padrão In-Neck', direction: 'PUT', category: 'continuation_bearish', candleCount: 2, tier: 'C', description: 'Repique verde fecha logo acima da mínima anterior; continuação da queda.' },
  { id: 'thrusting', name: 'Thrusting Pattern', namePt: 'Padrão Thrusting', direction: 'PUT', category: 'continuation_bearish', candleCount: 2, tier: 'C', description: 'Repique verde fecha dentro do corpo vermelho anterior sem superá-lo; venda retoma.' },
  { id: 'above_the_stomach', name: 'Above the Stomach', namePt: 'Acima do Estômago', direction: 'CALL', category: 'reversal_bullish', candleCount: 2, tier: 'C', description: 'Candle verde abre abaixo e fecha acima do meio do corpo vermelho anterior.' },
  { id: 'below_the_stomach', name: 'Below the Stomach', namePt: 'Abaixo do Estômago', direction: 'PUT', category: 'reversal_bearish', candleCount: 2, tier: 'C', description: 'Candle vermelho abre acima e fecha abaixo do meio do corpo verde anterior.' },
  { id: 'inside_bar', name: 'Inside Bar', namePt: 'Inside Bar (Barra Interna)', direction: 'WAIT', category: 'indecision', candleCount: 2, tier: 'B', description: 'Range do candle atual contido no range anterior; compressão aguardando rompimento.' },
  { id: 'outside_bar', name: 'Outside Bar', namePt: 'Outside Bar (Barra Externa)', direction: 'WAIT', category: 'indecision', candleCount: 2, tier: 'C', description: 'Range atual engole o anterior; volatilidade sem direção definida.' },

  // ───────────────────────── 2-3 candles — gaps / janelas ─────────────────────────
  { id: 'rising_window', name: 'Rising Window', namePt: 'Janela de Alta (Gap)', direction: 'CALL', category: 'gap', candleCount: 2, tier: 'B', description: 'Gap de alta entre a máxima anterior e a mínima atual; janela de suporte.' },
  { id: 'falling_window', name: 'Falling Window', namePt: 'Janela de Baixa (Gap)', direction: 'PUT', category: 'gap', candleCount: 2, tier: 'B', description: 'Gap de baixa entre a mínima anterior e a máxima atual; janela de resistência.' },
  { id: 'island_reversal_bull', name: 'Bullish Island Reversal', namePt: 'Ilha de Reversão de Alta', direction: 'CALL', category: 'gap', candleCount: 2, tier: 'B', description: 'Gap de baixa seguido de ilha e gap de alta; reversão por exaustão vendedora.' },
  { id: 'island_reversal_bear', name: 'Bearish Island Reversal', namePt: 'Ilha de Reversão de Baixa', direction: 'PUT', category: 'gap', candleCount: 2, tier: 'B', description: 'Gap de alta seguido de ilha e gap de baixa; reversão por exaustão compradora.' },

  // ───────────────────────── 3 candles — reversão ─────────────────────────
  { id: 'morning_star', name: 'Morning Star', namePt: 'Estrela da Manhã', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'A', description: 'Vermelho longo + corpo pequeno + verde longo fechando acima do meio do primeiro; reversão de fundo.' },
  { id: 'morning_doji_star', name: 'Morning Doji Star', namePt: 'Estrela da Manhã Doji', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'A', description: 'Vermelho longo + Doji + verde longo; reversão de fundo com indecisão intermediária.' },
  { id: 'evening_star', name: 'Evening Star', namePt: 'Estrela da Noite', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'A', description: 'Verde longo + corpo pequeno + vermelho longo fechando abaixo do meio do primeiro; reversão de topo.' },
  { id: 'evening_doji_star', name: 'Evening Doji Star', namePt: 'Estrela da Noite Doji', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'A', description: 'Verde longo + Doji + vermelho longo; reversão de topo com indecisão intermediária.' },
  { id: 'abandoned_baby_bull', name: 'Bullish Abandoned Baby', namePt: 'Bebê Abandonado de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'A', description: 'Doji isolado por gaps após vermelho longo, seguido de verde com gap de alta; reversão rara e forte.' },
  { id: 'abandoned_baby_bear', name: 'Bearish Abandoned Baby', namePt: 'Bebê Abandonado de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'A', description: 'Doji isolado por gaps após verde longo, seguido de vermelho com gap de baixa; reversão rara e forte.' },
  { id: 'three_white_soldiers', name: 'Three White Soldiers', namePt: 'Três Soldados Brancos', direction: 'CALL', category: 'continuation_bullish', candleCount: 3, tier: 'A', description: 'Três candles verdes consecutivos com fechamentos ascendentes e aberturas dentro do corpo anterior.' },
  { id: 'three_black_crows', name: 'Three Black Crows', namePt: 'Três Corvos Negros', direction: 'PUT', category: 'continuation_bearish', candleCount: 3, tier: 'A', description: 'Três candles vermelhos consecutivos com fechamentos descendentes e aberturas dentro do corpo anterior.' },
  { id: 'three_inside_up', name: 'Three Inside Up', namePt: 'Três Dentro de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Harami de alta confirmado por terceiro candle verde que fecha acima do primeiro; reversão confirmada.' },
  { id: 'three_inside_down', name: 'Three Inside Down', namePt: 'Três Dentro de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'B', description: 'Harami de baixa confirmado por terceiro candle vermelho que fecha abaixo do primeiro.' },
  { id: 'three_outside_up', name: 'Three Outside Up', namePt: 'Três Fora de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Engolfo de alta confirmado por terceiro candle verde que fecha acima do segundo.' },
  { id: 'three_outside_down', name: 'Three Outside Down', namePt: 'Três Fora de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'B', description: 'Engolfo de baixa confirmado por terceiro candle vermelho que fecha abaixo do segundo.' },
  { id: 'bullish_tri_star', name: 'Bullish Tri-Star', namePt: 'Tri-Star de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Três Dojis consecutivos com o do meio em gap de baixa; exaustão vendedora.' },
  { id: 'bearish_tri_star', name: 'Bearish Tri-Star', namePt: 'Tri-Star de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'B', description: 'Três Dojis consecutivos com o do meio em gap de alta; exaustão compradora.' },
  { id: 'stick_sandwich', name: 'Stick Sandwich', namePt: 'Sanduíche de Bastões', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Dois candles vermelhos com fechamentos iguais e um verde entre eles; suporte duplo.' },
  { id: 'bullish_tasuki_gap', name: 'Bullish Tasuki Gap', namePt: 'Tasuki Gap de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 3, tier: 'B', description: 'Gap de alta entre dois verdes seguido de vermelho que fecha dentro do gap sem fechá-lo; continuação.' },
  { id: 'bearish_tasuki_gap', name: 'Bearish Tasuki Gap', namePt: 'Tasuki Gap de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 3, tier: 'B', description: 'Gap de baixa entre dois vermelhos seguido de verde que fecha dentro do gap sem fechá-lo; continuação.' },
  { id: 'unique_three_river_bottom', name: 'Unique Three-River Bottom', namePt: 'Fundo Único de Três Rios', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Vermelho longo + pequeno vermelho com mínima menor + verde pequeno dentro do segundo; exaustão de venda.' },
  { id: 'upside_gap_two_crows', name: 'Upside Gap Two Crows', namePt: 'Duas Corvas em Gap de Alta', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'C', description: 'Verde longo em gap + dois vermelhos pequenos com o segundo fechando abaixo do primeiro; topo.' },
  { id: 'downside_gap_two_rabbits', name: 'Downside Gap Two Rabbits', namePt: 'Duas Lebres em Gap de Baixa', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'C', description: 'Sequência de dois verdes pequenos em gap de baixa após queda; desaceleração vendedora.' },
  { id: 'hikkake_bull', name: 'Bullish Hikkake', namePt: 'Hikkake de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'B', description: 'Inside bar seguida de falso rompimento para baixo e recuperação acima da máxima interna; armadilha de venda.' },
  { id: 'hikkake_bear', name: 'Bearish Hikkake', namePt: 'Hikkake de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'B', description: 'Inside bar seguida de falso rompimento para cima e perda da mínima interna; armadilha de compra.' },
  { id: 'three_stars_in_the_south', name: 'Three Stars in the South', namePt: 'Três Estrelas no Sul', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'C', description: 'Três vermelhos com ranges decrescentes e mínimas menores; exaustão vendedora.' },
  { id: 'deliberation', name: 'Deliberation', namePt: 'Deliberação', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'C', description: 'Dois verdes fortes seguidos de verde pequeno com range menor; perda de força da alta (alerta de reversão).' },
  { id: 'upside_gap_side_by_side_white', name: 'Upside Gap Side-by-Side White Lines', namePt: 'Linhas Brancas Lado a Lado em Gap de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 3, tier: 'C', description: 'Dois verdes de tamanho similar lado a lado após gap de alta; continuação.' },
  { id: 'downside_gap_side_by_side_white', name: 'Downside Gap Side-by-Side White Lines', namePt: 'Linhas Brancas Lado a Lado em Gap de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 3, tier: 'C', description: 'Dois verdes pequenos lado a lado dentro de gap de baixa; repique fraco e continuação da queda.' },
  { id: 'advance_block', name: 'Advance Block', namePt: 'Bloco de Avanço', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'C', description: 'Três verdes com corpos cada vez menores e pavios superiores crescentes; perda de força compradora.' },

  // ───────────────────────── 3-4 candles — continuação / reversão ─────────────────────────
  { id: 'last_engulfing_bull', name: 'Last Bullish Engulfing', namePt: 'Último Engolfo de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 3, tier: 'C', description: 'Vermelho longo seguido de verde pequeno e verde maior que engole o pequeno; reversão de fundo.' },
  { id: 'last_engulfing_bear', name: 'Last Bearish Engulfing', namePt: 'Último Engolfo de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 3, tier: 'C', description: 'Verde longo seguido de vermelho pequeno e vermelho maior que engole o pequeno; reversão de topo.' },
  { id: 'bullish_three_line_strike', name: 'Bullish Three-Line Strike', namePt: 'Três Linhas de Ataque de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 4, tier: 'B', description: 'Três vermelhos consecutivos com fechamentos menores e quarto verde que engole os três; retomada compradora.' },
  { id: 'bearish_three_line_strike', name: 'Bearish Three-Line Strike', namePt: 'Três Linhas de Ataque de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 4, tier: 'B', description: 'Três verdes consecutivos com fechamentos maiores e quarto vermelho que engole os três; retomada vendedora.' },
  { id: 'tower_top', name: 'Tower Top', namePt: 'Torre de Topo', direction: 'PUT', category: 'reversal_bearish', candleCount: 4, tier: 'B', description: 'Candle verde longo + pequenos candles laterais no topo + candle vermelho longo; reversão de topo.' },
  { id: 'tower_bottom', name: 'Tower Bottom', namePt: 'Torre de Fundo', direction: 'CALL', category: 'reversal_bullish', candleCount: 4, tier: 'B', description: 'Candle vermelho longo + pequenos candles laterais no fundo + candle verde longo; reversão de fundo.' },
  { id: 'concealing_baby_swallow', name: 'Concealing Baby Swallow', namePt: 'Andorinha Bebê Oculta', direction: 'CALL', category: 'reversal_bullish', candleCount: 4, tier: 'C', description: 'Dois marubozus vermelhos seguidos de vermelho que engole o anterior e verde que fecha dentro dele; exaustão.' },

  // ───────────────────────── 5+ candles — métodos, escadas, ilhas ─────────────────────────
  { id: 'rising_three_methods', name: 'Rising Three Methods', namePt: 'Três Métodos de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 5, tier: 'B', description: 'Verde longo + três pequenos vermelhos dentro do range + verde que fecha acima do primeiro; continuação.' },
  { id: 'falling_three_methods', name: 'Falling Three Methods', namePt: 'Três Métodos de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 5, tier: 'B', description: 'Vermelho longo + três pequenos verdes dentro do range + vermelho que fecha abaixo do primeiro; continuação.' },
  { id: 'bullish_mat_hold', name: 'Bullish Mat Hold', namePt: 'Mat Hold de Alta', direction: 'CALL', category: 'continuation_bullish', candleCount: 5, tier: 'B', description: 'Verde longo + gap de alta + pequenos recuos + verde forte que supera o topo; continuação.' },
  { id: 'bearish_mat_hold', name: 'Bearish Mat Hold', namePt: 'Mat Hold de Baixa', direction: 'PUT', category: 'continuation_bearish', candleCount: 5, tier: 'B', description: 'Vermelho longo + gap de baixa + pequenos repiques + vermelho forte que rompe o fundo; continuação.' },
  { id: 'ladder_bottom', name: 'Ladder Bottom', namePt: 'Fundo em Escada', direction: 'CALL', category: 'reversal_bullish', candleCount: 5, tier: 'B', description: 'Quatro vermelhos com mínimas decrescentes + verde forte que fecha acima da abertura do anterior; reversão.' },
  { id: 'ladder_top', name: 'Ladder Top', namePt: 'Topo em Escada', direction: 'PUT', category: 'reversal_bearish', candleCount: 5, tier: 'B', description: 'Quatro verdes com máximas ascendentes + vermelho forte que fecha abaixo da abertura do anterior; reversão.' },
  { id: 'bullish_breakaway', name: 'Bullish Breakaway', namePt: 'Breakaway de Alta', direction: 'CALL', category: 'reversal_bullish', candleCount: 5, tier: 'B', description: 'Vermelho longo com gap de baixa + três pequenos candles + verde forte; reversão de fundo.' },
  { id: 'bearish_breakaway', name: 'Bearish Breakaway', namePt: 'Breakaway de Baixa', direction: 'PUT', category: 'reversal_bearish', candleCount: 5, tier: 'B', description: 'Verde longo com gap de alta + três pequenos candles + vermelho forte; reversão de topo.' },
  { id: 'dumpling_top', name: 'Dumpling Top', namePt: 'Topo Bolinho (Dumpling)', direction: 'PUT', category: 'reversal_bearish', candleCount: 7, tier: 'C', description: 'Sequência de candles pequenos formando arco no topo seguida de gap de baixa; reversão de topo.' },
  { id: 'frying_pan_bottom', name: 'Frying Pan Bottom', namePt: 'Fundo Frigideira', direction: 'CALL', category: 'reversal_bullish', candleCount: 7, tier: 'C', description: 'Sequência de candles pequenos formando arco no fundo seguida de gap de alta; reversão de fundo.' },
]

export const CANDLE_CATALOG_BY_ID: Record<string, PatternCatalogEntry> = Object.fromEntries(
  CANDLE_PATTERN_CATALOG.map((p) => [p.id, p]),
)

/** Total de padrões catalogados (exposto para auditoria/testes). */
export const CANDLE_CATALOG_SIZE = CANDLE_PATTERN_CATALOG.length
