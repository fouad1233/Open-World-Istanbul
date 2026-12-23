import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { Deck, Stretch } from './deck.ts';
import { bar, slab } from './shapes.ts';

/** `aero` flat steel box with pointed edges, `box` concrete box with wide cantilevers, `twin-box` two of them, `beams` row of I-beams, `slab` thick plate, `truss` steel lattice girders. */
export type GirderKind = 'aero' | 'box' | 'twin-box' | 'beams' | 'slab' | 'truss';

export interface GirderOptions extends Stretch {
  kind?: GirderKind;
  /** Depth of the girder; a function of `s` for girders that grow towards the piers. */
  depth?: number;
  /** Depth at the piers, reached by a curve over every span; needs `span`. */
  haunch?: number;
  span?: number;
  /** Width of the body; default the deck. */
  width?: number;
  /** Space between the road surface and the top of the girder: the deck of the map lies there. */
  gap?: number;
  color?: string;
  mat?: string;
}

/** The load-bearing body below the road surface. */
export function girder(b: ModelBuilderApi, deck: Deck, opts: GirderOptions = {}): void {
  const { kind = 'box', width = deck.width, gap = 0.14, from = 0, to = deck.length } = opts;
  const depth = opts.depth ?? { aero: 3, box: 2.4, 'twin-box': 2.4, beams: 1.6, slab: 0.9, truss: 4 }[kind];
  const w = width / 2, top = -gap, bottom = -gap - depth, at = { from, to };
  b.mat(opts.mat ?? (kind === 'aero' || kind === 'truss' ? 'metal-painted' : 'concrete'), opts.color ?? (kind === 'aero' ? '#9aa3a8' : kind === 'truss' ? '#66736f' : '#b4b0a6'));
  if (kind === 'aero') {
    deck.sweep(b, [[-w * 0.66, bottom], [w * 0.66, bottom], [w, top - depth * 0.38], [w * 0.93, top], [-w * 0.93, top], [-w, top - depth * 0.38]], at);
    return;
  }
  if (opts.haunch && opts.span) {
    haunched(b, deck, { ...at, w, top, depth, haunch: opts.haunch, span: opts.span });
    return;
  }
  if (b.lod === 2 || kind === 'slab') {
    deck.sweep(b, b.lod === 2 ? slab(-w, bottom, w, top) : [[-w * 0.8, bottom], [w * 0.8, bottom], [w, top - 0.3], [w, top], [-w, top], [-w, top - 0.3]], at);
    return;
  }
  const wing = 0.28;
  if (kind === 'box') deck.sweep(b, [[-w * 0.42, bottom], [w * 0.42, bottom], [w * 0.55, top - 0.5], [w, top - wing], [w, top], [-w, top], [-w, top - wing], [-w * 0.55, top - 0.5]], at);
  else if (kind === 'twin-box') {
    deck.sweep(b, slab(-w, top - wing, w, top), at);
    for (const k of [-1, 1]) deck.sweep(b, [[k * w * 0.52 - w * 0.2, bottom], [k * w * 0.52 + w * 0.2, bottom], [k * w * 0.52 + w * 0.27, top - wing], [k * w * 0.52 - w * 0.27, top - wing]], at);
  } else if (kind === 'beams') {
    deck.sweep(b, slab(-w, top - wing, w, top), at);
    const n = Math.max(2, Math.round(width / 2.6)), step = (width - 1.4) / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = -w + 0.7 + i * step;
      if (b.lod === 1) deck.sweep(b, slab(x - 0.3, bottom, x + 0.3, top - wing), at);
      else deck.sweep(b, [[x - 0.35, bottom], [x + 0.35, bottom], [x + 0.35, bottom + 0.22], [x + 0.11, bottom + 0.4], [x + 0.11, top - wing - 0.15], [x + 0.5, top - wing], [x - 0.5, top - wing], [x - 0.11, top - wing - 0.15], [x - 0.11, bottom + 0.4], [x - 0.35, bottom + 0.22]], at);
    }
  } else truss(b, deck, { ...at, w, top, bottom });
}

/** Box girder whose underside is an arch in every span. */
function haunched(b: ModelBuilderApi, deck: Deck, o: { from: number; to: number; w: number; top: number; depth: number; haunch: number; span: number }): void {
  const spans = Math.max(1, Math.round((o.to - o.from) / o.span)), pieces = [12, 6, 4][b.lod]!, n = spans * pieces;
  const sections = Array.from({ length: n + 1 }, (_, i) => {
    const s = o.from + ((o.to - o.from) * i) / n, t = (i / pieces) % 1, d = o.depth + (o.haunch - o.depth) * (2 * t - 1) ** 2;
    const y = o.top - d;
    const half: Vec2[] = [[-o.w * 0.5, y], [o.w * 0.5, y], [o.w * 0.6, o.top - 0.55], [o.w, o.top - 0.25], [o.w, o.top], [-o.w, o.top], [-o.w, o.top - 0.25], [-o.w * 0.6, o.top - 0.55]];
    return half.map(([x, v]) => deck.at(s, x, v));
  });
  for (let i = 1; i < sections.length; i++) {
    const p = sections[i - 1]!, q = sections[i]!;
    for (let k = 0; k < p.length; k++) {
      const m = (k + 1) % p.length;
      b.quad(p[k]!, p[m]!, q[m]!, q[k]!);
    }
  }
  b.polygon([...sections[0]!].reverse()).polygon(sections[n]!);
}

function truss(b: ModelBuilderApi, deck: Deck, o: { from: number; to: number; w: number; top: number; bottom: number }): void {
  const at = { from: o.from, to: o.to };
  deck.sweep(b, slab(-o.w, o.top - 0.3, o.w, o.top), at);
  const h = o.top - 0.3 - o.bottom, n = Math.max(1, Math.round((o.to - o.from) / h)), f = (o.to - o.from) / n;
  for (const x of [-o.w * 0.85, o.w * 0.85]) {
    deck.sweep(b, slab(x - 0.2, o.bottom, x + 0.2, o.bottom + 0.35), at);
    for (let i = 0; i < n; i++) {
      const s = o.from + i * f, up = i % 2 === 0;
      bar(b, deck.at(s, x, up ? o.bottom + 0.2 : o.top - 0.3), deck.at(s + f, x, up ? o.top - 0.3 : o.bottom + 0.2), 0.25);
      if (b.detail) bar(b, deck.at(s, x, o.bottom + 0.2), deck.at(s, x, o.top - 0.3), 0.18);
    }
  }
}
