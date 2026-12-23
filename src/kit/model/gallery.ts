/**
 * Every call of the language once, for the viewer and the tests: what a new feature must not break.
 *   npm run -s shot -- model src/kit/model/gallery.ts [--export openings|railings|changes|equipment|solids|car] [--lod 1]
 */
import type { Greeble, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { textWidth } from './relief.ts';

type B = ModelBuilderApi;

/** Circle on the floor, counter-clockwise seen from above. */
const circle = (r: number, n: number, y = 0): Vec3[] => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), y, -r * Math.sin((i / n) * Math.PI * 2)]);
/** Things side by side from left to right as seen from the front. */
const row = (b: B, gap: number, parts: Array<(b: B) => void>): void => parts.forEach((part, i) => b.at(((parts.length - 1) / 2 - i) * gap, 0, 0, part));

export function solids(b: B): void {
  row(b, 2.6, [
    (c) => c.mat('limestone').box(1.4, 0.5, 1.4, { bevel: 0.04 }).mat('fabric').box(1.2, 0.5, 1.2, { y: 0.5, round: 0.14 }).mat('plastic').box(0.5, 0.7, 0.5, { y: 1, round: 0.05, taper: 0.6 }),
    (c) => c.mat('marble').cylinder(0.6, 0.3).cylinder(0.4, 1.4, { y: 0.3, top: 0.3 }).mat('gold').sphere(0.32, { y: 1.65 }).cone(0.12, 0.6, { y: 2.2 }).mat('steel').torus(0.62, 0.07, { y: 0.3 }),
    (c) => c.mat('lead').at(0, 0.8, 0, (d) => d.dome(1, { rise: 0.8, ribs: 16 })).mat('limestone').lathe([[1.1, 0], [1.1, 0.12], [0.95, 0.2], [0.95, 0.68], [1.1, 0.74], [1.1, 0.8]], { segments: 48 }),
    (c) => {
      c.mat('concrete').extrude([[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]], 0.8, { holes: [[[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]], bevel: 0.05 });
      c.mat('limestone-pale').box(1.4, 0.26, 1.4, { y: 0.8, skip: 'b' }).at(0, 0.8, 0, (d) => d.sweep([[0, 0], [0.12, 0.05], [0.16, 0.2], [0, 0.26]], [[0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7], [-0.7, 0, 0.7]], { closed: true }));
      c.mat('white').tri([0.2, 1.3, 0], [-0.2, 1.3, 0], [0, 1.7, 0]).polygon([[0.3, 1.8, 0], [-0.3, 1.8, 0], [-0.3, 2.1, 0], [0, 1.95, 0], [0.3, 2.1, 0]]).quad([0.3, 2.2, 0], [-0.3, 2.2, 0], [-0.3, 2.3, 0.1], [0.3, 2.3, 0.1]);
      c.mesh([0.3, 2.4, 0, -0.3, 2.4, 0, 0, 2.4, 0.4, 0, 2.8, 0.15], [0, 1, 3, 1, 2, 3, 2, 0, 3, 0, 2, 1], { smooth: false });
    },
    (c) => c.mat('plaster').box(1.8, 1.2, 1.4).mat('roof-tile').at(0, 1.2, 0, (d) => d.roof('hip', 1.8, 1.4, 0.7, { overhang: 0.15, thickness: 0.05 })).mat('granite').stairs(1, 0.15, 0.22, 4, { z: -1.58 }),
    (c) => c.mat('limestone').arch(1.1, 1.7, 0.5, { shape: 'pointed', pier: 0.35, top: 0.35 }).ring(8, 0.95, (d) => d.mat('granite').cylinder(0.05, 0.6)).mirrorX((d, side) => d.mat('wood-dark').node(`leaf.${side}`, [0.54, 0, 0], (e) => e.box(0.52, 1.1, 0.05, { x: -0.27 }))),
    (c) => c.mat('marble').instances([0, 1, 2, 3, 4].map((i) => ({ x: (i - 2) * 0.45, z: 0 })), (d) => d.cylinder(0.12, 1.8, { segments: 12 }).box(0.32, 0.1, 0.32, { y: 1.8 })).box(2.4, 0.2, 0.4, { y: 1.9 }).solid((d) => d.box(2.4, 0.12, 0.6, { y: 2.1 })),
  ]);
}

export function openings(b: B): void {
  const wall = (c: B, w: number, fill: Parameters<B['wall']>[3]): B => c.mat('plaster', '#c9b48a').wall(w, 3.6, 0.35, fill);
  row(b, 5.4, [
    (c) => wall(c, 5, [
      { x: 1.3, y: 1, w: 1, h: 1.7, window: { panes: [2, 3], surround: 0.12, trim: 'white', hood: 'flat', sill: true, shutters: 2.9 } },
      { x: 3.7, y: 0, w: 1.4, h: 2.7, shape: 'round', door: { style: 'panel', surround: 0.16, open: 0.5 } },
    ]),
    (c) => wall(c, 5, [
      { x: 1.2, y: 1, w: 1.1, h: 1.6, shape: 'pointed', window: { grille: 'grid', surround: 0.14, panes: [1, 1] } },
      { x: 3.4, y: 0, w: 1.7, h: 2.9, shape: 'pointed', door: { style: 'carved', surround: 0.24, trim: 'marble' } },
    ]),
    (c) => wall(c, 5, [
      { x: 1.6, y: 0, w: 2.6, h: 2.7, door: { style: 'roller' } },
      { x: 4, y: 0, w: 1.2, h: 2.7, door: { style: 'iron', fanlight: 0.5 } },
    ]),
    // The same units on a flat wall without holes.
    (c) => c.mat('plaster', '#b8c4c0').box(5, 3.6, 0.3, { z: 0.15 }).window(1.2, 1.3, { x: 1.6, y: 1.1, panes: [3, 1], frame: 'white' })
      .window(0.8, 1.5, { x: 0, y: 1, panes: [2, 2], surround: 0.1, hood: 'pediment', grille: { pattern: 'diamond', step: 0.16 } }).door(1.6, 2.6, { x: -1.6, style: 'glass', fanlight: 0.4 }),
  ]);
  // A round tower room: the wall bends, its windows with it.
  b.at(0, 0, 6, (c) => c.mat('limestone').wall(Math.PI * 5, 4, 0.4, [0, 1, 2, 3, 4].map((i) => ({ x: Math.PI * (i + 0.5), y: 1, w: 1.2, h: 2.2, shape: 'pointed' as const, window: { panes: [2, 3] as Vec2, surround: 0.12 } })), { radius: 5, z: -0.5 }));
}

export function railings(b: B): void {
  row(b, 3.4, (['bars', 'turned', 'lattice', 'glass'] as const).map((style) => (c: B) => {
    c.mat('concrete').box(3, 0.12, 2, { y: -0.12 });
    c.mat(style === 'bars' ? 'iron-black' : style === 'glass' ? 'steel' : 'marble').balustrade([[1.3, 0, 0.8], [1.3, 0, -0.8], [-1.3, 0, -0.8], [-1.3, 0, 0.8]], { style });
  }));
  // Minaret balcony: pierced panels round a circle.
  b.at(0, 0, 4.5, (c) => c.mat('limestone-pale').cylinder(1.6, 0.15).balustrade(circle(1.5, 12, 0.15), { style: 'lattice', closed: true, post: 5 }).cylinder(0.8, 2.6));
  b.at(-5, 0, 4.5, (c) => {
    c.mat('iron-black').along(circle(1.4, 24), 1.1, (d) => d.cylinder(0.05, 0.9, { segments: 10 }).mat('gold').sphere(0.08, { y: 0.88, segments: 10 }), { closed: true });
    c.mat('steel');
    for (let i = 0; i < 8; i++) c.chain([[1.4 * Math.cos((i * Math.PI) / 4), 0.75, -1.4 * Math.sin((i * Math.PI) / 4)], [1.4 * Math.cos(((i + 1) * Math.PI) / 4), 0.75, -1.4 * Math.sin(((i + 1) * Math.PI) / 4)]], 0.012, { sag: 0.18 });
  });
  b.at(5, 0, 4.5, (c) => {
    c.mat('wood-dark').mirrorX((d) => d.cylinder(0.08, 1.2, { x: 1.4, segments: 10 })).mat('canvas-awning', '#c9b27c').rope([[1.4, 1.1, 0], [-1.4, 1.1, 0]], 0.03, { sag: 0.35 }).rope(circle(0.3, 20, 0.04), 0.035, { closed: true });
    // Flag, plant and a poster.
    c.mat('fabric', '#c8102e').card(1.4, 0.9, { x: -0.7, y: 2, z: 1, wave: 0.14 }).mat('steel').cylinder(0.02, 3, { z: 1, segments: 8 });
    c.mat('leaves').card(0.7, 0.9, { x: 1, z: 1, cross: 3, soft: 0.7 }).ring(9, 0.03, (d) => d.card(0.08, 0.7, { bend: 1.1, y: 0.1 }));
    c.mat('white').card(0.5, 0.7, { x: -1.4, y: 0.4, z: -0.12 });
  });
  row(b, 1.6, (['grid', 'diamond', 'vertical', 'horizontal', 'hex'] as const).map((pattern, i) => (c: B) => c.mat(i % 2 ? 'wood-dark' : 'marble').lattice(1.2, 1.8, { pattern, z: -3, step: 0.16, bar: 0.025, depth: 0.04, shape: (['rect', 'pointed', 'round', 'ogee', 'circle'] as const)[i] })));
}

export function changes(b: B): void {
  row(b, 3, [
    (c) => c.mat('concrete').warp({ twist: 1.2, taper: 0.7 }, (d) => d.box(1.2, 4, 1.2)),
    (c) => c.mat('bark').warp({ lean: [0.9, 0.3], taper: 0.6 }, (d) => d.cylinder(0.2, 4, { segments: 12 })),
    (c) => c.mat('brick').warp({ bend: 1.2 }, (d) => d.box(3, 1.4, 0.3, { z: 0.15 }).collideBox(3, 1.4, 0.3, { z: 0.15 })),
    (c) => c.mat('fabric').warp((x, y, z) => [x, y + 0.2 * Math.sin(x * 3) * Math.cos(z * 3), z], (d) => d.box(2, 0.1, 2, { y: 1 }), { step: 0.15 }),
    // A ruined tower: cut by two planes, the masonry inside shows.
    (c) => c.mat('limestone').clip([{ at: [0, 2.6, 0], normal: [0.5, 1, 0.2] }, { at: [0, 0, -0.9], normal: [0, 0, -1] }], (d) => d.extrude(circle(1.2, 24).map(([x, , z]): Vec2 => [x, z]), 4, { holes: [circle(0.85, 24).map(([x, , z]): Vec2 => [x, z])], smooth: true }), { cap: 'rubble-wall' }),
    (c) => c.mat('steel').tube([[0.8, 0, 0], [0.8, 1.6, 0], [-0.8, 1.6, 0], [-0.8, 0.6, 0], [-0.8, 0.6, -0.9]], 0.08, { elbow: 0.28, collar: 0.11, segments: 14 }).mat('rubber').cable([1, 2.6, 0], [-1, 2.6, 0], 0.4, 0.02),
  ]);
  // Letters on a board that is made to measure.
  const small = 'Kapalı çarşı & ığüşöç 0123456789';
  b.mat('wood-dark').box(textWidth(small, 0.34) + 0.4, 1.9, 0.2, { z: -2.6 });
  b.mat('gold').text('GÜLHANE ŞIÇÖĞİ', 0.6, { y: 0.95, z: -2.7, depth: 0.1 }).mat('white').text(small, 0.34, { y: 0.25, z: -2.7, weight: 0.13 });
}

export function equipment(b: B): void {
  const kinds: Greeble[] = ['ac', 'tank', 'solar', 'dish', 'vent', 'chimney', 'antenna', 'hatch'];
  row(b, 2, kinds.map((kind) => (c: B) => c.greeble(kind)));
  b.at(0, 0, 7, (c) => c.mat('concrete').box(14, 0.3, 8, { y: -0.3 }).clutter(14, 8));
}

export function car(b: B): void {
  // One half per section, from the middle of the floor to the middle of the roof: floor edge, sill, waist, shoulder, roof edge.
  const s = (z: number, w: number, sill: number, shoulder: number, roofW: number, roof: number, crease = false): { z: number; crease: boolean; outline: Vec2[] } => ({
    z, crease, outline: [[0, sill], [w * 0.86, sill], [w, sill + 0.14], [w * 1.01, (sill + shoulder) / 2 + 0.05], [w * 0.96, shoulder], [roofW, roof - 0.05], [0, roof]],
  });
  b.mat('paint').loft([
    s(-2.15, 0.62, 0.32, 0.56, 0.5, 0.62), s(-2, 0.78, 0.24, 0.68, 0.66, 0.76), s(-1.2, 0.87, 0.2, 0.82, 0.74, 0.93), s(-0.75, 0.88, 0.2, 0.86, 0.72, 0.98, true),
    s(0.05, 0.89, 0.2, 0.9, 0.58, 1.4), s(0.9, 0.89, 0.2, 0.92, 0.57, 1.41), s(1.6, 0.87, 0.22, 0.93, 0.6, 1.1, true), s(2.05, 0.8, 0.3, 0.9, 0.66, 1.02), s(2.15, 0.7, 0.36, 0.8, 0.6, 0.92),
  ], {
    mirror: true, between: 4, around: 3, crease: [1, 4], arches: [{ z: -1.32, y: 0.32, r: 0.37 }, { z: 1.32, y: 0.32, r: 0.37 }],
    skin: (band, section) => (band === 0 ? 'black' : (band === 4 && section >= 3 && section <= 5) || (band === 5 && (section === 3 || section === 5)) ? 'glass-dark' : undefined),
  });
  for (const z of [-1.32, 1.32]) b.mirrorX((c) => c.at({ x: 0.72, y: 0.32, z, rz: -Math.PI / 2 }, (d) => {
    d.mat('rubber').lathe([[0.2, 0], [0.3, 0], [0.32, 0.03], [0.32, 0.17], [0.3, 0.2], [0.2, 0.2], [0.2, 0]], { segments: 36, caps: false }).mat('steel').cylinder(0.2, 0.17, { segments: 24 });
  }));
}

export default function gallery(b: B): void {
  b.at(0, 0, -14, solids).at(0, 0, -5, changes).at(0, 0, 4, railings).at(0, 0, 14, openings).at(0, 0, 25, equipment).at({ x: 13, z: -8, ry: 0.5 }, car);
}
