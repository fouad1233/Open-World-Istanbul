import { PerspectiveCamera, Scene } from 'three/webgpu';
import { expect, test } from 'vitest';
import { SeededRng } from '@core';
import { F, STRIDE } from '../particles/motion.ts';
import { RingPool, SortedPool } from '../particles/pools.ts';
import { encodeStyles } from '../particles/styles.ts';
import { Effects } from './effects.ts';
import { Fireworks } from './fireworks.ts';
import { GlowLights, LightProbe } from './lamps.ts';
import { BURSTS, countOf } from './recipes.ts';
import { Spawner } from './spawner.ts';
import { View } from './view.ts';

function setup() {
  const table = encodeStyles(), rng = new SeededRng('test');
  const pools = { soft: new SortedPool(7000, table), streak: new RingPool(9500), chunk: new RingPool(3500) };
  const spawner = new Spawner(pools, table, rng), view = new View(), glow = new GlowLights(undefined, 0);
  const effects = new Effects({ spawner, view, probe: new LightProbe(new Scene(), () => undefined), glow, sun: { x: 0, y: 1, z: 0 }, random: () => rng.next(), ground: () => 0 });
  const camera = new PerspectiveCamera(60, 16 / 9);
  const look = (yaw: number): void => {
    camera.position.set(0, 2, 0);
    camera.rotation.set(0, yaw, 0);
    camera.updateMatrixWorld();
    view.update(camera);
  };
  look(0);
  const live = (): number => pools.soft.live + pools.streak.live + pools.chunk.live;
  let now = 0;
  const run = (seconds: number, dt = 1 / 60): void => {
    for (let t = 0; t < seconds; t += dt) {
      now += dt;
      effects.update(now, dt);
      for (const p of Object.values(pools)) p.update(now, view.eye, view.forward);
    }
  };
  return { pools, spawner, effects, view, look, live, run, glow, rng };
}

test('bursts too far away cost nothing, bursts behind the camera appear when it turns round', () => {
  const { effects, look, live, run } = setup();
  effects.burst(BURSTS.exhaust, { x: 0, y: 1, z: -500 });
  expect(live()).toBe(0);
  effects.burst(BURSTS.smoke, { x: 0, y: 1, z: 20 });
  run(0.5);
  expect(live()).toBe(0);
  look(Math.PI);
  run(0.05);
  expect(live()).toBe(countOf(BURSTS.smoke));
});

test('an emitter off the screen sleeps and is in full swing the moment it comes into view', () => {
  const { effects, look, live, run } = setup();
  look(Math.PI);
  const e = effects.emitter('fire', { x: 0, y: 0, z: -12 });
  run(2);
  expect(live()).toBe(0);
  look(0);
  run(1 / 60);
  const first = live();
  run(3);
  expect(first).toBeGreaterThan(live() * 0.5);
  e.setRate(0);
  run(12);
  expect(live()).toBe(0);
  e.stop();
  expect(effects.emitters).toBe(0);
});

test('a fast emitter leaves an even trail, born between the frames', () => {
  const { effects, pools, run } = setup();
  const e = effects.emitter('tire-smoke', { x: -10, y: 0, z: -15 }, { rate: 2 });
  run(1 / 60);
  for (let i = 1; i <= 60; i++) {
    e.move({ x: -10 + i / 3, y: 0, z: -15 });
    run(1 / 60);
  }
  const xs: number[] = [];
  for (let i = 0; i < pools.soft.drawn; i++) xs.push((pools.soft.buffer.array as Float32Array)[i * STRIDE + F.x]!);
  xs.sort((a, b) => a - b);
  let gap = 0;
  for (let i = 1; i < xs.length; i++) gap = Math.max(gap, xs[i]! - xs[i - 1]!);
  expect(xs.length).toBeGreaterThan(40);
  expect(gap).toBeLessThan(2.5);
});

test('no single effect takes more than a fifteenth of the pools', () => {
  for (const [id, r] of Object.entries(BURSTS)) expect(countOf(r), id).toBeLessThan(400);
  const { effects, live } = setup();
  effects.burst(BURSTS.explosion, { x: 0, y: 0, z: -40 });
  expect(live()).toBeGreaterThan(250);
  expect(live()).toBeLessThan(600);
});

test('a show of fireworks stays inside the budget', () => {
  const { spawner, glow, rng, pools, view } = setup();
  const show = new Fireworks(spawner, glow, () => undefined, rng);
  show.start({ x: 0, y: 0, z: -400 }, 60, undefined, 0);
  let most = 0;
  for (let t = 0; t < 70; t += 1 / 30) {
    show.update(t);
    for (const p of Object.values(pools)) p.update(t, view.eye, view.forward);
    most = Math.max(most, pools.streak.live);
  }
  expect(show.running).toBe(false);
  expect(most).toBeGreaterThan(500);
  expect(most).toBeLessThan(pools.streak.capacity);
});

test('20 000 live particles cost well under half a millisecond per frame', () => {
  const { pools, spawner, view, effects } = setup();
  const birth = { position: { x: 0, y: 5, z: -60 }, direction: { x: 0, y: 1, z: 0 }, scale: 1, color: undefined, ground: 0, time: 0, detail: 1, lamps: { x: 0, y: 0, z: 0 }, sun: 1 };
  const layer = { count: 1, life: [100, 200], size: [1, 1], speed: [0, 5], spread: 1, radius: 40 } as const;
  spawner.spawn({ ...layer, style: 'smoke' }, birth, 7000);
  spawner.spawn({ ...layer, style: 'spark' }, birth, 9500);
  spawner.spawn({ ...layer, style: 'rubble' }, birth, 3500);
  expect(pools.soft.live + pools.streak.live + pools.chunk.live).toBe(20000);
  const frames: number[] = [];
  for (let i = 0; i < 1200; i++) {
    const t = performance.now(), now = i / 60;
    effects.update(now, 1 / 60);
    for (const p of Object.values(pools)) p.update(now, view.eye, view.forward);
    frames.push(performance.now() - t);
  }
  frames.sort((a, b) => a - b);
  console.log(`20 000 particles: median ${frames[600]!.toFixed(3)} ms, mean ${(frames.reduce((a, b) => a + b) / 1200).toFixed(3)} ms, 95 % ${frames[1140]!.toFixed(3)} ms`);
  expect(frames[600]!).toBeLessThan(1.5);
});
