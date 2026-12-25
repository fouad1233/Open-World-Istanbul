import type { LandmarkBuilder } from '@contracts';
import { honorificColumn } from '@kit/fortress/index.ts';

/** Column of the Goths (3rd or 4th century): single shaft of Proconnesian marble with a Corinthian capital, 18.5 m with its steps. Origin = axis. */
export default {
  build(b) {
    honorificColumn(b, { kind: 'goths', h: 18.5 });
    b.light([4, 0.4, 4], { color: '#ffd9a3', intensity: 260, range: 24, when: 'night', direction: [-0.35, 0.87, -0.35], angle: 0.5 });
    b.anchor('photo.1', [0, 0, -14], Math.PI);
  },
} satisfies LandmarkBuilder;
