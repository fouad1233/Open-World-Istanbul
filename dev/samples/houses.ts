import type { ModelBuilderApi } from '@contracts';
import * as kit from '@kit/houses/index.ts';

type Item = readonly [width: number, draw: () => void];

/** Things side by side from left to right, centred. */
function shelf(b: ModelBuilderApi, gap: number, items: readonly Item[]): void {
  kit.street(b, (place) => {
    let x = (items.reduce((a, [w]) => a + w + gap, -gap)) / 2;
    for (const [w, draw] of items) {
      place({ x: x - w / 2 }, draw);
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

/** Catalogue of the whole houses kit, one row per theme. */
export default function houses(b: ModelBuilderApi): void {
  yalis(b);
  b.at(0, 0, 40, () => timber(b));
}
