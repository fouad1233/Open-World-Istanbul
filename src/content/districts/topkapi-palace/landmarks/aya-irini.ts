import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { bandedBlock, blindNiche, byzantineDrum, windowSet } from '@kit/church/index.ts';
import { growPlan, rectPlan } from '@kit/houses/index.ts';
import { alem, leadDome, woodenDoor } from '@kit/ottoman/index.ts';

const W = 33.4, AISLE = 12.4, NAVE = 18, SPRING = 16.8, CROWN = 6.4;
/** Middle of the two domes along the nave. */
const EAST = 29, WEST = 10.4;
const BRICK = ['brick-byzantine', '#c0a596'] as const, STONE = ['limestone', '#c4b8a4'] as const, WALL = { brick: BRICK, stone: STONE, course: 1.2 };

/**
 * Hagia Irene (532, rebuilt after 740): galleried basilica with a dome of 15.5 m on a tall windowed drum, a shallow vault hidden behind it,
 * great arched walls to both sides of the dome, three-sided apse, narthex and the only surviving Byzantine atrium. Origin = middle of the map
 * outline, axis 2 m to -X, -Z looks north-west to the atrium, the apse to +Z. Plan from the map; heights: dome about 34 m (Müller-Wiener).
 */
export default {
  build(b) {
    b.at(-2, 0, 0, () => {
      bandedBlock(b, W, AISLE, 37.5, { z: 19.75, ...WALL });
      flanks(b);
      transept(b);
      nave(b);
      dome(b);
      chancel(b);
      narthexAndAtrium(b);
    });
    annex(b);
    b.light([-24, 1, 28], { color: '#ffd9a3', intensity: 600, range: 40, when: 'night', direction: [0.6, 0.8, 0], angle: 0.8 });
    b.light([-2, 1, -56], { color: '#ffd9a3', intensity: 420, range: 30, when: 'night', direction: [0, 0.6, 0.8], angle: 0.8 });
    b.anchor('photo.1', [-34, 0, 18], -Math.PI / 2).anchor('photo.2', [-26, 0, 44], -Math.PI / 4);
  },
} satisfies LandmarkBuilder;

/** Runs `fn` on both long walls; -Z of the frame looks outwards, `along` is +1 where +X of the frame is +Z of the church. */
function sides(b: ModelBuilderApi, half: number, z: number, fn: (along: number) => void): void {
  b.at({ x: half, z, ry: -Math.PI / 2 }, () => fn(1));
  b.at({ x: -half, z, ry: Math.PI / 2 }, () => fn(-1));
}

function flanks(b: ModelBuilderApi): void {
  sides(b, W / 2, 0, (along) => {
    const at = (z: number): number => z * along, low = [5, 9.6, 14.2, 23, 29, 35], tall = [4.4, 8.2, 12, 15.8];
    windowSet(b, { w: 1.7, h: 3.1, trim: ['brick-old', '#a87a68'], band: 0.35, bars: [2, 3] }, [...low.map((z) => ({ x: at(z), y: 2.6 })), ...tall.map((z) => ({ x: at(z), y: 8 })), ...[22.6, 26.8, 31.2, 35.4].map((z) => ({ x: at(z), y: 8 }))]);
    if (b.detail) for (const z of low.slice(0, 3)) blindNiche(b, 3.4, 5.6, at(z), 0.9, 0.12);
    // Stepped buttresses of the repairs after 740.
    if (b.lod < 2) for (const z of [1.6, 19.2, 38]) bandedBlock(b, 2, 9.4, 2, { x: at(z), z: -0.7, ...WALL, solid: true });
    // Lead of the gallery roof up to the nave.
    const z0 = at(20.4), z1 = at(1), [l, r] = along > 0 ? [z1, z0] : [z0, z1], deep = (W - NAVE) / 2;
    b.mat('lead').quad([r, AISLE, -0.5], [l, AISLE, -0.5], [l, 15.2, deep], [r, 15.2, deep]).box(39, 0.24, 0.7, { x: at(19.6), y: AISLE - 0.1, z: -0.1 });
  });
}

/** Barrel vault across the church at the dome; its ends are walls full of windows under a brick arch. */
function transept(b: ModelBuilderApi): void {
  const half = 8.9, n = b.lod === 0 ? 20 : b.lod === 1 ? 10 : 5, L = W / 2;
  bandedBlock(b, W, SPRING - AISLE, half * 2, { y: AISLE, z: EAST, ...WALL, solid: false });
  const arc = Array.from({ length: n + 1 }, (_, i) => { const a = (Math.PI * i) / n; return [half * Math.cos(a), CROWN * Math.sin(a)] as const; });
  b.at(0, SPRING, EAST, () => {
    b.mat('lead');
    for (let i = 0; i < n; i++) { const [p, q] = [arc[i]!, arc[i + 1]!]; b.quad([-L - 0.3, p[1] + 0.3, p[0]], [L + 0.3, p[1] + 0.3, p[0]], [L + 0.3, q[1] + 0.3, q[0]], [-L - 0.3, q[1] + 0.3, q[0]]); }
  });
  sides(b, L, EAST, () => {
    b.mat(...BRICK).polygon([...arc].reverse().map(([x, y]) => [x, SPRING + y, 0]));
    if (b.lod === 2) return;
    b.mat('brick-old', '#a87e6c');
    for (let i = 0; i < n; i++) { const [p, q] = [arc[i]!, arc[i + 1]!], k = 0.86; b.quad([p[0], SPRING + p[1], -0.12], [p[0] * k, SPRING + p[1] * k, -0.12], [q[0] * k, SPRING + q[1] * k, -0.12], [q[0], SPRING + q[1], -0.12]); }
    windowSet(b, { w: 1.5, h: 2.7, trim: ['brick-old', '#a87a68'], band: 0.3, bars: [2, 3] }, [-5.4, -2.7, 0, 2.7, 5.4].map((x) => ({ x, y: 13.2 })));
    windowSet(b, { w: 1.4, h: 2.5, trim: ['brick-old', '#a87a68'], band: 0.3, bars: [2, 3] }, [-3, 0, 3].map((x) => ({ x, y: 17.6 })));
  });
}

/** Western bay: walls of the nave with two rows of windows, flat lead roof with the shallow oval vault on it. */
function nave(b: ModelBuilderApi): void {
  const top = 20.2, len = 19.6, z = WEST + 0.2;
  bandedBlock(b, NAVE, top - AISLE, len, { y: AISLE, z, ...WALL, solid: false });
  b.mat('lead').box(NAVE + 0.8, 0.3, len + 0.6, { y: top, z }).at(0, top + 0.25, z, () => b.dome(8.2, { rise: 2.5, segments: b.lod ? 10 : 28 }));
  sides(b, NAVE / 2, z, () => windowSet(b, { w: 1.4, h: 2.6, trim: ['brick-old', '#a87a68'], band: 0.3, bars: [2, 3] }, [-6.6, -3.3, 0, 3.3, 6.6].map((x) => ({ x, y: 16 }))));
  // Large window of the west wall above the narthex.
  b.at(0, 0, z - len / 2, () => windowSet(b, { w: 2.4, h: 4.6, trim: ['brick-old', '#a87a68'], band: 0.4, bars: [3, 4] }, [-3.4, 0, 3.4].map((x) => ({ x, y: 14.6 }))));
}

function dome(b: ModelBuilderApi): void {
  const y = 23.2;
  bandedBlock(b, NAVE + 0.6, y - SPRING, NAVE + 0.4, { y: SPRING, z: EAST, ...WALL, solid: false });
  b.mat('lead').box(NAVE + 1.2, 0.3, NAVE + 1, { y: y - 0.05, z: EAST });
  b.at(0, y + 0.2, EAST, () => {
    byzantineDrum(b, { r: 8.7, h: 4.6, sides: b.lod === 2 ? 10 : 20, rise: 5, roof: 'lead', cross: 'none' });
    if (b.lod < 2) b.at(0, 4.6 + 5.2, 0, () => alem(b, 1.7));
  });
}

function chancel(b: ModelBuilderApi): void {
  bandedBlock(b, 17.4, 16.4, 3.6, { z: 39.8, ...WALL });
  b.mat('lead').box(18, 0.3, 4, { y: 16.4, z: 39.8 });
  // Three broad faces under a half dome; every face has one large window.
  const r = 7.6, h = 13.4, plan: readonly Vec2[] = [[r, 0], [-r, 0], [-r, 1.6], [-3.9, 7.4], [3.9, 7.4], [r, 1.6]], course = b.lod === 2 ? h : WALL.course;
  b.at(0, 0, 41, () => {
    for (let y = 0; y < h - 0.1; y += course) {
      b.mat(...BRICK).extrude(plan, Math.min(course * 0.72, h - y), { y, caps: 'none' });
      if (b.lod < 2 && y + course < h) b.mat(...STONE).extrude(plan, course * 0.28, { y: y + course * 0.72, caps: 'none' });
    }
    b.mat('lead').extrude(growPlan(plan, 0.35), 0.3, { y: h }).at({ y: h + 0.2, z: 0.2, ry: Math.PI }, () => leadDome(b, { r: 7.1, rise: 4.6, half: true, alem: 0 }));
    b.collideCylinder(7.2, h, { z: 0.4 });
    for (const [x, z, ry] of [[0, 7.4, Math.PI], [5.75, 4.5, Math.PI + 1.003], [-5.75, 4.5, Math.PI - 1.003]] as const) b.at({ x, z, ry }, () => windowSet(b, { w: 2.3, h: 5.2, trim: ['brick-old', '#a87a68'], band: 0.4, bars: [2, 4] }, [{ x: 0, y: 6.4 }]));
  });
  for (const s of [1, -1]) { bandedBlock(b, 7.6, 8.5, 2.6, { x: s * 12.6, z: 39.6, ...WALL }); b.mat('lead').box(8, 0.25, 3, { x: s * 12.6, y: 8.5, z: 39.6 }); }
}

function narthexAndAtrium(b: ModelBuilderApi): void {
  bandedBlock(b, W, 12.8, 9.4, { z: -3.8, ...WALL });
  b.mat('lead').quad([W / 2 + 0.5, 12.8, -9], [-W / 2 - 0.5, 12.8, -9], [-W / 2 - 0.5, 14.6, 1], [W / 2 + 0.5, 14.6, 1]);
  b.at(0, 0, -8.5, () => windowSet(b, { w: 1.8, h: 3, trim: ['brick-old', '#a87a68'], band: 0.34, bars: [2, 3] }, [-13, -8, -3.4, 3.4, 8, 13].map((x) => ({ x, y: 8.9 }))));
  // Vaulted walks around the open court.
  const h = 8.2, front = -48.2, inner = -36.8, back = -8.5, court = 5;
  const blocks = [[0, (front + inner) / 2, W, inner - front], [(W / 2 + court) / 2, (inner + back) / 2, W / 2 - court, back - inner], [-(W / 2 + court) / 2, (inner + back) / 2, W / 2 - court, back - inner], [0, -12.4, court * 2, 7.8]] as const;
  for (const [x, z, w, d] of blocks) {
    bandedBlock(b, w, h, d, { x, z, ...WALL });
    b.mat('lead').box(w + 0.5, 0.25, d + 0.5, { x, y: h, z }).at(x, h + 0.2, z, () => b.extrude(rectPlan(w - 0.6, d - 0.6), 0.9, { taper: 0.6 }));
  }
  if (b.lod === 2) return;
  b.at(0, 0, front, () => {
    for (const x of [-12, -7, 7, 12]) blindNiche(b, 3.6, 6, x, 0.4, 0);
    windowSet(b, { w: 1.2, h: 2, trim: ['brick-old', '#a87a68'], band: 0.25 }, [-12, -7, 7, 12].map((x) => ({ x, y: 2.8, z: -0.05 })));
    b.mat('marble').box(3.6, 4.6, 0.3, { z: -0.1 });
    woodenDoor(b, 2.4, 3.6, -0.3);
    b.anchor('door.main', [0, 0, -1.4]);
  });
  sides(b, W / 2, -28, () => {
    for (const x of [-14, -8.4, -2.8, 2.8, 8.4, 14]) blindNiche(b, 3.4, 5.6, x, 0.6, 0);
    windowSet(b, { w: 1.1, h: 1.8, trim: ['brick-old', '#a87a68'], band: 0.25 }, [-14, -8.4, -2.8, 2.8, 8.4, 14].map((x) => ({ x, y: 2.8, z: -0.05 })));
  });
}

/** Low rooms on the north-east side, where the weapons of the old armoury were kept. */
function annex(b: ModelBuilderApi): void {
  bandedBlock(b, 11, 6.4, 25.6, { x: 20, z: 3, ...WALL });
  b.mat('lead').box(11.6, 0.25, 26.2, { x: 20, y: 6.4, z: 3 }).at(20, 6.6, 3, () => b.extrude(rectPlan(10.4, 25), 1.6, { taper: 0.45 }));
  bandedBlock(b, 4.2, 5, 9, { x: 27.4, z: 4, ...WALL });
  b.mat('lead').box(4.6, 0.25, 9.4, { x: 27.4, y: 5, z: 4 });
  if (b.lod < 2) b.at({ x: 29.5, z: 4, ry: -Math.PI / 2 }, () => woodenDoor(b, 1.8, 3, -0.05));
}
