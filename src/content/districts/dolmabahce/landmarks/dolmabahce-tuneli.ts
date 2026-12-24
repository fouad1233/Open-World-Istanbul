import type { LandmarkBuilder } from '@contracts';
import { tunnelPortal } from '@kit/bridges/index.ts';

/** South portal of the Bomonti-Dolmabahçe Tunnel. Origin: between the two tubes on the road; -Z looks out to the valley (143 degrees). */
export default { build: (b) => tunnelPortal(b, { tubes: 2, w: 9.5, h: 6.4, gap: 4.6, style: 'concrete', name: 'DOLMABAHÇE TÜNELİ', depth: 24, signals: ['green', 'red'] }) } satisfies LandmarkBuilder;
