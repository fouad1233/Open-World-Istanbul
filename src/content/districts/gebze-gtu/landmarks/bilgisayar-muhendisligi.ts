import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { interiorDoor } from '@kit/ottoman/interior-door.ts';
import { body, rect } from './parts/body.ts';
import { bays, fields, plain, type Dress } from './parts/dress.ts';
import { DEEP, LIGHT_FRAME, LINE, PALE, PANEL, panels, type Panels } from './parts/panels.ts';
import { portico } from './parts/portico.ts';
import { hut, plant } from './parts/roof.ts';
import type { Skin } from './parts/front.ts';

/**
 * Computer Engineering, measured from a film of December 2026: four corner blocks of white panels with thin red-brown lines and square windows in pairs,
 * between the front ones the portico under a box of terracotta tiles, on both flanks tall white fins before glass and a yellow stair tower; courtyard, two roof houses.
 * Origin: middle of the footprint, on the axis of the front; -Z looks east-south-east to the square. Heights are counted from the square. Plan: OpenStreetMap.
 */
const YELLOW: Skin = ['plaster', '#e6cd93'], LEVELS = [4.46, 4.44, 4.15], TOP = 13.05, EDGE = 14.23;
const ROWS = [[1.33, 3.07], [5.82, 7.57], [10.18, 11.98]] as const;
const faces = (at: Panels['at'], blind?: Panels['blind']): Dress => panels({ at, rows: ROWS, lines: [4.46, 8.9, TOP], brick: [0.4, 1.2], blind });
/** Block of 12 m with two pairs of windows. */
const block = faces(2);
/** Ends of the plan: outer faces, fronts of the corner blocks on the flanks, walls behind the fins. */
const X = 22.5, Z = 22.6, INNER = 17.4, CUT = 10.9;

/** Flank between the corner blocks: a lower strip of glass behind tall fins, the stair tower in its middle. */
function flank(b: ModelBuilderApi, s: 1 | -1): void {
  const side = s > 0 ? 'right' : 'left', glass: Dress = bays({ wall: PANEL, every: 2.97, pier: 0, from: 0.5, to: 11.1, deep: 0.25, slab: 0.45, slabs: LINE, glazing: { grid: [2, 2], frame: LIGHT_FRAME, tint: DEEP } });
  body(b, { plan: rect((s * (INNER + 21.3)) / 2, 0, 21.3 - INNER, CUT * 2), storeys: [LEVELS[0]!, LEVELS[1]!, 2.4], parapet: 0.12, short: 5, wall: plain(PANEL), sides: { [side]: fields([9, glass], [3.8, plain(YELLOW)], [0, glass]) } });
  b.mat(...PANEL);
  for (const z of [-10.6, -7.45, -4.55, 4.55, 7.45, 10.6]) b.box(1.3, 13.1, b.lod === 2 ? 0.8 : 0.56, { x: s * 21.85, z, skip: 'b' }).collideBox(1.3, 13.1, 0.56, { x: s * 21.85, z });
  const slits: Dress = (f) => {
    f.skin(YELLOW).rect(0, 0, f.w, f.h);
    if (b.lod < 2) for (const y of [3.2, 7.7, 12.1]) {
      f.b.mat('window', DEEP);
      f.rect(f.w / 2 - 0.4, y, f.w / 2 + 0.4, y + 1.4, 0.02);
      f.skin(LIGHT_FRAME).frame(f.w / 2 - 0.4, y, f.w / 2 + 0.4, y + 1.4, 0.07, 0.05);
    }
  };
  body(b, { plan: rect((s * (INNER + 24)) / 2, 0, 24 - INNER, 3.7), storeys: [16.5], parapet: 0.33, wall: plain(YELLOW), coping: ['metal-painted', '#8d8f92'], short: 1, sides: { [side]: slits } });
}

/** Both lamps on the edge of the roof over a corner. */
function floodlights(b: ModelBuilderApi, x: number): void {
  for (const [dx, ry, rx] of [[0.7, 0.2, 0.5], [0, -0.5, 0.35]] as const) b.at({ x: x + dx, y: EDGE, z: -Z + 0.2, ry }, () => {
    b.mat('iron-black').box(0.05, 0.35, 0.05).mat('metal-painted', '#6f767c').at({ y: 0.45, rx }, () => b.box(0.55, 0.42, 0.14, { y: -0.2 }));
  });
}

export default {
  build(b) {
    const roof = body(b, {
      plan: [[-X, -Z], [-10.35, -Z], [-10.35, -19.7], [10.35, -19.7], [10.35, -Z], [X, -Z], [X, -CUT], [INNER, -CUT], [INNER, CUT], [X, CUT], [X, Z], [-X, Z], [-X, CUT], [-INNER, CUT], [-INNER, -CUT], [-X, -CUT]],
      courts: [[[5.4, 10.7], [2.2, 10.7], [2.2, 8.3], [-2.6, 8.3], [-2.6, 10.7], [-5.5, 10.7], [-5.5, 5], [-4.2, 5], [-4.2, -4.5], [-5.5, -4.5], [-5.5, -10], [-2.4, -10], [-2.4, -7.7], [2.4, -7.7], [2.4, -10], [5.4, -10], [5.4, -4.4], [4.2, -4.4], [4.2, 4.6], [5.4, 4.6]]],
      storeys: LEVELS, parapet: EDGE - TOP, wall: plain(PANEL), short: 4, coping: ['metal-painted', '#b9bbbd'],
      edges: { 2: () => {} }, sides: { front: block, back: fields([12, block], [0, faces(4)], [12, block]), left: block, right: block },
      court: (f) => (f.w < 4 ? plain(PANEL)(f) : bays({ wall: PANEL, every: 1.3, pier: 0, margin: 0.4, from: 0.5, to: 12.4, deep: 0.15, slab: 1.7, slabs: PANEL, glazing: { grid: [1, 2], frame: LIGHT_FRAME, tint: PALE } })(f)),
    });
    portico(b);
    // White band of the roof edge that runs on over the box.
    b.mat(...PANEL).box(21, EDGE - 13.3, 0.32, { y: 13.3, z: -Z + 0.16, skip: 'b' }).mat('roof-felt', '#8b8983').box(21, 0.2, 2.8, { y: TOP - 0.2, z: -Z + 1.6, skip: 'blrf' });
    for (const s of [-1, 1] as const) flank(b, s);
    // Roof houses over the two stairs, with the drain pipes and lines on their fronts.
    for (const [z, d] of [[-13.5, 7.4], [13.5, 6]] as const) {
      hut(b, 13.1, 16.82 - roof, d, { x: 0, z, y: roof }, '#e6e5e0');
      if (b.detail) for (const x of [-4.2, 0, 4.4, 5.9]) b.mat('metal-painted', '#8f9296').box(0.06, 16.7 - roof, 0.06, { x, y: roof, z: z - d / 2 - 0.03, skip: 'k' });
    }
    if (b.lod < 2) {
      plant(b, { x: 3, z: -19, y: roof }, 3, 0);
      plant(b, { x: 13, z: 14, y: roof }, 8, 0);
      plant(b, { x: -13, z: 6, y: roof }, 6, 0);
    }
    b.mat('metal-painted', '#a9acae').cylinder(0.035, 4.6, { x: 9.6, y: roof, z: -14, segments: 6 });
    if (!b.detail) return;
    floodlights(b, -X + 0.15);
    floodlights(b, X - 0.9);
    // Small bent lamps over the ground floor windows of the southern wing.
    b.mat('metal-painted', '#4b4d50');
    for (const x of [20.4, 17.9, 14.9, 12.4]) b.tube([[x, 3.95, -Z], [x, 4.0, -Z - 0.14], [x, 3.92, -Z - 0.24], [x, 3.8, -Z - 0.26]], 0.018, { segments: 5 }).cylinder(0.03, 0.09, { x, y: 3.72, z: -Z - 0.26, top: 0.05, segments: 8 });
  },
  live: (ctx, site) => interiorDoor(ctx, site, 'gtu-bilgisayar', { tr: 'Bilgisayar Mühendisliği', en: 'Computer Engineering' }, [-0.2, 0.45, -20.95], [-0.2, 0.5, -22.2]),
} satisfies LandmarkBuilder;
