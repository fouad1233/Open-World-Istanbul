import { describe, expect, it } from 'vitest';
import { Director, GAP, type Host } from './director.ts';
import type { CityEvent, Situation } from './types.ts';

const event = (id: string, o: Partial<CityEvent> = {}): CityEvent => ({
  id, title: { tr: id, en: id }, weight: 1, cooldown: 1000, seconds: 30, site: 'walk', distance: [1, 2], chance: () => 1, play: () => {}, ...o,
});

function game(events: CityEvent[]) {
  const log: string[] = [], state = { blocked: false, away: 0 };
  const situation: Situation = { hour: 12, day: 0, weather: 'clear', snow: 0, district: '' };
  const host: Host = {
    situation: () => situation,
    blocked: () => state.blocked,
    open: (e) => {
      log.push(`start ${e.id}`);
      return { update: () => {}, end: () => void log.push(`end ${e.id}`), away: () => state.away };
    },
  };
  const director = new Director(events, host, () => 0.5);
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t++) director.update(1); };
  return { director, log, state, run };
}

describe('director', () => {
  it('runs one scene at a time, ends it on time and waits before the next', () => {
    const { director, log, run } = game([event('a'), event('b')]);
    run(40);
    expect(director.active).not.toBeNull();
    expect(log).toHaveLength(1);
    run(30);
    expect(log).toHaveLength(2);
    run(GAP[0] - 20);
    expect(log).toHaveLength(2);
  });

  it('honours cooldowns and conditions', () => {
    const { log, run } = game([event('a'), event('never', { chance: () => 0 })]);
    run(600);
    expect(log).toEqual(['start a', 'end a']);
  });

  it('clears away when a mission starts or the player leaves, and starts none while blocked', () => {
    const { director, log, state, run } = game([event('a', { cooldown: 0 })]);
    run(21);
    state.blocked = true;
    run(1);
    expect(log).toEqual(['start a', 'end a']);
    run(600);
    expect(log).toHaveLength(2);
    state.blocked = false;
    run(200);
    state.away = 1000;
    run(1);
    expect(director.active).toBeNull();
  });

  it('can be forced past conditions and replaces what runs', () => {
    const { director, log } = game([event('a'), event('b', { chance: () => 0 })]);
    expect(director.force('a')).toBe(true);
    expect(director.force('b')).toBe(true);
    expect(director.force('nothing')).toBe(false);
    director.stop();
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b']);
  });
});
