import type { OpeningSpec, Vec2 } from '@contracts';
import { clockFace } from '../ottoman/civic.ts';
import { moulding, rectOutline } from '../ottoman/shapes.ts';
import { platformCanopy } from './railway.ts';
import { horseshoeArch, horseshoeHole, masonry, roseWindow, type WindowRow } from './masonry.ts';
import { type B, plate, spread } from './parts.ts';

const BRICK = '#c98668', CREAM = '#e6d8bd', SLATE = '#5a6166';

/** Slender square clock tower of the oriental station: striped shaft, four dials, pointed openings and a slate helm. */
export function stationClockTower(b: B, o: { w?: number; h?: number; hour?: number } = {}): void {
  const { w = 4.2, h = 23.5, hour = 10.4 } = o, body = h * 0.66, stage = h * 0.08;
  b.collideBox(w, h, w);
  if (b.lod === 2) return void b.mat('brick-pink', BRICK).box(w, body + stage, w).mat('lead-dark', SLATE).roof('pyramid', w + 0.6, w + 0.6, h - body - stage, { y: body + stage });
  for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, (c) => c.at(0, 0, -w / 2, (d) => {
    masonry(d, { length: w, h: body, axes: 1, t: 0.4, mat: 'brick-pink', color: BRICK, rows: [{ y: 3, w: 0.9, h: 2.6, shape: 'pointed', window: { glass: 'stained-glass', panes: [1, 2], surround: 0.14 } }, { y: 8, w: 0.9, h: 2.2, shape: 'pointed', window: { glass: 'glass-lit', panes: [1, 2], surround: 0.14 } }], stripes: { mat: 'limestone-smooth', color: CREAM, step: 1.1, h: 0.36, from: 1.2, to: body - 3.4 } });
    clockFace(d, { r: w * 0.29, y: body - 1.75, z: -0.06, hour });
    if (!d.detail) return;
    d.mat('limestone-smooth', CREAM).mirrorX((e) => e.box(0.42, body, 0.12, { x: w / 2 - 0.21, z: -0.02 }));
    for (const x of spread(3, w * 0.27)) d.window(w * 0.17, stage * 0.8, { x, y: body + 0.35, z: 0.22, shape: 'pointed', panes: [1, 1], surround: 0.08, glass: 'glass-dark' });
  }));
  b.mat('limestone-smooth', CREAM).box(w - 0.4, stage + 0.3, w - 0.4, { y: body });
  moulding(b, rectOutline(w, w), body - 0.35, 0.9);
  moulding(b, rectOutline(w - 0.4, w - 0.4), body + stage, 0.8);
  // Helm: steep foot, slim pyramid, crescent-less finial.
  const y = body + stage + 0.5, r = (w / 2) * Math.SQRT2;
  b.mat('lead-dark', SLATE).at({ y, ry: Math.PI / 4 }, (c) => c.lathe([[r * 1.12, 0], [r * 0.86, 0.5], [r * 0.52, (h - y) * 0.45], [0.08, h - y]], { segments: 4, flat: true }));
  b.mat('gold').cylinder(0.05, 1.3, { y: h - 0.2, segments: 5 });
  if (b.detail) { b.sphere(0.17, { y: h + 0.25, segments: 8 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * (w / 2 - 0.25), body + stage, z * (w / 2 - 0.25), (c) => c.mat('limestone-smooth', CREAM).box(0.45, 0.9, 0.45).mat('lead-dark', SLATE).cone(0.36, 0.9, { y: 0.9, segments: 4 })); }
}

export interface OrientalTerminalOptions {
  name?: string;
  /** Length of each low wing between the hall and the end pavilion. */
  wing?: number;
  hall?: readonly [w: number, d: number];
  depth?: number;
  towers?: boolean;
  /** Iron canopy along the back, over the first platform. */
  canopy?: boolean;
  hour?: number;
}

/** Terminal of the Sirkeci type: long orientalist front in pink brick with cream courses, great hall with horseshoe portal and stained-glass roses between two clock towers, wings with pointed windows, end pavilions; front to -Z. */
export function orientalTerminal(b: B, o: OrientalTerminalOptions = {}): void {
  const { name = 'SİRKECİ GARI', wing = 26, hall = [21, 18], depth = 12, towers = true, canopy = true, hour = 10.4 } = o, [hw, hd] = hall, H = 12.6, W = 8.4, P = 10.4, pw = 11, pd = depth + 2.4;
  const stripes = (to: number) => ({ mat: 'limestone-smooth', color: CREAM, step: 1.05, h: 0.34, from: 1.5, to: to - 0.8 });
  const base = (l: number): void => { if (b.lod < 2) b.mat('granite', '#a9a49a').box(l + 0.16, 1.05, 0.2, { z: 0.02, skip: 'k' }); };
  const pointed: WindowRow = { y: 1.5, w: 1.35, h: 3.3, shape: 'pointed', window: { glass: 'glass-lit', panes: [2, 3], surround: 0.18, trim: 'limestone-smooth' } };
  const small: WindowRow = { y: 5.7, w: 0.95, h: 1.4, shape: 'round', window: { glass: 'stained-glass', panes: [1, 1], surround: 0.12, trim: 'limestone-smooth' } };
  const block = (w: number, d: number, h: number, rows: readonly WindowRow[], step: number, open: Partial<Record<0 | 1 | 2 | 3, readonly OpeningSpec[]>> = {}, only = '0123', skipAxes: readonly number[] = []): void => {
    for (let k = 0; k < 4; k++) if (only.includes(String(k))) b.at({ ry: (k * Math.PI) / 2 }, (c) => {
      const l = k % 2 ? d : w, q = k % 2 ? w : d;
      c.at(0, 0, -q / 2, (e) => { masonry(e, { length: l, h, axes: Math.max(1, Math.round(l / step)), rows: rows.map((r) => (k % 2 === 0 && skipAxes.length ? { ...r, skip: skipAxes } : r)), mat: 'brick-pink', color: BRICK, stripes: stripes(h), extra: open[k as 0] ?? [] }); if (!open[k as 0]) { e.at(0, 0, 0, () => base(l)); } });
    });
    moulding(b, rectOutline(w, d), h - 0.5, 1.15);
    b.collideBox(w, h, d);
  };
  const battlements = (w: number, d: number, y: number): void => {
    if (!b.detail) return;
    b.mat('limestone-smooth', CREAM);
    for (const [l, at, ry] of [[w, -d / 2, 0], [w, -d / 2, Math.PI]] as const) b.at({ ry }, (c) => { for (const x of spread(Math.floor(l / 1.1), 1.1)) c.at(x, y, at, (e) => plate(e, [[-0.35, 0], [0.35, 0], [0.35, 0.35], [0, 0.8], [-0.35, 0.35]], 0.25, { z: 0.2 })); });
  };
  // Great hall.
  const r = 2.1, sideX = hw * 0.335, big: OpeningSpec[] = [horseshoeHole(hw / 2, r, 7.2), horseshoeHole(hw / 2 - sideX, 1.45, 5.8), horseshoeHole(hw / 2 + sideX, 1.45, 5.8)];
  b.at(0, 0, -(hd - depth) / 2 - 1, (c) => {
    block(hw, hd, H, [{ ...pointed, h: 4.4, w: 1.6 }], 4.4, { 0: big, 2: big }, '0123', [0, 1, 2, 3, 4, 5]);
    for (const ry of [0, Math.PI]) c.at({ ry }, (e) => e.at(0, 0, -hd / 2, (f) => {
      horseshoeArch(f, { r, h: 7.2, band: 0.55, door: true });
      for (const s of [-1, 1]) f.at(s * sideX, 0, 0, (g) => horseshoeArch(g, { r: 1.45, h: 5.8, band: 0.42 }));
      for (const s of [-1, 0, 1]) roseWindow(f, s ? 1.05 : 1.35, { x: s * sideX, y: s ? 8.2 : 9.6 });
      if (f.lod < 2) f.mat('limestone-smooth', CREAM).mirrorX((g) => g.box(0.7, H, 0.3, { x: hw / 2 - 0.35, z: -0.05 }).box(0.5, H - 0.6, 0.2, { x: sideX * 0.5 + 0.2, z: -0.03 }));
    }));
    const eave = H + 0.2;
    c.mat('lead-dark', SLATE).at(0, eave, 0, (e) => { if (e.lod === 2) e.roof('hip', hw, hd, 6.5); else e.extrude(rectOutline(hw + 0.8, hd + 0.8), 5.6, { taper: 0.62 }).mat('iron-black').at(0, 5.6, 0, (f) => { if (f.detail) f.balustrade(rectOutline(hw * 0.62, hd * 0.62).map(([x, z]) => [x, 0, z] as const), { closed: true, h: 0.8, step: 0.3 }); }); });
    battlements(hw, hd, H + 0.2);
    // Raised middle of the front with the name of the station.
    c.at(0, H, -hd / 2, (e) => {
      const curve: Vec2[] = [[-4.2, 0], [4.2, 0], [4.2, 1.3], [3.4, 1.3], [2.4, 2.4], [0, 3.6], [-2.4, 2.4], [-3.4, 1.3], [-4.2, 1.3]];
      e.mat('brick-pink', BRICK);
      plate(e, curve, 0.6, { z: 0.5 });
      if (e.lod === 2) return;
      e.mat('limestone-smooth', CREAM).box(8.8, 0.25, 0.9, { y: 1.1, z: 0.2 });
      if (e.detail) { e.mat('marble').box(5.4, 0.9, 0.1, { y: 0.1, z: -0.12 }).mat('iron-black').text(name, 0.5, { y: 0.28, z: -0.17, depth: 0.05 }); }
      e.at(0, 2.2, -0.1, (f) => { f.mat('gold').torus(0.6, 0.07, { segments: 14, y: 0 }); }).at(0, 2.25, -0.12, () => undefined);
    });
  });
  if (towers) for (const s of [-1, 1]) b.at(s * (hw / 2 + 2.4), 0, -hd + depth / 2 + 1.6, (c) => stationClockTower(c, { hour }));
  for (const s of [-1, 1]) {
    b.at(s * (hw / 2 + wing / 2), 0, 0, (c) => {
      block(wing, depth, W, [pointed, small], 3.25, {}, '02');
      c.mat('lead-dark', SLATE).roof('hip', wing + 4, depth, 3.4, { y: W + 0.2, overhang: 0.5 });
      battlements(wing, depth, W + 0.2);
    });
    b.at(s * (hw / 2 + wing + pw / 2), 0, 0, (c) => {
      const open = [horseshoeHole(pw / 2, 1.7, 6.2)];
      block(pw, pd, P, [pointed], 3.6, { 0: open, 2: open }, '0123', [0, 1, 2]);
      for (const ry of [0, Math.PI]) c.at({ ry }, (e) => e.at(0, 0, -pd / 2, (f) => { horseshoeArch(f, { r: 1.7, h: 6.2, band: 0.45 }); roseWindow(f, 0.8, { y: 8.2 }); for (const k of [-1, 1]) roseWindow(f, 0.6, { x: k * 3.4, y: 4.5 }); }));
      c.mat('lead-dark', SLATE).roof('hip', pw, pd, 5, { y: P + 0.2, overhang: 0.5 });
      battlements(pw, pd, P + 0.2);
    });
  }
  if (canopy) b.at({ y: 0, z: depth / 2 + 3.6, ry: Math.PI / 2 }, (c) => platformCanopy(c, { length: hw + 2 * wing, width: 6.6, h: 4.2, style: 'cast-iron' }));
  if (b.detail) for (const x of [-30, -9, 9, 30]) b.light([x, 4.6, -depth / 2 - 5.5], { color: '#ffce8e', intensity: 150, range: 18, when: 'night' });
  b.anchor('door.main', [0, 0, -hd + depth / 2 - 2]).anchor('tracks', [0, 0, depth / 2 + 7], Math.PI);
}
