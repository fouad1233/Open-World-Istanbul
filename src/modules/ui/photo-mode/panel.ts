import '@contracts/ext/environment.ts';
import type { LocalText, UiService, Unsubscribe, WeatherId } from '@contracts';
import type { PhotoRecord } from '@contracts/ext/photos.ts';
import { chips, el, icon, slider, toggle, type ICONS, type Slider } from './dom.ts';
import { FRAMES } from './frames.ts';
import { develop, LOOKS, mixed } from './looks.ts';
import { POSES } from './poses.ts';
import { LIMITS, type Verdict } from './score.ts';
import type { Studio } from './studio.ts';

const WEATHER: ReadonlyArray<{ id: WeatherId; name: LocalText }> = [
  { id: 'clear', name: { tr: 'Açık', en: 'Clear' } }, { id: 'few-clouds', name: { tr: 'Parçalı bulutlu', en: 'Some clouds' } }, { id: 'overcast', name: { tr: 'Kapalı', en: 'Overcast' } },
  { id: 'rain', name: { tr: 'Yağmur', en: 'Rain' } }, { id: 'storm', name: { tr: 'Fırtına', en: 'Storm' } }, { id: 'fog', name: { tr: 'Sis', en: 'Fog' } }, { id: 'snow', name: { tr: 'Kar', en: 'Snow' } }, { id: 'lodos', name: { tr: 'Lodos', en: 'Lodos' } },
];
const GAZE = [
  { id: 'free', name: { tr: 'Karşıya', en: 'Straight' } }, { id: 'lens', name: { tr: 'Kameraya', en: 'Camera' } }, { id: 'sky', name: { tr: 'Göğe', en: 'Sky' } }, { id: 'side', name: { tr: 'Uzaklara', en: 'Far away' } },
] as const;
const TABS: ReadonlyArray<{ id: string; icon: keyof typeof ICONS; name: LocalText }> = [
  { id: 'frame', icon: 'frame', name: { tr: 'Kadraj', en: 'Framing' } }, { id: 'focus', icon: 'focus', name: { tr: 'Netlik', en: 'Focus' } }, { id: 'light', icon: 'light', name: { tr: 'Işık', en: 'Light' } },
  { id: 'look', icon: 'look', name: { tr: 'Filtre', en: 'Filter' } }, { id: 'border', icon: 'border', name: { tr: 'Çerçeve', en: 'Border' } }, { id: 'pose', icon: 'pose', name: { tr: 'Poz', en: 'Pose' } },
];
/** Pixels a finger may slip and it still is a tap. */
const TAP = 8;

/** Viewfinder and controls. The studio does the work, the panel only asks for it. */
export class Panel {
  readonly root = el('div', 'ph-root ui-hit');
  readonly under = el('div', 'ph-under');
  readonly over = el('canvas', 'ph-over');
  readonly #studio: Studio;
  readonly #ui: UiService;
  readonly #grid = el('div', 'ph-grid');
  readonly #tags = el('div', 'ph-tags');
  readonly #body = el('div', 'ph-body');
  readonly #shutter = el('button', 'ph-shutter');
  readonly #dial = el('span', 'ph-dial', el('i'), el('b', 'ui-number'));
  readonly #result = el('div', 'ph-result-host');
  #live: Array<() => void> = [];
  #url = '';
  readonly #resize = (): void => this.#studio.paint();

  constructor(studio: Studio, close: () => void) {
    this.#studio = studio;
    this.#ui = studio.ctx.services.get('ui');
    // Letters belong to the camera here, not to the focus.
    this.root.dataset.captureKeys = '';
    const out = el('button', 'ph-close', icon('close')), panel = el('div', 'ph-panel'), tabs = el('div', 'ph-tabs'), pad = this.#pad();
    this.#ui.write(out.appendChild(el('span')), { tr: 'Çık', en: 'Leave' });
    out.addEventListener('click', close);
    for (const t of TABS) {
      const b = el('button', 'ph-tab', icon(t.icon)), name = el('span');
      b.type = 'button';
      b.dataset.id = t.id;
      this.#ui.write(name, t.name);
      b.append(name);
      b.addEventListener('click', () => this.#show(b.getAttribute('aria-pressed') === 'true' ? '' : t.id));
      tabs.append(b);
    }
    this.#shutter.type = 'button';
    this.#shutter.title = this.#ui.t({ tr: 'Çek', en: 'Take the picture' });
    this.#shutter.append(el('i'));
    this.#shutter.addEventListener('click', () => void studio.shoot());
    panel.append(this.#body, tabs);
    const view = el('div', 'ph-view');
    this.#hands(view);
    const help = el('p', 'ph-help ui-bare');
    this.#ui.write(help, { tr: 'Sürükle: bak · Tekerlek: yaklaş · WASD, Boşluk, C: gez · Tıkla: netle · Enter: çek', en: 'Drag: look · Wheel: zoom · WASD, Space, C: move · Click: focus · Enter: shoot' });
    this.root.append(this.under, this.over, this.#grid, this.#tags, view, help, out, this.#dial, pad, panel, this.#shutter, this.#result);
    addEventListener('resize', this.#resize);
  }

  /** When the studio is ready. Small screens start with the whole picture free. */
  start(): void {
    this.#show(matchMedia('(max-width: 900px), (max-height: 480px)').matches ? '' : 'frame');
  }

  /* ---------------------------------------------------------------- fingers and mouse on the picture */

  #hands(view: HTMLElement): void {
    const fingers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    const spread = (): number => {
      const [a, b] = [...fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    view.addEventListener('pointerdown', (e) => {
      view.setPointerCapture(e.pointerId);
      if (!fingers.size) moved = 0;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      (document.activeElement as HTMLElement | null)?.blur();
    });
    view.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y, before = spread(), s = this.#studio;
      f.x = e.clientX;
      f.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < TAP) return;
      if (fingers.size === 1) s.look((-dx / innerHeight) * 1.6, (dy / innerHeight) * 1.6);
      else if (fingers.size === 2) {
        const now = spread();
        if (before > 0 && now > 0) s.zoom(before / now);
        s.push.x -= (dx / innerHeight) * 1.6;
        s.push.y += (dy / innerHeight) * 1.6;
      }
    });
    const up = (e: PointerEvent): void => {
      if (!fingers.delete(e.pointerId) || fingers.size || moved >= TAP || e.type !== 'pointerup') return;
      this.#studio.focusAt((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      const ring = el('i', 'ph-ring');
      ring.style.translate = `${e.clientX}px ${e.clientY}px`;
      this.root.append(ring);
      setTimeout(() => ring.remove(), 700);
    };
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', (e) => this.#studio.zoom(e.deltaY < 0 ? 0.93 : 1.075), { passive: true });
  }

  /** Walks with the camera on touch screens. */
  #pad(): HTMLElement {
    const knob = el('i'), pad = el('div', 'ph-pad', knob), at = this.#studio.pad;
    const move = (e: PointerEvent): void => {
      const r = pad.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1, d = Math.max(1, Math.hypot(x, y));
      at.x = x / d;
      at.y = -y / d;
      knob.style.translate = `${(at.x * r.width) / 4}px ${(-at.y * r.height) / 4}px`;
    };
    pad.addEventListener('pointerdown', (e) => {
      pad.setPointerCapture(e.pointerId);
      move(e);
    });
    pad.addEventListener('pointermove', (e) => pad.hasPointerCapture(e.pointerId) && move(e));
    for (const type of ['pointerup', 'pointercancel'] as const) pad.addEventListener(type, () => {
      at.x = at.y = 0;
      knob.style.translate = '';
    });
    return pad;
  }

  /* ---------------------------------------------------------------- controls */

  #show(tab: string): void {
    this.#typed();
    this.root.querySelectorAll('.ph-tab').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === tab)));
    this.#live = [];
    this.#body.replaceChildren();
    this.root.dataset.tab = tab;
    const { set } = this.#studio;
    // The lines of the thirds help to find the picture and disturb everything after that.
    set.grid = tab === 'frame' || tab === '';
    this.#studio.paint();
    if (tab) this.#fill(tab);
  }

  #fill(tab: string): void {
    const ui = this.#ui, s = this.#studio, { set, stage } = s, add = (...e: HTMLElement[]): void => this.#body.append(...e);
    const keep = (x: Slider, read: () => number): HTMLElement => {
      this.#live.push(() => x.put(read()));
      return x.root;
    };
    if (tab === 'frame') {
      // The way photographers say it: millimetres on a 24 mm high film.
      const mm = (fov: number): string => `${Math.round(12 / Math.tan((fov * Math.PI) / 360))} mm`;
      add(
        keep(slider(ui, { label: { tr: 'Yakınlaştır', en: 'Zoom' }, min: -95, max: -8, value: -set.fov, show: (v) => mm(-v), set: (v) => ((set.fov = -v), s.changed()) }), () => -set.fov),
        slider(ui, { label: { tr: 'Eğ', en: 'Tilt' }, min: -35, max: 35, step: 1, value: Math.round((set.roll * 180) / Math.PI), show: (v) => `${v}°`, set: (v) => ((set.roll = (v * Math.PI) / 180), s.changed()) }).root,
      );
    } else if (tab === 'focus') {
      const note = el('p', 'ph-note');
      ui.write(note, { tr: 'Neresi net olsun? Resme dokun.', en: 'What should be sharp? Tap the picture.' });
      add(
        slider(ui, { label: { tr: 'Arkayı bulanıklaştır', en: 'Blur the rest' }, min: 0, max: 1, value: set.aperture, show: (v) => (v ? `f/${(16 / 2 ** (v * 4.5)).toFixed(1)}` : '–'), set: (v) => ((set.aperture = v), s.changed()) }).root,
        keep(slider(ui, { label: { tr: 'Netlik uzaklığı', en: 'Focus distance' }, min: Math.log(0.5), max: Math.log(400), value: Math.log(set.focus), show: (v) => `${Math.exp(v) < 10 ? Math.exp(v).toFixed(1).replace('.', ',') : Math.round(Math.exp(v))} m`, set: (v) => ((set.focus = Math.exp(v)), s.changed()) }), () => Math.log(set.focus)),
        note,
      );
    } else if (tab === 'light') {
      const environment = s.ctx.services.tryGet('environment');
      if (environment) add(
        slider(ui, { label: { tr: 'Saat', en: 'Time' }, min: 0, max: 23.95, step: 0.05, value: environment.timeOfDay, show: (v) => `${String(Math.floor(v)).padStart(2, '0')}.${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`, set: (v) => (stage.setHour(v), s.paint()) }).root,
        chips(ui, WEATHER, environment.weather, (w) => stage.setWeather(w.id)),
      );
      add(slider(ui, { label: { tr: 'Aydınlık', en: 'Exposure' }, min: -1, max: 1, step: 0.05, value: set.light, show: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}`, set: (v) => ((set.light = v), s.lookChanged()) }).root);
    } else if (tab === 'look') this.#looks();
    else if (tab === 'border') {
      const title = el('input', 'ph-title');
      Object.assign(title, { type: 'text', maxLength: 40, value: set.title, placeholder: s.text().title });
      // Outside of menus the letters belong to the camera; here they are text.
      title.addEventListener('focus', () => (this.#typing ??= s.ctx.services.tryGet('input')?.push('menu') ?? null));
      title.addEventListener('blur', () => this.#typed());
      title.addEventListener('input', () => {
        set.title = title.value.trim();
        s.paint();
      });
      const label = el('label', 'ph-field', el('span')), name = label.firstElementChild as HTMLElement;
      ui.write(name, { tr: 'Alt yazı', en: 'Caption' });
      label.append(title);
      add(chips(ui, FRAMES, set.frame.id, (f) => ((set.frame = f), s.paint())), label);
    } else if (tab === 'pose') {
      const player = s.ctx.services.tryGet('player'), camera = s.ctx.services.get('render').camera;
      if (player && stage.canPose) add(
        chips(ui, POSES, '', (p) => stage.pose(p)),
        slider(ui, { label: { tr: 'Dön', en: 'Turn' }, min: -180, max: 180, step: 5, value: 0, show: (v) => `${v}°`, set: ((from) => (v: number) => (stage.yaw = from + (v * Math.PI) / 180))(stage.yaw) }).root,
        chips(ui, GAZE, 'free', (g) => {
          const p = player.position, e = camera.position, sin = Math.sin(stage.yaw), cos = Math.cos(stage.yaw);
          player.character.lookAt(g.id === 'free' ? null : g.id === 'lens' ? { x: e.x, y: e.y, z: e.z } : g.id === 'sky' ? { x: p.x - sin * 6, y: p.y + 7, z: p.z - cos * 6 } : { x: p.x - sin * 10 + cos * 14, y: p.y + 2, z: p.z - cos * 10 - sin * 14 });
          stage.tick(3, 0.3);
        }),
      );
      add(el('div', 'ph-toggles',
        toggle(ui, { tr: 'Ben', en: 'Me' }, player?.character.visible ?? false, (v) => (stage.showPlayer(v), s.changed())),
        toggle(ui, { tr: 'İnsanlar', en: 'People' }, this.#people, (v) => (stage.showPeople((this.#people = v)), s.changed())),
        toggle(ui, { tr: 'Araçlar', en: 'Vehicles' }, this.#cars, (v) => (stage.showVehicles((this.#cars = v)), s.changed())),
      ));
    }
  }

  #people = true;
  #cars = true;
  #typing: Unsubscribe | null = null;

  #typed(): void {
    this.#typing?.();
    this.#typing = null;
  }

  #looks(): void {
    const { set } = this.#studio, W = 96, H = 64, row = el('div', 'ph-looks'), mine = this.#body;
    const strength = slider(this.#ui, { label: { tr: 'Kuvvet', en: 'Strength' }, min: 0, max: 1, value: set.strength, show: (v) => `%${Math.round(v * 100)}`, set: (v) => ((set.strength = v), this.#studio.lookChanged()) });
    const canvases = LOOKS.map((look) => {
      const c = el('canvas'), name = el('span'), b = el('button', 'ph-look', c, name);
      Object.assign(c, { width: W, height: H });
      b.type = 'button';
      this.#ui.write(name, look.name);
      b.setAttribute('aria-pressed', String(look === set.look));
      b.addEventListener('click', () => {
        set.look = look;
        row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        this.#studio.lookChanged();
      });
      row.append(b);
      return c;
    });
    mine.append(row, strength.root);
    void this.#studio.sample(W, H).then((plain) => {
      canvases.forEach((c, i) => {
        const copy = new ImageData(new Uint8ClampedArray(plain.data), W, H);
        develop(copy.data, W, H, mixed(LOOKS[i]!, 1));
        c.getContext('2d')!.putImageData(copy, 0, 0);
      });
    });
  }

  /** Values changed from outside: wheel, tap to focus. */
  refresh(): void {
    for (const f of this.#live) f();
  }

  /* ---------------------------------------------------------------- viewfinder */

  grid(box: { x: number; y: number; w: number; h: number } | null): void {
    this.#grid.hidden = !box;
    if (box) Object.assign(this.#grid.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
  }

  /** Names over the landmarks and the score this picture would get. */
  tags(verdict: Verdict): void {
    const list = verdict.seen.slice(0, 4);
    while (this.#tags.children.length > list.length) this.#tags.lastElementChild!.remove();
    list.forEach((s, i) => {
      const e = (this.#tags.children[i] ?? this.#tags.appendChild(el('div', 'ph-tag', el('span')))) as HTMLElement;
      const x = Math.min(0.9, Math.max(-0.9, (s.box.left + s.box.right) / 2)), y = Math.min(0.8, s.box.top + 0.03);
      e.style.translate = `${((x + 1) / 2) * innerWidth}px ${((1 - y) / 2) * innerHeight}px`;
      e.classList.toggle('main', i === 0);
      this.#ui.write(e.firstElementChild as HTMLElement, s.name);
    });
    this.#dial.style.setProperty('--score', String(verdict.score / 100));
    this.#dial.lastElementChild!.textContent = String(verdict.score);
  }

  exposing(ratio: number): void {
    this.#shutter.style.setProperty('--ready', ratio.toFixed(2));
  }

  waiting(on: boolean): void {
    this.#shutter.toggleAttribute('data-waiting', on);
  }

  flash(): void {
    const f = el('div', 'ph-flash');
    this.root.append(f);
    setTimeout(() => f.remove(), 450);
  }

  /** The print drops in with its marks. */
  result(photo: PhotoRecord, v: Verdict, first: boolean): void {
    const ui = this.#ui, image = el('img'), stars = el('div', 'ph-stars'), notes = el('ul', 'ph-notes'), bars = el('dl', 'ph-bars'), title = el('h2', 'ui-name'), total = el('b', 'ui-number');
    URL.revokeObjectURL(this.#url);
    image.src = this.#url = URL.createObjectURL(photo.picture);
    ui.write(title, v.main?.name ?? photo.place);
    total.textContent = String(v.score);
    for (let i = 0; i < 5; i++) {
      const s = icon('star');
      s.classList.toggle('on', i < v.stars);
      stars.append(s);
    }
    for (const r of v.remarks) ui.write(notes.appendChild(el('li')), r);
    const names: Record<keyof typeof LIMITS, LocalText> = { subject: { tr: 'Konu', en: 'Subject' }, composition: { tr: 'Kompozisyon', en: 'Composition' }, light: { tr: 'Işık', en: 'Light' }, extra: { tr: 'Artısı', en: 'Bonus' } };
    for (const id of Object.keys(LIMITS) as Array<keyof typeof LIMITS>) {
      const dt = el('dt'), bar = el('i');
      ui.write(dt, names[id]);
      bar.style.setProperty('--v', String(v.parts[id] / LIMITS[id]));
      bars.append(dt, el('dd', '', bar), el('dd', 'ui-number', `${v.parts[id]}/${LIMITS[id]}`));
    }
    const button = (name: keyof typeof ICONS, text: LocalText, run: () => void): HTMLElement => {
      const b = el('button', 'ph-do', icon(name)), t = el('span');
      b.type = 'button';
      ui.write(t, text);
      b.append(t);
      b.addEventListener('click', run);
      return b;
    };
    const file = new File([photo.picture], `istanbul-${photo.id}.png`, { type: 'image/png' }), gone = (): void => this.#result.replaceChildren();
    const does = el('div', 'ph-does', button('save', { tr: 'Cihaza kaydet', en: 'Download' }, () => Object.assign(el('a'), { href: this.#url, download: file.name }).click()));
    if (navigator.canShare?.({ files: [file] })) does.append(button('share', { tr: 'Paylaş', en: 'Share' }, () => void navigator.share({ files: [file] }).catch(() => {})));
    does.append(button('close', { tr: 'Devam', en: 'Go on' }, gone));
    const info = el('div', 'ph-info', title, el('div', 'ph-total', total, stars), bars, notes);
    if (first) ui.write(info.insertBefore(el('p', 'ph-first'), notes), { tr: 'Koleksiyona girdi! +250 ₺', en: 'Added to your collection! +250 ₺' });
    info.append(does);
    const card = el('div', 'ph-result', el('div', 'ph-print', image), info);
    card.dataset.shape = photo.width > photo.height * 1.15 ? 'wide' : 'tall';
    this.#result.replaceChildren(card);
  }

  dispose(): void {
    this.#typed();
    removeEventListener('resize', this.#resize);
    URL.revokeObjectURL(this.#url);
  }
}
