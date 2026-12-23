import type { ModelBuilderApi, Vec2 } from '@contracts';

/** Way out: panelled door in its frame, 0.94 x 2.1 m, spy-hole, chain and a nazar above it. */
export function door(b: ModelBuilderApi): void {
  const wood = '#6d4630';
  b.mat('wood-dark', wood).box(0.94, 2.08, 0.05, { z: -0.03 });
  for (const x of [-0.23, 0.23]) for (const [y, h] of [[0.16, 0.62], [0.9, 0.42], [1.44, 0.5]] as const) {
    b.box(0.34, h, 0.012, { x, y, z: -0.06, bevel: 0.01 }).box(0.26, h - 0.08, 0.012, { x, y: y + 0.04, z: -0.07, bevel: 0.01 });
  }
  b.mat('wood-dark', '#4d3021').box(0.1, 2.18, 0.09, { x: -0.52, z: -0.045, bevel: 0.01 }).box(0.1, 2.18, 0.09, { x: 0.52, z: -0.045, bevel: 0.01 }).box(1.2, 0.12, 0.1, { y: 2.09, z: -0.05, bevel: 0.01 });
  b.mat('brass').box(0.05, 0.22, 0.008, { x: -0.4, y: 0.95, z: -0.06 }).tube([[-0.4, 1.08, -0.06], [-0.4, 1.08, -0.11], [-0.29, 1.08, -0.11]], 0.01, { segments: 8 });
  b.at({ y: 1.5, z: -0.058, rx: -Math.PI / 2 }, (c) => c.cylinder(0.014, 0.008, { segments: 12 }));
  b.cable([-0.44, 1.35, -0.07], [-0.32, 1.33, -0.07], 0.05, 0.004, 8);
  nazar(b, 0, 2.0, -0.075, 0.045);
  b.collideBox(1.1, 2.1, 0.08, { z: -0.04 });
}

/** Evil-eye bead hanging flat against something that faces -Z. */
export function nazar(b: ModelBuilderApi, x: number, y: number, z: number, r: number): void {
  b.at({ x, y, z, rx: -Math.PI / 2 }, (c) => {
    c.mat('plastic', '#123f9c').cylinder(r, 0.008, { segments: 20, top: r * 0.92 }).mat('white').cylinder(r * 0.6, 0.0095, { segments: 18 });
    c.mat('plastic', '#4db4e8').cylinder(r * 0.44, 0.0105, { segments: 16 }).mat('black').cylinder(r * 0.2, 0.0115, { segments: 12 });
  });
}

/** Glazed double door to a balcony, 1.2 x 2.3 m; the right leaf is a node. */
export function balconyDoor(b: ModelBuilderApi, id: string): void {
  const leaf = (c: ModelBuilderApi, handle: boolean): void => {
    c.mat('white', '#f1ede2').box(0.6, 0.55, 0.045, { bevel: 0.004 }).box(0.6, 0.09, 0.045, { y: 2.19 });
    c.box(0.075, 1.64, 0.045, { x: -0.2625, y: 0.55 }).box(0.075, 1.64, 0.045, { x: 0.2625, y: 0.55 }).box(0.45, 0.035, 0.035, { y: 1.62 });
    c.box(0.42, 0.36, 0.012, { y: 0.1, z: -0.026, bevel: 0.008 });
    c.mat('glass', '#ffffff').box(0.46, 1.64, 0.006, { y: 0.55, skip: 'tblrk' });
    if (handle) c.mat('brass').box(0.03, 0.2, 0.01, { x: 0.262, y: 1.0, z: -0.026 }).tube([[0.262, 1.1, -0.03], [0.262, 1.1, -0.07], [0.17, 1.1, -0.07]], 0.009, { segments: 8 });
  };
  b.at(0.3, 0, 0, (c) => leaf(c, false));
  b.node(`${id}/leaf`, [-0.6, 0, 0], (c) => c.at(0.3, 0, 0, (k) => leaf(k, true)));
  b.collideBox(0.6, 2.28, 0.06, { x: 0.3 });
}

/** Two-door wardrobe with a mirror, 1.5 x 2.1 m, suitcases on top. */
export function wardrobe(b: ModelBuilderApi): void {
  const [w, h, d] = [1.5, 2.05, 0.58];
  b.mat('wood-dark', '#6b4329').box(w, h - 0.1, d, { y: 0.1, z: -d / 2, bevel: 0.006 }).box(w + 0.07, 0.05, d + 0.05, { y: h, z: -d / 2, bevel: 0.015 }).box(w + 0.03, 0.1, d + 0.02, { z: -d / 2, bevel: 0.01 });
  for (const s of [-1, 0, 1]) {
    b.mat('wood-dark', '#7a4e31').box(0.485, h - 0.2, 0.02, { x: s * 0.495, y: 0.14, z: -d - 0.01, bevel: 0.004 });
    if (s) b.box(0.36, 0.75, 0.01, { x: s * 0.495, y: 0.22, z: -d - 0.024, bevel: 0.008 }).box(0.36, 0.8, 0.01, { x: s * 0.495, y: 1.06, z: -d - 0.024, bevel: 0.008 });
    b.mat('brass').tube([[s * 0.495 + (s > 0 ? -0.2 : 0.2), 1.12, -d - 0.02], [s * 0.495 + (s > 0 ? -0.2 : 0.2), 1.1, -d - 0.045], [s * 0.495 + (s > 0 ? -0.2 : 0.2), 1.0, -d - 0.045], [s * 0.495 + (s > 0 ? -0.2 : 0.2), 0.98, -d - 0.02]], 0.006);
  }
  b.mat('chrome', '#e9eff2').box(0.38, 1.6, 0.008, { y: 0.24, z: -d - 0.024 });
  b.mat('leather', '#6e3b22').box(0.7, 0.2, 0.44, { x: -0.3, y: h + 0.05, z: -0.3, bevel: 0.03 }).mat('brass').box(0.05, 0.03, 0.01, { x: -0.45, y: h + 0.16, z: -0.525 }).box(0.05, 0.03, 0.01, { x: -0.15, y: h + 0.16, z: -0.525 });
  b.mat('fabric', '#5f7687').box(0.5, 0.16, 0.38, { x: 0.38, y: h + 0.05, z: -0.29, bevel: 0.05 });
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Flat screen on a low sideboard; the picture is a node, painted by the television itself. */
export function television(b: ModelBuilderApi, id: string): void {
  b.mat('wood-dark', '#5a3a26').box(1.5, 0.36, 0.42, { y: 0.12, z: -0.23, bevel: 0.006 });
  for (const x of [-0.68, 0.68]) for (const z of [-0.06, -0.4]) b.cylinder(0.014, 0.12, { x, z, segments: 8, top: 0.022 });
  for (const x of [-0.5, 0, 0.5]) b.mat('wood-dark', '#6d4830').box(0.48, 0.3, 0.014, { x, y: 0.15, z: -0.446, bevel: 0.003 }).mat('brass').sphere(0.011, { x: x + 0.17, y: 0.3, z: -0.46, segments: 8 });
  // Lace runner under the set.
  b.mat('fabric', '#f3eee0').box(1.0, 0.004, 0.3, { y: 0.48, z: -0.24 }).box(1.0, 0.09, 0.004, { y: 0.395, z: -0.452 });
  b.mat('plastic', '#17181a').box(0.34, 0.015, 0.2, { y: 0.484, z: -0.22, bevel: 0.004 }).box(0.05, 0.09, 0.04, { y: 0.49, z: -0.2 }).box(1.08, 0.64, 0.05, { y: 0.56, z: -0.2, bevel: 0.008 });
  b.node(`${id}/screen`, [0, 0.88, -0.2265], (c) => c.mat('black', '#0b0c0e').quad([0.52, -0.29, 0], [-0.52, -0.29, 0], [-0.52, 0.3, 0], [0.52, 0.3, 0]));
  b.collideBox(1.5, 1.2, 0.46, { z: -0.23 });
}

/** Valve radio from the sixties, 0.42 m wide. */
export function radio(b: ModelBuilderApi): void {
  b.mat('wood-dark', '#7b4a2a').box(0.42, 0.25, 0.18, { z: -0.1, bevel: 0.025 }).mat('fabric', '#cdb98d').box(0.22, 0.15, 0.006, { x: 0.07, y: 0.07, z: -0.192 });
  b.mat('white', '#efe3bd').box(0.1, 0.09, 0.006, { x: -0.12, y: 0.125, z: -0.192 }).mat('led-red', '#d2382a').box(0.003, 0.07, 0.003, { x: -0.105, y: 0.135, z: -0.197 });
  for (const x of [-0.15, -0.09]) b.mat('brass').at({ x, y: 0.075, z: -0.19, rx: -Math.PI / 2 }, (c) => c.cylinder(0.021, 0.022, { segments: 16, top: 0.017 }));
}

/** Cat asleep in a ring; it breathes, so it is a node. */
export function cat(b: ModelBuilderApi, id: string): void {
  const [fur, stripe, belly] = ['#c98d4e', '#94602f', '#f1e4cd'];
  b.node(`${id}/body`, [0, 0, 0], (c) => {
    // Body: a fat ring that is not quite closed, thicker at the hips.
    const n = 11, around: Vec2[] = Array.from({ length: n }, (_, i) => [0.35 + (i / (n - 1)) * 4.6, 0.062 + 0.026 * Math.sin((i / (n - 1)) * Math.PI)]);
    around.forEach(([a, r], i) => {
      c.mat('fabric', i % 3 === 1 ? stripe : fur).sphere(r, { x: 0.105 * Math.cos(a), z: 0.095 * Math.sin(a), segments: 14, squash: 0.95 });
    });
    c.mat('fabric', belly).sphere(0.07, { segments: 12, squash: 0.8 });
    // Head on the paws.
    c.at({ x: 0.13, y: 0.035, z: -0.075, ry: 0.7 }, (h) => {
      h.mat('fabric', fur).sphere(0.052, { segments: 16, squash: 0.92 });
      h.mat('fabric', belly).sphere(0.024, { y: 0.012, z: -0.04, segments: 10, squash: 0.8 }).mat('fabric', '#d98a86').sphere(0.006, { y: 0.034, z: -0.063, segments: 6 });
      for (const s of [-1, 1]) {
        h.mat('fabric', fur).at({ x: s * 0.028, y: 0.082, z: -0.004, rz: -s * 0.25 }, (e) => e.cone(0.017, 0.034, { segments: 4 }));
        // Closed eyes: two short dark lines.
        h.mat('black', '#3a2415').at({ x: s * 0.02, y: 0.057, z: -0.0475, ry: -s * 0.4, rz: s * 0.25 }, (e) => e.box(0.017, 0.0035, 0.004));
      }
    });
    c.mat('fabric', belly).at({ x: 0.1, z: -0.12, ry: 1.1 }, (p) => p.box(0.1, 0.03, 0.035, { bevel: 0.014 }));
    c.mat('fabric', stripe).tube(Array.from({ length: 9 }, (_, i) => {
      const a = 5.0 - i * 0.24;
      return [0.17 * Math.cos(a), 0.028, 0.16 * Math.sin(a)] as const;
    }), 0.02, { segments: 8 });
  });
}
