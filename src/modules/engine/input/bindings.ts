/** Which key does what in which context. Plain data and lookups, no DOM. */
import type { ActionId, AxisId, InputContext } from '@contracts';

/** `walk` turns the full deflection of the movement keys into a stroll; it is a modifier of the axes, not an action. */
export type BindingId = ActionId | AxisId | 'walk';

export interface Binding {
  id: BindingId;
  in: readonly InputContext[];
  /** On an axis with a sign in front: `+KeyD`. */
  keys: readonly string[];
}

const FOOT: readonly InputContext[] = ['foot'];
const DRIVE: readonly InputContext[] = ['car', 'boat', 'rail'];
const FLY: readonly InputContext[] = ['plane', 'helicopter'];
const VEHICLE: readonly InputContext[] = [...DRIVE, ...FLY];
const SEATED: readonly InputContext[] = ['activity'];
const PLAY: readonly InputContext[] = ['foot', ...VEHICLE, 'activity'];
const MENU: readonly InputContext[] = ['menu', 'map'];
const ALL: readonly InputContext[] = [...PLAY, ...MENU, 'free'];

/** One id may have several rows; a context finds all rows that name it. */
export const DEFAULT_BINDINGS: readonly Binding[] = [
  { id: 'move-x', in: [...FOOT, ...SEATED, 'map', 'free'], keys: ['+KeyD', '-KeyA', '+ArrowRight', '-ArrowLeft', '+PadLX'] },
  { id: 'move-y', in: [...FOOT, ...SEATED, 'map', 'free'], keys: ['+KeyW', '-KeyS', '+ArrowUp', '-ArrowDown', '+PadLY'] },
  { id: 'look-x', in: ALL, keys: ['+PadRX'] },
  { id: 'look-y', in: ALL, keys: ['+PadRY'] },
  { id: 'walk', in: FOOT, keys: ['AltLeft'] },

  { id: 'jump', in: [...FOOT, 'free'], keys: ['Space', 'PadA'] },
  { id: 'sprint', in: [...FOOT, 'free'], keys: ['ShiftLeft', 'ShiftRight', 'PadL3'] },
  { id: 'crouch', in: [...FOOT, 'free'], keys: ['KeyC', 'ControlLeft', 'PadB'] },
  { id: 'attack', in: FOOT, keys: ['Mouse0', 'PadRT'] },
  { id: 'aim', in: FOOT, keys: ['Mouse2', 'PadLT'] },
  { id: 'reload', in: FOOT, keys: ['KeyR', 'PadX'] },
  { id: 'next-weapon', in: FOOT, keys: ['WheelDown', 'PadRB'] },
  { id: 'prev-weapon', in: FOOT, keys: ['WheelUp', 'PadLB'] },
  { id: 'holster', in: FOOT, keys: ['KeyH'] },
  { id: 'emote', in: FOOT, keys: ['KeyB', 'PadLeft'] },
  { id: 'look-back', in: FOOT, keys: ['Mouse1', 'PadR3'] },

  { id: 'throttle', in: DRIVE, keys: ['+KeyW', '+ArrowUp', '+PadRT'] },
  { id: 'brake', in: DRIVE, keys: ['+KeyS', '+ArrowDown', '+PadLT'] },
  { id: 'steer', in: DRIVE, keys: ['+KeyD', '-KeyA', '+ArrowRight', '-ArrowLeft', '+PadLX'] },
  { id: 'handbrake', in: DRIVE, keys: ['Space', 'PadA', 'PadRB'] },
  { id: 'horn', in: DRIVE, keys: ['KeyH', 'PadL3'] },
  { id: 'siren', in: DRIVE, keys: ['KeyG', 'PadDown'] },

  // Left hand: engine and rudder. Right hand on the arrows: the stick.
  { id: 'throttle', in: FLY, keys: ['+KeyW', '+PadRT'] },
  { id: 'brake', in: FLY, keys: ['+KeyS', '+PadLT'] },
  { id: 'collective', in: ['helicopter'], keys: ['+KeyW', '-KeyS', '+PadRT', '-PadLT'] },
  { id: 'pitch', in: FLY, keys: ['+ArrowDown', '-ArrowUp', '+Numpad5', '+Numpad2', '-Numpad8', '-PadLY'] },
  { id: 'roll', in: FLY, keys: ['+ArrowRight', '-ArrowLeft', '+Numpad6', '-Numpad4', '+PadLX'] },
  { id: 'roll', in: ['plane'], keys: ['+KeyD', '-KeyA'] },
  { id: 'steer', in: FLY, keys: ['+KeyD', '-KeyA', '+PadLX'] },
  { id: 'yaw', in: FLY, keys: ['+KeyQ', '-KeyE', '+PadLB', '-PadRB'] },
  { id: 'yaw', in: ['helicopter'], keys: ['+KeyA', '-KeyD'] },
  { id: 'gear', in: FLY, keys: ['KeyG', 'PadDown'] },
  { id: 'flaps', in: FLY, keys: ['KeyB', 'PadA'] },

  { id: 'attack', in: VEHICLE, keys: ['Mouse0'] },
  { id: 'aim', in: VEHICLE, keys: ['Mouse2'] },
  { id: 'boost', in: VEHICLE, keys: ['ShiftLeft', 'PadB'] },
  { id: 'lights', in: VEHICLE, keys: ['KeyL', 'PadRight'] },
  { id: 'look-back', in: VEHICLE, keys: ['KeyC', 'Mouse1', 'PadR3'] },
  { id: 'radio-next', in: VEHICLE, keys: ['KeyR', 'PadLeft'] },
  { id: 'radio-prev', in: VEHICLE, keys: ['KeyT'] },
  { id: 'zoom-in', in: [...VEHICLE, ...SEATED, 'free'], keys: ['WheelUp'] },
  { id: 'zoom-out', in: [...VEHICLE, ...SEATED, 'free'], keys: ['WheelDown'] },

  { id: 'interact', in: [...FOOT, ...DRIVE, ...SEATED], keys: ['KeyE', 'PadX'] },
  { id: 'enter-exit', in: PLAY, keys: ['KeyF', 'PadY'] },
  { id: 'camera', in: PLAY, keys: ['KeyV', 'PadBack'] },
  { id: 'photo', in: [...PLAY, 'free'], keys: ['KeyP'] },
  { id: 'phone', in: [...PLAY, 'menu'], keys: ['Tab', 'PadUp'] },
  { id: 'inventory', in: [...PLAY, 'menu'], keys: ['KeyI'] },
  { id: 'inventory', in: [...FOOT, ...SEATED], keys: ['PadDown'] },
  { id: 'map', in: [...PLAY, ...MENU], keys: ['KeyM'] },
  { id: 'pause', in: [...PLAY, 'free'], keys: ['Escape', 'PadStart'] },
  { id: 'debug', in: ALL, keys: ['F3'] },
  { id: 'skip', in: [...FOOT, ...VEHICLE, 'free'], keys: ['Backspace'] },
  { id: 'confirm', in: ALL, keys: ['Enter'] },
  { id: 'confirm', in: MENU, keys: ['PadA'] },
  { id: 'cancel', in: MENU, keys: ['Escape', 'Backspace', 'PadB', 'PadStart'] },
  { id: 'cancel', in: SEATED, keys: ['Backspace', 'PadB'] },
  { id: 'zoom-in', in: ['map'], keys: ['WheelUp', 'Equal', 'NumpadAdd', 'PadRT'] },
  { id: 'zoom-out', in: ['map'], keys: ['WheelDown', 'Minus', 'NumpadSubtract', 'PadLT'] },
  { id: 'up', in: PLAY, keys: ['ArrowUp'] },
  { id: 'down', in: PLAY, keys: ['ArrowDown'] },
  { id: 'left', in: PLAY, keys: ['ArrowLeft'] },
  { id: 'right', in: PLAY, keys: ['ArrowRight'] },
  { id: 'up', in: MENU, keys: ['ArrowUp', 'KeyW', 'PadUp', '+PadLY'] },
  { id: 'down', in: MENU, keys: ['ArrowDown', 'KeyS', 'PadDown', '-PadLY'] },
  { id: 'left', in: MENU, keys: ['ArrowLeft', 'KeyA', 'PadLeft', '-PadLX'] },
  { id: 'right', in: MENU, keys: ['ArrowRight', 'KeyD', 'PadRight', '+PadLX'] },
];

export type Changes = Readonly<Record<string, readonly string[]>>;

export interface SignedKey { key: string; sign: 1 | -1 }

export function parseKey(text: string): SignedKey {
  return text.startsWith('-') ? { key: text.slice(1), sign: -1 } : { key: text.replace(/^\+/, ''), sign: 1 };
}

/** Defaults plus what the player changed. A changed id has the same keys in all its contexts. */
export class BindingTable {
  #changes: Changes = {};

  get changes(): Changes {
    return this.#changes;
  }

  set changes(changes: Changes) {
    const known = new Set<string>(DEFAULT_BINDINGS.map((b) => b.id));
    this.#changes = Object.fromEntries(Object.entries(changes).filter(([id, keys]) => known.has(id) && Array.isArray(keys) && keys.every((k) => typeof k === 'string')));
  }

  /** Keys of every id that means something in the context. */
  active(context: InputContext): Map<BindingId, string[]> {
    const out = new Map<BindingId, string[]>();
    for (const b of DEFAULT_BINDINGS) {
      if (!b.in.includes(context)) continue;
      const keys = this.#changes[b.id] ?? b.keys, have = out.get(b.id);
      if (!have) out.set(b.id, [...keys]);
      else if (!this.#changes[b.id]) have.push(...keys);
    }
    return out;
  }

  keys(id: BindingId): readonly string[] {
    return this.#changes[id] ?? [...new Set(DEFAULT_BINDINGS.filter((b) => b.id === id).flatMap((b) => b.keys))];
  }

  all(): Record<string, readonly string[]> {
    return Object.fromEntries([...new Set(DEFAULT_BINDINGS.map((b) => b.id))].map((id) => [id, this.keys(id)]));
  }
}
