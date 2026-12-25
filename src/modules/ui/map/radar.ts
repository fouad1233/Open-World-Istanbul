import type { Atlas } from './atlas.ts';
import type { Guide } from './guide.ts';
import { drawBadge } from './icons.ts';
import type { Pins } from './pins.ts';
import { clampToRim, MapView } from './projection.ts';
import type { Theme } from './render/palette.ts';

export interface RadarState { x: number; y: number; z: number; /** Way the camera looks. */ yaw: number; /** Way the player looks. */ heading: number; speed: number; /** Metres above the ground. */ altitude: number }

/** Metres per pixel: close on foot, wide in a fast car, wider from a plane. */
export const radarScale = (speed: number, altitude: number): number => Math.min(14, 0.62 + Math.max(0, speed - 2) * 0.062 + Math.max(0, altitude - 12) * 0.016);

const BADGE = 17;
/** Floors above or below before a small arrow says so. */
const STOREY = 6;

/** The small map: turns with the camera, shows more of what lies ahead. */
export class Radar {
  readonly root = document.createElement('div');
  readonly view = new MapView();
  readonly #canvas = document.createElement('canvas');
  readonly #c = this.#canvas.getContext('2d')!;
  readonly #sizes: ResizeObserver;
  #dpr = 1;
  #last = '';
  /** Milliseconds of the last picture, smoothed. */
  ms = 0;
  pictures = 0;

  constructor() {
    this.root.className = 'map-radar';
    this.root.append(this.#canvas);
    this.view.anchor = 0.64;
    this.view.scale = 0.62;
    this.#sizes = new ResizeObserver(() => this.#resize());
    this.#sizes.observe(this.root);
  }

  #resize(): void {
    this.#dpr = Math.min(2, devicePixelRatio || 1);
    this.view.width = this.root.clientWidth;
    this.view.height = this.root.clientHeight;
    this.#canvas.width = Math.round(this.view.width * this.#dpr);
    this.#canvas.height = Math.round(this.view.height * this.#dpr);
    this.#last = '';
  }

  update(dt: number, at: RadarState, atlas: Atlas, pins: Pins, guide: Guide, theme: Theme, wanted: number): void {
    const v = this.view;
    if (v.width < 2) return;
    this.root.toggleAttribute('data-wanted', wanted > 0);
    v.scale += (radarScale(at.speed, at.altitude) - v.scale) * Math.min(1, dt * 1.6);
    v.x = at.x;
    v.z = at.z;
    v.yaw = at.yaw;
    // At most 30 pictures a second; standing still, moving things on the map are looked at 20 times a second.
    if ((this.#rest += dt) < 0.03) return;
    const now = `${Math.round(at.x / v.scale / 0.4)} ${Math.round(at.z / v.scale / 0.4)} ${Math.round(at.yaw * 150)} ${Math.round(at.heading * 60)} ${Math.round(Math.log(v.scale) * 160)} ${atlas.version} ${guide.version} ${pins.version} ${theme}`;
    if (now === this.#last && this.#rest < 0.05) return;
    this.#rest = 0;
    this.#last = now;
    const started = performance.now();
    this.#draw(at, atlas, pins, guide, theme);
    this.ms += (performance.now() - started - this.ms) * 0.05;
    this.pictures++;
  }
  #rest = 0;

  #draw(at: RadarState, atlas: Atlas, pins: Pins, guide: Guide, theme: Theme): void {
    const c = this.#c, v = this.view, dpr = this.#dpr, cx = v.width / 2, cy = v.height * v.anchor, p = { x: 0, y: 0 };
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    c.translate(cx, cy);
    c.rotate(v.yaw);
    c.translate(-cx, -cy);
    atlas.draw(c, v, dpr, theme, false);
    c.restore();
    if (guide.route) drawRoute(c, v, guide.route, 4.5, theme);
    const reach = (Math.hypot(v.width, v.height) + BADGE) * v.scale, rim = BADGE / 2 + 1.5;
    for (const pin of pins.all) {
      const { blip } = pin, { position, sticky } = blip;
      if (blip.show === 'map') continue;
      const far = Math.abs(position.x - v.x) > reach || Math.abs(position.z - v.z) > reach;
      if (far && !sticky) continue;
      v.toScreen(position.x, position.z, p);
      const moved = sticky ? clampToRim(p, cx, cy, v.width, v.height, rim, 4) : false;
      if (!sticky && (p.x < -9 || p.y < -9 || p.x > v.width + 9 || p.y > v.height + 9)) continue;
      drawBadge(c, pin.glyph, pin.color, BADGE, p.x, p.y, dpr);
      // y = 0 means that nobody knows the height.
      const above = position.y ? position.y - at.y : 0;
      if (!moved && Math.abs(above) > STOREY) this.#arrow(p.x + BADGE * 0.62, p.y, above > 0);
    }
    if (guide.waypoint) {
      v.toScreen(guide.waypoint.x, guide.waypoint.z, p);
      clampToRim(p, cx, cy, v.width, v.height, rim, 4);
      drawBadge(c, 'waypoint', WAYPOINT, 20, p.x, p.y - 8, dpr);
    }
    // North.
    p.x = cx + Math.sin(v.yaw) * 1000;
    p.y = cy - Math.cos(v.yaw) * 1000;
    clampToRim(p, cx, cy, v.width, v.height, 9, 4);
    this.#north(p.x, p.y);
    drawArrow(c, cx, cy, v.yaw - at.heading, 9);
  }

  #arrow(x: number, y: number, up: boolean): void {
    const c = this.#c, s = up ? -1 : 1;
    c.beginPath();
    c.moveTo(x, y + 4.5 * s);
    c.lineTo(x + 4, y - 2 * s);
    c.lineTo(x - 4, y - 2 * s);
    c.closePath();
    c.fillStyle = '#fffaf0';
    c.strokeStyle = '#0c1219';
    c.lineWidth = 1.6;
    c.stroke();
    c.fill();
  }

  #north(x: number, y: number): void {
    const c = this.#c;
    c.beginPath();
    c.arc(x, y, 7, 0, 7);
    c.fillStyle = '#0c1219';
    c.fill();
    c.font = '750 9.5px Archivo, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#f7f1e6';
    c.fillText(this.northLetter, x, y + 0.5);
  }
  /** K for kuzey, N for north. */
  northLetter = 'K';

  dispose(): void {
    this.#sizes.disconnect();
    this.root.remove();
  }
}

export const WAYPOINT = '#e0368c';

/** Glowing line: a wide soft one, then the line itself with a bright core. */
export function drawRoute(c: CanvasRenderingContext2D, v: MapView, route: ReadonlyArray<readonly [number, number, number]>, width: number, theme: Theme): void {
  const p = { x: 0, y: 0 };
  let lx = NaN, ly = NaN, drawing = false;
  c.beginPath();
  for (const [i, [x, , z]] of route.entries()) {
    v.toScreen(x, z, p);
    if (i && Math.abs(p.x - lx) + Math.abs(p.y - ly) < 1.5 && i < route.length - 1) continue;
    // Far outside nothing has to be stroked.
    const near = (a: number, b: number): boolean => a > -400 && b > -400 && a < v.width + 400 && b < v.height + 400;
    if (i && (near(p.x, p.y) || near(lx, ly))) {
      if (!drawing) c.moveTo(lx, ly);
      c.lineTo(p.x, p.y);
      drawing = true;
    } else drawing = false;
    lx = p.x;
    ly = p.y;
  }
  c.lineCap = c.lineJoin = 'round';
  for (const [w, color] of [[width * 2.6, theme === 'night' ? 'rgba(255, 92, 170, .3)' : 'rgba(224, 54, 140, .24)'], [width + 2, 'rgba(255, 250, 240, .92)'], [width, WAYPOINT]] as const) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
}

/** The player. `turn` is clockwise on the screen. */
export function drawArrow(c: CanvasRenderingContext2D, x: number, y: number, turn: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.beginPath();
  c.moveTo(0, -size);
  c.lineTo(size * 0.78, size * 0.8);
  c.lineTo(0, size * 0.42);
  c.lineTo(-size * 0.78, size * 0.8);
  c.closePath();
  c.lineJoin = 'round';
  // A soft edge of two strokes: a canvas shadow is far too dear for every radar picture.
  for (const [width, color] of [[6.5, 'rgba(10, 14, 20, .22)'], [3, '#0c1219']] as const) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.fillStyle = '#fffaf0';
  c.fill();
  c.restore();
}
