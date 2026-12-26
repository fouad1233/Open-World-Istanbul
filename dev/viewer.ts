/**
 * Shows one model by itself: `dev/viewer.html?src=/src/content/vehicles/x/index.ts`.
 * `tools/qa/shot.mjs model` drives this page. Without `shot` you can orbit with the mouse.
 * Weather: `&wet=1`, `&snow=1`, `&wind=12`, `&time=3` (through `shot -- model ... --query "wet=1"`).
 * `&textures=512` loads the smaller surfaces of phones and weak machines.
 * Free camera: `&eye=x,y,z&focus=x,y,z`. A script that needs several pictures of one model calls
 * `await __shot.show({ night: '1', wet: '1', eye: '2,1.7,-9' })` between screenshots instead of loading the page again.
 */
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Lod, ModelData } from '@contracts';
import { buildModel, type ModelBuilder } from '@kit';
import { createModel, globals, setSurfaceResolution, surfaceArrays } from '@kit/render/index.ts';
import { skyEnvironment } from './sky.ts';

const q = new URLSearchParams(location.search);
const lod = Number(q.get('lod') ?? 0) as Lod;
const views = (q.get('views') ?? 'front-right').split(',');

const state: { done?: unknown; error?: string; show?: (params: Record<string, string>) => Promise<void> } = ((window as unknown as Record<string, unknown>).__shot = {});

function toData(exported: unknown): ModelData {
  const opts = { lod, seed: Number(q.get('seed') ?? 1), livery: q.get('livery') ?? undefined };
  if (typeof exported === 'function') return buildModel((b) => (exported as (b: ModelBuilder, o: unknown) => void)(b, opts), opts);
  const o = exported as { build?: (b: ModelBuilder, opts: unknown) => void; nodes?: unknown };
  if (typeof o?.build === 'function') return buildModel((b) => o.build!(b, opts), opts);
  if (o?.nodes) return o as unknown as ModelData;
  throw new Error('The module must export a builder function, an object with build(), or ModelData');
}

/** Camera direction (towards the camera) and up vector per view. The front of a model is -Z. */
const DIRECTIONS: Record<string, [number, number, number]> = {
  front: [0, 0.08, -1], back: [0, 0.08, 1], right: [1, 0.08, 0], left: [-1, 0.08, 0], top: [0, 1, 0.001],
  'front-right': [0.75, 0.42, -1], 'front-left': [-0.75, 0.42, -1], 'back-right': [0.75, 0.42, 1], 'back-left': [-0.75, 0.42, 1],
  'eye-front': [0.35, 0.02, -1], 'eye-side': [1, 0.02, -0.35], bottom: [0.3, -0.6, -1],
};

async function main(): Promise<void> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.has('webgl') });
  renderer.setPixelRatio(Number(q.get('dpr') ?? 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  document.body.prepend(renderer.domElement);
  await renderer.init();

  setSurfaceResolution(q.has('textures') ? 512 : 1024, renderer);
  const scene = new THREE.Scene();
  const src = q.get('src');
  if (!src) throw new Error('?src= is missing');
  const mod = (await import(/* @vite-ignore */ src)) as Record<string, unknown>;
  const picked = mod[q.get('export') ?? 'default'];
  if (picked === undefined) throw new Error(`No export "${q.get('export') ?? 'default'}" in ${src}; found: ${Object.keys(mod).join(', ')}`);
  const t = performance.now();
  const data = toData(picked);
  const buildMs = performance.now() - t;
  const model = createModel(data);
  const colors = (picked as { colors?: string[] }).colors;
  model.setPaint(q.get('paint') ?? colors?.[0] ?? '#b3261e', q.get('paint2') ?? '#1c1c1e');
  scene.add(model.root);

  if (q.has('nodes')) {
    // `nodes=door_fl:0:1.1:0` rotates a node to check its pivot.
    for (const part of q.get('nodes')!.split(',')) {
      const [name, x, y, z] = part.split(':');
      model.node(name!)?.rotation.set(Number(x), Number(y), Number(z));
    }
  }

  const size = new THREE.Vector3(...data.bounds.max).sub(new THREE.Vector3(...data.bounds.min));
  const center = new THREE.Vector3(...data.bounds.min).addScaledVector(size, 0.5);
  const radius = Math.max(size.length() / 2, 0.05);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(radius * 8, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#8b9096', roughness: 0.95 }));
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);
  if (!q.has('nohuman') && radius > 0.6) {
    // 1.75 m reference figure.
    const human = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.31, 6, 12).translate(0, 0.875, 0), new THREE.MeshStandardNodeMaterial({ color: '#e07b39' }));
    human.position.set(data.bounds.max[0] + 0.7, 0, data.bounds.min[2] + size.z * 0.35);
    human.castShadow = true;
    scene.add(human);
  }

  const sun = new THREE.DirectionalLight('#fff3df');
  sun.position.copy(center).add(new THREE.Vector3(0.65, 1.1, -0.8).multiplyScalar(radius * 2.4));
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = radius * 0.002;
  Object.assign(sun.shadow.camera, { left: -radius * 1.3, right: radius * 1.3, top: radius * 1.3, bottom: -radius * 1.3, near: radius * 0.1, far: radius * 6 });
  scene.add(sun, sun.target);
  const lamps = data.lights.slice(0, 12).map((l) => {
    const p = new THREE.PointLight(l.color, l.intensity, l.range);
    p.position.set(...l.position);
    return p;
  });
  for (const l of lamps) scene.add(l);

  const skies = new Map<boolean, THREE.Texture>();
  /** Everything that changes without building the model again. */
  const setScene = (): void => {
    const night = q.has('night');
    if (!skies.has(night)) skies.set(night, skyEnvironment(renderer, night));
    scene.environment = skies.get(night)!;
    scene.background = new THREE.Color(night ? '#0b1020' : '#aebfcc');
    renderer.toneMappingExposure = night ? 0.9 : 1.15;
    sun.intensity = night ? 0.15 : 3;
    lamps.forEach((l, k) => (l.intensity = night ? data.lights[k]!.intensity : 0));
    globals.night.value = night ? 1 : 0;
    globals.wetness.value = Number(q.get('wet') ?? 0);
    globals.snow.value = Number(q.get('snow') ?? 0);
    globals.wind.value.set(Number(q.get('wind') ?? 1), 0, 0, 0.3);
    globals.time.value = Number(q.get('time') ?? 0);
  };

  const columns = Math.ceil(Math.sqrt(views.length)), rows = Math.ceil(views.length / columns);
  const w = Math.floor(innerWidth / columns), h = Math.floor(innerHeight / rows);
  const point = (name: string): THREE.Vector3 | null => (q.has(name) ? new THREE.Vector3(...q.get(name)!.split(',').map(Number)) : null);
  const aim = (name: string): THREE.PerspectiveCamera => {
    const dir = DIRECTIONS[name];
    if (!dir) throw new Error(`Unknown view "${name}": ${Object.keys(DIRECTIONS).join(', ')}`);
    const target = point('focus') ?? center, eye = point('eye');
    if (eye) {
      const cam = new THREE.PerspectiveCamera(50, w / h, 0.05, radius * 60);
      cam.position.copy(eye);
      cam.lookAt(target);
      return cam;
    }
    const cam = new THREE.PerspectiveCamera(32, w / h, radius * 0.01, radius * 60);
    const d = new THREE.Vector3(...dir).normalize();
    // Frame the box, not the sphere, so long and flat models fill the picture.
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), up = new THREE.Vector3().crossVectors(d, right);
    let half = 0;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5).multiply(size);
      half = Math.max(half, Math.abs(p.dot(up)) + p.dot(d) * 0.28, Math.abs(p.dot(right)) / cam.aspect + p.dot(d) * 0.28);
    }
    cam.position.copy(target).addScaledVector(d, (half * 1.12) / Math.tan((16 * Math.PI) / 180) / Number(q.get('zoom') ?? 1));
    if (cam.position.y < 0.3 && !name.includes('bottom')) cam.position.y = 0.3;
    cam.lookAt(target);
    return cam;
  };
  let cameras = views.map(aim);

  const draw = (): void => {
    renderer.setScissorTest(views.length > 1);
    cameras.forEach((cam, i) => {
      const x = (i % columns) * w, y = Math.floor(i / columns) * h;
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.render(scene, cam);
    });
  };

  const info = {
    triangles: data.triangles, nodes: data.nodes.map((n) => n.name), instances: data.instances.length, colliders: data.colliders.length,
    lights: data.lights.length, signs: data.signs.length, anchors: data.anchors.map((a) => a.name),
    size: size.toArray().map((v) => +v.toFixed(2)), min: data.bounds.min.map((v) => +v.toFixed(2)), buildMs: Math.round(buildMs), lod,
  };
  document.getElementById('info')!.textContent = `${src.replace('/src/', '')}  LOD${lod}  ${data.triangles} triangles  ${info.size.join(' × ')} m  [${views.join(' | ')}]`;

  renderer.autoClear = views.length === 1;
  await surfaceArrays().ready;
  setScene();
  if (q.has('shot')) {
    const picture = async (): Promise<void> => {
      if (views.length > 1) renderer.clear();
      draw();
      await (renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone();
    };
    await picture();
    state.show = async (params) => {
      for (const [name, value] of Object.entries(params)) {
        if (value === '') q.delete(name);
        else q.set(name, value);
      }
      setScene();
      cameras = views.map(aim);
      await picture();
    };
    state.done = info;
  } else {
    const controls = new OrbitControls(cameras[0]!, renderer.domElement);
    controls.target.copy(center);
    renderer.setAnimationLoop((ms: number) => {
      globals.time.value = ms / 1000;
      controls.update();
      draw();
    });
  }
}

main().catch((e: unknown) => {
  state.error = e instanceof Error ? (e.stack ?? e.message) : String(e);
  document.getElementById('info')!.textContent = state.error;
});
