/**
 * The real module on an empty plane, without the city:
 * `npm run -s shot -- page src/modules/engine/characters/dev/crowd.html --query "show=walk&n=200&eye=1.7" --size 1280x720 -o /tmp/crowd.png`
 *
 * `show` = `walk` (n people walk about), `sheet` (kind=<archetype>, 24 of them), `hero` (sitting, running, driving, tea, simit ...),
 * `levels` (the same person as near, middle and far body), `leak` (makes and removes 1000 people).
 * `eye` = height of the camera, `aim` = height it looks at and `pose` = what they do, `wear=headscarf,long-skirt` = only people with these (`sheet`, `close`), `shadows` = metres around the middle that the shadow map covers (read once at the start), `sun=evening`, `webgl`. The report holds draw calls, triangles and milliseconds. `debug=color|normal|relief` shows what
 * the light works with. Several pictures in one session: `--tour views.txt`, one line each: `name show=walk n=200`.
 */
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, type MeshStandardNodeMaterial as Material } from 'three/webgpu';
import { normalView, vec4 } from 'three/tsl';
import type { AnimationId, CharacterHandle, GameModule } from '@contracts';
import { loadPersonLayers } from '@kit/person/index.ts';
import { SeededRng } from '@core';
import people from '../index.ts';
import { REACH } from '../picture.ts';
import type { Characters } from '../service.ts';
import { makeStage, type Stage } from './stage.ts';

let q = new URLSearchParams(location.search);
const num = (name: string, or: number): number => Number(q.get(name) ?? or);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
const crowd = people as GameModule, rng = new SeededRng('crowd');
const KINDS = ['local-man', 'local-man', 'local-woman', 'local-woman', 'local-woman', 'student', 'student', 'tourist', 'police', 'elder-man', 'elder-woman', 'child', 'simit-seller'];

/** Runs the game clock by hand; waits for workers between frames. */
async function run(stage: Stage, seconds: number, each?: (dt: number) => void): Promise<void> {
  for (let t = 0, dt = 1 / 30; t < seconds; t += dt) {
    each?.(dt);
    crowd.lateUpdate!(dt);
    if (stage.waiting() || t < dt * 3) await new Promise((r) => setTimeout(r));
  }
}

async function settle(stage: Stage, service: Characters, each?: (dt: number) => void): Promise<void> {
  for (let i = 0; i < 400; i++) {
    await run(stage, 0.2, each);
    if (!stage.waiting() && service.ready) break;
  }
  // Those close by now ask for their better bodies.
  await run(stage, 1.2, each);
  for (let i = 0; i < 400 && stage.waiting(); i++) await run(stage, 0.1);
  await run(stage, 0.5);
}

const make = (service: Characters, kind: string, seed: number, x: number, z: number, yaw: number, detail: 'hero' | 'crowd' = 'crowd'): CharacterHandle => {
  const p = service.create(service.randomLook(kind, seed), { detail });
  Object.assign(p.position, { x, y: 0, z });
  p.yaw = yaw;
  return p;
};

function walkers(service: Characters, n: number): (dt: number) => void {
  const size = Math.sqrt(n) * 2.4, all = Array.from({ length: n }, (_, i) => {
    const kind = rng.pick(KINDS), p = make(service, kind, i, rng.range(-size, size), 3 - rng.next() * size * 2, rng.chance(0.5) ? rng.range(-0.5, 0.5) : Math.PI + rng.range(-0.5, 0.5));
    const what = rng.next(), speed = service.archetypes.get(kind)?.walkSpeed ?? 1.1, v = what < 0.72 ? speed * rng.range(0.85, 1.15) : what < 0.76 ? 3 : 0;
    if (v) p.play(v > 2.5 ? 'run' : 'walk', { speed: v / (v > 2.5 ? 3.4 : 1.35) });
    else p.play(rng.pick<AnimationId>(['idle', 'idle', 'talk', 'listen', 'phone', 'selfie']));
    if (kind === 'simit-seller') p.hold('simit');
    else if (rng.chance(0.12)) p.play('phone', { upperBody: true });
    else if (rng.chance(0.16)) p.hold(rng.pick(['shopping-bag', 'plastic-bag', 'paper-cup', 'simit', 'handbag', 'bouquet', 'umbrella']));
    return { p, v };
  });
  return (dt) => {
    for (const { p, v } of all) {
      p.position.x -= Math.sin(p.yaw) * v * dt;
      p.position.z -= Math.cos(p.yaw) * v * dt;
    }
  };
}

const POSES: [AnimationId, string | null, boolean?][] = [
  ['idle', null], ['walk', null], ['run', null], ['sprint', null], ['sit', null], ['sit-tea', 'tea'], ['idle', 'tea'], ['stand-eat', 'simit'], ['walk', 'simit'], ['sit-drive', null], ['sit-ride', null],
  ['idle', 'phone', true], ['aim', 'pistol'], ['walk', 'umbrella'], ['walk', 'shopping-bag'], ['talk', null], ['fish', 'fishing-rod'], ['idle', 'tray-teas'],
];

/** What the light works with, without the light. */
function debug(service: Characters, what: string | null): void {
  const m = (service.picture.root.children[0] as Mesh).material as Material;
  m.fragmentNode = what === 'color' ? vec4(m.colorNode as never, 1) : what === 'normal' ? vec4(normalView.mul(0.5).add(0.5), 1) : what === 'relief' ? vec4((m.normalNode as never as typeof normalView).mul(0.5).add(0.5), 1) : null;
  m.needsUpdate = true;
}

const stools: Mesh[] = [];
function stool(stage: Stage, x: number, z: number, height: number): void {
  const box = new Mesh(new BoxGeometry(0.4, height, 0.36), new MeshStandardNodeMaterial({ color: '#7a5a3c', roughness: 0.8 }));
  box.position.set(x, height / 2, z);
  box.castShadow = box.receiveShadow = true;
  stage.scene.add(box);
  stools.push(box);
}

/** Set by `near` and `middle`, to see a coarse body from close by. */
const NORMAL = { ...REACH };

async function present(stage: Stage): Promise<Record<string, unknown>> {
  const service = stage.service<Characters>('characters'), report: Record<string, unknown> = {}, show = q.get('show') ?? 'walk', { camera } = stage, eye = num('eye', 1.7);
  for (const p of [...service.people]) p.dispose();
  for (const s of stools.splice(0)) s.removeFromParent();
  debug(service, q.get('debug'));
  Object.assign(REACH, { near: num('near', NORMAL.near), middle: num('middle', NORMAL.middle) });
  camera.fov = num('fov', 50);
  camera.updateProjectionMatrix();
  camera.position.set(num('x', 0), eye, num('z', 6));
  let each: ((dt: number) => void) | undefined;
  if (show === 'walk') {
    camera.lookAt(0, eye < 3 ? eye - 0.25 : 0, eye < 3 ? -14 : -18);
    each = walkers(service, num('n', 200));
  } else if (show === 'sheet' || show === 'close') {
    const n = num('n', show === 'close' ? 10 : 24), per = Math.ceil(n / (show === 'close' ? 1 : 2)), kinds = q.get('kind')?.split(',') ?? KINDS;
    const words = q.get('wear')?.split(',') ?? [], worn = (kind: string, seed: number): boolean => words.every((w) => JSON.stringify(service.randomLook(kind, seed)).includes(`"${w}"`));
    for (let i = 0, seed = num('seed', 0); i < n; i++, seed++) {
      const kind = kinds[i % kinds.length]!;
      for (let tries = 0; tries < 500 && !worn(kind, seed); tries++) seed++;
      make(service, kind, seed, ((i % per) - (per - 1) / 2) * 0.78, -Math.floor(i / per) * 1.3, Math.PI + num('turn', 0));
    }
    const poses = q.get('pose')?.split(',') as AnimationId[] | undefined;
    if (poses) for (const [i, p] of [...service.people].entries()) {
      const pose = poses[i % poses.length]!;
      p.play(pose);
      if (pose.startsWith('sit')) stool(stage, p.position.x, p.position.z, 0.43);
    }
    camera.position.set(0, num('eye', show === 'close' ? 1.5 : 1.9), num('z', show === 'close' ? 3.4 : 7));
    camera.lookAt(0, num('aim', show === 'close' ? 1.35 : 0.95), -0.6);
  } else if (show === 'hero') {
    const pick = q.get('pick')?.split(',').map(Number) ?? POSES.map((_, i) => i), per = Math.ceil(pick.length / 2);
    pick.forEach((k, i) => {
      const [animation, prop, upper] = POSES[k]!, p = make(service, i % 3 === 1 ? 'local-woman' : 'local-man', 40 + i, ((i % per) - (per - 1) / 2) * 1.3 + (i >= per ? 0.5 : 0), -Math.floor(i / per) * 2, Math.PI - 0.5 + num('turn', 0), i === 0 || pick.length < 12 ? 'hero' : 'crowd');
      if (animation.startsWith('sit')) stool(stage, p.position.x, p.position.z, animation === 'sit-drive' || animation === 'sit-ride' ? 0.28 : 0.43);
      p.play(animation);
      if (prop) p.hold(prop);
      if (upper) p.play('phone', { upperBody: true });
      p.lookAt({ x: camera.position.x, y: 1.6, z: 8 });
    });
    camera.position.set(num('x', 0), num('eye', 1.9), num('z', 7));
    camera.lookAt(num('x', 0), 0.85, -1);
  } else if (show === 'levels') {
    // Forced levels side by side at the distance where they change.
    const looks = [3, 8, 11, 17];
    looks.forEach((s, i) => make(service, KINDS[(s * 5) % KINDS.length]!, s, (i - 1.5) * 1.1, 0, Math.PI + 0.3, 'hero').play('walk', { speed: 0.001 }));
    camera.position.set(0, 1.5, num('z', 9));
    camera.lookAt(0, 0.95, 0);
  } else if (show === 'leak') {
    const before = { ...service.tables.used };
    for (let round = 0; round < 10; round++) {
      const some = Array.from({ length: 100 }, (_, i) => make(service, KINDS[i % KINDS.length]!, (round % 2) * 100 + i, rng.range(-20, 20), -rng.range(0, 40), 0));
      some.forEach((p, i) => { p.play(i % 2 ? 'walk' : 'talk'); if (i % 5 === 0) p.hold('tea'); });
      await run(stage, 0.5);
      some.forEach((p) => p.dispose());
      report[`round ${round}`] = `${service.people.size} left, vertices ${service.tables.used.vertices}, pieces ${service.tables.used.pieces}, rows ${service.tables.used.rows}, objects ${stage.scene.children.length}`;
    }
    report.before = before;
  }
  camera.updateMatrixWorld();
  if (show !== 'leak') await settle(stage, service, each);
  // Processor time of the module alone, without the picture.
  const cost: number[] = [];
  for (let i = 0; i < 120; i++) {
    each?.(1 / 60);
    const t = performance.now();
    crowd.lateUpdate!(1 / 60);
    cost.push(performance.now() - t);
  }
  cost.sort((a, b) => a - b);
  stage.draw();
  const { drawCalls, triangles } = stage.renderer.info.render;
  await (stage.renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone();
  const { picture } = service;
  if (q.has('bench')) {
    const { device } = stage.renderer.backend as unknown as { device: GPUDevice }, times: number[] = [];
    for (let i = 0; i < 14; i++) {
      const t = performance.now();
      stage.renderer.render(stage.scene, camera);
      await device.queue.onSubmittedWorkDone();
      times.push(performance.now() - t);
    }
    report.card = +times.sort((a, b) => a - b)[3]!.toFixed(1);
  }
  if (q.has('shader')) Object.assign(window, { shader: await stage.renderer.debug.getShaderAsync(stage.scene, camera, picture.root.children[0]!) });
  return {
    ...report, ms: { best: +cost[0]!.toFixed(2), middle: +cost[60]!.toFixed(2), slow: +cost[114]!.toFixed(2) }, drawCalls, triangles, people: service.people.size, seen: picture.seen, shaded: picture.shaded,
    live: [...service.people].filter((p) => p.live).length, bodyTriangles: picture.triangles, shadowTriangles: picture.shadowTriangles, tables: service.tables.used, shapes: service.shapes.count, lost: service.shapes.lost,
  };
}

async function main(): Promise<void> {
  const stage = await makeStage(q.has('webgl'), q.get('sun') === 'evening', num('shadows', (q.get('show') ?? 'walk') === 'walk' ? 30 : 8));
  void crowd.init!(stage.ctx);
  await crowd.start!(stage.ctx);
  await loadPersonLayers();
  Object.assign(window, {
    owi: { halt() {}, run() {}, context: { debug: { items: [] }, services: { get: () => ({ compiling: false }) } } },
    __view: async (query: string) => {
      q = new URLSearchParams(query);
      const report = await present(stage);
      console.warn(`${query}: ${JSON.stringify(report)}`);
      return { drawCalls: report.drawCalls, triangles: report.triangles, loading: 0, settled: true };
    },
  });
  state.done = await present(stage);
}

main().catch((e: unknown) => {
  state.error = e instanceof Error ? (e.stack ?? e.message) : String(e);
});
