import type { MissionDef } from '@contracts';
import { Missions } from '../missions.ts';
import type { Result } from '../run/attempt.ts';
import { blankView } from '../view/stage-view.ts';
import { Autopilot } from './autopilot.ts';
import { FakeGame } from './fake-game.ts';

const DT = 0.2, LONGEST = 12000;

export interface Play {
  result: Result;
  /** How often the script began to wait for something new. */
  waits: number;
  left: string[];
  errors: unknown[][];
  game: FakeGame;
  missions: Missions;
}

/** Called whenever the script begins to wait for something new. */
export type Meddle = (n: number, missions: Missions, game: FakeGame) => void;

/** One mission from start to end in the fake city. */
export async function play(def: MissionDef, answers: (options: readonly string[], text: string) => number, meddle: Meddle = () => {}): Promise<Play> {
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
