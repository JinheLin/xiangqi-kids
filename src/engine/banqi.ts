import { initialBoard, opposite } from './xiangqi';
import type { PieceType, Side } from './xiangqi';

export type Token = { side: Side; type: PieceType };
export type Cell = Token | 'hidden' | null;
export type Action = { kind: 'flip'; to: number } | { kind: 'move'; from: number; to: number };
export interface Position {
  cells: readonly Cell[];
  turn: Side | null;
  first: Side | null;
  remaining: Record<Side, number>;
  quiet: number;
  last?: Action;
  captured?: Token;
}
export type Result = { winner: Side; reason: 'empty' | 'blocked' } | { winner: null; reason: 'repetition' | 'quiet' };

export function start(): Position {
  return { cells: Array<Cell>(32).fill('hidden'), turn: null, first: null, remaining: { red: 16, black: 16 }, quiet: 0 };
}

// Keep identities separate from the public position, even after undoing a flip.
export function deal(random = Math.random): Token[] {
  const deck = initialBoard().map(({ type, side }) => ({ type, side }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const rank: Record<PieceType, number> = { general: 7, advisor: 6, elephant: 5, rook: 4, horse: 3, cannon: 2, pawn: 1 };
const inside = (i: number) => Number.isInteger(i) && i >= 0 && i < 32;
const x = (i: number) => i % 8;
const y = (i: number) => Math.floor(i / 8);
const distance = (a: number, b: number) => Math.abs(x(a) - x(b)) + Math.abs(y(a) - y(b));

export function moveError(cells: readonly Cell[], turn: Side | null, from: number, to: number): string | null {
  if (!inside(from) || !inside(to)) return '只能在棋盘里走。';
  const piece = cells[from], target = cells[to];
  if (!piece || piece === 'hidden' || piece.side !== turn) return '先选一枚自己翻开的棋子。';
  if (target === 'hidden') return '暗子不能吃。再点一下选中的棋子取消选择，就可以翻棋了。';
  if (target?.side === turn) return '不能吃自己的棋子。';
  if (target && piece.type === 'cannon') {
    if (x(from) !== x(to) && y(from) !== y(to)) return '炮只能横着或竖着跳吃。';
    const step = Math.sign(to - from) * (x(from) === x(to) ? 8 : 1);
    let screens = 0;
    for (let i = from + step; i !== to; i += step) if (cells[i]) screens++;
    return screens === 1 ? null : '炮吃子时，中间要正好隔一枚棋子，暗子也行。';
  }
  if (distance(from, to) !== 1) return '翻棋只能向上、下、左、右走一格。';
  if (!target) return null;
  if (piece.type === 'general' && target.type === 'pawn') return '帅和将怕小兵，不能吃兵或卒。';
  if (piece.type === 'pawn' && target.type === 'general') return null;
  return rank[piece.type] >= rank[target.type] ? null : '这枚棋子比你大。试试吃同级或更小的棋子吧。';
}

type Move = Extract<Action, { kind: 'move' }>;
function moves(cells: readonly Cell[], turn: Side): Move[] {
  const list: Move[] = [];
  cells.forEach((piece, from) => {
    if (!piece || piece === 'hidden' || piece.side !== turn) return;
    for (let to = 0; to < 32; to++) {
      if (moveError(cells, turn, from, to) === null) list.push({ kind: 'move', from, to });
    }
  });
  return list;
}

function moveCells(cells: readonly Cell[], { from, to }: Move) {
  const next = cells.slice();
  next[to] = cells[from];
  next[from] = null;
  return next;
}

export function advance(p: Position, action: Action, deck: readonly Token[]): Position {
  const { to } = action;
  if (action.kind === 'flip') {
    if (!inside(to) || p.cells[to] !== 'hidden' || !deck[to]) throw new Error('这里没有暗子。');
    const cells = p.cells.slice();
    cells[to] = deck[to];
    const first = p.first ?? deck[to].side;
    return { cells, first, turn: opposite(p.turn ?? first), remaining: p.remaining, quiet: 0, last: action };
  }
  const error = moveError(p.cells, p.turn, action.from, to);
  if (error || !p.turn) throw new Error(error || '先翻棋定颜色。');
  const target = p.cells[to];
  const captured = target && target !== 'hidden' ? target : undefined;
  const remaining = { ...p.remaining };
  if (captured) remaining[captured.side]--;
  return { cells: moveCells(p.cells, action), first: p.first, turn: opposite(p.turn), remaining,
    quiet: captured ? 0 : p.quiet + 1, last: action, captured };
}

function key(p: Position) {
  return p.turn + p.cells.map(cell => !cell ? '.' : cell === 'hidden' ? '?' : cell.side[0] + rank[cell.type]).join('');
}

export function outcome(history: readonly Position[]): Result | null {
  const p = history.at(-1)!;
  if (!p.turn) return null;
  if (!p.remaining[p.turn]) return { winner: opposite(p.turn), reason: 'empty' };
  if (!p.cells.includes('hidden') && !moves(p.cells, p.turn).length) return { winner: opposite(p.turn), reason: 'blocked' };
  if (p.quiet >= 60) return { winner: null, reason: 'quiet' };
  const current = key(p);
  if (history.slice(-p.quiet - 1).filter(frame => key(frame) === current).length >= 3) return { winner: null, reason: 'repetition' };
  return null;
}

// Only visible information is available here. Compare captures against the
// opponent's best immediate reply, or uncover a square away from enemy pieces.
const value = (cell: Cell) => cell && cell !== 'hidden' ? (cell.type === 'cannon' ? 5 : rank[cell.type]) : 0;
export function recommend(p: Position, random = Math.random): Action | undefined {
  const { cells, turn } = p;
  let best = -Infinity, choice: Action | undefined;
  function consider(action: Action, score: number) {
    score += random() * 0.05;
    if (score > best) { choice = action; best = score; }
  }
  const enemies = cells.flatMap((cell, i) => cell && cell !== 'hidden' && cell.side !== turn ? [i] : []);
  const danger = (list: Move[], board: readonly Cell[]) => list.reduce((max, m) => Math.max(max, value(board[m.to])), 0);
  const risk = turn ? danger(moves(cells, opposite(turn)), cells) : 0;
  cells.forEach((cell, to) => {
    if (cell === 'hidden') consider({ kind: 'flip', to }, 0.6 - risk - enemies.filter(i => distance(i, to) === 1).length * 0.1);
  });
  if (!turn) return choice;
  for (const move of moves(cells, turn)) {
    const next = moveCells(cells, move);
    const replies = moves(next, opposite(turn));
    if ((cells[move.to] && p.remaining[opposite(turn)] === 1) || (!next.includes('hidden') && !replies.length)) return move;
    const nearest = (square: number) => Math.min(12, ...enemies.map(i => distance(i, square)));
    const approach = (nearest(move.from) - nearest(move.to)) * 0.1;
    consider(move, value(cells[move.to]) - danger(replies, next) + approach);
  }
  return choice;
}
