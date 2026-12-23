/**
 * Contact sheet of effects: every row one effect, three moments of its life, next to a 1.75 m figure and a car-sized box.
 * `shot -- page src/modules/engine/vfx/dev/gallery.html --query "fx=explosion,fire&time=22"`
 *
 * Parameters: fx=<ids>, time, weather, at=<moments in seconds, 3 numbers>, lamp=1 (street lamp), near=<metres to the camera>,
 * height, scale, off=<modules to leave out>.
 */
import { BoxGeometry, CapsuleGeometry, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SpotLight, type Scene } from 'three/webgpu';
import type { GameModule, ModuleManifest, VfxId, VfxService, WeatherId } from '@contracts';
import type { AmbientVfxId } from '@contracts/ext/vfx.ts';
import { Kernel, type ModuleSource } from '@core';
import { BURSTS } from '../effects/recipes.ts';

const params = new URLSearchParams(location.search);
const num = (name: string, fallback: number): number => Number(params.get(name) ?? fallback);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});

const manifests = import.meta.glob<ModuleManifest>('/src/modules/engine/{jobs,render,environment,lights,vfx}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/engine/{jobs,render,environment,lights,vfx}/index.ts');
const sources = Object.entries(manifests).filter(([path]) => code[path.replace('manifest.json', 'index.ts')])
  .map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));

/** Seconds after the start that show the effect best, and distance of the camera. Emitters are listed with a `+`. */
const SCENES: Record<string, { at: readonly number[]; near: number; height?: number; direction?: [number, number, number]; scale?: number }> = {
  explosion: { at: [0.06, 0.45, 2.6], near: 19, height: 0.3 }, fire: { at: [0.3, 0.8, 1.6], near: 9 }, smoke: { at: [0.4, 1.5, 3], near: 9 },
  'engine-smoke': { at: [0.3, 1, 2], near: 7, height: 0.9 }, exhaust: { at: [0.12, 0.4, 0.9], near: 4, height: 0.3, direction: [1, 0.1, 0] }, dust: { at: [0.15, 0.6, 1.5], near: 7 },
  'tire-smoke': { at: [0.2, 0.8, 1.7], near: 7, height: 0.1 }, sparks: { at: [0.03, 0.25, 0.7], near: 5, height: 0.5, direction: [0.7, 0.5, 0] },
  splash: { at: [0.12, 0.4, 0.8], near: 7 }, spray: { at: [0.15, 0.45, 0.9], near: 7, direction: [0.3, 1, 0] }, blood: { at: [0.05, 0.16, 0.4], near: 3, height: 1.3, direction: [1, 0.2, 0] },
  debris: { at: [0.12, 0.5, 2], near: 5, height: 0.8, direction: [0, 0.6, 1] }, muzzle: { at: [0.01, 0.035, 0.2], near: 2.6, height: 1.4, direction: [1, 0, 0] },
  steam: { at: [0.3, 0.8, 1.5], near: 3.5, height: 0.9 }, leaves: { at: [0.3, 0.9, 1.8], near: 4.5, height: 1.6 }, confetti: { at: [0.15, 0.6, 1.6], near: 6, height: 1 },
  glass: { at: [0.06, 0.3, 1.5], near: 3.2, height: 1.2, direction: [0.3, 0.2, 0.5] },
  '+fire': { at: [1, 2, 3], near: 9 }, '+engine-smoke': { at: [1, 2, 3], near: 9, height: 0.9 }, '+smoke': { at: [1, 2, 3], near: 14 }, '+steam': { at: [1, 2, 3], near: 3, height: 0.9 },
  '+exhaust': { at: [1, 2, 3], near: 4, height: 0.3, direction: [1, 0, 0] }, '+sparks': { at: [1, 2, 3], near: 5, height: 0.5 }, '+spray': { at: [1, 2, 3], near: 8 },
  fountain: { at: [1, 2, 3], near: 8 }, chimney: { at: [1, 2, 3], near: 16, height: 3 }, fireflies: { at: [1, 2, 3], near: 9 }, 'sea-spray': { at: [0.2, 0.7, 1.3], near: 12, direction: [0, 1, 0.15] },
  manhole: { at: [1, 2, 3], near: 7, height: 0.02 }, 'fire-pit': { at: [1, 2, 3], near: 5 }, fireworks: { at: [3, 4.2, 5.6], near: 330 },
  marks: { at: [1, 2, 3], near: 7 }, everything: { at: [1, 2, 3], near: 30 },
};
const AMBIENT = new Set<string>(['fountain', 'chimney', 'fireflies', 'sea-spray', 'manhole', 'fire-pit']);

function build(scene: Scene): void {
  const plain = (c: string, roughness = 0.85): MeshStandardNodeMaterial => new MeshStandardNodeMaterial({ color: c, roughness });
  const add = (mesh: Mesh, x: number, y: number, z: number): void => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  };
  add(new Mesh(new PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), plain('#77746f')), 0, 0, 0);
  add(new Mesh(new CapsuleGeometry(0.22, 1.31, 6, 16), plain('#e07b39')), -1.7, 0.875, 0.3);
  add(new Mesh(new BoxGeometry(1.8, 1.45, 4.3), plain('#5b7f95', 0.4)), 3.1, 0.75, -1.2);
  add(new Mesh(new BoxGeometry(26, 9, 0.6), plain('#b9a892')), 0, 4.5, -9);
  if (params.has('lamp')) {
    const lamp = new SpotLight('#ffc58a', 260, 30, 1.15, 0.6);
    lamp.position.set(-1, 7, 1.5);
    lamp.target.position.set(-1, 0, 1);
    scene.add(lamp, lamp.target);
  }
}

function start(vfx: VfxService, id: string): (() => void) | undefined {
  const s = SCENES[id]!, scale = num('scale', s.scale ?? 1), position = { x: 0.3, y: s.height ?? 0, z: 0.6 };
  const [x, y, z] = s.direction ?? [0, 1, 0], direction = { x, y, z };
  if (id === 'fireworks') {
    vfx.fireworks?.({ x: 0, y: 0, z: 0 }, { seconds: 40 });
    return undefined;
  }
  if (id === 'marks') {
    for (let i = 0; i < 60; i++) for (const side of [-0.7, 0.7]) vfx.skid(side < 0 ? 1 : 2, { x: -3 + i * 0.11, y: 0, z: 2.2 + side + Math.sin(i * 0.05) * 1.2 }, 0.2, Math.min(1, i / 12));
    vfx.decal('blood', { x: -2.6, y: 0, z: 1.2 }, { x: 0, y: 1, z: 0 });
    vfx.decal('oil', { x: 0.2, y: 0, z: 1.3 }, { x: 0, y: 1, z: 0 });
    vfx.decal('scorch', { x: 0.6, y: 0, z: -2.6 }, { x: 0, y: 1, z: 0 });
    for (let i = 0; i < 9; i++) vfx.decal('bullet', { x: 2.2, y: 0.5 + (i % 3) * 0.35, z: 0 + 0.98 + (i % 2) * 0 }, { x: 0, y: 0, z: 1 }, 0.14 + (i % 4) * 0.03);
    for (let i = 0; i < 8; i++) vfx.decal('bullet', { x: -4 + i * 0.6, y: 1.2 + ((i * 7) % 5) * 0.3, z: -8.7 }, { x: 0, y: 0, z: 1 }, 0.3);
    return undefined;
  }
  if (id === 'everything') {
    const ids = Object.keys(BURSTS) as VfxId[];
    const all = ids.map((k, i) => vfx.emitter(k, { x: -16 + i * 2, y: 0.5, z: 0 }));
    return () => all.forEach((h) => h.stop());
  }
  if (id === 'sea-spray') {
    (vfx as unknown as { wave(at: object, way: object, size: number): void }).wave(position, direction, scale);
    return undefined;
  }
  if (AMBIENT.has(id)) {
    const h = vfx.ambient!(id as AmbientVfxId, position, { scale });
    return () => h.stop();
  }
  if (id.startsWith('+')) {
    const h = vfx.emitter(id.slice(1) as VfxId, position, { scale });
    return () => h.stop();
  }
  vfx.burst(id as VfxId, position, { direction, scale });
  return undefined;
}

async function main(): Promise<void> {
  const kernel = new Kernel(sources, { params, logLevel: 'warn', disable: params.get('off')?.split(',') });
  Object.assign(window, { owi: kernel });
  await kernel.boot();
  // The kernel does not wait for the sprite sheet; a picture has to.
  await (kernel.context.services.get('vfx') as unknown as { prepare(): Promise<void> }).prepare();
  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  if (failed.length) console.error(failed.join('\n'));
  const { time } = kernel, { services } = kernel.context, render = services.get('render'), environment = services.tryGet('environment'), vfx = services.get('vfx');
  build(render.scene);
  if (environment) {
    environment.timeScale = 0;
    environment.setTime(num('time', 14));
    environment.setWeather((params.get('weather') as WeatherId | null) ?? 'few-clouds', 0);
  }
  const { camera } = render, reset = vfx as unknown as { clear(): void };
  const ids = (params.get('fx') ?? 'explosion,fire,smoke').split(',').map((s) => s.replace(' ', '+'));
  // Every picture is drawn at the size it has on the sheet.
  const game = document.getElementById('game')!, wide = params.get('at')?.split(',').length ?? 3;
  if (params.has('shot')) {
    Object.assign(game.style, { inset: 'auto', width: `${Math.floor(innerWidth / wide)}px`, height: `${Math.floor(innerHeight / ids.length)}px` });
    await new Promise((done) => setTimeout(done, 100));
    // Clouds and shadows need a few frames.
    for (let i = 0; i < 3; i++) kernel.step(0.001);
  }
  const sheet = document.createElement('div');
  sheet.id = 'sheet';
  const shots: HTMLElement[] = [], report: Record<string, unknown> = {};
  let columns = 1;
  for (const id of ids) {
    const scene = SCENES[id];
    if (!scene) throw new Error(`Unknown effect "${id}": ${Object.keys(SCENES).join(', ')}`);
    const near = num('near', scene.near), moments = params.get('at')?.split(',').map(Number) ?? scene.at;
    columns = moments.length;
    camera.position.set(near * 0.22, Math.max(1.6, near * 0.16), near);
    camera.lookAt(0.3, id === 'fireworks' ? 135 : Math.max(0.9, near * 0.15), 0);
    camera.updateMatrixWorld();
    reset.clear();
    const stop = start(vfx, id), begin = time.elapsed;
    for (const moment of moments) {
      // The paths are formulas: jumping ahead gives the same picture as playing every frame. Emitters and shows need their frames.
      if (stop || id === 'fireworks') while (time.elapsed - begin < moment - 0.1) (vfx as unknown as { update(dt: number): void }).update(((time.elapsed += 0.05), 0.05));
      time.elapsed = begin + moment - 0.001;
      (vfx as unknown as { update(dt: number): void }).update(0);
      const picture = await render.capture();
      report[`${id} ${moment}`] = { particles: vfx.stats!.particles, drawCalls: vfx.stats!.drawCalls, all: render.renderer.info.render.drawCalls };
      const figure = document.createElement('figure'), img = document.createElement('img'), text = document.createElement('figcaption');
      img.src = URL.createObjectURL(picture);
      await img.decode();
      text.textContent = `${id}  ${moment} s`;
      figure.append(img, text);
      shots.push(figure);
    }
    stop?.();
  }
  sheet.style.gridTemplate = `repeat(${ids.length}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))`;
  sheet.append(...shots);
  document.body.append(sheet);
  state.done = report;
  if (!params.has('shot')) {
    sheet.remove();
    game.removeAttribute('style');
    start(vfx, ids[0]!);
    kernel.run();
  }
}

main().catch((e: unknown) => {
  state.error = String(e instanceof Error ? e.stack : e);
});
