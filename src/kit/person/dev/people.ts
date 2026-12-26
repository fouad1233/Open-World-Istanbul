/**
 * Shows people: `npm run -s shot -- page src/kit/person/dev/people.html --query "rows=street|faces;close;pick=0,1,2,3" --size 1800x900`.
 * A row = a list of `looks.ts` and options: `pick=0,3`; `turn` = degrees; `lod=0|1|2`; `near=0.8` = metres in the picture, from the crown down; `pose=stand|canonical|bind|sit|arms|reach|run` or a moment of a clip like `walk@0.25`; `close` = portraits; `fine` = the level of the player;
 * `light=day|evening|shade|night`; `zoom=1.6` = nearer. `turn` and `light` may be lists, one value per person: `player;fine;close;pick=0,0;turn=0,90`. `wet=0..1` for the whole page. The report holds build times and triangles.
 */
import * as THREE from 'three/webgpu';
import { buildPerson, createPerson, loadPersonAssets, boneIndex, BONES, type BoneName, type PersonLod, type PersonMesh } from '../index.ts';
import { globals } from '../../render/globals.ts';
import type { CharacterLook } from '@contracts';
import { SETS } from './looks.ts';
import { dressHero, heroPerson, loadHero } from './hero.ts';
import { matricesOf, POSES as CLIPS, poseName } from './layering.ts';

const q = new URLSearchParams(location.search);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
const RAD = Math.PI / 180;

const IDENTITY = Float32Array.from({ length: BONES.length * 16 }, (_, i) => (i % 16 % 5 === 0 ? 1 : 0)), frames: THREE.Matrix4[] = [];

/** Degrees around x, y, z per bone. */
const POSES: Record<string, Partial<Record<BoneName, [number, number, number]>>> = {
  stand: { 'upperarm.l': [2, 0, -7], 'upperarm.r': [-2, 0, 7], 'forearm.l': [14, 0, 0], 'forearm.r': [10, 0, 0], 'thigh.l': [0, 0, -2], 'thigh.r': [0, 0, 2], 'foot.l': [0, 0, 2], 'foot.r': [0, 0, -2] },
  canonical: {},
  bind: { 'upperarm.l': [0, 0, -35], 'upperarm.r': [0, 0, 35], 'forearm.l': [14, 0, 0], 'forearm.r': [14, 0, 0] },
  sit: { 'thigh.l': [88, 6, 0], 'thigh.r': [88, -6, 0], 'shin.l': [-88, 0, 0], 'shin.r': [-88, 0, 0], 'upperarm.l': [28, 0, -8], 'upperarm.r': [28, 0, 8], 'forearm.l': [58, 0, 0], 'forearm.r': [58, 0, 0], spine: [-6, 0, 0] },
  arms: { 'shoulder.l': [0, 0, -18], 'shoulder.r': [0, 0, 18], 'upperarm.l': [0, 0, -142], 'upperarm.r': [0, 0, 142], 'forearm.l': [20, 0, 0], 'forearm.r': [20, 0, 0] },
  reach: { 'upperarm.l': [90, 0, 0], 'upperarm.r': [45, 0, 0], 'forearm.r': [110, 0, 0], head: [0, 25, 0], jaw: [-14, 0, 0] },
  run: { spine: [-10, 8, 0], 'thigh.l': [62, 0, 0], 'shin.l': [-75, 0, 0], 'thigh.r': [-32, 0, 0], 'shin.r': [-40, 0, 0], 'foot.r': [-30, 0, 0], 'toes.r': [25, 0, 0], 'upperarm.r': [48, 0, 6], 'forearm.r': [85, 0, 0], 'upperarm.l': [-50, 0, -10], 'forearm.l': [80, 0, 0] },
};

/** Names with an @ are moments of real movements, see `POSES` in `layering.ts`. */
function bend(p: PersonMesh, name: string): void {
  const clip = CLIPS.findIndex((c) => poseName(c).startsWith(name));
  if (name.includes('@') && clip > 0) {
    const m = matricesOf({ joints: p.shape.joints, inverseBind: IDENTITY })[clip]!, world = new THREE.Matrix4();
    p.bones.forEach((bone, b) => {
      const o = b * 12;
      world.set(m[o]!, m[o + 1]!, m[o + 2]!, m[o + 3]!, m[o + 4]!, m[o + 5]!, m[o + 6]!, m[o + 7]!, m[o + 8]!, m[o + 9]!, m[o + 10]!, m[o + 11]!, 0, 0, 0, 1);
      const parent = BONES[b]![1], local = parent < 0 ? world.clone() : frames[parent]!.clone().invert().multiply(world);
      frames[b] = world.clone();
      local.decompose(bone.position, bone.quaternion, new THREE.Vector3());
    });
    return;
  }
  for (const [bone, [x, y, z]] of Object.entries(POSES[name] ?? {})) p.bones[boneIndex[bone as BoneName]]!.rotation.set(x * RAD, y * RAD, z * RAD);
  if (name === 'sit') p.bones[0]!.position.y -= p.shape.joints[boneIndex['thigh.l'] * 3 + 1]! - p.shape.joints[boneIndex['shin.l'] * 3 + 1]!;
}

function sky(renderer: THREE.WebGPURenderer, top: string, horizon: string, ground: string, power: number): THREE.Texture {
  const scene = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), colors: number[] = [], at = g.getAttribute('position');
  const [a, b, c] = [top, horizon, ground].map((x) => new THREE.Color(x)) as [THREE.Color, THREE.Color, THREE.Color];
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 10, m = y > 0 ? b.clone().lerp(a, y ** 0.6) : b.clone().lerp(c, Math.min(1, -y * 5));
    colors.push(m.r * power, m.g * power, m.b * power);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.BackSide })));
  return new THREE.PMREMGenerator(renderer).fromScene(scene, 0.02).texture;
}

interface Light { sun: string; power: number; from: [number, number, number]; sky: [string, string, string]; fill: number; back: string; night: number }

const LIGHTS: Record<string, Light> = {
  day: { sun: '#fff1dc', power: 3.2, from: [-0.55, 0.95, -0.75], sky: ['#6f9bd0', '#c8d6e2', '#8d877c'], fill: 0.85, back: '#b9c4cc', night: 0 },
  evening: { sun: '#ffb070', power: 2.6, from: [-0.95, 0.24, -0.5], sky: ['#4a5f8c', '#e0a988', '#5a5148'], fill: 0.5, back: '#a48f88', night: 0.4 },
  shade: { sun: '#ffffff', power: 0, from: [0, 1, -0.2], sky: ['#8fb0d8', '#c8d2da', '#7d786e'], fill: 1.0, back: '#a9b2b8', night: 0 },
  /** Below a street lamp. */
  night: { sun: '#ffc98a', power: 2.2, from: [0.5, 1.3, -0.55], sky: ['#0b1020', '#2a2622', '#14110e'], fill: 0.6, back: '#1a1a20', night: 1 },
};

interface Tile { person: PersonMesh; turn: number; pose: string; close: boolean; light: string; zoom: number; x: number; y: number; w: number; h: number }

/** What the rows of the query ask for. */
const rowsOf = (): { option: Map<string, string>; looks: CharacterLook[] }[] => (q.get('rows') ?? 'street').split('|').map((row) => {
  const [set, ...rest] = row.split(';'), option = new Map(rest.map((r) => [r.split('=')[0]!, r.split('=')[1] ?? '1'])), all = SETS[set!]!();
  return { option, looks: (option.get('pick')?.split(',').map(Number) ?? all.map((_, i) => i)).map((i) => all[i]!) };
});

/** `street;turn=30;pose=run|faces;close;pick=0,4,7` = two rows; keys without a value count as 1. */
function tiles(report: { buildMs: number[]; triangles: number[] }): Tile[] {
  const rows = rowsOf();
  // Rows share the height by the shape of their tiles: a portrait is as high as it is wide.
  const tall = rows.map(({ option, looks }) => (option.has('close') ? 1.12 : option.get('pose') === 'run' || option.get('pose') === 'arms' ? 1.6 : 2.1) / looks.length), sum = tall.reduce((a, b) => a + b);
  let y = 0;
  return rows.flatMap(({ option, looks }, r) => {
    const w = innerWidth / looks.length, h = (innerHeight * tall[r]!) / sum, top = y;
    y += h;
    const nth = (key: string, i: number): string | undefined => { const all = option.get(key)?.split(','); return all?.[i % all.length]; };
    return looks.map((look, i) => {
      const t = performance.now(), fine = option.has('fine'), shape = fine ? null : buildPerson(look, Number(option.get('lod') ?? 0) as PersonLod), person = shape ? createPerson(look, shape) : heroPerson(look);
      report.buildMs.push(+(performance.now() - t).toFixed(1));
      report.triangles.push(person.shape.triangles);
      return { person, turn: Number(nth('turn', i) ?? 0) * RAD, pose: option.get('pose') ?? 'stand', close: option.has('close'), light: nth('light', i) ?? 'day', zoom: Number(option.get('zoom') ?? 1), x: i * w, y: top, w, h };
    });
  });
}

async function main(): Promise<void> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.has('webgl') });
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);
  await Promise.all([renderer.init(), loadPersonAssets()]);
  if ((q.get('rows') ?? '').includes('fine')) {
    await loadHero();
    for (const look of rowsOf().flatMap((r) => r.looks)) await dressHero(look);
  }
  const report = { buildMs: [], triangles: [] }, all = tiles(report), scene = new THREE.Scene();
  const skies = new Map([...new Set(all.map((t) => t.light))].map((name) => [name, sky(renderer, ...LIGHTS[name]!.sky, LIGHTS[name]!.fill)]));
  globals.wetness.value = Number(q.get('wet') ?? 0);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#8b877f', roughness: 0.95 }));
  ground.receiveShadow = true;
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 2;
  scene.add(ground, sun, sun.target);
  // Every person stands alone at the origin: the same light and the same camera for all. No await in the loop, or the canvas forgets the tiles.
  renderer.autoClear = false;
  renderer.setScissorTest(true);
  renderer.setClearColor(LIGHTS.day!.back);
  renderer.clear();
  for (const { person: p, turn, pose, close, light: name, zoom, x, y, w, h } of all) {
    const light = LIGHTS[name]!, height = p.shape.height * p.mesh.scale.y, sitting = pose === 'sit' || pose.startsWith('sit-') ? 0.24 * height : 0;
    bend(p, pose);
    p.mesh.rotation.y = turn;
    scene.add(p.mesh);
    scene.environment = skies.get(name)!;
    globals.night.value = light.night;
    const camera = new THREE.PerspectiveCamera(close ? 24 : 20, w / h, 0.05, 60);
    const tall = Math.max(close ? 0.4 : pose === 'arms' ? 2.35 : 1.95, (close ? 0.36 : pose === 'run' || pose === 'arms' ? 1.35 : 0.8) / camera.aspect), middle = new THREE.Vector3(0, close ? height - 0.135 - sitting : tall / 2 - 0.05, 0);
    camera.position.copy(middle).add(new THREE.Vector3(0, close ? 0.02 : 0.25, -tall / 2 / Math.tan((camera.fov * RAD) / 2)));
    camera.lookAt(middle);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    const reach = close ? 0.45 : 1.3;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 12 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.color.set(light.sun);
    sun.intensity = light.power;
    sun.target.position.copy(middle);
    sun.position.set(...light.from).multiplyScalar(5).add(middle);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.render(scene, camera);
    scene.remove(p.mesh);
  }
  await (renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone();
  state.done = report;
}

main().catch((e: unknown) => {
  state.error = e instanceof Error ? (e.stack ?? e.message) : String(e);
});
