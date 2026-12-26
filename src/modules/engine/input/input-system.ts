import type { ActionId, AxisId, GameContext, InputContext, InputService, Unsubscribe } from '@contracts';
import '@contracts/ext/touch.ts';
import { clamp } from '@core';
import { BindingTable, parseKey, type BindingId } from './bindings.ts';
import { readGamepad } from './gamepad.ts';
import { glassName, KeyNames } from './labels.ts';

type Injected = NonNullable<Parameters<InputService['inject']>[1]>;

/** One physical key, button, stick axis, or one injected action (`@jump`). */
interface Key {
  /** Held right now, as told by events. */
  held: boolean;
  /** Went down since the last frame; keeps a tap alive that was shorter than a frame. */
  tapped: boolean;
  /** -1..1 this frame. */
  value: number;
  /** Beyond the threshold in + or - direction, this frame and the last one. */
  down: -1 | 0 | 1;
  was: -1 | 0 | 1;
}

interface Bound { key: Key; sign: 1 | -1 }

const PRESSED = 0.45;
/** Radians per pixel at sensitivity 1. */
const MOUSE = 0.0021;
/** Radians per second at full deflection. */
const STICK_X = 3.4, STICK_Y = 2.2;
/** Share of full deflection while the walk key is held. */
const STROLL = 0.47;
const NONE: readonly Bound[] = [];

/** Merges all devices once per frame, before any other module runs, so nobody sees input one frame late. */
export class InputSystem implements InputService {
  readonly look = { x: 0, y: 0 };
  readonly names = new KeyNames();
  device: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';
  /** Set by the browser part. */
  pointer: { request(): void; release(): void } | null = null;

  readonly #ctx: Pick<GameContext, 'settings' | 'log'>;
  readonly #table = new BindingTable();
  readonly #keys = new Map<string, Key>();
  readonly #sources = new Map<string, Injected>();
  readonly #contexts: Array<{ context: InputContext }> = [];
  readonly #letters = new Set<(letter: string) => void>();
  #bound = new Map<BindingId, Bound[]>();
  #context: InputContext = 'foot';
  #mouseX = 0;
  #mouseY = 0;
  #turnX = 0;
  #turnY = 0;
  /** -1 = the player wants the flight stick the other way round. */
  #flight = 1;
  #mouseRateX = 0;
  #mouseRateY = 0;
  #capture: ((key: string | null) => void) | null = null;

  constructor(ctx: Pick<GameContext, 'settings' | 'log'>) {
    this.#ctx = ctx;
    this.loadBindings();
  }

  /* ---------------------------------------------------------------- questions */

  get context(): InputContext {
    return this.#context;
  }

  axis(id: AxisId): number {
    let v = 0;
    for (const b of this.#bound.get(id) ?? NONE) v += b.key.value * b.sign;
    if (id === 'look-x') v += this.#mouseRateX;
    else if (id === 'look-y') v += this.#mouseRateY;
    v = clamp(v, -1, 1);
    if (id === 'pitch') return v * this.#flight;
    return (id === 'move-x' || id === 'move-y') && this.#down('walk') ? v * STROLL : v;
  }

  down(id: ActionId): boolean {
    return this.#down(id);
  }

  #down(id: BindingId): boolean {
    for (const b of this.#bound.get(id) ?? NONE) if (b.key.down === b.sign) return true;
    return false;
  }

  /** Belongs to the key, not to the action: the Escape that opened a menu is not a new press inside the menu. */
  pressed(id: ActionId): boolean {
    let fresh = false;
    for (const b of this.#bound.get(id) ?? NONE) {
      if (b.key.down !== b.sign) continue;
      if (b.key.was === b.sign) return false;
      fresh = true;
    }
    return fresh;
  }

  released(id: ActionId): boolean {
    let up = false;
    for (const b of this.#bound.get(id) ?? NONE) {
      if (b.key.down === b.sign) return false;
      if (b.key.was === b.sign) up = true;
    }
    return up;
  }

  /* ---------------------------------------------------------------- contexts and keys */

  push(context: InputContext): Unsubscribe {
    const entry = { context };
    this.#contexts.push(entry);
    this.#rebuild();
    return () => {
      const i = this.#contexts.indexOf(entry);
      if (i < 0) return;
      this.#contexts.splice(i, 1);
      this.#rebuild();
    };
  }

  #rebuild(): void {
    const context = this.#contexts.at(-1)?.context ?? 'foot';
    // The press that changed the context is used up: Start opens the menu and must not close it in the same frame.
    if (context !== this.#context) for (const key of this.#keys.values()) key.was = key.down;
    this.#context = context;
    this.#bound = new Map();
    for (const [id, keys] of this.#table.active(this.#context)) {
      const list = keys.map((text): Bound => {
        const { key, sign } = parseKey(text);
        return { key: this.#key(key), sign };
      });
      list.push({ key: this.#key(`@${id}`), sign: 1 });
      this.#bound.set(id, list);
    }
  }

  #key(name: string): Key {
    let key = this.#keys.get(name);
    if (!key) this.#keys.set(name, (key = { held: false, tapped: false, value: 0, down: 0, was: 0 }));
    return key;
  }

  bindings(): Record<string, readonly string[]> {
    return this.#table.all();
  }

  rebind(id: ActionId | AxisId, keys: readonly string[]): void {
    this.#ctx.settings.set('keys', { ...this.#table.changes, [id]: [...keys] });
    this.loadBindings();
  }

  resetBindings(): void {
    this.#ctx.settings.set('keys', {});
    this.loadBindings();
  }

  /** After a change of the settings. */
  loadBindings(): void {
    this.#table.changes = this.#ctx.settings.get('keys') ?? {};
    this.#rebuild();
  }

  /** True when the browser must not do its own thing with this key. */
  uses(code: string): boolean {
    for (const list of this.#bound.values()) for (const b of list) if (this.#keys.get(code) === b.key) return true;
    return false;
  }

  /* ---------------------------------------------------------------- names */

  label(id: ActionId): string {
    if (this.device === 'touch') return glassName(id, this.#context)[this.#ctx.settings.get('language')];
    const pad = this.device === 'gamepad', here = this.#table.active(this.#context).get(id) ?? [], all = this.#table.keys(id);
    const fits = (k: string): boolean => parseKey(k).key.startsWith('Pad') === pad;
    const key = here.find(fits) ?? all.find(fits) ?? here[0] ?? all[0];
    return key ? this.keyLabel(parseKey(key).key) : id;
  }

  keyLabel(key: string): string {
    return this.names.name(parseKey(key).key, this.#ctx.settings.get('language'));
  }

  requestPointerLock(): void {
    this.pointer?.request();
  }

  releasePointerLock(): void {
    this.pointer?.release();
  }

  /* ---------------------------------------------------------------- what the devices report */

  keyDown(name: string): void {
    if (this.#capture) {
      const done = this.#capture;
      this.#capture = null;
      done(name === 'Escape' ? null : name);
      return;
    }
    const key = this.#key(name);
    if (!key.held) key.tapped = true;
    key.held = true;
  }

  keyUp(name: string): void {
    const key = this.#keys.get(name);
    if (key) key.held = false;
  }

  /** Wheel steps and other things without an end. */
  tap(name: string): void {
    this.keyDown(name);
    this.keyUp(name);
  }

  mouseMove(dx: number, dy: number): void {
    this.#mouseX += dx;
    this.#mouseY += dy;
  }

  turn(x: number, y: number): void {
    this.#turnX += x;
    this.#turnY += y;
  }

  /** The window lost the focus: key-up events will never come. */
  releaseAll(): void {
    for (const [name, key] of this.#keys) if (name[0] !== '@') key.held = false;
    this.#mouseX = this.#mouseY = this.#turnX = this.#turnY = 0;
  }

  letter(letter: string): void {
    for (const handler of [...this.#letters]) handler(letter);
  }

  onLetter(handler: (letter: string) => void): Unsubscribe {
    this.#letters.add(handler);
    return () => void this.#letters.delete(handler);
  }

  capture(): Promise<string | null> {
    this.#capture?.(null);
    return new Promise((done) => (this.#capture = done));
  }

  inject(source: string, state: Injected | null): void {
    const before = this.#sources.get(source);
    if (state) this.#sources.set(source, { axes: { ...state.axes }, actions: { ...state.actions } });
    else this.#sources.delete(source);
    for (const id of Object.keys({ ...before?.actions, ...state?.actions }) as ActionId[]) {
      let on = false;
      for (const s of this.#sources.values()) on ||= s.actions?.[id] === true;
      if (on) this.keyDown(`@${id}`);
      else this.keyUp(`@${id}`);
    }
    if (state && source.startsWith('touch')) this.device = 'touch';
  }

  /* ---------------------------------------------------------------- the frame */

  /** `dt` = real seconds since the last call. */
  poll(dt: number, pads: ReadonlyArray<Gamepad | null>): void {
    for (const key of this.#keys.values()) {
      key.value = key.held || key.tapped ? 1 : 0;
      key.tapped = false;
    }
    readGamepad(pads, this.#setPad);
    for (const s of this.#sources.values()) for (const id in s.axes) this.#key(`@${id}`).value += s.axes[id as AxisId] ?? 0;
    for (const key of this.#keys.values()) {
      key.was = key.down;
      key.down = key.value > PRESSED ? 1 : key.value < -PRESSED ? -1 : 0;
    }

    const { settings } = this.#ctx, sensitivity = settings.get('mouseSensitivity') * MOUSE, invert = settings.get('invertY') ? -1 : 1;
    this.#flight = settings.get('invertFlight') ? -1 : 1;
    const mx = this.#mouseX * sensitivity + this.#turnX, my = -this.#mouseY * sensitivity + this.#turnY;
    this.#mouseX = this.#mouseY = this.#turnX = this.#turnY = 0;
    this.#mouseRateX = this.#mouseRateY = 0;
    // Fine near the middle, fast at the rim.
    const sx = this.axis('look-x'), sy = this.axis('look-y'), curve = Math.hypot(sx, sy) ** 0.8;
    this.look.x = mx + sx * curve * STICK_X * dt;
    this.look.y = (my + sy * curve * STICK_Y * dt) * invert;
    this.#mouseRateX = mx / (STICK_X * Math.max(dt, 1e-3));
    this.#mouseRateY = my / (STICK_Y * Math.max(dt, 1e-3));
  }

  readonly #setPad = (name: string, value: number): void => {
    const key = this.#key(name);
    // `held` belongs to events; a pad has none, so the value is all there is.
    key.value = value;
    if (Math.abs(value) < PRESSED) return;
    this.device = 'gamepad';
    if (this.#capture && !key.down) {
      const done = this.#capture;
      this.#capture = null;
      done(/^Pad[LR][XY]$/.test(name) ? `${value > 0 ? '+' : '-'}${name}` : name);
    }
  };
}
