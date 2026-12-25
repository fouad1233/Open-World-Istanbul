/** Smooth electric saloon: no grille, a long arch of a black roof that runs into the hatch, flush handles, aero wheels. */
import type { ModelBuilderApi } from '@contracts';
import { carDef, onSurface, saloonShape, tailSpoiler, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LENGTH = 4.97, fa = -LENGTH / 2 + 0.96, ra = fa + 2.96;

const shape = saloonShape({ length: LENGTH, width: 1.964, height: 1.445, wheelbase: 2.96, frontOverhang: 0.96, wheel: { radius: 0.357, width: 0.255 }, clearance: 0.14 }, {
  noseBow: 0.36, noseCorner: 0.44, tailBow: 0.2, tailCorner: 0.28, crown: 0.3, flare: [0.036, 0.045],
  cabin: { cowl: fa + 0.22, header: fa + 1.18, roofEnd: ra - 0.22, heel: ra + 0.66, heelBow: [0.18, 0.1] },
});

/** The invented sign: a V with a spark between its arms. */
function emblem(b: ModelBuilderApi, r: number): void {
  b.at({ rx: -Math.PI / 2 }, (c) => {
    c.mat('chrome').extrude([[-r, r], [-r * 0.55, r], [0, -r * 0.35], [r * 0.55, r], [r, r], [r * 0.18, -r], [-r * 0.18, -r]], 0.006);
    c.extrude([[r * 0.08, r * 1.05], [-r * 0.22, r * 0.3], [0, r * 0.32], [-r * 0.08, -r * 0.1], [r * 0.24, r * 0.55], [r * 0.02, r * 0.55]], 0.007);
  });
}

const spec: CarSpec = {
  shape,
  panels: {
    rear: 'hatch', bootSill: 0.68, bootWidth: 0.68, roof: 'black', pillar: 'black', frame: 'black', glassTrim: 'chrome', frameless: true, glassEnd: [ra + 0.2, ra - 0.3],
    cladding: ['black', 0.07], trim: '#d9d6cf',
  },
  wheels: { rim: 'aero', rimSize: 0.75, color: '#54585e', lip: 'chrome', calliper: '#b01218' },
  head: [{ shape: [[0.52, 0.675], [0.6, 0.72], [0.88, 0.755], [1.18, 0.775], [1.2, 0.735], [1.0, 0.665], [0.72, 0.645]], round: 0.022, look: 'projector', count: 1, strip: 'top', indicator: 0.18 }],
  tail: [{ shape: [[0.36, 0.865], [0.38, 0.93], [0.8, 0.945], [1.15, 0.95], [1.14, 0.885], [0.8, 0.855]], round: 0.022, look: 'led', strip: 'frame', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.27], [0.46, 0.27], [0.62, 0.41], [0.52, 0.44], [0, 0.4]], look: 'closed' },
    { shape: [[0.74, 0.32], [0.9, 0.36], [0.98, 0.52], [0.86, 0.5]], look: 'closed', frame: 'chrome', frameWidth: 0.008 },
    { shape: [[0, 0.3], [0.56, 0.3], [0.66, 0.44], [0, 0.45]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.14, 0.67]], rear: [[1.1, 0.855]] },
  mirror: 'sport', handle: 'flush', aerial: 'fin',
  plates: { front: 0.5, rear: 0.7, rearOnBoot: true, series: 'VS' },
  cabin: { look: { dash: '#d9d6cf', seat: '#e4e1da', seatMaterial: 'leather', strip: 'chrome' } },
  extra: (b, p) => {
    if (b.detail) onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.63), (c) => emblem(c, 0.05), 0.004);
  },
  bootExtra: (b, p) => {
    tailSpoiler(b, p, 'boot', 1.25, 0.11, 0.03);
    if (b.detail) onSurface(b, p.car.wall, ...p.car.wall.tail(0, 0.92), (c) => emblem(c, 0.045), 0.004);
  },
};

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'electric', horn: 'car' },
  physics: { mass: 2160, power: 500, topSpeedKmh: 250, gears: [1], redlineRpm: 19000, grip: 1.12, drift: 0.22, suspension: { hz: 1.7, damping: 0.5, travel: 0.13 }, centreOfMass: [0, 0.4, 0] },
});
