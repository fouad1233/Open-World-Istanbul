import type { LocalText } from '@contracts';
import type { ActivityFrame } from '@contracts/ext/activities.ts';
import { face, type Tile } from './rules.ts';

export const SLOTS = 30, ROW = 15;
const COLORS = ['#c8202c', '#1f5fae', '#20242a', '#d58a10'];
/** Wall of colour behind the table. */
const CLOTH = ['#1c6b4f', '#0f4634'];

export interface Layout { x: number; y: number; tile: { w: number; h: number }; rack: { x: number; y: number; w: number; h: number }; deck: Box; left: Box; mine: Box; w: number; h: number }
export interface Box { x: number; y: number; w: number; h: number }

export interface View {
  rack: ReadonlyArray<Tile | null>;
  indicator: Tile;
  deck: number;
  /** Top of the pile each seat has thrown: 0 = player, then to the right. */
  thrown: ReadonlyArray<Tile | null>;
  turn: number;
  names: ReadonlyArray<LocalText>;
  cursor: number | 'deck' | 'left' | null;
  picked: number | null;
  phase: 'draw' | 'throw' | 'wait';
  drag: { tile: Tile; x: number; y: number } | null;
  /** Open racks at the end. */
  shown: ReadonlyArray<readonly Tile[] | null>;
}

export function layout(f: ActivityFrame): Layout {
  const { x, y, w, h } = f.free, tw = Math.min(w / 15.8, h / 9.4, 54), th = tw * 1.42, rw = tw * 15.6, rh = th * 2.5;
  const rack = { x: x + (w - rw) / 2, y: y + h - rh, w: rw, h: rh }, mid = { x: x + w / 2, y: y + (h - rh) * 0.52 }, big = tw * 1.15, bigH = big * 1.42;
  return {
    x, y, w, h, tile: { w: tw, h: th }, rack,
    deck: { x: mid.x + big * 0.25, y: mid.y - bigH / 2, w: big, h: bigH },
    left: { x: rack.x + tw * 0.4, y: rack.y - bigH - tw * 0.5, w: big, h: bigH },
    mine: { x: rack.x + rack.w - big - tw * 0.4, y: rack.y - bigH - tw * 0.5, w: big, h: bigH },
  };
}

export function slotBox(l: Layout, i: number): Box {
  const row = Math.floor(i / ROW), col = i % ROW;
  return { x: l.rack.x + l.tile.w * (0.3 + col), y: l.rack.y + l.tile.h * (0.16 + row * 1.16), w: l.tile.w, h: l.tile.h };
}

export function inside(b: Box, x: number, y: number, more = 0): boolean {
  return x >= b.x - more && x <= b.x + b.w + more && y >= b.y - more && y <= b.y + b.h + more;
}

export function paintTile(f: ActivityFrame, b: Box, tile: Tile | null, opts: { back?: boolean; bright?: boolean; lift?: number } = {}): void {
  const { g } = f, x = b.x + b.w * 0.04, y = b.y - (opts.lift ?? 0), w = b.w * 0.92, r = b.w * 0.14, h = b.h;
  g.fillStyle = 'rgb(0 0 0 / .35)';
  g.beginPath();
  g.roundRect(x + 2, y + 4, w, h, r);
  g.fill();
  const ivory = g.createLinearGradient(x, y, x, y + h);
  ivory.addColorStop(0, '#fffdf3');
  ivory.addColorStop(0.85, '#efe6cd');
  ivory.addColorStop(1, '#c9bc99');
  g.fillStyle = ivory;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  if (opts.bright) {
    g.strokeStyle = '#ec6aa8';
    g.lineWidth = 3;
    g.stroke();
  }
  if (opts.back || tile === null) return;
  const what = face(tile), cx = x + w / 2;
  if (!what) {
    // The false okey: a star in all four colours.
    for (let i = 0; i < 8; i++) {
      g.fillStyle = COLORS[i % 4]!;
      g.beginPath();
      g.moveTo(cx, y + h * 0.45);
      g.arc(cx, y + h * 0.45, w * 0.34, (i * Math.PI) / 4, ((i + 0.62) * Math.PI) / 4);
      g.fill();
    }
    return;
  }
  f.text(String(what.n), cx, y + h * 0.36, { size: b.w * 0.62, weight: 800, color: COLORS[what.color]! });
  g.strokeStyle = COLORS[what.color]!;
  g.lineWidth = Math.max(1.5, b.w * 0.06);
  g.beginPath();
  g.arc(cx, y + h * 0.77, b.w * 0.13, 0, 7);
  g.stroke();
}

export function paintTable(f: ActivityFrame, l: Layout, v: View): void {
  const { g } = f, cloth = g.createRadialGradient(l.x + l.w / 2, l.y + l.h * 0.35, 10, l.x + l.w / 2, l.y + l.h * 0.35, Math.max(l.w, l.h) * 0.62);
  cloth.addColorStop(0, CLOTH[0]!);
  cloth.addColorStop(1, CLOTH[1]!);
  const tx = Math.max(l.x, l.rack.x - l.tile.w * 2.2), tw = l.w - 2 * (tx - l.x);
  g.fillStyle = '#4a2a15';
  g.beginPath();
  g.roundRect(tx - 6, l.y - 6, tw + 12, l.h + 12, 22);
  g.fill();
  g.fillStyle = cloth;
  g.beginPath();
  g.roundRect(tx + 4, l.y + 4, tw - 8, l.h - 8, 16);
  g.fill();
  const small = Math.max(12, Math.min(16, l.tile.w * 0.4));
  // Opponents: 1 right, 2 opposite, 3 left.
  const seats = [null, { x: tx + tw - l.tile.w * 1.2, y: l.y + l.tile.h * 1.7 }, { x: l.x + l.w / 2, y: l.y + l.tile.h * 0.62 }, { x: tx + l.tile.w * 1.2, y: l.y + l.tile.h * 1.7 }];
  const piles = [l.mine, { ...l.mine, y: l.y + l.tile.h * 0.35 }, { ...l.left, y: l.y + l.tile.h * 0.35 }, l.left];
  for (let i = 1; i < 4; i++) {
    const at = seats[i]!, on = v.turn === i, open = v.shown[i];
    f.plate(at.x - l.tile.w * 1.15, at.y - small, l.tile.w * 2.3, small * 2, on ? '#ec6aa8' : 'rgb(8 24 18 / .7)', small);
    f.text(v.names[i]!, at.x, at.y, { size: small, color: on ? '#1b0712' : '#f7f1e6' });
    if (open) for (const [k, t] of open.entries()) {
      const s = l.tile.w * 0.52;
      paintTile(f, { x: l.x + l.w / 2 + (k - open.length / 2) * s, y: l.y + l.tile.h * 1.15, w: s, h: s * 1.42 }, t);
    }
  }
  for (const [i, b] of piles.entries()) {
    g.strokeStyle = 'rgb(247 241 230 / .25)';
    g.lineWidth = 1.5;
    g.setLineDash([5, 5]);
    g.strokeRect(b.x, b.y, b.w, b.h);
    g.setLineDash([]);
    const top = v.thrown[i];
    if (top !== null && top !== undefined) paintTile(f, b, top, { bright: i === 3 && v.phase === 'draw' && v.cursor === 'left' });
  }
  f.text({ tr: 'Buraya at', en: 'Throw here' }, l.mine.x + l.mine.w / 2, l.mine.y - small, { size: small * 0.85, color: v.phase === 'throw' ? '#f3d06b' : 'rgb(247 241 230 / .4)' });
  for (let i = Math.min(4, Math.ceil(v.deck / 12)); i >= 0; i--) if (v.deck) paintTile(f, { ...l.deck, x: l.deck.x + i * 2, y: l.deck.y - i * 3 }, null, { back: true, bright: !i && v.phase === 'draw' && v.cursor === 'deck' });
  f.text(String(v.deck), l.deck.x + l.deck.w / 2, l.deck.y + l.deck.h / 2, { size: small, color: '#8a7a52' });
  paintTile(f, { ...l.deck, x: l.deck.x - l.deck.w * 1.5 }, v.indicator);
  f.text({ tr: 'Gösterge', en: 'Indicator' }, l.deck.x - l.deck.w, l.deck.y - small, { size: small * 0.85, color: 'rgb(247 241 230 / .7)' });

  const wood = g.createLinearGradient(0, l.rack.y, 0, l.rack.y + l.rack.h);
  for (const [k, c] of [[0, '#8f5a30'], [0.46, '#6d3f1e'], [0.5, '#a56b3b'], [1, '#5b3216']] as const) wood.addColorStop(k, c);
  g.shadowColor = 'rgb(0 0 0 / .5)';
  g.shadowBlur = 18;
  g.fillStyle = wood;
  g.beginPath();
  g.roundRect(l.rack.x, l.rack.y, l.rack.w, l.rack.h, 10);
  g.fill();
  g.shadowBlur = 0;
  g.shadowColor = 'transparent';
  for (let i = 0; i < SLOTS; i++) {
    const t = v.rack[i], b = slotBox(l, i), on = v.cursor === i;
    if (t === null || t === undefined) {
      if (on) {
        g.fillStyle = 'rgb(236 106 168 / .35)';
        g.fillRect(b.x, b.y, b.w, b.h);
      }
      continue;
    }
    paintTile(f, b, t, { bright: on || v.picked === i, lift: v.picked === i ? l.tile.h * 0.22 : on ? l.tile.h * 0.1 : 0 });
  }
  if (v.drag) paintTile(f, { x: v.drag.x - l.tile.w * 0.6, y: v.drag.y - l.tile.h * 0.6, w: l.tile.w * 1.2, h: l.tile.h * 1.2 }, v.drag.tile, { bright: true });
}
