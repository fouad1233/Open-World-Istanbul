/**
 * Shows people: `npm run -s shot -- page src/kit/person/dev/people.html --query "set=street&turn=30" --size 1800x900`.
 * `set` = a list of `looks.ts`; `pick=0,3` only these; `turn` = degrees, `0,90,180` = one row each; `lod=0|1|2`; `pose=stand|sit|arms|run|bind`; `close=1` = portraits;
 * `light=day|evening|shade`; `columns`. The report holds build times and triangles.
 */
import * as THREE from 'three/webgpu';
import { buildPerson, createPerson, loadPersonAssets, boneIndex, type BoneName, type PersonLod, type PersonMesh } from '../index.ts';
import { globals } from '../../render/globals.ts';
import { SETS } from './looks.ts';

const q = new URLSearchParams(location.search);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
const RAD = Math.PI / 180;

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

function pose(p: PersonMesh, name: string): void {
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

const LIGHTS = {
  day: { sun: '#fff1dc', power: 3.2, from: [-0.55, 0.95, -0.75], sky: ['#6f9bd0', '#c8d6e2', '#8d877c'], fill: 0.85, back: '#b9c4cc', night: 0 },
  evening: { sun: '#ffb070', power: 2.6, from: [-0.95, 0.24, -0.5], sky: ['#4a5f8c', '#e0a988', '#5a5148'], fill: 0.5, back: '#a48f88', night: 0.4 },
  shade: { sun: '#ffffff', power: 0, from: [0, 1, -0.2], sky: ['#8fb0d8', '#c8d2da', '#7d786e'], fill: 1.0, back: '#a9b2b8', night: 0 },
} as const;

async function main(): Promise<void> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.has('webgl') });
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.append(renderer.domElement);
  await Promise.all([renderer.init(), loadPersonAssets()]);
  const light = LIGHTS[(q.get('light') ?? 'day') as keyof typeof LIGHTS], scene = new THREE.Scene();
  scene.environment = sky(renderer, ...(light.sky as unknown as [string, string, string]), light.fill);
  scene.background = new THREE.Color(light.back);
  globals.night.value = light.night;
  globals.wetness.value = Number(q.get('wet') ?? 0);
  const all = (q.get('set') ?? 'street').split(',').flatMap((set) => SETS[set]!()), chosen = q.get('pick')?.split(',').map(Number) ?? all.map((_, i) => i);
  const turns = (q.get('turn') ?? '0').split(',').map((t) => Number(t) * RAD), picks = turns.flatMap(() => chosen);
  const lod = Number(q.get('lod') ?? 0) as PersonLod, close = q.has('close'), columns = Number(q.get('columns') ?? turns.length > 1 ? chosen.length : Math.min(chosen.length, close ? 6 : 13)), rows = Math.ceil(picks.length / columns);
  const times: number[] = [], triangles: number[] = [];
  const people = picks.map((i) => {
    const look = all[i]!, t = performance.now(), shape = buildPerson(look, lod);
    times.push(performance.now() - t);
    triangles.push(shape.triangles);
    const p = createPerson(look, shape);
    pose(p, q.get('pose') ?? 'stand');
    return p;
  });
  const wide = close ? 0.44 : q.get('pose') === 'arms' || q.get('pose') === 'run' ? 1.15 : 0.82, cellW = innerWidth / columns, cellH = innerHeight / rows;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#8b877f', roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const sun = new THREE.DirectionalLight(light.sun, light.power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.1, far: 12 });
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 2;
  sun.position.set(...(light.from as unknown as [number, number, number])).multiplyScalar(5).add(new THREE.Vector3(0, 0.9, 0));
  sun.target.position.set(0, 0.9, 0);
  scene.add(sun, sun.target);
  renderer.setScissorTest(true);
  // Every person stands alone at the origin: the same light and the same camera for all.
  for (let round = 0; round < 2; round++) {
    renderer.autoClear = false;
    for (let i = 0; i < people.length; i++) {
      const p = people[i]!, h = p.shape.height * p.mesh.scale.y, sitting = q.get('pose') === 'sit' ? 0.4 : 0;
      p.mesh.rotation.y = turns[Math.floor(i / chosen.length)]!;
      scene.add(p.mesh);
      const camera = new THREE.PerspectiveCamera(close ? 24 : 20, cellW / cellH, 0.05, 60);
      const tall = close ? 0.4 : (Math.max(wide / camera.aspect, q.get('pose') === 'arms' ? 2.3 : 1.95)), target = new THREE.Vector3(0, close ? h - 0.135 - sitting * h * 0.6 : tall / 2 - 0.05, 0);
      camera.position.copy(target).add(new THREE.Vector3(0, close ? 0.02 : 0.25, -tall / 2 / Math.tan((camera.fov * RAD) / 2)));
      camera.lookAt(target);
      const x = (i % columns) * cellW, y = Math.floor(i / columns) * cellH;
      renderer.setViewport(x, y, cellW, cellH);
      renderer.setScissor(x, y, cellW, cellH);
      renderer.clear();
      await renderer.renderAsync(scene, camera);
      scene.remove(p.mesh);
    }
  }
  state.done = { people: people.length, buildMs: times.map((t) => +t.toFixed(2)), triangles };
}

main().catch((e: unknown) => {
  state.error = e instanceof Error ? (e.stack ?? e.message) : String(e);
});
