import { SeededRng } from '@core/math/index.ts';
import { hex, shadeOf, type Rgb, type Strip } from './strip.ts';

/** Painted flats of the city: cream, sand, rose, grey. */
const WALLS = ['#d9cdb6', '#cdbfa6', '#e2d9c8', '#c7b49b', '#d8b9a0', '#bfb8ac', '#e8dfcc', '#c9a98d', '#b9c0bd', '#d3c39a'].map(hex);
const ROOFS = ['#a8553c', '#9b4a35', '#b56345', '#8e5040', '#94908a'].map(hex);
const GREENS = ['#4c6136', '#586c3d', '#3f5530', '#667a45'].map(hex);
const STONE = hex('#c9c2b0'), LEAD = hex('#7f8a90'), WHITE = hex('#eceae2'), STEEL = hex('#8d959b');

/** Turns metres into the degrees of a panorama. `stretch` > 1 lifts far things a little: that is how the eye remembers them. */
export interface Eye {
  height: number;
  stretch: number;
}

export const elevation = (eye: Eye, km: number, y: number): number => (Math.atan((y - eye.height) / (km * 1000)) * 180 * eye.stretch) / Math.PI;
export const degrees = (km: number, metres: number): number => (Math.atan(metres / (km * 1000)) * 180) / Math.PI;

export interface Slope {
  /** Compass range, degrees from the middle of the picture. */
  from: number;
  to: number;
  /** Shore and ridge, kilometres. */
  near: number;
  far: number;
  /** Ground above the sea at a direction, `t` = 0 shore, 1 ridge. */
  ground(u: number, t: number): number;
  /** 0..1 share of trees. */
  green: number;
  /** Storeys. */
  floors: readonly [number, number];
  rows?: number;
}

/** A hillside full of houses, painted from the ridge down to the water. */
export function slope(s: Strip, eye: Eye, p: Slope, seed: string): void {
  const rng = new SeededRng(seed), rows = p.rows ?? 26;
  for (let r = 0; r <= rows; r++) {
    const t = 1 - r / rows, km = p.near + (p.far - p.near) * t;
    s.at(km);
    for (let u = p.from + rng.range(0, 0.2); u < p.to;) {
      const metres = rng.range(9, 24), w = degrees(km, metres), g = p.ground(u, t);
      const base = elevation(eye, km, Math.max(0.5, g - 14)), foot = elevation(eye, km, Math.max(1, g));
      if (rng.chance(p.green)) {
        const top = elevation(eye, km, g + rng.range(5, 12)), c = shadeOf(rng.pick(GREENS), rng.range(0.8, 1.15));
        s.polygon([[u - w * 0.2, base], [u + w * 1.2, base], [u + w * 1.15, foot + (top - foot) * 0.6], [u + w * 0.8, top], [u + w * 0.25, top], [u - w * 0.1, foot + (top - foot) * 0.55]], c);
      } else {
        const h = rng.range(p.floors[0], p.floors[1]) * 3.1, top = elevation(eye, km, g + h), wall = shadeOf(rng.pick(WALLS), rng.range(0.78, 1.04));
        s.rect(u, base, u + w, top, wall);
        if (rng.chance(0.72)) s.rect(u, top, u + w, elevation(eye, km, g + h + 2.6), shadeOf(rng.pick(ROOFS), rng.range(0.8, 1.1)));
        windows(s, rng, u, foot, w, top, wall);
      }
      // Street lamps between the houses: at night they draw the lanes.
      if (rng.chance(0.3)) s.rect(u, foot, u, foot, WHITE, 255, rng.chance(0.12) ? 100 : 0);
      u += w * rng.range(0.82, 1.25);
    }
  }
}

function windows(s: Strip, rng: SeededRng, u: number, v0: number, w: number, v1: number, wall: Rgb): void {
  const px = (s.frame.right - s.frame.left) / s.frame.width, py = (s.frame.top - s.frame.bottom) / s.frame.height;
  const dark = shadeOf(wall, 0.62);
  for (let v = v0 + py; v < v1 - py; v += py * 2) for (let x = u + px; x < u + w - px * 0.5; x += px * 2) {
    const light = rng.chance(0.3) ? Math.round(rng.range(90, 255)) : 0;
    s.rect(x, v, x + px * 0.5, v + py * 0.5, dark, light, rng.chance(0.2) ? 90 : 0);
  }
}

/** Dome, half domes and minarets of an imperial mosque. `size` = dome crown above the ground in metres. */
export function mosque(s: Strip, eye: Eye, u: number, km: number, ground: number, size: number, minarets: readonly number[], tone: Rgb = STONE): void {
  s.at(km);
  const el = (y: number): number => elevation(eye, km, ground + y), w = (m: number): number => degrees(km, m);
  const cap = (x: number, r: number, y0: number, y1: number): void => void s.polygon(Array.from({ length: 13 }, (_, i) => {
    const a = (Math.PI * i) / 12;
    return [u + w(x + Math.cos(a) * r), el(y0 + Math.sin(a) * (y1 - y0))] as const;
  }), LEAD);
  s.rect(u - w(size * 0.72), el(-6), u + w(size * 0.72), el(size * 0.42), tone);
  for (let x = -0.6; x < 0.65; x += 0.2) s.rect(u + w(size * x), el(size * 0.12), u + w(size * (x + 0.06)), el(size * 0.3), shadeOf(tone, 0.55), 150);
  for (const x of [-0.5, 0.5]) cap(x * size, size * 0.2, size * 0.42, size * 0.56);
  s.rect(u - w(size * 0.4), el(size * 0.4), u + w(size * 0.4), el(size * 0.66), shadeOf(tone, 0.92));
  cap(0, size * 0.44, size * 0.52, size * 0.8);
  s.rect(u - w(size * 0.27), el(size * 0.66), u + w(size * 0.27), el(size * 0.75), tone, 120);
  cap(0, size * 0.28, size * 0.74, size);
  for (const x of minarets) {
    const h = size * 1.32;
    s.rect(u + w(size * x - 1.6), el(-6), u + w(size * x + 1.6), el(h), WHITE, 70);
    for (const b of [0.62, 0.8]) s.rect(u + w(size * x - 2.6), el(h * b), u + w(size * x + 2.6), el(h * b + 1.6), WHITE, 255);
    s.polygon([[u + w(size * x - 1.8), el(h)], [u + w(size * x + 1.8), el(h)], [u + w(size * x), el(h * 1.14)]], LEAD);
  }
}

/** Suspension bridge seen across the water; `u0`, `u1` are its towers. */
export function bridge(s: Strip, eye: Eye, u0: number, u1: number, km: number): void {
  s.at(km);
  const el = (y: number): number => elevation(eye, km, y), side = (u1 - u0) * 0.22, w = degrees(km, 7);
  const metal = hex('#5c666e');
  const deck: Array<readonly [number, number]> = [[u0 - side, el(60)], [u1 + side, el(60)]];
  s.line(deck[0]!, deck[1]!, metal, 210, 0, 2);
  const span = 36;
  for (let i = 0; i < span; i++) {
    const cable = (k: number): readonly [number, number] => [u0 + ((u1 - u0) * k) / span, el(68 + 97 * (2 * (k / span) - 1) ** 2)];
    s.line(cable(i), cable(i + 1), metal, 150, 230, 2);
    if (i) s.line(cable(i), [cable(i)[0], el(62)], shadeOf(metal, 1.15), 40, 230);
  }
  s.line([u0, el(165)], deck[0]!, metal, 120, 230).line([u1, el(165)], deck[1]!, metal, 120, 230);
  for (const u of [u0, u1]) s.rect(u - w / 2, el(0), u + w / 2, el(165), metal, 120, 230).rect(u - w / 2, el(163), u + w / 2, el(168), metal, 255, 255);
}

/** Wide avenue that runs away from the eye towards a direction, with lamps and the lights of the evening traffic. */
export function avenue(s: Strip, eye: Eye, rng: SeededRng, u: number, from: number, to: number, ground: number): void {
  const asphalt = hex('#6d6e70');
  for (let km = to; km > from; km *= 0.985) {
    const next = km * 0.985, bend = (k: number): number => u + Math.sin(k * 2.1) * 5, v = (k: number): number => elevation(eye, k, ground + 8), w = degrees(km, 24), v0 = v(next), v1 = v(km), x = bend(km);
    s.at(km).rect(x - w, v0, x + w, v1, asphalt, 26);
    // Two carriageways: tail lamps on the right, head lamps on the left.
    for (let i = 0; i < 3; i++) s.rect(x + w * rng.range(0.15, 0.85), v0, x + w * 0.15, v0, hex('#8d3a34'), rng.chance(0.5) ? 220 : 0, 240).rect(x - w * rng.range(0.15, 0.85), v0, x - w * 0.15, v0, WHITE, rng.chance(0.4) ? 220 : 0, 110);
    s.rect(x - w * 1.1, v0, x - w * 1.1, v0, WHITE, 255).rect(x + w * 1.1, v0, x + w * 1.1, v0, WHITE, 255);
  }
}

/** Maiden's Tower on its rock. */
export function maidensTower(s: Strip, eye: Eye, u: number, km: number): void {
  s.at(km);
  const el = (y: number): number => elevation(eye, km, y), w = (m: number): number => degrees(km, m);
  s.rect(u - w(26), el(0), u + w(30), el(3), hex('#8d8778'), 60).rect(u - w(16), el(3), u + w(20), el(9), WHITE, 190).rect(u - w(16), el(9), u + w(20), el(11), ROOFS[0]!);
  s.rect(u - w(6), el(3), u + w(6), el(23), WHITE, 210).rect(u - w(8), el(17), u + w(8), el(18.5), WHITE, 255);
  s.polygon([[u - w(6), el(23)], [u + w(6), el(23)], [u + w(4), el(29)], [u - w(4), el(29)]], LEAD).rect(u - w(0.6), el(29), u + w(0.6), el(40), LEAD);
}

/** Round stone tower with a cone, the landmark of Galata. */
export function galataTower(s: Strip, eye: Eye, u: number, km: number, ground: number): void {
  s.at(km);
  const el = (y: number): number => elevation(eye, km, ground + y), w = (m: number): number => degrees(km, m), stone = hex('#b9a98c');
  s.rect(u - w(8), el(-5), u + w(8), el(46), stone, 60).rect(u - w(9), el(40), u + w(9), el(46), stone, 230).polygon([[u - w(9), el(46)], [u + w(9), el(46)], [u, el(67)]], LEAD);
}

/** Office tower: glass grid, lit offices, red lamp on the roof. */
export function skyscraper(s: Strip, eye: Eye, rng: SeededRng, u: number, km: number, ground: number, h: number, width: number, tone: Rgb): void {
  s.at(km);
  const el = (y: number): number => elevation(eye, km, ground + y), w = degrees(km, width), crown = rng.next();
  s.rect(u - w / 2, el(-120), u + w / 2, el(h), tone).rect(u + w * 0.22, el(-120), u + w / 2, el(h), shadeOf(tone, 0.72));
  // Flat roof, slanted glass, or a narrower block on top with a lit band.
  if (crown > 0.66) s.polygon([[u - w / 2, el(h)], [u + w / 2, el(h)], [u + w / 2, el(h + width * 0.55)]], shadeOf(tone, 0.88));
  else if (crown > 0.3) s.rect(u - w * 0.3, el(h), u + w * 0.3, el(h + 14), shadeOf(tone, 0.85)).rect(u - w / 2, el(h - 3), u + w / 2, el(h), WHITE, 190, crown > 0.5 ? 110 : 0);
  const py = (s.frame.top - s.frame.bottom) / s.frame.height, floor = Math.max(py * 1.01, el(8) - el(4)), px = (s.frame.right - s.frame.left) / s.frame.width;
  for (let v = el(-110); v < el(h - 6); v += floor * 1.6) {
    const busy = rng.chance(0.55);
    for (let x = u - w / 2 + px; x < u + w / 2 - px; x += px * 3) s.rect(x, v, x + px * 2, v + floor * 0.8, shadeOf(tone, x > u + w * 0.22 ? 0.55 : 0.78), busy && rng.chance(0.62) ? Math.round(rng.range(110, 255)) : 0, rng.chance(0.65) ? 110 : 0);
  }
  s.rect(u - w * 0.03, el(h), u + w * 0.03, el(h + 16), STEEL).rect(u - w * 0.05, el(h + 15), u + w * 0.05, el(h + 18), STEEL, 255, 255);
}
export { GREENS, LEAD, ROOFS, WALLS, WHITE };
