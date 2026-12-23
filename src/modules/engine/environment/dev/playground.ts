/**
 * Sky, weather, shadows and lamps without the city: a square with test objects, a street with 200 lamps and hills at
 * known distances. `shot -- page src/modules/engine/environment/dev/index.html --query "time=19&heading=270"`.
 *
 * Parameters: every field of `View` below, and `set=empty` for the bare plain.
 */
import { BoxGeometry, Color, ConeGeometry, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, type Node, type Scene } from 'three/webgpu';
import { color, mix, smoothstep } from 'three/tsl';
import type { GameModule, LightService, ModuleManifest, WeatherId } from '@contracts';
import { hash2, Kernel, type ModuleSource } from '@core';
import { globals } from '@kit/render/globals.ts';

const params = new URLSearchParams(location.search);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});

const manifests = import.meta.glob<ModuleManifest>('/src/modules/engine/{jobs,render,environment,lights}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/engine/{jobs,render,environment,lights}/index.ts');
const sources = Object.entries(manifests).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));

/** This page tests two modules together; the environment module itself knows nothing about lamps. */
const LAMPS = 'lights';

/** Asphalt that shines when wet and whitens in snow: a stand-in for the real materials. */
function wetGround(base: string): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const dry = color(base), wet = dry.mul(0.45);
  m.colorNode = mix(mix(dry, wet, globals.wetness), color('#e9eef4'), smoothstep(0, 0.8, globals.snow)) as unknown as Node<'color'>;
  m.roughnessNode = mix(mix(0.92, 0.12, globals.wetness), 0.8, globals.snow) as unknown as Node<'float'>;
  return m;
}

function build(scene: Scene): void {
  // Small faces near by, huge ones far away: positions inside a single huge triangle are metres off.
  const plain90 = new PlaneGeometry(2, 2, 72, 72).rotateX(-Math.PI / 2), at = plain90.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setXYZ(i, 45000 * Math.sign(at.getX(i)) * Math.abs(at.getX(i)) ** 3.2, 0, 45000 * Math.sign(at.getZ(i)) * Math.abs(at.getZ(i)) ** 3.2);
  const ground = new Mesh(plain90, wetGround('#6d6c68'));
  ground.receiveShadow = true;
  scene.add(ground);
  const plain = (c: string, roughness = 0.9, metalness = 0): MeshStandardNodeMaterial => new MeshStandardNodeMaterial({ color: c, roughness, metalness });
  const add = (mesh: Mesh, x: number, y: number, z: number): Mesh => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const set = params.get('set') ?? 'square';
  // Hills 3 to 40 km away in all directions, to judge the haze.
  for (let i = 0; i < 48; i++) {
    const far = [3000, 6000, 12000, 22000, 38000][i % 5]!, a = i * 0.77, high = far * (0.018 + 0.022 * hash2(i, 1));
    const hill = new Mesh(new ConeGeometry(far * 0.16, high, 24, 1), plain('#4f5b3c'));
    hill.position.set(Math.sin(a) * far, high / 2 - 3, -Math.cos(a) * far);
    scene.add(hill);
  }
  if (set === 'empty') return;
  // Blocks along a street that runs north to south, 14 m wide.
  const block = new BoxGeometry(1, 1, 1);
  const walls = new InstancedMesh(block, plain('#cfc3ae'), 160);
  for (let i = 0; i < 160; i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), h = 9 + 14 * hash2(i, 5), w = 14 + 6 * hash2(i, 6);
    walls.setMatrixAt(i, new Matrix4().makeScale(12, h, w).setPosition(side * (15 + 0.8 * hash2(i, 8)), h / 2, -40 - row * 21));
    walls.setColorAt(i, new Color().setHSL(0.06 + 0.07 * hash2(i, 2), 0.35, 0.55 + 0.25 * hash2(i, 3)));
  }
  walls.castShadow = walls.receiveShadow = true;
  scene.add(walls);
  add(new Mesh(block, plain('#b7b2a8')), 0, 60, -2300).scale.set(40, 120, 40);
  // The square: matt, metal, glass, paint, thin poles.
  add(new Mesh(new SphereGeometry(1.2, 48, 32), plain('#ffffff')), -5.5, 1.2, -14);
  add(new Mesh(new SphereGeometry(1.2, 48, 32), plain('#ffffff', 0.05, 1)), -2.5, 1.2, -14);
  add(new Mesh(new SphereGeometry(1.2, 48, 32), new MeshPhysicalNodeMaterial({ color: '#8e1620', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 })), 0.5, 1.2, -14);
  add(new Mesh(new SphereGeometry(1.2, 48, 32), plain('#1c1c1e', 0.4)), 3.5, 1.2, -14);
  add(new Mesh(new BoxGeometry(2.4, 6, 0.2), plain('#30414d', 0.04, 0.9)), 6.5, 3, -15);
  for (let i = 0; i < 6; i++) add(new Mesh(new BoxGeometry(0.12, 4, 0.12), plain('#454545')), -7 + i * 3, 2, -19);
  add(new Mesh(new IcosahedronGeometry(3, 2), plain('#4c6b33')), -10, 6, -26);
  add(new Mesh(new BoxGeometry(0.5, 4, 0.5), plain('#5a4632')), -10, 2, -26);
}

function buildLamps(scene: Scene, lights: LightService): void {
  const count = 200, lampMaterial = new MeshStandardNodeMaterial({ color: '#222222' });
  const pole = new InstancedMesh(new BoxGeometry(0.14, 8, 0.14), new MeshStandardNodeMaterial({ color: '#3c4043' }), count);
  lampMaterial.emissiveNode = color('#ffc98a').mul(globals.night).mul(6) as unknown as Node<'color'>;
  const lamp = new InstancedMesh(new BoxGeometry(0.7, 0.12, 0.3), lampMaterial, count);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1, z = 10 - Math.floor(i / 2) * 17, x = side * 6;
    pole.setMatrixAt(i, new Matrix4().makeTranslation(x + side * 0.6, 4, z));
    lamp.setMatrixAt(i, new Matrix4().makeTranslation(x, 8, z));
    lights.add({ position: [x, 7.9, z], color: i % 9 === 4 ? '#e8f0ff' : '#ffbe78', intensity: 160, range: 26, when: 'night', direction: [0, -1, 0], angle: 1.25 });
  }
  scene.add(pole, lamp);
}

interface View {
  time?: number;
  weather?: WeatherId;
  date?: string;
  heading?: number;
  pitch?: number;
  height?: number;
  x?: number;
  z?: number;
  fov?: number;
  /** Seconds to simulate after the jump: rain needs drops in the air, blending needs time. */
  run?: number;
  /** Game minutes per second while simulating. */
  scale?: number;
}

const kernel = new Kernel(sources, { params, logLevel: 'warn', only: params.get('only')?.split(','), disable: params.get('disable')?.split(',') });

/** Applies a view, simulates and waits until the picture is complete. */
async function show(view: View): Promise<unknown> {
  const { services } = kernel.context, render = services.get('render'), environment = services.get('environment'), { camera } = render;
  environment.timeScale = view.scale ?? 0;
  if (view.date) environment.setDate?.(...(view.date.split('-').map(Number) as [number, number, number]));
  environment.setTime(view.time ?? 11);
  environment.setWeather(view.weather ?? 'few-clouds', 0);
  camera.position.set(view.x ?? 0, view.height ?? 1.7, view.z ?? 0);
  camera.rotation.set(((view.pitch ?? 0) * Math.PI) / 180, (-(view.heading ?? 0) * Math.PI) / 180, 0, 'YXZ');
  camera.fov = view.fov ?? 60;
  camera.updateProjectionMatrix();
  const frames = Math.round((view.run ?? 0) * 30), device = (render.renderer.backend as unknown as { device?: GPUDevice }).device;
  for (let i = 0; i < frames + 2; i++) {
    kernel.step(i < 2 ? 0.001 : 1 / 30);
    if (i % 3 === 2) await device?.queue.onSubmittedWorkDone();
  }
  await device?.queue.onSubmittedWorkDone();
  await new Promise((r) => requestAnimationFrame(r));
  return {
    ...render.stats, night: environment.night, sun: [environment.sunDirection.x, environment.sunDirection.y, environment.sunDirection.z].map((v) => Number(v.toFixed(2))),
    ms: Object.fromEntries([...kernel.reports.values()].map((r) => [r.id, Number(r.frameMs.toFixed(3))])),
  };
}

async function main(): Promise<void> {
  await kernel.boot();
  const { services } = kernel.context, { scene } = services.get('render');
  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  if (failed.length) throw new Error(failed.join('\n'));
  build(scene);
  const lights = services.tryGet(LAMPS);
  if (lights && (params.get('set') ?? 'square') !== 'empty') buildLamps(scene, lights);
  const view: Record<string, unknown> = Object.fromEntries([...params].map(([k, v]) => [k, Number.isNaN(Number(v)) ? v : Number(v)]));
  const done = await show(view as View);
  // Tools take many pictures in one page: `await playground.show({ time: 19, heading: 270 })`.
  Object.assign(window, { owi: kernel, playground: { show, kernel } });
  if (params.has('shot')) state.done = done;
  else {
    services.get('environment').timeScale = (view as View).scale ?? 0.5;
    kernel.run();
  }
}

main().catch((e: unknown) => (state.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
