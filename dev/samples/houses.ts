import type { ModelBuilderApi } from '@contracts';
import * as kit from '@kit/houses/index.ts';

type Item = readonly [width: number, draw: () => void];

/** Things side by side from left to right, centred. */
function shelf(b: ModelBuilderApi, gap: number, items: readonly Item[]): void {
  kit.street(b, () => {
    let x = (items.reduce((a, [w]) => a + w + gap, -gap)) / 2;
    for (const [w, draw] of items) {
      b.at(x - w / 2, 0, 0, draw);
      x -= w + gap;
    }
  });
}

export function timber(b: ModelBuilderApi): void {
  shelf(b, 3, [
    [7, () => kit.timberHouse(b, { seed: 1, overhang: 'bay', color: '#ece2cb', trim: '#8c2f33', attic: true, base: 'timber' })],
    [7, () => kit.timberHouse(b, { seed: 2, overhang: 'full', shutters: true })],
    [6, () => kit.timberHouse(b, { seed: 3, overhang: 'side', w: 6 })],
    [7, () => kit.timberHouse(b, { seed: 4, wear: 0.9, overhang: 'bay', lattice: true })],
  ]);
}

export function mansion(b: ModelBuilderApi): void {
  shelf(b, 8, [
    [15, () => kit.woodenMansion(b, { seed: 1 })],
    [12, () => kit.woodenMansion(b, { seed: 3, turret: 'none', color: '#c8b48a', joinery: '#6b3a2c', w: 12 })],
  ]);
}

export function yalis(b: ModelBuilderApi): void {
  shelf(b, 16, [
    [24, () => kit.yali(b, { seed: 1, color: '#8f3b2d', garden: [9, 9] })],
    [18, () => kit.yali(b, { seed: 2, w: 18, color: '#f1ece1', floors: 3, boathouse: 1, terrace: 0 })],
  ]);
}

export function rows(b: ModelBuilderApi): void {
  shelf(b, 0, [[40, () => kit.rowHouses(b, { n: 8, seed: 5, shops: 0.25 })]]);
}

export function beyoglu(b: ModelBuilderApi): void {
  shelf(b, 5, [
    [13, () => kit.beyogluApartment(b, { seed: 1, style: 'nouveau', corner: 'left', w: 13 })],
    [12, () => kit.beyogluApartment(b, { seed: 2, style: 'neoclassic', caryatids: true })],
    [14, () => kit.passage(b, { seed: 3 })],
    [8, () => kit.galataHouse(b, { seed: 4, masonry: 'banded', roof: 'terrace' })],
    [14, () => kit.sixtiesBlock(b, { seed: 5, roof: 'flat' })],
  ]);
}

/** Facade elements, each on its own piece of wall, and below them the free-standing parts. */
export function elements(b: ModelBuilderApi): void {
  const wall = (w: number, h: number, openings: kit.Opening[], mat = 'plaster', color = '#d9c39a'): void => kit.facade(b, { w, h, mat, color, openings, seed: 3 });
  const win = (o: Partial<kit.WindowOptions>, mat?: string, color?: string): Item => [2.4, () => wall(2.4, 3.4, [{ x: 0, y: 0.8, window: { w: 1, h: 1.8, ...o } }], mat, color)];
  const leaf = (o: Partial<kit.DoorOptions>): Item => [2.6, () => wall(2.6, 3.9, [{ x: 0, y: 0, door: { w: 1.4, h: 2.8, ...o } }], 'plaster', '#c9b79a')];
  shelf(b, 0.3, [
    win({}), win({ trim: 'hood', shutters: 'louver' }, 'wood-painted', '#c3d3c4'), win({ lattice: true }, 'wood-weathered', '#8b7a67'), win({ trim: 'pediment', bars: 'cross' }),
    win({ trim: 'keystone', shape: 'segmental', shutters: 'iron' }, 'ashlar-rough', '#b3a68b'), win({ trim: 'keystone', shape: 'segmental', shutters: 'iron-closed' }, 'ashlar-rough', '#b3a68b'), win({ grille: 'belly', trim: 'board' }), win({ flowers: true, shape: 'round', bars: 'casement' }), win({ w: 1.7, h: 1.4, bars: 'modern', trim: 'sill', shutters: 'roller' }, 'plaster', '#dcd7cb'),
  ]);
  b.at(0, 0, -7, () => shelf(b, 0.3, [
    leaf({ lamp: true }), leaf({ style: 'iron-glass', trim: 'stone', shape: 'round', color: '#23262a' }), leaf({ style: 'iron', trim: 'stone', shape: 'round', color: '#5d4336' }), leaf({ style: 'metal', trim: 'none' }), leaf({ style: 'plank', trim: 'board' }),
    [3.6, () => { wall(3.6, 3.4, [{ x: 0, y: 0, hole: { w: 3, h: 2.95 } }]); kit.shopfront(b, { w: 3, h: 3, sign: 'KÖŞE BAKKAL', goods: 'grocery', awning: '#a8322a', seed: 2 }); }],
    [2.4, () => { wall(2.4, 3.8, []); b.at(0, 3, 0, () => kit.glassCanopy(b, { w: 2.2 })); }],
  ]));
  b.at(0, 0, -14, () => shelf(b, 0.8, [
    ...(['scroll', 'belly', 'bars', 'balusters', 'parapet', 'modern'] as const).map((railing): Item => [2.6, () => { wall(2.6, 3, []); b.at(0, 1.3, 0, () => kit.balcony(b, { w: 2.2, railing })); }]),
    [3, () => { wall(3, 5.4, []); b.at(0, 1.6, 0, () => kit.bay(b, { w: 2.4, color: '#c3d3c4', roof: 'tile', seed: 1 })); }],
    [3, () => { wall(3, 5.4, []); b.at(0, 1.6, 0, () => kit.bay(b, { w: 2.6, shape: 'chamfer', mat: 'plaster', color: '#c8624c', brackets: 'corbel', boards: false, roof: 'lead', seed: 2 })); }],
    [3, () => { wall(3, 5.4, []); b.at(0, 1.6, 0, () => kit.bay(b, { w: 2.6, depth: 1.1, shape: 'round', mat: 'plaster', color: '#dcd3c1', brackets: 'corbel', boards: false, roof: 'dome', seed: 3 })); }],
  ]));
  b.at(0, 0, -21, () => shelf(b, 0.6, [
    ...(['plain', 'dentil', 'modillion', 'saw'] as const).map((style): Item => [2.4, () => { wall(2.4, 3, [], style === 'saw' ? 'brick-old' : 'plaster', style === 'saw' ? '#94604a' : undefined); b.at(0, 2.5, 0, () => kit.cornice(b, { w: 2.4, style, mat: style === 'saw' ? 'brick-old' : undefined })); }]),
    [2.4, () => { wall(2.4, 3.4, []); for (const x of [0.8, -0.8]) b.at(x, 0, 0, () => kit.pilaster(b, { h: 3.2, fluted: x > 0 })); b.at(0, 2.2, 0, () => kit.garland(b, { w: 0.9 })); b.at(0, 1.2, 0, () => kit.medallion(b)); }],
    [1.6, () => { wall(1.6, 3.4, []); kit.caryatid(b, { h: 3 }); }],
    [2.6, () => { wall(2.6, 3.4, [], 'limestone'); kit.rustication(b, { w: 2.6, h: 3.4 }); }],
    [2.6, () => { wall(2.6, 3.4, [], 'brick', '#a8604a'); kit.quoins(b, { w: 2.6, h: 3.4 }); }],
    [3.4, () => { wall(3.4, 2.6, [], 'wood-painted', '#ece2cb'); (['curved', 'scroll', 'straight'] as const).forEach((kind, i) => b.at(1 - i, 2.5, 0, () => kit.curvedBracket(b, { out: 0.9, kind }))); }],
  ]));
}

export function garden(b: ModelBuilderApi): void {
  shelf(b, 1.2, [
    [4, () => kit.gardenWall(b, { length: 4, style: 'rubble', tiled: true, ivy: true, seed: 1 })],
    [2.6, () => kit.gardenGate(b)],
    [4, () => kit.gardenWall(b, { length: 4, style: 'iron' })],
    [2.6, () => kit.gardenGate(b, { style: 'iron', arched: false })],
    [3, () => kit.gardenWall(b, { length: 3, style: 'timber', h: 1.8 })],
    [5.4, () => kit.archedGate(b, { name: 'KURŞUNLU HAN' })],
  ]);
  b.at(0, 0, -7, () => shelf(b, 1.2, [
    [4.6, () => kit.pergola(b, { w: 4, d: 3, seed: 1 })],
    [4.6, () => kit.pergola(b, { w: 4, d: 3, plant: 'vine', seed: 2 })],
    [2.4, () => kit.well(b)],
    [1.6, () => kit.gardenFountain(b)],
    [3, () => { kit.facade(b, { w: 3, h: 3.6, mat: 'plaster', color: '#efe6d6' }); kit.climber(b, { w: 2.8, h: 3.4, bloom: '#c2347f', seed: 4 }); }],
    [5, () => kit.roofTerrace(b, { w: 5, d: 4, parasol: '#e8dcc0', seed: 3 })],
  ]));
  b.at(0, 0, -13, () => shelf(b, 1, [
    [1, () => kit.chimney(b)], [1, () => kit.satelliteDish(b)], [1.3, () => kit.waterTank(b)], [2.2, () => kit.solarHeater(b)], [1, () => b.at(0, 0.6, 0, () => kit.airConditioner(b))],
    [2, () => kit.teaTable(b)], [0.6, () => kit.flowerPot(b, { flower: '#c8322e' })], [5, () => kit.laundryLine(b, { from: [2.4, 2, 0], to: [-2.4, 2, 0], seed: 6 })],
    [2, () => kit.cornerDome(b, { r: 0.9 })], [2, () => kit.cornerDome(b, { r: 0.8, shape: 'onion' })], [2, () => kit.cornerDome(b, { r: 0.8, shape: 'spire', rise: 2.4 })],
  ]));
}

/** Catalogue of the whole houses kit: small parts in front, houses behind them. `--export timber|mansion|yalis|rows|beyoglu|elements|garden` shows one group. */
export default function houses(b: ModelBuilderApi): void {
  garden(b);
  b.at(0, 0, 28, () => elements(b));
  b.at(0, 0, 44, () => rows(b));
  b.at(0, 0, 66, () => timber(b));
  b.at(0, 0, 92, () => mansion(b));
  b.at(0, 0, 122, () => beyoglu(b));
  b.at(0, 2.5, 176, () => yalis(b));
}
