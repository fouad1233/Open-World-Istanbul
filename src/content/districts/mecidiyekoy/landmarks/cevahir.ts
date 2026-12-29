import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { FACADES, shoppingMall } from '@kit/towers/index.ts';

/** Cevahir: a huge stone-clad mall with a glass roof and the giant clock. The real clock lies in the glass roof; so that it is seen
 *  from the street a second face hangs over the entrance here. Origin: middle of the footprint (w46962419), front −Z to the avenue. */
const W = 166, D = 244, H = 24;
/** The back corners give way to the ramps of the car park and to Aytekin Kotil Caddesi. */
const PLAN: readonly Vec2[] = [[83, -122], [-83, -122], [-83, 40], [-60, 50], [-55, 62], [-55, 122], [44, 122], [83, 38]];

/** A clock face of radius `r` looking to −Z, centred on the current origin; the hands turn about z. */
function face(b: ModelBuilderApi, r: number, name: string): void {
  b.at({ rx: Math.PI / 2 }, (c) => c.mat('brass').cylinder(r + 0.7, 0.6, { segments: 40 }));
  b.at({ z: -0.15, rx: Math.PI / 2 }, (c) => c.mat('stucco-white', '#f6f1e2').cylinder(r, 0.6, { segments: 40 }));
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    b.at({ x: -Math.sin(a) * r * 0.82, y: Math.cos(a) * r * 0.82, z: -0.2, rz: a }, (c) => c.mat('iron-black').box(r * (h % 3 ? 0.04 : 0.08), r * 0.18, 0.15, { y: -r * 0.09 }));
  }
  for (const [hand, len, w] of [['hour', 0.5, 0.09], ['minute', 0.76, 0.055]] as const) {
    b.node(`${name}.${hand}`, [0, 0, hand === 'hour' ? -0.3 : -0.42], (c) => c.mat('iron-black').box(r * w, r * len, 0.12, { y: -r * 0.06 }));
  }
}

export default {
  build(b) {
    shoppingMall(b, { w: W, d: D, h: H, plan: PLAN, name: '', colors: ['#c9ae8c', '#8a4f38', '#b99d7c'] });
    // The clock gable: a stone frame standing on the roof edge above the glass entrance hall, seen from the avenue.
    b.mat('travertine').box(26, 24, 4, { y: H - 1, z: -D / 2 + 3 });
    b.at(0, 34, -D / 2 + 0.4, (c) => face(c, 9, 'front'));
    b.sign('SAATİN ALTI', 16, 1.8, { y: 44.2, z: -D / 2 + 0.9, background: '#7a2e22', color: '#fff2d8', glow: 1 });
    // The glass roof with its own clock, laid flat.
    b.mat('glass-dark').dome(30, { y: H, rise: 7, segments: 24 });
    b.at({ y: H + 6.9, rx: Math.PI / 2 }, (c) => face(c, 15, 'roof'));
    b.light([0, 30, -D / 2 - 8], { color: '#ffe2b0', intensity: 200, range: 36, when: 'night' });
    b.anchor('photo.1', [0, 0, -D / 2 - 36], Math.PI).anchor('door.main', [0, 0, -D / 2 - 5]);
  },
  live(ctx, site) {
    const env = ctx.services.tryGet('environment');
    const hands = ['front', 'roof'].map((n) => ({ hour: site.node(`${n}.hour`), minute: site.node(`${n}.minute`) }));
    return {
      update: () => {
        if (!env) return;
        const t = env.timeOfDay;
        for (const { hour, minute } of hands) {
          if (hour) hour.rotation.z = ((t % 12) / 12) * Math.PI * 2;
          if (minute) minute.rotation.z = (t % 1) * Math.PI * 2;
        }
      },
      dispose: () => {},
    };
  },
} satisfies LandmarkBuilder;
