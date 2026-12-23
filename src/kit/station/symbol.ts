import type { Vec2 } from '@contracts';
import { type B, arc, circle, plate } from './parts.ts';

/** House colours of the invented transit company of the game. */
export const TRANSIT = { metro: '#0f7d86', tram: '#b3202a', rail: '#1d3f8f', bus: '#d9a21b', ink: '#15181b', white: '#f4f4f1', grey: '#6d757a' } as const;

/** The letter as two bridge towers with the hanging cable between them; about 1 wide, foot at y = 0. */
function letter(): Vec2[] {
  const under = Array.from({ length: 9 }, (_, i): Vec2 => { const x = -0.21 + (0.42 * i) / 8; return [x, 0.06 + 0.36 * (x / 0.21) ** 2]; });
  const over = under.map(([x, y]): Vec2 => [x, y * 0.95 + 0.15]).reverse();
  return [[-0.36, 0], [-0.21, 0], ...under, [0.21, 0], [0.36, 0], [0.36, 0.68], [0.21, 0.68], ...over, [-0.21, 0.68], [-0.36, 0.68]];
}

/** The invented metro symbol, `size` metres high, foot at y = 0: an M made of two bridge towers and their cable on a round lit disc; both sides. */
export function metroSymbol(b: B, size = 0.9, o: { color?: string; glow?: boolean } = {}): void {
  const { color = TRANSIT.metro, glow = true } = o, r = size / 2, n = [36, 16, 8][b.lod]!;
  b.mat('metal-painted', color);
  plate(b, circle(r, n, 0, r), 0.12, { z: 0.06 });
  if (b.lod === 2) return;
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    c.mat(glow ? 'glass-lit' : 'white', '#ffffff');
    if (c.detail) plate(c, circle(r * 0.95, n, 0, r), 0.012, { z: -0.06, holes: [circle(r * 0.86, n, 0, r)] });
    c.at({ y: r * 0.5, s: [size * 0.88, size * 0.75, 1] }, (d) => plate(d, letter(), 0.015, { z: -0.06 }));
  });
}

/** Round badge with the number of a line (`M2`, `T1`), back at z = 0, middle at y = 0. */
export function lineBadge(b: B, line: string, o: { size?: number; color?: string; x?: number; y?: number; z?: number } = {}): void {
  const { size = 0.4, color = '#0b8a4a' } = o, r = size / 2;
  if (b.lod === 2) return;
  b.at({ x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? 0 }, (c) => {
    c.mat('metal-painted', color);
    plate(c, [...arc(r, -Math.PI / 2, Math.PI / 2, 6, r * 0.55), ...arc(r, Math.PI / 2, Math.PI * 1.5, 6, -r * 0.55)], 0.02);
    c.sign(line, size * 1.2, size * 0.72, { y: -size * 0.36, z: -0.024, background: color, color: '#ffffff', glow: 0.7 });
  });
}

/** Tall slab in front of a metro entrance: symbol, station name, badges of the lines; read from both sides. */
export function metroTotem(b: B, o: { name?: string; lines?: ReadonlyArray<readonly [id: string, color: string]>; h?: number; color?: string } = {}): void {
  const { name = 'ÇINARALTI', lines = [['M2', '#0b8a4a']], h = 4.6, color = TRANSIT.metro } = o, w = 1.05, low = h - w - 0.1;
  b.mat('metal-painted', '#2b3034').box(w, low, 0.2, b.detail ? { bevel: 0.02 } : {}).collideBox(w, h, 0.25);
  b.at(0, low + 0.05, 0, (c) => metroSymbol(c, w, { color }));
  if (b.lod === 2) return;
  b.mat('metal-painted', color).box(w + 0.02, 0.1, 0.22, { y: low - 0.1 });
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    c.sign(name, w - 0.1, 0.24, { y: low - 0.5, z: -0.106, background: '#2b3034', color: '#ffffff', glow: 0.9 });
    lines.forEach(([id, tint], i) => lineBadge(c, id, { size: 0.32, color: tint, y: low - 0.85 - i * 0.42, z: -0.102 }));
  });
  b.light([0, low, -0.9], { color: '#dff3f2', intensity: 30, range: 7, when: 'night' });
}

/** Long name board of a station with a colour band and line badges, back at z = 0, `y` lower edge; both sides when `double`. */
export function nameBoard(b: B, name: string, o: { w?: number; h?: number; color?: string; y?: number; z?: number; double?: boolean; background?: string; ink?: string } = {}): void {
  const { w = Math.max(1.8, name.length * 0.27), h = 0.5, color = TRANSIT.metro, background = '#f4f4f1', ink = TRANSIT.ink } = o;
  if (b.lod === 2) return;
  b.at({ y: o.y ?? 0, z: o.z ?? 0 }, (c) => {
    c.mat('metal-painted', color).box(w, h, 0.07, { z: -0.035 });
    const face = (d: B): void => void d.sign(name, w - 0.04, h * 0.78, { y: h * 0.18, z: -0.042, background, color: ink, glow: 0.75 });
    face(c);
    if (o.double) c.at({ z: -0.07, ry: Math.PI }, face);
  });
}
