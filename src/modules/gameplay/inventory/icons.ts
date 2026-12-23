import type { IconLayer, IconPaint, IconSet } from '@contracts/ext/inventory.ts';

/** The one palette of all item icons. */
const PAINT: Readonly<Record<IconPaint, string>> = {
  ink: '#262a36', white: '#ffffff', paper: '#e6d7b9', shade: 'rgb(30 18 12 / .2)', steel: '#c6d0d6', 'steel-d': '#84929c', glass: 'rgb(196 228 236 / .62)',
  bread: '#e5a24d', 'bread-d': '#bd712c', crust: '#8a4a1f', seed: '#fbe8b8', cream: '#fff0ce', 'cream-d': '#e9cd97', butter: '#ffd873', yellow: '#fac42d', orange: '#f28a2c',
  red: '#dc3b30', 'red-d': '#a22527', pink: '#f28db0', tea: '#b8371a', coffee: '#4a2c21', meat: '#ab603c', 'meat-d': '#723a24', green: '#69ad48', 'green-d': '#3b7a36',
  leaf: '#97cf62', olive: '#7d7b34', blue: '#3178c6', 'blue-d': '#1d4a88', sky: '#8dccee', purple: '#7e4a91', wood: '#b57e4b', 'wood-d': '#7d5230',
};

/** White rim around the whole drawing, like a sticker: every icon reads on every background. */
const RIM = 2.6;

const FALLBACK: readonly IconLayer[] = [['paper', 'M6,11 16,6 26,11V23L16,28 6,23Z'], ['shade', 'M16,16V28L26,23V11Z'], ['wood', 'M6,11 16,16 26,11M16,16V28', 1.2]];

/** Expands `O cx,cy,rx[,ry]` and `R x,y,w,h[,r]` to ordinary SVG path commands. */
export function expandPath(d: string): string {
  return d.replace(/([OR])\s*([-\d.,\s]+)/g, (_, kind: string, list: string) => {
    const n = list.trim().split(/[\s,]+/).map(Number);
    if (kind === 'O') {
      const [x = 0, y = 0, rx = 1, ry = rx] = n;
      return `M${x - rx},${y}a${rx},${ry} 0 1 0 ${2 * rx},0a${rx},${ry} 0 1 0 ${-2 * rx},0Z`;
    }
    const [x = 0, y = 0, w = 1, h = 1, r = 0] = n;
    return r
      ? `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - w}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - h}a${r},${r} 0 0 1 ${r},${-r}Z`
      : `M${x},${y}h${w}v${h}h${-w}Z`;
  });
}

export function drawIcon(layers: readonly IconLayer[]): string {
  const paths = layers.map(([paint, d, line]) => ({ color: PAINT[paint], d: expandPath(d), line, rim: paint !== 'shade' }));
  const rim = paths.filter((p) => p.rim).map((p) => `<path d="${p.d}" stroke-width="${(p.line ?? 0) + RIM}"${p.line ? ' fill="none"' : ''}/>`).join('');
  const body = paths.map((p) => (p.line ? `<path d="${p.d}" fill="none" stroke="${p.color}" stroke-width="${p.line}"/>` : `<path d="${p.d}" fill="${p.color}"/>`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><g fill="#fffaf0" stroke="#fffaf0">${rim}</g>${body}</svg>`;
}

/** Drawings of all item packs; each one becomes markup once, when it is first needed. */
export class IconBook {
  readonly #drawings: IconSet;
  readonly #ready = new Map<string, string>();

  constructor(sets: readonly IconSet[]) {
    this.#drawings = Object.assign({}, ...sets) as IconSet;
  }

  has(icon: string): boolean {
    return icon in this.#drawings;
  }

  svg(icon: string): string {
    let svg = this.#ready.get(icon);
    if (!svg) this.#ready.set(icon, (svg = drawIcon(this.#drawings[icon] ?? FALLBACK)));
    return svg;
  }
}
