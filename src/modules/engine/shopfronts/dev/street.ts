/**
 * Boards, awnings and goods of one real square without the city, for a look at the texts and the pavement:
 * `npm run -s shot -- model src/modules/engine/shopfronts/dev/street.ts --nohuman --query "eye=0,1.7,-6&focus=0,2,0" -o street.png`
 * The busiest front of the square stands at the origin and looks north; `&drop=1` starts with one whose floor lies that much above the street.
 * Windows are plain dark boxes here.
 */
import type { ModelData, ModelNode, ShopType, Vec3, WorldIndex } from '@contracts';
import '@contracts/ext/shops.ts';
import { gunzip } from '@core/index.ts';
import { styleBook } from '@kit/facade/index.ts';
import { decodeTile } from '@kit/world/index.ts';
import { buildCell, cellOf, shopsOf } from '../build/cells.ts';
import { groundHeight } from '../build/ground.ts';
import { layoutOf } from '../build/layout.ts';
import { FrontMesh } from '../build/mesh.ts';

const q = new URLSearchParams(location.search), key = q.get('tile') ?? '-1_0', root = '/worlds/istanbul';
const types = Object.values(import.meta.glob<ShopType>('/src/content/shops/*/index.ts', { eager: true, import: 'default' }));
const index = (await (await fetch(`${root}/index.json`)).json()) as WorldIndex, tile = decodeTile(await gunzip(await (await fetch(`${root}/tiles/${key}.owt`)).arrayBuffer()), index.poiTypes), b = tile.buildings;
const input = {
  source: { overrides: {}, clears: [] } as never, styles: styleBook(b, {}, index.neighbourhoods), mapped: [],
  places: Object.fromEntries([...new Set(b.neighbourhood)].map((n) => [n, `${index.neighbourhoods[n]!.municipality}/${index.neighbourhoods[n]!.name}`])),
  cards: types.filter((t) => t.poiTypes.length).map(({ id, names, sign, opens, closes, outdoorSeats }) => ({ id, names, sign, opens, closes, terrace: outdoorSeats ?? false })),
};
const streetAt = ({ slot }: { slot: { x: number; z: number; yaw: number } }, d: number): number => groundHeight(tile, slot.x - Math.sin(slot.yaw) * d, slot.z - Math.cos(slot.yaw) * d);
const drop = Number(q.get('drop') ?? 0), all = shopsOf(tile, input), fits = (i: number): boolean => !drop || Math.abs(all[i]!.slot.y - streetAt(all[i]!, 0.5) - drop) < 0.2;
const crowd = (i: number): number => all.filter((s) => s.trade !== 'vacant' && Math.hypot(s.slot.x - all[i]!.slot.x, s.slot.z - all[i]!.slot.z) < 14 && Math.cos(s.slot.yaw - all[i]!.slot.yaw) > 0.9).length;
const best = all.map((s, i) => [fits(i) ? crowd(i) : -1, s] as const).sort((x, y) => y[0] - x[0])[Number(q.get('n') ?? 0) * 25]![1], cell = buildCell(tile, { ...input, cell: cellOf(best) }), walls = new FrontMesh();
for (const s of all) if (cellOf(s) === cellOf(best)) {
  const l = layoutOf(s), w = s.slot.width / 2 + 0.1;
  walls.at(s.slot).paint('stucco-white', '#8d8578').box(-w, w, -2.5, s.slot.height + 3.5, -0.3, 0).paint('glass-dark', '#20262b').box(-w + 0.15, w - 0.15, 0.3, l.glass, 0, 0.02);
  const near = streetAt(s, 0.3) - s.slot.y, far = streetAt(s, 3) - s.slot.y;
  walls.paint('granite', '#8f8d88').quad([-w, far, 3], [w, far, 3], [w, near, 0], [-w, near, 0]);
}
const { slot } = best, c = Math.cos(-slot.yaw), s = Math.sin(-slot.yaw), place = ([x, y, z]: readonly number[]): Vec3 => {
  const dx = x! - slot.x, dz = z! - slot.z;
  // The viewer has its own floor at 0.
  return [dx * c + dz * s, y! - slot.y + drop, dz * c - dx * s];
};
const node = (name: string, m: NonNullable<ReturnType<FrontMesh['done']>>): ModelNode => {
  for (let i = 0; i < m.positions.length; i += 3) {
    m.positions.set(place(m.positions.subarray(i, i + 3) as never), i);
    const nx = m.normals[i]!, nz = m.normals[i + 2]!;
    m.normals.set([nx * c + nz * s, m.normals[i + 1]!, nz * c - nx * s], i);
  }
  return { name, parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes: { solid: m } };
};

export default {
  nodes: [node('root', walls.done()!), ...(cell.solid ? [node('boards', cell.solid)] : []), ...(cell.goods ? [node('goods', cell.goods)] : [])],
  instances: [], colliders: [], lights: [], anchors: [], triangles: 0, bounds: { min: [-12, 0, -8], max: [12, 6, 2] },
  signs: cell.signs.map((sign) => ({ ...sign, corners: sign.corners.map(place) as unknown as typeof sign.corners })),
} satisfies ModelData;
