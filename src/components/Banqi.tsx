import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { advance, columns, deal, moveError, outcome, recommend, start, variants } from '../engine/banqi';
import type { Action, Position, Token, Variant } from '../engine/banqi';
import { opposite, pieceLabel, sideLabel } from '../engine/xiangqi';
import { HorseArt, Icon } from './Art';
import { PlayFocusButton, usePlayFocus } from './PlayFocus';
import { RestartDialog } from './RestartDialog';
import { useSound } from './Sound';
import { useBoardTap } from './useBoardTap';

const variantKey = 'xiangqi-kids-flip-variant';
function readVariant(): Variant {
  try {
    const saved = localStorage.getItem(variantKey);
    return variants.find(item => item.id === saved)?.id ?? 'half';
  } catch { return 'half'; }
}

function newRound(variant: Variant) {
  const deck = deal(variant);
  return { deck, history: [start(deck)] };
}
type Round = ReturnType<typeof newRound>;

const name = (token: Token) => sideLabel(token.side) + pieceLabel(token);
const portrait = '(orientation: portrait)';
function observeRotation(cb: () => void) {
  const query = window.matchMedia(portrait);
  query.addEventListener('change', cb);
  return () => query.removeEventListener('change', cb);
}

function Board({ position, disabled, selected, hint, onPick }: {
  position: Position; disabled: boolean; selected: number | null; hint?: number; onPick: (index: number) => void;
}) {
  const tap = useBoardTap();
  const portraitScreen = useSyncExternalStore(observeRotation, () => window.matchMedia(portrait).matches);
  const [cursor, setCursor] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { cells, turn, last } = position;
  const rows = cells.length / columns;
  const vertical = portraitScreen && rows !== columns;
  const cols = vertical ? rows : columns;
  const index = (col: number, row: number) => vertical ? (rows - 1 - col) * columns + row : row * columns + col;
  return <div className="flip-frame">
    <div className="flip-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="group" aria-label="翻棋棋盘" {...tap.handlers}>
      {Array.from({ length: cells.length }, (_, order) => {
        const col = order % cols, row = Math.floor(order / cols);
        const i = index(col, row), cell = cells[i];
        const possible = selected !== null && !moveError(cells, turn, selected, i);
        const chosen = selected === i, recent = last?.to === i;
        const label = !cell ? '空格' : cell === 'hidden' ? '暗子' : name(cell);
        const marker = hint === i ? '推荐' : possible ? cell ? '可吃' : '可走' : recent ? '上一步' : '';
        return <button key={i} ref={el => { buttons.current[i] = el; }}
          className="flip-cell" data-testid={`flip-${i}`} data-possible={possible} data-last={recent}
          aria-label={`${label}，第${row + 1}行第${col + 1}列${marker ? '，' + marker : ''}`}
          aria-pressed={chosen} aria-disabled={disabled} tabIndex={cursor === i ? 0 : -1}
          onFocus={() => setCursor(i)} onClick={event => { if (!disabled && tap.accepts(event.detail)) onPick(i); }}
          onKeyDown={event => {
            const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[event.key];
            if (!delta) return;
            event.preventDefault();
            const c = col + delta[0], r = row + delta[1];
            if (c >= 0 && c < cols && r >= 0 && r < cells.length / cols) buttons.current[index(c, r)]?.focus();
          }}>
          {cell === 'hidden' ? <span className="flip-disc back" aria-hidden="true">
            <svg viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M30 5Q33 27 55 30Q33 33 30 55Q27 33 5 30Q27 27 30 5Z" fill="currentColor" />
              <path d="M21 16Q7 7 16 21M39 16Q53 7 44 21M21 44Q7 53 16 39M39 44Q53 53 44 39" />
              <circle cx="30" cy="30" r="4" fill="#35634f" />
            </svg>
          </span> : cell ? <span key={label} className={`flip-disc ${cell.side} ${recent && last?.kind === 'flip' ? 'revealed' : ''}`}>{pieceLabel(cell)}</span> : null}
          {hint === i && <span className="flip-star" aria-hidden="true">★</span>}
        </button>;
      })}
    </div>
  </div>;
}

const reasons = {
  empty: '对方的棋子都被吃光啦。', blocked: '没有暗子了，对方也无路可走。',
  repetition: '同一方轮到走棋时，相同局面出现了三次。', quiet: '连续 60 步没有翻棋或吃子。',
};

function Rules() {
  return <aside className="flip-rules" aria-label="翻棋规则">
    <div className="flip-teacher"><HorseArt small /><div><h2>翻棋小口诀</h2><p>每回合，翻一枚或走一步。</p></div></div>
    <h3>从大到小</h3>
    <div className="flip-ranks">{['帅将', '仕士', '相象', '车车', '马马', '炮炮', '兵卒'].map(pair =>
      <span key={pair}><b>{pair[0]}</b><b>{pair[1]}</b></span>)}</div>
    <p>大吃小，同级也能吃。只能上下左右走一格，不能斜走，也不能吃暗子。</p>
    <h3>兵能吃将，炮要隔一枚</h3>
    <p>兵、卒可以吃将、帅，反过来不行。炮走空格也只走一格，吃子须在同一行或列隔一枚棋，明暗都能当炮架。</p>
    <details><summary>三种棋盘有什么不同？</summary>
      <p>半盘用 4×8 格，摆满 32 枚。全盘用 8×8 格，单副随机空出 32 格，双副摆满 64 枚。三种玩法都按大小吃子，整个棋盘都能走。</p>
      <p>切换棋盘可以再回来接着下。刷新页面会重新洗牌。</p>
    </details>
    <details><summary>怎么才算赢？</summary>
      <p>吃光对方棋子，或让对方既不能翻也不能走，就赢了。吃掉将或帅还可以继续下。</p>
      <p>同一局面轮到同一方三次，或连续 60 步没有翻棋、吃子，算和棋。</p>
    </details>
  </aside>;
}

export function Banqi({ active }: { active: boolean }) {
  const [variant, setVariant] = useState(readVariant);
  const [rounds, setRounds] = useState<Partial<Record<Variant, Round>>>(() => ({ [variant]: newRound(variant) }));
  const round = rounds[variant]!;
  const setRound = useCallback((next: Round) => {
    setRounds(old => ({ ...old, [variant]: next }));
  }, [variant]);

  const [duo, setDuo] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState<number>();
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  const { focused, setFocused } = usePlayFocus(active);
  const { play } = useSound();
  const { deck, history } = round;
  const position = history.at(-1)!;
  const { first, turn, remaining, cells, last } = position;
  const result = outcome(history);
  const thinking = !duo && !result && turn !== first;
  const steps = history.length - 1;
  const actor = result ? result.winner ? sideLabel(result.winner) + '获胜！' : '和棋' :
    thinking ? '小棋搭子思考中…' : turn ? (duo ? sideLabel(turn) + '走棋' : '轮到你了') : duo ? '一号先翻' : '你先翻棋';
  const lastPiece = last && cells[last.to];
  const lastText = lastPiece && lastPiece !== 'hidden' ? (last?.kind === 'flip' ? '翻开了' : '移动了') + name(lastPiece)
    + (position.captured ? '，吃掉了' + name(position.captured) : '') + '。' : '';
  const feedback = result ? reasons[result.reason] : message || (!first ? '点任意暗子，第一枚翻出的颜色就是先手的颜色。' :
    steps === 1 ? `${duo ? '一号' : '你'}执${sideLabel(first)}，${duo ? '二号' : '小棋搭子'}执${sideLabel(opposite(first))}。` :
    lastText + (thinking ? '' : cells.includes('hidden') ? '可以翻棋或选自己的棋子。' : '选自己的棋子走一步吧。'));

  const clear = useCallback(() => {
    setHint(undefined); setSelected(null); setMessage('');
  }, []);
  const commit = useCallback((action: Action) => {
    const next = advance(position, action, deck);
    const updated = [...history, next];
    play(next.captured ? 'capture' : action.kind === 'flip' ? 'correct' : 'move');
    if (outcome(updated)?.winner) play('win', .14);
    clear();
    setRound({ deck, history: updated });
  }, [position, deck, history, clear, play, setRound]);

  useEffect(() => { if (!active) setConfirm(false); }, [active]);
  useEffect(() => {
    if (!active || !thinking || confirm) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(() => {
        const action = recommend(position);
        if (action) commit(action);
      }, 950);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', schedule); };
  }, [active, thinking, confirm, position, commit]);

  function pick(i: number) {
    const cell = cells[i];
    clear();
    if (selected === i) return;
    if (cell && cell !== 'hidden' && cell.side === turn) {
      setSelected(i); play('select');
      const canMove = cells.some((_, to) => !moveError(cells, turn, i, to));
      setMessage(canMove ? '绿点可以走，红圈可以吃。再点一次取消选择。' : '这枚棋子暂时走不了。再点一次取消选择，换一枚试试。');
    } else if (selected !== null) {
      const error = moveError(cells, turn, selected, i);
      if (error) { play('mistake'); setSelected(selected); setMessage(error); }
      else commit({ kind: 'move', from: selected, to: i });
    } else if (cell === 'hidden') commit({ kind: 'flip', to: i });
    else { play('mistake'); setMessage(first ? '先选自己的棋子，再点要去的格子。' : '这是空格。点绿色暗子，翻出你的颜色吧。'); }
  }
  function suggest() {
    const action = recommend(position);
    if (!action) return;
    play('hint'); setHint(action.to);
    setSelected(action.kind === 'move' ? action.from : null);
    setMessage(action.kind === 'flip' ? '试试翻开星星标记的暗子吧！' : cells[action.to] ? '选中的棋子能吃掉星星标记的棋子。' : '试着把选中的棋子走到星星处。');
  }
  function changeVariant(next: Variant) {
    if (next === variant) return;
    if (!rounds[next]) {
      const fresh = newRound(next);
      setRounds(old => ({ ...old, [next]: fresh }));
    }
    setVariant(next);
    clear();
    setConfirm(false);
    try { localStorage.setItem(variantKey, next); } catch { /* Play still works without storage. */ }
  }
  function restart() { setConfirm(false); clear(); setRound(newRound(variant)); }
  function undo() {
    const count = !duo && turn === first ? 2 : 1;
    setRound({ deck, history: history.slice(0, Math.max(1, history.length - count)) });
    clear(); play('undo');
  }
  return <main className="page-width flip-page" data-variant={variant}>
    <div className="flip-heading">
      <h1>翻棋</h1>
      <div className="flip-variants" role="group" aria-label="棋盘玩法">
        {variants.map(item => <button type="button" key={item.id} aria-pressed={variant === item.id}
          onClick={() => changeVariant(item.id)}>{item.title}</button>)}
      </div>
      <select className="flip-select" aria-label="棋盘玩法" value={variant}
        onChange={event => changeVariant(event.target.value as Variant)}>
        {variants.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      <div className="mode-switch" role="group" aria-label="翻棋模式">
        {['小棋搭子', '双人同屏'].map((label, i) => <button key={label} className={duo === !!i ? 'active' : ''}
          aria-pressed={duo === !!i} onClick={() => { setDuo(!!i); clear(); }}>{label}</button>)}
      </div>
      <PlayFocusButton focused={focused} onToggle={() => setFocused(!focused)} />
    </div>
    <div className="flip-layout">
      <section className="flip-card">
        <div className="flip-play">
          <div className="flip-score">
            {(['red', 'black'] as const).map(side => <span key={side} className={side} data-turn={turn === side}>
              <i className={`side-dot ${side}`} />{!first ? '' : duo ? first === side ? '一号 · ' : '二号 · ' : first === side ? '你 · ' : '搭子 · '}
              {sideLabel(side)} {remaining[side]}
            </span>)}
            <small>暗子 {cells.filter(c => c === 'hidden').length} · {steps} 步</small>
          </div>
          <Board key={variant} position={position} disabled={thinking || !!result} selected={selected} hint={hint} onPick={pick} />
        </div>
        <div className="flip-controls">
          <div className="flip-status" role="status"><strong>{actor}</strong><span>{feedback}</span></div>
          <div className="flip-tools">
            <button className="btn secondary" onClick={undo} disabled={!steps}><Icon name="undo" size={17} />悔棋</button>
            <button className="btn secondary" disabled={!!result || thinking} onClick={suggest}><Icon name="hint" size={17} />提示</button>
            <button className={result ? 'btn primary' : 'btn secondary'} onClick={() => steps && !result ? setConfirm(true) : restart()}>
              <Icon name="reset" size={17} />{result ? '再来一局' : '重新开始'}
            </button>
          </div>
        </div>
      </section>
      <Rules />
    </div>
    <RestartDialog open={active && confirm} onCancel={() => setConfirm(false)} onRestart={restart} />
  </main>;
}
