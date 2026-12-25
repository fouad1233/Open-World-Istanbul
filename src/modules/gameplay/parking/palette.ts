import type { VehicleManifest, Weighted } from '@contracts';

/** Kinds of car that stand about in one part of town: few enough to be drawn together. */
const MOST = 12;

export type Palette = ReadonlyArray<{ car: VehicleManifest; upTo: number }>;

/** What people park at the kerb. `local` = weights of the district by id or class, `wealth` = 1 where the rich live. */
export function makePalette(catalogue: Iterable<VehicleManifest>, local: Weighted | undefined, wealth: number): Palette {
  const list: Array<{ car: VehicleManifest; w: number }> = [];
  for (const car of catalogue) {
    if (!car.traffic || (car.kind !== 'car' && car.kind !== 'bike') || car.dimensions.length > 5.8 || car.class === 'minibus' || car.class === 'police' || car.class === 'emergency') continue;
    let w = car.traffic * (car.class === 'taxi' ? 0.08 : car.kind === 'bike' ? 0.25 : 1) * (local?.[car.id] ?? local?.[car.class] ?? 1);
    if (car.price > 4_000_000) w *= 0.3 + wealth * 12;
    list.push({ car, w });
  }
  list.sort((a, b) => b.w - a.w);
  const best = list.slice(0, MOST), sum = best.reduce((s, c) => s + c.w, 0) || 1;
  let at = 0;
  return best.map(({ car, w }) => ({ car, upTo: (at += w / sum) }));
}

export function choose(palette: Palette, dice: number, room: number): VehicleManifest | null {
  const i = palette.findIndex((p) => dice <= p.upTo + 1e-9);
  for (let k = 0; k < palette.length; k++) {
    const { car } = palette[(Math.max(i, 0) + k) % palette.length];
    if (car.dimensions.length <= room) return car;
  }
  return null;
}
