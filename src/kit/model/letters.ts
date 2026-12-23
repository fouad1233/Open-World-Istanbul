/**
 * Raised block letters. Every glyph is a few strokes drawn with a broad pen, so one small table gives the whole
 * Turkish and English alphabet. Capital height = 1; small letters are 0.66 high.
 *
 * Table: width, then strokes. `x,y` = corner, `@cx,cy,rx,ry,from,to` = arc in degrees, `!x,y` = dot, `o` at the end = closed.
 */
import type { Vec2 } from '@contracts';

const BOWL = '@.25,.33,.25,.33,0,360 o';
const BREVE = (x: number, y: number): string => `@${x},${y + 0.12},.13,.1,190,350`;
const DOTS = (x: number, y: number): string => `!${x - 0.12},${y}|!${x + 0.12},${y}`;
const TAIL = (x: number): string => `${x},0 ${x},-.1 @${x - 0.02},-.17,.09,.07,75,-100`;
const HAT = (x: number, y: number): string => `${x - 0.13},${y} ${x},${y + 0.12} ${x + 0.13},${y}`;

const G = '@.32,.5,.32,.5,48,354 .36,.45', S = '@.29,.76,.26,.24,40,270 @.29,.26,.29,.26,90,-140', C = '@.32,.5,.32,.5,46,314';
const U = '0,1 0,.3 @.3,.3,.3,.3,180,360 .6,1', O = '@.34,.5,.34,.5,0,360 o', A = '0,0 .32,1 .64,0|.12,.33 .52,.33', E = '.5,1 0,1 0,0 .5,0|0,.52 .42,.52';
const u = '0,.66 0,.25 @.23,.25,.23,.25,180,360 .46,.66|.46,.66 .46,0', o = '@.27,.33,.27,.33,0,360 o', s = '@.22,.5,.19,.16,40,270 @.22,.17,.21,.17,90,-140', c = '@.27,.33,.27,.33,46,314';
const g = `${BOWL}|.5,.66 .5,-.06 @.25,-.06,.25,.2,0,-155`, e = '.01,.36 .5,.36 @.255,.33,.245,.33,7,312', a = `${BOWL}|.5,.66 .5,0`;

const TABLE: Record<string, [width: number, strokes: string]> = {
  A: [0.64, A], Â: [0.64, `${A}|${HAT(0.32, 1.18)}`], B: [0.56, '0,0 0,1 .28,1 @.28,.76,.24,.24,90,-90 0,.52|.28,.52 @.28,.26,.28,.26,90,-90 0,0'], C: [0.6, C], Ç: [0.6, `${C}|${TAIL(0.34)}`],
  D: [0.6, '0,0 0,1 .2,1 @.2,.5,.4,.5,90,-90 0,0 o'], E: [0.5, E], F: [0.48, '.48,1 0,1 0,0|0,.52 .4,.52'], G: [0.64, G], Ğ: [0.64, `${G}|${BREVE(0.32, 1.16)}`],
  H: [0.6, '0,0 0,1|.6,0 .6,1|0,.52 .6,.52'], I: [0, '0,0 0,1'], İ: [0, '0,0 0,1|!0,1.24'], Î: [0, `0,0 0,1|${HAT(0, 1.18)}`], J: [0.4, '.4,1 .4,.24 @.2,.24,.2,.24,0,-170'], K: [0.56, '0,0 0,1|.54,1 0,.38|.2,.58 .56,0'],
  L: [0.48, '0,1 0,0 .48,0'], M: [0.74, '0,0 0,1 .37,.28 .74,1 .74,0'], N: [0.6, '0,0 0,1 .6,0 .6,1'], O: [0.68, O], Ö: [0.68, `${O}|${DOTS(0.34, 1.24)}`], P: [0.56, '0,0 0,1 .28,1 @.28,.73,.28,.27,90,-90 0,.46'],
  Q: [0.68, `${O}|.42,.24 .68,-.04`], R: [0.58, '0,0 0,1 .28,1 @.28,.73,.28,.27,90,-90 0,.46|.28,.46 .58,0'], S: [0.58, S], Ş: [0.58, `${S}|${TAIL(0.3)}`], T: [0.62, '0,1 .62,1|.31,1 .31,0'],
  U: [0.6, U], Ü: [0.6, `${U}|${DOTS(0.3, 1.24)}`], Û: [0.6, `${U}|${HAT(0.3, 1.18)}`], V: [0.64, '0,1 .32,0 .64,1'], W: [0.92, '0,1 .23,0 .46,.8 .69,0 .92,1'], X: [0.6, '0,0 .6,1|0,1 .6,0'], Y: [0.6, '0,1 .3,.46 .6,1|.3,.46 .3,0'], Z: [0.56, '0,1 .56,1 0,0 .56,0'],
  a: [0.5, a], â: [0.5, `${a}|${HAT(0.27, 0.86)}`], b: [0.5, `0,1 0,0|${BOWL}`], c: [0.5, c], ç: [0.5, `${c}|${TAIL(0.29)}`], d: [0.5, `.5,1 .5,0|${BOWL}`], e: [0.5, e], f: [0.32, '@.28,.8,.16,.2,70,180 .12,0|0,.62 .3,.62'], g: [0.5, g], ğ: [0.5, `${g}|${BREVE(0.25, 0.84)}`],
  h: [0.48, '0,1 0,0|0,.36 @.24,.4,.24,.26,180,0 .48,0'], ı: [0, '0,.66 0,0'], i: [0, '0,.66 0,0|!0,.9'], î: [0, `0,.66 0,0|${HAT(0, 0.86)}`], j: [0.2, '.2,.66 .2,-.08 @.04,-.08,.16,.18,0,-110|!.2,.9'], k: [0.46, '0,1 0,0|.42,.66 0,.24|.16,.4 .46,0'], l: [0, '0,1 0,0'],
  m: [0.8, '0,.66 0,0|0,.38 @.2,.42,.2,.24,180,0 .4,0|.4,.42 @.6,.42,.2,.24,180,0 .8,0'], n: [0.48, '0,.66 0,0|0,.36 @.24,.4,.24,.26,180,0 .48,0'], o: [0.54, o], ö: [0.54, `${o}|${DOTS(0.27, 0.9)}`], p: [0.5, `0,.66 0,-.3|${BOWL}`], q: [0.5, `.5,.66 .5,-.3|${BOWL}`],
  r: [0.32, '0,.66 0,0|0,.34 @.27,.34,.27,.32,180,75'], s: [0.43, s], ş: [0.43, `${s}|${TAIL(0.23)}`], t: [0.32, '.12,.92 .12,.16 @.28,.16,.16,.16,180,290|0,.66 .3,.66'], u: [0.46, u], ü: [0.46, `${u}|${DOTS(0.23, 0.9)}`], û: [0.46, `${u}|${HAT(0.23, 0.86)}`],
  v: [0.5, '0,.66 .25,0 .5,.66'], w: [0.76, '0,.66 .19,0 .38,.56 .57,0 .76,.66'], x: [0.46, '0,0 .46,.66|0,.66 .46,0'], y: [0.5, '0,.66 .26,0|.5,.66 .14,-.3'], z: [0.44, '0,.66 .44,.66 0,0 .44,0'],
  0: [0.58, '@.29,.5,.29,.5,0,360 o'], 1: [0.24, '0,.78 .24,1 .24,0'], 2: [0.56, '@.28,.72,.28,.28,160,-32 0,0 .56,0'], 3: [0.56, '@.27,.76,.25,.24,150,-90 @.27,.26,.29,.26,90,-150'], 4: [0.6, '.44,0 .44,1 0,.28 .6,.28'],
  5: [0.56, '.5,1 .06,1 .02,.52 @.27,.32,.29,.32,130,-150'], 6: [0.58, '@.29,.3,.29,.3,0,360 o|.42,1 .02,.4'], 7: [0.56, '0,1 .56,1 .18,0'], 8: [0.56, '@.28,.76,.24,.24,0,360 o|@.28,.26,.28,.26,0,360 o'], 9: [0.58, '@.29,.7,.29,.3,0,360 o|.16,0 .56,.6'],
  '.': [0, '!0,0'], ',': [0.06, '.06,.02 0,-.16'], ':': [0, '!0,0|!0,.5'], ';': [0.06, '!.06,.5|.06,.02 0,-.16'], '-': [0.3, '0,.42 .3,.42'], '–': [0.5, '0,.42 .5,.42'], "'": [0, '0,1 0,.78'], '’': [0, '0,1 0,.78'], '"': [0.18, '0,1 0,.78|.18,1 .18,.78'], '!': [0, '0,1 0,.32|!0,0'],
  '?': [0.5, '@.25,.74,.25,.26,165,-60 .25,.3|!.25,0'], '/': [0.4, '0,-.05 .4,1.05'], '+': [0.44, '0,.45 .44,.45|.22,.23 .22,.67'], '&': [0.62, '.62,0 .12,.68 @.29,.8,.19,.2,215,-30 .1,.44 @.27,.23,.25,.23,130,340 .6,.46'], '(': [0.2, '@.36,.5,.36,.62,130,230'], ')': [0.2, '@-.16,.5,.36,.62,50,-50'],
  '%': [0.7, '@.14,.8,.14,.2,0,360 o|@.56,.2,.14,.2,0,360 o|.62,1 .08,0'], '*': [0.36, '0,.72 .36,.72|.09,.56 .27,.88|.27,.56 .09,.88'], '=': [0.44, '0,.34 .44,.34|0,.58 .44,.58'],
};

export interface Stroke {
  points: Vec2[];
  closed: boolean;
}

/** Strokes of one character as corner lists, or null when the table does not have it. `fine` = pieces per quarter circle. */
export function glyph(ch: string, fine: number): { width: number; strokes: Stroke[] } | null {
  const entry = TABLE[ch] ?? TABLE[ch.toLocaleUpperCase('tr')];
  if (!entry) return null;
  const strokes = entry[1].split('|').map((text): Stroke => {
    const points: Vec2[] = [];
    let closed = false;
    for (const token of text.trim().split(' ')) {
      if (token === 'o') {
        closed = true;
        points.pop();
      } else if (token.startsWith('@')) {
        const [cx, cy, rx, ry, from, to] = token.slice(1).split(',').map(Number) as [number, number, number, number, number, number];
        const n = Math.max(2, Math.round((Math.abs(to - from) / 90) * fine));
        for (let i = 0; i <= n; i++) {
          const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
          points.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
        }
      } else {
        const [x, y] = token.replace('!', '').split(',').map(Number) as [number, number];
        // A dot is a stroke of no length; the square ends of the pen draw it.
        if (token.startsWith('!')) points.push([x, y - 1e-3], [x, y + 1e-3]);
        else points.push([x, y]);
      }
    }
    return { points: points.filter((q, i) => i === 0 || Math.hypot(q[0] - points[i - 1]![0], q[1] - points[i - 1]![1]) > 1e-4), closed };
  });
  return { width: entry[0], strokes };
}

/** Both edges of a stroke of the given width, with mitred corners and square ends. */
export function edges({ points, closed }: Stroke, width: number): { left: Vec2[]; right: Vec2[] } {
  const n = points.length, half = width / 2;
  const left: Vec2[] = [], right: Vec2[] = [];
  const way = (i: number, j: number): Vec2 => {
    const l = Math.hypot(points[j]![0] - points[i]![0], points[j]![1] - points[i]![1]) || 1;
    return [(points[j]![0] - points[i]![0]) / l, (points[j]![1] - points[i]![1]) / l];
  };
  for (let i = 0; i < n; i++) {
    const before = i > 0 ? way(i - 1, i) : closed ? way(n - 1, 0) : null, after = i < n - 1 ? way(i, i + 1) : closed ? way(n - 1, 0) : null;
    const a = before ?? after!, b = after ?? before!;
    let [nx, ny] = [-(a[1] + b[1]), a[0] + b[0]];
    const l = Math.hypot(nx, ny) || 1;
    [nx, ny] = [nx / l, ny / l];
    // Sharp corners would grow long spikes.
    const reach = Math.min(1.7, 1 / Math.max(0.1, -nx * a[1] + ny * a[0])) * half;
    let [x, y] = points[i]!;
    if (!before) [x, y] = [x - b[0] * half, y - b[1] * half];
    if (!after) [x, y] = [x + a[0] * half, y + a[1] * half];
    left.push([x + nx * reach, y + ny * reach]);
    right.push([x - nx * reach, y - ny * reach]);
  }
  return { left, right };
}
