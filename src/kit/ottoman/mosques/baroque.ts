import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { alem, drum, leadDome, type LeadDomeOptions } from '../domes.ts';
import { minaret, type MinaretOptions } from '../minaret.ts';
import { Parts } from '../parts.ts';
import { portal } from '../portal.ts';
import { archCurve, moulding, polygonOutline, rectOutline } from '../shapes.ts';
import { addWindow, facade } from '../windows.ts';

/** Measurements of a single-domed mosque of the 18th and 19th centuries. */
export interface BaroqueMosqueSpec {
  /** Outer side of the square hall, height of its main cornice. */
  hall: { size: number; wall: number };
  /** Radius of the dome, height of its crown above the floor, windows of the drum. */
  dome: { r: number; height: number; windows?: number; drum?: number; material?: LeadDomeOptions['material']; /** Gilded finials on the piers of the drum (Nusretiye). */ finials?: boolean };
  /** `bays` three tiers-high window bays between columns (Ortaköy), `fan` one great arch with radiating panes (Dolmabahçe), `arch` stepped great arch (Nusretiye). */
  facade: 'bays' | 'fan' | 'arch';
  /** Corner turrets: radius, height above the cornice, square or round. */
  turrets?: { r: number; h: number; square?: boolean };
  /** Two-storey sultan's lodge in front: total width, depth, height. */
  lodge?: { width: number; depth: number; h: number; wings?: number };
  minarets: ReadonlyArray<Omit<MinaretOptions, 'base'> & { side: 'left' | 'right' | 'both'; at?: 'lodge' | 'hall'; base?: number }>;
  platform?: number;
  stone?: string;
}

/**
 * Single-domed mosque of the 18th and 19th centuries (Bosphorus type): a tall cube full of glass under a dome on
 * great arches, sultan's lodge in front, slender minarets. Entrance to -Z; the origin is the middle of the hall.
 */
export function baroqueMosque(b: ModelBuilderApi, spec: BaroqueMosqueSpec): void {
  const parts = new Parts(), { size, wall } = spec.hall, H = size / 2, P = spec.platform ?? 1, stone = spec.stone ?? 'limestone-pale';
  const { r, height } = spec.dome, rise = r * 0.8, drumH = spec.dome.drum ?? r * 0.36, crown = height - rise - drumH, lodge = spec.lodge;
  const front = lodge ? lodge.depth : 0;
  b.at({ z: -front / 2 }, () => void b.mat('marble-grey').box(Math.max(size, lodge?.width ?? 0) + 3, P, size + front + 3, { skip: 'b' }).collideBox(Math.max(size, lodge?.width ?? 0) + 3, P, size + front + 3));

  parts.at(b, { x: 0, y: P, z: 0 }, () => {
    b.collideBox(size, wall, size);
    for (let k = 0; k < 4; k++) parts.at(b, { x: -H * Math.sin((k * Math.PI) / 2), z: -H * Math.cos((k * Math.PI) / 2), ry: (k * Math.PI) / 2 }, () => side(b, parts, spec, crown, k === 0 && !!lodge, stone));
    b.mat(stone);
    moulding(b, rectOutline(size, size), wall - 0.9, 1.35);
    b.mat('lead').box(size - 0.3, 0.3, size - 0.3, { y: wall - 0.1, skip: 'b' });

    // Pendentives: a square that rounds off towards the drum, covered with lead.
    const low = wall + 0.2;
    b.mat(stone).box(size * 0.86, crown - low - 0.6, size * 0.86, { y: low, skip: 'bt' });
    b.mat('lead').lathe([[r * 1.2, crown - 0.7], [r * 1.08, crown]], { segments: 32, caps: false }).box(size * 0.88, 0.2, size * 0.88, { y: crown - 0.75, skip: 'b' });
    parts.at(b, { x: 0, y: crown, z: 0 }, () => drum(b, { r: r * 1.03, h: drumH, windows: spec.dome.windows ?? 16, window: { kind: 'glass' }, buttresses: true, stone }, parts));
    if (spec.dome.finials && b.lod < 2) {
      const n = spec.dome.windows ?? 16;
      parts.ring(b, n, r * 1.12, () => parts.add('drum-finial', { x: 0, y: crown + drumH - 0.1, z: 0 }, (p) => p.mat('gold').lathe([[0.2, 0], [0.12, 0.25], [0.3, 0.6], [0.14, 0.95], [0.2, 1.15], [0, 1.6]], { segments: p.lod ? 4 : 8, caps: false })), { start: Math.PI / 2 + Math.PI / n });
    }
    b.at(0, crown + drumH, 0, () => leadDome(b, { r: r * 1.05, rise, ribs: Math.round(r * 5), alem: r * 0.3 + 0.7, material: spec.dome.material }));

    if (spec.turrets) for (const x of [1, -1]) for (const z of [1, -1]) b.at(x * (H - spec.turrets.r * 0.9), wall, z * (H - spec.turrets.r * 0.9), () => turret(b, spec.turrets!, stone));
    if (lodge) parts.at(b, { x: 0, z: -H }, () => sultanLodge(b, parts, lodge, stone));
    else parts.at(b, { x: 0, z: -H - 0.8 }, () => portal(b, { w: 5, h: wall * 0.6, d: 1.2, crest: false, anchor: 'door.main', stone }, parts));

    for (const m of spec.minarets) for (const s of m.side === 'both' ? [1, -1] : m.side === 'right' ? [1] : [-1]) {
      const R = m.radius ?? m.height / 44, inLodge = lodge && m.at !== 'hall';
      const x = inLodge ? lodge.width / 2 - R * 1.4 : H + R * 0.5, z = inLodge ? -H - lodge.depth * 0.35 : -H + R;
      b.at(s * x, 0, z, () => minaret(b, { style: 'empire', ...m, radius: R, base: m.base ?? (inLodge ? lodge.h + 0.8 : wall) }));
    }
    for (const x of [1, -1]) for (const z of [0.5, -0.6]) b.light([x * (H + 8), 0.5, z * size], { color: '#ffd29a', intensity: 1300, range: wall * 3, direction: [-x * 0.6, 0.8, 0], angle: 0.9 });
    b.light([0, 0.5, H + 8], { color: '#ffd29a', intensity: 1300, range: wall * 3, direction: [0, 0.8, -0.6], angle: 0.9 });
    for (const x of [1, -1]) b.light([x * H * 0.9, wall + 0.5, -H * 0.9], { color: '#ffe0b0', intensity: 900, range: height, direction: [-x * 0.5, 0.8, 0.5], angle: 0.7 });
  });
  parts.flush(b);
}

/** One face of the hall, outer plane on z = 0, with everything above the cornice that belongs to its great arch. */
function side(b: ModelBuilderApi, parts: Parts, spec: BaroqueMosqueSpec, crown: number, hidden: boolean, stone: string): void {
  const { size, wall } = spec.hall, H = size / 2;
  const w = size * 0.74, spring = wall - w * 0.12;
  if (spec.facade === 'bays') {
    // Three bays between columns, gently bulging outwards, two tiers of tall windows.
    const bay = size / 3.5;
    facade(b, { length: size, h: wall, thickness: 1.2, stone, collide: false }, parts);
    if (!hidden) for (let i = 0; i < 3; i++) parts.at(b, { x: (i - 1) * bay, z: i === 1 ? -0.7 : -0.45 }, () => {
      b.mat(stone).box(bay * 0.98, wall - 0.6, 0.7, { z: 0.35, skip: 'bkf' });
      facade(b, { length: bay * 0.98, h: wall - 0.6, thickness: 0.5, stone, collide: false, rows: [
        { kind: 'tall', w: bay * 0.5, h: wall * 0.32, y: wall * 0.08, count: 1 }, { kind: 'tall', w: bay * 0.5, h: wall * 0.36, y: wall * 0.52, count: 1 },
      ] }, parts);
      if (b.detail) b.mat(stone).box(bay * 0.8, 0.3, 0.3, { y: wall * 0.46, z: -0.1, skip: 'k' }).box(bay * 0.44, 0.7, 0.12, { y: wall * 0.92 - 0.7, z: -0.05, skip: 'k' });
    });
    if (b.lod < 2) for (let i = 0; i < 4; i++) for (const y of [0, 1]) parts.add(`giant${wall}`, { x: (i - 1.5) * bay, y: y * wall * 0.49, z: -0.75 }, (p) => p.mat('marble').lathe([[0.38, 0], [0.38, 0.5], [0.26, 0.75], [0.24, wall * 0.41], [0.42, wall * 0.455], [0.42, wall * 0.48]], { segments: p.lod ? 5 : 10, caps: false }));
  } else {
    facade(b, { length: size, h: wall, thickness: 1.2, stone, collide: false, rows: [
      ...(hidden ? [] : [{ kind: 'tall' as const, w: size * 0.085, h: spring * 0.36, y: spring * 0.08, count: 5 }]),
      ...(spec.facade === 'arch' ? [{ kind: 'tall' as const, w: size * 0.085, h: spring * 0.33, y: spring * 0.56, count: 5 }] : []),
    ] }, parts);
  }

  // Pilasters under the feet of the great arch.
  if (spec.facade !== 'bays' && b.lod < 2) for (const s of [1, -1]) {
    b.mat(stone).box(1.3, spring + 0.1, 0.75, { x: s * (w / 2 + 0.65), z: -0.375, skip: 'bk' });
    if (b.detail) b.box(1.6, 0.9, 0.95, { x: s * (w / 2 + 0.65), z: -0.42, skip: 'bk' }).box(1.6, 0.5, 0.95, { x: s * (w / 2 + 0.65), y: spring - 0.6, z: -0.42, skip: 'k' });
  }
  // Great arch that breaks through the cornice, with its own round pediment.
  const rise = Math.min(w * 0.4, crown - spring - 0.8), arc = archCurve(w, rise, b.lod === 0 ? 24 : 10), rim = archCurve(w + 2.6, rise + 1.3, b.lod === 0 ? 24 : 10);
  b.mat(stone).polygon([...rim, ...[[-w / 2 - 1.3, 0]] as Vec2[], [w / 2 + 1.3, 0] as Vec2].map(([x, y]): Vec3 => [x, y + spring, -0.5]).reverse());
  rim.slice(0, -1).forEach(([x, y], i) => {
    const [x1, y1] = rim[i + 1]!;
    b.mat('lead').quad([x, y + spring, -0.75], [x1, y1 + spring, -0.75], [x1, y1 + spring, H * 0.5], [x, y + spring, H * 0.5]);
    if (b.lod < 2) b.mat(stone).quad([x, y + spring, -0.75], [x * 0.95, y * 0.93 + spring, -0.75], [x1 * 0.95, y1 * 0.93 + spring, -0.75], [x1, y1 + spring, -0.75]).quad([x * 0.95, y * 0.93 + spring, -0.75], [x * 0.95, y * 0.93 + spring, -0.5], [x1 * 0.95, y1 * 0.93 + spring, -0.5], [x1 * 0.95, y1 * 0.93 + spring, -0.75]);
  });
  if (spec.facade === 'fan') {
    // Radiating panes, the peacock-tail window of the Dolmabahçe mosque.
    const base = spring * 0.52, R = w * 0.46;
    b.at(0, base, -0.56, () => {
      const plate = archCurve(R * 2.2, R * 1.1, 20);
      b.mat(stone).polygon(plate.map(([x, y]): Vec3 => [x, y, 0]).reverse());
      if (b.lod < 2) plate.slice(0, -1).forEach(([x, y], i) => b.quad([x, y, 0], [plate[i + 1]![0], plate[i + 1]![1], 0], [plate[i + 1]![0], plate[i + 1]![1], 0.56], [x, y, 0.56]));
      if (b.lod < 2) b.box(R * 2.3, 0.35, 0.8, { y: -0.35, z: 0.2, skip: 'k' });
      const n = b.lod === 0 ? 9 : 5;
      for (let i = 0; i < n; i++) {
        const a0 = (Math.PI * (i + 0.12)) / n, a1 = (Math.PI * (i + 0.88)) / n, am = (a0 + a1) / 2, p = (k: number, a: number, z = -0.04): Vec3 => [R * k * Math.cos(a), R * k * Math.sin(a) + 0.2, z];
        b.mat('window').polygon([p(0.36, a1), p(0.92, a1), p(1, am), p(0.92, a0), p(0.36, a0)]);
        if (b.detail) b.mat('wood-painted', '#e9e3d6').quad(p(0.64, a1, -0.07), p(0.67, a1, -0.07), p(0.67, a0, -0.07), p(0.64, a0, -0.07));
      }
      b.mat('window').polygon(archCurve(R * 0.6, R * 0.3, 10).map(([x, y]): Vec3 => [x, y + 0.2, -0.04]).reverse());
    });
  } else if (b.lod < 2 || spec.facade === 'arch') {
    const n = spec.facade === 'arch' ? 5 : 3, ww = (w / n) * 0.5;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (w / n) * 0.86, free = rise * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2));
      const h = free * 0.72;
      if (h > 1 && spring + h * 1.15 > wall) parts.at(b, { x: 0, z: -0.5 }, () => addWindow(b, parts, { kind: 'glass', w: ww, h: h - 0.2, reveal: -0.03 }, x, Math.max(wall + 0.3, spring + free * 0.14)));
    }
  }
}

function turret(b: ModelBuilderApi, t: { r: number; h: number; square?: boolean }, stone: string): void {
  const { r, h } = t, sides = t.square ? 4 : 8;
  b.mat(stone).cylinder(r / Math.cos(Math.PI / sides), h, { segments: sides, flat: true, caps: false });
  const rim = polygonOutline(sides, r);
  moulding(b, rim, h - 0.5, 0.8);
  if (b.detail) {
    moulding(b, rim, 0, 0.8);
    b.ring(sides, r, () => b.mat('window').box(r * 0.5, h * 0.4, 0.05, { y: h * 0.3, z: -0.01, skip: 'kb' }));
    b.mat('marble').ring(sides, (r * 1.02) / Math.cos(Math.PI / sides), () => b.cylinder(r * 0.1, h - 0.4, { segments: 6, caps: false }), { start: Math.PI / 2 + Math.PI / sides });
  }
  b.mat('lead').lathe(([[1.15, 0], [1.1, 0.12], [0.95, 0.4], [0.68, 0.72], [0.3, 0.95], [0.16, 1.2], [0, 1.32]] as Vec2[]).map(([x, y]): Vec2 => [x * r, h + y * r]), { segments: b.lod ? 8 : 16, caps: false });
  b.at(0, h + r * 1.28, 0, () => b.lod < 2 && alem(b, r * 0.8));
}

/** Two-storey lodge with a columned entrance; its back lies on z = 0 and it grows towards -Z. */
function sultanLodge(b: ModelBuilderApi, parts: Parts, l: NonNullable<BaroqueMosqueSpec['lodge']>, stone: string): void {
  const { width, depth, h } = l, wing = l.wings ?? width * 0.26, back = depth * 0.62;
  const block = (w: number, d: number, x: number, z: number, count: number, sides: number): void => parts.at(b, { x, z }, () => {
    b.collideBox(w, h, d, { z: d / 2 });
    const rows = (n: number) => [{ kind: 'tall', w: 1.2, h: h * 0.28, y: h * 0.12, count: n }, { kind: 'tall', w: 1.2, h: h * 0.3, y: h * 0.57, count: n }] as const;
    facade(b, { length: w, h, thickness: 0.8, stone, rows: rows(count), collide: false }, parts);
    for (const s of [1, -1]) parts.at(b, { x: s * w / 2, z: d / 2, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => facade(b, { length: d, h, thickness: 0.8, stone, rows: rows(sides), collide: false }, parts));
    // The wings reach past the hall, so their backs can be seen.
    if (x) parts.at(b, { x: 0, z: d, ry: Math.PI }, () => facade(b, { length: w, h, thickness: 0.8, stone, collide: false }, parts));
    b.mat(stone);
    const rim = rectOutline(w, d).map(([a, c]): Vec2 => [a, c + d / 2]);
    moulding(b, rim, h - 0.6, 0.95);
    if (b.lod < 2) moulding(b, rim, h * 0.49, 0.6);
    b.mat('lead').at(0, h, d / 2, () => b.roof('hip', w, d, h * 0.13, { overhang: 0.1 }));
  });
  block(width - wing * 1.6, back, 0, -back, 3, 1);
  for (const s of [1, -1]) block(wing, depth, s * (width - wing) / 2, -depth, 2, Math.max(2, Math.round(depth / 3.2)));
  // Entrance: balcony on four columns over curved steps.
  const pw = width - wing * 2.1;
  if (b.lod < 2) for (const x of [-0.42, -0.16, 0.16, 0.42]) b.mat('marble').at(x * pw, 0, -back - 2.4, () => b.lathe([[0.32, 0], [0.32, 0.4], [0.22, 0.6], [0.2, h * 0.42], [0.34, h * 0.48]], { segments: b.lod ? 5 : 10, caps: false }));
  b.mat(stone).box(pw, 0.5, 2.9, { y: h * 0.48, z: -back - 1.45 });
  if (b.detail) b.box(pw, 0.12, 0.2, { y: h * 0.48 + 1.4, z: -back - 2.7 }).repeat(Math.floor(pw / 0.35), [0.35, 0, 0], () => b.lathe([[0.05, 0], [0.09, 0.25], [0.04, 0.6], [0.07, 0.9]], { x: -pw / 2 + 0.2, y: h * 0.48 + 0.5, z: -back - 2.7, segments: 5, caps: false }));
  b.mat('wood-dark').box(2.2, h * 0.34, 0.1, { z: -back - 0.04, skip: 'k' });
  b.light([0, h * 0.42, -back - 1.5], { intensity: 150, range: 14 }).anchor('door.main', [0, 0, -back - 1]);
}
