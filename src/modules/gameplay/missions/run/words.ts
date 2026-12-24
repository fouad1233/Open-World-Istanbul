import type { InputService, LocalText } from '@contracts';

type Device = InputService['device'];

/** Axes have no single key; the `ui` module only knows actions. */
const AXES: Record<string, Record<Device, LocalText>> = {
  move: { keyboard: { tr: 'W A S D', en: 'W A S D' }, gamepad: { tr: 'sol çubuk', en: 'the left stick' }, touch: { tr: 'sol başparmağın', en: 'your left thumb' } },
  look: { keyboard: { tr: 'fare', en: 'the mouse' }, gamepad: { tr: 'sağ çubuk', en: 'the right stick' }, touch: { tr: 'sağ başparmağın', en: 'your right thumb' } },
  steer: { keyboard: { tr: 'A ve D', en: 'A and D' }, gamepad: { tr: 'sol çubuk', en: 'the left stick' }, touch: { tr: 'sol başparmağın', en: 'your left thumb' } },
  gas: { keyboard: { tr: 'W', en: 'W' }, gamepad: { tr: 'sağ tetik', en: 'the right trigger' }, touch: { tr: 'gaz pedalı', en: 'the gas pedal' } },
  brakes: { keyboard: { tr: 'S', en: 'S' }, gamepad: { tr: 'sol tetik', en: 'the left trigger' }, touch: { tr: 'fren pedalı', en: 'the brake pedal' } },
};

export function withKeys(text: LocalText, device: Device = 'keyboard'): LocalText {
  const fill = (s: string, language: 'tr' | 'en'): string => s.replace(/\{([a-z]+)\}/g, (whole, name: string) => AXES[name]?.[device][language] ?? whole);
  return { tr: fill(text.tr, 'tr'), en: fill(text.en, 'en') };
}

/** Long enough to read aloud. */
export const readingTime = (text: LocalText): number => Math.min(9, 1.5 + Math.max(text.tr.length, text.en.length) / 17);

/** `2:07.4` */
export function lapTime(seconds: number): string {
  const tenths = Math.round(seconds * 10), minutes = Math.floor(tenths / 600);
  return `${minutes}:${String(Math.floor((tenths % 600) / 10)).padStart(2, '0')}.${tenths % 10}`;
}

/** `4:05`, rounded up: zero means over. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
