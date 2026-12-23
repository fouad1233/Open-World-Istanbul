import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Parts, withParts } from './parts.ts';
import { archCurve, BAND, capProfile, CORNICE, moulding, polygonOutline, ringLoft, rectOutline } from './shapes.ts';
import { addWindow, type WindowSpec } from './windows.ts';

/** Gilded finial: stacked balls and a crescent with its horns up. Height without the dome it stands on. */
export function alem(b: ModelBuilderApi, h: number, opts: { fine?: boolean; tulip?: boolean } = {}): void {
  b.at(0, 0, 0, () => {
    b.mat('gold');
    if (b.lod === 2) return void b.cone(h * 0.07, h, { segments: 3, caps: false });
    if (b.lod === 1) return void b.lathe([[h * 0.09, 0], [h * 0.03, h * 0.12], [h * 0.1, h * 0.24], [h * 0.02, h * 0.42], [0, h]], { segments: 5, caps: false });
    const fine = opts.fine ?? h > 1;
    const p: Vec2[] = fine
      ? [[0.12, 0], [0.05, 0.06], [0.035, 0.1], [0.09, 0.15], [0.11, 0.2], [0.09, 0.26], [0.03, 0.3], [0.025, 0.36], [0.06, 0.4], [0.07, 0.44], [0.045, 0.48], [0.018, 0.52], [0.035, 0.57], [0.018, 0.62], [0.012, 0.72]]
      : [[0.1, 0], [0.03, 0.1], [0.11, 0.24], [0.02, 0.42], [0.012, 0.72]];
    b.lathe(p.map(([r, y]): Vec2 => [r * h, y * h]), { segments: fine ? 10 : 5, caps: false });
    const n = fine ? 10 : 4, R = 0.13 * h, t = 0.018 * h;
    if (opts.tulip) return void b.at({ y: 0.72 * h, s: [0.45, 1, 0.45] }, () => b.lathe([[0.02 * h, 0], [0.1 * h, 0.08 * h], [0.05 * h, 0.2 * h], [0, 0.28 * h]], { segments: 6, caps: false }));
    // Crescent: outer circle minus a circle pushed upwards.
    const outer = Array.from({ length: n + 1 }, (_, i): Vec2 => [R * Math.cos(Math.PI * (0.72 + (1.56 * i) / n) + 0), R * Math.sin(Math.PI * (0.72 + (1.56 * i) / n))]);
    const inner = Array.from({ length: n - 1 }, (_, i): Vec2 => {
      const a = Math.PI * (2.2 - (1.4 * (i + 1)) / n);
      return [R * 0.8 * Math.cos(a), R * 0.24 + R * 0.8 * Math.sin(a)];
    });
    b.at(0, 0.72 * h + R, 0, () => {
      for (const z of [-t, t]) b.polygon((z < 0 ? [...outer, ...inner].reverse() : [...outer, ...inner]).map(([x, y]): Vec3 => [x, y, z]));
      const rim = [...outer, ...inner];
      rim.forEach((q, i) => {
        const w = rim[(i + 1) % rim.length]!;
        b.quad([q[0], q[1], t], [q[0], q[1], -t], [w[0], w[1], -t], [w[0], w[1], t]);
      });
    });
  });
}

/** Size and covering of a dome. */
export interface LeadDomeOptions {
  /** Radius at the springing line. */
  r: number;
  /** Height above the springing line. Default 0.82 r, the visible part of a classical dome. */
  rise?: number;
  /** Standing seams of the lead sheets. */
  ribs?: number;
  /** Scalloped dome with this many lobes, as on weight towers. */
  lobes?: number;
  /** Height of the finial; 0 = none. */
  alem?: number;
  segments?: number;
  /** Half dome towards -Z. */
  half?: boolean;
  material?: string;
}

/** Lead-covered dome with seams, a rolled eave and a gilded finial; stands on y = 0. */
export function leadDome(b: ModelBuilderApi, o: LeadDomeOptions): void {
  const rise = o.rise ?? o.r * 0.82, small = o.r < 3;
  const segments = o.segments ?? Math.round(Math.min(64, 12 + o.r * 4));
  const sweep = o.half ? { start: 0, sweep: Math.PI } : {};
  b.at(0, 0, 0, () => {
    b.mat(o.material ?? 'lead');
    const n = b.lod === 2 ? (small ? 2 : o.r > 9 ? 4 : o.r > 5 ? 3 : 2) : b.lod === 1 ? (small ? 2 : o.r > 7 ? 7 : 4) : small ? 5 : Math.min(16, Math.round(segments / 4));
    const cap = capProfile(o.r, rise, n);
    if (o.lobes && b.lod === 0) {
      const lobes = o.lobes, per = 4;
      ringLoft(b, lobes * per, cap.map(([r, y]) => ({ y, r: (a: number) => r * (0.88 + 0.16 * Math.abs(Math.cos(((a - Math.PI / 2) * lobes) / 2))) })), { smooth: true });
    } else {
      // The builder divides by 2 and 4 far away; big domes stay round.
      const sides = b.lod === 2 ? (small ? 4 : o.r > 9 ? 40 : 24) : b.lod === 1 ? (small ? 8 : o.r > 7 ? 64 : 32) : segments;
      b.lathe(cap, { segments: o.half ? Math.ceil(sides / 2) : sides, flat: b.lod === 2 && small, caps: false, ...sweep });
      if (b.lod === 0 && !small) {
        const e = Math.min(0.16, o.r * 0.035);
        b.lathe([[o.r + e * 0.4, -e], [o.r + e, 0], [o.r + e * 0.5, e], [o.r - e * 0.5, e]], { segments: o.half ? Math.ceil(segments / 2) : segments, caps: false, ...sweep });
      }
    }
    const ribs = o.ribs ?? (o.r < 7 ? 0 : Math.round(o.r * 4));
    if (ribs && b.lod === 0 && !o.lobes) seams(b, cap, o.half ? Math.round(ribs / 2) : ribs, sweep);
    if (o.alem !== 0 && (b.lod === 0 || !small)) b.at(0, rise - 0.02, 0, () => alem(b, o.alem ?? o.r * 0.24 + 0.4, small ? { fine: false } : {}));
  });
}

function seams(b: ModelBuilderApi, cap: readonly Vec2[], count: number, sweep: { start?: number; sweep?: number }): void {
  const w = 0.045, lift = 0.05;
  const stop = cap.length - 2;
  b.ring(count, 0, () => {
    for (let i = 0; i < stop; i++) {
      const [r0, y0] = cap[i]!, [r1, y1] = cap[i + 1]!;
      const c0: Vec3 = [0, y0 + lift * 0.6, -r0 - lift], c1: Vec3 = [0, y1 + lift, -r1 - lift * 0.6];
      b.quad([w, y0, -r0], c0, c1, [w, y1, -r1]).quad(c0, [-w, y0, -r0], [-w, y1, -r1], c1);
    }
  }, sweep);
}

/** Size, windows and piers of a drum. */
export interface DrumOptions {
  /** Distance from the axis to the wall. */
  r: number;
  h: number;
  /** Windows around the full circle; also the number of facets. */
  windows: number;
  window?: Partial<WindowSpec>;
  /** Small sloped piers between the windows. Default true for r > 4. */
  buttresses?: boolean;
  /** Half drum towards -Z, under a semi-dome. */
  half?: boolean;
  /** Facets without a window. Default none. */
  blind?: (i: number) => boolean;
  stone?: string;
}

/** Drum of a dome: a ring of windows with small buttresses, cornice and lead skirt; y = 0 is its foot. */
export function drum(b: ModelBuilderApi, o: DrumOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const n = o.half ? Math.max(3, Math.round(o.windows / 2)) : o.windows;
    const sweep = o.half ? Math.PI : Math.PI * 2;
    const facet = 2 * o.r * Math.tan(sweep / n / 2);
    const win: WindowSpec = { kind: 'lattice', w: Math.min(1.5, facet * 0.5), h: Math.min(o.h * 0.68, facet * 1.25), ...o.window };
    const sill = Math.max(0.1, (o.h - win.h) * 0.5);
    const range = { start: o.half ? sweep / n / 2 : Math.PI / 2, sweep: o.half ? sweep - sweep / n : sweep };
    const stone = o.stone ?? 'limestone-pale';
    const piers = (o.buttresses ?? o.r > 4) && b.lod < 2;
    const R = o.r / Math.cos(sweep / n / 2);
    b.at(0, 0, 0, () => {
      b.mat(stone);
      if (b.lod === 1 || (b.lod === 2 && o.r > 5)) {
        const sides = b.lod === 1 ? n : Math.min(n, 12);
        b.cylinder(o.r, o.h, { segments: Math.min(8, sides), caps: false, ...(o.half ? { start: 0, sweep } : {}) });
      }
      parts.ring(b, n, o.r, (i) => {
        const open = !o.blind?.(i);
        if (b.lod === 0) b.mat(stone).wall(facet, o.h, 0.7, open ? [{ x: facet / 2, y: sill, w: win.w, h: win.h, shape: 'pointed' }] : [], { glass: 'none', frame: 'none', reveal: win.reveal ?? 0.35 });
        if (open && (b.lod < 2 || (i % 2 === 0 && o.r > 6))) addWindow(b, parts, win, 0, sill, b.lod === 2 ? 1.6 : 1);
      }, range);
      if (piers) {
        const pw = Math.min(0.9, (facet - win.w) * 0.6), pd = Math.min(1.1, o.r * 0.09);
        const between = o.half ? { start: sweep / n, sweep: sweep - (2 * sweep) / n } : { start: Math.PI / 2 + Math.PI / n, sweep };
        const count = o.half ? n - 1 : n;
        parts.ring(b, count, R, () => parts.add(`pier${pw.toFixed(2)},${pd.toFixed(2)},${o.h.toFixed(2)}`, { x: 0, z: 0 }, (p) => {
          p.mat(stone).box(pw, o.h * 0.8, pd * 2, { skip: 'bkt' });
          p.mat('lead').quad([pw / 2, o.h * 0.8, -pd], [-pw / 2, o.h * 0.8, -pd], [-pw / 2, o.h, 0.1], [pw / 2, o.h, 0.1]);
          if (p.lod === 0) p.tri([-pw / 2, o.h * 0.8, -pd], [-pw / 2, o.h * 0.8, 0.1], [-pw / 2, o.h, 0.1]).tri([pw / 2, o.h * 0.8, 0.1], [pw / 2, o.h * 0.8, -pd], [pw / 2, o.h, 0.1]);
        }), between);
      }
      const rim: Vec2[] = o.half
        ? Array.from({ length: n + 1 }, (_, i): Vec2 => [R * Math.cos((sweep * i) / n), -R * Math.sin((sweep * i) / n)])
        : polygonOutline(n, o.r);
      const k = Math.min(1, o.r / 7 + 0.3);
      b.mat(stone);
      moulding(b, rim, o.h - 0.68 * k, k, CORNICE, !o.half);
      if (b.lod === 0) moulding(b, rim, 0, k, BAND, !o.half);
    });
  });
}

/** Size of a semi-dome and its half drum. */
export interface SemiDomeOptions {
  r: number;
  rise?: number;
  /** Height of the windowed half drum below; 0 = none. */
  drum?: number;
  windows?: number;
  alem?: number;
  stone?: string;
}

/** Semi-dome or exedra bulging towards -Z, on its own half drum; the flat side lies on z = 0. */
export function semiDome(b: ModelBuilderApi, o: SemiDomeOptions, shared?: Parts): void {
  const h = o.drum ?? o.r * 0.25;
  if (h > 0) drum(b, { r: o.r, h, windows: (o.windows ?? Math.max(3, Math.round(o.r))) * 2, half: true, buttresses: o.r > 7, stone: o.stone }, shared);
  b.at(0, h, 0, () => leadDome(b, { r: o.r + 0.25, rise: o.rise ?? o.r * 0.8, half: true, alem: o.alem ?? 0 }));
}

/** Small dome on a low octagonal drum, the unit of porticos, courtyards and roofs. */
export function littleDome(b: ModelBuilderApi, r: number, opts: { drum?: number; alem?: boolean; rise?: number; material?: string; stone?: string } = {}): void {
  const h = opts.drum ?? r * 0.22;
  if (b.lod < 2) {
    b.mat(opts.stone ?? 'limestone-pale').cylinder(r * 1.06, h, { segments: 8, flat: true, caps: false });
    if (b.detail) b.mat(opts.material ?? 'lead').cylinder(r * 1.12, 0.1, { segments: 8, flat: true, y: h - 0.05 });
  }
  b.at(0, b.lod < 2 ? h : 0, 0, () => leadDome(b, { r, rise: opts.rise ?? r * 0.78, segments: 14, alem: opts.alem === false ? 0 : r * 0.35, material: opts.material }));
}

/** Size and cap of a weight tower. */
export interface WeightTowerOptions {
  r: number;
  /** Height of the shaft, without its dome. */
  h: number;
  sides?: number;
  /** `dome` scalloped, `cone` pointed cap, `bell` baroque curve. */
  cap?: 'dome' | 'cone' | 'bell';
  stone?: string;
}

/** Weight tower over a pier: polygonal turret with panels, cornice and a scalloped lead cap. */
export function weightTower(b: ModelBuilderApi, o: WeightTowerOptions): void {
  const sides = o.sides ?? 8, { r, h } = o, stone = o.stone ?? 'limestone-pale';
  b.at(0, 0, 0, () => {
    b.mat(stone).cylinder(r / Math.cos(Math.PI / sides), h, { segments: b.lod === 2 ? 5 : sides, flat: true, caps: false });
    const rim = polygonOutline(sides, r);
    moulding(b, rim, h - r * 0.3, r * 0.45);
    if (b.detail) {
      moulding(b, rim, h * 0.42, r * 0.4, BAND);
      const w = 2 * r * Math.tan(Math.PI / sides) * 0.5, ph = Math.min(h * 0.38, w * 2.6);
      b.ring(sides, r, () => b.mat(stone, '#b5ab93').ao(0.7).polygon(pointed(w, ph).map(([x, y]): Vec3 => [x, h * 0.5 + y, -0.02])));
    }
    b.at(0, h, 0, () => {
      if (o.cap === 'cone') b.mat('lead').cone(r * 1.3, r * 2.2, { segments: b.lod ? 6 : 16, caps: false }).at(0, r * 2.15, 0, () => alem(b, r * 0.7));
      else if (o.cap === 'bell') b.mat('lead').lathe([[1.25, 0], [1.05, 0.25], [0.95, 0.6], [0.7, 0.95], [0.35, 1.15], [0.2, 1.4], [0, 1.6]].map(([x, y]): Vec2 => [x! * r, y! * r]), { segments: b.lod ? 6 : 16, caps: false }).at(0, r * 1.55, 0, () => b.lod < 2 && alem(b, r * 0.7));
      else leadDome(b, { r: r * 1.08, rise: r * 1.05, lobes: b.lod ? undefined : sides, segments: 16, alem: b.lod === 2 ? 0 : r * 0.75 });
    });
  });
}

/** Clockwise from the right foot as seen from -Z: ready for a polygon that looks to -Z. */
export function pointed(w: number, h: number, n = 8): Vec2[] {
  const rise = Math.min(h, w * 0.62);
  const arc = archCurve(w, rise, n).map(([x, y]): Vec2 => [x, y + h - rise]);
  return [[w / 2, 0], [-w / 2, 0], ...arc.reverse()];
}

/** Block between the great arches and the drum. */
export interface PendentiveMassOptions {
  /** Outer side of the square under the dome. */
  span: number;
  /** Height of the block. */
  h: number;
  /** Outer radius of the drum that stands on it. */
  drumR: number;
  /** Steps of the arch shoulders between the drum and each corner. */
  steps?: number;
  /** Height difference from the crown of the great arch to the corner. */
  drop?: number;
  /** Which sides carry a great arch with a tympanum; order front, left, back, right (counter-clockwise). */
  tympana?: readonly boolean[];
  /** Window rows inside a tympanum. */
  rows?: readonly number[];
  /** Depth of the great arches in front of the tympana. */
  arch?: number;
  stone?: string;
}

/**
 * The cube between the great arches and the drum: stepped shoulders fall from the drum to the four corners,
 * where weight towers stand; sides without a semi-dome open into an arch with a window-filled tympanum.
 */
export function pendentiveMass(b: ModelBuilderApi, o: PendentiveMassOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { span, h } = o, half = span / 2, steps = b.lod === 2 ? 2 : (o.steps ?? 6), drop = o.drop ?? h * 0.38, stone = o.stone ?? 'limestone';
    const t = o.arch ?? Math.max(1.2, span * 0.07);
    const flat = Math.min(half * 0.62, o.drumR * 0.55);
    // Right half of the stepped top edge, from the middle to the corner.
    const edge: Vec2[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = i === steps ? half : flat + ((half - flat) * (i + 0.35)) / (steps + 0.35), y = h - drop * Math.pow(i / steps, 0.9);
      edge.push([x, y]);
      if (i < steps) edge.push([x, h - drop * Math.pow((i + 1) / steps, 0.9)]);
    }
    const top: Vec2[] = [...edge.slice().reverse(), ...edge.map(([x, y]): Vec2 => [-x, y])];
    b.at(0, 0, 0, () => {
      for (let side = 0; side < 4; side++) {
        const open = o.tympana?.[side] ?? false;
        const a = Math.PI / 2 + (side * Math.PI) / 2;
        parts.at(b, { x: half * Math.cos(a), z: -half * Math.sin(a), ry: a - Math.PI / 2 }, () => {
          const w = (half - t * 1.1) * 2, rise = Math.min(w * 0.52, h - t * 0.8), spring = Math.max(0, h - t * 0.75 - rise);
          const arc = archCurve(w, rise, b.lod ? (b.lod === 2 ? 6 : 12) : 28).map(([x, y]): Vec2 => [x, y + spring]);
          const face = (z: number, hole: boolean): void => {
            const p: Vec2[] = hole ? [[half, 0], [w / 2, 0], ...arc, [-w / 2, 0], [-half, 0]] : [[half, 0], [-half, 0]];
            b.polygon([...p, ...top.slice().reverse()].map(([x, y]): Vec3 => [x, y, z]));
          };
          b.mat(stone);
          face(0, open);
          if (open) {
            arc.slice(0, -1).forEach(([x0, y0], i) => {
              const [x1, y1] = arc[i + 1]!;
              b.quad([x0, y0, t], [x1, y1, t], [x1, y1, 0], [x0, y0, 0]);
            });
            b.quad([w / 2, 0, 0], [w / 2, 0, t], [w / 2, spring, t], [w / 2, spring, 0]).quad([-w / 2, 0, t], [-w / 2, 0, 0], [-w / 2, spring, 0], [-w / 2, spring, t]);
            if (b.detail) archRing(b, w, rise, spring, 0.9, -0.12, 41);
            parts.at(b, { x: 0, z: t }, () => tympanum(b, parts, w, rise, spring, o.rows ?? [7, 5, 3], stone));
          }
          // Treads of the shoulders, covered with lead.
          b.mat('lead');
          const depth = half - o.drumR * 0.7;
          for (let i = 0; i < top.length - 1; i++) {
            const [x0, y0] = top[i]!, [x1, y1] = top[i + 1]!;
            if (y0 === y1) b.quad([x0, y0, -0.12], [x1, y1, -0.12], [x1, y1, depth], [x0, y0, depth]);
            else {
              b.mat(stone).quad(...(y1 > y0 ? [[x1, y0, 0], [x1, y0, depth], [x1, y1, depth], [x1, y1, 0]] : [[x0, y1, depth], [x0, y1, 0], [x0, y0, 0], [x0, y0, depth]]) as [Vec3, Vec3, Vec3, Vec3]).mat('lead');
            }
          }
        });
      }
      // Under the drum: closes the gaps between the four stepped walls.
      const low = h - drop - 0.3, core = Math.min(o.drumR, half - t - 0.4), inner = (half - t - 0.1) * 2;
      b.mat('lead').lathe([[core, low], [core, h - 0.6], [o.drumR * 1.02, h + 0.02], [0, h + 0.03]], { segments: b.lod === 2 ? 8 : 24, caps: false });
      if (b.lod < 2) b.polygon(rectOutline(inner, inner).map(([x, z]): Vec3 => [x, low, z]));
    });
  });
}

/** Raised ring of alternating voussoirs or a plain extrados on the face of an arch that looks to -Z. */
export function archRing(b: ModelBuilderApi, w: number, rise: number, spring: number, band: number, z: number, count: number, colors?: readonly [string, string]): void {
  const inner = archCurve(w, rise, count), outer = archCurve(w + band * 2, rise + band * (rise / (w / 2)) ** 0.5, count);
  const n = Math.min(inner.length, outer.length) - 1;
  for (let i = 0; i < n; i++) {
    if (colors) b.tint(colors[i % 2]!);
    const [a, c, d, e] = [inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!];
    b.quad([e[0], e[1] + spring, z], [a[0], a[1] + spring, z], [c[0], c[1] + spring, z], [d[0], d[1] + spring, z]);
    if (!colors) b.quad([e[0], e[1] + spring, 0], [e[0], e[1] + spring, z], [d[0], d[1] + spring, z], [d[0], d[1] + spring, 0]);
  }
}

function tympanum(b: ModelBuilderApi, parts: Parts, w: number, rise: number, spring: number, rows: readonly number[], stone: string): void {
  const h = spring + rise;
  b.mat(stone, '#d9d0ba').polygon([[w / 2, 0], [-w / 2, 0], ...archCurve(w, rise, b.lod ? 10 : 24).map(([x, y]): Vec2 => [x, y + spring]).reverse()].map(([x, y]): Vec3 => [x!, y!, 0]));
  const rowH = (h * 0.92) / rows.length;
  rows.forEach((count, k) => {
    const y = rowH * (k + 0.16), wh = rowH * 0.68, top = y + wh;
    // Free half width of the arch at the head of this row.
    let free = w / 2;
    if (top > spring) for (const [x, ay] of archCurve(w, rise, 40)) if (x >= 0 && ay + spring >= top) { free = x; break; }
    const pitch = (free * 2 * 0.94) / count, win: WindowSpec = { kind: 'lattice', w: Math.min(pitch * 0.56, wh * 0.6), h: wh, reveal: -0.03 };
    for (let i = 0; i < count; i++) if (b.lod < 2 || (i + k) % 2 === 0) addWindow(b, parts, win, (i - (count - 1) / 2) * pitch, y, b.lod === 2 ? 1.5 : 1);
  });
}

/** Stepped buttress pier with lead-covered slopes; its back lies on z = 0. */
export function buttress(b: ModelBuilderApi, o: { w: number; h: number; d: number; steps?: number; stone?: string }): void {
  if (b.lod === 2) return;
  const steps = o.steps ?? 3, stone = o.stone ?? 'limestone';
  for (let i = 0; i < steps; i++) {
    const y0 = (o.h * i) / steps, y1 = (o.h * (i + 1)) / steps, d = o.d * (1 - i / (steps + 0.6)), next = i === steps - 1 ? 0 : o.d * (1 - (i + 1) / (steps + 0.6)), slope = (d - next) * 0.7;
    b.mat(stone).box(o.w, y1 - y0 - slope, d, { y: y0, z: -d / 2, skip: 'bkt' });
    const [x, a] = [o.w / 2, y1 - slope];
    b.mat('lead').quad([x, a, -d], [-x, a, -d], [-x, y1, -next], [x, y1, -next]);
    b.mat(stone).polygon([[-x, a, -d], [-x, a, 0], [-x, y1, 0], [-x, y1, -next]]).polygon([[x, a, 0], [x, a, -d], [x, y1, -next], [x, y1, 0]]);
  }
}
