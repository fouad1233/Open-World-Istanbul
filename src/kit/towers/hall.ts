import type { ModelBuilderApi, Vec3 } from '@contracts';

export interface HallSpec {
  /** Width of one bay across the front. */
  bay?: number;
  bays?: number;
  d?: number;
  /** Height of the walls. */
  h?: number;
  name?: string;
  color?: string;
  accent?: string;
  /** Words on the tall banners. */
  banners?: readonly string[];
}

/** Exhibition hall: shallow vaults side by side on branching masts, glazed front with doors, metal walls with lorry gates, banners and big letters. */
export function exhibitionHall(b: ModelBuilderApi, o: HallSpec = {}): void {
  const { bay = 30, bays = 3, d = 72, h = 12, name = 'BOĞAZ FUAR MERKEZİ', color = '#d3d7d8', accent = '#c2452d', banners = ['KİTAP FUARI', 'TEKNE', 'GIDA', 'MOBİLYA'] } = o;
  const w = bay * bays, rise = bay * 0.14, porch = 9, steps = [10, 6, 4][b.lod]!, z = -d / 2;
  const vault = (x0: number, up: number): Vec3[] => Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [x0 + bay * (1 - t), h + rise * 4 * t * (1 - t) + up, 0];
  });
  const move = (p: Vec3, pz: number): Vec3 => [p[0], p[1], pz];
  for (let k = 0; k < bays; k++) {
    const x0 = -w / 2 + k * bay, [low, high] = [vault(x0, 0), vault(x0, 0.5)], [f, r] = [z - porch, d / 2 + 1.5];
    for (let i = 0; i < steps; i++) {
      const [p, q, s, t] = [high[i]!, high[i + 1]!, low[i]!, low[i + 1]!];
      b.mat('metal-painted', color).quad(move(q, f), move(p, f), move(p, r), move(q, r));
      b.mat('wood-light').quad(move(s, f), move(t, f), move(t, z), move(s, z));
      b.mat('metal-painted', '#eceeed').quad(move(s, f), move(p, f), move(q, f), move(t, f)).quad(move(t, r), move(q, r), move(p, r), move(s, r));
      b.quad(move(t, z), move(t, r), move(s, r), move(s, z));
    }
    // Lunettes above the walls, front of glass.
    for (const [pz, back] of [[z, false], [d / 2, true]] as const) {
      const edge = low.map((p) => move(p, pz));
      if (back) b.mat('corrugated', color).polygon([...edge].reverse());
      else b.mat('window', '#6d858e').polygon(edge);
    }
    if (b.detail) for (let pz = z - porch + 1.5; pz < z; pz += 3) b.mat('wood-dark').tube(low.map((p) => move([p[0], p[1] - 0.15, 0], pz)), 0.14, { segments: 4 });
  }

  // Front of glass, walls of metal panels.
  const panes = b.lod === 1 ? bays * 5 : bays;
  b.mat(b.lod === 0 ? 'glass' : 'window', b.lod === 0 ? '#9fb9c1' : '#6d858e').repeat(panes, [w / panes, 0, 0], () => b.quad([w / panes - w / 2, 0, z], [-w / 2, 0, z], [-w / 2, h, z], [w / panes - w / 2, h, z]));
  b.mat('corrugated', color).box(0.4, h, d, { x: w / 2 - 0.2, skip: 'tb' }).box(0.4, h, d, { x: 0.2 - w / 2, skip: 'tb' }).box(w, h, 0.4, { z: d / 2 - 0.2, skip: 'tb' });
  if (b.lod === 0) {
    // Foyer behind the glass.
    b.mat('stucco-white').box(w - 1, h + 0.2, 0.3, { z: z + 14 }).mat('terrazzo').box(w - 1, 0.04, 14, { z: z + 7 });
    b.mat('metal-painted', accent).box(w - 1, 2, 0.1, { y: 5, z: z + 13.8 }).mat('glass-lit', '#ffd9a0').box(w - 1, h - 8, 0.06, { y: 7.4, z: z + 13.8 });
    for (let k = 0; k < bays; k++) b.mat('black').box(4, 3.2, 0.1, { x: -w / 2 + (k + 0.5) * bay, z: z + 13.8 });
    b.mat('lamp', '#fff0d4').repeat(Math.floor(w / 6), [6, 0, 0], () => b.box(0.3, 0.1, 14, { x: 3 - w / 2, y: h - 0.6, z: z + 7 }));
  }
  if (b.lod < 2) {
    const n = Math.round(w / 3);
    b.mat('metal-painted', '#4a5257').repeat(n + 1, [w / n, 0, 0], () => b.box(0.12, h, 0.2, { x: -w / 2, z, skip: 'tb' })).box(w, 0.2, 0.2, { y: 3.2, z }).box(w, 0.2, 0.2, { y: h * 0.6, z });
    // Branching masts under the porch.
    b.mat('metal-painted', '#eceeed');
    for (let k = 0; k <= bays; k++) b.at(-w / 2 + k * bay, 0, z - porch + 2.2, () => {
      b.cylinder(0.32, 7, { segments: 12 }).collideCylinder(0.32, 7);
      for (const [x, y, pz] of [[4.2, h + 1.9, -1.5], [-4.2, h + 1.9, -1.5], [4.2, h + 1.9, 4], [-4.2, h + 1.9, 4]] as const) if (Math.abs(-w / 2 + k * bay + x) < w / 2) b.tube([[0, 6.9, 0], [x, y, pz]], 0.13, { segments: 6 });
    });
    for (let k = 0; k < bays; k++) b.at(-w / 2 + (k + 0.5) * bay, 0, z, () => {
      b.mat('metal-painted', accent).box(9, 3.6, 2.4, { z: -1.2, skip: 'b' });
      for (const x of [-3, -1, 1, 3]) b.door(1.8, 2.8, { x, z: -2.42, style: 'glass', leaves: 2, frame: 'steel' });
      b.light([0, 5, -4], { color: '#ffe8c4', intensity: 300, range: 20, when: 'night' }).anchor(`door.${k + 1}`, [0, 0, -4]);
    });
    b.at(0, h - 2.6, z - 0.3, () => b.mat('lamp', '#ffffff').text(name, 1.9, { depth: 0.25 }));
    banners.forEach((text, i) => {
      const x = (i - (banners.length - 1) / 2) * (w / banners.length);
      b.sign([...text].join('\n'), 1.4, 5.6, { x: x + bay * 0.27, y: 3.4, z: z - 0.4, background: ['#c2452d', '#1f5f8b', '#2c7a4b', '#d19a1e'][i % 4], color: '#ffffff', font: 'display', glow: 0.4 });
    });
    for (const side of [-1, 1]) b.at({ x: side * (w / 2), ry: side * -Math.PI / 2 }, () => {
      for (const x of [-d * 0.28, 0, d * 0.28]) b.door(5, 5.5, { x, z: -0.02, style: 'roller' });
    });
  }
  b.collideBox(w, h, d - 14, { z: 7 }).collideBox(0.4, h, 14, { x: w / 2, z: z + 7 }).collideBox(0.4, h, 14, { x: -w / 2, z: z + 7 }).collideBox(w, h, 0.4, { z });
}
