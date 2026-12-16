export const difficulties = [
  { id: 'starter', title: '启蒙', description: '先熟悉走法，适合刚开始学棋。', depth: 1, quiescence: 0, timeMs: 80, nodes: 2_000 },
  { id: 'starter-plus', title: '启蒙加强', description: '熟悉走法后，试着留意对手能马上吃哪颗棋子。', depth: 1, quiescence: 1, timeMs: 150, nodes: 8_000 },
  { id: 'easy', title: '入门', description: '轻松练习走棋，留意吃子和保护。', depth: 2, quiescence: 0, timeMs: 220, nodes: 18_000 },
  { id: 'easy-plus', title: '入门加强', description: '吃子后多看一步，试着判断交换划不划算。', depth: 2, quiescence: 2, timeMs: 350, nodes: 35_000 },
  { id: 'intermediate', title: '攻防练习', description: '提前想好应对，练习短战术和保护棋子。', depth: 3, quiescence: 2, timeMs: 550, nodes: 75_000 },
  { id: 'medium', title: '进阶', description: '会推演连续交换，注意进攻和防守。', depth: 4, quiescence: 4, timeMs: 800, nodes: 140_000 },
  { id: 'medium-plus', title: '进阶加强', description: '多推演一轮攻防，留意对手的反击。', depth: 5, quiescence: 5, timeMs: 1_250, nodes: 260_000 },
  { id: 'hard', title: '挑战', description: '想得更远，认真寻找战术与将杀。', depth: 6, quiescence: 6, timeMs: 1_800, nodes: 450_000 },
  { id: 'hard-plus', title: '挑战加强', description: '多算一步应将，每步最多约 2.4 秒。', depth: 7, quiescence: 6, timeMs: 2400, nodes: 650_000, extensions: 1 },
  { id: 'expert', title: '高手', description: '寻找连续将军的机会，每步最多约 3.2 秒。', depth: 8, quiescence: 6, timeMs: 3200, nodes: 900_000, extensions: 2 },
  { id: 'expert-plus', title: '高手加强', description: '推演更长的攻防，每步最多约 4.5 秒。', depth: 9, quiescence: 6, timeMs: 4500, nodes: 1_300_000, extensions: 3 },
  { id: 'master', title: '巅峰', description: '深入寻找连将和杀棋，每步最多约 6 秒。', depth: 10, quiescence: 6, timeMs: 6000, nodes: 1_800_000, extensions: 4 },
] as const;
export type Difficulty = typeof difficulties[number]['id'];
export const defaultDifficulty: Difficulty = 'easy';
export const parseDifficulty = (value: unknown): Difficulty => difficulties.some(item => item.id === value) ? value as Difficulty : defaultDifficulty;
