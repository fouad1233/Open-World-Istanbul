import type { Person } from '../body/person.ts';
import type { Street } from './street.ts';

/** Higher ranks interrupt lower ones: nobody goes on drinking tea when shots are fired. */
export const RANK = { habit: 0, social: 1, talk: 2, ordered: 3, danger: 4, body: 5 } as const;

/** One thing somebody does until it is over. */
export interface Task {
  readonly id: string;
  readonly rank: number;
  begin?(p: Person, s: Street): void;
  /** Five times a second close by, less often far away. True = finished. */
  think(p: Person, s: Street, dt: number): boolean;
  /** Also called when something more important comes up. */
  end?(p: Person, s: Street): void;
}

/** Starts `task` now unless something more important is going on. The interrupted one is resumed only when it is an order or a station. */
export function start(p: Person, s: Street, task: Task): boolean {
  const old = p.task;
  if (old && old.rank > task.rank) return false;
  if (old) {
    old.end?.(p, s);
    if (keeps(old) && !p.later.includes(old)) p.later.unshift(old);
  }
  p.task = task;
  p.stop();
  p.facing = null;
  task.begin?.(p, s);
  return true;
}

export function finish(p: Person, s: Street): void {
  const old = p.task;
  p.task = null;
  old?.end?.(p, s);
}

const keeps = (t: Task): boolean => t.id === 'station' || t.id === 'ordered' || t.id === 'follow';
