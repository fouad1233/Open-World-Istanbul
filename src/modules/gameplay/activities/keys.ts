import type { GameContext, InputService } from '@contracts';
import type { ActivityKey, ActivityKeys } from '@contracts/ext/activities.ts';

const LANES = ['left', 'right', 'up', 'down'] as const;
/** Pixels of a drag that count as a fully pushed stick. */
const STICK = 70;

/**
 * Merges the game's input with keys, mouse and fingers on the picture of the activity. The space bar has no action while
 * seated, but it is what everybody presses first, so it is read here.
 */
export class Keys implements ActivityKeys {
  x = 0;
  y = 0;
  readonly look = { x: 0, y: 0 };
  /** The last touch or mouse on the picture. */
  pointer: { x: number; y: number; down: boolean; hit: boolean; released: boolean } | null = null;
  leave = false;

  readonly #input: InputService | undefined;
  readonly #free: boolean;
  readonly #down = new Set<ActivityKey>();
  readonly #hit = new Set<ActivityKey>();
  /** Between two frames: presses of keys and fingers. */
  #tapped = false;
  #held = false;
  #leaveAsked = false;
  #from: { x: number; y: number } | null = null;
  readonly #dragged = { x: 0, y: 0 };
  #offs: Array<() => void> = [];

  constructor(ctx: GameContext, free: boolean) {
    this.#input = ctx.services.tryGet('input');
    this.#free = free;
    if (typeof window === 'undefined') return;
    const listen = <K extends keyof WindowEventMap>(type: K, run: (e: WindowEventMap[K]) => void): void => {
      window.addEventListener(type, run);
      this.#offs.push(() => window.removeEventListener(type, run));
    };
    if (free) return;
    listen('keydown', (e) => {
      // A press in the pause menu must not count when the game goes on.
      if ((e.code !== 'Space' && e.code !== 'KeyE') || ctx.time.paused) return;
      if (!e.repeat) this.press();
      e.preventDefault();
    });
    listen('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'KeyE') this.#held = false;
    });
    // While the mouse is captured there is no pointer on the picture: a click anywhere is the main key.
    listen('mousedown', (e) => document.pointerLockElement && e.button === 0 && this.press());
    listen('mouseup', () => document.pointerLockElement && (this.#held = false));
    listen('blur', () => (this.#held = false));
  }

  press(): void {
    this.#tapped = this.#held = true;
  }

  release(): void {
    this.#held = false;
  }

  askLeave(): void {
    this.#leaveAsked = true;
  }

  pointerDown(x: number, y: number): void {
    this.pointer = { x, y, down: true, hit: true, released: false };
    this.#from = { x, y };
  }

  pointerMove(x: number, y: number): void {
    const p = (this.pointer ??= { x, y, down: false, hit: false, released: false });
    if (p.down) {
      this.#dragged.x += x - p.x;
      this.#dragged.y += y - p.y;
    }
    p.x = x;
    p.y = y;
  }

  pointerUp(): void {
    this.#from = null;
    if (!this.pointer) return;
    this.pointer.down = false;
    this.pointer.released = true;
  }

  /** Before the script sees the frame. */
  read(): void {
    const { pointer } = this, input = this.#input, clampOne = (v: number): number => Math.max(-1, Math.min(1, v));
    const lanes = { left: input?.down('left'), right: input?.down('right'), up: input?.down('up'), down: input?.down('down') };
    let x = input?.axis('move-x') ?? 0, y = input?.axis('move-y') ?? 0;
    if (!x) x = Number(lanes.right ?? 0) - Number(lanes.left ?? 0);
    if (!y) y = Number(lanes.up ?? 0) - Number(lanes.down ?? 0);
    if (this.#from && pointer) {
      x += (pointer.x - this.#from.x) / STICK;
      y -= (pointer.y - this.#from.y) / STICK;
    }
    this.x = clampOne(x);
    this.y = clampOne(y);
    this.look.x = (input?.look?.x ?? 0) + this.#dragged.x * 0.004;
    this.look.y = (input?.look?.y ?? 0) - this.#dragged.y * 0.004;
    this.#dragged.x = this.#dragged.y = 0;

    const now: Record<ActivityKey, boolean> = {
      main: this.#held || !!input?.down('confirm') || (!this.#free && !!input?.down('interact')),
      left: this.x < -0.5, right: this.x > 0.5, up: this.y > 0.5, down: this.y < -0.5,
    };
    this.#hit.clear();
    for (const k of LANES) if (now[k] && !this.#down.has(k)) this.#hit.add(k);
    if (this.#tapped || (now.main && !this.#down.has('main'))) this.#hit.add('main');
    this.#tapped = false;
    this.#down.clear();
    for (const k of [...LANES, 'main'] as const) if (now[k]) this.#down.add(k);
    this.leave = this.#leaveAsked || !!input?.pressed('cancel') || (this.#free ? !!input?.pressed('skip') : !!input?.pressed('enter-exit'));
    this.#leaveAsked = false;
  }

  /** After the script has seen the frame. */
  clear(): void {
    if (this.pointer) this.pointer.hit = this.pointer.released = false;
  }

  hit(key: ActivityKey): boolean {
    return this.#hit.has(key);
  }

  down(key: ActivityKey): boolean {
    return this.#down.has(key);
  }

  dispose(): void {
    for (const off of this.#offs) off();
    this.#offs = [];
  }
}
