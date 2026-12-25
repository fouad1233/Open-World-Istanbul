import type { Vec2 } from '@contracts';
import { poster, POSTERS } from '../props/street/adverts.ts';
import { departureBoard, ticketMachine } from '../props/street/stops.ts';
import { escalator } from '../towers/escalator.ts';
import { turnstiles } from '../waterfront/pier-parts.ts';
import { stairFlight } from './footbridge.ts';
import { type B, PLATFORM, arc, copies, fit, glassPane, lampLine, plate, platformBench, spread } from './parts.ts';
import { railTrack } from './railway.ts';
import { TRANSIT, lineBadge, metroSymbol } from './symbol.ts';

export interface MetroHallOptions {
  name?: string;
  line?: string;
  /** Terminus shown on the displays, one per direction. */
  towards?: readonly [string, string];
  /** Colour of the line: bands, benches, columns. */
  color?: string;
  length?: number;
  /** Width of the platform between the tracks. */
  width?: number;
  /** Glass doors along the platform edge. */
  doors?: boolean;
  /** `vault` = one arch over tracks and platform (deep station), `flat` = slab on tiled columns (cut and cover). */
  roof?: 'vault' | 'flat';
  tile?: string;
}

/** Track side of a bored tunnel: dark tube of `length` metres that starts at z = 0 and runs to +Z, with a lit ring at the mouth; rail head at y = 0. */
export function tunnelMouth(b: B, o: { r?: number; length?: number; ring?: string } = {}): void {
  const { r = 2.55, length = 14, ring = '#c9c5bb' } = o, n = [20, 10, 6][b.lod]!, cy = r - 0.75, low = -1.05;
  const pts = arc(r, low, Math.PI - low, n, 0, cy);
  b.mat('concrete-dark', '#2b2a29');
  for (let i = 0; i < n; i++) { const p = pts[i]!, q = pts[i + 1]!; b.quad([p[0], p[1], length], [q[0], q[1], length], [q[0], q[1], 0], [p[0], p[1], 0]); }
  b.mat('black').box(r * 2, r * 2, 0.1, { y: -0.75, z: length });
  b.mat('concrete', ring);
  plate(b, [...arc(r + 0.28, low, Math.PI - low, n, 0, cy), ...arc(r, low, Math.PI - low, n, 0, cy).reverse()], 0.25);
  if (!b.detail) return;
  b.at(0, 0, length / 2, (c) => railTrack(c, { length, bed: 'slab' }));
  for (let z = 3; z < length; z += 5) b.mat('led-amber').box(0.05, 0.14, 0.2, { x: -r * 0.93, y: cy, z });
  b.mat('led-red').box(0.05, 0.16, 0.16, { x: r * 0.8, y: cy + 0.4, z: 0.6 }).mat('rubber');
  for (const y of [1.4, 1.6, 1.8]) b.box(0.05, 0.05, length, { x: r * 0.95, y, z: length / 2 });
}

/** Row of platform screen doors along z, glass towards the track at -X; every fourth bay slides (`psd.N`). */
export function platformDoors(b: B, o: { length?: number; bay?: number; h?: number; full?: boolean; color?: string } = {}): void {
  const { length = 60, bay = 1.6, full = false, h = full ? 2.9 : 1.55, color = '#aeb6b9' } = o, n = Math.round(length / bay), step = length / n;
  b.collideBox(0.16, h, length);
  if (b.lod === 2) return void b.mat('window').box(0.1, h, length);
  b.mat('metal-painted', color).box(0.18, 0.14, length).box(0.2, full ? 0.4 : 0.1, length, { y: h });
  b.mat('glass', '#b4cdd2').box(0.03, h - 0.14, length, { y: 0.14 });
  copies(b, spread(n + 1, step).map((z) => ({ x: 0, z })), (c) => c.mat('metal-painted', color).box(0.14, h, 0.07));
  if (b.detail) for (let i = 2; i < n; i += 4) { const z = -length / 2 + (i + 0.5) * step; b.mat('line-yellow').box(0.19, 0.1, step, { y: h - 0.12, z }).mat('led-green').box(0.21, 0.05, 0.16, { y: h + 0.02, z }); b.anchor(`psd.${(i - 2) / 4 + 1}`, [0.6, 0, z], Math.PI / 2); }
}

/** Tiled column of a metro hall with a colour band and the name of the station on it. */
export function metroColumn(b: B, h: number, o: { r?: number; color?: string; round?: boolean } = {}): void {
  const { r = 0.42, color = TRANSIT.metro, round = true } = o;
  if (round) b.mat('facade-mosaic', '#e2ddd0').cylinder(r, h, { segments: b.detail ? 18 : 8, caps: false });
  else b.mat('tile-white').box(r * 2, h, r * 2, { skip: 'tb' });
  if (b.lod === 2) return;
  b.mat('steel').cylinder(r + 0.03, 0.18, { segments: b.detail ? 18 : 8 });
  b.mat('metal-painted', color).cylinder(r + (round ? 0.015 : r * 0.42), 0.22, { y: 2.2, segments: b.detail ? 18 : 8 });
}

/** Underground platform hall as a closed set, rail head at y = 0 (floor of the platform at 1.1): island platform between two tracks, tiled walls, vault or slab, tunnel mouths, benches, displays, posters, escalators up at the +Z end. */
export function metroPlatformHall(b: B, o: MetroHallOptions = {}): void {
  const { name = 'ÇINARALTI', line = 'M2', towards = ['YENİKAPI', 'HACIOSMAN'], color = '#0b8a4a', length = 80, width = 10, doors = false, roof = 'vault', tile = 'tile-white' } = o, { h, edge } = PLATFORM.metro;
  const track = width / 2 + edge, wall = track + 2.15, hl = length / 2, top = h + 3.3;
  b.at(0, 0, 0, (c) => { c.mat('terrazzo', '#cfcac0').box(width, 0.14, length, { y: h - 0.14 }).mat('concrete-dark').box(width - 0.3, h, length, { y: -0.45, skip: 'tb' }).collideBox(width, h + 0.5, length, { y: -0.5 }); });
  for (const s of [-1, 1]) {
    b.at(s * track, 0, 0, (c) => railTrack(c, { length, bed: 'slab' }));
    b.mat('concrete-dark', '#5b5955').box(4, 0.1, length, { x: s * track, y: -0.46 }).collideBox(0.4, 6, length, { x: s * (wall + 0.2) });
    // Inner face of the wall behind the track: tiles, colour band, dark foot.
    b.at({ x: s * wall, ry: (s * Math.PI) / 2 }, (c) => {
      const strip = (y0: number, y1: number, m: string, t?: string): void => void c.mat(m, t).quad([hl, y0, 0], [-hl, y0, 0], [-hl, y1, 0], [hl, y1, 0]);
      strip(-0.45, h - 0.1, 'concrete-dark', '#4a4845');
      strip(h - 0.1, h + 1.9, tile);
      strip(h + 1.9, h + 2.35, 'metal-painted', color);
      strip(h + 2.35, top, tile);
      if (c.lod === 2) return;
      for (const x of fit(length, 14, 7)) c.sign(name, 3.2, 0.36, { x, y: h + 1.94, z: -0.02, background: color, color: '#ffffff', glow: 0.9 });
      if (c.detail) for (const [i, x] of fit(length, 14, 14).entries()) c.at(x, h + 0.35, -0.02, (d) => {
        d.mat('steel').box(2.5, 1.45, 0.05, { z: 0.02 });
        d.at(0, 0.06, -0.01, (e) => poster(e, POSTERS[i % POSTERS.length]!, 2.36, 1.33));
      });
    });
  }
  // Ceiling, seen from below.
  const n = roof === 'vault' ? [16, 8, 4][b.lod]! : 1, curve = Array.from({ length: n + 1 }, (_, i): Vec2 => { const x = wall - (2 * wall * i) / n; return [x, top + (roof === 'vault' ? 2.9 * Math.sqrt(Math.max(0, 1 - (x / wall) ** 2 * 0.98)) - 0.4 : 0.5)]; });
  b.mat(roof === 'vault' ? 'stucco-white' : 'metal-painted', roof === 'vault' ? '#e3e0d8' : '#cfd3d3');
  for (let i = 0; i < n; i++) { const p = curve[i]!, q = curve[i + 1]!; b.quad([p[0], p[1], hl], [q[0], q[1], hl], [q[0], q[1], -hl], [p[0], p[1], -hl]); }
  for (const s of [-1, 1]) { const e = curve[s > 0 ? 0 : n]!; if (Math.abs(e[1] - top) > 0.01) b.at({ x: s * wall, ry: (s * Math.PI) / 2 }, (c) => c.quad([hl, top - 0.02, 0], [-hl, top - 0.02, 0], [-hl, e[1], 0], [hl, e[1], 0])); }
  // End walls with the tunnels.
  const cy = 2.55 - 0.75, hole = (x: number): Vec2[] => arc(2.55, -1.05, Math.PI + 1.05, 20, x, cy), outline: Vec2[] = [[-wall, -0.5], [wall, -0.5], ...curve];
  for (const s of [-1, 1]) b.at({ z: s * hl, ry: s > 0 ? 0 : Math.PI }, (c) => {
    c.mat(tile);
    plate(c, outline, 0.3, { z: 0.3, holes: [hole(-track), hole(track)] });
    for (const x of [-track, track]) c.at(x, 0, 0, (d) => tunnelMouth(d));
    c.collideBox(width, 6, 0.4, { y: h, z: 0.2 });
  });
  if (b.lod === 2) return;
  const lift = h, lampY = roof === 'vault' ? h + 4.4 : top + 0.35;
  for (const s of [-1, 1]) {
    b.mat('line-yellow', '#dcae35').box(0.4, 0.016, length, { x: s * (width / 2 - 0.75), y: lift, skip: 'b' }).mat('white').box(0.12, 0.012, length, { x: s * (width / 2 - 0.12), y: lift, skip: 'b' });
    if (doors) b.at({ x: s * (width / 2 - 0.12), y: lift, ry: s < 0 ? 0 : Math.PI }, (c) => platformDoors(c, { length: length - 1 }));
    lampLine(b, length - 2, { x: s * (width / 2 - 1.1), y: lampY, w: 0.22, gap: 13, when: 'always', color: '#f6faff', intensity: 110 });
    if (roof === 'vault') b.mat('metal-painted', '#8d979c').box(0.34, 0.12, length - 1.6, { x: s * (width / 2 - 1.1), y: lampY });
    if (roof === 'vault' && b.detail) for (const z of fit(length, 8, 3)) b.mat('steel').box(0.03, 1.5, 0.03, { x: s * (width / 2 - 1.1), y: lampY + 0.1, z });
  }
  if (roof === 'flat') { copies(b, fit(length, 8, 6).flatMap((z) => [-1.9, 1.9].map((x) => ({ x, y: lift, z }))), (c) => metroColumn(c, top + 0.5 - lift, { color })); for (const z of fit(length, 8, 6)) for (const x of [-1.9, 1.9]) b.collideCylinder(0.44, 3, { x, y: lift, z }); }
  const stairs = hl - 0.4;
  for (const z of fit(length * 0.6, 11, 2)) b.at(0, lift, z - length * 0.12, (c) => {
    for (const s of [-1, 1]) c.at({ z: s * 0.32, ry: s > 0 ? Math.PI : 0 }, (d) => platformBench(d, { w: 2.4, color, mat: 'metal-painted', back: false }));
    c.mat('metal-painted', '#dfe2e2').box(2.4, 0.5, 0.05, { y: 0.45 });
  });
  for (const z of [-length * 0.3, 0, length * 0.18]) b.at(0, lift + 2.7, z, (c) => {
    c.mat('metal-painted', '#2b3034').box(4.6, 0.62, 0.16).mat('steel').box(0.05, roof === 'vault' ? 3 : 1.6, 0.05, { x: -1.9, y: 0.6 }).box(0.05, roof === 'vault' ? 3 : 1.6, 0.05, { x: 1.9, y: 0.6 });
    for (const ry of [0, Math.PI]) c.at({ ry }, (d) => {
      d.sign(`← ${ry ? towards[1] : towards[0]}`, 1.7, 0.28, { x: 1.25, y: 0.17, z: -0.085, background: '#2b3034', color: '#ffffff', glow: 0.9 }).sign(`${ry ? towards[0] : towards[1]} →`, 1.7, 0.28, { x: -1.25, y: 0.17, z: -0.085, background: '#2b3034', color: '#ffffff', glow: 0.9 });
      lineBadge(d, line, { size: 0.42, color, y: 0.31, z: -0.082 });
    });
  });
  for (const [s, z] of [[-1, -length * 0.15], [1, -length * 0.15], [-1, length * 0.08], [1, length * 0.08]] as const) b.at({ x: s * (width / 2 - 1.1), y: lift + 2.35, z, ry: 0 }, (c) => { c.mat('steel').box(0.05, lampY - lift - 2.3, 0.05, { y: 0.4, z: 0.03 }); for (const ry of [0, Math.PI]) c.at({ ry, z: ry ? 0.1 : 0 }, (d) => departureBoard(d, [[line, s < 0 ? towards[0] : towards[1], '2'], [line, s < 0 ? towards[0] : towards[1], '7']], { w: 1.4, h: 0.46 })); });
  // Way up at the +Z end: two escalators and stairs into an opening of the ceiling.
  const rise = 3.9, start = stairs - (rise / Math.tan(Math.PI / 6) + 2.4);
  b.at(0, lift, start, (c) => {
    for (const x of [-1.7, 1.7]) c.at(x, 0, 0, (d) => { escalator(d, { rise, w: 0.95 }); });
    c.at(0, 0, 0.6, (d) => { stairFlight(d, { rise, w: 1.7, color: '#6c767b' }); });
    c.mat('concrete', '#cbc7be').box(5.2, 0.4, 3, { y: rise - 0.4, z: stairs - start - 1.2 });
    c.at(0, 2.95, -0.3, (d) => { d.mat('metal-painted', '#2b3034').box(3.4, 0.5, 0.12).sign('ÇIKIŞ ↑', 1.5, 0.36, { y: 0.07, z: -0.07, background: '#2b3034', color: '#8fe3a4', glow: 1 }).mat('steel').box(0.05, roof === 'vault' ? 3.2 : 1.6, 0.05, { x: -1.3, y: 0.5 }).box(0.05, roof === 'vault' ? 3.2 : 1.6, 0.05, { x: 1.3, y: 0.5 }); });
  });
  b.anchor('platform.1', [-width / 2 + 1, lift, 0], Math.PI / 2).anchor('platform.2', [width / 2 - 1, lift, 0], -Math.PI / 2).anchor('exit', [0, lift, start - 1.5], Math.PI);
}

export interface ConcourseOptions {
  name?: string;
  w?: number;
  d?: number;
  h?: number;
  color?: string;
  gates?: number;
  machines?: number;
}

/** Ticket level of a metro station as a closed set, floor at y = 0: entrance from -Z, card machines, staff booth, line of turnstiles, columns, escalators down at the +Z end. */
export function metroConcourse(b: B, o: ConcourseOptions = {}): void {
  const { name = 'ÇINARALTI', w = 22, d = 26, h = 3.8, color = TRANSIT.metro, gates = 7, machines = 4 } = o, hw = w / 2, hd = d / 2, wayW = 5.2, down = 7;
  const floor = (m: string, t: string, y: number, up: boolean): void => {
    b.mat(m, t);
    const f = (x0: number, x1: number, z0: number, z1: number): void => void (up ? b.quad([x1, y, z1], [x1, y, z0], [x0, y, z0], [x0, y, z1]) : b.quad([x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1]));
    if (!up) return f(-hw, hw, -hd, hd);
    f(-hw, hw, -hd, hd - down); f(-hw, -wayW / 2, hd - down, hd); f(wayW / 2, hw, hd - down, hd);
  };
  floor('terrazzo', '#cfcac0', 0, true);
  floor('metal-painted', '#d9dcdc', h, false);
  b.collideBox(w, 0.2, d - down, { y: -0.2, z: -down / 2 });
  for (const s of [-1, 1]) b.collideBox(hw - wayW / 2, 0.2, down, { y: -0.2, x: (s * (hw + wayW / 2)) / 2, z: hd - down / 2 });
  const wall = (len: number, at: readonly [number, number], ry: number, open = 0): void => void b.at({ x: at[0], z: at[1], ry }, (c) => {
    // Looks to -Z of its own frame, into the room.
    const part = (x0: number, x1: number, y0: number, y1: number, m: string, t?: string): void => void c.mat(m, t).quad([x1, y0, 0], [x0, y0, 0], [x0, y1, 0], [x1, y1, 0]);
    const sides: Array<readonly [number, number]> = open ? [[-len / 2, -open / 2], [open / 2, len / 2]] : [[-len / 2, len / 2]];
    for (const [a, e] of sides) { part(a, e, 0, 0.2, 'granite', '#5b5955'); part(a, e, 0.2, 2.3, 'tile-white'); part(a, e, 2.3, 2.6, 'metal-painted', color); part(a, e, 2.6, h, 'tile-white'); c.collideBox(e - a, h, 0.3, { x: (a + e) / 2, z: 0.15 }); }
    if (open) part(-open / 2, open / 2, 2.6, h, 'metal-painted', color);
  });
  wall(d, [hw, 0], Math.PI / 2); wall(d, [-hw, 0], -Math.PI / 2); wall(w, [0, hd], 0); wall(w, [0, -hd], Math.PI, 7);
  if (b.lod === 2) return;
  const line = -hd * 0.12;
  b.at(-((w - (gates + 1) * 0.92) / 2 - 2.6), 0, line, (c) => turnstiles(c, { count: gates, color }));
  const gx = -((w - (gates + 1) * 0.92) / 2 - 2.6), ends: Array<readonly [number, number]> = [[-hw, gx - (gates * 0.92) / 2 - 0.13], [gx + (gates * 0.92) / 2 + 0.13, hw]];
  for (const [a, e] of ends) if (e - a > 0.4) { glassPane(b, e - a, 1.5, { x: (a + e) / 2, z: line }); b.collideBox(e - a, 1.5, 0.1, { x: (a + e) / 2, z: line }); }
  // Staff booth beside the gates.
  b.at({ x: hw - 2.1, z: line - 1.2 }, (c) => { c.mat('metal-painted', color).box(2.6, 1, 2.2).mat('glass', '#a9c4c9').box(2.5, 1.35, 2.1, { y: 1, skip: 'tb' }).mat('metal-painted', '#2b3034').box(2.8, 0.35, 2.4, { y: 2.35 }).collideBox(2.6, 2.6, 2.2); c.sign('DANIŞMA', 1.7, 0.26, { y: 2.4, z: -1.21, background: '#2b3034', color: '#ffffff', glow: 1 }); });
  for (const [i, z] of spread(machines, 1.35).entries()) b.at({ x: -hw + 0.45, z: -hd * 0.55 + z, ry: -Math.PI / 2 }, (c) => { ticketMachine(c); c.anchor(`ticket.${i + 1}`, [0, 0, -1], Math.PI); });
  b.at({ x: -hw + 0.03, y: 2.68, z: -hd * 0.55, ry: -Math.PI / 2 }, (c) => c.sign('BİLET VE DOLUM', 4.2, 0.42, { background: color, color: '#ffffff', glow: 1 }));
  const cols = fit(d - down, 6.5, 3.2).map((z) => z - down / 2).filter((z) => Math.abs(z - line) > 1.5);
  for (const z of cols) for (const x of [-hw * 0.52, hw * 0.52]) b.at(x, 0, z, (c) => { metroColumn(c, h, { color }); c.collideCylinder(0.44, h); });
  b.at(0, 0, hd - down, (c) => {
    const rise = 4.6;
    for (const x of [-1.7, 1.7]) c.at({ x, y: -rise, z: rise / Math.tan(Math.PI / 6) + 2.4, ry: Math.PI }, (e) => { escalator(e, { rise, w: 0.95 }); });
    c.at({ y: -rise, z: 2 * Math.round(rise / 2 / 0.165) * 0.3 + 1.5, ry: Math.PI }, (e) => { stairFlight(e, { rise, w: 1.7, color: '#6c767b' }); });
    c.mat('concrete', '#c9c5bb').mirrorX((e) => e.quad([wayW / 2, -rise, 0], [wayW / 2, 0, 0], [wayW / 2, 0, down], [wayW / 2, -rise, down]));
    c.mat('concrete', '#8f8c85').quad([wayW / 2, -rise, down], [wayW / 2, 0, down], [-wayW / 2, 0, down], [-wayW / 2, -rise, down]);
    for (const s of [-1, 1]) glassPane(c, down, 1.1, { x: s * (wayW / 2 + 0.05), z: down / 2, ry: Math.PI / 2 });
    c.at(0, 2.5, 0, (e) => { e.mat('metal-painted', '#2b3034').box(4.8, 0.55, 0.14).sign(`${name}  ·  TRENLER ↓`, 4.2, 0.36, { y: 0.09, z: -0.08, background: '#2b3034', color: '#ffffff', glow: 1 }).mat('steel').mirrorX((f) => f.box(0.05, h - 3.05, 0.05, { x: 2, y: 0.55 })); });
  });
  for (const x of spread(4, w / 4)) lampLine(b, d - 1.5, { x, y: h, w: 0.24, gap: 9, when: 'always', color: '#f6faff', intensity: 70 });
  b.at({ y: 2.75, z: -hd + 0.02, ry: Math.PI }, (c) => { c.at(0, 0.02, 0, (e) => metroSymbol(e, 0.9, { color })); });
  if (b.detail) for (const [i, z] of [-hd * 0.6, -hd * 0.1, hd * 0.4].entries()) b.at({ x: hw - 0.03, y: 0.6, z, ry: Math.PI / 2 }, (c) => { c.mat('steel').box(2.1, 1.5, 0.05, { z: 0.01 }); c.at(0, 0.08, -0.03, (e) => poster(e, POSTERS[(i + 3) % POSTERS.length]!, 1.96, 1.34)); });
  b.anchor('door.main', [0, 0, -hd + 1], Math.PI).anchor('platforms', [0, 0, hd - down - 1], Math.PI);
}
