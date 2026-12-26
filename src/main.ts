import type { GameModule, ModuleManifest } from '@contracts';
import { Kernel, type LogLevel, type ModuleSource } from '@core';
import { bootScreen } from './app/boot-screen.ts';

// The folders are the plug-in list: every src/modules/<layer>/<id>/ with a manifest.json takes part.
const manifests = import.meta.glob<ModuleManifest>('./modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('./modules/*/*/index.ts');

const sources = Object.entries(manifests).flatMap(([path, manifest]): ModuleSource[] => {
  const load = code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] | undefined;
  return load ? [{ manifest, load }] : [];
});

const params = new URLSearchParams(location.search);
const list = (name: string): string[] | undefined => params.get(name)?.split(',').filter(Boolean);
const kernel = new Kernel(sources, {
  params,
  only: list('only'),
  disable: list('disable'),
  logLevel: (params.get('log') as LogLevel | null) ?? (import.meta.env.DEV ? 'info' : 'warn'),
  // The screens of new phones run at 120 pictures per second; half of them keep the hand cool and the battery full.
  minFrameMs: matchMedia('(pointer: coarse)').matches ? 14 : 0,
});
/** Console access: `owi.services.get('player')`, `owi.reports`. */
Object.assign(window, { owi: kernel });

const screen = bootScreen(kernel);
try {
  await kernel.boot();
  kernel.run();
  if (params.has('shot')) await (await import('./app/shot.ts')).takeShot(kernel);
  screen.close();
} catch (error) {
  screen.fail(error);
  Object.assign(window, { __shot: { error: String(error instanceof Error ? error.stack : error) } });
  throw error;
}
