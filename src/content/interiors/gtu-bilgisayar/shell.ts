import type { ModelBuilderApi } from '@contracts';
import { palm, shrub } from '@kit/plants/index.ts';
import { ALU, PI } from './parts.ts';

/**
 * Floors, ceilings, glass, core, courtyard and the square outside. Metres in the frame of the building as its landmark has it: x to the south, z to the west (inwards),
 * front glass at z = -19.7, courtyard from the map, everything else counted in floor tiles of 45 cm on the film.
 */
type B = ModelBuilderApi;
export const H = 3.3, N = -9.8, S = 9.8, FRONT = -19.7, JOINT = 10.4, LIFTS = -12.4, COURT = 5.5, LOBBY = -11.9, WEST = 16.4, ROOM = { x: -22.3, z0: 11.1, z1: 22.3 } as const;
export const WALL = '#f3ecdf', FLOOR = '#efe5d4', WHITE = '#f1efe9';
const TILE = 0.45;
type Area = readonly [x0: number, z0: number, x1: number, z1: number];

/** Flat piece on a height; the texture runs through from area to area, so that joints meet. */
function level(b: B, [x0, z0, x1, z1]: Area, y: number, down = false): void {
  const p = [x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0], n = down ? -1 : 1;
  b.mesh(p, down ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], { normals: [0, n, 0, 0, n, 0, 0, n, 0, 0, n, 0], uvs: [x0, z1, x1, z1, x1, z0, x0, z0] });
}

const TILED: readonly Area[] = [[-2.35, -20.9, 1.7, FRONT], [N, FRONT, S, -9.9], [N, -9.9, -COURT, 10.7], [-COURT, -4.8, -4.3, 5.2], [COURT, -9.9, S, -5.4], [LOBBY, 10.7, -2.6, WEST], [S, -16.6, 13.6, -10.8]];
/** Where the ceiling hangs; it is open over the stairs. */
const CEILED: readonly Area[] = [[N, FRONT, S, LIFTS], [N, LIFTS, -5.5, -9.9], [0.1, LIFTS, S, -9.9], ...TILED.slice(2)];

function floors(b: B): void {
  // The smoothest plain surface of the table: polished tiles.
  b.mat('indicator', FLOOR);
  for (const a of TILED) level(b, a, 0);
  b.mat('indicator', '#bba98e');
  level(b, [ROOM.x, ROOM.z0, LOBBY, ROOM.z1], 0.002);
  // Thin joints between the large tiles, counted from the axis of the building.
  b.mat('concrete', '#837b6f');
  for (const [x0, z0, x1, z1] of TILED) {
    for (let x = Math.ceil(x0 / TILE) * TILE; x < x1; x += TILE) level(b, [x - 0.0035, z0, x + 0.0035, z1], 0.003);
    for (let z = Math.ceil(z0 / TILE) * TILE; z < z1; z += TILE) level(b, [x0, z - 0.0035, x1, z + 0.0035], 0.003);
  }
  for (const [x0, z0, x1, z1] of [...TILED, [ROOM.x, ROOM.z0, LOBBY, ROOM.z1] as Area]) b.collideBox(x1 - x0, 0.3, z1 - z0, { x: (x0 + x1) / 2, y: -0.3, z: (z0 + z1) / 2 });
  // Joints of the building, filled with black rubber: across the floor and up the walls.
  b.mat('rubber', '#242220');
  for (const [x0, x1, z] of [[N, S, -JOINT], [N, -COURT, JOINT]] as const) b.box(x1 - x0, 0.006, 0.05, { x: (x0 + x1) / 2, z }).box(0.012, H, 0.05, { x: x0 + 0.006, z }).box(0.012, H, 0.05, { x: x1 - 0.006, z });
}

function ceilings(b: B): void {
  const areas = [...CEILED, [ROOM.x, ROOM.z0, LOBBY, ROOM.z1] as Area];
  // The light that floor and walls throw back up is painted into the ceiling: a faint glow of its own.
  b.mat('led-white', '#87857c');
  for (const a of areas) level(b, a, H, true);
  b.mat('led-white', '#6f6d65');
  for (const [x0, z0, x1, z1] of areas) {
    for (let x = Math.ceil(x0 / 0.6) * 0.6; x < x1 - 0.05; x += 0.6) b.box(0.016, 0.004, z1 - z0, { x, y: H - 0.004, z: (z0 + z1) / 2, skip: 'tfk' });
    for (let z = Math.ceil(z0 / 0.6) * 0.6; z < z1 - 0.05; z += 0.6) b.box(x1 - x0, 0.004, 0.016, { x: (x0 + x1) / 2, y: H - 0.004, z, skip: 'tlr' });
    b.collideBox(x1 - x0, 0.2, z1 - z0, { x: (x0 + x1) / 2, y: H, z: (z0 + z1) / 2 });
  }
}

/** Skirting of floor tile along straight pieces of wall; `d` = side of the wall it stands on. */
function skirting(b: B): void {
  b.mat('plastic', '#e2d6c1');
  for (const [x0, z0, x1, z1] of [[N, FRONT, N, JOINT + 0.3], [S, FRONT, S, -14.3], [S, -12.2, S, -5.4], [LOBBY, 10.7, LOBBY, 11.35], [LOBBY, 12.45, LOBBY, WEST], [LOBBY, WEST, -2.6, WEST]] as const) b.box(Math.max(0.03, x1 - x0), 0.1, Math.max(0.03, z1 - z0), { x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
}

/** Rendered pillar with skirting. */
function pillar(b: B, x: number, z: number, w = 0.45, d = 0.45, h = H): void {
  b.at(x, 0, z, () => b.mat('white', WALL).box(w, h, d, { skip: 'tb' }).mat('plastic', '#e2d6c1').box(w + 0.04, 0.1, d + 0.04).collideBox(w, h, d));
}

/** Aluminium window from the floor, `w` wide, front to -Z: rows as on the film, `n` lights across. */
function bigWindow(b: B, w: number, n: number, h = H): void {
  b.mat('glass', '#ffffff').quad([w / 2, 0.06, 0], [-w / 2, 0.06, 0], [-w / 2, h, 0], [w / 2, h, 0]).mat('metal-painted', ALU);
  for (let i = 0; i <= n; i++) b.box(0.07, h, 0.08, { x: -w / 2 + 0.035 + (i * (w - 0.07)) / n });
  for (const y of [0, 0.78, 1.72, 2.62, h - 0.07]) b.box(w, y ? 0.065 : 0.1, 0.075, { y });
  b.collideBox(w, h, 0.1);
}

/** Leaf of an aluminium door, hinge at x = 0, 0.86 x 2.03 m to +X. */
function leaf(b: B, handle: number): void {
  b.mat('glass', '#ffffff').quad([0.8, 0.2, 0], [0.06, 0.2, 0], [0.06, 1.96, 0], [0.8, 1.96, 0]).mat('metal-painted', ALU);
  for (const x of [0.045, 0.815]) b.box(0.09, 2.03, 0.05, { x });
  for (const [y, h] of [[0, 0.19], [0.95, 0.1], [1.94, 0.09]] as const) b.box(0.86, h, 0.05, { x: 0.43, y });
  b.mat('white').tube([[handle, 0.75, -0.03], [handle, 0.75, -0.09], [handle, 1.15, -0.09], [handle, 1.15, -0.03]], 0.014, { elbow: 0.04, segments: 6 });
}

/** Portico glass, porch with two pairs of doors; one inner leaf stands open. */
function front(b: B): void {
  const x0 = -2.35, x1 = 1.7, inner = -18.4, left = 0.65, right = -1.08, half = 10.35;
  for (const [a, e] of [[x1, half], [-half, x0]] as const) b.at((a + e) / 2, 0, FRONT, () => bigWindow(b, e - a, Math.round((e - a) / 1.035)));
  for (const x of [-half + 0.27, half - 0.27]) b.mat('white', WALL).box(0.6, H, 0.4, { x, z: FRONT + 0.1 }).collideBox(0.6, H, 0.5, { x, z: FRONT + 0.1 });
  for (const x of [x0, x1]) b.at({ x, z: (-20.9 + inner) / 2, ry: PI / 2 }, () => bigWindow(b, inner + 20.9, 2, 2.88));
  b.mat('metal-painted', ALU).box(x1 - x0, 0.12, inner + 20.9, { x: (x0 + x1) / 2, y: 2.88, z: (-20.9 + inner) / 2 });
  for (const [z, open] of [[-20.9, 0], [inner, 1]] as const) {
    for (const [a, e] of [[left, x1], [x0, right]] as const) b.at((a + e) / 2, 0, z, () => bigWindow(b, e - a, 1, 2.88));
    b.mat('metal-painted', ALU).box(left - right, 0.09, 0.07, { x: (left + right) / 2, y: 2.05, z }).mat('glass', '#ffffff').quad([left, 2.14, z], [right, 2.14, z], [right, 2.88, z], [left, 2.88, z]);
    b.at({ x: right, z, ry: open ? -1.45 : 0 }, () => leaf(b, 0.76));
    b.at({ x: left, z, ry: PI }, () => leaf(b, 0.76));
    if (open) b.collideBox(0.86, 2.05, 0.08, { x: left - 0.43, z });
    else b.collideBox(left - right, 2.88, 0.1, { x: (left + right) / 2, z });
  }
  for (const x of [-6.33, -2.11, 2.11, 6.33]) pillar(b, x, -16.2);
}

/** White wall of the courtyard with a band of windows on the ground and more above, `w` wide, front to -Z. */
function courtWall(b: B, w: number, ground = true): void {
  const h = 9.4, bar = (x: number, y: number, bw: number, bh: number): void => void b.box(bw, bh, 0.05, { x, y, z: -0.03, skip: 'k' });
  b.mat('stucco-white', '#efeeea').quad([w / 2, 0, 0], [-w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0]);
  for (const [y, wh] of [...(ground ? [[0.1, 2.9] as const] : []), [4.9, 1.8] as const]) {
    const ww = w - 0.9, n = Math.max(2, Math.round(ww / 1.05));
    b.mat('window', '#63807c').quad([ww / 2, y, -0.02], [-ww / 2, y, -0.02], [-ww / 2, y + wh, -0.02], [ww / 2, y + wh, -0.02]).mat('metal-painted', ALU);
    for (let i = 0; i <= n; i++) bar(-ww / 2 + (i * ww) / n, y, 0.06, wh);
    for (const t of [0, 0.33, 0.66, 1]) bar(0, y + t * wh - 0.03, ww, 0.06);
  }
}

function court(b: B): void {
  // Glass of the corridor: two tall windows, the wide bay with its pillars, two tall windows; the southern corridor begins the same way.
  const pane = (x: number, z0: number, z1: number, n: number): void => void b.at({ x, z: (z0 + z1) / 2, ry: -PI / 2 }, () => bigWindow(b, z1 - z0, n));
  pane(-COURT, -9.7, -7.5, 2);
  pane(-COURT, -7.05, -5, 2);
  for (let i = 0; i < 4; i++) pane(-4.3, -4.7 + i * 2.5, -2.3 + i * 2.5, 2);
  pane(-COURT, 5.45, 7.75, 2);
  pane(-COURT, 8.2, 10.5, 2);
  pane(COURT, -9.7, -7.6, 2);
  pane(COURT, -7.3, -5.4, 2);
  for (const z of [-7.27, -4.8, -1.5, 1.8, 5.2, 7.97, 10.62]) pillar(b, -COURT, z, 0.4, 0.42);
  pillar(b, COURT, -7.45, 0.4, 0.34);
  b.mat('white', WALL);
  for (const z of [-4.85, 5.3]) b.box(1.3, H, 0.16, { x: -4.95, z }).collideBox(1.3, H, 0.16, { x: -4.95, z });
  b.mat('concrete', '#b9b4a8').box(10.8, 0.1, 20.4, { y: -0.13, z: 0.4 }).mat('hedge', '#5f7d46').box(8.6, 0.1, 17.6, { y: -0.08, z: 0.4 });
  b.at({ x: COURT - 0.05, z: 0.4, ry: PI / 2 }, () => courtWall(b, 20.4)).at({ z: 10.75 }, () => courtWall(b, 10.8)).at({ z: -9.9, ry: PI }, () => courtWall(b, 10.8, false));
  b.at({ x: -COURT + 0.05, y: H + 0.1, z: 0.4, ry: -PI / 2 }, () => b.mat('stucco-white', '#efeeea').quad([10.2, 0, 0], [-10.2, 0, 0], [-10.2, 6, 0], [10.2, 6, 0]));
  // Two palms, round bushes, ground cover between them.
  b.at({ x: 0.6, z: 5.4, s: 0.62 }, () => palm(b, { variant: 2 })).at({ x: 1.6, z: -3.4, s: 0.68, ry: 1 }, () => palm(b, { variant: 2 }));
  for (const [x, z, s, v] of [[-1.6, 7.2, 0.7, 0], [2.6, 1.6, 0.8, 0], [-1.2, 1.4, 0.75, 2]] as const) b.at({ x, z, s }, () => shrub(b, { variant: v }));
  b.mat('hedge', '#4f6d35');
  for (let i = 0; i < 26; i++) b.sphere(b.random(0.5, 0.95), { x: b.random(-3.2, 3.4), y: -0.42, z: b.random(-7, 8.4), squash: 0.55, segments: 7 });
}

/** Lifts, stairs under the open ceiling, walls around them. */
function core(b: B): void {
  const wall = (x: number, z: number, w: number, d: number, h = H): void => void b.mat('white', WALL).box(w, h, d, { x, z, skip: 'tb' }).mat('plastic', '#e2d6c1').box(w + 0.03, 0.1, d + 0.03, { x, z }).collideBox(w, h, d, { x, z });
  wall(1.45, -11.15, 2.7, 2.5);
  wall(4.45, -10.85, 3.3, 1.9);
  wall(-6.2, -10.35, 1.5, 0.9);
  // Walls of the open stairs up to the next floor, daylight from above and a window to the courtyard on the landing.
  b.mat('white', WHITE).box(5.6, 3.6, 0.1, { x: -2.7, y: H, z: LIFTS - 0.05 }).box(0.1, 3.6, 2.5, { x: -5.5, y: H, z: -11.15 }).box(0.1, 3.6, 2.5, { x: 0.15, y: H, z: -11.15 }).box(5.6, 0.1, 2.6, { x: -2.7, y: H + 3.6, z: -11.15 }).box(5.5, 2.4, 0.1, { x: -2.7, z: -9.92 }).collideBox(5.5, H, 0.12, { x: -2.7, z: -9.92 });
  b.at({ x: -2.7, y: 2.45, z: -9.9 }, () => bigWindow(b, 5.4, 5, 4.4));
}

/** What one sees through the front: stone floor and columns of the portico, square, lawn, trees far away. */
function outside(b: B): void {
  b.mat('limestone-smooth', '#c6b9aa');
  level(b, [-11, -25.2, 11.5, FRONT], -0.02);
  for (const i of [1, 2, 3]) level(b, [-11, -25.2 - i * 0.32, 11, -24.9 - i * 0.32], -0.02 - i * 0.14);
  b.mat('gravel', '#8c8279').uvScale(3);
  level(b, [-24, -46.5, 23, -25.8], -0.46);
  b.uvScale(1).mat('concrete', '#c2ae99');
  for (let i = 0; i < 4; i++) level(b, [-24, -29.75 - i * 4.5, 23, -29.45 - i * 4.5], -0.455);
  for (let i = -5; i < 6; i++) level(b, [-0.4 + i * 4.5, -46.5, -0.1 + i * 4.5, -25.8], -0.455);
  b.mat('grass', '#6f8b45');
  level(b, [-130, -135, 130, -46.5], -0.5);
  for (const x of [-6.33, -2.11, 2.11, 6.33]) b.mat('stucco-white', '#f1efea').box(0.6, 8, 1, { x, z: -22.1, skip: 'tb' }).box(0.7, 1.5, 1.1, { x, z: -22.1, skip: 'tb' });
  for (const s of [-1, 1]) b.box(0.3, 8, 3, { x: s * 10.5, z: -21.2 });
  b.box(21.4, 0.2, 3.2, { y: 8, z: -21.3 }).mat('hedge', '#55703d');
  for (let i = 0; i < 26; i++) b.sphere(b.random(3, 6), { x: -110 + i * 9 + b.random(-3, 3), y: -2, z: b.random(-126, -104), squash: b.random(0.9, 1.4), segments: 8 });
}

export function shell(b: B): void {
  floors(b);
  ceilings(b);
  skirting(b);
  front(b);
  court(b);
  core(b);
  outside(b);
}
