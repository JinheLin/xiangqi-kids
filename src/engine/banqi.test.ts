import { describe, expect, it } from 'vitest';
import { advance, deal, moveError, outcome, recommend, start, variants } from './banqi';
import type { Action, Cell, Position, Token } from './banqi';
import { opposite } from './xiangqi';
import type { PieceType, Side } from './xiangqi';

const red = (type: PieceType): Token => ({ type, side: 'red' });
const black = (type: PieceType): Token => ({ type, side: 'black' });
const board = (occupied: Record<number, Cell>) => Object.assign(Array<Cell>(32).fill(null), occupied);
const move = (from: number, to: number): Action => ({ kind: 'move', from, to });
const flip = (to: number): Action => ({ kind: 'flip', to });
const pos = (cells: Cell[]): Position => ({ ...start(), cells, first: 'red', turn: 'red', remaining: { red: 1, black: 1 } });

describe('翻棋', () => {
  it.each(variants)('$title 洗牌、空格、双方棋数与公开局面一致', ({ id, sets, rows }) => {
    const deck = deal(id), p = start(deck);
    expect(deck).toHaveLength(rows * 8);
    expect(p.cells).toEqual(deck.map(token => token ? 'hidden' : null));
    expect(p.cells.filter(c => c === 'hidden')).toHaveLength(sets * 32);
    expect(p.remaining).toEqual({ red: sets * 16, black: sets * 16 });
    for (const side of ['red', 'black']) {
      const pieces = deck.filter(p => p?.side === side);
      expect(pieces.filter(p => p?.type === 'pawn').length).toBe(5 * sets);
      expect(pieces.filter(p => p?.type === 'general').length).toBe(sets);
      for (const type of ['horse', 'cannon', 'rook', 'elephant', 'advisor']) {
        expect(pieces.filter(p => p?.type === type)).toHaveLength(2 * sets);
      }
    }
    expect(deal(id, () => 0)).not.toEqual(deal(id, () => 0.99));
  });
  it('全盘单副的空位随洗牌变化，不能翻空格，提示只选暗子', () => {
    const deck = deal('single', () => 0);
    const p = start(deck);
    expect(p.cells).not.toEqual(start(deal('single', () => 0.99)).cells);
    expect(() => advance(p, flip(p.cells.indexOf(null)), deck)).toThrow();
    const hint = recommend(p, () => 0.5)!;
    expect(p.cells[hint.to]).toBe('hidden');
    expect(advance(p, hint, deck).first).toBe(deck[hint.to]!.side);
  });
  it('全盘能走过中线、隔暗子跨盘跳吃，最后一格也可走可翻', () => {
    const deck = deal('double');
    expect(advance(start(deck), flip(63), deck).cells[63]).toEqual(deck[63]);
    const cells = Array<Cell>(64).fill(null);
    cells[31] = red('rook');
    expect(moveError(cells, 'red', 31, 39)).toBeNull();
    expect(moveError(cells, 'red', 31, 32)).toBeTruthy();
    cells[31] = 'hidden';
    cells[7] = red('cannon');
    cells[63] = black('general');
    const p = pos(cells);
    p.remaining.red = 2;
    expect(moveError(cells, 'red', 7, 64)).toBeTruthy();
    expect(recommend(p)).toEqual(move(7, 63));
    expect(outcome([p, advance(p, move(7, 63), deck)])?.winner).toBe('red');
    expect(moveError(cells, 'black', 63, 62)).toBeNull();
  });
  it.each(['red', 'black'] as Side[])('第一手翻出 %s 定色，以后翻到任意颜色都换手', side => {
    const deck = [{ side, type: 'horse' as const }, { side, type: 'rook' as const }];
    const first = advance(start(), flip(0), deck);
    expect(first.first).toBe(side);
    expect(first.turn).toBe(opposite(side));
    expect(advance(first, flip(1), deck).turn).toBe(side);
    expect(() => advance(first, flip(0), deck)).toThrow();
    expect(first.cells[1]).toBe('hidden');
  });
  it('逐一验证相邻两子的大小、同级互吃和将兵例外', () => {
    const types: PieceType[] = ['pawn', 'cannon', 'horse', 'rook', 'elephant', 'advisor', 'general'];
    for (const [a, attacker] of types.entries()) for (const [b, target] of types.entries()) {
      const cells = board({ 1: red(attacker), 2: black(target) });
      const ok = attacker === 'pawn' ? b === 0 || b === 6 : attacker === 'general' ? b !== 0 : attacker !== 'cannon' && a >= b;
      expect(moveError(cells, 'red', 1, 2) === null, attacker + '→' + target).toBe(ok);
      expect(moveError(cells, 'black', 1, 2)).toBeTruthy();
    }
  });
  it('炮架可明可暗，只能隔一子直线吃明子，走空格只走一步', () => {
    for (const screen of ['hidden', red('rook'), black('pawn')] as Cell[]) {
      const cells = board({ 0: red('cannon'), 2: screen, 5: black('general'), 7: black('rook'), 8: 'hidden', 24: black('pawn') });
      for (const to of [1, 5, 24]) expect(moveError(cells, 'red', 0, to)).toBeNull();
      for (const to of [3, 7, 8, 9]) expect(moveError(cells, 'red', 0, to)).toBeTruthy();
    }
  });
  it('不能绕行、斜走、越界、吃己子或吃暗子', () => {
    const cells = board({ 7: black('general'), 6: 'hidden', 15: black('rook') });
    for (const to of [6, 8, 14, 15, 32, -1]) expect(moveError(cells, 'black', 7, to)).toBeTruthy();
    expect(moveError(cells, 'black', 15, 23)).toBeNull();
  });
  it('吃完最后一枚立即获胜，即使还有自己的暗子', () => {
    const p = pos(board({ 0: red('pawn'), 1: black('general'), 2: 'hidden' }));
    p.remaining.red = 2;
    const next = advance(p, move(0, 1), []);
    expect(next.captured).toEqual(black('general'));
    expect(next.remaining.black).toBe(0);
    expect(p.remaining.black).toBe(1);
    expect(outcome([p, next])).toEqual({ winner: 'red', reason: 'empty' });
  });
  it('困住对方时，有暗子就可以继续翻', () => {
    const p = pos(board({ 0: red('pawn'), 1: black('horse'), 8: black('rook') }));
    expect(outcome([p])).toEqual({ winner: 'black', reason: 'blocked' });
    expect(outcome([{ ...p, cells: board({ 0: red('pawn'), 1: black('horse'), 8: 'hidden' }) }])).toBeNull();
  });
  it('同局面三次或连续六十步不翻不吃为和棋', () => {
    const history = [pos(board({ 0: red('pawn'), 31: black('horse') }))];
    for (let i = 0; i < 2; i++) {
      expect(outcome(history)).toBeNull();
      for (const action of [move(0, 1), move(31, 30), move(1, 0), move(30, 31)]) history.push(advance(history.at(-1)!, action, []));
    }
    expect(outcome(history)?.reason).toBe('repetition');
    expect(outcome([{ ...history[0], quiet: 60 }])?.reason).toBe('quiet');
    const p = { ...pos(board({ 0: red('pawn'), 1: black('general'), 2: 'hidden' })), quiet: 59 };
    expect(advance(p, move(0, 1), []).quiet).toBe(0);
    expect(advance(p, flip(2), deal()).quiet).toBe(0);
  });
  it('陪练只看明子，能找到立即获胜的一手', () => {
    const p = pos(board({ 0: red('cannon'), 1: 'hidden', 5: black('rook') }));
    expect(recommend(p)).toEqual(move(0, 5));
    expect(recommend(start(), () => 0.5)).toEqual(flip(0));
  });
  it.each(variants)('$title 双方用提示走完整局，棋数与翻子状态一致', ({ id }) => {
    let seed = 91;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const deck = deal(id, random), history = [start(deck)];
    while (!outcome(history) && history.length < 400) {
      const p = history.at(-1)!;
      const next = advance(p, recommend(p, random)!, deck);
      expect(next.cells.filter(Boolean).length).toBe(next.remaining.red + next.remaining.black);
      history.push(next);
    }
    expect(outcome(history)).toBeTruthy();
  });
});
