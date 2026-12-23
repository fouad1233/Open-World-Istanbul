import type { LandmarkBuilder } from '@contracts';
import { AHIRKAPI_LIGHT, lighthouse } from '@kit/waterfront/index.ts';

/** Ahırkapı Lighthouse (1755, present tower 1857) in front of the sea walls. Origin = axis; the lens is the node `beam`. */
export default {
  build(b) {
    lighthouse(b, AHIRKAPI_LIGHT);
    b.anchor('photo.1', [9, 0, -7], 2.3);
  },
  live(ctx, site) {
    const beam = site.node('beam'), environment = ctx.services.tryGet('environment');
    // The light turns once in twelve seconds, but only in the dark.
    return { update: (dt) => { if (beam && environment && (environment.timeOfDay > 18.5 || environment.timeOfDay < 6.5)) beam.rotation.y -= (dt * Math.PI) / 6; }, dispose: () => {} };
  },
} satisfies LandmarkBuilder;
