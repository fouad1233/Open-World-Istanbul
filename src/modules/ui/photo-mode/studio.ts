import { Euler, Vector3 } from 'three/webgpu';
import type { GameContext, PhysicsLayer, Unsubscribe } from '@contracts';
import '@contracts/ext/player.ts';
import { clamp } from '@core';
import type { PhotoRecord } from '@contracts/ext/photos.ts';
import type { Album } from './album.ts';
import { el } from './dom.ts';
import { crop, FRAMES, type Frame, type FrameText } from './frames.ts';
import { EXPOSURES, Lens } from './lens.ts';
import { develop, LOOKS, mixed, shade, svgFilter, type Look } from './looks.ts';
import { Panel } from './panel.ts';
import { GOOD, judge, type Verdict } from './score.ts';
import type { Sight } from './sight.ts';
import { Stage } from './stage.ts';
import { step, type Room } from './tripod.ts';

const REACH = 45;
const WALLS: readonly PhysicsLayer[] = ['static', 'terrain', 'tunnel'];
/** Lira for the first good picture of a landmark. */
const PRIZE = 250;

export interface Settings {
  fov: number;
  roll: number;
  /** 0 = everything sharp, 1 = wide open. */
  aperture: number;
  /** Metres. */
  focus: number;
  look: Look;
  strength: number;
  /** -1..1 stops. */
  light: number;
  frame: Frame;
  grid: boolean;
  /** Written by the player; empty = found by itself. */
  title: string;
}

/** One session behind the camera, from P to P. */
export class Studio {
  readonly set: Settings;
  readonly stage: Stage;
  readonly ctx: GameContext;
  readonly #sight: Sight;
  readonly #album: Album;
  readonly #best: Map<string, number>;
  readonly #lens = new Lens();
  readonly #panel: Panel;
  readonly #off: Unsubscribe[] = [];
  readonly #at = new Vector3();
  readonly #turn = new Euler(0, 0, 0, 'YXZ');
  readonly #room: Room;
  readonly #fov: number;
  readonly #speed = new Vector3();
  readonly #filter = el('div', 'ph-filter');
  #yaw = 0;
  #pitch = 0;
  #still = 0;
  #judged = 0;
  #verdict: Verdict;
  /** Waits for the next finished picture. */
  #shot: ((picture: HTMLCanvasElement) => void) | null = null;
  /** From the screen: move pad and pinch, metres in this frame. */
  readonly push = { x: 0, y: 0, z: 0 };
  readonly pad = { x: 0, y: 0 };

  constructor(ctx: GameContext, sight: Sight, album: Album, best: Map<string, number>, close: () => void) {
    this.ctx = ctx;
    this.#sight = sight;
    this.#album = album;
    this.#best = best;
    const { services } = ctx, ui = services.get('ui'), { camera } = services.get('render'), world = services.get('world'), player = services.tryGet('player'), physics = services.tryGet('physics');
    this.#fov = camera.fov;
    this.#at.copy(camera.position);
    this.#turn.setFromQuaternion(camera.quaternion);
    this.#yaw = this.#turn.y;
    this.#pitch = this.#turn.x;
    this.set = { fov: camera.fov, roll: 0, aperture: 0, focus: 12, look: LOOKS[0]!, strength: 1, light: 0, frame: FRAMES[0]!, grid: true, title: '' };
    const centre = player ? { x: player.position.x, y: player.position.y + 1.2, z: player.position.z } : { x: this.#at.x, y: this.#at.y, z: this.#at.z };
    this.#room = {
      centre, reach: REACH + (player?.vehicle?.def.dimensions.length ?? 0),
      floor: (x, y, z) => Math.max(world.surfaceHeight(x, z, y + 0.3), world.isWater(x, z) ? 0.2 : -Infinity),
      blocked: (x, y, z) => (physics?.overlapSphere({ x, y, z }, 0.22, WALLS).length ?? 0) > 0,
    };
    this.stage = new Stage(ctx);
    const view = services.tryGet('camera');
    if (view) {
      view.mode = 'scripted';
      this.#off.push(() => view.release());
    }
    const hud = ui.hudVisible;
    ui.hudVisible = false;
    this.#off.push(() => (ui.hudVisible = hud), ui.openMenu('photo', { pause: false }));
    const context = services.tryGet('input')?.push('free');
    if (context) this.#off.push(context);
    this.#panel = new Panel(this, close);
    // It has to be in the document to be found by its name.
    document.body.append(this.#filter);
    this.#panel.under.append(this.#lens.canvas);
    this.#off.push(ui.mount('menu', this.#panel.root));
    this.#verdict = judge(this.#sight.scene(camera, 0, 0, false));
    this.set.focus = clamp(sight.depth(camera, 0, 0), 1, 400);
    this.lookChanged();
    this.#panel.refresh();
  }

  get verdict(): Verdict {
    return this.#verdict;
  }

  /** Something in the picture is different: start the exposure again. */
  changed(): void {
    this.#still = 0;
    this.#lens.reset();
  }

  lookChanged(): void {
    const look = mixed(this.set.look, this.set.strength, this.set.light), plain = look.id === 'none' && this.set.light === 0;
    this.#filter.innerHTML = `<svg width="0" height="0"><filter id="owi-look" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">${svgFilter(look)}</filter></svg>`;
    const filter = plain ? '' : 'url(#owi-look)';
    this.ctx.services.get('render').renderer.domElement.style.filter = filter;
    this.#lens.canvas.style.filter = filter;
    this.paint();
  }

  /** Frame, dark corners and what the crop leaves out, over the live picture. */
  paint(): void {
    const { over } = this.#panel, w = innerWidth, h = innerHeight, dpr = Math.min(2, devicePixelRatio), g = over.getContext('2d')!;
    over.width = w * dpr;
    over.height = h * dpr;
    g.scale(dpr, dpr);
    const { frame, look, strength } = this.set, box = crop(w, h, frame.ratio), vignette = look.vignette * strength;
    if (vignette > 0) {
      const dark = g.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2);
      for (let i = 0; i <= 8; i++) dark.addColorStop(i / 8, `rgb(0 0 0 / ${(1 - shade((i / 8) * Math.SQRT2, 0, vignette)).toFixed(3)})`);
      g.save();
      g.translate(box.x + box.w / 2, box.y + box.h / 2);
      g.scale(box.w / 2, box.h / 2);
      g.fillStyle = dark;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    if (frame.ratio) {
      g.fillStyle = 'rgb(8 11 15 / .93)';
      g.beginPath();
      g.rect(0, 0, w, h);
      g.rect(box.x, box.y + box.h, box.w, -box.h);
      g.fill('evenodd');
    }
    g.save();
    g.translate(box.x, box.y);
    frame.paint(g, box.w, box.h, this.text());
    g.restore();
    this.#panel.grid(this.set.grid ? box : null);
  }

  text(): FrameText {
    const { services } = this.ctx, ui = services.get('ui'), at = this.#room.centre, district = services.get('world').districtAt(at.x, at.z);
    const title = this.set.title || (this.#verdict.main ? ui.t(this.#verdict.main.name) : district ? ui.t(district.name) : 'İstanbul');
    return { title, line: [district ? ui.t(district.name) : 'İstanbul', this.clock()].filter((t) => t !== title).join(' · ') };
  }

  clock(): string {
    const hours = this.ctx.services.tryGet('environment')?.timeOfDay ?? 12, minutes = Math.floor(hours * 60) % 1440;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}.${String(minutes % 60).padStart(2, '0')}`;
  }

  /* ---------------------------------------------------------------- hands on the camera */

  /** Radians. */
  look(dx: number, dy: number): void {
    // A long lens moves slower.
    const slow = this.set.fov / 60;
    this.#yaw -= dx * slow;
    this.#pitch = clamp(this.#pitch + dy * slow, -1.35, 1.35);
    this.changed();
  }

  zoom(factor: number): void {
    this.set.fov = clamp(this.set.fov * factor, 8, 95);
    this.changed();
    this.#panel.refresh();
  }

  /** `x`, `y` = place in the picture, -1..1. */
  focusAt(x: number, y: number): void {
    this.set.focus = clamp(this.#sight.depth(this.ctx.services.get('render').camera, x, y), 0.5, 400);
    this.changed();
    this.#panel.refresh();
  }

  update(dt: number): void {
    this.stage.before();
    const input = this.ctx.services.tryGet('input'), s = this.#speed, look = input?.look;
    if (look && (look.x || look.y) && input?.device === 'gamepad') this.look(look.x, look.y);
    const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text', on = input && !typing ? 1 : 0;
    const right = on * (input?.axis('move-x') ?? 0) + this.pad.x, ahead = on * (input?.axis('move-y') ?? 0) + this.pad.y, up = on * ((input?.down('jump') ? 1 : 0) - (input?.down('crouch') ? 1 : 0)), fast = input?.down('sprint') ? 12 : 3.2;
    const sin = Math.sin(this.#yaw), cos = Math.cos(this.#yaw), k = 1 - Math.exp(-10 * dt);
    s.x += ((cos * right - sin * ahead) * fast - s.x) * k;
    s.z += ((-sin * right - cos * ahead) * fast - s.z) * k;
    s.y += ((up + Math.sin(this.#pitch) * ahead) * fast - s.y) * k;
    const { push } = this, dx = s.x * dt + cos * push.x, dy = s.y * dt + push.y, dz = s.z * dt - sin * push.x;
    push.x = push.y = push.z = 0;
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 2e-4) {
      step(this.#at, dx, dy, dz, this.#room);
      this.changed();
    }
    if (!typing && input?.pressed('confirm') && !(document.activeElement instanceof HTMLButtonElement)) void this.shoot();
    if (input?.pressed('zoom-in')) this.zoom(0.94);
    if (input?.pressed('zoom-out')) this.zoom(1.064);
    if (!this.stage.still) this.changed();
    this.#still++;
    if ((this.#judged += dt) > 0.35) {
      this.#judged = 0;
      const { camera } = this.ctx.services.get('render'), before = this.#verdict.main?.id;
      this.#verdict = judge(this.#sight.scene(camera, this.set.roll, this.set.focus, this.set.aperture > 0.05));
      this.#panel.tags(this.#verdict);
      if (before !== this.#verdict.main?.id) this.paint();
    }
    this.#panel.exposing(this.set.aperture > 0 ? this.#lens.count / EXPOSURES : 1);
  }

  /** The camera module leaves the camera alone in the mode `scripted`; this is its place. */
  lateUpdate(): void {
    this.stage.after();
    const { camera } = this.ctx.services.get('render'), { fov, roll, aperture, focus } = this.set;
    camera.position.copy(this.#at);
    camera.quaternion.setFromEuler(this.#turn.set(this.#pitch, this.#yaw, roll, 'YXZ'));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    if (aperture > 0 && this.#still > 4) this.#lens.aim(camera, aperture * Math.min(1.4, focus * 0.035), focus);
  }

  /** The render module has just drawn; the picture is only there until this task ends. */
  drawn(): void {
    const { renderer } = this.ctx.services.get('render'), picture = renderer.domElement;
    if (this.set.aperture > 0) {
      if (this.#still > 4) this.#lens.expose(picture);
      if (!this.#lens.done || !this.#shot) return;
      this.#shot(this.#lens.canvas);
    } else this.#shot?.(picture);
    this.#shot = null;
  }

  /* ---------------------------------------------------------------- the picture */

  /** Small unfiltered copy for the filter buttons. */
  async sample(width: number, height: number): Promise<ImageData> {
    const c = el('canvas');
    Object.assign(c, { width, height });
    const g = c.getContext('2d', { willReadFrequently: true })!;
    await this.#picture((p) => {
      const k = Math.min(p.width / width, p.height / height), w = width * k, h = height * k;
      g.drawImage(p, (p.width - w) / 2, (p.height - h) / 2, w, h, 0, 0, width, height);
    });
    return g.getImageData(0, 0, width, height);
  }

  #picture(use: (picture: HTMLCanvasElement) => void): Promise<void> {
    return new Promise((done) => {
      const other = this.#shot;
      this.#shot = (p) => {
        other?.(p);
        use(p);
        done();
      };
    });
  }

  #busy = false;

  async shoot(): Promise<PhotoRecord | null> {
    if (this.#busy) return null;
    this.#busy = true;
    const { services, events } = this.ctx, { camera } = services.get('render'), { frame } = this.set, canvas = el('canvas'), g = canvas.getContext('2d', { willReadFrequently: true })!;
    try {
      this.#panel.waiting(true);
      this.#verdict = judge(this.#sight.scene(camera, this.set.roll, this.set.focus, this.set.aperture > 0.05));
      await this.#picture((p) => {
        const box = crop(p.width, p.height, frame.ratio);
        Object.assign(canvas, { width: box.w, height: box.h });
        g.drawImage(p, -box.x, -box.y);
      });
      services.tryGet('audio')?.play('ui.camera', { bus: 'ui' });
      this.#panel.flash();
      const { width, height } = canvas, look = mixed(this.set.look, this.set.strength, this.set.light);
      if (look.id !== 'none' || this.set.light !== 0) {
        const image = g.getImageData(0, 0, width, height);
        develop(image.data, width, height, look, Math.round(performance.now()));
        g.putImageData(image, 0, 0);
      }
      frame.paint(g, width, height, this.text());
      const thumb = el('canvas'), k = 360 / Math.max(width, height);
      Object.assign(thumb, { width: Math.round(width * k), height: Math.round(height * k) });
      const t = thumb.getContext('2d')!;
      t.imageSmoothingQuality = 'high';
      t.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      const blob = (c: HTMLCanvasElement, type: string): Promise<Blob> => new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('The picture is empty'))), type, 0.82));
      const { x, y, z } = this.#room.centre, district = services.get('world').districtAt(x, z), verdict = this.#verdict;
      const record: PhotoRecord = {
        id: `${Date.now().toString(36)}`, at: Date.now(), picture: await blob(canvas, 'image/png'), thumb: await blob(thumb, 'image/jpeg'), width, height, clock: this.clock(), score: verdict.score,
        place: district?.name ?? { tr: 'İstanbul', en: 'Istanbul' }, landmarks: verdict.seen.map(({ id, name }) => ({ id, name })),
      };
      await this.#album.add(record);
      events.emit('photo:taken', { picture: record.picture, position: [x, y, z] });
      this.#panel.result(record, verdict, this.#collect(verdict));
      return record;
    } finally {
      this.#busy = false;
      this.#panel.waiting(false);
    }
  }

  /** True for the first good picture of this landmark. */
  #collect({ main, score }: Verdict): boolean {
    if (!main) return false;
    const old = this.#best.get(main.id) ?? 0;
    if (score > old) this.#best.set(main.id, score);
    if (score < GOOD || old >= GOOD) return false;
    const { events, services } = this.ctx;
    events.emit('collectible:found', { kind: 'photo', id: main.id, total: this.#sight.count, found: [...this.#best.values()].filter((v) => v >= GOOD).length });
    services.tryGet('economy')?.earn(PRIZE, 'photo');
    return true;
  }

  dispose(): void {
    const { camera, renderer } = this.ctx.services.get('render');
    renderer.domElement.style.filter = '';
    this.#filter.remove();
    this.#panel.dispose();
    this.#lens.dispose();
    for (const undo of this.#off) undo();
    this.stage.dispose();
    camera.fov = this.#fov;
    camera.updateProjectionMatrix();
  }
}
