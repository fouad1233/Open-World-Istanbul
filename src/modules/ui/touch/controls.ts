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
  when?: 'vehicle-near' | 'weapons' | 'siren' | 'gear';
}

const t = (tr: string, en: string): LocalText => ({ tr, en });
const EXIT: Button = { id: 'exit', action: 'enter-exit', icon: 'exit', label: t('İn', 'Get out'), x: 0.85, y: 3.52, w: 1.1 };
const VIEW: Button = { id: 'view', action: 'camera', icon: 'view', label: t('Görüş', 'View'), x: 2.12, y: 3.97, w: 1.1 };
const RADIO: Button = { id: 'radio', action: 'radio-next', icon: 'radio', label: t('Radyo', 'Radio'), x: 3.5, y: 3.5, w: 1.1 };
const GAS: Button = { id: 'gas', axis: ['throttle', 1], icon: 'gas', label: t('Gaz', 'Gas'), x: 0.92, y: 1.5, w: 1.35, h: 2.5, main: true };
const BRAKE: Button = { id: 'brake', axis: ['brake', 1], icon: 'brake', label: t('Fren', 'Brake'), x: 2.5, y: 1.1, w: 1.35, h: 1.7 };
const HAND: Button = { id: 'hand', action: 'handbrake', icon: 'handbrake', label: t('El freni', 'Handbrake'), x: 3.96, y: 0.85, w: 1.15 };
const HORN: Button = { id: 'horn', action: 'horn', icon: 'horn', label: t('Korna', 'Horn'), x: 2.42, y: 2.7, w: 1.1 };
const JUMP: Button = { id: 'jump', action: 'jump', icon: 'jump', label: t('Zıpla', 'Jump'), x: 1, y: 1, w: 1.5, main: true };
const RUN: Button = { id: 'run', action: 'sprint', icon: 'run', label: t('Koş', 'Run'), x: 2.6, y: 0.82, w: 1.15, latch: true };
const HIT: Button = { id: 'hit', action: 'attack', icon: 'fist', label: t('Vur', 'Hit'), x: 2.2, y: 2.15, w: 1.12 };
const BOARD: Button = { id: 'board', action: 'enter-exit', icon: 'car', label: t('Bin', 'Get in'), x: 0.86, y: 2.68, w: 1.3, when: 'vehicle-near' };
/** A tap takes the last weapon or puts it away, a longer press opens the wheel with all of them. */
const WEAPON: Button = { id: 'weapon', action: 'holster', icon: 'holster', label: t('Silah', 'Weapon'), x: 3.6, y: 2.05, w: 1.1, when: 'weapons' };
const LEFT: Button = { id: 'yaw-left', axis: ['yaw', 1], icon: 'left', label: t('Sola', 'Left'), x: 3.72, mirror: 2.42, y: 0.8, w: 1.12 }, RIGHT: Button = { id: 'yaw-right', axis: ['yaw', -1], icon: 'right', label: t('Sağa', 'Right'), x: 2.42, mirror: 3.72, y: 0.8, w: 1.12 };

export const BUTTONS: Readonly<Record<Situation, readonly Button[]>> = {
  foot: [JUMP, RUN, BOARD, HIT, { id: 'crouch', action: 'crouch', icon: 'crouch', label: t('Eğil', 'Crouch'), x: 3.95, y: 0.75, w: 1.1 }, WEAPON],
  armed: [
    { id: 'fire', action: 'attack', icon: 'target', label: t('Ateş', 'Fire'), x: 1.05, y: 1.05, w: 1.6, main: true }, { id: 'aim', action: 'aim', icon: 'scope', label: t('Nişan', 'Aim'), x: 2.75, y: 0.86, w: 1.2, latch: true },
    { ...BOARD, y: 2.8 }, { ...JUMP, x: 2.3, y: 2.25, w: 1.12, main: false }, { ...RUN, x: 4.12, y: 0.76, w: 1.1 }, { id: 'reload', action: 'reload', icon: 'reload', label: t('Doldur', 'Reload'), x: 3.68, y: 2.02, w: 1.1 }, { ...WEAPON, x: 5, y: 1.86 },
  ],
  swim: [{ ...JUMP, label: t('Yukarı', 'Up'), icon: 'up' }, { id: 'dive', action: 'crouch', icon: 'down', label: t('Dal', 'Dive'), x: 2.6, y: 0.82, w: 1.15 }, { ...RUN, label: t('Hızlı', 'Fast'), x: 2.2, y: 2.15, w: 1.12 }, BOARD],
  air: [{ ...JUMP, icon: 'parachute', label: t('Paraşüt', 'Parachute') }],
  seated: [{ id: 'up', action: 'cancel', icon: 'up', label: t('Kalk', 'Get up'), x: 0.98, y: 0.98, w: 1.3, main: true }, { ...VIEW, x: 2.5, y: 0.85 }],
  car: [GAS, BRAKE, HAND, HORN, EXIT, VIEW, RADIO, { id: 'siren', action: 'siren', icon: 'siren', label: t('Siren', 'Siren'), x: 3.9, y: 2.17, w: 1.1, when: 'siren' }],
  // The instruments of boats and aircraft fill the upper corner: nothing reaches up to them.
  boat: [
    { ...GAS, y: 1.1, h: 1.7 }, { ...BRAKE, label: t('Geri', 'Back') }, { ...HAND, icon: 'anchor', label: t('Demir', 'Anchor') }, { ...EXIT, y: 2.7 }, { ...HORN, x: 2.15 }, { ...VIEW, x: 3.45, y: 2.7 },
  ],
  rail: [GAS, BRAKE, HORN, EXIT, VIEW],
  plane: [
    { ...GAS, label: t('Güç', 'Power') }, LEFT, RIGHT, { ...BRAKE, icon: 'down', label: t('Kıs', 'Less'), x: 2.4, y: 2.12, w: 1.12, h: 1.12 }, { id: 'gear', action: 'gear', icon: 'wheels', label: t('Teker', 'Wheels'), x: 3.72, y: 2.12, w: 1.1, when: 'gear' },
    { id: 'flaps', action: 'flaps', icon: 'flaps', label: t('Flap', 'Flaps'), x: 5.02, y: 0.8, w: 1.1 }, { ...EXIT, x: 5.36, y: 3.4 }, { ...VIEW, x: 5.02, y: 2.12 },
  ],
  helicopter: [
    { id: 'climb', axis: ['collective', 1], icon: 'up', label: t('Yüksel', 'Climb'), x: 0.98, y: 2.38, w: 1.5, main: true }, { id: 'sink', axis: ['collective', -1], icon: 'down', label: t('Alçal', 'Sink'), x: 0.9, y: 0.82, w: 1.2 },
    LEFT, RIGHT, { ...EXIT, x: 3.85, y: 2.12 }, { ...VIEW, x: 2.55, y: 2.12 },
  ],
  passenger: [{ ...EXIT, x: 0.98, y: 0.98, w: 1.3 }, { ...VIEW, x: 2.5, y: 0.85 }, { ...RADIO, x: 0.9, y: 2.4 }],
};

/** What the other hand does. */
export const STEERING: Readonly<Record<Situation, 'stick' | 'wheel' | 'none'>> = {
  foot: 'stick', armed: 'stick', swim: 'stick', air: 'stick', seated: 'stick', car: 'wheel', boat: 'wheel', rail: 'none', plane: 'stick', helicopter: 'stick', passenger: 'none',
};

/** The arrows for those who like neither wheel nor tilt. */
export const ARROWS: readonly Button[] = [
  { id: 'steer-left', axis: ['steer', -1], icon: 'left', label: t('Sola', 'Left'), x: 1, mirror: 2.78, y: 1.1, w: 1.55, steering: true }, { id: 'steer-right', axis: ['steer', 1], icon: 'right', label: t('Sağa', 'Right'), x: 2.78, mirror: 1, y: 1.1, w: 1.55, steering: true },
];

export interface State {
  context: InputContext;
  mode: string;
  /** Somebody else holds the wheel. */
  passenger: boolean;
  gun: boolean;
  /** Faster downwards than from any jump: the only thing left to press is the parachute. */
  falling: boolean;
}

/** Null = nothing to steer: menus, the free camera, after death. */
export function situation({ context, mode, passenger, gun, falling }: State): Situation | null {
  if (mode === 'dead' || context === 'menu' || context === 'map' || context === 'free') return null;
  if (context === 'activity') return 'seated';
  if (context !== 'foot') return passenger ? 'passenger' : context;
  return mode === 'swim' ? 'swim' : mode === 'parachute' || falling ? 'air' : gun ? 'armed' : 'foot';
}

/** Thumb unit in pixels: 9 mm on a phone; on large tablets the buttons do not grow with the glass, upright both hands must fit side by side. */
export const unitFor = (width: number, height: number): number => Math.min(66, width / 8.25, Math.max(48, Math.min(width, height) * 0.135));

/** The box of a button in pixels, from the upper left corner of the screen. */
export function place(b: Button, unit: number, width: number, height: number, leftHanded: boolean, inset: { left: number; right: number; bottom: number }): { x: number; y: number; w: number; h: number } {
  const w = b.w * unit, h = (b.h ?? b.w) * unit, onRight = (b.steering === true) === leftHanded, x = (leftHanded ? b.mirror : undefined) ?? b.x;
  return { x: onRight ? width - inset.right - x * unit - w / 2 : inset.left + x * unit - w / 2, y: height - inset.bottom - b.y * unit - h / 2, w, h };
}

/** Where these change into each other the thumbs stay where they are. */
export const ON_LEGS: ReadonlySet<Situation | null> = new Set<Situation>(['foot', 'armed', 'swim', 'air']);

/** A pedal pressed at its lower end is pressed softly. `from` = place of the finger, 0 = lower edge, 1 = upper edge. */
export const pedal = (from: number): number => Math.min(1, Math.max(0.3, 0.3 + (from / 0.45) * 0.7));
