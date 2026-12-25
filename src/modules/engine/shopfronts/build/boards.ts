/** Sign boards, signs that stick out, awnings and the plates of the offices upstairs. */
import type { ModelSign, Vec3 } from '@contracts';
import { hash2 } from '@core/math/rng.ts';
import type { Shop } from '../street/assign.ts';
import { OFFICES, type Font, type Pair } from '../street/trades.ts';
import { layoutOf, PROUD } from './layout.ts';
import type { FrontMesh } from './mesh.ts';

export interface Leds { positions: number[]; uvs: number[]; indices: number[] }

/** Capitals the Turkish way; does not depend on the languages installed in the worker. */
export const upper = (text: string): string => text.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();

const AWNINGS: readonly Pair[] = [['#a5231f', '#f1ead9'], ['#1f5c3a', '#f1ead9'], ['#1d3f73', '#eef0f2'], ['#c9701c', '#f6ead0'], ['#6e1a2c', '#6e1a2c'], ['#23483c', '#23483c'], ['#d9cdb4', '#d9cdb4'], ['#2c2c2e', '#2c2c2e'], ['#b83a2a', '#e6c343']];

/** `lane`: metres to the house across when a sign hangs over the street, else 0. `reach(u, v)`: metres the wall stands out at that point of the front (bay windows, upper floors over the pavement). */
export function hangSigns(mesh: FrontMesh, signs: ModelSign[], leds: Leds, shop: Shop, next: Shop | undefined, reach: (u: number, v: number) => number, room: number, lively: number, lane: number): void {
  const { slot, look, seed, trade } = shop, l = layoutOf(shop), r = (k: number): number => hash2(seed, k, 71);
  mesh.at(slot);
  const face = (u0: number, u1: number, v0: number, v1: number, d: number, text: string, font: Font, [background, color]: Pair, glow: number): void => {
    signs.push({ text, corners: [mesh.point(u0, v0, d), mesh.point(u1, v0, d), mesh.point(u1, v1, d), mesh.point(u0, v1, d)], background, color, font, glow });
  };
  if (trade === 'vacant') {
    if (r(1) < 0.55) face(-0.75, 0.75, 1.25, 1.85, PROUD + 0.02, look.words[Math.floor(r(2) * look.words.length)]!, 'sans', r(3) < 0.5 ? ['#f2b705', '#111111'] : ['#ffffff', '#c2121a'], 0);
    return;
  }
  const half = slot.width / 2 + 0.05;
  if (shop.span > 0) {
    const right = shop.span === 2 && next ? half + Math.hypot(next.slot.x - slot.x, next.slot.z - slot.z) : half;
    nameBoard(mesh, face, shop, -half, right, l.board, l.board + l.boardH, r);
  }
  if (r(20) < (look.awning ?? 0) && l.glass > 2.25 && room > 1.2) awning(mesh, face, shop, half, l.glass + 0.03, Math.min(room - 0.1, 0.95 + r(21) * 0.5), r);
  if (shop.span > 0) blades(mesh, signs, leds, shop, half, l.board + l.boardH, reach, lively, r);
  if (shop.span > 0 && lane > 0) laneSign(mesh, signs, shop, lane, r);
  // Lawyers, dentists and courses on the first floor.
  if (r(40) < 0.1 + lively * 0.12 && slot.height < 4.6) {
    const w = 0.7 + r(41) * 0.45, v = slot.height + 0.06, d = Math.max(reach(-w, v + 0.3), reach(w, v + 0.3), reach(0, v + 0.3)) + 0.05, flat = Math.max(Math.abs(reach(-w, v) - reach(w, v)), Math.abs(reach(0, v) - reach(w, v)));
    const colors: readonly Pair[] = [['#ffffff', '#1a2a5c'], ['#f4f1e8', '#8a1420'], ['#174a7c', '#ffffff'], ['#ffd21a', '#151515'], ['#2b2b2b', '#e8d9b0']], pair = colors[Math.floor(r(42) * colors.length)]!;
    if (flat < 0.03) {
      mesh.paint('metal-painted', pair[0]).box(-w, w, v, v + 0.5, d - 0.05, d);
      face(-w, w, v, v + 0.5, d + 0.004, OFFICES[Math.floor(r(43) * OFFICES.length)]!, 'sans', pair, 0.5);
    }
  }
}

type Face = (u0: number, u1: number, v0: number, v1: number, d: number, text: string, font: Font, pair: Pair, glow: number) => void;

function nameBoard(mesh: FrontMesh, face: Face, shop: Shop, u0: number, u1: number, v0: number, v1: number, r: (k: number) => number): void {
  const { board, look, font } = shop, neon = font === 'neon', old = font === 'serif' && r(1) < 0.4, deep = old ? 0.05 : 0.1 + r(2) * 0.1, d = PROUD + deep, glow = old ? 0.08 : (0.35 + r(3) * 0.3) * (neon ? 0.55 : 1), swap: Pair = [board[1], board[0]];
  const loud = !neon && (font === 'sans' ? r(4) < 0.8 : r(4) < 0.55), name = loud ? upper(shop.name) : shop.name, words = look.words[Math.floor(r(5) * look.words.length)] ?? '';
  mesh.paint(old ? 'wood-painted' : 'metal-painted', r(6) < 0.5 ? board[0] : '#b9bcbe').box(u0 - 0.015, u1 + 0.015, v0 - 0.015, v1 + 0.015, 0, d);
  const front = d + 0.004, w = u1 - u0, h = v1 - v0, kind = r(7);
  if (shop.trade === 'pharmacy') {
    // The red E every pharmacy in Turkey hangs out.
    face(u0, u0 + h, v0, v1, front, 'E', 'sans', ['#c8102e', '#ffffff'], glow);
    face(u0 + h, u1, v0, v1, front, upper(shop.name), 'sans', board, glow);
  } else if (!words || kind < 0.3 || neon) face(u0, u1, v0, v1, front, name, font, board, glow);
  else if (kind < 0.62) {
    const cut = v0 + h * 0.34;
    face(u0, u1, cut, v1, front, name, font, board, glow);
    face(u0, u1, v0, cut, front, words, 'sans', board, glow);
  } else if (kind < 0.84) {
    const cut = v0 + h * 0.29;
    face(u0, u1, cut, v1, front, name, font, board, glow);
    face(u0, u1, v0, cut, front, words, 'sans', swap, glow);
  } else {
    const cut = u0 + w * (r(8) < 0.5 ? 0.3 : 0.7), first = cut < (u0 + u1) / 2, stacked = words.replace(/ · /g, '\n');
    face(u0, cut, v0, v1, front, first ? stacked : name, first ? 'sans' : font, first ? swap : board, glow);
    face(cut, u1, v0, v1, front, first ? name : stacked, first ? font : 'sans', first ? board : swap, glow);
  }
  if (old) for (let u = u0 + 0.5; u < u1; u += 1.1) mesh.paint('iron-black', '#1c1c1c').box(u - 0.012, u + 0.012, v1 + 0.05, v1 + 0.075, d, d + 0.3).paint('lamp', '#ffe0b0').box(u - 0.06, u + 0.06, v1 - 0.01, v1 + 0.05, d + 0.24, d + 0.36);
}

function awning(mesh: FrontMesh, face: Face, shop: Shop, half: number, v: number, out: number, r: (k: number) => number): void {
  const pair = AWNINGS[Math.floor(r(22) * AWNINGS.length)]!, drop = Math.min(0.5, v - 2.2), low = v - drop, d0 = PROUD + 0.02, d1 = d0 + out, round = r(23) < 0.28, hem = 0.19, strips = pair[0] === pair[1] ? 1 : 2 * Math.round(half * 2.4) + 1;
  // Profile from the wall outwards: straight cloth on arms, or the bellows of a pastry shop.
  const line: Array<readonly [number, number]> = round ? [[d0, v], [d0 + out * 0.3, v - drop * 0.1], [d0 + out * 0.62, v - drop * 0.38], [d1, low]] : [[d0, v], [d1, low]];
  for (let s = 0; s < strips; s++) {
    const a = -half + (2 * half * s) / strips, b = -half + (2 * half * (s + 1)) / strips;
    mesh.paint('canvas-awning', pair[s % 2]!);
    for (let k = 1; k < line.length; k++) {
      const [e0, y0] = line[k - 1]!, [e1, y1] = line[k]!;
      mesh.quad([a, y1, e1], [b, y1, e1], [b, y0, e0], [a, y0, e0]);
      if (!s) mesh.quad([half, y1, e1], [-half, y1, e1], [-half, y0, e0], [half, y0, e0]);
    }
    mesh.quad([a, low - hem, d1], [b, low - hem, d1], [b, low, d1], [a, low, d1]);
  }
  mesh.quad([half, low - hem, d1 - 0.005], [-half, low - hem, d1 - 0.005], [-half, low, d1 - 0.005], [half, low, d1 - 0.005]);
  if (round) for (const side of [-half, half]) for (let k = 1; k < line.length; k++) {
    const [e0, y0] = line[k - 1]!, [e1, y1] = line[k]!, a = [side, low, e0], b = [side, low, e1], c = [side, y1, e1], d = [side, y0, e0];
    if (side < 0) mesh.quad(a, b, c, d);
    else mesh.quad(b, a, d, c);
  }
  else for (const side of [-half + 0.08, half - 0.08]) mesh.paint('steel', '#c9cccd').box(side - 0.015, side + 0.015, low - 0.02, low + 0.01, d0, d1);
  if (shop.span > 0 && r(24) < 0.6) face(-half, half, low - hem, low, d1 + 0.004, upper(shop.name), 'sans', pair[0] === pair[1] ? [pair[0], pair[0] === '#d9cdb4' ? '#5a2314' : '#f3ead6'] : ['#f1ead9', pair[0]], 0);
}

function blades(mesh: FrontMesh, signs: ModelSign[], leds: Leds, shop: Shop, half: number, over: number, reach: (u: number, v: number) => number, lively: number, r: (k: number) => number): void {
  const { look, board, slot } = shop, pharmacy = shop.trade === 'pharmacy', word = look.blade;
  const sides = (u: number, v0: number, v1: number, d0: number, d1: number, thick: number, text: string, pair: Pair, font: Font): void => {
    mesh.paint('metal-painted', '#9da1a4').box(u - thick, u + thick, v0 - 0.02, v1 + 0.02, d0 - 0.02, d1 + 0.02).paint('iron-black', '#2a2a2a').box(u - 0.015, u + 0.015, v1 - 0.12, v1 - 0.09, d0 - 0.3, d0).box(u - 0.015, u + 0.015, v0 + 0.09, v0 + 0.12, d0 - 0.3, d0);
    for (const s of [1, -1]) {
      const near = s > 0 ? d1 : d0, far = s > 0 ? d0 : d1, e = u + s * (thick + 0.004), p = (v: number, d: number): Vec3 => mesh.point(e, v, d);
      signs.push({ text, corners: [p(v0, near), p(v0, far), p(v1, far), p(v1, near)], background: pair[0], color: pair[1], font, glow: 0.6 });
    }
  };
  if (word && (pharmacy || r(30) < 0.24 + lively * 0.3)) {
    const u = (r(31) < 0.5 ? -1 : 1) * (half - 0.12), tall = !pharmacy && word.length < 9 && r(32) < 0.35 + lively * 0.3, w = pharmacy ? 0.62 : tall ? 0.46 : 0.62 + word.length * 0.045, h = pharmacy ? 0.62 : tall ? Math.min(2.2, 0.3 * word.length + 0.1) : 0.42;
    const v = Math.max(2.75, over + 0.12) + (tall ? 0.15 + r(33) * 0.5 : 0), d = Math.max(reach(u, v), reach(u, v + h)) + 0.18;
    sides(u, v, v + h, d, d + w, 0.07, tall ? [...word].join('\n') : word, pharmacy ? ['#ffffff', '#d0021b'] : r(34) < 0.6 ? board : ([board[1], board[0]] as const), 'sans');
  }
  if (pharmacy) cross(mesh, leds, -Math.sign(shop.door || 1) * (half - 0.15), Math.max(2.8, over + 0.5), slot.overhang + 0.55);
}

/** Lit box on two wires from house to house, as in the lanes off İstiklal. */
function laneSign(mesh: FrontMesh, signs: ModelSign[], shop: Shop, lane: number, r: (k: number) => number): void {
  const name = upper(shop.name), w = Math.min(lane * 0.45, 0.5 + name.length * 0.11), h = 0.55, v = 4.9 + r(51) * 1.1, a = lane * (0.4 + r(52) * 0.2) - w / 2, u = (r(53) - 0.5) * shop.slot.width * 0.5;
  mesh.paint('metal-painted', '#23262a').box(u - 0.07, u + 0.07, v - 0.03, v + h + 0.03, a - 0.03, a + w + 0.03).paint('iron-black', '#1c1c1c').box(u - 0.01, u + 0.01, v + h + 0.12, v + h + 0.14, 0, lane);
  for (const d of [a + 0.1, a + w - 0.1]) mesh.box(u - 0.008, u + 0.008, v + h, v + h + 0.13, d - 0.008, d + 0.008);
  for (const s of [1, -1]) {
    const near = s > 0 ? a + w : a, far = s > 0 ? a : a + w, p = (y: number, d: number): Vec3 => mesh.point(u + s * 0.075, y, d);
    signs.push({ text: name, corners: [p(v, near), p(v, far), p(v + h, far), p(v + h, near)], background: shop.board[0], color: shop.board[1], font: shop.font, glow: 0.6 });
  }
}

/** Diode cross with two faces; the pattern runs in `led-material.ts`. */
function cross(mesh: FrontMesh, leds: Leds, u: number, v: number, d: number): void {
  const half = 0.36;
  mesh.paint('metal-painted', '#1b1f1d').box(u - 0.05, u + 0.05, v - 0.13, v + 0.13, d - half, d + half).box(u - 0.05, u + 0.05, v - half, v + half, d - 0.13, d + 0.13).paint('iron-black', '#2a2a2a').box(u - 0.015, u + 0.015, v - 0.015, v + 0.015, d - half - 0.25, d - half);
  for (const s of [1, -1]) {
    const at = leds.positions.length / 3, e = u + s * 0.054, near = d + s * half, far = d - s * half;
    leds.positions.push(...mesh.point(e, v - half, near), ...mesh.point(e, v - half, far), ...mesh.point(e, v + half, far), ...mesh.point(e, v + half, near));
    leds.uvs.push(-1, -1, 1, -1, 1, 1, -1, 1);
    leds.indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
}
