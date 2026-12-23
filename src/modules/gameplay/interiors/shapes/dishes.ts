import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { DishLook } from '../cooking/dishes.ts';
import type { Stage } from '../cooking/heat.ts';

/** 0 raw, 1 cooked, 2 burnt; two neighbours are mixed. */
type Tones = readonly [raw: string, cooked: string, burnt: string];
const BURNT = '#1d1410';
const HEAT: Record<Stage, number> = { empty: 0, raw: 0, cooking: 0.5, ready: 1, over: 1.35, burnt: 2 };

const channel = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
function mix(a: string, b: string, t: number): string {
  return `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}

export interface DishDrawing {
  look: DishLook;
  stage: Stage;
  /** 0..1 how much is left. */
  left: number;
}

/** A pan of food on y = 0, about 0.36 x 0.27 m or 0.26 m across. */
export function drawDish(b: ModelBuilderApi, { look, stage, left }: DishDrawing): void {
  const h = HEAT[stage];
  const tone = (raw: string, cooked: string): string => (h <= 1 ? mix(raw, cooked, h) : mix(cooked, BURNT, h - 1));
  const food = (t: Tones | readonly [string, string], material = 'plaster'): ModelBuilderApi => b.mat(material, tone(t[0], t[1]));
  /** Rows of pieces; the ones that have been eaten are missing at the front. */
  const pieces = (nx: number, nz: number, dx: number, dz: number, each: (at: Vec3, i: number) => void): void => {
    const keep = Math.ceil(nx * nz * left);
    for (let i = 0; i < keep; i++) each([(i % nx - (nx - 1) / 2) * dx, 0, ((nz - 1) / 2 - Math.floor(i / nx)) * dz], i);
  };
  const tray = (): void => {
    b.mat('steel', '#b9bcbd').box(0.36, 0.005, 0.27).ao(0.85);
    for (const s of [-1, 1]) b.box(0.36, 0.045, 0.004, { z: s * 0.133 }).box(0.004, 0.045, 0.27, { x: s * 0.178 }).box(0.02, 0.006, 0.12, { x: s * 0.189, y: 0.04 });
    b.ao(1);
  };
  const pan = (deep: number): void => {
    b.mat('metal-plate', deep > 0.06 ? '#c9793f' : '#4a4d50').lathe([[0.1, 0], [0.128, 0.012], [0.132, deep], [0.127, deep], [0.122, 0.014], [0, 0.008]], { segments: 32 });
    if (deep > 0.06) for (const s of [-1, 1]) b.mat('brass').tube([[s * 0.13, deep - 0.02, -0.03], [s * 0.165, deep - 0.012, -0.025], [s * 0.165, deep - 0.012, 0.025], [s * 0.13, deep - 0.02, 0.03]], 0.005);
    else b.mat('wood-dark', '#2b2422').tube([[0.13, deep - 0.01, 0], [0.2, deep + 0.008, 0], [0.3, deep + 0.012, 0]], 0.011, { segments: 8 });
  };
  const liquid = (t: readonly [string, string], y: number): ModelBuilderApi => food(t).cylinder(0.123, 0.002, { y: 0.014 + (y - 0.014) * Math.max(0.2, left), segments: 32 });

  switch (look) {
    case 'borek':
      tray();
      pieces(4, 3, 0.085, 0.085, ([x, , z], i) => {
        for (let k = 0; k < 4; k++) food(['#efe3c4', k === 3 ? '#cf8a35' : '#e3b872']).box(0.08 - k * 0.0015, 0.011, 0.08 - k * 0.001, { x: x + (k % 2) * 0.001, y: 0.006 + k * 0.0112, z, ry: (i % 3 - 1) * 0.02, bevel: 0.003 });
        food(['#e8d3a2', '#8f4a17']).cylinder(0.014, 0.0015, { x: x + 0.012, y: 0.0505, z: z - 0.01, segments: 9 });
        for (let k = 0; k < 5; k++) b.mat('black', '#241d19').sphere(0.0022, { x: x + b.random(-0.03, 0.03), y: 0.0505, z: z + b.random(-0.03, 0.03), segments: 4 });
      });
      break;
    case 'pasta': case 'cake':
      tray();
      pieces(4, 3, 0.085, 0.085, ([x, , z]) => {
        if (look === 'cake') food(['#ecd9a6', '#d29a4b']).box(0.083, 0.05, 0.083, { x, y: 0.006, z, bevel: 0.004 }).mat('plaster', tone('#7a4a2a', '#4a2a17')).box(0.05, 0.003, 0.02, { x: x + 0.01, y: 0.0555, z, ry: 0.7 });
        else {
          food(['#f0e2b8', '#dcae5a']).box(0.083, 0.038, 0.083, { x, y: 0.006, z, bevel: 0.003 });
          for (let k = 0; k < 4; k++) food(['#f3e8c8', '#c27a2c']).tube([[x + b.random(-0.035, 0.035), 0.045, z - 0.03], [x + b.random(-0.02, 0.02), 0.05, z], [x + b.random(-0.035, 0.035), 0.045, z + 0.03]], 0.0055, { segments: 6 });
        }
      });
      break;
    case 'aubergine':
      tray();
      food(['#c94f35', '#a8391f']).box(0.34, 0.006, 0.25, { y: 0.006 });
      pieces(3, 1, 0.105, 0.1, ([x]) => {
        food(['#43243f', '#33202a']).sphere(0.043, { x, y: 0.002, squash: 0.95, segments: 16 }).sphere(0.04, { x, y: 0.002, z: 0.045, segments: 14 }).sphere(0.034, { x, y: 0.004, z: -0.045, segments: 14 });
        food(['#a8604c', '#6b3a22']).box(0.036, 0.022, 0.12, { x, y: 0.062, bevel: 0.01 });
        b.mat('plastic', tone('#d9412e', '#b8311d')).cylinder(0.018, 0.006, { x, y: 0.083, z: 0.02, segments: 14 }).mat('plastic', tone('#6fa03c', '#5b7a2c')).box(0.012, 0.007, 0.05, { x, y: 0.083, z: -0.03, ry: 0.3, bevel: 0.003 });
        b.mat('leaves-dark').cone(0.012, 0.03, { x, y: 0.05, z: 0.082, segments: 6 });
      });
      break;
    case 'chicken':
      tray();
      if (left > 0.35) {
        const skin = ['#efc9a6', '#b9642a'] as const;
        food(skin).sphere(0.075, { y: 0.01, segments: 20, squash: 0.85 }).sphere(0.058, { y: 0.02, z: -0.055, segments: 16 });
        for (const s of [-1, 1]) food(skin).sphere(0.036, { x: s * 0.062, y: 0.02, z: 0.045, segments: 12 }).tube([[s * 0.062, 0.05, 0.05], [s * 0.045, 0.06, 0.105]], 0.014).sphere(0.024, { x: s * 0.08, y: 0.04, z: -0.04, segments: 10 }).mat('white', '#efe6d2').sphere(0.011, { x: s * 0.043, y: 0.055, z: 0.112, segments: 8 });
      }
      for (let i = 0; i < 22 * left; i++) {
        const a = i * 2.4, r = b.random(0.1, 0.12);
        food(['#ecd98f', '#d99a35']).box(0.032, 0.026, 0.045, { x: Math.cos(a) * r * 1.25, y: 0.006, z: Math.sin(a) * r * 0.92, ry: a, bevel: 0.008 });
      }
      break;
    case 'buns':
      tray();
      pieces(4, 3, 0.085, 0.084, ([x, , z]) => {
        food(['#f3e6c6', '#c98434']).sphere(0.04, { x, y: 0, z, squash: 0.75, segments: 16 });
        for (let k = 0; k < 6; k++) b.mat('black', '#241d19').sphere(0.0024, { x: x + b.random(-0.018, 0.018), y: 0.057, z: z + b.random(-0.018, 0.018), segments: 4 });
      });
      break;
    case 'pudding':
      tray();
      pieces(3, 2, 0.112, 0.115, ([x, , z]) => {
        b.mat('brick', '#a5583a').lathe([[0.034, 0], [0.05, 0.045], [0.046, 0.045], [0, 0.038]], { x, y: 0.005, z, segments: 18 });
        food(['#f6efe0', '#e8cf9a']).cylinder(0.046, 0.003, { x, y: 0.045, z, segments: 18 }).mat('plaster', tone('#f3ead6', '#7a4218')).sphere(0.024, { x: x + 0.006, y: 0.0445, z, squash: 0.12, segments: 12 });
      });
      break;
    case 'menemen':
      pan(0.045);
      liquid(['#d9583a', '#c4432a'], 0.032);
      for (let i = 0; i < 34 * left; i++) {
        const a = i * 2.4, r = 0.017 * Math.sqrt(i + 1);
        const c = i % 3 === 0 ? (['#f2d36a', '#f0c94e'] as const) : i % 3 === 1 ? (['#7ba845', '#64892f'] as const) : (['#dd5136', '#b93a22'] as const);
        food(c).sphere(b.random(0.009, 0.016), { x: Math.cos(a) * r, y: 0.024, z: Math.sin(a) * r, squash: 0.6, segments: 8 });
      }
      break;
    case 'eggs':
      pan(0.04);
      liquid(['#d9872f', '#b8641c'], 0.018);
      for (let i = 0; i < Math.ceil(2 * left); i++) {
        const x = i ? -0.045 : 0.045;
        food(['#f4efe2', '#fbf8ee']).sphere(0.052, { x, y: 0.014, z: i ? 0.02 : -0.02, squash: 0.18, segments: 14 }).mat('plastic', tone('#f2a51f', '#eda11c')).sphere(0.02, { x, y: 0.02, z: i ? 0.02 : -0.02, squash: 0.7, segments: 12 });
      }
      for (let i = 0; i < 9 * left; i++) food(['#b1422c', '#8c2c1c']).cylinder(0.019, 0.006, { x: Math.cos(i * 0.7) * 0.093, y: 0.02, z: Math.sin(i * 0.7) * 0.093, segments: 12 });
      break;
    case 'patties':
      pan(0.045);
      pieces(3, 3, 0.062, 0.062, ([x, , z]) => food(['#b8655a', '#5f3420']).sphere(0.03, { x: x * 0.95, y: 0.012, z: z * 0.95, squash: 0.55, segments: 12 }));
      break;
    case 'fish':
      pan(0.045);
      pieces(5, 1, 0.042, 0.1, ([x]) => {
        food(['#9fb0ba', '#c58c3c']).at({ x, y: 0.03, rx: Math.PI / 2 }, (c) => c.sphere(0.018, { squash: 1, segments: 10 }));
        food(['#8fa2ad', '#b97c30']).box(0.022, 0.018, 0.13, { x, y: 0.015, bevel: 0.009 }).at({ x, y: 0.022, z: 0.075, rx: Math.PI / 2 }, (c) => c.cone(0.02, 0.028, { segments: 4 }));
      });
      if (h >= 1) b.mat('plastic', '#f0d23c').cylinder(0.02, 0.006, { x: 0.07, y: 0.035, z: 0.06, segments: 14 });
      break;
    case 'toast':
      pan(0.03);
      food(['#f0dcae', '#c98a3a']).box(0.12, 0.02, 0.11, { y: 0.012, bevel: 0.008 }).mat('plaster', '#e9b84a').box(0.124, 0.008, 0.112, { y: 0.03 }).mat('plaster', tone('#f0dcae', '#b9762c')).box(0.12, 0.02, 0.11, { y: 0.037, bevel: 0.008 });
      break;
    default: {
      // Pots: soup, beans, rice, mantı, milk.
      pan(0.11);
      const tones: Record<string, readonly [string, string]> = { soup: ['#d98a3c', '#d9762a'], beans: ['#c9603a', '#b84a26'], rice: ['#e9e6da', '#f3ecd6'], dumplings: ['#e9e6e0', '#f2efe6'], milk: ['#f7f4ec', '#f4ecd9'] };
      const t = tones[look] ?? tones.soup!, top = 0.085, y = 0.014 + (top - 0.014) * Math.max(0.2, left);
      liquid(t, top);
      const grains = look === 'rice' ? 90 : look === 'beans' ? 40 : look === 'dumplings' ? 26 : 0;
      for (let i = 0; i < grains; i++) {
        const a = i * 2.4, r = 0.118 * Math.sqrt((i + 0.5) / grains);
        food(look === 'beans' ? ['#eadcc0', '#e6d2ae'] : t).sphere(look === 'rice' ? 0.007 : look === 'beans' ? 0.009 : 0.013, { x: Math.cos(a) * r, y: y - 0.003, z: Math.sin(a) * r, squash: 0.6, segments: 6 });
      }
      if (h >= 0.5 && (look === 'soup' || look === 'dumplings')) {
        b.mat('plastic', '#a8321c');
        for (let i = 0; i < 10; i++) b.sphere(0.006, { x: Math.cos(i * 0.62) * 0.05 * (1 + (i % 3) * 0.3), y: y + 0.001, z: Math.sin(i * 0.62) * 0.05, squash: 0.3, segments: 6 });
      }
    }
  }
}
