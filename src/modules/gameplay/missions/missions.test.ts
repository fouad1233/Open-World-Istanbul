import { describe, expect, it } from 'vitest';
import type { MissionDef } from '@contracts';
import { Missions } from './missions.ts';
import type { Result } from './run/attempt.ts';
import { Autopilot } from './stage/autopilot.ts';
import { FakeGame } from './stage/fake-game.ts';
import { blankView } from './view/stage-view.ts';

/** Every mission of the game with a fake city and a player who does what he is told. */
const all = Object.values(import.meta.glob<MissionDef[]>('/src/content/missions/*/index.ts', { eager: true, import: 'default' })).flat();
const DT = 0.2, LONGEST = 12000;

interface Play {
  result: Result;
  /** How often the script began to wait for something new. */
  waits: number;
  left: string[];
  errors: unknown[][];
  game: FakeGame;
  missions: Missions;
}

type Meddle = (n: number, missions: Missions, game: FakeGame) => void;

async function play(def: MissionDef, answers: (options: readonly string[], text: string) => number, meddle: Meddle = () => {}): Promise<Play> {
  const game = new FakeGame(), view = blankView(), missions = new Missions(game.context(), view), pilot = new Autopilot(game, missions);
  game.answer = (o, text) => (o[1] === 'Boş ver' ? 0 : text === 'Devam mı?' ? 1 : answers(o, text));
  missions.register(def);
  const from = def.start ? game.services.tryGet('world')!.toLocal(def.start.at) : { x: 0, z: 0 };
  Object.assign(game.player.position, from);
  let result: Result | null = null, waits = 0, seen: unknown = null;
  const run = missions.start(def.id).then((r) => (result = r));
  for (let i = 0; i < LONGEST && !result; i++) {
    const now = missions.waiting[0];
    if (now && now !== seen) {
      seen = now;
      meddle(waits++, missions, game);
    }
    // Ten taps a second are the best a hand can do.
    await pilot.step(now?.kind === 'wrestle' ? 0.1 : DT);
  }
  if (!result) throw new Error(`${def.id} never ended; waits for ${missions.waiting.map((w) => w.kind).join()}`);
  await run;
  await new Promise((done) => setImmediate(done));
  const left = [...game.left(), ...(view.count ? [`${view.count} marks`] : []), ...(game.listeners ? [`${game.listeners} listeners`] : [])];
  // The player walks away; now nothing may be left at all.
  game.leave(game.player);
  Object.assign(game.player.position, { x: 90000, z: 90000 });
  missions.tick(1.1);
  const own = [...game.vehicles].filter((v) => !v.def.id.startsWith('tram'));
  if (own.length || game.people.size) left.push(`${own.length} vehicles, ${game.people.size} people after leaving`);
  return { result, waits, left, errors: game.errors, game, missions };
}

const first = (): number => 0;

describe.each(all.map((d) => [d.id, d] as const))('%s', (id, def) => {
  let waits = 0;

  it('can be done and leaves nothing behind', async () => {
    let n = 0;
    const p = await play(def, () => (id === 'tavla' ? n++ % 3 : 0));
    waits = p.waits;
    expect(p.errors).toEqual([]);
    expect(p.result).toBe('done');
    expect(p.left).toEqual([]);
    expect(p.missions.isDone(id)).toBe(true);
    if (def.course) expect(p.missions.record(id)!.best).toBeGreaterThan(5);
  });

  it('can be given up at any moment', async () => {
    const tries = Math.min(waits, 14);
    for (let k = 0; k < tries; k++) {
      const at = Math.floor((k * waits) / tries), p = await play(def, first, (n, m) => n === at && m.skip());
      expect(p.errors, `at ${at}`).toEqual([]);
      expect(p.result, `at ${at}`).toBe('skipped');
      expect(p.left, `at ${at}`).toEqual([]);
    }
  });

  it('goes on after a failure', async () => {
    for (const at of [Math.floor(waits / 3), Math.floor(waits * 0.7)]) {
      let failed = false;
      const p = await play(def, () => (id === 'tavla' ? 2 : 0), (n, m) => {
        if (n < at || failed) return;
        failed = true;
        m.attempt!.end('failed', { tr: 'Test', en: 'Test' });
      });
      expect(p.errors).toEqual([]);
      expect(p.result).toBe('done');
      expect(p.left).toEqual([]);
    }
  });

  it('speaks both languages and has a place to start', () => {
    for (const t of [def.name, def.about, def.start?.prompt]) if (t) expect(t.tr.length * t.en.length).toBeGreaterThan(0);
    expect(!!def.start || def.kind === 'tutorial').toBe(true);
  });
});

it('time trials work without opponents', async () => {
  const p = await play(all.find((d) => d.course)!, () => 1);
  expect(p.result).toBe('done');
  expect(p.left).toEqual([]);
});

it('the tutorial also works by ferry', async () => {
  const p = await play(all.find((d) => d.kind === 'tutorial')!, () => 1, (n, m, game) => {
    if (n > 25) game.ferry = {} as never;
  });
  expect(p.errors).toEqual([]);
  expect(p.result).toBe('done');
});

it('knows universes, requirements and saved progress', async () => {
  const game = new FakeGame(), m = new Missions(game.context(), blankView()), def = (id: string, more: Partial<MissionDef> = {}): MissionDef => ({ id, name: { tr: id, en: id }, kind: 'story', run: () => Promise.resolve(), ...more });
  const a = def('a'), b = def('b', { requires: ['a'] }), other = def('other', { universe: 'mirror' }), needy = def('needy', { needs: ['cheats'] });
  for (const d of [a, b, other, needy]) m.register(d);
  expect([a, b, other, needy].map((d) => m.open(d))).toEqual([true, false, false, false]);
  await m.start('a');
  expect([a, b].map((d) => m.open(d))).toEqual([false, true]);
  const copy = new Missions(game.context(), blankView());
  copy.load(JSON.parse(JSON.stringify(m.save())));
  expect(copy.isDone('a')).toBe(true);
  copy.load({ done: { a: 'x' }, records: { best: { r: null }, ghosts: { r: ['x'] } } });
  expect(copy.isDone('a')).toBe(false);
  copy.universe = 'mirror';
  expect(copy.open(other)).toBe(true);
});
