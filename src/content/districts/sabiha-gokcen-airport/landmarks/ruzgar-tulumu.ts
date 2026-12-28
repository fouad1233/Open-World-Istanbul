/** Wind sock beside the touchdown zone of runway 06L. */
import type { LandmarkBuilder } from '@contracts';
import { windsock } from '@kit/station/index.ts';

export default { build: (b) => windsock(b, { h: 6 }) } satisfies LandmarkBuilder;
