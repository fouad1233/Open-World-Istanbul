import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { buttress, drum, facade, iznikPanel, leadDome, littleDome, minaret, moulding, Parts, polygonOutline, portal, portico, rectOutline, semiDome, weightTower } from '@kit/ottoman/index.ts';

/** Level of the upper court over the shops, walls of the hall, octagon, drum. All but the first count from the court. */
const COURT = 5.4, WALL = 10.2, MASS = 15.2, DRUM = 2.3, RISE = 6.1, APOTHEM = 8.5, HALL = { w: 27.8, d: 19.6 };
const BRICK = 'brick-byzantine';

/**
 * Rüstem Paşa Mosque (Sinan, about 1563) on its terrace above the shops of the Tahtakale market. Origin: middle of the dome, y = 0 in the street on the Golden Horn side;
 * −Z = portico (north-west). Dome 15.2 m wide and 22.8 m high on eight piers, half domes only in the four diagonals; hall 26.8 x 19.6 m inside the outline of the map.
 */
export default {
  build(b) {
    const parts = new Parts();
    substructure(b, parts);
    parts.at(b, { x: 0, y: COURT, z: 0 }, () => {
      hall(b, parts);
      baldachin(b, parts);
      porch(b, parts);
      b.at(-HALL.w / 2 - 0.9, 0, -HALL.d / 2 + 1, () => minaret(b, { height: 38, radius: 1.15, balconies: 1, floors: [0.7], base: WALL, style: 'classical' }));
    });
    parts.flush(b);
    b.anchor('photo.1', [6, COURT, -27], Math.PI);
  },
} satisfies LandmarkBuilder;

/** The wide middle of the terrace: the market street from the north runs aslant under its eastern end. */
function passage(b: ModelBuilderApi): void {
  const shops: [number, number][] = [[-21.8, -21.4], [12.5, -21.4], [16.8, -3.9], [-21.8, -3.9]];
  b.mat(BRICK).solid(() => void b.extrude(shops, COURT + 1, { y: -1 }));
  b.mat(BRICK).box(8.9, 0.9, 17.5, { x: 16.95, y: COURT - 0.9, z: -12.65 }).collideBox(8.9, 0.9, 17.5, { x: 16.95, y: COURT - 0.9, z: -12.65 });
  b.mat('plaza-stone').box(43.2, 0.06, 17.5, { x: -0.2, y: COURT, z: -12.65, skip: 'b' });
}

/** Vaulted shops that carry the mosque; their rents paid for it. An open stair leads up at the western corner. */
function substructure(b: ModelBuilderApi, parts: Parts): void {
  // Blocks: middle x, z, width, depth. The front row leaves room for the stair at +X.
  const blocks = [[-5.45, -25.5, 32.9, 8.2], [0, 3, 27.9, 13.8]] as const;
  passage(b);
  for (const [x, z, w, d] of blocks) {
    b.mat(BRICK).box(w, COURT + 1, d, { x, y: -1, z, skip: 'b' }).collideBox(w, COURT, d, { x, z });
    b.mat('plaza-stone').box(w, 0.06, d, { x, y: COURT, z, skip: 'b' });
    b.mat('limestone').at(x, 0, z, () => moulding(b, rectOutline(w, d), COURT - 0.35, 0.6));
  }
  b.at({ x: -33.9, z: -24.6, ry: Math.PI / 2 }, () => void b.mat('marble-grey').at(0, 0, 0, () => b.solid(() => b.stairs(3.4, COURT / 33, 0.33, 33))));
  if (b.lod === 2) return;
  const row = (x: number, z: number, ry: number, length: number): void => {
    const n = Math.round(length / 3.9), step = length / n;
    for (let i = 0; i < n; i++) parts.add(`shop${i % 3}`, { x: x + Math.cos(ry) * (i - (n - 1) / 2) * step, z: z - Math.sin(ry) * (i - (n - 1) / 2) * step, ry }, (p) => {
      p.mat('limestone').arch(2.7, 3.5, 0.3, { z: -0.1, shape: 'pointed', pier: 0.4, top: 0.35 });
      p.mat('glass-dark').box(2.7, 3.2, 0.06, { z: -0.02, skip: 'k' });
      if (!p.detail) return;
      const goods = [['#b98a4e', '#8a5a2c', '#d8c08a'], ['#7f8c93', '#c0c6c8', '#4d5a63'], ['#c94f2c', '#e2a52c', '#2f7a6a']][i % 3]!;
      p.mat('canvas-awning', ['#4f6f52', '#a3312a', '#d2b98a'][i % 3]!).box(3, 0.05, 1.5, { y: 3.05, z: -0.9 }).box(3, 0.22, 0.03, { y: 2.85, z: -1.64 });
      p.mat('glass-lit', '#f3d9a4').box(2.3, 0.7, 0.04, { y: 2.1, z: -0.06 });
      for (let k = 0; k < 10; k++) p.mat(i % 3 === 1 ? 'steel' : 'wood-light', goods[k % 3]!).box(0.42, 0.3 + (k % 3) * 0.12, 0.4, { x: (k % 5 - 2) * 0.52, y: k > 4 ? 0.62 : 0, z: -0.55 + (k > 4 ? 0.25 : -0.1), skip: 'b' });
    });
  };
  row(-4.8, -29.6, 0, 33); row(-21.85, -17, Math.PI / 2, 24); row(14.75, -12.65, 0.246 - Math.PI / 2, 16); row(13.95, 3, -Math.PI / 2, 13); row(-13.95, 3, Math.PI / 2, 13); row(0, 9.9, Math.PI, 27);
  if (b.detail) for (const [from, to] of [[[-21.6, -29.4], [10.8, -29.4]], [[-21.6, -4.1], [-21.6, -29.4]], [[21.2, -21.2], [21.2, -4.1]]] as const) b.at(0, COURT, 0, () => void b.mat('marble').balustrade([[from[0], 0, from[1]], [to[0], 0, to[1]]], { style: 'lattice', h: 1 }));
}

function hall(b: ModelBuilderApi, parts: Parts): void {
  const { w, d } = HALL;
  for (const [k, length, off] of [[0, w, d / 2], [1, d, w / 2], [2, w, d / 2], [3, d, w / 2]] as const) {
    const a = k * Math.PI / 2, n = k % 2 ? 4 : 6;
    parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => {
      const middle = (i: number): boolean => k === 0 && Math.abs(i - (n - 1) / 2) < 1;
      facade(b, { length, h: WALL, thickness: 1.6, rows: [
        { kind: 'grille', w: 1.4, h: 2.3, y: 1.1, count: n, skip: middle }, { kind: 'lattice', w: 1.3, h: 2.2, y: 4.5, count: n, skip: middle }, { kind: 'lattice', w: 1.1, h: 1.6, y: 7.7, count: n },
      ] }, parts);
      if (k) for (const x of [-APOTHEM * 0.42, APOTHEM * 0.42]) b.at(x, 0, 0, () => buttress(b, { w: 1.5, h: WALL * 0.97, d: 1.6, steps: 3 }));
    });
  }
  b.mat('lead').box(w - 0.3, 0.3, d - 0.3, { y: WALL - 0.1, skip: 'b' }).mat('limestone');
  moulding(b, rectOutline(w, d), WALL - 0.4, 0.9);
  // Three little domes over each side aisle.
  for (const s of [1, -1]) for (const z of [-6.2, 0, 6.2]) parts.add('aisle', { x: s * (w / 2 - 2.6), y: WALL + 0.15, z }, (p) => littleDome(p, 1.75, { drum: 0.5, alem: false }));
}

/** Eight piers, half domes in the diagonals, great windows between them, drum and dome. */
function baldachin(b: ModelBuilderApi, parts: Parts): void {
  const h = MASS - WALL, side = 2 * APOTHEM * Math.tan(Math.PI / 8);
  parts.at(b, { x: 0, y: WALL, z: 0 }, () => {
    parts.ring(b, 8, APOTHEM, (i) => {
      const cardinal = i % 2 === 0;
      facade(b, { length: side, h, thickness: 0.9, collide: false, rows: cardinal ? [{ kind: 'lattice', w: 1.1, h: 1.7, y: 0.6, count: 4 }, { kind: 'lattice', w: 1, h: 1.4, y: 2.9, count: 3, }] : [] }, parts);
      if (!cardinal) parts.at(b, { x: 0, y: 0, z: 0.5 }, () => semiDome(b, { r: 3.5, drum: 1.2, rise: 3, windows: 5 }, parts));
    });
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * Math.PI / 4, r = APOTHEM / Math.cos(Math.PI / 8);
      b.at(Math.sin(a) * r, 0, Math.cos(a) * r, () => weightTower(b, { r: 0.95, h: h + 1.3 }));
    }
    b.mat('lead').extrude(polygonOutline(8, APOTHEM + 0.3), 0.3, { y: h - 0.05 });
    parts.at(b, { x: 0, y: h + 0.2, z: 0 }, () => drum(b, { r: 8.1, h: DRUM, windows: 24 }, parts));
    b.at(0, h + 0.2 + DRUM, 0, () => leadDome(b, { r: 8.25, rise: RISE, alem: 2.6 }));
  });
}

/** Double portico: five domes, in front of them a lower lean-to. The wall behind is covered with the tiles that made the mosque famous. */
function porch(b: ModelBuilderApi, parts: Parts): void {
  const z = -HALL.d / 2, depth = 5.2, bay = 5.3;
  parts.at(b, { x: 0, z: z - depth * 1.85 }, () => portico(b, { bays: 7, bay: 4.7, depth: depth * 1.85, columnH: 4, top: 6, roof: 'shed' }, parts));
  parts.at(b, { x: 0, z: z - depth }, () => portico(b, { bays: 5, bay, depth, columnH: 5 }, parts));
  parts.at(b, { x: 0, z: z - 0.5 }, () => portal(b, { w: 4.4, h: 7, d: 1, crest: false, anchor: 'door.main' }, parts));
  if (b.detail) for (const s of [1, -1]) for (const [x, w] of [[4.7, 3.4], [11.3, 2.6]] as const) b.at(s * x, 0, z - 0.04, () => iznikPanel(b, w, 3.2, { y: 0.9 }));
  b.light([0, 4.4, z - 3], { color: '#ffd9a0', intensity: 200, range: 16 });
}
