import type { ModelBuilderApi, OpeningSpec, Vec2 } from '@contracts';
import { bar, face, outlineOf, pane, plate, rim, rod, slab } from './shapes.ts';
import { shade } from './palette.ts';
import { arc } from './windows.ts';

export interface DoorOptions {
  /** Whole opening, fanlight included. */
  w: number;
  h: number;
  shape?: OpeningSpec['shape'];
  /** `panel` carved timber leaves, `iron-glass` wrought iron over glass (Beyoğlu), `iron` plate door of a han, `metal` aluminium and glass, `plank` boards. */
  style?: 'panel' | 'iron-glass' | 'iron' | 'metal' | 'plank';
  color?: string;
  trim?: 'none' | 'board' | 'stone';
  trimColor?: string;
  /** Lantern above the door with a real light at night. */
  lamp?: boolean;
  /** Steps in front of the door. Set the opening that much higher. */
  steps?: number;
  /** Iron handrails along the steps. */
  rail?: boolean;
  /** Name of an anchor in front of the door, such as `door.main`. */
  anchor?: string;
}

const RISE = 0.17;
const RUN = 0.29;
const DEPTH = 0.2;

/** Height of the threshold above the street for a number of steps. */
export function stepsHeight(steps: number): number {
  return steps * RISE;
}

function panels(b: ModelBuilderApi, x: number, w: number, h: number, z: number, color: string): void {
  b.mat('white', color);
  face(b, x, 0, z, w, h);
  const rows = [[0.08, 0.2], [0.33, 0.2], [0.58, 0.36]] as const;
  for (const [y, hh] of rows) {
    const pw = w - 0.2, ph = hh * h;
    b.mat('white', shade(color, 0.7));
    face(b, x, y * h, z - 0.004, pw + 0.05, ph + 0.05);
    b.mat('white', shade(color, 1.08)).box(pw - 0.05, ph - 0.05, 0.05, { x, y: y * h + 0.05, z: z - 0.01, skip: 'k', bevel: 0.022 });
  }
}

function leaves(b: ModelBuilderApi, o: DoorOptions, h: number): void {
  const { w } = o;
  const color = o.color ?? '#5c2b26';
  const z = DEPTH;
  switch (o.style ?? 'panel') {
    case 'panel': {
      const n = w > 1.05 ? 2 : 1;
      for (let i = 0; i < n; i++) panels(b, ((i + 0.5) / n - 0.5) * w, w / n, h, z, color);
      if (n === 2) bar(b, 0, 0, z - 0.03, 0.07, h, 0.05, 'ktb');
      b.mat('brass').sphere(0.04, { x: n === 2 ? 0.12 : w * 0.36, y: 1, z: z - 0.06, segments: 6 });
      break;
    }
    case 'iron-glass': {
      b.mat('window', '#5b5345');
      face(b, 0, 0, z, w, h);
      b.mat('iron-black', color);
      face(b, 0, 0, z - 0.02, w, h * 0.24);
      for (const x of [-w / 2 + 0.04, 0, w / 2 - 0.04]) bar(b, x, 0, z - 0.03, 0.08, h, 0.05, 'ktb');
      for (const y of [h * 0.24, h - 0.06]) bar(b, 0, y, z - 0.03, w, 0.06, 0.05, 'klr');
      // Whiplash scrolls: the signature of the art nouveau doors.
      for (const s of [1, -1]) {
        const cx = (s * w) / 4, r = w * 0.17;
        rod(b, [...arc(cx, h * 0.42, r, -Math.PI / 2, Math.PI * 1.1, 10), ...arc(cx, h * 0.72, r * 0.8, -Math.PI * 0.6, Math.PI * 0.9, 9)].map(([x, y]) => [x, y, z - 0.03] as const), 0.013, 3);
        for (const k of [-1, 1]) bar(b, cx + k * r * 1.15, h * 0.24, z - 0.02, 0.018, h * 0.7, 0.018, 'ktb');
      }
      b.mat('brass').box(0.05, 0.5, 0.05, { x: 0.12, y: 0.9, z: z - 0.08 });
      break;
    }
    case 'iron':
      b.mat('rust', color);
      face(b, 0, 0, z, w, h);
      for (const y of [0.12, 0.38, 0.64, 0.88]) bar(b, 0, h * y, z - 0.015, w, 0.08, 0.03, 'klr');
      for (const x of [-w / 2 + 0.05, -0.05, 0.05, w / 2 - 0.05]) bar(b, x, 0, z - 0.02, 0.07, h, 0.02, 'ktb');
      for (const y of [0.16, 0.42, 0.68, 0.92]) for (const x of [-0.36, -0.2, 0.2, 0.36]) b.box(0.035, 0.035, 0.02, { x: x * w, y: h * y - 0.02, z: z - 0.035, skip: 'k' });
      break;
    case 'metal':
      b.mat('window', '#6f6a5c');
      face(b, 0, 0, z, w, h);
      b.mat('steel', color);
      face(b, 0, 0, z - 0.02, w, 0.35);
      for (const x of [-w / 2 + 0.04, w * 0.1, w / 2 - 0.04]) bar(b, x, 0, z - 0.03, 0.08, h, 0.06, 'ktb');
      for (const y of [0.35, h - 0.08]) bar(b, 0, y, z - 0.03, w, 0.08, 0.06, 'klr');
      b.mat('chrome').box(0.04, 0.6, 0.05, { x: w * 0.02, y: 0.85, z: z - 0.09 });
      break;
    case 'plank': {
      const n = Math.max(3, Math.round(w / 0.16));
      for (let i = 0; i < n; i++) {
        b.mat('wood-dark', shade(color, 0.85 + ((i * 7) % 5) * 0.07));
        bar(b, ((i + 0.5) / n - 0.5) * w, 0, z - 0.01, w / n - 0.012, h, 0.03, 'ktb');
      }
      b.mat('iron-black');
      for (const y of [0.18, 0.78]) bar(b, 0, h * y, z - 0.03, w * 0.94, 0.06, 0.02, 'klr');
      break;
    }
  }
}

function fanlight(b: ModelBuilderApi, o: DoorOptions, spring: number): void {
  const { w, h } = o;
  b.mat('white', shade(o.color ?? '#5c2b26', 0.9));
  bar(b, 0, spring - 0.05, DEPTH - 0.05, w, 0.1, 0.1, 'klr');
  if (o.shape === 'round') {
    b.mat('iron-black');
    for (let i = 1; i < 6; i++) {
      const a = (i * Math.PI) / 6;
      rod(b, [[0, spring, DEPTH - 0.03], [Math.cos(a) * w * 0.48, spring + Math.sin(a) * w * 0.48, DEPTH - 0.03]], 0.012, 3);
    }
    rod(b, arc(0, spring, w * 0.2, 0, Math.PI, 8).map(([x, y]) => [x, y, DEPTH - 0.035] as const), 0.012, 3);
  } else for (let x = -w / 2 + w / 4; x < w / 2 - 0.05; x += w / 4) bar(b, x, spring, DEPTH - 0.02, 0.035, h - spring, 0.04, 'ktb');
}

/** Lantern on an iron arm; shines at night. */
export function wallLantern(b: ModelBuilderApi, o: { intensity?: number } = {}): void {
  b.light([0, -0.1, -0.5], { color: '#ffcf8a', intensity: o.intensity ?? 22, range: 9 });
  if (!b.detail) return;
  b.mat('iron-black');
  rod(b, [[0, 0.02, 0], [0, 0.2, -0.12], [0, 0.22, -0.32], [0, 0.12, -0.38]], 0.014);
  b.box(0.1, 0.24, 0.03, { y: -0.08, z: -0.015 });
  b.mat('lamp').cylinder(0.07, 0.22, { y: -0.16, z: -0.38, top: 0.1, segments: 6, flat: true });
  b.mat('iron-black').cone(0.15, 0.1, { y: 0.06, z: -0.38, segments: 6 }).cylinder(0.08, 0.03, { y: -0.19, z: -0.38, segments: 6 });
}

/** Door in its case: leaves, fanlight, surround, steps, lantern. Origin in the middle of the threshold, on the wall face. */
export function door(b: ModelBuilderApi, o: DoorOptions): void {
  const { w, h } = o;
  if (o.style === 'metal') o = { color: '#a9a698', ...o };
  if (o.anchor) b.anchor(o.anchor, [0, 0, -0.6]);
  const steps = o.steps ?? 0;
  if (steps > 0) {
    const run = RUN * (steps - 1) + 0.75;
    b.mat('marble-grey');
    if (b.lod < 2) b.at({ y: -steps * RISE, z: -run }, () => {
      b.solid(() => b.stairs(w + 0.5, RISE, RUN, steps));
      if (steps > 0) b.box(w + 0.5, steps * RISE, 0.75 - RUN + 0.02, { z: RUN * steps + (0.75 - RUN) / 2, skip: 'bfk' }).collideBox(w + 0.5, steps * RISE, 0.75 - RUN, { z: RUN * steps + (0.75 - RUN) / 2 });
    });
    if (o.rail && b.detail) {
      b.mat('iron-black');
      for (const s of [1, -1]) {
        const x = s * (w / 2 + 0.2), y0 = -steps * RISE;
        rod(b, [[x, y0, -run + 0.05], [x, y0 + 1.05, -run + 0.05], [x, 0.95, -0.6], [x, 0.95, 0]], 0.018);
        for (let i = 1; i < steps; i++) rod(b, [[x, y0 + i * RISE, -run + i * RUN + 0.1], [x, y0 + i * RISE + 0.92, -run + i * RUN + 0.1]], 0.009, 3);
      }
    }
  }
  if (b.lod === 2) return;
  const rounded = o.shape === 'round' || o.shape === 'pointed';
  const spring = o.style === 'iron' ? h : rounded ? h - w / 2 : h > 2.5 ? Math.max(2.1, h * 0.78) : h;
  if (b.lod === 1) {
    b.mat('white', o.color ?? '#5c2b26');
    return face(b, 0, 0, -0.07, w, h);
  }
  b.mat('window', '#a88f68');
  pane(b, outlineOf(w, h, o.shape), DEPTH + 0.01);
  if (o.style === 'iron') {
    b.mat('rust', o.color ?? '#5a4a40');
    pane(b, outlineOf(w, h, o.shape), DEPTH - 0.002);
    leaves(b, o, rounded ? h - w / 2 : h);
  } else leaves(b, o, spring);
  if (spring < h - 0.2 && o.style !== 'iron') fanlight(b, o, spring);
  if ((o.trim ?? 'board') !== 'none') {
    const stone = o.trim === 'stone';
    b.mat(stone ? 'limestone-pale' : 'white', o.trimColor ?? (stone ? '#ddd4c0' : '#f3efe6'));
    const g = stone ? 0.24 : 0.14;
    rim(b, outlineOf(w, h, o.shape), g, stone ? -0.08 : -0.045, 0, true);
    if (stone) {
      slab(b, [[-0.12, h - 0.03], [0.12, h - 0.03], [0.18, h + 0.4], [-0.18, h + 0.4]], -0.14, 0.14);
      if (rounded) for (const s of [1, -1]) bar(b, s * (w / 2 + g / 2), h - w / 2 - 0.1, -0.06, g + 0.06, 0.12, 0.12);
    } else {
      bar(b, 0, h + g, -0.05, w + g * 2 + 0.1, 0.1, 0.1);
      bar(b, 0, h + g + 0.1, -0.11, w + g * 2 + 0.3, 0.06, 0.22);
    }
  }
  b.mat('marble-grey');
  bar(b, 0, -0.03, 0.06, w + 0.1, 0.05, 0.28);
  if (o.lamp) b.at(0, h + (o.trim === 'stone' ? 0.55 : 0.42), 0, () => wallLantern(b));
}

/** Pointed or segmental glass canopy on iron arms over an entrance (marquise). */
export function glassCanopy(b: ModelBuilderApi, o: { w: number; depth?: number; color?: string }): void {
  const d = o.depth ?? 1.3;
  if (b.lod === 2) return;
  b.mat('glass').quad([o.w / 2, 0.35, 0], [o.w / 2, 0, -d], [-o.w / 2, 0, -d], [-o.w / 2, 0.35, 0]);
  if (!b.detail) return;
  b.mat('iron-black', o.color ?? '#24262a');
  const n = Math.max(2, Math.round(o.w / 0.5));
  for (let i = 0; i <= n; i++) {
    const x = -o.w / 2 + (o.w * i) / n;
    rod(b, [[x, 0.34, 0], [x, -0.01, -d]], 0.014, 3);
  }
  bar(b, 0, -0.06, -d, o.w + 0.04, 0.1, 0.03, '');
  for (let i = 0; i < n * 2; i++) b.box(0.08, 0.08, 0.01, { x: -o.w / 2 + ((i + 0.5) * o.w) / (n * 2), y: -0.13, z: -d });
  for (const s of [1, -1]) {
    const outline: Vec2[] = [[0, -0.75], [0.05, -0.75], [0.12, -0.4], [d * 0.45, -0.12], [d, -0.02], [d, 0.02], [0, 0.32]];
    plate(b, outline.map(([x, y]): Vec2 => [x, y]), 0.03, (s * o.w) / 2);
  }
}
