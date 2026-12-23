import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archWindow, windowSet } from '@kit/church/index.ts';
import { drum, leadDome, minaret } from '@kit/ottoman/index.ts';
import { alongOutline, bayCentres } from './parts/outline.ts';

/**
 * Taksim Mosque (Şefik Birkiye and Selim Dalaman, 2021): cream stone with the upright lines of the 1930s, dome 30 m above the street, two minarets of 61 m.
 * Origin: middle of the great dome on the level of the square. -Z = the square (east). Footprint and domes from the map; the slope behind falls 4 m.
 */
const STONE = '#ddcfb4', TRIM = '#efe6d2', BRONZE = '#7d5f38';
const FOOTPRINT: readonly Vec2[] = [[-39.2, -18.6], [-43.5, -15], [-43.4, -11.5], [-41, -8.6], [-40.5, 0.8], [-20.7, 26], [-9.9, 26.5], [8, 22.4], [47.5, -7.6], [50.5, -10.4], [50.3, -15.3], [47, -17.7], [43.9, -18.6], [9.8, -18.6], [9.8, -17], [-9.8, -17], [-9.8, -18.6]];
const HALL: readonly Vec2[] = [[-12.5, -17.2], [12.5, -17.2], [17.5, -12.2], [17.5, 12.2], [12.5, 17.2], [-12.5, 17.2], [-17.5, 12.2], [-17.5, -12.2]];
const LOW = 9, HIGH = 16.5, DEEP = 5;
const big = { trim: ['limestone-pale', TRIM] as [string, string], glass: 'window' };

/** Uprights between tall windows, the motif of the whole house. */
function ribs(b: ModelBuilderApi, length: number, h: number, bays: number, y0: number): void {
  if (b.lod === 2) return;
  b.mat('limestone-pale', TRIM);
  for (let i = 0; i <= bays; i++) b.box(0.55, h - y0, 0.4, { x: (i / bays - 0.5) * (length - 0.6), y: y0, z: -0.15, skip: 'bk' });
}

/** One of the two small domes on its cube. */
function sideDome(b: ModelBuilderApi): void {
  b.mat('limestone-smooth', STONE).cylinder(7.3, 3.6, { y: LOW, segments: 8, flat: true });
  if (b.lod < 2) b.mat('limestone-pale', TRIM).cylinder(7.6, 0.4, { y: LOW + 3.3, segments: 8, flat: true });
  b.at(0, LOW + 3.6, 0, () => { drum(b, { r: 6.2, h: 1.9, windows: 16, buttresses: false }); b.at(0, 1.9, 0, () => leadDome(b, { r: 6.3, rise: 5 })); });
}

/** The great portal towards the square: stepped frame, round arch 13 m high, bronze lattice with light behind it. */
function portal(b: ModelBuilderApi): void {
  b.at(0, 0, -17.2, (c) => {
    c.mat('limestone-smooth', STONE).arch(11, 14, 2.4, { z: -1.2, shape: 'round', pier: 2.6, top: 4.2 });
    if (c.lod === 2) return;
    c.mat('limestone-pale', TRIM).box(17.2, 0.5, 3.1, { y: 18.2, z: -1.2, bevel: 0.1 }).box(12.6, 1, 2.2, { y: 18.7, z: -1, bevel: 0.1 });
    for (const [r, z] of [[5.75, -2.5], [6.35, -2.42]] as const) c.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [Math.cos(a) * r, 8.5 + Math.sin(a) * r, z] as const; }), 0.16, { segments: 6 });
    c.mat('window').wall(11.4, 14.2, 0.2, [], { z: -0.35 });
    c.mat('brass', BRONZE);
    for (const x of bayCentres(11, 11).slice(0, 10)) c.box(0.12, 14, 0.2, { x: x + 0.5, y: 0, z: -0.55, skip: 'tb' });
    for (let y = 1; y < 14; y += c.lod ? 3 : 1) c.box(11, 0.1, 0.16, { y, z: -0.55 });
    if (c.detail) for (const x of [-3.1, 0, 3.1]) c.at(x, 0, -0.75, (d) => { d.mat('wood-dark').box(2.2, 4, 0.2).mat('brass', BRONZE).box(2.6, 0.3, 0.35, { y: 4 }).box(0.08, 4, 0.26); });
    // Shoulders that step down from the portal to the wings.
    for (const s of [-1, 1]) c.mat('limestone-smooth', STONE).box(1.6, 15.2, 1.6, { x: s * 8.9, z: -0.8 }).box(1.4, 12.4, 1.2, { x: s * 10.3, z: -0.6 });
  });
}

export default {
  build(b) {
    // Low ring over the whole plot; its foot goes down with the slope.
    b.mat('limestone-smooth', STONE).extrude([...FOOTPRINT], LOW + DEEP, { y: -DEEP });
    alongOutline(b, FOOTPRINT, (c, { length }) => {
      if (length < 5 || (length > 19 && length < 20)) return;
      const bays = Math.max(2, Math.round(length / 3.6));
      ribs(c, length, LOW, bays, -DEEP);
      windowSet(c, { ...big, w: 1.5, h: 5.4, band: 0.14, bars: [2, 4] }, bayCentres(length - 0.6, bays).map((x) => ({ x, y: 1.6 })));
      if (c.lod < 2) c.mat('limestone-pale', TRIM).box(length + 0.2, 0.45, 0.7, { y: LOW - 0.1, z: 0.05, skip: 'b' });
    });
    b.collideBox(82, LOW, 27, { x: 3, z: -5 }).collideBox(32, LOW, 18, { x: -7, z: 16 });

    // The hall: a square with cut corners, two rows of windows, then the drum.
    b.mat('limestone-smooth', STONE).extrude([...HALL], HIGH - LOW, { y: LOW, caps: 'top' });
    alongOutline(b, HALL, (c, { length, normal }) => {
      const front = normal[1] < -0.9, bays = Math.round(length / 3.1);
      if (!front) {
        ribs(c, length, HIGH, bays, LOW);
        windowSet(c, { ...big, w: 1.5, h: 4.8, band: 0.14, bars: [2, 3] }, bayCentres(length - 0.6, bays).map((x) => ({ x, y: LOW + 1.4 })));
      }
      if (c.lod < 2) c.mat('limestone-pale', TRIM).box(length + 0.4, 0.6, 0.8, { y: HIGH - 0.2, z: 0.05, skip: 'b' });
    });
    b.collideBox(35, HIGH, 34);
    b.mat('limestone-smooth', STONE).cylinder(14.4, 1.9, { y: HIGH, segments: 8, top: 13.4 });
    b.at(0, HIGH + 1.7, 0, () => {
      drum(b, { r: 12.4, h: 4, windows: 28, window: { w: 1.25, h: 2.8 } });
      b.at(0, 4, 0, () => leadDome(b, { r: 12.5, rise: 9.4 }));
    });
    b.at(-25.1, 0, -1.4, () => sideDome(b));
    b.at(27.6, 0, -3, () => sideDome(b));

    portal(b);
    for (const s of [-1, 1]) b.at(s * 15.6, 0, -16.4, () => minaret(b, { height: 61, radius: 1.45, balconies: 2, base: 17.5, floors: [0.56, 0.76] }));

    // Forecourt steps and night light.
    if (b.lod < 2) b.mat('granite', '#b8b0a2').box(21, 0.3, 1.6, { y: -0.1, z: -20 }).box(20, 0.3, 1.1, { y: 0.15, z: -19.7 });
    b.light([0, 8, -20.4], { color: '#ffd59a', intensity: 380, range: 24, when: 'night' }).light([0, 25, -15], { color: '#ffe2b4', intensity: 260, range: 22, when: 'night' });
    b.anchor('door.main', [0, 0.2, -20.4], 0).anchor('photo.1', [0, 0, -29], Math.PI);
  },
} satisfies LandmarkBuilder;
