import type { Vec2 } from '@contracts';
import { type B, arc, bar, circle, copies, fit, spread, thick } from './parts.ts';

export interface TerminalOptions {
  name?: string;
  /** Number of roof vaults side by side and their width. */
  bays?: number;
  bay?: number;
  depth?: number;
  /** Height of the springing of the vaults. */
  h?: number;
  rise?: number;
  /** Length of the roof over the kerb of the departures at -Z. */
  canopy?: number;
  color?: string;
}

const vault = (bay: number, rise: number, y: number, n: number): Vec2[] => {
  const r = (bay * bay) / (8 * rise) + rise / 2, half = Math.asin(bay / 2 / r);
  return arc(r, Math.PI / 2 - half, Math.PI / 2 + half, n, 0, y + rise - r);
};

/** Airport terminal along x: row of shallow white vaults on tree columns, glass fronts to the kerb (-Z) and the apron (+Z), lit skylights, doors, letters on the roof edge. */
export function airportTerminal(b: B, o: TerminalOptions = {}): void {
  const { name = 'İSTANBUL', bays = 6, bay = 27, depth = 72, h = 13, rise = 5.2, canopy = 15, color = '#e6e8e6' } = o;
  const w = bays * bay, n = [14, 7, 3][b.lod]!, curve = vault(bay, rise, h, n), zf = -depth / 2, zb = depth / 2, roof = thick(curve, 0.7);
  b.collideBox(w, h + rise * 0.6, depth);
  const each = (fn: (c: B, i: number) => void): void => spread(bays, bay).forEach((x, i) => b.at(x, 0, 0, (c) => fn(c, i)));
  each((c) => {
    const face = (z: number, back: boolean): void => void c.mat('curtain-wall', '#8fa6ae').at({ z, ry: back ? Math.PI : 0 }, (d) => { d.polygon([[bay / 2, 0, 0], [-bay / 2, 0, 0], ...[...curve].reverse().map(([x, y]) => [x, y, 0] as const)] as never); });
    face(zf, false); face(zb, true);
    c.mat('metal-painted', color);
    bar(c, roof, depth + canopy + 6, { z: -(canopy - 6) / 2 });
    if (c.lod === 2) return;
    // Skylights: pairs of bright slots along the crown.
    c.mat('glass-lit', '#cfe0e6');
    for (const z of fit(depth + canopy, 12, 8)) for (const s of [-1, 1]) c.at({ x: s * bay * 0.17, y: h + rise + 0.62 - rise * 0.11, z: z - canopy / 2, rz: -s * 0.27 }, (d) => d.box(1.5, 0.12, 6.4));
  });
  for (const s of [-1, 1]) b.at({ x: (s * w) / 2, ry: (-s * Math.PI) / 2 }, (c) => c.mat('metal-painted', '#cfd3d3').quad([depth / 2, 0, 0], [-depth / 2, 0, 0], [-depth / 2, h + 0.6, 0], [depth / 2, h + 0.6, 0]));
  if (b.lod === 2) return;
  // Vertical fins and floor bands of the glass.
  const fins = fit(w, 4.5, 0.2);
  copies(b, fins.flatMap((x) => [{ x, z: zf }, { x, z: zb, ry: Math.PI }]), (c) => { c.mat('metal-painted', '#f0f1ef').box(0.16, h + 0.6, 0.5, { z: -0.24 }); });
  for (const z of [zf - 0.14, zb + 0.14]) { b.mat('metal-painted', '#c9cecd').box(w, 0.55, 0.3, { y: 4.6, z }); if (b.detail) b.box(w, 0.14, 0.24, { y: 8.8, z }); }
  // Tree columns: a trunk with four arms, on the kerb.
  const trees = spread(bays + 1, bay).flatMap((x) => [{ x: Math.max(-w / 2 + 1, Math.min(w / 2 - 1, x)), z: zf - canopy * 0.55 }]);
  for (const p of trees) b.collideCylinder(0.5, h, p);
  copies(b, trees, (c) => {
    c.mat('metal-painted', '#f0f1ef').cylinder(0.42, h * 0.6, { segments: 12, top: 0.34 });
    if (c.detail) for (const [x, z] of [[5.5, 4], [-5.5, 4], [5.5, -4], [-5.5, -4]] as const) c.tube([[0, h * 0.58, 0], [x * 0.3, h * 0.78, z * 0.3], [x, h + 1.7, z]], 0.17, { segments: 6 });
    else c.box(9, 0.3, 0.3, { y: h * 0.95 });
  }, 40);
  b.mat('paving-slab', '#b9b6ae').box(w, 0.16, canopy * 0.8, { z: zf - canopy * 0.4 }).mat('kerb').box(w, 0.17, 0.25, { z: zf - canopy * 0.8 }).collideBox(w, 0.16, canopy * 0.8, { z: zf - canopy * 0.4 });
  each((c, i) => {
    c.at(0, 0.16, zf, (d) => {
      d.mat('metal-painted', '#39424a').box(9.4, 3.6, 2.6, { z: -1.3 }).mat('glass-lit', '#ffe9c4').box(8.6, 2.7, 0.1, { z: -2.62 });
      if (!d.detail) return;
      d.mat('steel');
      for (const x of spread(5, 2.12)) d.box(0.09, 2.75, 0.2, { x, z: -2.64 });
      d.sign(`${i + 1} · GİDEN YOLCU`, 5.4, 0.6, { y: 2.86, z: -2.63, background: '#39424a', color: '#ffd34a', glow: 1 });
      d.light([0, 6.4, -canopy * 0.5], { color: '#fff1d8', intensity: 260, range: 20, when: 'night' });
      for (const x of [-9, 9]) d.at(x, 0, -canopy * 0.45, trolleys);
    });
    c.anchor(`door.${i + 1}`, [0, 0.16, zf - 4]).anchor(`airside.${i + 1}`, [0, 0, zb + 3], Math.PI);
  });
  if (name) b.at(0, h + rise + 1.1, zf - canopy + 1.6, (c) => {
    if (!c.detail) return void c.mat('metal-painted', '#24526b').box(name.length * 2.6, 2.6, 0.3);
    c.mat('led-white', '#e9f6ff').text(name, 2.9, { depth: 0.35, spacing: 0.3, weight: 0.45 }).mat('steel').box(name.length * 2.8, 0.14, 0.14, { y: -0.2, z: 0.25 });
    for (const x of spread(4, name.length * 0.85)) c.box(0.12, 1, 0.12, { x, y: -1.1, z: 0.3 });
  });
}

/** Row of nested luggage trolleys along x. */
export function trolleys(b: B, n = 6): void {
  if (!b.detail) return;
  for (let i = 0; i < n; i++) b.at(i * 0.24, 0, 0, (c) => {
    c.mat('steel').box(0.7, 0.03, 0.5, { y: 0.2 }).box(0.03, 0.75, 0.5, { x: 0.36, y: 0.2 }).mat('metal-painted', '#1f6f8a').box(0.05, 0.05, 0.56, { x: 0.4, y: 0.95 });
  });
}

export interface PierOptions {
  length?: number;
  w?: number;
  /** Gates on each side. */
  gates?: number;
  /** Letter in front of the gate numbers. */
  letter?: string;
  bridges?: boolean;
  /** Reach of the passenger bridges. */
  reach?: number;
}

/** Pier with gates along z: service level below, glazed concourse above, wing roof, passenger bridges on both sides. Anchors `gate.A1` at the door of the aeroplane. */
export function airportPier(b: B, o: PierOptions = {}): void {
  const { length = 150, w = 24, gates = 3, letter = 'A', bridges = true, reach = 22 } = o, f = 4.4, top = 9.6, half = w / 2;
  b.collideBox(w, top, length);
  b.mat('concrete', '#b9b7b0').box(w - 3, f, length - 2, { skip: 'tb' }).mat('metal-painted', '#d9dcdb').box(w, 0.9, length, { y: f - 0.4 });
  b.mat('curtain-wall', '#8fa6ae').box(w - 0.4, top - f - 0.5, length - 0.4, { y: f + 0.5, skip: 'tb' });
  b.mat('metal-painted', '#eceeec');
  bar(b, [[-half - 1.8, top + 1.3], [-half * 0.4, top + 0.2], [0, top + 0.05], [half * 0.4, top + 0.2], [half + 1.8, top + 1.3], [half + 1.8, top + 1.6], [half * 0.4, top + 0.9], [0, top + 1.2], [-half * 0.4, top + 0.9], [-half - 1.8, top + 1.6]], length + 4);
  // Wedge of glass between the wall and the lifted roof.
  b.mat('curtain-wall', '#8fa6ae').box(w - 0.6, 1, length - 0.6, { y: top - 0.1, skip: 'tb' });
  if (b.lod < 2) {
    copies(b, fit(length, 5, 0.3).flatMap((z) => [-1, 1].map((s) => ({ x: s * half, z, ry: (-s * Math.PI) / 2 }))), (c) => c.mat('metal-painted', '#f0f1ef').box(0.18, top - f + 0.8, 0.35, { y: f, z: -0.1 }));
    copies(b, fit(length, 10, 3).flatMap((z) => [-1, 1].map((s) => ({ x: s * (half - 0.5), z }))), (c) => c.mat('concrete', '#c5c3bc').box(0.6, f, 0.6), 12);
    if (b.detail) for (const z of fit(length, 15, 9)) for (const s of [-1, 1]) b.at({ x: s * (half - 1.5), z, ry: (-s * Math.PI) / 2 }, (c) => c.door(3.4, 3, { style: 'roller', leaf: 'metal-painted' }));
  }
  fit(length, length / Math.max(1, gates - 1 || 1), Math.min(length / 3, 18)).slice(0, gates).forEach((z, i) => {
    for (const s of [-1, 1]) b.at({ x: s * half, z, ry: (-s * Math.PI) / 2 }, (c) => {
      const gate = `${letter}${i * 2 + (s > 0 ? 2 : 1)}`;
      if (c.lod < 2) c.mat('metal-painted', '#f0c02c').box(2.4, 1.9, 0.3, { x: -4.2, y: 5.6, z: -0.35 }).sign(gate, 2.2, 1.7, { x: -4.2, y: 5.7, z: -0.52, background: '#f0c02c', color: '#17191b', glow: 1 });
      if (bridges) c.at(0, 0, 0, (d) => jetBridge(d, { reach, gate, floor: f + 0.5 }));
      else c.anchor(`gate.${gate}`, [0, 0, -8]);
      if (c.detail) c.light([-6, 8, -2.5], { color: '#fff3df', intensity: 320, range: 28, when: 'night' });
    });
  });
}

/** Passenger bridge from a wall at z = 0 towards -Z: rotunda on a column, two telescoping tunnels, cab, wheeled lift column. Anchor `gate.<gate>` at the open end. */
export function jetBridge(b: B, o: { reach?: number; floor?: number; door?: number; turn?: number; gate?: string } = {}): void {
  const { reach = 22, floor = 4.9, door = 3.5, turn = 0.32, gate = '1' } = o, l = reach - 5, tilt = Math.atan((floor - door) / l), skin = '#e4e6e4';
  b.mat('metal-painted', skin).box(2.6, 2.7, 3.4, { y: floor, z: -1.7 }).cylinder(1.9, 3, { y: floor - 0.15, z: -4, segments: 14 }).mat('concrete', '#b9b7b0').cylinder(0.65, floor, { z: -4, segments: 10 });
  b.collideCylinder(0.7, floor, { z: -4 });
  b.at({ y: floor, z: -4, ry: turn }, (c) => {
    c.at({ rx: -tilt }, (d) => {
      d.mat('metal-painted', skin).box(2.5, 2.7, l * 0.55, { z: -l * 0.275 }).box(2.9, 3, l * 0.55, { y: -0.15, z: -l * 0.72 }).collideBox(2.9, 3, l, { y: -0.15, z: -l / 2 });
      if (d.lod === 2) return;
      d.mat('window').box(2.54, 0.8, l * 0.42, { y: 1.2, z: -l * 0.24, skip: 'tb' }).box(2.94, 0.8, l * 0.48, { y: 1.2, z: -l * 0.72, skip: 'tb' });
      if (d.detail) { d.mat('metal-painted', '#b9bfbf'); for (const z of fit(l, 2.6, 0.4)) d.box(z > -l * 0.05 ? 2.62 : 3, 2.9, 0.14, { y: -0.1, z: z - l / 2 }); }
    });
    const drop = door - floor;
    c.at(0, drop, -l, (d) => {
      d.mat('metal-painted', skin).cylinder(1.75, 2.9, { y: -0.1, segments: 12 }).at({ ry: -0.5 }, (e) => {
        e.mat('metal-painted', '#cfd4d3').box(3, 2.8, 2.2, { y: -0.05, z: -1.4 }).mat('rubber', '#2f3336').box(3.3, 3, 0.5, { y: -0.12, z: -2.6 });
        if (e.detail) e.mat('glass-lit', '#ffe7bd').box(2.2, 2.2, 0.06, { y: 0.1, z: -2.86 }).mat('window').box(3.04, 0.9, 1.4, { y: 1.2, z: -1.4, skip: 'tb' });
        e.anchor(`gate.${gate}`, [0, 0, -3.1]);
      });
    });
    // Lift column with two wheels.
    c.at(0, -floor, -l * 0.8, (d) => {
      d.mat('metal-painted', '#7d868b').mirrorX((e) => e.box(0.35, floor + 1.6, 0.35, { x: 1.75, y: 0.7 })).box(3.8, 0.4, 0.5, { y: 0.75 }).collideBox(3.8, floor, 0.6);
      if (d.lod < 2) for (const x of [-0.55, 0.55]) d.at({ x, y: 0.5, rz: Math.PI / 2 }, (e) => e.mat('rubber').cylinder(0.5, 0.35, { y: -0.17, segments: 14 }));
      if (d.detail) d.at({ x: 1.95, y: 1.4 }, (e) => e.mat('led-amber').sphere(0.1, { segments: 6 }));
    });
  });
}

/** Control tower: slender flared shaft like a tulip (`tulip`) or concrete stem with a round basket (`basket`), slanted glass cab, aerials, red obstacle lamps. */
export function controlTower(b: B, o: { h?: number; style?: 'tulip' | 'basket'; base?: number; color?: string } = {}): void {
  const { h = 64, style = 'tulip', base = 5.4, color = '#e9ebe9' } = o, n = [36, 16, 8][b.lod]!, cab = h - 7, R = base * 1.18;
  if (style === 'tulip') {
    const p: Vec2[] = [[base * 1.5, 0], [base * 1.12, h * 0.08], [base * 0.78, h * 0.24], [base * 0.62, h * 0.46], [base * 0.66, h * 0.62], [base * 0.95, h * 0.77], [R * 1.12, cab - 2], [R * 1.14, cab]];
    b.mat('metal-painted', color).lathe(p, { segments: n });
    // Dark glazed slots between the petals.
    if (b.lod < 2) b.mat('glass-dark', '#3d5561').ring(5, 0, (c) => {
      const s = p.map(([r, y], i) => ({ r: r + 0.05, y, w: [2.6, 1.7, 1, 0.7, 0.9, 1.6, 2.1, 0.4][i]! }));
      for (let i = 0; i < s.length - 1; i++) { const q = s[i]!, t = s[i + 1]!; c.quad([q.w / 2, q.y, -q.r], [-q.w / 2, q.y, -q.r], [-t.w / 2, t.y, -t.r], [t.w / 2, t.y, -t.r]); }
    });
  } else {
    b.mat('concrete', '#c8c4b9').cylinder(base * 0.62, cab - 6, { segments: n, top: base * 0.54 });
    b.lathe([[base * 0.54, cab - 8], [R * 1.1, cab - 5], [R * 1.1, cab]], { segments: n });
    if (b.lod < 2) b.mat('window').cylinder(R * 1.12, 1.7, { y: cab - 3.6, segments: n, caps: false }).mat('metal-painted', '#a63a2c').cylinder(R * 1.13, 0.5, { y: cab - 1.1, segments: n, caps: false });
  }
  b.collideCylinder(base * (style === 'tulip' ? 1.2 : 0.7), h * 0.3);
  b.mat('metal-painted', '#b5bbbb').cylinder(R * 1.24, 0.4, { y: cab, segments: n });
  b.mat('glass-dark', '#2f5a63').cylinder(R * 0.9, 3.6, { y: cab + 0.4, top: R * 1.1, segments: n, caps: false });
  b.mat('metal-painted', color).cylinder(R * 1.2, 0.8, { y: cab + 4, segments: n, top: R * 1.05 }).cylinder(R * 0.5, 1.1, { y: cab + 4.8, segments: n });
  if (b.lod < 2) {
    b.mat('metal-painted', '#39424a').ring(12, 0, (c) => c.tube([[0, cab + 0.4, -R * 0.91], [0, cab + 4, -R * 1.11]], 0.09, { segments: 4 }));
    b.mat('steel').cylinder(0.12, 7, { y: cab + 5.9, top: 0.04, segments: 6 }).mat('led-red').sphere(0.28, { y: cab + 12.8, segments: 8 });
  }
  if (!b.detail) return;
  b.mat('steel').balustrade(circle(R * 1.2, 24).map(([x, z]) => [x, cab + 0.4, -z] as const) as never, { closed: true, h: 1, post: 2, step: 0.5 });
  for (const [x, z] of [[2, 1], [-1.8, 1.4], [0.6, -2.2]] as const) b.cylinder(0.05, 3.6, { x, y: cab + 5.8, z, segments: 5 });
  b.at({ x: -1.2, y: cab + 6, z: -1 }, (c) => c.greeble('dish'));
  b.mat('led-red').ring(4, R * 1.18, (c) => c.sphere(0.16, { y: cab + 4.8, segments: 6 })).mat('lamp', '#ffdfae').cylinder(R * 0.7, 0.06, { y: cab + 3.8, segments: 20 });
  b.light([0, cab + 3, 0], { color: '#ffd9a0', intensity: 90, range: 14, when: 'night' }).light([0, cab + 12.8, 0], { color: '#ff3b2a', intensity: 60, range: 18, when: 'night' });
  b.at({ z: -base * (style === 'tulip' ? 1.42 : 0.62) }, (c) => c.door(1.6, 2.4, { style: 'glass', surround: 0.15 })).anchor('door.main', [0, 0, -base * 1.5 - 1.2]);
}
