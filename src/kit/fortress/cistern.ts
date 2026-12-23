import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Hall of columns under the ground. */
export interface CisternOptions {
  /** Columns along x and z. Default 7 x 5 (the Basilica Cistern has 28 x 12). */
  columns?: readonly [number, number];
  /** Column to column. Default 4.9 m. */
  bay?: number;
  /** Height of the columns with capital. Default 8 m. */
  columnH?: number;
  /** Depth of the water. Default 0.6 m; 0 = dry. */
  water?: number;
  /** Outer walls. Default true. */
  walls?: boolean;
  /** Mirrored columns under the water. Default true. */
  reflection?: boolean;
  /** Every n-th column carries a hidden lamp. Default 3. */
  lampEvery?: number;
  /** Colour of the light. */
  glow?: string;
  /** Two Medusa heads as column bases in the back left corner. Default true. */
  medusa?: boolean;
}

/** Marble column of a cistern: bell or Corinthian capital, sturdy shaft with traces of water. */
export function cisternColumn(b: ModelBuilderApi, o: { h?: number; r?: number; capital?: 'corinthian' | 'plain'; tint?: string; base?: boolean } = {}): void {
  const { h = 8, r = 0.36, capital = 'plain', tint = '#b9ae98', base = true } = o, cap = r * 2.6;
  b.at(0, 0, 0, () => {
    b.mat('marble', tint);
    b.lathe([...(base ? [[r * 1.35, 0], [r * 1.35, r * 0.35], [r * 1.15, r * 0.5], [r * 1.2, r * 0.75], [r, r * 0.9]] as const : [[r, 0]] as const), [r * 0.9, h - cap - r * 0.2], [r * 1.05, h - cap - r * 0.1], [r * 1.05, h - cap]], { segments: 14 });
    b.at(0, h - cap, 0, () => {
      if (capital === 'corinthian' && b.detail) {
        b.lathe([[r * 0.95, 0], [r, cap * 0.5], [r * 1.35, cap * 0.8]], { segments: 10 });
        for (const [y, n, reach] of [[0, 8, 0.34], [cap * 0.32, 8, 0.42], [cap * 0.55, 4, 0.75]] as const) b.ring(n, r * 0.95, () => {
          b.quad([0.13, y, 0], [-0.13, y, 0], [-0.1, y + cap * 0.3, -reach * r * 0.4], [0.1, y + cap * 0.3, -reach * r * 0.4]);
          b.quad([0.1, y + cap * 0.3, -reach * r * 0.4], [-0.1, y + cap * 0.3, -reach * r * 0.4], [-0.06, y + cap * 0.27, -reach * r * 1.3], [0.06, y + cap * 0.27, -reach * r * 1.3]);
        }, { start: Math.PI / 2 + (y ? Math.PI / n : 0) });
      } else b.at({ ry: Math.PI / 4 }, () => void b.cylinder(r * 1.42, cap * 0.8, { top: r * 2.1, segments: 4, flat: true }));
      b.mat('marble', '#a89d88').box(r * 3.2, cap * 0.22, r * 3.2, { y: cap * 0.8 });
    });
  });
}

/** Underground cistern: rows of marble columns, brick groin vaults, still water that mirrors them, warm light from the foot of the columns. Floor at y = 0. */
export function cistern(b: ModelBuilderApi, o: CisternOptions = {}): void {
  const { columns: [nx, nz] = [7, 5], bay = 4.9, columnH = 8, water = 0.6, walls = true, reflection = true, lampEvery = 3, glow = '#ffab5e', medusa = true } = o, w = (nx + 1) * bay, d = (nz + 1) * bay, r = bay / 2 - 0.45, crown = columnH + r + 0.5, mirror = reflection && water > 0 && b.lod === 0;
  const spots: Array<{ x: number; z: number; ry: number }> = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) spots.push({ x: (i - (nx - 1) / 2) * bay, z: (k - (nz - 1) / 2) * bay, ry: ((i * 7 + k * 3) % 4) * (Math.PI / 2) });
  const bays: Array<{ x: number; z: number }> = [];
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) bays.push({ x: (i - nx / 2) * bay, z: (k - nz / 2) * bay });
  const vault = (c: ModelBuilderApi): void => groinVault(c, bay, r);
  b.at(0, 0, 0, () => {
    const kinds = [spots.filter((_, i) => i % 3 === 0), spots.filter((_, i) => i % 3 !== 0)] as const;
    // The bases stand under water; in the mirror they would seem to hang in the air.
    const foot = mirror ? water : 0, h = columnH - foot, stand = (all: typeof spots) => all.map((p) => ({ ...p, y: foot }));
    b.instances(stand(kinds[0]), (c) => cisternColumn(c, { h, capital: 'corinthian', base: !mirror }));
    b.instances(stand(kinds[1]), (c) => cisternColumn(c, { h, tint: '#a79c86', base: !mirror }));
    b.instances(bays.map((p) => ({ ...p, y: columnH })), vault);
    // A floor would hide the mirror world.
    if (!mirror) b.mat('brick-old', '#7d5a48').ao(0.6).box(w + 2.4, 0.5, d + 2.4, { y: -0.5 });
    if (water > 0) {
      // Still water in the dark is a mirror: real mirror images, darker, cost less than a reflection pass and are right from every angle.
      if (mirror) {
        for (const p of spots) b.at({ x: p.x, y: water, z: p.z, s: [1, -1, 1] }, () => void b.mat('marble', '#4c4a3e').ao(0.5).cylinder(0.36, h - 0.9, { top: 0.33, segments: 8, caps: false }).cylinder(0.45, 0.9, { y: h - 0.9, top: 0.75, segments: 4, caps: false }));
        for (const p of bays) b.at({ ...p, y: 2 * water - columnH, s: [1, -1, 1] }, () => groinVault(b, bay, r, 4, '#46352c'));
      } else b.mat('glass-dark', '#24332f').ao(1).quad([-w / 2, water, d / 2], [w / 2, water, d / 2], [w / 2, water, -d / 2], [-w / 2, water, -d / 2]);
    }
    if (walls) {
      b.mat('brick-old', '#8c6552').ao(0.85);
      for (const [x, z, ry, l] of [[0, d / 2, 0, w], [0, -d / 2, Math.PI, w], [w / 2, 0, Math.PI / 2, d], [-w / 2, 0, -Math.PI / 2, d]] as const) b.at({ x, z, ry }, () => {
        const low = mirror ? water : -0.2;
        if (mirror) b.mat('brick-old', '#3d2e27').ao(0.5).box(l, crown - water, 0.3, { z: 0.15, y: 2 * water - crown, skip: 'kbt' }).mat('stucco-white', '#3f3a30').box(l, 1.4, 0.03, { z: -0.02, y: water - 1.4, skip: 'kbt' }).mat('brick-old', '#8c6552').ao(0.85);
        b.box(l + 2.4, crown + 0.2 - low, 1.2, { z: 0.6, y: low, skip: 'b' }).collideBox(l + 2.4, crown + 0.4, 1.2, { z: 0.6 });
        if (b.lod < 2) b.mat('stucco-white', '#8e8168').ao(0.7).box(l, water + 1.4 - Math.max(0, low), 0.03, { z: -0.02, y: Math.max(0, low), skip: 'kb' }).mat('brick-old', '#8c6552').ao(0.85);
      });
    }
    for (const p of spots) b.collideCylinder(0.45, columnH, p);
    b.collideBox(w, 0.5, d, { y: -0.5 });
    if (medusa && b.lod < 2 && nx > 1) for (const [i, turn] of [[0, Math.PI], [1, Math.PI / 2]] as const) {
      const p = spots[(i + 1) * nz - 1]!;
      b.at({ x: p.x, y: Math.max(0, water) + 0.4, z: p.z - 0.55 }, () => void b.at({ rz: turn }, () => medusaHead(b)));
    }
    if (lampEvery > 0) spots.forEach((p, i) => {
      if (i % lampEvery) return;
      b.light([p.x + 0.7, Math.max(water, 0.1) + 0.35, p.z - 0.5], { color: glow, intensity: 60, range: bay * 2.2, when: 'always' });
      if (b.detail) b.mat('led-amber', '#ffb469').box(0.22, 0.06, 0.22, { x: p.x + 0.7, y: Math.max(0, water) + 0.01, z: p.z - 0.5 });
    });
  });
}

/** Brick groin vault over one square bay, seen from below; springs from y = 0 at the four corners. `n` = even number of steps in an arch. */
export function groinVault(b: ModelBuilderApi, bay: number, r: number, n = b.lod === 0 ? 8 : b.lod === 1 ? 4 : 2, tint = '#9b6d56'): void {
  const half = bay / 2, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const height = (x: number, z: number): number => Math.sqrt(Math.max(0, r * r - Math.min(Math.abs(x), Math.abs(z)) ** 2));
  // Four webs, each a strip of arches between two groins.
  for (let q = 0; q < 4; q++) {
    const c = [1, 0, -1, 0][q]!, s = [0, 1, 0, -1][q]!, m = n / 2, base = pos.length / 3;
    for (let i = 0; i <= m; i++) for (let k = 0; k <= n; k++) {
      const u = (half * i) / m, v = ((2 * k) / n - 1) * u, y = height(u, v), x = c * u - s * v, z = s * u + c * v;
      pos.push(x, y, z);
      uv.push(u, v);
      if (i && k) {
        const a = base + i * (n + 1) + k;
        idx.push(a, a - n - 2, a - 1, a, a - n - 1, a - n - 2);
      }
    }
  }
  b.mat('brick-old', tint).ao(0.9).mesh(pos, idx, { uvs: uv, smooth: true });
}

/** Head of a Medusa as in the Basilica Cistern: a block with a broad face and snakes for hair, looking to -Z; middle at the origin. */
export function medusaHead(b: ModelBuilderApi, size = 1.1): void {
  const k = size / 1.1;
  b.at({ s: k }, () => {
    b.mat('marble', '#a99f8a').box(1.1, 1.1, 0.7, { y: -0.55, z: 0.35, bevel: 0.05 });
    b.at({ z: 0.02, s: [1, 1.12, 0.55] }, () => void b.sphere(0.42, { segments: 16, y: -0.42 }));
    if (!b.detail) return;
    b.ao(0.55);
    for (const x of [-0.15, 0.15]) b.at({ x, y: 0.08, z: -0.2, s: [1.4, 0.75, 0.5] }, () => void b.sphere(0.075, { segments: 8, y: -0.07 }));
    b.ao(1).at({ y: -0.13, z: -0.21, rx: 0.12 }, () => void b.box(0.09, 0.26, 0.1, { taper: 0.5 }));
    b.ao(0.7).box(0.2, 0.035, 0.05, { y: -0.23, z: -0.21 }).ao(1).box(0.17, 0.04, 0.06, { y: -0.275, z: -0.2 });
    for (let i = 0; i < 11; i++) {
      const a = -0.5 + (i / 10) * (Math.PI + 1), R = 0.42, p = (f: number, turn: number, z: number): Vec3 => [Math.cos(a + turn) * R * f, Math.sin(a + turn) * R * f, z];
      b.tube([p(0.85, 0, -0.1), p(1.05, 0.14, -0.14), p(1.2, -0.05, -0.08), p(1.36, 0.12, -0.03)], 0.045, { segments: 5 });
    }
  });
}
