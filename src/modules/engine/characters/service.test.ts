/** The whole service without a graphics card: people come, move, come close, leave, and leave nothing behind. */
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Scene } from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CharacterArchetype, GameContext, JobHandler } from '@contracts';
import { SeededRng } from '@core';
import type { Person } from './person.ts';
import { Characters } from './service.ts';

const jobs = import.meta.glob<JobHandler<unknown, unknown>>('./jobs/*.ts', { import: 'default' });
const kinds = Object.values(import.meta.glob<CharacterArchetype>('../../../content/characters/*/index.ts', { eager: true, import: 'default' }));
const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 1000), scene = new Scene();
let waiting = 0, people: Characters;

beforeAll(() => {
  vi.stubGlobal('document', { baseURI: 'http://test/' });
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(readFileSync(new URL('../../../../public/characters/people.bin.gz', import.meta.url)))));
  const services: Record<string, unknown> = {
    render: { scene, camera, quality: { level: 'high', shadowDistance: 200 } },
    jobs: {
      run: async (name: string, input: unknown) => {
        waiting++;
        try {
          return (await (await jobs[`./jobs/${name.split('/')[1]}.ts`]!())(structuredClone(input))).output;
        } finally {
          waiting--;
        }
      },
      main: async (task: () => unknown) => task(),
    },
  };
  const log = { debug() {}, info() {}, warn: (...a: unknown[]) => { throw new Error(a.join(' ')); }, error: (...a: unknown[]) => { throw new Error(a.join(' ')); } };
  people = new Characters({ services: { get: (n: string) => services[n], tryGet: (n: string) => services[n] }, log: () => log } as unknown as GameContext, new Map(kinds.map((k) => [k.id, k])));
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld();
});
afterAll(() => vi.unstubAllGlobals());

async function run(seconds: number, each?: (dt: number) => void): Promise<void> {
  for (let t = 0; t < seconds; t += 1 / 30) {
    each?.(1 / 30);
    people.update(1 / 30, 1 / 30);
    await new Promise((r) => setTimeout(r));
  }
}
async function settle(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    await run(0.2);
    if (!waiting && people.ready) return;
  }
  throw new Error('people never came');
}
const make = (i: number, z: number, x = 0, detail: 'hero' | 'crowd' = 'crowd'): Person => {
  const p = people.create(people.randomLook(kinds[i % kinds.length]!.id, i), { detail }) as Person;
  Object.assign(p.position, { x, y: 0, z });
  return p;
};
const lives = (): number => [...people.people].filter((p) => p.live).length;

describe('people', () => {
  it('changes between crowd and skeleton at the same moment of the same movement', async () => {
    const p = make(0, -30), foot = { x: 0, y: 0, z: 0 }, now = { x: 0, y: 0, z: 0 };
    p.play('walk');
    await settle();
    expect(p.live).toBeNull();
    let worst = 0;
    const watch = (): void => {
      p.bone('foot.l', now);
      worst = Math.max(worst, Math.hypot(now.y - foot.y, now.z - p.position.z - (foot.z - z)));
      Object.assign(foot, now);
      z = p.position.z;
    };
    let z = p.position.z;
    p.bone('foot.l', foot);
    await run(0.6, watch);
    const crowd = worst;
    // Closer, until it has a skeleton of its own, and away again.
    p.position.z = z = -8;
    p.bone('foot.l', foot);
    worst = 0;
    await run(2.5, watch);
    expect(p.live).not.toBeNull();
    expect(p.shape!.lod).toBe(0);
    p.position.z = z = -30;
    p.bone('foot.l', foot);
    await run(1, watch);
    expect(p.live).toBeNull();
    // A foot in the air moves up to 15 cm between two frames; a jump would be more than that.
    expect(worst).toBeLessThan(crowd * 1.35 + 0.01);
    p.dispose();
  });

  it('brings people near through a telephoto lens', () => {
    const p = make(1, -30);
    people.update(1 / 60, 1 / 60);
    const plain = p.distance;
    camera.fov = 15;
    camera.updateProjectionMatrix();
    people.update(1 / 60, 1 / 60);
    expect(p.distance).toBeLessThan(plain / 3);
    camera.fov = 60;
    camera.updateProjectionMatrix();
    p.dispose();
  });

  it('feet of a walker stand still on the ground', async () => {
    const p = make(1, -5), at = { x: 0, y: 0, z: 0 };
    p.play('walk', { speed: 1 });
    await settle();
    await run(1);
    let slide = 0, frames = 0, last: number | null = null;
    await run(3, (dt) => {
      p.position.z -= 1.35 * dt;
      if (p.position.z < -9) p.position.z += 4, (last = null);
      p.bone('foot.l', at);
      if (at.y < 0.115 && last !== null) {
        slide += Math.abs(at.z - last);
        frames++;
      }
      last = at.y < 0.115 ? at.z : null;
    });
    expect(frames).toBeGreaterThan(20);
    expect(slide / frames).toBeLessThan(0.02);
    p.dispose();
  });

  it('holds a glass upright and ends gestures by itself', async () => {
    const p = make(2, -10, 0, 'hero'), hand = { x: 0, y: 0, z: 0 };
    p.hold('tea');
    p.play('idle');
    await settle();
    await run(0.8);
    expect(p.bone('hand.r', hand).y).toBeGreaterThan(p.look.height * 0.56);
    p.hold(null);
    p.play('wave', { once: true });
    await run(0.5);
    expect(p.animation).toBe('wave');
    await run(5);
    expect(p.animation).toBe('idle');
    p.play('knockdown', { once: true });
    await run(4);
    expect(p.bone('head', hand).y).toBeLessThan(0.6);
    expect(p.speechPoint(hand).y).toBeGreaterThan(0.3);
    p.dispose();
  });

  it('touches the seat with short and tall people', async () => {
    const all = [0, 1, 2, 3, 4, 5].map((i) => make(i, -9, i - 2.5)), hips = { x: 0, y: 0, z: 0 };
    all.forEach((p) => p.play('sit'));
    await settle();
    await run(1);
    const heights = all.map((p) => p.bone('hips', hips).y);
    for (const h of heights) expect(Math.abs(h - 0.56)).toBeLessThan(0.07);
    all.forEach((p) => p.dispose());
  });

  it('leaves nothing behind after a thousand people', async () => {
    // Movements stay in the tables on purpose; bodies stay until somebody needs the room.
    const before = scene.children.length, room = (): object => ({ vertices: people.tables.used.vertices, pieces: people.tables.used.pieces, bodies: people.shapes.count });
    let after: object | null = null;
    for (let round = 0; round < 10; round++) {
      const some = Array.from({ length: 100 }, (_, i) => make(i, -9 - i * 0.3, (i % 10) - 5));
      some.forEach((p, i) => { p.play(i % 2 ? 'walk' : 'talk'); if (i % 5 === 0) p.hold('tea'); });
      if (round === 0) await settle();
      await run(0.4);
      expect(lives()).toBeGreaterThan(0);
      some.forEach((p) => p.dispose());
      if (round === 1) after = room();
    }
    expect(people.people.size).toBe(0);
    expect(room()).toEqual(after);
    expect(scene.children.length).toBe(before);
  }, 60000);

  it('needs little time for 300 people', async () => {
    const rng = new SeededRng('time'), all = Array.from({ length: 300 }, (_, i) => make(i, -6 - rng.next() * 90, rng.range(-30, 30)));
    all.forEach((p, i) => p.play(i % 4 ? 'walk' : 'idle'));
    await settle();
    await run(1);
    const start = process.cpuUsage().user, frames = 400;
    for (let i = 0; i < frames; i++) people.update(1 / 60, 1 / 60);
    const each = (process.cpuUsage().user - start) / 1000 / frames, { picture } = people;
    console.info(`300 people: ${each.toFixed(2)} ms, ${lives()} live, ${picture.seen} seen, ${picture.shaded} with shadow, ${picture.triangles} + ${picture.shadowTriangles} triangles, ${JSON.stringify(people.tables.used)}`);
    // Six of them stand within reach of the camera at most; somebody has to be live, or the time says nothing.
    expect(lives()).toBeGreaterThan(3);
    expect(picture.triangles).toBeLessThan(260000);
    // 0.8 ms is the budget; the build machine is shared.
    expect(each).toBeLessThan(2);
    all.forEach((p) => p.dispose());
  }, 60000);
});
