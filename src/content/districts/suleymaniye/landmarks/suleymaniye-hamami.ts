import type { LandmarkBuilder } from '@contracts';
import { hammam } from '@kit/ottoman/index.ts';

/** Bath of the complex (Dökmeciler Hamamı, 1557) on the lane of the metal casters. Origin: middle of the plan; −Z looks to the entrance (south). */
export default {
  build(b) {
    b.mat('ashlar-rough', '#a99c82').box(15.6, 4, 34.4, { y: -4, skip: 'tb' });
    hammam(b, { width: 15 });
    // The finial of the great dome, which the kit leaves out on the horizon.
    if (b.lod === 2) b.mat('gold').cone(0.25, 3, { y: 14, z: -9.6, segments: 3 });
    b.sign('SÜLEYMANİYE HAMAMI', 3.6, 0.5, { y: 6.3, z: -18.3, background: '#24443c', color: '#f1e3bf', glow: 0.6 });
    b.light([0, 3.4, -20], { color: '#ffd9a0', intensity: 140, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;
