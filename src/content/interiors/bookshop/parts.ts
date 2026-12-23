import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
/** Cloth and leather bindings, faded. */
const BINDINGS = ['#6b2a22', '#27405a', '#3d4f34', '#8a6a3a', '#4a2f3f', '#a4532e', '#2f2a26', '#c2ab7c', '#7a7468', '#1f4b4a', '#b98a3e', '#8c3b3a'];
const tone = (b: B): string => BINDINGS[Math.floor(b.random() * BINDINGS.length)]!;

/** Books standing in a row, spines to -Z, `w` wide and at most `room` high. Board at y = 0. */
export function row(b: B, w: number, room: number, z: number): void {
  let x = -w / 2, set = 0, t = '', h = 0, d = 0;
  while (x < w / 2 - 0.03) {
    if (set-- <= 0) {
      set = b.random() < 0.3 ? Math.floor(b.random(3, 8)) : 0;
      t = tone(b);
      h = room * b.random(0.66, 0.94);
      d = b.random(0.018, 0.05);
      if (b.random() < 0.06) {
        // A gap: the last books lie on their side.
        for (let k = 0; k < 4; k++) b.mat('leather', tone(b)).box(0.2, 0.03, 0.15, { x: x + 0.11, y: k * 0.031, z, skip: 'bk' });
        x += 0.225;
        continue;
      }
    }
    b.mat(set > 0 ? 'leather' : 'fabric', t).box(d - 0.002, h, 0.16, { x: x + d / 2, z: z + b.random(0, 0.012), skip: 'bk' });
    if (d > 0.026) b.mat('gold').quad([x + d - 0.006, h * 0.72, z - 0.082], [x + 0.006, h * 0.72, z - 0.082], [x + 0.006, h * 0.78, z - 0.082], [x + d - 0.006, h * 0.78, z - 0.082]);
    x += d;
  }
}

/** Bookcase to the ceiling, back at z = 0. `both` = books on the other side, too, and the middle lies at z = 0. */
export function bookcase(b: B, w: number, h: number, both = false): void {
  const d = both ? 0.46 : 0.24, z0 = both ? 0 : -d / 2, bays = Math.max(1, Math.round(w / 0.95)), rows = Math.round((h - 0.1) / 0.33), step = (h - 0.12) / rows;
  b.mat('wood-dark', '#5a3a24').box(w, 0.09, d, { z: z0 }).box(w + 0.05, 0.05, d + 0.05, { y: h - 0.05, z: z0, bevel: 0.012 }).box(w, h - 0.12, 0.012, { y: 0.09, z: both ? 0 : -0.006 });
  for (let i = 0; i <= bays; i++) b.box(0.03, h - 0.12, d, { x: -w / 2 + 0.015 + (i * (w - 0.03)) / bays, y: 0.08, z: z0 });
  for (let r = 0; r < rows; r++) {
    const y = 0.09 + r * step;
    b.mat('wood-dark', '#5a3a24').box(w, 0.022, d - 0.01, { y: y - 0.004, z: z0 });
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / bays;
      b.at({ x, y: y + 0.018 }, (c) => row(c, w / bays - 0.045, step - 0.03, both ? -0.13 : -0.14));
      if (both) b.at({ x, y: y + 0.018, ry: PI }, (c) => row(c, w / bays - 0.045, step - 0.03, -0.13));
    }
  }
  b.collideBox(w, h, d, { z: z0 });
}

/** Tower of books on the floor or a table, leaning a little. */
export function pile(b: B, n: number): void {
  let y = 0;
  for (let i = 0; i < n; i++) {
    const t = b.random(0.02, 0.05), w = b.random(0.15, 0.22), l = w * 1.42, at = { x: b.random(-0.02, 0.02), y, z: b.random(-0.02, 0.02), ry: b.random(-0.25, 0.25) };
    b.mat('leather', tone(b)).box(w, t, l, at).mat('paper', '#e2d3ac').box(w * 0.93, t * 0.72, l * 1.004, { ...at, y: y + t * 0.14, skip: 'tblr' }).box(w * 1.004, t * 0.72, l * 0.94, { ...at, x: at.x + 0.002, y: y + t * 0.14, skip: 'tbfkl' });
    y += t;
  }
}

/** Open book on a slope, both pages with lines. */
export function openBook(b: B, w = 0.42): void {
  b.mat('leather', '#6b2a22').box(w + 0.02, 0.008, w * 0.72);
  for (const s of [-1, 1]) b.at({ x: (s * w) / 4, y: 0.008, rz: s * 0.06 }, (c) => {
    c.mat('paper', '#efe2bf').box(w / 2, 0.016, w * 0.68).mat('paper', '#6a5c44');
    for (let i = 0; i < 11; i++) if (s < 0 || i > 5) c.box(w * 0.4, 0.001, 0.004, { y: 0.0162, z: -w * 0.27 + i * w * 0.052 });
    if (s > 0) c.mat('paper', '#a9774a').box(w * 0.34, 0.001, w * 0.26, { y: 0.0163, z: -w * 0.16 });
  });
}

/** Library ladder leaning at a case, hooked on its rail. Foot at z = 0, top towards +Z. */
export function ladder(b: B, h: number): void {
  const a = 0.24, l = h / Math.cos(a);
  b.at({ rx: a }, (c) => {
    for (const s of [-1, 1]) c.mat('wood-light', '#a9784a').box(0.032, l, 0.06, { x: s * 0.21, bevel: 0.006 }).mat('brass').box(0.036, 0.05, 0.066, { x: s * 0.21 }).box(0.036, 0.05, 0.066, { x: s * 0.21, y: l - 0.06 });
    for (let y = 0.3; y < l - 0.1; y += 0.29) c.mat('wood-light', '#a9784a').box(0.4, 0.022, 0.085, { y });
  });
  b.collideBox(0.46, 1.6, 0.3, { z: 0.2 });
}

/** Terrestrial globe on a turned foot, 0.45 m. */
export function globe(b: B): void {
  b.mat('wood-dark').lathe([[0.12, 0], [0.115, 0.02], [0.03, 0.05], [0.02, 0.11]], { segments: 16 }).mat('brass').at({ y: 0.28, rz: 0.41 }, (c) => c.at({ rx: PI / 2 }, (k) => k.torus(0.165, 0.006, { segments: 28 })).mat('paper', '#7f9f9c').sphere(0.15, { y: -0.15, segments: 22 }).mat('paper', '#c9a76a').sphere(0.06, { x: 0.05, y: -0.02, z: -0.105, squash: 1.3, segments: 9 }).sphere(0.052, { x: -0.07, y: -0.1, z: -0.1, squash: 1.2, segments: 8 }).sphere(0.05, { x: -0.03, y: 0.03, z: -0.115, segments: 8 }));
}

/** Gramophone with a brass horn; the record is the node `record`. */
export function gramophone(b: B): void {
  b.mat('wood-dark', '#6b3f22').box(0.4, 0.17, 0.4, { bevel: 0.015 }).box(0.43, 0.025, 0.43, { bevel: 0.006 }).mat('brass').cylinder(0.008, 0.02, { y: 0.17, segments: 6 });
  b.node('record', [0, 0.18, -0.02], (c) => c.mat('black').cylinder(0.15, 0.006, { segments: 26 }).mat('paper', '#a4532e').cylinder(0.05, 0.007, { segments: 16 }).mat('gold').box(0.02, 0.008, 0.006, { x: 0.03 }));
  b.mat('brass').tube([[0.14, 0.2, 0.14], [0.14, 0.42, 0.14], [0.02, 0.48, 0.12]], 0.018, { elbow: 0.06, segments: 8 }).tube([[0.14, 0.24, 0.13], [0.07, 0.2, 0.02]], 0.01, { segments: 6 }).tube([[0.2, 0.08, 0], [0.28, 0.08, 0], [0.28, 0.02, 0]], 0.007, { segments: 5 });
  b.at({ x: 0.02, y: 0.48, z: 0.12, rx: -1.15, rz: 0.25 }, (c) => c.mat('brass').lathe([[0.02, 0], [0.03, 0.14], [0.06, 0.26], [0.13, 0.37], [0.24, 0.44]], { segments: 18 }).lathe([[0.238, 0.442], [0.128, 0.375], [0.058, 0.265], [0.028, 0.142], [0.018, 0.002]], { segments: 18 }));
}

/** Revolving rack with postcards. */
export function postcards(b: B): void {
  b.mat('iron-black').cylinder(0.17, 0.02, { segments: 16 }).cylinder(0.012, 1.62, { segments: 8 });
  const views = ['#7fa6b8', '#c98f5a', '#8fa37a', '#b0563f', '#d9c08a', '#5f7f9f'];
  for (let r = 0; r < 6; r++) b.at(0, 0.52 + r * 0.18, 0, (c) => c.ring(6, 0.13, (k, i) => k.at({ rx: 0.12 }, (q) => q.mat('iron-black').box(0.12, 0.006, 0.02).mat('white').box(0.105, 0.15, 0.006, { y: 0.006 }).mat('paper', views[(i + r) % 6]).box(0.095, 0.06, 0.001, { y: 0.086, z: -0.0035 }).mat('paper', views[(i + r + 2) % 6]).box(0.095, 0.07, 0.001, { y: 0.015, z: -0.0035 }))));
  b.collideCylinder(0.2, 1.6);
}
