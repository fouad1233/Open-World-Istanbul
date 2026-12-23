import type { ModelBuilderApi, Vec2 } from '@contracts';
import { alem } from './domes.ts';
import { BAND, moulding, muqarnas, polygonOutline, rectOutline, ringLoft, squareRadius } from './shapes.ts';

/** Period and material of a minaret. */
export type MinaretStyle = 'classical' | 'fluted' | 'baroque' | 'empire' | 'brick';

/** Height, balconies and style of a minaret. */
export interface MinaretOptions {
  /** Ground to the tip of the finial. */
  height: number;
  /** Radius of the shaft above its foot. Default height / 40. */
  radius?: number;
  /** 1 to 4. */
  balconies?: number;
  style?: MinaretStyle;
  /** Height of the square base, usually the wall height of the mosque. Default 0.2 of the height. */
  base?: number;
  /** Heights of the balcony floors, 0..1 of the total; default by number of balconies. */
  floors?: readonly number[];
  /** Material of the cone. Default lead, stone for baroque. */
  cap?: string;
  stone?: string;
  /** Direction of the balcony doors; 0 = front. Qibla by default (back). */
  doorYaw?: number;
  /** Floodlights at the foot. Default true. */
  lit?: boolean;
  /** Fewer facets and no small parts, for the thousands of ordinary mosques. */
  simple?: boolean;
}

const BALCONIES: Record<number, readonly number[]> = { 1: [0.66], 2: [0.55, 0.71], 3: [0.46, 0.6, 0.74], 4: [0.4, 0.52, 0.64, 0.76] };

interface Look { sides: number; upper: number; cone: number; flutes: boolean; corbel: number; cap: string }
const LOOKS: Record<MinaretStyle, Look> = {
  classical: { sides: 16, upper: 0.82, cone: 5.6, flutes: false, corbel: 1.62, cap: 'lead' },
  fluted: { sides: 16, upper: 0.82, cone: 5.6, flutes: true, corbel: 1.62, cap: 'lead' },
  baroque: { sides: 16, upper: 0.8, cone: 4.6, flutes: true, corbel: 1.7, cap: 'limestone-pale' },
  empire: { sides: 20, upper: 0.76, cone: 5.4, flutes: true, corbel: 1.9, cap: 'lead' },
  brick: { sides: 12, upper: 0.84, cone: 5, flutes: false, corbel: 1.55, cap: 'lead' },
};

/** Minaret from the slender classical type with muqarnas balconies to the fluted columns of the Bosphorus mosques. */
export function minaret(b: ModelBuilderApi, o: MinaretOptions): void {
  const { height } = o, style = o.style ?? 'classical', look = LOOKS[style];
  const r = o.radius ?? height / 40, base = o.base ?? height * 0.2, count = o.balconies ?? (height > 60 ? 3 : height > 40 ? 2 : 1);
  const floors = (o.floors ?? BALCONIES[count] ?? BALCONIES[1]!).map((k) => k * height);
  const cap = o.cap ?? look.cap, stone = o.stone ?? (style === 'brick' ? 'brick-pink' : 'limestone-pale');
  const finial = Math.max(1.1, height * 0.045), cone = r * look.cone, eave = height - finial - cone;
  const foot = base + r * 2.6, bw = r * (style === 'empire' ? 2.5 : 2.9), last = floors[floors.length - 1]!;
  const sides = b.lod === 0 ? (o.simple ? 10 : look.sides) : b.lod === 1 ? (o.simple ? 6 : 8) : 4;
  const fluted = look.flutes && b.lod === 0 && !o.simple;
  const flute = (R: number) => (fluted ? (a: number): number => R * (0.955 + 0.075 * Math.abs(Math.sin((a * look.sides) / 2))) : R);
  const capSides = b.lod ? (o.simple ? 6 : 8) : o.simple ? 12 : 16;
  const shaftSides = fluted ? look.sides * 4 : sides;

  b.at(0, 0, 0, () => {
    b.collideBox(bw, base, bw).collideCylinder(r, eave - base, { y: base });
    if (b.lod === 2) {
      b.mat(stone).box(bw, foot - r, bw, { skip: 'bt' });
      const p: Vec2[] = [[r * 1.1, foot - r]];
      for (const y of floors) p.push([r, y - r * 1.3], [r * look.corbel, y + 0.5], [y === last ? r * look.upper : r, y + 1]);
      b.lathe([...p, [r * look.upper, eave]], { segments: sides, flat: true, caps: false });
      b.mat(cap).cone(r * 1.05, cone, { y: eave, segments: sides, flat: true, caps: false });
      return;
    }

    // Square base with a plinth, a panelled face and a cornice.
    b.mat(style === 'brick' ? 'limestone' : stone).box(bw, base, bw, { skip: 'b' });
    if (b.detail && !o.simple) {
      moulding(b, rectOutline(bw, bw), 0, 1.4, BAND);
      moulding(b, rectOutline(bw, bw), base - 0.5, 0.75);
      b.ao(0.75).mat(stone, '#c9bfa6');
      for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => void b.box(bw * 0.52, Math.min(base * 0.45, bw * 1.3), 0.05, { y: base * 0.42, z: -bw / 2, skip: 'kb' }));
      b.ao(1);
    }
    // Transition from the square to the round shaft.
    b.mat(stone);
    if (style === 'empire' || style === 'baroque') {
      b.lathe([[bw * 0.52, base], [bw * 0.53, base + r * 0.35], [bw * 0.42, base + r * 0.8], [r * 1.22, base + r * 1.7], [r * 1.18, foot - r * 0.45], [r * 1.3, foot - r * 0.25], [r * 1.05, foot]], { segments: b.lod ? (o.simple ? 5 : 8) : o.simple ? 10 : 24, caps: false });
    } else ringLoft(b, b.lod || o.simple ? 8 : 16, [{ y: base, r: squareRadius(bw / 2) }, { y: base + r * 0.4, r: squareRadius(bw / 2) }, { y: foot, r: r * 1.12 }]);

    // Shaft, cut by the balconies.
    let from = foot;
    const ring = (y: number, R: number): void => void b.lathe([[R, y - r * 0.12], [R * 1.12, y - r * 0.05], [R * 1.12, y + r * 0.05], [R, y + r * 0.12]], { segments: b.lod ? 6 : 16, caps: false });
    for (const [i, y] of floors.entries()) {
      const low = r * (1.04 - 0.05 * i), high = r * (1.01 - 0.05 * i), end = y - r * 1.4;
      b.mat(stone);
      ringLoft(b, shaftSides, [{ y: from, r: flute(low) }, { y: end, r: flute(high) }], { smooth: false });
      if (b.detail && !o.simple) ring(from + r * 0.2, low), ring(end, high);
      balcony(b, y, high, r * look.corbel, r, style, stone, o.doorYaw ?? Math.PI, o.simple ?? false);
      from = y;
    }
    // Upper shaft, eave and cone.
    const up = r * look.upper;
    b.mat(stone);
    ringLoft(b, shaftSides, [{ y: last, r: flute(up) }, { y: eave - r * 0.3, r: flute(up * 0.98) }]);
    if (b.detail && !o.simple) ring(eave - r * 0.7, up);
    if (style === 'baroque') {
      b.lathe([[up, eave - r * 0.35], [up * 1.3, eave], [up * 1.3, eave + r * 0.15]], { segments: b.lod ? 8 : 20, caps: false });
      b.mat(cap).lathe(([[1.2, 0], [1.05, 0.05], [1.12, 0.13], [1.06, 0.24], [0.8, 0.38], [0.52, 0.55], [0.3, 0.75], [0.14, 0.92], [0.05, 1]] as Vec2[]).map(([x, y]): Vec2 => [x * up, eave + r * 0.15 + y * (cone - r * 0.15)]), { segments: b.lod ? 8 : 20, caps: false });
    } else {
      b.lathe([[up, eave - r * 0.35], [up * 1.22, eave - r * 0.05]], { segments: capSides, caps: false });
      b.mat(cap).lathe([[up * 1.2, eave - r * 0.06], [up * 1.27, eave - r * 0.02], [up * 1.24, eave + r * 0.12], [up * 0.66, eave + cone * 0.48], [0.05, eave + cone]], { segments: capSides, caps: false });
    }
    b.at(0, eave + cone - 0.05, 0, () => alem(b, finial, { fine: !o.simple }));
    if (o.lit !== false) b.light([bw * 1.4, base * 0.9, -bw * 1.4], { color: '#ffd9a0', intensity: o.simple ? 900 : 2600, range: height * 1.3, direction: [-0.16, 1, 0.16], angle: 0.5 });
  });
}

/** One gallery: corbel, floor, pierced parapet, door, lamps. */
function balcony(b: ModelBuilderApi, y: number, shaft: number, R: number, unit: number, style: MinaretStyle, stone: string, doorYaw: number, simple: boolean): void {
  const h = unit * 1.4, rail = 1.05;
  b.mat(stone);
  if (style === 'classical' || style === 'fluted' || style === 'brick') {
    const tiers = b.lod ? (simple ? 1 : 2) : simple ? 2 : 4, rings = Array.from({ length: tiers + 1 }, (_, i): Vec2 => [shaft + (R - shaft) * Math.pow(i / tiers, 0.85), y - h + (h * i) / tiers]);
    muqarnas(b, { rings, cells: simple ? 12 : 16 });
  } else {
    // Moulded bell of the baroque, acanthus-like capital of the empire style.
    const bell: Vec2[] = [[0, 0], [0.1, 0.06], [0.06, 0.16], [0.18, 0.4], [0.5, 0.66], [0.56, 0.76], [0.84, 0.88], [1, 0.92], [1, 1]];
    b.lathe(bell.map(([x, t]): Vec2 => [shaft + (R - shaft) * x, y - h + h * t]).filter((_, i) => !simple || !b.lod || i % 3 === 0 || i === 8), { segments: b.lod ? (simple ? 5 : 8) : simple ? 12 : 24, caps: false });
    if (style === 'empire' && b.detail && !simple) b.ring(12, shaft, () => {
      const w = shaft * 0.24, d = (R - shaft) * 0.62;
      b.mat(stone, '#f2ecdd').quad([w, y - h * 0.86, -0.03], [-w, y - h * 0.86, -0.03], [-w * 0.8, y - h * 0.4, -d * 0.5], [w * 0.8, y - h * 0.4, -d * 0.5]);
      b.tri([w * 0.8, y - h * 0.4, -d * 0.5], [-w * 0.8, y - h * 0.4, -d * 0.5], [0, y - h * 0.26, -d * 1.3]);
    });
  }
  const sides = b.lod ? (simple ? 6 : 8) : simple ? 10 : 16, outer = polygonOutline(sides, R);
  b.mat(stone).lathe([[R * 1.02, y - 0.1], [R * 1.05, y], [shaft * 0.7, y + 0.02]], { segments: sides, caps: false });
  if (b.lod) return void b.lathe([[R, y], [R, y + rail], [R - 0.15, y + rail]], { segments: sides, caps: false });
  b.sweep([[0, 0], [0, rail], [-0.14, rail], [-0.14, 0]], outer.map(([x, z]) => [x, y, z] as const), { closed: true });
  b.sweep([[0, 0], [0.06, 0.03], [0.06, 0.14], [-0.2, 0.14], [-0.2, 0]], outer.map(([x, z]) => [x, y + rail, z] as const), { closed: true });
  if (simple) return;
  const w = 2 * R * Math.tan(Math.PI / sides);
  // Dark lozenges stand for the piercing of the marble slabs.
  b.ring(sides, R + 0.012, () => {
    b.mat('black', '#4a443a').quad([w * 0.34, y + rail * 0.5, 0], [0, y + rail * 0.16, 0], [-w * 0.34, y + rail * 0.5, 0], [0, y + rail * 0.84, 0]);
    b.mat(stone, '#f2ecdd').box(0.07, rail, 0.05, { x: w / 2, y, skip: 'ktb' });
  });
  b.at({ ry: doorYaw }, () => void b.mat('wood-dark').box(0.75, 1.75, 0.12, { y, z: -shaft * 0.86, skip: 'kb' }));
  b.mat('lamp').ring(8, R * 0.94, () => b.box(0.12, 0.08, 0.12, { y: y + rail + 0.14, skip: 'b' }));
  // Loudspeakers of the call to prayer.
  b.mat('metal-painted', '#c9ccd0').ring(4, R * 0.8, () => b.at({ y: y + rail - 0.1, rx: -Math.PI / 2 }, () => void b.cylinder(0.05, 0.4, { top: 0.2, segments: 8, caps: false })), { start: Math.PI / 4 });
}
