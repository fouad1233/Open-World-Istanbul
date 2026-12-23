import type { ModelBuilderApi } from '@contracts';
import { street, timberHouse } from '@kit/houses/index.ts';

/** Catalogue of the houses kit. */
export default function houses(b: ModelBuilderApi): void {
  street(b, (place) => {
    place({ x: 14 }, () => timberHouse(b, { seed: 1, overhang: 'bay', color: '#ece2cb', trim: '#8c2f33', attic: true }));
    place({ x: 4 }, () => timberHouse(b, { seed: 2, overhang: 'full', shutters: true }));
    place({ x: -6 }, () => timberHouse(b, { seed: 3, overhang: 'side', w: 6 }));
    place({ x: -16 }, () => timberHouse(b, { seed: 4, wear: 0.9, overhang: 'bay', lattice: true }));
  });
}
