/**
 * Which buttons lie under the thumb. Places are the middle of a button, counted from the lower corner of its hand in thumb
 * units (about 9 mm), sizes in the same unit. Left-handed play mirrors all of it.
 */
import type { ActionId, AxisId, InputContext, LocalText } from '@contracts';
import type { ICONS } from './icons.ts';

export type Situation = 'foot' | 'armed' | 'swim' | 'air' | 'seated' | 'car' | 'boat' | 'rail' | 'plane' | 'helicopter' | 'passenger';

export interface Button {
  id: string;
  /** Held while the finger is down. */
  action?: ActionId;
  axis?: readonly [AxisId, 1 | -1];
  icon: keyof typeof ICONS;
  label: LocalText;
  x: number;
  /** `x` in left-handed play where left has to stay left. */
  mirror?: number;
  y: number;
  w: number;
  h?: number;
  /** The hand that steers instead of the one with the buttons. */
  steering?: boolean;
  /** Stays on until the next tap. */
  latch?: boolean;
  main?: boolean;
  /** Only shown while this is true. */
  when?: 'vehicle-near' | 'siren' | 'boost';
}

const t = (tr: string, en: string): LocalText => ({ tr, en });
const EXIT: Button = { id: 'exit', action: 'enter-exit', icon: 'exit', label: t('İn', 'Get out'), x: 0.72, y: 3.32, w: 0.96 };
const VIEW: Button = { id: 'view', action: 'camera', icon: 'view', label: t('Görüş', 'View'), x: 1.96, y: 3.3, w: 0.92 };
const GAS: Button = { id: 'gas', axis: ['throttle', 1], icon: 'gas', label: t('Gaz', 'Gas'), x: 0.86, y: 1.5, w: 1.3, h: 2.36, main: true };
const BRAKE: Button = { id: 'brake', axis: ['brake', 1], icon: 'brake', label: t('Fren', 'Brake'), x: 2.34, y: 1.1, w: 1.3, h: 1.56 };
const HORN: Button = { id: 'horn', action: 'horn', icon: 'horn', label: t('Korna', 'Horn'), x: 2.32, y: 2.36, w: 0.92 };
const JUMP: Button = { id: 'jump', action: 'jump', icon: 'jump', label: t('Zıpla', 'Jump'), x: 0.98, y: 0.98, w: 1.42, main: true };
const RUN: Button = { id: 'run', action: 'sprint', icon: 'run', label: t('Koş', 'Run'), x: 2.42, y: 0.8, w: 1.12, latch: true };
const BOARD: Button = { id: 'board', action: 'enter-exit', icon: 'car', label: t('Bin', 'Get in'), x: 0.86, y: 2.5, w: 1.24, when: 'vehicle-near' };
const LEFT: Button = { id: 'yaw-left', axis: ['yaw', 1], icon: 'left', label: t('Sola', 'Left'), x: 3.42, mirror: 2.3, y: 0.76, w: 1.02 }, RIGHT: Button = { id: 'yaw-right', axis: ['yaw', -1], icon: 'right', label: t('Sağa', 'Right'), x: 2.3, mirror: 3.42, y: 0.76, w: 1.02 };

export const BUTTONS: Readonly<Record<Situation, readonly Button[]>> = {
  foot: [JUMP, RUN, BOARD, { id: 'hit', action: 'attack', icon: 'fist', label: t('Vur', 'Hit'), x: 2.18, y: 2.02, w: 1.02 }, { id: 'crouch', action: 'crouch', icon: 'crouch', label: t('Eğil', 'Crouch'), x: 3.5, y: 0.7, w: 0.92, latch: true }],
  armed: [
    { id: 'fire', action: 'attack', icon: 'target', label: t('Ateş', 'Fire'), x: 1.02, y: 1.02, w: 1.5, main: true }, { id: 'aim', action: 'aim', icon: 'scope', label: t('Nişan', 'Aim'), x: 2.52, y: 0.84, w: 1.12, latch: true },
    BOARD, { ...JUMP, x: 2.16, y: 2.08, w: 1.02, main: false }, { ...RUN, x: 3.62, y: 0.72, w: 0.98 }, { id: 'reload', action: 'reload', icon: 'reload', label: t('Doldur', 'Reload'), x: 3.3, y: 1.78, w: 0.92 }, { id: 'holster', action: 'holster', icon: 'holster', label: t('Kaldır', 'Put away'), x: 4.42, y: 1.5, w: 0.86 },
  ],
  swim: [{ ...JUMP, label: t('Yukarı', 'Up'), icon: 'up' }, { id: 'dive', action: 'crouch', icon: 'down', label: t('Dal', 'Dive'), x: 2.42, y: 0.8, w: 1.12 }, { ...RUN, x: 2.18, y: 2.02, w: 1.02 }, BOARD],
  air: [{ ...JUMP, icon: 'parachute', label: t('Paraşüt', 'Parachute') }],
  seated: [{ id: 'up', action: 'cancel', icon: 'up', label: t('Kalk', 'Get up'), x: 0.98, y: 0.98, w: 1.3, main: true }, { ...VIEW, x: 2.3, y: 0.8, w: 1 }],
  car: [GAS, BRAKE, { id: 'hand', action: 'handbrake', icon: 'handbrake', label: t('El freni', 'Handbrake'), x: 3.66, y: 0.78, w: 1.06 }, HORN, EXIT, VIEW, { id: 'siren', action: 'siren', icon: 'siren', label: t('Siren', 'Siren'), x: 3.5, y: 2.02, w: 0.92, when: 'siren' }],
  boat: [GAS, { ...BRAKE, label: t('Geri', 'Back') }, HORN, EXIT, VIEW],
  rail: [GAS, BRAKE, HORN, EXIT, VIEW],
  plane: [{ ...GAS, label: t('Güç', 'Power') }, LEFT, RIGHT, { ...BRAKE, icon: 'down', label: t('Kıs', 'Less'), x: 2.3, y: 1.94, w: 1.02, h: 1.02 }, { id: 'gear', action: 'gear', icon: 'wheels', label: t('Teker', 'Wheels'), x: 3.4, y: 1.86, w: 0.92 }, { id: 'flaps', action: 'flaps', icon: 'flaps', label: t('Flap', 'Flaps'), x: 2.92, y: 2.92, w: 0.9 }, EXIT, { ...VIEW, y: 3.42 }],
  helicopter: [
    { id: 'climb', axis: ['collective', 1], icon: 'up', label: t('Yüksel', 'Climb'), x: 0.9, y: 2.02, w: 1.36, main: true }, { id: 'sink', axis: ['collective', -1], icon: 'down', label: t('Alçal', 'Sink'), x: 0.8, y: 0.74, w: 1.1 },
    LEFT, RIGHT, EXIT, { ...VIEW, x: 1.96, y: 3.1 },
  ],
  passenger: [{ ...EXIT, x: 0.98, y: 0.98, w: 1.3 }, { ...VIEW, x: 2.3, y: 0.8, w: 1 }, { id: 'radio', action: 'radio-next', icon: 'radio', label: t('Radyo', 'Radio'), x: 0.86, y: 2.3, w: 1 }],
};

/** What the other hand does. */
export const STEERING: Readonly<Record<Situation, 'stick' | 'wheel' | 'none'>> = {
  foot: 'stick', armed: 'stick', swim: 'stick', air: 'stick', seated: 'none', car: 'wheel', boat: 'wheel', rail: 'none', plane: 'stick', helicopter: 'stick', passenger: 'none',
};

/** The arrows for those who like neither wheel nor tilt. */
export const ARROWS: readonly Button[] = [
  { id: 'steer-left', axis: ['steer', -1], icon: 'left', label: t('Sola', 'Left'), x: 1, mirror: 2.72, y: 1.06, w: 1.5, steering: true }, { id: 'steer-right', axis: ['steer', 1], icon: 'right', label: t('Sağa', 'Right'), x: 2.72, mirror: 1, y: 1.06, w: 1.5, steering: true },
];

export interface State {
  context: InputContext;
  mode: string;
  /** Somebody else holds the wheel. */
  passenger: boolean;
  gun: boolean;
}

/** Null = nothing to steer: menus, the free camera, after death. */
export function situation({ context, mode, passenger, gun }: State): Situation | null {
  if (mode === 'dead' || context === 'menu' || context === 'map' || context === 'free') return null;
  if (context === 'activity') return 'seated';
  if (context !== 'foot') return passenger ? 'passenger' : context;
  return mode === 'swim' ? 'swim' : mode === 'parachute' ? 'air' : gun ? 'armed' : 'foot';
}

/** Thumb unit in pixels: 9 mm on a phone; on large tablets the buttons do not grow with the glass, upright both hands must fit side by side. */
export const unitFor = (width: number, height: number): number => Math.min(66, width / 7.75, Math.max(44, Math.min(width, height) * 0.135));

/** The box of a button in pixels, from the upper left corner of the screen. */
export function place(b: Button, unit: number, width: number, height: number, leftHanded: boolean, inset: { left: number; right: number; bottom: number }): { x: number; y: number; w: number; h: number } {
  const w = b.w * unit, h = (b.h ?? b.w) * unit, onRight = (b.steering === true) === leftHanded, x = (leftHanded ? b.mirror : undefined) ?? b.x;
  return { x: onRight ? width - inset.right - x * unit - w / 2 : inset.left + x * unit - w / 2, y: height - inset.bottom - b.y * unit - h / 2, w, h };
}
