import type { GameSettings, RenderService } from '@contracts';
import '@contracts/ext/heat-test.ts';
import type { Row } from './readings.ts';

/** What does not change during the ride, one line each. */
export interface Facts {
  version: string;
  browser: string;
  system: string;
  chip: string;
  api: string;
  screen: string;
  settings: string;
  measured: string;
  length: string;
}

const COLUMNS = 'time fps worst5% gpu cpu pixels level target calls battery pressure heat';

/** One compact block of text. Built for reading by people who mend the game, so English only. */
export function writeReport(facts: Facts, rows: readonly Row[]): string {
  const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, n = (v: number): string => (v ? v.toFixed(1) : '-');
  const lines = rows.map((r) => [
    clock(r.at), n(r.fps), n(r.worst), n(r.card), n(r.cpu), r.pixels.join('x'), r.level, Math.round(r.target), r.calls,
    r.battery === undefined ? '-' : `${Math.round(r.battery)}${r.charging ? '+' : ''}`, r.pressure ?? '-', r.heat.replaceAll(' ', ''),
  ].join(' '));
  return ['OPEN WORLD ISTANBUL heat test 1', ...Object.entries(facts).map(([k, v]) => `${k}: ${v}`), COLUMNS, ...lines, 'end'].join('\n');
}

const PICTURE = ['quality', 'fpsLimit', 'renderScale', 'viewDistance', 'shadows', 'motionBlur', 'grade', 'fov', 'trafficDensity', 'pedestrianDensity'] as const satisfies ReadonlyArray<keyof GameSettings>;

export const pictureSettings = (all: Readonly<GameSettings>): string => PICTURE.map((k) => `${k}=${all[k] ?? 'auto'}`).join(' ');

/** The answer of the calibration behind the first loading screen. */
export const measured = (fit: RenderService['fit']): string =>
  fit ? `${fit.level} at ${Math.round(fit.scale * 100)} %, ${fit.ms ? `${fit.ms.toFixed(1)} ms at full speed` : 'time unknown'}, for ${fit.pictures} pictures a second` : 'nothing';

/** Day of the release and name of its main file; the server of the page knows both. */
export function gameVersion(): string {
  const file = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src.split('/').at(-1)?.split('?')[0] ?? '?', day = new Date(document.lastModified);
  return `${Number.isNaN(day.getTime()) ? '?' : day.toISOString().slice(0, 16)} ${file}`;
}

/** Newer browsers hide model and version of the system in the usual line and tell them only when asked. */
export async function systemName(): Promise<string> {
  const { userAgentData } = navigator as Navigator & { userAgentData?: { getHighEntropyValues(keys: string[]): Promise<Record<string, unknown>> } };
  const told = await userAgentData?.getHighEntropyValues(['platform', 'platformVersion', 'model', 'architecture']).catch(() => undefined);
  const words = told ? [told.platform, told.platformVersion, told.model, told.architecture] : [navigator.platform];
  return `${words.filter(Boolean).join(' ')}, ${navigator.hardwareConcurrency || '?'} cores, ${(navigator as { deviceMemory?: number }).deviceMemory ?? '?'} GB`;
}

/** WebGPU names only the family of a chip, WebGL often the chip itself. */
export function chipName(known: string): string {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name && name !== known ? `${known} | ${name}` : known;
}
