import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archBay, column } from './arcades.ts';
import { alem, archRing, leadDome, littleDome, pointed } from './domes.ts';
import { type Parts, withParts } from './parts.ts';
import { inscription } from './portal.ts';
import { archCurve, BAND, moulding, polygonOutline, ringLoft } from './shapes.ts';
import { iznikPanel } from './tiles.ts';
import { ironGrille } from './windows.ts';

/** Brass tap with a round back plate; the wall lies on z = 0, water falls towards -Z. */
export function tap(b: ModelBuilderApi): void {
  if (b.lod > 0) return;
  b.mat('brass').at({ rx: -Math.PI / 2 }, () => void b.cylinder(0.05, 0.02, { segments: 6 }).cylinder(0.018, 0.14, { segments: 5 }));
  b.box(0.03, 0.09, 0.03, { y: -0.07, z: -0.13 }).box(0.1, 0.02, 0.02, { y: 0.03, z: -0.08 });
}

/** Row of ablution taps with a marble back, a gutter and stone stools; back on z = 0, looking to -Z. */
export function tapRow(b: ModelBuilderApi, o: { count: number; pitch?: number; roof?: boolean }, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const pitch = o.pitch ?? 0.9, l = o.count * pitch;
    b.at(0, 0, 0, () => {
      b.mat('marble').box(l, 1.5, 0.25, { z: -0.125, skip: 'b' }).box(l, 0.12, 0.35, { y: 1.5, z: -0.16 });
      b.mat('marble-grey').box(l, 0.14, 0.5, { z: -0.5, skip: 'b' });
      b.collideBox(l, 1.6, 0.3, { z: -0.15 });
      if (b.lod < 2) for (let i = 0; i < o.count; i++) {
        const x = (i - (o.count - 1) / 2) * pitch;
        parts.add('tap', { x, y: 0.75, z: -0.25 }, tap);
        if (b.detail) parts.add('stool', { x, z: -1.05 }, (p) => p.mat('marble').cylinder(0.17, 0.4, { top: 0.15, segments: 8 }));
      }
      if (o.roof) b.mat('lead').quad([l / 2 + 0.4, 2.5, -2], [-l / 2 - 0.4, 2.5, -2], [-l / 2 - 0.4, 3.1, 0], [l / 2 + 0.4, 3.1, 0]).quad([-l / 2 - 0.4, 2.45, -2], [l / 2 + 0.4, 2.45, -2], [l / 2 + 0.4, 3.05, 0], [-l / 2 - 0.4, 3.05, 0]);
      b.anchor('fountain.taps', [0, 0, -1.2], Math.PI);
    });
  });
}

/** Size and style of a courtyard fountain. */
export interface AblutionFountainOptions {
  /** Radius of the ring of columns. */
  r?: number;
  sides?: number;
  style?: 'classical' | 'baroque';
}

/** Ablution fountain of a courtyard: marble basin with taps under a wide-eaved lead roof on columns. */
export function ablutionFountain(b: ModelBuilderApi, o: AblutionFountainOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const r = Math.min(5, Math.max(2.2, o.r ?? 3)), sides = o.sides ?? 8, h = r * 1.05 + 0.4, basin = r * 0.6, side = 2 * r * Math.tan(Math.PI / sides), eave = h + side * 0.62;
    if (b.lod === 2) return void b.mat('lead').cone(r * 1.42, eave * 0.9, { y: eave, segments: 5, flat: true }).mat('marble').cylinder(basin, eave, { segments: 4, caps: false });
    b.at(0, 0, 0, () => {
      b.mat('marble-grey').cylinder(r + 0.7, 0.18, { segments: sides, flat: true });
      b.mat('marble').cylinder(basin / Math.cos(Math.PI / sides), 1.5, { y: 0.18, segments: sides, flat: true });
      b.collideCylinder(basin, 1.7);
      const bw = 2 * basin * Math.tan(Math.PI / sides);
      parts.ring(b, sides, basin, () => {
        if (!b.detail) return;
        b.mat('marble', '#ddd6c6').ao(0.8).polygon(pointed(bw * 0.7, 1.1).map(([x, y]): Vec3 => [x, y + 0.35, -0.02])).ao(1);
        parts.add('tap', { x: 0, y: 0.95, z: -0.03 }, tap);
        if (b.detail) parts.add('stool', { x: 0, y: 0.18, z: -0.65 }, (p) => p.mat('marble').cylinder(0.17, 0.4, { top: 0.15, segments: 8 }));
      });
      if (b.detail) {
        b.mat('brass', '#6f6442').ring(sides, basin - 0.05, () => ironGrille(b, bw, h - 2, 0, 0.2, 'brass'));
        moulding(b, polygonOutline(sides, basin), 1.55, 0.45);
      }
      const corner = r / Math.cos(Math.PI / sides);
      if (b.lod < 2) parts.ring(b, sides, corner, () => parts.add(`fcol${h.toFixed(2)}`, { x: 0, y: 0.18, z: 0 }, (p) => column(p, { h: h - 0.18, r: r * 0.055, capital: o.style === 'baroque' ? 'corinthian' : 'muqarnas' })), { start: Math.PI / 2 + Math.PI / sides });
      if (b.lod < 2) parts.ring(b, sides, r, () => parts.add(`farch${r.toFixed(2)}`, { x: 0, y: h, z: 0 }, (p) => archBay(p, { bay: side * 1.05, w: side * 0.84, top: eave - h, depth: 0.3, rise: o.style === 'baroque' ? side * 0.42 : undefined })));
      // Roof with a wide flat eave under a small dome.
      const brim = r * 1.42;
      b.mat('wood-dark', '#6d5138').lathe([[r * 0.5, eave - 0.02], [brim, eave - 0.1]], { segments: sides, flat: true, caps: false });
      b.mat('lead').lathe(o.style === 'baroque'
        ? [[brim, eave - 0.12], [brim, eave + 0.08], [r * 1.05, eave + 0.25], [r * 0.8, eave + r * 0.35], [r * 0.66, eave + r * 0.7], [r * 0.3, eave + r * 0.95], [0, eave + r * 1.05]]
        : [[brim, eave - 0.12], [brim, eave + 0.08], [r * 0.82, eave + r * 0.28]], { segments: b.lod === 2 ? 6 : sides, flat: true, caps: false });
      if (o.style === 'baroque') b.at(0, eave + r * 1.03, 0, () => b.lod < 2 && alem(b, r * 0.35));
      else b.at(0, eave + r * 0.26, 0, () => littleDome(b, r * 0.76, { drum: r * 0.12 }));
      b.light([0, h - 0.3, 0], { color: '#ffd9a0', intensity: 110, range: 14 });
      b.anchor('fountain', [0, 0.18, -r * 1.1], Math.PI);
    });
  });
}

/** Size and style of a street fountain. */
export interface WallFountainOptions { w?: number; h?: number; tiles?: boolean; style?: 'classical' | 'baroque' }

/** Street fountain: pointed niche with a carved slab, one tap and a trough; back on z = 0, looking to -Z. */
export function wallFountain(b: ModelBuilderApi, o: WallFountainOptions = {}): void {
  const w = o.w ?? 3, h = o.h ?? 4, d = 0.9, nw = w * 0.62, nh = h * 0.68, rise = o.style === 'baroque' ? nw / 2 : nw * 0.58;
  b.at({ z: -d }, () => {
    b.collideBox(w, h, d, { z: d / 2 });
    b.mat('marble');
    if (b.lod > 0) {
      b.box(w, h, d, { z: d / 2, skip: 'bk' }).mat('marble-grey', '#8f897d').polygon(pointed(nw, nh, 4).map(([x, y]): Vec3 => [x, y, -0.03]));
      return;
    }
    const arc = archCurve(nw, rise, 16).map(([x, y]): Vec2 => [x, y + nh - rise]);
    b.polygon(([[w / 2, 0], [nw / 2, 0], ...arc, [-nw / 2, 0], [-w / 2, 0], [-w / 2, h], [w / 2, h]] as Vec2[]).map(([x, y]): Vec3 => [x, y, 0]));
    b.quad([w / 2, 0, d], [w / 2, 0, 0], [w / 2, h, 0], [w / 2, h, d]).quad([-w / 2, 0, 0], [-w / 2, 0, d], [-w / 2, h, d], [-w / 2, h, 0]);
    const in_ = 0.55;
    ([[nw / 2, 0], ...arc, [-nw / 2, 0]] as Vec2[]).forEach((p, i, all) => {
      const q = all[i + 1];
      if (q) b.ao(0.8).quad([p[0], p[1], in_], [q[0], q[1], in_], [q[0], q[1], 0], [p[0], p[1], 0]);
    });
    b.ao(0.9).polygon([[nw / 2, 0, in_], [-nw / 2, 0, in_], ...arc.slice().reverse().map(([x, y]): Vec3 => [x, y, in_])]).ao(1);
    archRing(b, nw, rise, nh - rise, 0.3, -0.05, 11, ['#e6dfcf', '#b07a68']);
    if (o.tiles) iznikPanel(b, nw * 0.8, nh * 0.3, { y: nh * 0.42, z: in_ - 0.04 });
    b.mat('marble', '#e6e0d2').box(nw * 0.5, nh * 0.42, 0.1, { y: 0.55, z: in_ - 0.05, skip: 'k' }).box(nw * 0.3, nh * 0.3, 0.05, { y: 0.65, z: in_ - 0.12, skip: 'k' });
    b.at(0, 0.95, in_ - 0.15, () => tap(b));
    b.mat('marble-grey').box(nw, 0.5, 0.12, { z: -0.35, skip: 'b' }).box(0.12, 0.5, 0.8, { x: nw / 2 - 0.06, z: 0.05, skip: 'b' }).box(0.12, 0.5, 0.8, { x: -nw / 2 + 0.06, z: 0.05, skip: 'b' });
    b.mat('glass-dark', '#30464a').box(nw - 0.2, 0.38, 0.75, { z: 0.06, skip: 'bfklr' });
    inscription(b, w * 0.6, h * 0.1, { y: h * 0.77, z: -0.03 });
    b.mat('marble');
    moulding(b, [[w / 2, d], [w / 2, 0], [-w / 2, 0], [-w / 2, d]], h - 0.4, 0.7, undefined, false);
    b.mat('lead').quad([w / 2 + 0.35, h + 0.05, -0.35], [-w / 2 - 0.35, h + 0.05, -0.35], [-w / 2 - 0.35, h + 0.4, d], [w / 2 + 0.35, h + 0.4, d]);
    b.anchor('fountain.taps', [0, 0, -1], Math.PI);
  });
}

/** Bay of a sebil: gilded grille between colonnettes, carved panel below; face on z = 0. */
function sebilBay(b: ModelBuilderApi, w: number, h: number): void {
  const rise = w * 0.42, low = h * 0.3;
  b.mat('marble').quad([w / 2, 0, 0], [-w / 2, 0, 0], [-w / 2, low, 0], [w / 2, low, 0]);
  if (b.lod > 0) return void b.mat('brass', '#7d6a3a').quad([w / 2, low, 0], [-w / 2, low, 0], [-w / 2, h, 0], [w / 2, h, 0]);
  b.at(0, h - rise - 0.15, 0, () => archBay(b, { bay: w, w: w * 0.88, rise, top: rise + 0.15, depth: 0.2, colors: null, stone: 'marble', back: false }));
  b.mat('marble', '#ddd5c4').box(w * 0.74, low * 0.62, 0.05, { y: low * 0.18, z: -0.02, skip: 'k' }).mat('marble').box(w, 0.12, 0.3, { y: low - 0.06, z: -0.05, skip: 'k' });
  b.mat('window').quad([w / 2, low, 0.25], [-w / 2, low, 0.25], [-w / 2, h, 0.25], [w / 2, h, 0.25]);
  b.at(0, low, 0, () => ironGrille(b, w * 0.88, h - low - 0.1, 0.02, 0.16, 'gold'));
}

/** Size of a sebil. */
export interface SebilOptions { r?: number; h?: number; bays?: number; eave?: number }

/** Sebil: rounded marble kiosk with gilded grilles, tiled band and a wide eave; the wall behind lies on z = 0. */
export function sebil(b: ModelBuilderApi, o: SebilOptions = {}): void {
  const r = o.r ?? 2.6, h = o.h ?? 4.6, n = o.bays ?? 5, brim = o.eave ?? 1.3;
  b.at(0, 0, 0, () => {
    b.collideCylinder(r, h);
    const w = 2 * r * Math.sin(Math.PI / n / 2);
    b.ring(n, r * Math.cos(Math.PI / n / 2), () => sebilBay(b, w, h * 0.74), { start: Math.PI / n / 2, sweep: Math.PI - Math.PI / n });
    if (b.lod < 2) b.mat('marble').ring(n + 1, r, () => b.lathe([[0.16, 0], [0.09, 0.3], [0.09, h * 0.62], [0.17, h * 0.74]], { segments: 6, caps: false }), { start: 0, sweep: Math.PI });
    b.mat('marble').cylinder(r, h * 0.26, { y: h * 0.74, segments: n * 2, flat: true, caps: false, start: 0, sweep: Math.PI });
    if (b.detail) {
      b.mat('iznik').cylinder(r + 0.02, h * 0.09, { y: h * 0.8, segments: n * 2, flat: true, caps: false, start: 0, sweep: Math.PI });
      b.mat('gold').cylinder(r + 0.03, 0.04, { y: h * 0.78, segments: n * 2, flat: true, caps: false, start: 0, sweep: Math.PI }).cylinder(r + 0.03, 0.04, { y: h * 0.9, segments: n * 2, flat: true, caps: false, start: 0, sweep: Math.PI });
    }
    b.mat('wood-dark', '#7a5a3c').lathe([[r, h], [r + brim, h - 0.05]], { segments: 16, start: 0, sweep: Math.PI, caps: false });
    b.mat('lead').lathe([[r + brim, h - 0.05], [r + brim, h + 0.1], [r * 0.9, h + r * 0.35]], { segments: 16, start: 0, sweep: Math.PI, caps: false });
    b.at(0, h + r * 0.33, 0, () => leadDome(b, { r: r * 0.92, rise: r * 0.6, half: true, segments: 24, alem: 0.9 }));
    b.light([0, h * 0.5, -r - 1], { color: '#ffcf8a', intensity: 90, range: 10 }).anchor('counter', [0, 0, -r - 0.8], Math.PI);
  });
}

/** Size of a free-standing square fountain. */
export interface SquareFountainOptions { size?: number; h?: number; eave?: number }

/** Free-standing fountain house in the manner of Ahmed III: niche fountains on four sides, corner sebils, vast eaves, five little domes. */
export function squareFountain(b: ModelBuilderApi, o: SquareFountainOptions = {}, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const size = o.size ?? 8, h = o.h ?? size * 0.68, brim = o.eave ?? size * 0.24, half = size / 2, cr = size * 0.17, side = size - cr * 2.1;
    b.at(0, 0, 0, () => {
      b.mat('marble-grey').box(size + brim * 1.2, 0.3, size + brim * 1.2, { skip: 'b' });
      b.collideBox(size, h, size);
      parts.at(b, { x: 0, y: 0.3, z: 0 }, () => {
        for (let k = 0; k < 4; k++) parts.at(b, { x: half * Math.sin((k * Math.PI) / 2), z: -half * Math.cos((k * Math.PI) / 2), ry: (-k * Math.PI) / 2 }, () => {
          b.mat('marble').quad([side / 2, 0, 0], [-side / 2, 0, 0], [-side / 2, h, 0], [side / 2, h, 0]);
          if (b.lod === 2) return;
          const nw = side * 0.4, nh = h * 0.6, rise = nw * 0.6;
          b.mat('marble', '#cfc8b8').ao(0.75).polygon(pointed(nw, nh, 12).map(([x, y]): Vec3 => [x, y, -0.02])).ao(1);
          if (!b.detail) return;
          b.mat('marble');
          archRing(b, nw, rise, nh - rise, 0.22, -0.12, 11, ['#efe8d8', '#a8756a']);
          b.box(nw * 0.5, nh * 0.34, 0.08, { y: 0.6, z: -0.04, skip: 'k' }).at(0, 1, -0.1, () => tap(b));
          b.mat('marble-grey').box(nw, 0.55, 0.7, { z: -0.4, skip: 'b' });
          for (const s of [1, -1]) {
            b.mat('marble', '#c9c1b0').ao(0.75).polygon(pointed(side * 0.13, h * 0.36).map(([x, y]): Vec3 => [x + s * side * 0.36, y + 0.7, -0.02])).ao(1);
            b.mat('marble').at(s * nw * 0.66, 0, -0.06, () => b.lathe([[0.13, 0], [0.07, 0.25], [0.07, nh - 0.3], [0.14, nh]], { segments: 6, caps: false }));
          }
          inscription(b, side * 0.86, h * 0.09, { y: h * 0.66, z: -0.03 }, '#173a5c');
          iznikPanel(b, side * 0.95, h * 0.07, { y: h * 0.79, z: -0.03 });
          b.mat('gold').box(side, 0.05, 0.06, { y: h * 0.9, z: -0.02, skip: 'k' }).box(side, 0.05, 0.06, { y: h * 0.63, z: -0.02, skip: 'k' });
        });
        // Corner sebils: three quarters of a drum with gilded grilles.
        for (const [sx, sz, a] of [[1, -1, Math.PI / 4], [-1, -1, (3 * Math.PI) / 4], [-1, 1, (5 * Math.PI) / 4], [1, 1, -Math.PI / 4]] as const) b.at(sx * (half - cr * 0.9), 0, sz * (half - cr * 0.9), () => {
          const n = 3, sweep = Math.PI, w = 2 * cr * Math.sin(sweep / n / 2);
          b.ring(n, cr * Math.cos(sweep / n / 2), () => sebilBay(b, w, h * 0.7), { start: a - sweep / 2 + sweep / n / 2, sweep: sweep - sweep / n });
          b.mat('marble').cylinder(cr, h * 0.3, { y: h * 0.7, segments: 8, caps: false, start: a - sweep / 2, sweep });
          if (b.detail) b.mat('iznik').cylinder(cr + 0.02, h * 0.07, { y: h * 0.79, segments: 8, caps: false, start: a - sweep / 2, sweep });
        });
        // The eave: a rounded square that dips at the edge, painted wood below, lead above.
        const lobe = (R: number, soft: number) => (a: number): number => {
          const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), sq = 1 / Math.max(c, s);
          return R * (1 + (Math.min(sq, 1.3) - 1) * soft);
        };
        const n = b.lod ? (b.lod === 2 ? 8 : 16) : 48, out = half + brim;
        b.mat('wood-painted', '#b0764a');
        ringLoft(b, n, [{ y: h - 0.35, r: lobe(out, 1) }, { y: h, r: lobe(half * 0.95, 1) }].reverse(), { smooth: true });
        b.mat('gold', '#b8923f');
        ringLoft(b, n, [{ y: h - 0.36, r: lobe(out, 1) }, { y: h - 0.16, r: lobe(out + 0.05, 1) }]);
        b.mat('lead');
        ringLoft(b, n, [{ y: h - 0.16, r: lobe(out + 0.05, 1) }, { y: h + 0.25, r: lobe(half, 1) }, { y: h + size * 0.1, r: lobe(half * 0.62, 0.6) }, { y: h + size * 0.13, r: 0.01 }], { smooth: true });
        b.at(0, h + size * 0.1, 0, () => turret(b, size * 0.15));
        for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) b.at(x * half * 0.62, h + size * 0.05, z * half * 0.62, () => turret(b, size * 0.1));
      });
      for (const k of [0, 1, 2, 3]) b.light([(half + 1) * Math.sin((k * Math.PI) / 2), h * 0.8, -(half + 1) * Math.cos((k * Math.PI) / 2)], { color: '#ffcf8a', intensity: 120, range: 12 });
      b.anchor('fountain.taps', [0, 0.3, -half - 1.4], Math.PI);
    });
  });
}

function turret(b: ModelBuilderApi, r: number): void {
  b.mat('marble').cylinder(r, r * 0.9, { segments: 8, flat: true, caps: false });
  if (b.detail) moulding(b, polygonOutline(8, r * 0.92), r * 0.55, 0.3, BAND);
  b.at(0, r * 0.9, 0, () => leadDome(b, { r: r * 1.12, rise: r * 1.05, segments: 12, alem: r * 0.9 }));
}

/** Marble well-head with a wooden cover, as in mosque gardens and hans. */
export function wellHead(b: ModelBuilderApi, r = 0.6): void {
  b.at(0, 0, 0, () => {
    b.mat('marble').lathe([[r * 1.1, 0], [r * 1.05, 0.12], [r * 0.9, 0.2], [r * 0.85, 0.7], [r, 0.85], [r * 0.7, 0.85]], { segments: 8, flat: true, caps: false });
    b.mat('wood-weathered').cylinder(r * 0.72, 0.06, { y: 0.82, segments: 8 }).collideCylinder(r, 0.9);
  });
}
