/**
 * Single plants under the real sky, at any distance and in any level: do two levels look alike where they change, does anything open or jump between them?
 * `window.bench` is driven by `measure.mjs`. The levels only know the uniform `eye`, so the camera can stay where it is while they believe it to be elsewhere.
 */
import { FloatType, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, RenderTarget, Vector3, type Object3D } from 'three/webgpu';
import type { GameModule, ModuleManifest } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { PLANTS, SHAPES } from '@kit/plants/index.ts';
import { surfaceArrays } from '@kit/render/index.ts';
import { globals } from '@kit/render/globals.ts';
import { toBlocks, type Plant } from '../instance.ts';
import { takePictures } from '../picture-atlas.ts';
import { PlantField } from '../plant-field.ts';
import { PlantScene } from '../plant-nodes.ts';
import { COMES, PlantPool } from '../plant-pool.ts';
import { fullWood, sizeFactor } from '../reach.ts';
import { buildShapes } from '../shapes.ts';
import { ViewCone } from '../view-cone.ts';

/** This page tests two modules together; the plants themselves know nothing about the sky. */
const SKY = 'environment';
const params = new URLSearchParams(location.search), page: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
const manifests = import.meta.glob<ModuleManifest>('/src/modules/engine/{jobs,render,environment,lights}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/engine/{jobs,render,environment,lights}/index.ts');
const sources = Object.entries(manifests).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));

/** Size of the scene on the weakest preset of a laptop: what counts there is the size of a leaf in these pixels. */
const WIDTH = 1020, HEIGHT = 637;

interface Look {
  /** Metres from the middle of the plant, degrees away from the sun, height of the eye. */
  distance: number;
  around: number;
  eye?: number;
  fov?: number;
  /** The levels believe to be seen from this distance. */
  as?: number;
  /** Height of the point one looks at, part of the height of the plant. */
  aim?: number;
}
interface Picture { width: number; height: number; data: Float32Array }

const cone = new ViewCone(), fake = new PerspectiveCamera(), focus = new Vector3(), state = { time: 3 as number | null, wind: null as readonly [number, number, number, number] | null, as: 1, coming: 1 };
let field: PlantField, scene: PlantScene, pool: PlantPool, blocks: number[] = [], count = 0, clock = 0;

const bench: ModuleSource = {
  manifest: { id: 'bench', layer: 'engine', title: { tr: 'Tezgâh', en: 'Bench' }, summary: 'Plants on trial', provides: [], requires: ['render', SKY], optional: [], emits: [], listens: [], order: 90 } as unknown as ModuleManifest,
  load: () => Promise.resolve({
    default: {
      lateUpdate() {
        if (!field) return;
        const render = kernel.context.services.get('render'), { camera } = render;
        if (state.time !== null) globals.time.value = state.time;
        if (state.wind) globals.wind.value.set(...state.wind);
        camera.updateMatrixWorld();
        fake.copy(camera);
        fake.clearViewOffset();
        fake.position.sub(focus).multiplyScalar(state.as).add(focus);
        fake.updateMatrixWorld();
        scene.coming.value = state.coming;
        field.look(fake, HEIGHT);
        cone.set(fake);
        field.list(cone, render.quality.shadowDistance);
      },
    },
  }),
};
const kernel = new Kernel([...sources, bench], { params, logLevel: 'warn' });

function plant(list: readonly Plant[]): void {
  if (blocks.length) pool.remove(blocks, count);
  blocks = pool.add(toBlocks(list, [1.01], (s) => SHAPES[s]!.height, 0, 0));
  count = list.length;
  pool.show(blocks, true);
  pool.arrive((clock += 1000), 450);
  if (state.coming < 1) for (const b of blocks) pool.shown[b] = COMES;
}

function look(shape: number, o: Look, scale = 1): void {
  const { services } = kernel.context, { camera } = services.get('render'), sun = services.get(SKY).sunDirection, a = Math.atan2(sun.x, sun.z) + (o.around * Math.PI) / 180, h = SHAPES[shape]!.height * scale;
  focus.set(0, h * 0.4, 0);
  const eye = o.eye ?? 2.2, flat = Math.sqrt(Math.max(1, o.distance ** 2 - (eye - focus.y) ** 2));
  camera.position.set(Math.sin(a) * flat, eye, Math.cos(a) * flat);
  camera.fov = o.fov ?? 62;
  camera.lookAt(0, h * (o.aim ?? 0.5), 0);
  camera.updateProjectionMatrix();
  state.as = (o.as ?? o.distance) / o.distance;
}

async function steps(n: number, dt = 1 / 60): Promise<void> {
  const render = kernel.context.services.get('render'), device = (render.renderer.backend as unknown as { device?: GPUDevice }).device;
  for (let i = 0; i < n || render.compiling > 0; i++) {
    kernel.step(dt);
    await device?.queue.onSubmittedWorkDone();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const target = new RenderTarget(16, 16, { type: FloatType });
const lit = (o: Object3D): boolean => {
  let found = false;
  o.traverse((c) => void (found ||= (c as { isLight?: boolean }).isLight === true));
  return found;
};

/** The plants alone, linear light, alpha 0 where one sees past them. `size` pixels round the middle of the picture. */
async function alone(size: readonly [number, number]): Promise<Picture> {
  const { renderer, scene: stage, camera } = kernel.context.services.get('render'), [width, height] = size;
  const hidden = stage.children.filter((c) => c.visible && c !== field.root && !lit(c)), before = { alpha: renderer.getClearAlpha(), target: renderer.getRenderTarget(), aspect: camera.aspect, back: stage.background, node: stage.backgroundNode };
  for (const c of hidden) c.visible = false;
  camera.aspect = WIDTH / HEIGHT;
  camera.setViewOffset(WIDTH, HEIGHT, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height);
  target.setSize(width, height);
  stage.background = null;
  stage.backgroundNode = null;
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(target);
  renderer.render(stage, camera);
  renderer.setRenderTarget(before.target);
  renderer.setClearAlpha(before.alpha);
  Object.assign(stage, { background: before.back, backgroundNode: before.node });
  camera.clearViewOffset();
  camera.aspect = before.aspect;
  camera.updateProjectionMatrix();
  for (const c of hidden) c.visible = true;
  const data = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height)) as Float32Array;
  return { width, height, data: data.slice() };
}

/** Grows (or shrinks) a mask by `r` pixels. */
function grow(m: Uint8Array, w: number, h: number, r: number, value: 0 | 1): Uint8Array {
  const pass = (from: Uint8Array, dx: number, dy: number): Uint8Array => {
    const to = new Uint8Array(from.length).fill(1 - value);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = -r; k <= r; k++) {
      const a = x + dx * k, b = y + dy * k;
      if (a >= 0 && b >= 0 && a < w && b < h && from[b * w + a] === value) {
        to[y * w + x] = value;
        break;
      }
    }
    return to;
  };
  return pass(pass(m, 1, 0), 0, 1);
}

export interface Numbers { area: number; outline: number; light: number; color: number[] }
const mask = (p: Picture): Uint8Array => Uint8Array.from({ length: p.width * p.height }, (_, i) => (p.data[i * 4 + 3]! > 0.5 ? 1 : 0));
const closed = (p: Picture): Uint8Array => grow(grow(mask(p), p.width, p.height, 3, 1), p.width, p.height, 3, 0);

function numbers(p: Picture): Numbers {
  const m = mask(p), sum = [0, 0, 0];
  let area = 0;
  for (let i = 0; i < m.length; i++) if (m[i]) {
    area++;
    for (let k = 0; k < 3; k++) sum[k]! += p.data[i * 4 + k]!;
  }
  const color = sum.map((s) => s / Math.max(1, area));
  return { area, outline: closed(p).reduce((a, v) => a + v, 0), light: 0.2126 * color[0]! + 0.7152 * color[1]! + 0.0722 * color[2]!, color };
}

/** Shared part of two masks: 1 = the same. `holes` = part of what both show that is missing in `mix`. */
function shared(a: Picture, b: Picture, mix?: Picture): { outline: number; pixels: number; holes: number } {
  const [ma, mb, ca, cb] = [mask(a), mask(b), closed(a), closed(b)], mm = mix && mask(mix), n = [0, 0, 0, 0, 0];
  for (let i = 0; i < ma.length; i++) {
    n[0]! += ca[i]! & cb[i]!;
    n[1]! += ca[i]! | cb[i]!;
    n[2]! += ma[i]! & mb[i]!;
    n[3]! += ma[i]! | mb[i]!;
    if (mm && ma[i]! & mb[i]! && !mm[i]) n[4]!++;
  }
  return { outline: n[0]! / n[1]!, pixels: n[2]! / n[3]!, holes: n[4]! / Math.max(1, n[2]!) };
}

/** As a PNG in base64; `bright` = light that becomes white. Empty places are sky blue. */
async function png(p: Picture, bright: number): Promise<string> {
  const canvas = new OffscreenCanvas(p.width, p.height), g = canvas.getContext('2d')!, out = g.createImageData(p.width, p.height);
  for (let i = 0; i < p.width * p.height; i++) {
    const solid = p.data[i * 4 + 3]! > 0.5;
    for (let k = 0; k < 3; k++) out.data[i * 4 + k] = solid ? 255 * Math.min(1, p.data[i * 4 + k]! / bright) ** (1 / 2.2) : [116, 153, 199][k]!;
    out.data[i * 4 + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

async function main(): Promise<void> {
  await kernel.boot();
  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  if (failed.length) throw new Error(failed.join('\n'));
  const { services, settings } = kernel.context, render = services.get('render'), environment = services.get(SKY);
  if (params.has('renderScale')) settings.set('renderScale', Number(params.get('renderScale')));
  await surfaceArrays().ready;
  const { quality } = render, high = quality.level === 'high' || quality.level === 'ultra', shapes = buildShapes();
  pool = new PlantPool(1);
  scene = new PlantScene(shapes.vertices, shapes.sizes);
  scene.full.value = fullWood(quality.nearRadius);
  scene.shadowReach.value = quality.shadowDistance * 1.05;
  field = new PlantField(scene, pool, takePictures(render.renderer, scene, high ? [64, 96] : [40, 60]), { data: new Float32Array(), bounds: new Float32Array(), count: 0, tiles: new Int16Array() });
  render.scene.add(field.root);
  const ground = new Mesh(new PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial({ color: '#77756d', roughness: 0.95 }));
  ground.receiveShadow = true;
  render.scene.add(ground);
  environment.timeScale = 0;
  environment.setTime(Number(params.get('time') ?? 12));
  environment.setWeather('clear', 0);
  plant([{ x: 0, y: 0, z: 0, shape: 0, yaw: 0, scale: 1, rank: 0 }]);
  look(0, { distance: 25, around: 60 });
  await steps(4);
  Object.assign(window, { owi: kernel, bench: { state, plant, look, steps, at: (x: number, y: number, z: number) => new Vector3(x, y, z).project(render.camera).toArray(), alone, numbers, shared, png, mask, SHAPES, PLANTS, sizeFactor, scene, pool, field: () => field, render, environment, globals, kernel } });
  page.done = { plants: SHAPES.length, scene: render.sceneSize, canvas: [render.renderer.domElement.width, render.renderer.domElement.height] };
}

main().catch((e: unknown) => (page.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
