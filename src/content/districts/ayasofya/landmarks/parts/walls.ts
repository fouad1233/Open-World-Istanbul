import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';
import type { Parts } from '@kit/ottoman/index.ts';

/** Rose render of the great walls, the paler patches of the west side, bare brick. */
export const ROSE = '#d2ab9b', PALE = '#d9c5ab', BRICK = '#b57a62', TRIM = '#dcc4ae';

/** Round-arched Byzantine window: `x` from the middle of the wall, positive to +X; `y` = sill. */
export interface RoundWindow { x: number; y: number; w: number; h: number; blind?: boolean }

/** Outline of a round-headed opening, clockwise as seen from −Z. */
export function arched(w: number, h: number, n: number): Vec2[] {
  const r = w / 2, spring = Math.max(0, h - r);
  return [[-r, 0], ...Array.from({ length: n + 1 }, (_, i): Vec2 => [-r * Math.cos((Math.PI * i) / n), spring + r * Math.sin((Math.PI * i) / n)]), [r, 0]];
}

export const flat = (b: ModelBuilderApi, pts: readonly Vec2[], x = 0, y = 0, z = 0): void => void b.polygon(pts.map(([px, py]): Vec3 => [x + px, y + py, z]));

/** Pane with a pale stone grille, a lip of render round the arch and a sill; the wall face lies on z = 0, the pane `deep` metres behind it. */
export function pane(b: ModelBuilderApi, w: number, h: number, deep: number, blind = false): void {
  const n = b.lod ? 4 : 10, z = b.lod ? -0.04 : deep;
  if (blind) b.mat('plaster-worn', '#bb8d78');
  else b.mat('window');
  flat(b, arched(w, h, n), 0, 0, z);
  if (b.lod) return;
  if (!blind) {
    b.mat('limestone-pale', '#cfc4b0');
    const cols = Math.max(2, Math.round(w / 0.62)), rows = Math.max(2, Math.round(h / 0.8));
    const headAt = (x: number): number => h - w / 2 + Math.sqrt(Math.max(0, (w / 2) ** 2 - x * x));
    for (let i = 1; i < cols; i++) { const x = -w / 2 + (w * i) / cols; b.box(0.1, headAt(x), 0.07, { x, z: z - 0.05, skip: 'tbk' }); }
    for (let i = 1; i < rows; i++) {
      const y = (h * i) / rows, over = y - (h - w / 2);
      b.box(over > 0 ? 2 * Math.sqrt(Math.max(0.01, (w / 2) ** 2 - over * over)) : w, 0.1, 0.07, { y, z: z - 0.05, skip: 'lrk' });
    }
  }
  b.mat('plaster', TRIM);
  const inner = arched(w, h, n), outer = arched(w + 0.44, h + 0.22, n), t = -0.09;
  for (let i = 0; i < inner.length - 1; i++) {
    const [a, c, d, e] = [inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!];
    if (Math.hypot(a[0] - c[0], a[1] - c[1]) < 0.01) continue;
    b.quad([e[0], e[1], t], [d[0], d[1], t], [c[0], c[1], t], [a[0], a[1], t]);
    b.quad([e[0], e[1], 0], [d[0], d[1], 0], [d[0], d[1], t], [e[0], e[1], t]);
  }
  b.box(w + 0.6, 0.18, 0.26, { y: -0.18, z: -0.12, skip: 'k' });
}

/** A wall from y = 0 with cut windows; its outer face lies on z = 0 and looks to −Z. */
export function wall(b: ModelBuilderApi, parts: Parts, o: { len: number; h: number; windows?: readonly RoundWindow[]; tint?: string; mat?: string; deep?: number; doors?: readonly OpeningSpec[] }): void {
  const deep = o.deep ?? 0.55, wins = o.windows ?? [];
  b.mat(o.mat ?? 'plaster', o.tint ?? ROSE);
  if (b.lod === 0) b.wall(o.len, o.h, deep + 0.1, [...wins.map((s): OpeningSpec => ({ x: o.len / 2 - s.x, y: s.y, w: s.w, h: s.h, shape: 'round' })), ...(o.doors ?? [])], { glass: 'none', frame: 'none', reveal: deep });
  else b.quad([o.len / 2, 0, 0], [-o.len / 2, 0, 0], [-o.len / 2, o.h, 0], [o.len / 2, o.h, 0]);
  for (const s of wins) {
    if (b.lod < 2) parts.add(`pane${s.w},${s.h},${deep}${s.blind ? 'b' : ''}`, { x: s.x, y: s.y, z: 0 }, (p) => pane(p, s.w, s.h, deep, s.blind));
    else if (s.w * s.h > 9 && !s.blind) { b.mat('window'); flat(b, arched(s.w * 1.2, s.h, 3), s.x, s.y, -0.05); }
  }
}

/** Even row of windows. */
export const row = (count: number, pitch: number, y: number, w: number, h: number, x = 0): RoundWindow[] => Array.from({ length: count }, (_, i) => ({ x: x + (i - (count - 1) / 2) * pitch, y, w, h }));

/** The three-part window of the galleries: a high light between two lower ones. */
export const triple = (x: number, y: number, w: number, h: number): RoundWindow[] => [{ x: x - w * 1.25, y, w, h: h * 0.86 }, { x, y, w, h }, { x: x + w * 1.25, y, w, h: h * 0.86 }];
