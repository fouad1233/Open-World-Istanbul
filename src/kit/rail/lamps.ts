import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { RailShell, Side } from './shell.ts';
import { sheet } from './sheet.ts';

type B = ModelBuilderApi;

export interface LampGroup {
  /** Middle of the group: metres beside the middle of the face, height. */
  at: Vec2;
  /** Width and height of the housing. */
  size: Vec2;
  /** From the middle of the car outwards. */
  lamps?: ReadonlyArray<'head' | 'tail' | 'indicator' | 'white'>;
  /** Thin light line above. */
  brow?: boolean;
  round?: number;
}

/** Lamp units in both cheeks of a cab end, set into the skin. */
export function cabLamps(b: B, shell: RailShell, end: 'front' | 'rear', o: LampGroup): void {
  const { at, size, lamps = ['tail', 'head'], round = 0.05 } = o, dir = end === 'front' ? 1 : -1;
  for (const side of [1, -1] as Side[]) {
    const c = shell.atX(at[0], end), u: Vec2 = [c - size[0] / 2, c + size[0] / 2], y: Vec2 = [at[1] - size[1] / 2, at[1] + size[1] / 2];
    if (b.lod > 0) {
      sheet(b, shell, side, { u, y, paint: 'headlight', inset: -0.015 });
      continue;
    }
    sheet(b, shell, side, { u, y, paint: '#0e0f11', holes: [], inset: -0.004 });
    const n = lamps.length, step = size[0] / n, r = Math.min(step, size[1]) * 0.42;
    lamps.forEach((kind, i) => shell.on(b, c - dir * (i - (n - 1) / 2) * -step, at[1] - (o.brow ? size[1] * 0.08 : 0), side, (m) => {
      const mat = kind === 'head' || kind === 'white' ? 'headlight' : kind === 'tail' ? 'taillight' : 'indicator';
      m.at({ rx: -Math.PI / 2 }, (l) => l.mat('chrome').lathe([[r, 0], [r * 1.04, 0.012], [r * 0.9, 0.014], [r * 0.78, 0.004]], { segments: 20 }).mat(mat).cylinder(r * 0.82, 0.008, { segments: 20 }));
    }));
    if (o.brow) sheet(b, shell, side, { u: [u[0] + 0.01, u[1] - 0.01], y: [y[1] - size[1] * 0.14, y[1] - size[1] * 0.04], paint: 'led-white', inset: -0.008 });
    if (round > 0 && b.detail && end === 'front') shell.on(b, c, at[1], side, (m) => m.light([0, 0, -0.3], { color: '#f2f6ff', intensity: 120, range: 30, when: 'night', direction: [0, -0.12, -1], angle: 0.6 }));
  }
}

/** One round headlamp in a bezel, looking to -Z, its middle at the origin. */
export function roundLamp(b: B, r = 0.14, o: { bezel?: string; lit?: 'headlight' | 'lamp' | 'taillight'; depth?: number } = {}): void {
  const { depth = 0.12 } = o;
  if (b.lod === 2) return;
  b.at({ rx: -Math.PI / 2 }, (m) => {
    m.mat(o.bezel ?? 'brass').lathe([[0, -depth], [r * 0.55, -depth], [r * 0.95, -depth * 0.35], [r * 1.04, 0.01], [r * 1.08, 0.02], [r * 0.93, 0.028], [r * 0.9, 0.012]], { segments: 22 });
    m.mat(o.lit ?? 'headlight').lathe([[r * 0.92, 0.012], [r * 0.6, 0.03], [0, 0.038]], { segments: 22 });
  });
}

/** Windscreen wiper on a face; its spindle at the origin, looking to -Z, lying at an angle (0 = upright, + = to the right). */
export function railWiper(b: B, long = 0.7, angle = 1.2): void {
  if (!b.detail) return;
  b.at({ rz: angle }, (m) => m.mat('iron-black').cylinder(0.02, 0.02).box(0.016, long * 0.8, 0.014, { z: -0.03 }).box(0.024, long * 0.85, 0.018, { y: long * 0.3, z: -0.018 }));
}

/** Rear-view camera or mirror on an arm at the right cab corner; draw in `mirrorX` for both sides. */
export function railMirror(b: B, h = 0.32): void {
  if (!b.detail) return;
  b.mat('plastic', '#17181a').tube([[0, 0, 0], [0.16, 0.05, -0.12]], 0.014, { segments: 6 }).box(0.13, h, 0.06, { x: 0.18, y: -h * 0.55, z: -0.13, round: 0.025 }).mat('chrome').box(0.11, h - 0.04, 0.004, { x: 0.18, y: -h * 0.55 + 0.02, z: -0.1 });
}
