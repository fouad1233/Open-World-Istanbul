import type { ActionId, AxisId, GameContext, InputService, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/touch.ts';
import { ARROWS, BUTTONS, ON_LEGS, pedal, place, situation, STEERING, unitFor, type Button, type Situation } from './controls.ts';
import { icon, type ICONS } from './icons.ts';
import { RUN_AT, stick, tilt, Wheel } from './motion.ts';

const SOURCE = 'touch';
/** Radians for a finger that crosses the shorter side of the screen. */
const SWEEP = 3;
/** The view turns slower while aiming. */
const AIMED = 0.5;
/** Axis buttons reach their value with this many units per second, down and up. */
const PRESS = 6, LIFT = 14;
/** Downwards, m/s. A jump from a roof of ten metres ends with less. */
const FALLING = 14;
/** The radar opens the map, the phone has the camera. */
const SYSTEM: ReadonlyArray<{ action: ActionId; icon: keyof typeof ICONS; name: { tr: string; en: string } }> = [
  { action: 'pause', icon: 'pause', name: { tr: 'Duraklat', en: 'Pause' } }, { action: 'phone', icon: 'phone', name: { tr: 'Telefon', en: 'Phone' } },
  { action: 'inventory', icon: 'bag', name: { tr: 'Çanta', en: 'Backpack' } },
];

const div = (name: string, ...children: Node[]): HTMLDivElement => {
  const e = document.createElement('div');
  e.className = name;
  e.append(...children);
  return e;
};

interface Shown {
  button: Button;
  readonly root: HTMLElement;
  readonly name: HTMLElement;
  on: boolean;
  /** The finger on it. */
  finger: number | null;
  /** 0..1, where the finger wants an axis to be and where it is. */
  wish: number;
  value: number;
}

/** Everything the thumbs can touch while playing. Hidden with another device, in menus and in the photo mode. */
export class Pads {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #input: InputService;
  /** Behind the display: catches the stick and the view. */
  readonly #ground = div('tc-ground ui-hit');
  readonly #front = div('tc-front');
  readonly #buttons = div('tc-buttons');
  readonly #stickBase = div('tc-stick', div('tc-knob'));
  readonly #wheel = div('tc-wheel ui-hit');
  readonly #wheelState = new Wheel();
  readonly #off: Unsubscribe[] = [];
  readonly #axes: Partial<Record<AxisId, number>> = {};
  readonly #actions: Partial<Record<ActionId, boolean>> = {};
  readonly #taps = new Set<ActionId>();
  readonly #probe = div('tc-safe');
  /** Every button that was needed so far, by id: a finger keeps its button when the situation changes around it. */
  readonly #pool = new Map<string, Shown>();
  /** Fingers that turn the view. */
  readonly #views = new Map<number, { x: number; y: number }>();
  #shown: Shown[] = [];
  #now: Situation | null = null;
  #unit = 50;
  #sent = '';
  #scan = 0;
  #near = false;
  #weapons = false;
  #tilt = 0;
  #thumb: { id: number; x: number; y: number } | null = null;
  #move = { x: 0, y: 0 };
  #sprint = false;
  #tilts: (() => void) | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const ui = (this.#ui = ctx.services.get('ui'));
    this.#input = ctx.services.get('input');
    this.#wheel.innerHTML = '<svg viewBox="-50 -50 100 100"><circle r="41" class="tc-rim"/><path class="tc-spokes" d="M-41 2C-26-5-14-6-10-6h20c4 0 16 1 31 8M-7 8-14 38M7 8l7 30"/><circle r="12" class="tc-hub"/><path class="tc-mark" d="M-5-41h10"/></svg>';
    const system = div('tc-system');
    for (const s of SYSTEM) {
      const b = document.createElement('button');
      b.className = 'tc-small ui-hit';
      b.type = 'button';
      b.ariaLabel = ui.t(s.name);
      b.dataset.id = s.action;
      b.append(icon(s.icon));
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.#buzz();
        this.#taps.add(s.action);
      });
      system.append(b);
    }
    this.#front.append(this.#stickBase, this.#wheel, this.#buttons, system, this.#probe);
    this.#off.push(ui.mount('world', this.#ground), ui.mount('hud', this.#front), ctx.events.on('settings:changed', ({ key }) => {
      if (!String(key).startsWith('touch') && key !== 'uiScale') return;
      this.#listenTilt();
      this.#choose();
      this.#layout();
    }));
    this.#fingers();
    const off = new AbortController(), on = { signal: off.signal };
    addEventListener('resize', () => this.#layout(), on);
    // A call, another tab, the notification shade: the fingers go without a word.
    for (const type of ['blur', 'pagehide'] as const) addEventListener(type, () => this.#releaseAll(), on);
    document.addEventListener('visibilitychange', () => document.hidden && this.#releaseAll(), on);
    for (const e of [this.#ground, this.#front]) {
      e.addEventListener('contextmenu', (event) => event.preventDefault());
      // Without the mouse events that browsers invent after a touch there is no zoom by double tap and no text selection either.
      e.addEventListener('touchstart', (event) => event.cancelable && event.preventDefault(), { passive: false });
    }
    this.#off.push(() => off.abort());
    this.#listenTilt();
    this.#show(null);
  }

  get situation(): Situation | null {
    return this.#now;
  }

  /* ---------------------------------------------------------------- fingers */

  #fingers(): void {
    const ground = this.#ground, wheel = this.#wheel;
    ground.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      ground.setPointerCapture(e.pointerId);
      const left = this.#ctx.settings.get('touchLeftHanded') === true, side = e.clientX / innerWidth, steering = left ? side > 0.56 : side < 0.44;
      if (steering && !this.#thumb && this.#now && STEERING[this.#now] === 'stick' && e.clientY > innerHeight * 0.3) {
        this.#thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
        this.#stickBase.classList.add('held');
        this.#knob(e.clientX, e.clientY);
      } else this.#views.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    ground.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.#thumb?.id) this.#knob(e.clientX, e.clientY);
      else this.#drag(e);
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === this.#thumb?.id) this.#letGo();
      else this.#views.delete(e.pointerId);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) ground.addEventListener(type, up);

    const at = (e: PointerEvent): [number, number] => {
      const r = wheel.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };
    wheel.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.#wheelState.held) return;
      wheel.setPointerCapture(e.pointerId);
      this.#wheelState.grab(...at(e));
      this.#buzz();
    });
    wheel.addEventListener('pointermove', (e) => wheel.hasPointerCapture(e.pointerId) && this.#wheelState.drag(...at(e)));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) wheel.addEventListener(type, () => this.#wheelState.release());
  }

  #drag(e: PointerEvent): void {
    const at = this.#views.get(e.pointerId);
    if (!at) return;
    const aimed = this.#shown.some((s) => s.button.id === 'aim' && s.on), k = (SWEEP / Math.min(innerWidth, innerHeight)) * (this.#ctx.settings.get('touchLook') ?? 1) * (aimed ? AIMED : 1);
    this.#input.turn?.((e.clientX - at.x) * k, -(e.clientY - at.y) * k * 0.8);
    at.x = e.clientX;
    at.y = e.clientY;
  }

  #knob(x: number, y: number): void {
    const t = this.#thumb!, radius = this.#unit * 1.15, s = stick(x - t.x, y - t.y, radius);
    this.#move.x = s.x;
    this.#move.y = s.y;
    // Far over the rim: the player runs, and the stick comes along with the thumb.
    if (s.d > RUN_AT && s.y > 0.6 && !this.#sprint) {
      this.#sprint = true;
      this.#buzz();
    }
    if (s.d > RUN_AT + 0.35) {
      const k = 1 - (RUN_AT + 0.35) / s.d;
      t.x += (x - t.x) * k;
      t.y += (y - t.y) * k;
    }
    if (s.y < 0.3) this.#sprint = false;
    const d = Math.min(1, s.d) / Math.max(1e-3, s.d);
    this.#stickBase.style.translate = `${t.x}px ${t.y}px`;
    (this.#stickBase.firstElementChild as HTMLElement).style.translate = `${(x - t.x) * d}px ${(y - t.y) * d}px`;
    this.#stickBase.classList.toggle('running', this.#sprint);
  }

  #letGo(): void {
    this.#thumb = null;
    this.#move.x = this.#move.y = 0;
    this.#sprint = false;
    this.#stickBase.classList.remove('held', 'running');
    (this.#stickBase.firstElementChild as HTMLElement).style.translate = '';
    this.#restStick();
    // Whoever stops walking stops running.
    const run = this.#pool.get('run');
    if (run) this.#set(run, false);
  }

  #releaseAll(): void {
    this.#letGo();
    this.#views.clear();
    this.#taps.clear();
    this.#wheelState.release();
    for (const s of this.#pool.values()) this.#lift(s);
  }

  #set(s: Shown, on: boolean): void {
    s.on = on;
    s.root.classList.toggle('on', on);
  }

  /** Off, whatever the finger does. */
  #lift(s: Shown): void {
    s.finger = null;
    s.wish = 0;
    this.#set(s, false);
  }

  #press(s: Shown, e: PointerEvent): void {
    const { button } = s;
    s.finger = e.pointerId;
    this.#set(s, button.latch ? !s.on : true);
    // A tap can be shorter than a frame.
    if (button.action && s.on) this.#taps.add(button.action);
    this.#reach(s, e);
    this.#buzz();
  }

  /** How far a pedal is down, or which of its neighbours the thumb has slid to. */
  #reach(s: Shown, e: PointerEvent): void {
    if (!s.button.axis) return;
    const box = s.root.getBoundingClientRect(), within = ({ left, right, top, bottom }: DOMRect): boolean => e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom;
    s.wish = s.button.h ? pedal((box.bottom - e.clientY) / box.height) : 1;
    if (within(box)) return;
    // (By their boxes: the program without a browser has no `elementsFromPoint` on a phone.)
    const next = this.#shown.find((o) => o !== s && o.button.axis && o.finger === null && !o.root.hidden && within(o.root.getBoundingClientRect()));
    if (!next) return;
    this.#lift(s);
    next.root.setPointerCapture(e.pointerId);
    this.#press(next, e);
  }

  #buzz(): void {
    if (this.#ctx.settings.get('touchHaptics') !== false) navigator.vibrate?.(9);
  }

  /* ---------------------------------------------------------------- tilt */

  /** iOS asks the player first, and only during a tap: the switch in the settings is one. */
  #listenTilt(): void {
    this.#tilts?.();
    this.#tilts = null;
    this.#tilt = 0;
    if (this.#ctx.settings.get('touchSteer') !== 'tilt') return;
    const listen = (e: DeviceOrientationEvent): void => void (this.#tilt = tilt(e.beta ?? 0, e.gamma ?? 0, screen.orientation?.angle ?? 0));
    addEventListener('deviceorientation', listen);
    this.#tilts = () => removeEventListener('deviceorientation', listen);
    void (globalThis.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission?.().catch(() => this.#ctx.log('touch').warn('tilt steering was not allowed'));
  }

  /* ---------------------------------------------------------------- what is shown */

  #show(now: Situation | null): void {
    const legs = ON_LEGS.has(this.#now) && ON_LEGS.has(now);
    this.#now = now;
    this.#ground.hidden = this.#front.hidden = now === null;
    if (!legs) this.#releaseAll();
    this.#choose();
    this.#layout();
  }

  /** Takes the buttons of the situation out of the pool. */
  #choose(): void {
    const now = this.#now, arrows = now !== null && STEERING[now] === 'wheel' && this.#ctx.settings.get('touchSteer') === 'arrows';
    const list = now ? [...BUTTONS[now], ...(arrows ? ARROWS : [])] : [];
    this.#shown = list.map((button) => {
      const s = this.#pool.get(button.id) ?? this.#create(button);
      s.button = button;
      s.root.className = `tc-button ui-hit${button.main ? ' main' : ''}${button.h ? ' pedal' : ''}${s.on ? ' on' : ''}`;
      s.root.firstElementChild!.replaceWith(icon(button.icon));
      this.#ui.write(s.name, button.label);
      return s;
    });
    for (const s of this.#pool.values()) {
      s.root.hidden = !this.#shown.includes(s);
      if (s.root.hidden) this.#lift(s);
    }
  }

  #create(button: Button): Shown {
    const name = document.createElement('span'), root = div('', icon(button.icon), name), s: Shown = { button, root, name, on: false, finger: null, wish: 0, value: 0 };
    root.dataset.id = button.id;
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (s.finger !== null) return;
      root.setPointerCapture(e.pointerId);
      this.#press(s, e);
      // The thumb on the trigger still aims.
      if (!s.button.axis) this.#views.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    root.addEventListener('pointermove', (e) => (s.finger === e.pointerId ? this.#reach(s, e) : undefined, this.#drag(e)));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) root.addEventListener(type, (e) => {
      this.#views.delete(e.pointerId);
      if (s.finger !== e.pointerId) return;
      if (s.button.latch) s.finger = null;
      else this.#lift(s);
    });
    this.#buttons.append(root);
    this.#pool.set(button.id, s);
    return s;
  }

  /** Puts everything in its place. Fingers stay on their buttons: the bars of the browser come and go while somebody drives. */
  #layout(): void {
    const now = this.#now, { settings } = this.#ctx;
    if (!now) return;
    const left = settings.get('touchLeftHanded') === true, { innerWidth: w, innerHeight: h } = window;
    const unit = (this.#unit = unitFor(w, h) * (settings.get('touchSize') ?? 1));
    const safe = getComputedStyle(this.#probe), px = (v: string): number => Number.parseFloat(v) || 0, inset = { left: px(safe.paddingLeft), right: px(safe.paddingRight), bottom: px(safe.paddingBottom) };
    this.#front.style.setProperty('--u', `${unit}px`);
    for (const s of this.#shown) {
      const at = place(s.button, unit, w, h, left, inset);
      Object.assign(s.root.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px` });
    }
    this.#wheel.hidden = STEERING[now] !== 'wheel' || (settings.get('touchSteer') ?? 'wheel') !== 'wheel';
    this.#stickBase.hidden = STEERING[now] !== 'stick';
    const size = unit * 3.3, x = unit * 1.86, y = unit * 1.86;
    Object.assign(this.#wheel.style, { width: `${size}px`, height: `${size}px`, left: `${left ? w - inset.right - x - size / 2 : inset.left + x - size / 2}px`, top: `${h - inset.bottom - y - size / 2}px` });
    if (!this.#thumb) this.#restStick();
    this.#visible();
  }

  #restStick(): void {
    const u = this.#unit, left = this.#ctx.settings.get('touchLeftHanded') === true;
    this.#stickBase.style.translate = `${left ? innerWidth - u * 1.9 : u * 1.9}px ${innerHeight - u * 1.75}px`;
  }

  /** Buttons that are only there when they make sense. */
  #visible(): void {
    const vehicle = this.#ctx.services.tryGet('player')?.vehicle;
    for (const s of this.#shown) {
      const { when } = s.button;
      if (when) s.root.hidden = when === 'vehicle-near' ? !this.#near : when === 'weapons' ? !this.#weapons : when === 'siren' ? !vehicle?.def.sound.siren : !vehicle?.def.tags?.includes('retractable');
      if (s.root.hidden && s.on) this.#lift(s);
    }
  }

  /* ---------------------------------------------------------------- the frame */

  update(dt: number): void {
    const { services } = this.#ctx, player = services.tryGet('player'), input = this.#input;
    const active = input.device === 'touch' && !this.#ui.menuOpen;
    const vehicle = player?.vehicle ?? null;
    const now = active ? situation({ context: input.context, mode: player?.mode ?? 'foot', passenger: vehicle !== null && vehicle.driver !== player, gun: (services.tryGet('combat')?.current?.def.kind ?? 'melee') !== 'melee', falling: player?.grounded === false && player.velocity.y < -FALLING }) : null;
    if (now !== this.#now) this.#show(now);
    if (!now) return this.#silence();
    if ((this.#scan -= dt) < 0) {
      this.#scan = 0.25;
      const p = player?.position;
      this.#near = !vehicle && p !== undefined && services.tryGet('vehicles')?.nearest(p.x, p.z, 5.5) != null;
      this.#weapons = (services.tryGet('combat')?.owned?.size ?? 0) > 0;
      this.#visible();
    }
    // The game may stand the player up by itself.
    this.#pool.get('crouch')?.root.classList.toggle('on', player?.crouching === true);
    this.#collect(dt, now);
    this.#send();
  }

  #collect(dt: number, now: Situation): void {
    const a = this.#axes, b = this.#actions;
    for (const id in a) a[id as AxisId] = 0;
    for (const id in b) b[id as ActionId] = false;
    for (const s of this.#shown) {
      const { action, axis } = s.button;
      if (s.on && action) b[action] = true;
      if (!axis) continue;
      s.value = s.value < s.wish ? Math.min(s.wish, s.value + PRESS * dt) : Math.max(s.wish, s.value - LIFT * dt);
      a[axis[0]] = (a[axis[0]] ?? 0) + axis[1] * s.value;
    }
    if (this.#sprint) b.sprint = true;
    for (const id of this.#taps) b[id] = true;
    this.#taps.clear();
    if (STEERING[now] === 'stick') {
      const flying = now === 'plane' || now === 'helicopter';
      // Pushing the thumb up puts the nose down, as with a real stick.
      if (flying) {
        a.roll = this.#move.x;
        a.pitch = -this.#move.y;
      } else {
        a['move-x'] = this.#move.x;
        a['move-y'] = this.#move.y;
      }
    } else if (STEERING[now] === 'wheel') {
      const mode = this.#ctx.settings.get('touchSteer') ?? 'wheel';
      if (mode === 'wheel') {
        a.steer = this.#wheelState.update(dt);
        this.#wheel.style.setProperty('--turn', `${this.#wheelState.angle.toFixed(3)}rad`);
      } else if (mode === 'tilt') a.steer = this.#tilt;
    }
  }

  #send(): void {
    const state = JSON.stringify([this.#axes, this.#actions]);
    if (state === this.#sent) return;
    this.#sent = state;
    this.#input.inject(SOURCE, { axes: this.#axes, actions: this.#actions });
  }

  #silence(): void {
    this.#taps.clear();
    if (!this.#sent) return;
    this.#sent = '';
    // Not an empty state: that would say the player touches the screen.
    this.#input.inject(SOURCE, null);
  }

  dispose(): void {
    this.#silence();
    this.#tilts?.();
    for (const off of this.#off) off();
  }
}
