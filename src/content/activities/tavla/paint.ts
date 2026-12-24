import type { ActivityFrame } from '@contracts/ext/activities.ts';
import { toPicture, type Side, type Table } from './rules.ts';

/** The board fitted to the free part of the picture. Unit = width of a point. */
export interface Fit { x: number; y: number; w: number; h: number; u: number }

export interface Moving { side: Side; from: { x: number; y: number }; to: { x: number; y: number }; k: number }

const LIGHT = ['#fbf3e0', '#dcc79f', '#a98f63'], DARK = ['#6a4636', '#3a221a', '#1c0f0b'];

export function fit(f: ActivityFrame): Fit {
  // 12 points, bar, tray and frame.
  const u = Math.min(f.free.w / 15.2, f.free.h / 11.6), w = u * 15.2, h = u * 11.6;
  return { x: f.free.x + (f.free.w - w) / 2, y: f.free.y + (f.free.h - h) / 2, w, h, u };
}

/** Middle of piece `n` on a point of the picture: 0 = lower right corner, 23 = upper right; 24/25 = bar of side 1/-1; 26/27 = tray. */
export function pieceAt(b: Fit, point: number, n: number, of = n + 1): { x: number; y: number } {
  const { u } = b, left = b.x + u * 0.6, top = b.y + u * 0.6, bottom = b.y + b.h - u * 0.6;
  if (point >= 26) {
    const low = point === 26;
    return { x: left + u * 13.5, y: low ? bottom - u * 0.2 - n * u * 0.29 : top + u * 0.2 + n * u * 0.29 };
  }
  if (point >= 24) return { x: left + u * 6.5, y: b.y + b.h / 2 + (point === 24 ? 1 : -1) * (u * 1.1 + n * u * 0.7) };
  const column = point < 12 ? 11 - point : point - 12, x = left + (column + (column > 5 ? 1.5 : 0.5)) * u, gap = of > 5 ? (u * 4.3) / of : u * 0.94;
  return { x, y: point < 12 ? bottom - u * 0.5 - n * gap : top + u * 0.5 + n * gap };
}

function piece(g: CanvasRenderingContext2D, x: number, y: number, r: number, side: Side, bright = false): void {
  const c = side === 1 ? LIGHT : DARK, skin = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.fillStyle = 'rgb(0 0 0 / .34)';
  g.beginPath();
  g.ellipse(x + r * 0.08, y + r * 0.16, r, r * 0.96, 0, 0, 7);
  g.fill();
  skin.addColorStop(0, c[0]!);
  skin.addColorStop(0.75, c[1]!);
  skin.addColorStop(1, c[2]!);
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.lineWidth = r * 0.09;
  g.strokeStyle = side === 1 ? 'rgb(120 92 50 / .55)' : 'rgb(255 214 170 / .22)';
  for (const k of [0.72, 0.42]) {
    g.beginPath();
    g.arc(x, y, r * k, 0, 7);
    g.stroke();
  }
  if (!bright) return;
  g.lineWidth = r * 0.16;
  g.strokeStyle = '#f3d06b';
  g.beginPath();
  g.arc(x, y, r * 1.04, 0, 7);
  g.stroke();
}

export function paintDie(g: CanvasRenderingContext2D, x: number, y: number, s: number, value: number, turn: number, used: boolean): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.globalAlpha = used ? 0.35 : 1;
  g.fillStyle = 'rgb(0 0 0 / .4)';
  g.beginPath();
  g.roundRect(-s / 2 + 2, -s / 2 + 4, s, s, s * 0.2);
  g.fill();
  const bone = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  bone.addColorStop(0, '#fffaf0');
  bone.addColorStop(1, '#d9cbb0');
  g.fillStyle = bone;
  g.beginPath();
  g.roundRect(-s / 2, -s / 2, s, s, s * 0.2);
  g.fill();
  const at: ReadonlyArray<readonly [number, number]> = [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]], pips = [[], [0], [1, 2], [0, 1, 2], [1, 2, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3, 4, 5, 6]][value]!;
  g.fillStyle = value === 1 ? '#b3202a' : '#241a14';
  for (const i of pips) {
    g.beginPath();
    g.arc(at[i]![0] * s * 0.26, at[i]![1] * s * 0.26, s * (value === 1 ? 0.13 : 0.09), 0, 7);
    g.fill();
  }
  g.restore();
}

export interface Scene {
  table: Table;
  /** Points of the picture that can be chosen, and the one under the cursor. */
  open: readonly number[];
  cursor: number | null;
  picked: number | null;
  dice: ReadonlyArray<{ value: number; used: boolean; side: Side }>;
  /** 1 = just thrown, 0 = lies still. */
  roll: number;
  moving: Moving | null;
}

export function paintBoard(f: ActivityFrame, b: Fit, s: Scene): void {
  const { g } = f, { x, y, w, h, u } = b;
  // Walnut frame with an inlaid line of mother-of-pearl.
  const wood = g.createLinearGradient(x, y, x + w, y + h);
  for (const [k, c] of [[0, '#7a4a28'], [0.3, '#5b341b'], [0.62, '#744425'], [1, '#43240f']] as const) wood.addColorStop(k, c);
  g.shadowColor = 'rgb(0 0 0 / .6)';
  g.shadowBlur = 34;
  g.shadowOffsetY = 12;
  g.fillStyle = wood;
  g.beginPath();
  g.roundRect(x, y, w, h, u * 0.24);
  g.fill();
  g.shadowColor = 'transparent';
  g.shadowBlur = g.shadowOffsetY = 0;
  g.strokeStyle = 'rgb(245 235 214 / .7)';
  g.lineWidth = Math.max(1, u * 0.05);
  g.setLineDash([u * 0.16, u * 0.1]);
  g.strokeRect(x + u * 0.3, y + u * 0.3, w - u * 0.6, h - u * 0.6);
  g.setLineDash([]);
  const left = x + u * 0.6, top = y + u * 0.6, tall = h - u * 1.2;
  for (const [px, pw] of [[0, 6], [7, 6], [13.1, 0.9]] as const) {
    const bed = g.createLinearGradient(0, top, 0, top + tall);
    bed.addColorStop(0, '#c08a50');
    bed.addColorStop(0.5, '#d3a066');
    bed.addColorStop(1, '#b57f47');
    g.fillStyle = bed;
    g.fillRect(left + px * u, top, pw * u, tall);
    g.fillStyle = 'rgb(0 0 0 / .22)';
    g.fillRect(left + px * u, top, pw * u, u * 0.1);
  }
  // Grain.
  g.strokeStyle = 'rgb(90 50 20 / .13)';
  g.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const gy = top + (tall * (i + 0.5)) / 26;
    g.beginPath();
    g.moveTo(left, gy);
    g.bezierCurveTo(left + u * 4, gy + Math.sin(i * 2.1) * 5, left + u * 9, gy + Math.cos(i * 1.3) * 5, left + u * 13, gy);
    g.stroke();
  }
  for (let p = 0; p < 24; p++) {
    const low = p < 12, { x: px } = pieceAt(b, p, 0), base = low ? top + tall : top, tip = low ? base - u * 4.5 : base + u * 4.5;
    g.beginPath();
    g.moveTo(px - u * 0.46, base);
    g.lineTo(px, tip);
    g.lineTo(px + u * 0.46, base);
    g.closePath();
    g.fillStyle = p % 2 === (low ? 0 : 1) ? '#4b2413' : '#efd9ad';
    g.fill();
    g.strokeStyle = 'rgb(60 28 10 / .55)';
    g.lineWidth = 1;
    g.stroke();
  }
  // The rosette of the workshops of Damascus and Istanbul.
  for (const cx of [3, 10]) {
    g.save();
    g.translate(left + cx * u, y + h / 2);
    for (const [r, c] of [[0.5, '#4b2413'], [0.42, '#efd9ad'], [0.24, '#17468c']] as const) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, q = u * r * (i % 2 ? 0.66 : 1);
        g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      g.fill();
    }
    g.restore();
  }

  const r = u * 0.45, glow = 0.55 + 0.35 * Math.sin(f.t * 5);
  for (const p of s.open) {
    const chosen = s.cursor === p, at = p === OFF_POINT ? pieceAt(b, 26, 7) : pieceAt(b, p, 0);
    g.fillStyle = `rgb(236 106 168 / ${(chosen ? 0.55 : 0.2) * glow + 0.12})`;
    if (p === OFF_POINT) g.fillRect(left + u * 13.1, y + h / 2, u * 0.9, h / 2 - u * 0.6);
    else if (p < 24) g.fillRect(at.x - u * 0.47, p < 12 ? top + tall - u * 4.6 : top, u * 0.94, u * 4.6);
  }
  for (let p = 0; p < 24; p++) {
    const n = s.table.points[p]!, side: Side = n > 0 ? 1 : -1;
    for (let i = 0; i < Math.abs(n); i++) {
      const at = pieceAt(b, p, i, Math.abs(n)), last = i === Math.abs(n) - 1;
      piece(g, at.x, at.y, r, side, last && (s.picked === p || (s.picked === null && s.cursor === p && s.open.includes(p))));
    }
  }
  for (const side of [1, -1] as const) {
    for (let i = 0; i < s.table.bar[side]; i++) {
      const at = pieceAt(b, side === 1 ? 24 : 25, i);
      piece(g, at.x, at.y, r, side, side === 1 && s.open.includes(24));
    }
    for (let i = 0; i < s.table.off[side]; i++) {
      const at = pieceAt(b, side === 1 ? 26 : 27, i), c = side === 1 ? LIGHT : DARK;
      g.fillStyle = c[1]!;
      g.strokeStyle = c[2]!;
      g.beginPath();
      g.roundRect(at.x - u * 0.38, at.y - u * 0.12, u * 0.76, u * 0.25, u * 0.06);
      g.fill();
      g.stroke();
    }
  }
  if (s.moving) {
    const { from, to, k, side } = s.moving, e = k * k * (3 - 2 * k), lift = Math.sin(Math.PI * k) * u * 0.5;
    piece(g, from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - lift, r * (1 + 0.12 * Math.sin(Math.PI * k)), side);
  }
  for (const [i, d] of s.dice.entries()) {
    const mid = left + (d.side === 1 ? 10 : 3) * u, spread = Math.min(1.05, 3.4 / s.dice.length), away = s.roll * s.roll;
    const dx = (i - (s.dice.length - 1) / 2) * u * spread + (d.side === 1 ? 1 : -1) * away * u * 3.2, dy = away * u * (i % 2 ? 1.7 : -1.4);
    const shown = s.roll > 0.12 ? 1 + ((Math.floor(f.t * 22) + i * 3) % 6) : d.value;
    paintDie(g, mid + dx, y + h / 2 + dy, u * 0.78, shown, 0.16 * (i % 2 ? 1 : -1) + away * 7, d.used);
  }
}

/** The tray as something to choose. */
export const OFF_POINT = 28;

export function picturePoint(side: Side, i: number): number {
  return i === 24 ? (side === 1 ? 24 : 25) : i === -1 ? (side === 1 ? 26 : 27) : toPicture(side, i);
}

/** What the pointer is over. */
export function pointUnder(b: Fit, x: number, y: number): number | null {
  const left = b.x + b.u * 0.6, column = Math.floor((x - left) / b.u);
  if (y < b.y || y > b.y + b.h || column < 0 || column > 13) return null;
  if (column === 6) return 24;
  if (column === 13) return OFF_POINT;
  const c = column > 6 ? column - 1 : column;
  return y > b.y + b.h / 2 ? 11 - c : 12 + c;
}
