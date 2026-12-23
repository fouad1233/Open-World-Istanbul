/**
 * Animals with their brains running, in front of a painted set:
 * `npm run -s shot -- page src/modules/gameplay/animals/dev/scene.html --query "scene=square&seconds=20"`.
 * scene = square (150 pigeons, a person running into them at `run` seconds), sky (gulls behind a ferry), street (cats, dogs, a
 * parked car, a wall, steps, chairs), sea (dolphins). view = camera x,y,z, target x,y,z, angle. night=1. seed=n.
 * Without `shot` it runs on.
 */
import * as THREE from 'three/webgpu';
import { Creature } from '../life/creature.ts';
import { Picture } from '../life/picture.ts';
import { Roster } from '../life/roster.ts';
import type { Morsel, Mover, Surroundings, Vessel } from '../life/surroundings.ts';
import { figure, floor, night, query as q, shot, stage } from './stage.ts';

interface Box { x: number; z: number; w: number; d: number; y: number; h: number; color: string }
const name = q.get('scene') ?? 'square', seed = Number(q.get('seed') ?? 1);

const car: Box[] = [
  { x: 3.1, z: -1.4, w: 4.3, d: 1.75, y: 0.35, h: 0.5, color: '#9b2f2b' }, { x: 3.5, z: -1.4, w: 2.2, d: 1.5, y: 0.85, h: 0.55, color: '#32383f' },
  ...[1.8, 4.4].flatMap((x) => [-2.15, -0.65].map((z) => ({ x, z, w: 0.62, d: 0.2, y: 0, h: 0.62, color: '#1c1c1e' }))),
];
const chair = (x: number, z: number): Box[] => [{ x, z, w: 0.42, d: 0.42, y: 0.42, h: 0.05, color: '#8a5a34' }, { x, z: z - 0.2, w: 0.42, d: 0.04, y: 0.47, h: 0.45, color: '#8a5a34' }, ...[-0.18, 0.18].flatMap((a) => [-0.18, 0.18].map((b) => ({ x: x + a, z: z + b, w: 0.04, d: 0.04, y: 0, h: 0.42, color: '#5d3b22' })))];
const SETS: Record<string, Box[]> = {
  street: [
    { x: 0, z: -7, w: 30, d: 1, y: 0, h: 6, color: '#c9a27c' }, { x: -4.6, z: -4.4, w: 5.5, d: 0.35, y: 0, h: 1.05, color: '#a39a8c' },
    ...[0, 1, 2, 3].map((i) => ({ x: 0.2, z: -6.3 + i * 0.32, w: 2.2, d: 0.32, y: 0, h: 0.72 - i * 0.18, color: '#b7b0a4' })),
    ...car, ...chair(-1.9, -2.6), ...chair(-3.1, -2.7), { x: 6.5, z: -6.35, w: 1.3, d: 0.35, y: 0, h: 1.2, color: '#b08d6c' },
  ],
  sky: [{ x: 60, z: -55, w: 200, d: 10, y: 0, h: 14, color: '#b9a184' }],
};
const boxes = SETS[name] ?? [], over = (b: Box, x: number, z: number): boolean => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2;

class PaintedSet implements Surroundings {
  now = 0;
  night = night ? 1 : 0;
  rain = 0;
  wind = { x: 2, y: 0, z: 0 };
  player = { position: { x: 60, y: 0, z: 60 }, velocity: { x: 0, y: 0, z: 0 }, speed: 0, onFoot: true };
  movers: Mover[] = [];
  vessels: Vessel[] = [];
  food: Morsel[] = [];
  readonly wet = name === 'sky' || name === 'sea';
  ground(x: number, z: number, from = 0.3): number {
    let y = 0;
    for (const b of boxes) if (over(b, x, z) && b.y + b.h <= from + 0.01) y = Math.max(y, b.y + b.h);
    return y;
  }
  water(): boolean { return this.wet; }
  walkable(x: number, z: number): number { return this.wet || boxes.some((b) => over(b, x, z) && b.h > 0.4) ? 0 : 1; }
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    for (let i = 1; i <= 20; i++) if (!this.walkable(ax + ((bx - ax) * i) / 20, az + ((bz - az) * i) / 20)) return false;
    return true;
  }
  top(x: number, z: number, from: number): number | null {
    const y = this.ground(x, z, from);
    return y > 0.15 ? y : null;
  }
  animals: readonly Creature[] = [];
  voice(): void {}
  perch(c: Creature, radius: number): ReturnType<Surroundings['perch']> {
    for (let i = 0; i < 40; i++) {
      const b = c.rng.pick(boxes), x = b.x + c.rng.range(-0.5, 0.5) * Math.max(0, b.w - 0.4), z = b.z + c.rng.range(-0.5, 0.5) * Math.max(0, b.d - 0.4), y = this.ground(x, z, 2);
      if (y < 0.25 || Math.hypot(x - c.position.x, z - c.position.z) > radius || this.ground(x + 0.18, z, 2) !== y || this.ground(x - 0.18, z, 2) !== y || this.ground(x, z + 0.06, 2) !== y || this.ground(x, z - 0.06, 2) !== y || this.animals.some((o) => o.perch !== null && Math.hypot(o.position.x - x, o.position.z - z) < 0.6)) continue;
      return { x, y, z, yaw: Math.PI / 2 + (c.rng.chance(0.5) ? Math.PI : 0) + c.rng.range(-0.2, 0.2), release: null };
    }
    return null;
  }
  roost(c: Creature): { x: number; y: number; z: number } | null { return boxes.length ? { x: c.rng.range(-10, 30), y: 14, z: -50.4 } : null; }
}

async function main(): Promise<void> {
  const s = await stage(320, name === 'square' ? 22 : name === 'street' ? 9 : 40), { scene, renderer } = s, w = new PaintedSet(), roster = new Roster(w, undefined, () => {}), picture = new Picture(scene, s.herds), person = figure();
  w.animals = roster.list;
  scene.add(floor(name === 'sky' || name === 'sea' ? 900 : 60, w.wet ? '#2f6079' : name === 'street' ? '#8d877d' : '#b5afa4', 0), person);
  for (const b of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardNodeMaterial({ color: b.color, roughness: 0.85 }));
    mesh.position.set(b.x, b.y + b.h / 2, b.z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  let view = [0, 1.7, 13, 0, 0.6, 0, 45], tick = (_dt: number): void => {};
  if (name === 'square') {
    roster.spawnFlock({ x: 0, y: 0, z: 0 }, 150, 10, seed);
    view = [3, 1.75, 13, 0, 0.9, 0, 50];
    const p = w.player, run = Number(q.get('run') ?? 1e9);
    p.position = { x: 5, y: 0, z: 3 };
    tick = (dt): void => {
      p.speed = w.now > run && w.now < run + 3 ? 5 : 0;
      p.velocity.x = -p.speed;
      p.position.x -= p.speed * dt;
    };
  } else if (name === 'sky') {
    const ship = { position: { x: -160, y: 0, z: -8 }, velocity: { x: 6, y: 0, z: 0 }, yaw: -Math.PI / 2, length: 58 }, hull = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 58), new THREE.MeshStandardNodeMaterial({ color: '#f1ede2' }));
    scene.add(hull);
    person.visible = false;
    w.vessels = [ship];
    for (let i = 0; i < 34; i++) roster.spawn('gull', [-60 + (i % 9) * 13, 0, -45 + (i % 5) * 12], { seed: seed + i });
    view = [0, 6, 26, 2, 11, -20, 50];
    tick = (dt): void => {
      ship.position.x += 6 * dt;
      hull.position.set(ship.position.x, 3, ship.position.z);
      hull.rotation.y = ship.yaw;
    };
  } else if (name === 'sea') {
    person.visible = false;
    const pod = roster.spawnPod({ x: 25, y: 0, z: -12 }, 4, Math.PI / 2, seed, () => {}), eye = { x: 0, z: 0 };
    view = [0, 3, 14, 0, 0.5, -10, 40];
    tick = (): void => {
      eye.x = pod[0]!.position.x;
      eye.z = pod[0]!.position.z;
      view = [eye.x, 3, eye.z + 14, eye.x + 1.5, 0.3, eye.z, 40];
    };
  } else {
    for (let i = 0; i < 11; i++) roster.spawn('cat', [-6 + i * 1.15, 0, -2.4 + (i % 3) * 1.3], { seed: seed * 100 + i });
    for (let i = 0; i < 3; i++) roster.spawn('dog', [-4 + i * 4, 0, 0.9 + (i % 2) * 0.8], { seed: seed * 100 + 50 + i });
    w.player.position = { x: -6.3, y: 0, z: 0.5 };
    view = [-0.6, 1.9, 7.2, -0.3, 0.55, -1.5, 48];
  }

  const camera = new THREE.PerspectiveCamera(view[6], innerWidth / innerHeight, 0.05, 2000), step = (dt: number): void => {
    w.now += dt;
    tick(dt);
    roster.update(dt);
  };
  const draw = (): void => {
    const v = q.get('view')?.split(',').map(Number) ?? view;
    camera.fov = v[6] ?? 45;
    camera.updateProjectionMatrix();
    camera.position.set(v[0]!, v[1]!, v[2]!);
    camera.lookAt(v[3]!, v[4]!, v[5]!);
    camera.updateMatrixWorld();
    person.position.set(w.player.position.x, 0, w.player.position.z);
    picture.draw(roster.list, camera);
    renderer.render(scene, camera);
  };
  const seconds = Number(q.get('seconds') ?? 10);
  if (q.has('shot')) {
    const times: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) {
      const at = performance.now();
      step(1 / 60);
      times.push(performance.now() - at);
    }
    draw();
    const at = performance.now();
    for (let i = 0; i < 50; i++) picture.draw(roster.list, camera);
    const drawMs = (performance.now() - at) / 50;
    draw();
    await s.settled();
    times.sort((a, b) => a - b);
    const modes: Record<string, number> = {};
    for (const c of roster.list) modes[c.mode] = (modes[c.mode] ?? 0) + 1;
    shot.done = { animals: roster.list.length, drawn: picture.counts, updateMs: times[times.length >> 1], drawMs, draws: renderer.info.render.drawCalls, modes };
  } else {
    let last = 0;
    renderer.setAnimationLoop((ms: number) => {
      step(Math.min(0.05, (ms - last) / 1000));
      last = ms;
      draw();
    });
  }
}

main().catch((e: unknown) => (shot.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
