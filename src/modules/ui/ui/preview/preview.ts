/**
 * Every screen without a world: `/src/modules/ui/ui/preview/preview.html?scene=drive&lang=en&device=touch&bg=night`.
 * `preview.scene('boat')` in the console switches; with real keys it plays like the game.
 */
import type { GameModule, GameSettings, InputService, ModuleManifest } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import '@contracts/ext/ui.ts';
import '@contracts/ext/hud.ts';
import '@contracts/ext/menus.ts';
import '@contracts/ext/loading.ts';
import { fakeModule, type Fakes } from './fakes.ts';
import { paintScenery, type Scenery } from './scenery.ts';
import { SCENES } from './scenes.ts';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/{ui,engine}/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{ui,engine}/*/index.ts');
/** The input module is the real one: keys, labels and rebinding work as in the game. */
const MINE = ['input', 'ui', 'hud', 'notifications', 'menus', 'loading', 'debug'];
const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;

let fakes!: Fakes;
const sources: ModuleSource[] = Object.entries(manifests).filter(([, m]) => MINE.includes(m.id)).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
const kernel = new Kernel([...sources, fakeModule((f) => (fakes = f))], { params });

const preview = {
  kernel,
  background: (kind: Scenery) => paintScenery(canvas, kind),
  language: (language: GameSettings['language']) => kernel.settings.set('language', language),
  device(device: InputService['device']) {
    Object.assign(kernel.services.tryGet('input') ?? {}, { device });
  },
  scene(name: string) {
    const scene = SCENES[name];
    if (!scene) throw new Error(`Unknown scene "${name}": ${Object.keys(SCENES).join(', ')}`);
    return scene(fakes, kernel.context);
  },
  get fakes() {
    return fakes;
  },
};
Object.assign(window, { preview, owi: kernel });

const background = (): void => preview.background((params.get('bg') as Scenery | null) ?? 'day');
background();
addEventListener('resize', background);
await kernel.boot();
kernel.run();
if (params.has('lang')) preview.language(params.get('lang') as GameSettings['language']);
if (params.has('device')) preview.device(params.get('device') as InputService['device']);
if (params.has('scene')) await preview.scene(params.get('scene')!);
Object.assign(window, { __shot: { done: { scenes: Object.keys(SCENES), reports: [...kernel.reports.values()].filter((r) => r.state !== 'running') } } });
