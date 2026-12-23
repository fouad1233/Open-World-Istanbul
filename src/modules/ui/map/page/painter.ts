import type { LocalText } from '@contracts';
import type { Atlas } from '../atlas.ts';
import { cluster, type Spot } from '../cluster.ts';
import type { Discovery } from '../discovery.ts';
import type { Guide } from '../guide.ts';
import { drawBadge } from '../icons.ts';
import { drawLabels, Shelf, type Label } from '../labels.ts';
import type { Category, Pin, Pins } from '../pins.ts';
import type { WaterName } from '../places.ts';
import type { MapView } from '../projection.ts';
import { drawArrow, drawRoute, WAYPOINT } from '../radar.ts';
import { PALETTES, type Theme } from '../render/palette.ts';

export interface Scene {
  atlas: Atlas;
  pins: Pins;
  guide: Guide;
  discovery: Discovery;
  waters: readonly WaterName[];
  districts: ReadonlyArray<{ name: LocalText; x: number; z: number; id: string }>;
  hidden: ReadonlySet<Category>;
  player: { x: number; z: number; heading: number } | null;
  selected: Pin | null;
  theme: Theme;
  /** Text in the player's language. */
  t(text: LocalText): string;
}

/** A pin on the screen that can be touched. */
export interface Target { x: number; y: number; r: number; pins: Pin[] }
type PinSpot = Spot & { pin: Pin };

const BADGE = 22, BIG = 29;

/** Everything on top of the tiles: veil, route, badges, names. */
export class Painter {
  readonly targets: Target[] = [];
  readonly #veil = document.createElement('canvas');
  #veilState = '';

  draw(c: CanvasRenderingContext2D, v: MapView, dpr: number, s: Scene): void {
    const palette = PALETTES[s.theme], p = { x: 0, y: 0 }, shelf = new Shelf(), labels: Label[] = [], scale = v.scale;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const streets = s.atlas.draw(c, v, dpr, s.theme, true);
    this.#drawVeil(c, v, s);
    if (s.guide.route) drawRoute(c, v, s.guide.route, 5, s.theme);

    this.targets.length = 0;
    const box = v.bounds({ x0: 0, z0: 0, x1: 0, z1: 0 }), spots: PinSpot[] = [];
    for (const pin of s.pins.all) {
      const { x, z } = pin.blip.position;
      if (pin.blip.show === 'radar' || x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      if (pin !== s.selected && (scale > pin.from || s.hidden.has(pin.category))) continue;
      spots.push({ x, z, group: pin === s.selected ? 'selected' : pin.landmark ? 'landmark' : pin.category, pin });
    }
    const big = (pin: Pin): boolean => pin.landmark !== undefined || pin === s.selected;
    const groups = cluster(spots, scale, 30).map((g) => ({ g, pin: g.items.find((i) => i.pin.landmark)?.pin ?? g.items[0].pin }));
    for (const { g, pin } of groups.sort((a, b) => Number(big(a.pin)) - Number(big(b.pin)))) {
      v.toScreen(g.x, g.z, p);
      const size = big(pin) ? BIG : BADGE, r = size / 2, count = g.items.length;
      drawBadge(c, pin.glyph, pin.color, size, p.x, p.y, dpr, count);
      shelf.take(p.x - r, p.y - r, p.x + r, p.y + r);
      this.targets.push({ x: p.x, y: p.y, r: r + 4, pins: g.items.map((i) => i.pin) });
      if (count === 1 && pin.blip.label && (pin.landmark || pin === s.selected || scale < pin.from * 0.55)) {
        labels.push({ text: shorten(s.t(pin.blip.label)), x: p.x, y: p.y, badge: r, size: pin.landmark ? 13 : 11.5, weight: pin.landmark ? 720 : 620, color: pin === s.selected || pin.landmark ? palette.text : s.theme === 'day' ? pin.color : palette.streetText, halo: palette.textHalo, priority: pin === s.selected ? 100 : pin.landmark ? 60 + pin.landmark.height / 50 : 20 + Math.min(9, pin.from), apart: 60 });
      }
    }

    this.#names(v, s, labels);
    for (const l of streets) {
      v.toScreen(l.x, l.z, p);
      labels.push({ text: l.text, x: p.x, y: p.y, angle: l.angle, size: l.rank > 3 ? 12 : 11, weight: l.rank > 3 ? 660 : 560, color: palette.streetText, halo: l.rank > 3 && s.theme === 'day' ? 'rgba(255, 246, 214, .95)' : palette.textHalo, priority: 10 + l.rank * 2, apart: 200, spacing: 0.01 });
    }
    drawLabels(c, labels, shelf, v.width, v.height);

    if (s.guide.waypoint) {
      v.toScreen(s.guide.waypoint.x, s.guide.waypoint.z, p);
      drawBadge(c, 'waypoint', WAYPOINT, 34, p.x, p.y - 14, dpr);
    }
    if (s.player) {
      v.toScreen(s.player.x, s.player.z, p);
      c.beginPath();
      c.arc(p.x, p.y, 19, 0, 7);
      c.fillStyle = 'rgba(224, 54, 140, .2)';
      c.fill();
      drawArrow(c, p.x, p.y, -s.player.heading, 12);
    }
  }

  #drawVeil(c: CanvasRenderingContext2D, v: MapView, s: Scene): void {
    const state = `${s.discovery.version}/${s.theme}`, w = s.discovery.world;
    if (state !== this.#veilState) {
      this.#veilState = state;
      s.discovery.paintVeil(this.#veil, PALETTES[s.theme].veil);
    }
    const a = v.toScreen(w.x0, w.z0, { x: 0, y: 0 }), b = v.toScreen(w.x1, w.z1, { x: 0, y: 0 });
    c.imageSmoothingEnabled = true;
    c.drawImage(this.#veil, a.x, a.y, b.x - a.x, b.y - a.y);
  }

  /** Seas, municipalities, districts, neighbourhoods: big ones from far away, small ones close by. */
  #names(v: MapView, s: Scene, labels: Label[]): void {
    const palette = PALETTES[s.theme], p = { x: 0, y: 0 }, scale = v.scale;
    const add = (x: number, z: number, label: Omit<Label, 'x' | 'y'>): void => {
      v.toScreen(x, z, p);
      if (p.x > -80 && p.y > -20 && p.x < v.width + 80 && p.y < v.height + 20) labels.push({ ...label, x: p.x, y: p.y });
    };
    for (const w of s.waters) if (scale < w.from && scale > w.from / 16) add(w.x, w.z, { text: s.t(w.name), angle: w.angle, size: Math.min(24, 11 + 40 / scale + (w.from > 50 ? 5 : 0)), italic: true, weight: 560, spacing: 0.12, color: palette.waterText, halo: 'rgba(10, 50, 80, .28)', priority: 70 });
    const caps = (name: string): string => name.toLocaleUpperCase('tr');
    if (scale > 9) for (const m of s.discovery.municipalities) add(m.x, m.z, { text: caps(m.name), size: Math.min(17, 10 + m.area / 9e6), weight: 740, spacing: 0.2, color: palette.capsText, halo: palette.textHalo, priority: 50 + m.area / 1e7 });
    if (scale <= 16 && scale > 1.5) for (const d of s.districts) add(d.x, d.z, { text: caps(s.t(d.name)), size: 13.5, weight: 740, spacing: 0.2, color: palette.capsText, halo: palette.textHalo, priority: 58 });
    if (scale <= 9 && scale > 0.7) for (const n of s.discovery.neighbourhoods) {
      if (!n || (n.district && scale > 3)) continue;
      add(n.x, n.z, { text: caps(n.name), size: 11, weight: 700, spacing: 0.16, color: palette.capsText, halo: palette.textHalo, priority: 34 + Math.min(5, n.area / 1e6) });
    }
  }
}

const shorten = (text: string): string => (text.length > 34 ? `${text.slice(0, 32).trimEnd()}…` : text);
