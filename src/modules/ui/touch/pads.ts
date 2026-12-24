import type { ActionId, AxisId, GameContext, InputService, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/touch.ts';
import { ARROWS, BUTTONS, place, situation, STEERING, unitFor, type Button, type Situation } from './controls.ts';
import { icon, type ICONS } from './icons.ts';
import { LookDrag, RUN_AT, stick, tilt, Wheel } from './motion.ts';

const SOURCE = 'touch';
/** Radians for a finger that crosses the shorter side of the screen. */
const SWEEP = 3.1;
const SYSTEM: ReadonlyArray<{ action: ActionId; icon: keyof typeof ICONS; name: { tr: string; en: string } }> = [
  { action: 'pause', icon: 'pause', name: { tr: 'Duraklat', en: 'Pause' } }, { action: 'phone', icon: 'phone', name: { tr: 'Telefon', en: 'Phone' } },
  { action: 'inventory', icon: 'bag', name: { tr: 'Çanta', en: 'Backpack' } }, { action: 'photo', icon: 'photo', name: { tr: 'Fotoğraf', en: 'Photo' } },
];

const div = (name: string, ...children: Node[]): HTMLDivElement => {
  const e = document.createElement('div');
  e.className = name;
  e.append(...children);
  return e;
};

interface Shown { button: Button; root: HTMLElement; on: boolean }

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
  readonly #look = new LookDrag();
  readonly #off: Unsubscribe[] = [];
  readonly #axes: Partial<Record<AxisId, number>> = {};
  readonly #actions: Partial<Record<ActionId, boolean>> = {};
  readonly #taps = new Set<ActionId>();
  readonly #turn = { x: 0, y: 0 };
  readonly #probe = div('tc-safe');
  #shown: Shown[] = [];
  #now: Situation | null = null;
  #unit = 50;
  #sent = '';
  #scan = 0;
  #near = false;
  #tilt = 0;
  #dragging: number | null = null;
  #dragAt = { x: 0, y: 0 };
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
      this.#layout();
    }));
    this.#fingers();
    const resize = (): void => this.#layout();
    addEventListener('resize', resize);
    this.#off.push(() => removeEventListener('resize', resize));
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
      } else if (this.#dragging === null) {
        this.#dragging = e.pointerId;
        this.#dragAt = { x: e.clientX, y: e.clientY };
      }
    });
    ground.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.#thumb?.id) this.#knob(e.clientX, e.clientY);
      else if (e.pointerId === this.#dragging) this.#drag(e);
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === this.#thumb?.id) this.#letGo();
      else if (e.pointerId === this.#dragging) this.#dragging = null;
    };
    ground.addEventListener('pointerup', up);
    ground.addEventListener('pointercancel', up);

    const at = (e: PointerEvent): [number, number] => {
      const r = wheel.getBoundingClientRect();
      return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
    };
    wheel.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      wheel.setPointerCapture(e.pointerId);
      this.#wheelState.grab(...at(e));
      this.#buzz();
    });
    wheel.addEventListener('pointermove', (e) => wheel.hasPointerCapture(e.pointerId) && this.#wheelState.drag(...at(e)));
    for (const type of ['pointerup', 'pointercancel'] as const) wheel.addEventListener(type, () => this.#wheelState.release());
  }

  #drag(e: PointerEvent): void {
    const k = (SWEEP / Math.min(innerWidth, innerHeight)) * (this.#ctx.settings.get('touchLook') ?? 1);
    this.#look.add((e.clientX - this.#dragAt.x) * k, -(e.clientY - this.#dragAt.y) * k * 0.8);
    this.#dragAt.x = e.clientX;
    this.#dragAt.y = e.clientY;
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
  }

  #press(s: Shown, down: boolean): void {
    if (s.button.latch) {
      if (!down) return;
      s.on = !s.on;
    } else s.on = down;
    s.root.classList.toggle('on', s.on);
    if (down) this.#buzz();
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
    this.#now = now;
    this.#ground.hidden = this.#front.hidden = now === null;
    this.#letGo();
    this.#dragging = null;
    this.#look.clear();
    this.#wheelState.release();
    this.#layout();
  }

  #layout(): void {
    const now = this.#now, { settings } = this.#ctx;
    this.#buttons.replaceChildren();
    this.#shown = [];
    if (!now) return;
    const left = settings.get('touchLeftHanded') === true, { innerWidth: w, innerHeight: h } = window, steer = settings.get('touchSteer') ?? 'wheel';
    const unit = (this.#unit = unitFor(w, h) * (settings.get('touchSize') ?? 1));
    const safe = getComputedStyle(this.#probe), px = (v: string): number => Number.parseFloat(v) || 0, inset = { left: px(safe.paddingLeft), right: px(safe.paddingRight), bottom: px(safe.paddingBottom) };
    this.#front.style.setProperty('--u', `${unit}px`);
    const wheel = STEERING[now] === 'wheel', list = [...BUTTONS[now], ...(wheel && steer === 'arrows' ? ARROWS : [])];
    for (const button of list) {
      const root = div(`tc-button ui-hit${button.main ? ' main' : ''}${button.h ? ' pedal' : ''}`, icon(button.icon)), name = document.createElement('span'), at = place(button, unit, w, h, left, inset), s: Shown = { button, root, on: false };
      this.#ui.write(name, button.label);
      root.append(name);
      root.dataset.id = button.id;
      Object.assign(root.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px` });
      root.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        root.setPointerCapture(e.pointerId);
        this.#press(s, true);
        // The thumb on the trigger still aims.
        if (this.#dragging === null && !button.axis) {
          this.#dragging = e.pointerId;
          this.#dragAt = { x: e.clientX, y: e.clientY };
        }
      });
      root.addEventListener('pointermove', (e) => e.pointerId === this.#dragging && this.#drag(e));
      for (const type of ['pointerup', 'pointercancel'] as const) root.addEventListener(type, (e) => {
        if (e.pointerId === this.#dragging) this.#dragging = null;
        this.#press(s, false);
      });
      this.#buttons.append(root);
      this.#shown.push(s);
    }
    this.#wheel.hidden = !wheel || steer !== 'wheel';
    this.#stickBase.hidden = STEERING[now] !== 'stick';
    const size = unit * 3.3, x = unit * 1.86, y = unit * 1.86;
    Object.assign(this.#wheel.style, { width: `${size}px`, height: `${size}px`, left: `${left ? w - inset.right - x - size / 2 : inset.left + x - size / 2}px`, top: `${h - inset.bottom - y - size / 2}px` });
    this.#restStick();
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
      if (when) s.root.hidden = when === 'vehicle-near' ? !this.#near : when === 'siren' ? !vehicle?.def.sound.siren : false;
    }
  }

  /* ---------------------------------------------------------------- the frame */

  update(dt: number): void {
    const { services } = this.#ctx, player = services.tryGet('player'), input = this.#input;
    const active = input.device === 'touch' && !this.#ui.menuOpen;
    const vehicle = player?.vehicle ?? null;
    const now = active ? situation({ context: input.context, mode: player?.mode ?? 'foot', passenger: vehicle !== null && vehicle.driver !== player, gun: (services.tryGet('combat')?.current?.def.kind ?? 'melee') !== 'melee' }) : null;
    if (now !== this.#now) this.#show(now);
    if (!now) return this.#silence();
    if ((this.#scan -= dt) < 0) {
      this.#scan = 0.25;
      const p = player?.position;
      this.#near = !vehicle && p !== undefined && services.tryGet('vehicles')?.nearest(p.x, p.z, 5.5) != null;
      this.#visible();
    }
    this.#collect(dt, now);
    this.#send();
  }

  #collect(dt: number, now: Situation): void {
    const a = this.#axes, b = this.#actions;
    for (const id in a) a[id as AxisId] = 0;
    for (const id in b) b[id as ActionId] = false;
    for (const { button, on, root } of this.#shown) {
      if (!on || root.hidden) continue;
      if (button.action) b[button.action] = true;
      if (button.axis) a[button.axis[0]] = (a[button.axis[0]] ?? 0) + button.axis[1];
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
    this.#look.take(Math.max(dt, 1 / 240), this.#turn);
    a['look-x'] = this.#turn.x;
    a['look-y'] = this.#turn.y;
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
