import { useId } from 'react';
import { difficulties } from '../engine/difficulty';
import type { Difficulty } from '../engine/difficulty';

export function DifficultyPicker({ value, onChange }: { value: Difficulty; onChange: (value: Difficulty) => void }) {
  const id = useId();
  const index = difficulties.findIndex(level => level.id === value);
  const selected = difficulties[index];
  const previous = difficulties[index - 1];
  const next = difficulties[index + 1];

  return <div className="difficulty-picker">
    <div className="difficulty-heading">
      <label htmlFor={id}>陪练难度</label>
      <div className="difficulty-controls">
        <button type="button" aria-label="降低一级难度" disabled={!previous} onClick={() => onChange(previous.id)}>−</button>
        <select id={id} value={value} aria-describedby={`${id}-description`} onChange={event => onChange(event.target.value as Difficulty)}>
          {difficulties.map((level, i) => <option key={level.id} value={level.id}>{i + 1} 级 · {level.title}</option>)}
        </select>
        <button type="button" aria-label="提高一级难度" disabled={!next} onClick={() => onChange(next.id)}>+</button>
      </div>
    </div>
    <p id={`${id}-description`}>{selected.description}<span>随时换级，棋局保留。</span></p>
  </div>;
}
