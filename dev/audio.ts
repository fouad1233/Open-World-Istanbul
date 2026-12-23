/** Sound lab: every sound of the game with sliders, through the real mixing desk. Scripts measure through `window.__audio`. */
import type { SoundHandle } from '@contracts';
import { SURFACE_SOUND_ORDER } from '@contracts/ext/audio.ts';
import { SOUND_IDS, soundInfo } from '@modules/engine/audio/catalogue.ts';
import { ENGINES, type CombustionId } from '@modules/engine/audio/live/engine-specs.ts';
import type { Space } from '@modules/engine/audio/mix/impulse.ts';
import { Stage } from '@modules/engine/audio/mix/stage.ts';
import { renderSound, toWav, type RenderOptions } from './audio-render.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const quiet = (): void => {};
const stage = new Stage({ debug: quiet, info: quiet, warn: console.warn, error: console.error });
const running = new Map<string, SoundHandle>();
let passing: { x: number; id: string } | null = null;

/** Slider name -> range. `revs` is a share of the engine's own range, because a ferry and a racing car have nothing in common. */
const PARAMS: Record<string, [min: number, max: number, start: number, step: number]> = {
  revs: [0, 1, 0, 0.01], load: [0, 1, 0, 0.01], speed: [0, 60, 10, 0.5], surface: [0, SURFACE_SOUND_ORDER.length - 1, 0, 1], slip: [0, 1, 0.7, 0.01], wet: [0, 1, 0, 0.01], intensity: [0, 1, 1, 0.01],
};
const values: Record<string, number> = Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v[2]]));
const place = { distance: 0, volume: 0.8 };

function rpmOf(id: string): number {
  const spec = ENGINES[id.slice(7) as CombustionId], x = values.revs!;
  if (spec) return spec.idle + (spec.redline - spec.idle) * x;
  return id === 'engine.rotor' ? 200 + 190 * x : id === 'engine.jet' ? 2200 + 7800 * x : 14000 * x;
}
function feed(id: string, h: SoundHandle): void {
  for (const [k, v] of Object.entries(values)) if (k !== 'revs') h.setParam(k, v);
  if (id.startsWith('engine.')) h.setParam('rpm', rpmOf(id));
}

function slider(host: HTMLElement, name: string, [min, max, start, step]: readonly number[], changed: (v: number) => void, show = (v: number): string => String(v)): void {
  const label = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output');
  Object.assign(input, { type: 'range', min, max, step, value: start });
  out.value = show(start!);
  input.oninput = () => {
    out.value = show(input.valueAsNumber);
    changed(input.valueAsNumber);
  };
  label.append(name, input, out);
  host.append(label);
}

function toggle(id: string, button: HTMLButtonElement): void {
  stage.unlock();
  const old = running.get(id);
  if (old) {
    old.stop();
    running.delete(id);
    button.ariaPressed = 'false';
    return;
  }
  const position = place.distance > 0 ? { x: place.distance, y: 0, z: -2 } : undefined;
  // Right after the first click the context is still waking up.
  void stage.context!.resume().then(() => {
    const h = stage.play(id, { position });
    if (!soundInfo(id).loop) return;
    feed(id, h);
    running.set(id, h);
    button.ariaPressed = 'true';
  });
}

for (const group of new Set(SOUND_IDS.map((id) => id.split('.')[0]!))) {
  const ids = SOUND_IDS.filter((id) => id.startsWith(`${group}.`));
  const h = document.createElement('h2');
  h.textContent = group;
  $('sounds').append(h);
  for (const id of ids) {
    const b = document.createElement('button');
    b.textContent = id.slice(group.length + 1);
    b.title = `${id}, ${soundInfo(id).bus}, half volume at ${soundInfo(id).ref} m`;
    b.onclick = () => toggle(id, b);
    $('sounds').append(b);
  }
}
for (const [name, range] of Object.entries(PARAMS)) {
  slider($('params'), name, range, (v) => {
    values[name] = v;
    for (const [id, h] of running) feed(id, h);
  }, name === 'surface' ? (v) => SURFACE_SOUND_ORDER[v]! : undefined);
}
slider($('place'), 'distance', [0, 300, 0, 1], (v) => {
  place.distance = v;
  for (const h of running.values()) h.setPosition({ x: v, y: 0, z: -2 });
}, (v) => `${v} m`);
slider($('place'), 'volume', [0, 1, place.volume, 0.01], (v) => stage.setting('master', v));
const spaces = document.createElement('select');
spaces.ariaLabel = 'Space';
for (const s of ['open', 'street', 'tunnel', 'room', 'hall', 'water'] satisfies Space[]) spaces.append(new Option(s));
spaces.onchange = () => stage.setSpace(spaces.value as Space);
$('place').append(spaces);

$('stop').onclick = () => {
  for (const h of running.values()) h.stop();
  running.clear();
  for (const b of $('sounds').querySelectorAll('button')) b.ariaPressed = 'false';
};
$('pass').onclick = () => {
  stage.unlock();
  const id = [...running.keys()].find((k) => k.startsWith('engine.')) ?? 'engine.i4';
  passing = { x: -140, id };
};

let last = performance.now(), analyser: AnalyserNode | null = null, car: SoundHandle | null = null;
const bins = new Uint8Array(1024), scope = $<HTMLCanvasElement>('scope'), g = scope.getContext('2d')!;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (passing && stage.context) {
    passing.x += 25 * dt;
    const at = { x: passing.x, y: 0, z: -5 };
    if (!car) {
      car = stage.play(passing.id, { position: at });
      car.setParam('rpm', ENGINES[passing.id.slice(7) as CombustionId] ? rpmOf(passing.id) * 0.5 + 1500 : 6000);
      car.setParam('load', 0.6);
      car.setParam('speed', 25);
    }
    car.setPosition(at);
    if (passing.x > 140) {
      car.stop(0.3);
      car = passing = null;
    }
  }
  stage.update(dt);
  analyser ??= stage.meter();
  if (analyser) {
    analyser.fftSize = 2048;
    analyser.getByteFrequencyData(bins);
    g.clearRect(0, 0, scope.width, scope.height);
    g.fillStyle = '#f2b544';
    for (let x = 0; x < scope.width; x += 3) {
      // Logarithmic from 30 Hz to 18 kHz.
      const hz = 30 * 600 ** (x / scope.width), v = bins[Math.round((hz / stage.context!.sampleRate) * 2048)]! / 255;
      g.fillRect(x, scope.height * (1 - v), 2, scope.height * v);
    }
    $('status').textContent = `${stage.stats.voices} voices, ${stage.stats.megabytes.toFixed(1)} MB of drawn sounds`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Object.assign(window, {
  __shot: { done: { sounds: SOUND_IDS.length } },
  __audio: {
    ids: SOUND_IDS,
    info: soundInfo,
    stage,
    async wav(id: string, o?: RenderOptions): Promise<string> {
      const bytes = new Uint8Array(toWav(await renderSound(id, o)));
      let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    },
  },
});
