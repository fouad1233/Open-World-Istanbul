/**
 * Seats of every kind, a bin and a person without the city: `shot -- page src/modules/gameplay/seating/dev/index.html`.
 * In the console: `await playground.sit('chair')`, `await playground.stand()`, `playground.look('chair', 'side')`.
 */
import { BoxGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import type { GameModule, ModuleManifest } from '@contracts';
import '@contracts/ext/spots.ts';
import { Kernel, type ModuleSource } from '@core';
import { dollManifest, dollModule } from './doll.ts';
import { furnish, PIECES } from './furniture.ts';

const params = new URLSearchParams(location.search);
const state: { done?: unknown; error?: string } = ((window as unknown as Record<string, unknown>).__shot = {});
const USED = ['jobs', 'render', 'environment', 'lights', 'models', 'input', 'physics', 'player', 'camera', 'ui', 'interaction', 'seating', 'litter', 'inventory', 'economy', 'animals', 'entities'];

const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
sources.push({ manifest: dollManifest, load: () => Promise.resolve({ default: dollModule }) });

const kernel = new Kernel(sources, { params, logLevel: 'warn' });
const DT = 1 / 30;
let eye: (() => void) | null = null;

/** Quay rim at z = 11.2, the water 1.1 m below. */
function ground(): void {
  const { services } = kernel.context, { scene } = services.get('render');
  const slab = (color: string, y: number, z: number, d: number): void => {
    const mesh = new Mesh(new BoxGeometry(90, 2, d), new MeshStandardNodeMaterial({ color, roughness: 0.9 }));
    mesh.position.set(14, y - 1, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    services.get('physics').addStatic([{ shape: 'box', center: [14, y - 1, z], halfExtents: [45, 1, d / 2] }], { position: [0, 0, 0], yaw: 0 });
  };
  slab('#8d8a82', 0, 11.2 - 20, 40);
  slab('#2f5f73', -1.1, 11.2 + 20, 40);
}

/** Simulates; the last frame is drawn from the wished eye. */
async function run(seconds: number): Promise<void> {
  const render = kernel.context.services.get('render'), { device } = render.renderer.backend as unknown as { device?: GPUDevice };
  for (let t = 0, i = 0; t < seconds; t += DT, i++) {
    eye?.();
    kernel.step(DT);
    if (i % 5 === 4) await device?.queue.onSubmittedWorkDone();
  }
  await device?.queue.onSubmittedWorkDone();
}

function look(from: 'side' | 'front' | 'game', distance = 2.6): void {
  const { services } = kernel.context, player = services.get('player'), { camera } = services.get('render'), rig = services.tryGet('camera');
  const free = from !== 'game';
  if (rig) rig.mode = free ? 'scripted' : 'follow';
  eye = free
    ? () => {
        const { x, y, z } = player.position, a = player.yaw + (from === 'side' ? Math.PI / 2 : 0.5) + Math.PI;
        camera.position.set(x + Math.sin(a) * distance, y + 1.05, z + Math.cos(a) * distance);
        camera.lookAt(x, y + 0.62, z);
        camera.fov = 45;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
      }
    : null;
}

/** Presses the key like a player and waits until the body rests. Reports where it is relative to the seat. */
async function sit(id: string, n = 0, from?: [number, number]): Promise<unknown> {
  const { services } = kernel.context, player = services.get('player'), input = services.get('input'), piece = PIECES.find((p) => p.id === id)!;
  if (player.mode === 'activity') await stand();
  const s = piece.spots[n]!, x = piece.at[0] + s.position[0], z = piece.at[2] + s.position[2], [dx, dz] = from ?? [0.9, id === 'quay' ? -0.9 : 1.1];
  await player.respawn([x + dx, 0, z + dz]);
  services.tryGet('camera')?.lookTo?.(Math.atan2(dx, dz), -0.1);
  await run(0.5);
  const offered = services.get('interaction').current;
  const prompt = offered && (typeof offered.prompt === 'function' ? offered.prompt() : offered.prompt).tr;
  await press('interact');
  await run(3.2);
  const { position: p } = player;
  return {
    id, prompt, mode: player.mode, animation: player.character.animation,
    body: [p.x - x, p.y - piece.at[1] - s.position[1], p.z - z].map((v) => Number(v.toFixed(3))), yaw: Number(player.yaw.toFixed(2)), input: input.context,
  };
}

async function press(action: 'interact' | 'reload', seconds = 0.1): Promise<void> {
  const input = kernel.context.services.get('input');
  input.inject('playground', { actions: { [action]: true } });
  await run(seconds);
  input.inject('playground', null);
  await run(0.1);
}

/** Pushes the stick forward, as somebody does who has had enough. Reports how far the player gets. */
async function stand(): Promise<unknown> {
  const { services } = kernel.context, player = services.get('player'), input = services.get('input'), { x, z } = player.position;
  input.inject('playground', { axes: { 'move-y': 1 } });
  await run(1.8);
  input.inject('playground', null);
  await run(0.2);
  const p = player.position;
  return { mode: player.mode, moved: Number(Math.hypot(p.x - x, p.z - z).toFixed(2)), y: Number(p.y.toFixed(2)) };
}

async function main(): Promise<void> {
  await kernel.boot();
  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  if (failed.length) throw new Error(failed.join('\n'));
  ground();
  furnish(kernel.context);
  const { services } = kernel.context, environment = services.tryGet('environment');
  environment?.setTime(Number(params.get('time') ?? 15));
  environment?.setWeather('few-clouds', 0);
  await services.get('player').respawn([2, 0, 3]);
  await run(0.3);
  Object.assign(window, { owi: kernel, playground: { kernel, run, look, sit, stand, press } });
  if (params.has('shot')) state.done = [...kernel.reports.values()].map((r) => `${r.id} ${r.state}`);
  else kernel.run();
}

main().catch((e: unknown) => (state.error = e instanceof Error ? (e.stack ?? e.message) : String(e)));
