/** Double-cab 4x4 pickup: tall nose with a big framed grille, black arches, side steps and a sports bar in the bed. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carDef, lettering, mudFlaps, onSurface, pickupShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const shape = pickupShape({ length: 5.32, width: 1.855, height: 1.82, wheelbase: 3.085, frontOverhang: 0.98, wheel: { radius: 0.39, width: 0.265 }, clearance: 0.33 }, {
  cabEnd: 0.4, flare: [0.045, 0.045], archGap: 0.075,
});

/** Chromed bar behind the cab with its braces down to the rails of the bed and two lamps on top. */
function sportsBar(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const z = shape.cabin.heel + 0.3, x = shape.width / 2 - 0.14, foot = p.car.deck.height(x, z), top = 1.72;
  const bar: Vec3[] = [[-x, foot - 0.04, z], [-x + 0.06, top - 0.09, z + 0.03], [-x + 0.18, top, z + 0.04], [x - 0.18, top, z + 0.04], [x - 0.06, top - 0.09, z + 0.03], [x, foot - 0.04, z]];
  b.mat('metal-painted', '#17181a').ao(1).tube(bar, 0.04, { segments: b.lod === 0 ? 6 : 4 });
  b.mirrorX((c) => {
    c.mat('metal-painted', '#17181a').tube([[x - 0.07, top - 0.13, z + 0.04], [x - 0.01, p.car.deck.height(x, z + 0.55) - 0.02, z + 0.55]], 0.028, { segments: c.lod === 0 ? 4 : 3 });
    if (!c.detail) return;
    c.mat('plastic', '#1b1c1e').box(0.19, 0.1, 0.09, { x: 0.3, y: top + 0.04, z: z + 0.04, bevel: 0.025 });
    c.mat('glass', '#e8edf2').box(0.15, 0.07, 0.008, { x: 0.3, y: top + 0.055, z: z - 0.008 });
  });
}

/** Side steps between the wheels and the rails on top of the bed walls. */
function steps(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const z0 = shape.frontAxle + shape.wheel.radius + 0.14, z1 = shape.rearAxle - shape.wheel.radius - 0.14, x = shape.width / 2 - 0.02;
  b.mirrorX((c) => {
    c.mat('metal-painted', '#1b1c1e').ao(1).tube([[x - 0.1, 0.38, z0], [x + 0.03, 0.33, z0 + 0.12], [x + 0.03, 0.33, z1 - 0.12], [x - 0.1, 0.38, z1]], 0.045, { segments: c.lod === 0 ? 6 : 4 });
    if (!c.detail) return;
    c.mat('rubber').box(0.09, 0.015, z1 - z0 - 0.4, { x: x + 0.035, y: 0.368, z: (z0 + z1) / 2 });
    const rail = [shape.cabin.heel + 0.45, shape.length / 2 - 0.18].map((z): Vec3 => [x - 0.06, p.car.deck.height(x, z) + 0.07, z]);
    c.mat('steel').tube([[rail[0]![0], rail[0]![1] - 0.08, rail[0]![2]], rail[0]!, rail[1]!, [rail[1]![0], rail[1]![1] - 0.08, rail[1]![2]]], 0.018, { segments: 4 });
  });
}

/** Tailgate handle and the model name pressed across it, plus the step under the tail. */
function tail(b: ModelBuilderApi, p: Panels): void {
  const { wall } = p.car;
  if (b.lod < 2) b.mat('metal-painted', '#1b1c1e').ao(1).box(1.5, 0.09, 0.14, { y: 0.45, z: shape.length / 2 - 0.035, bevel: 0.025 });
  if (!b.detail) return;
  onSurface(b, wall, ...wall.tail(0, 1.02), (c) => c.mat('plastic', '#141517').box(0.17, 0.055, 0.025, { y: -0.028, bevel: 0.008 }));
  onSurface(b, wall, ...wall.tail(0, 0.82), (c) => c.at({ y: -0.045, z: -0.008, ry: 0 }, (d) => lettering(d.mat('plastic', '#17181a'), 'BOZKIR', 0.085, { align: 'centre', weight: 0.2 })), 0.006);
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'bed', bootSill: 0.62, archTrim: ['black', 0.11], cladding: ['black', 0.09], trim: '#3a3b3e', pillars: [0.09, 0.14] },
  wheels: { rim: 'five', rimSize: 0.66, color: '#b7bbc0' },
  head: [{ shape: [[0.55, 0.93], [0.57, 1.02], [0.82, 1.045], [1.08, 1.05], [1.1, 0.99], [0.95, 0.91], [0.7, 0.9]], round: 0.022, look: 'projector', count: 1, strip: 'top', indicator: 0.18 }],
  tail: [{ shape: [[0.73, 0.72], [0.73, 1.1], [0.95, 1.1], [0.95, 0.72]], round: 0.03, look: 'slats', count: 3, indicator: 0.25, reverse: 0.2, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.72], [0.4, 0.72], [0.5, 0.88], [0.45, 1.01], [0, 1.02]], look: 'slats', count: 4, barTint: '#2c2f33', frame: 'chrome', frameWidth: 0.028 },
    { shape: [[0, 0.44], [0.46, 0.44], [0.58, 0.62], [0, 0.64]], look: 'slats', count: 3 },
    { shape: [[0.68, 0.48], [0.88, 0.5], [0.9, 0.62], [0.72, 0.64]], look: 'closed', frame: 'chrome', frameWidth: 0.008 },
  ],
  seams: { front: [[1.1, 0.95]], rear: [[0.95, 0.72]] },
  badge: { shape: 'oval', front: 0.9, size: 0.055, color: '#7c1216' },
  mirror: 'van', mirrorPaint: 'black', handle: 'bar', aerial: 'whip',
  plates: { front: 0.66, rear: 0.62 },
  exhaust: { x: -0.55, y: 0.4, r: 0.04 },
  cabin: { look: { dash: '#2b2d30', seat: '#3a332c' } },
  extra: (b, p) => {
    sportsBar(b, p);
    steps(b, p);
    tail(b, p);
    mudFlaps(b, p);
    // Skid plate under the front bumper.
    if (b.lod < 2) b.mat('steel', '#9ea3a8').ao(0.9).box(0.95, 0.04, 0.3, { y: 0.36, z: -shape.length / 2 + 0.2, bevel: 0.012 });
  },
};

export default carDef(manifest, spec, { drive: 'all', sound: { engine: 'diesel', horn: 'car' }, physics: { mass: 2100, power: 110, topSpeedKmh: 175 } });
