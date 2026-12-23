import type { ModelBuilderApi } from '@contracts';
import { bayOn, turretOn } from './bays.ts';
import { balconyOn } from './balconies.ts';
import { glassCanopy } from './doors.ts';
import { row, wallsOn, type Opening } from './facade.ts';
import { caryatid, cornice, garland, medallion, pilaster, rustication, stringCourse } from './ornament.ts';
import { blend, dice, PAINTS, shade } from './palette.ts';
import { chimney, satelliteDish } from './rooftop.ts';
import { cornerDome, flatRoof } from './roofs.ts';
import { rectPlan } from './shapes.ts';
import { shopfront } from './shopfront.ts';
import { onSite, type Site } from './site.ts';
import type { HouseOptions } from './timber.ts';
import type { WindowOptions } from './windows.ts';

export interface BeyogluOptions extends HouseOptions {
  /** `neoclassic` pediments and pilasters, `nouveau` round bays, scrolls, garlands and glass canopy. */
  style?: 'neoclassic' | 'nouveau';
  /** Domed round bay at a street corner, seen from the street; that side gets windows too. */
  corner?: 'left' | 'right' | 'none';
  /** Names of the shops on the ground floor; `false` for a residential ground floor. */
  shops?: readonly string[] | false;
  caryatids?: boolean;
}

/** Levantine apartment house of Beyoğlu: rusticated shops, iron balconies, stacked bays, garlands, heavy cornice. */
export function beyogluApartment(b: ModelBuilderApi, o: BeyogluOptions = {}): void {
  onSite(b, (s) => beyogluOn(s, o));
}

function beyogluOn(s: Site, o: BeyogluOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 12, o.d ?? 15, o.floors ?? 6];
  const wear = o.wear ?? 0.2;
  const nouveau = (o.style ?? rng.pick(['neoclassic', 'nouveau'] as const)) === 'nouveau';
  const color = blend(o.color ?? rng.pick(PAINTS.beyoglu), '#77726a', wear * 0.45);
  const stone = o.trim ?? shade(blend(color, '#e9e0cd', 0.6), 1 - wear * 0.12);
  const iron = '#23262a';
  const corner = o.corner ?? 'none', cs = corner === 'left' ? 1 : corner === 'right' ? -1 : 0;
  const caryatids = o.caryatids ?? rng.chance(0.5);
  const ground = 4.4, h = 3.7, H = ground + h * (floors - 1), front = -d / 2;
  const plan = rectPlan(w, d);
  const mat = wear > 0.5 ? 'plaster-worn' : 'plaster';
  const joinery = o.joinery ?? rng.pick(['#f1ece0', '#5a3c2a', '#e9e3d5']);

  /* Ground floor: odd number of bays, the door in the middle one. */
  const n = Math.max(3, Math.round(w / 4) | 1), pitch = w / n, mid = (n - 1) / 2;
  const names = o.shops === false ? [] : (o.shops ?? []);
  const slots = Array.from({ length: n }, (_, i) => ({ x: w / 2 - (i + 0.5) * pitch, w: i === mid ? Math.min(2, pitch - 1) : pitch - 0.95, door: i === mid }));
  wallsOn(s, plan, { h: ground, mat: 'limestone', color: shade(stone, 0.93), thickness: 0.4 }, rng, (e, i) => {
    if (i === 0) return slots.map((q): Opening => {
      if (q.door) return { x: q.x, y: 0.17, door: { w: q.w, h: 3.3, shape: nouveau ? 'round' : 'rect', style: 'iron-glass', color: iron, trim: 'stone', trimColor: stone, steps: 1, lamp: !nouveau && (o.lamp ?? true), anchor: o.anchor } };
      return o.shops === false ? { x: q.x, y: 1, window: { w: Math.min(1.5, q.w), h: 2.4, shape: 'segmental', trim: 'none', grille: 'bars', frame: joinery } } : { x: q.x, y: 0.02, hole: { w: q.w, h: 3.5 } };
    });
    return i === 2 || (cs && i === (cs > 0 ? 3 : 1)) ? row(Math.round(e.length / 3), e.length, 1.2, { w: 1.1, h: 2.1, trim: 'none', grille: 'bars', frame: joinery }) : [];
  });
  b.at(0, 0, front, () => {
    rustication(b, { w, h: ground - 0.3, color: stone, free: slots.map((q) => [q.x, 0, q.door ? q.w + 0.55 : o.shops === false ? 1.55 : q.w + 0.05, q.door ? 4 : 3.55] as const) });
    slots.forEach((q, i) => {
      if (q.door || o.shops === false) return;
      b.at(q.x, 0, 0, () => shopfront(b, { w: q.w, h: 3.5, sign: names[i > mid ? i - 1 : i], style: rng.pick(['timber', 'timber', 'modern'] as const), awning: rng.chance(0.4) ? rng.pick(['#7b1f24', '#22443a', '#a8842f']) : undefined, seed: rng.int(0, 1e6) }));
    });
    if (nouveau) b.at(slots[mid]!.x, 3.75, 0, () => glassCanopy(b, { w: slots[mid]!.w + 1, color: iron }));
  });
  b.at(0, ground - 0.3, 0, () => stringCourse(b, { plan, h: 0.36, out: 0.22, color: stone }));
  b.collideBox(w, H, d);

  /* Upper floors. */
  const tall: WindowOptions = { w: 1.12, h: 2.45, bars: 'cross', trim: nouveau ? 'keystone' : 'pediment', shape: nouveau ? 'segmental' : 'rect', trimColor: stone, frame: joinery };
  const plain: WindowOptions = { ...tall, trim: nouveau ? 'keystone' : 'hood', h: 2.25 };
  const top: WindowOptions = { ...plain, trim: 'hood', shape: 'rect', h: 1.9 };
  const bayFloors = floors - 2;
  const bays = cs ? [0] : w > 13 ? [w * 0.27, -w * 0.27] : [0];
  const bayW = Math.min(3.3, w * 0.32);
  const free = freeAxes(w - (cs ? 1.6 : 0), cs * 0.8 * -1, bays, bayW);
  b.at({ y: ground }, () => {
    wallsOn(s, plan, { h: h * (floors - 1), mat, color }, rng, (e, i) => {
      const list: Opening[] = [];
      for (let f = 0; f < floors - 1; f++) {
        const style = f === 0 ? tall : f === floors - 2 ? top : plain, y = f * h + (f === 0 ? 0.35 : 0.75);
        if (i === 0) {
          for (const x of free) list.push({ x, y, window: style });
          if (f >= bayFloors) for (const x of bays) list.push({ x: x + 0.75, y, window: style }, { x: x - 0.75, y, window: style });
        } else if (i === 2) list.push(...row(Math.round(w / 2.6), e.length, y, { ...plain, trim: 'sill', h: 1.9 }));
        else if (cs && i === (cs > 0 ? 3 : 1)) list.push(...row(Math.round(d / 2.7), e.length, y, style));
      }
      return list;
    });
    for (const x of bays) b.at({ x, z: front }, () => {
      bayOn(s, { w: bayW, h, floors: bayFloors, depth: nouveau ? 1.15 : 0.95, shape: nouveau ? 'round' : 'chamfer', mat, color, trimColor: stone, boards: false, sill: 0.7, window: { ...plain, trim: 'board', w: nouveau ? 0.85 : 0.9 }, front: 2, brackets: 'corbel', roof: 'flat' }, rng);
      // The flat top of the bay is the balcony of the top floor.
      balconyOn(s, { x: 0, y: bayFloors * h + 0.14 }, { w: bayW - 0.1, depth: nouveau ? 0.85 : 0.9, railing: 'scroll', railColor: iron, consoles: 'none' });
      for (let f = 0; f < bayFloors; f++) b.at(0, f * h + 0.52, -(nouveau ? 1.12 : 0.97), () => garland(b, { w: 0.9, color: stone }));
    });
    // Balconies on the free axes: long on the first floor, small ones above.
    const depthOf = (f: number): number => (f === 0 ? 0.95 : 0.7);
    for (let f = 0; f < floors - 1; f++) for (const x of free) {
      if (f > 0 && f < floors - 2 && !nouveau && f % 2 === 0) b.at(x, f * h + 0.45, front, () => garland(b, { w: 1.2, color: stone }));
      else balconyOn(s, { x, y: f * h + (f === 0 ? 0.25 : 0.62), z: front }, { w: f === 0 ? 2.05 : 1.7, depth: depthOf(f), railing: nouveau ? 'belly' : 'scroll', railColor: iron, slabColor: stone, consoles: 'scroll' });
    }
    if (cs) {
      const side = cs > 0 ? -Math.PI / 2 : Math.PI / 2;
      b.at({ x: (cs * w) / 2, ry: side }, () => {
        const k = Math.round(d / 2.7);
        for (let f = 0; f < floors - 1; f += 2) for (let i = 1; i < k - 1; i++) balconyOn(s, { x: d / 2 - ((i + 0.5) * d) / k, y: f * h + 0.25 }, { w: 1.9, depth: 0.7, railing: 'scroll', railColor: iron, slabColor: stone });
      });
    }
    b.at(0, 0, front, () => {
      const height = h * (floors - 2) - 0.2;
      const lines = [w / 2 - 0.25, -w / 2 + 0.25, ...bays.flatMap((x) => [x + bayW / 2 + 0.3, x - bayW / 2 - 0.3])].filter((x) => !(cs && Math.abs(x - (cs * w) / 2) < 1.5));
      for (const x of lines) {
        b.at(x, 0.1, 0, () => pilaster(b, { h: height, w: 0.42, fluted: !nouveau, color: stone }));
        b.at(x, height + 1.6, -0.02, () => medallion(b, { r: 0.24, color: stone }));
      }
      if (caryatids && !cs) for (const x of bays) for (const q of [1, -1]) b.at(x + q * (bayW / 2 - 0.35), -2.05, -0.12, () => caryatid(b, { h: 2, color: stone }));
    });
    for (let f = 1; f < floors - 1; f++) b.at(0, f * h - 0.1, 0, () => stringCourse(b, { plan, h: f === floors - 2 ? 0.34 : 0.16, out: f === floors - 2 ? 0.22 : 0.08, color: stone }));
  });

  if (cs) b.at({ x: cs * (w / 2 - 0.55), y: ground, z: front + 0.55 }, () => {
    const r = 1.75;
    turretOn(s, { r, sides: 10, floors: floors - 1, h: h * (floors - 1) + 0.9, mat, color, trimColor: stone, roof: 'dome', roofMat: 'lead', window: { ...plain, w: 0.72, trim: 'board', shape: 'rect' }, hidden: cs > 0 ? [3, 4, 5, 6] : [4, 5, 6, 7] }, rng);
    if (b.lod < 2) b.mat('limestone-pale', stone).lathe([[0.35, -1.5], [0.7, -1.25], [0.8, -0.8], [1.3, -0.45], [1.45, -0.2], [r, 0]], { segments: 20, caps: false });
  });

  /* Cornice, attic parapet, roof. */
  b.at({ y: H }, () => {
    cornice(b, { plan, out: 0.75, h: 0.8, style: 'modillion', color: stone });
    b.at(0, 0.8, 0, () => {
      flatRoof(b, { w, d, parapet: 0.8, mat, color });
      b.at(0, 0, front - 0.05, () => {
        if (b.lod > 1) return;
        // Raised middle of the parapet with a shell or a plain gable.
        b.mat(mat, color).box(3, 1.35, 0.28, { z: 0.12 }).mat('limestone-pale', stone).box(3.2, 0.12, 0.42, { y: 1.35, z: 0.12 });
        b.at(0, 0.75, -0.02, () => medallion(b, { r: 0.42, color: stone }));
        b.at(0, 1.15, -0.02, () => garland(b, { w: 2, color: stone }));
        if (b.detail) for (const x of [w / 2 - 0.4, -w / 2 + 0.4]) if (!(cs && Math.sign(x) === cs)) b.mat('limestone-pale', stone).lathe([[0.12, 0.85], [0.2, 0.95], [0.1, 1.05], [0.26, 1.35], [0.28, 1.6], [0.12, 1.75], [0.05, 1.95]], { x, z: 0.15, segments: 10 });
      });
      b.at(w * 0.25, 0, d * 0.2, () => chimney(b, { h: 1.6, pots: 4 }));
      b.at(-w * 0.3, 0, d * 0.1, () => chimney(b, { h: 1.6, pots: 3 }));
      b.mat('plaster', shade(color, 0.92)).box(3.4, 2.4, 4, { x: -w * 0.05, z: d * 0.22, skip: 'b' });
      b.at({ x: w * 0.1, z: -d * 0.1, ry: 2.7 }, () => satelliteDish(b, { r: 0.5, pole: 0.9 }));
    });
  });
}

/** Window axes that stay free beside the bays. `shift` moves the usable part of the front away from a corner tower. */
function freeAxes(w: number, shift: number, bays: readonly number[], bayW: number): number[] {
  const edges = [w / 2 + shift, ...[...bays].sort((a, c) => c - a).flatMap((x) => [x + bayW / 2 + 0.3, x - bayW / 2 - 0.3]), -w / 2 + shift];
  const out: number[] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const [from, to] = [edges[i]!, edges[i + 1]!];
    const n = Math.floor((from - to) / 2.2);
    for (let k = 0; k < n; k++) out.push(from - ((k + 0.5) * (from - to)) / n);
  }
  return out;
}

export interface PassageOptions extends HouseOptions {
  /** Clear width of the arcade and length behind the front building. */
  width?: number;
  length?: number;
  name?: string;
  shops?: readonly string[];
}

/** Beyoğlu passage: a front building with a tall archway and behind it an arcade with shops under a glass roof. */
export function passage(b: ModelBuilderApi, o: PassageOptions = {}): void {
  onSite(b, (s) => passageOn(s, o));
}

function passageOn(s: Site, o: PassageOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [pw, len, floors] = [o.width ?? 5, o.length ?? 26, o.floors ?? 4];
  const w = o.w ?? pw + 9, d = o.d ?? 8;
  const color = o.color ?? '#dccfb4', stone = o.trim ?? '#e9dfc8', iron = '#2a3a34';
  const archH = 6.2, ground = 7.2, h = 3.6, H = ground + h * (floors - 1);
  const front = -d / 2, wing = (w - pw) / 2;
  const total = d + len;

  // Front building: two blocks with the vault between them.
  const plan = rectPlan(w, d);
  wallsOn(s, plan, { h: ground, mat: 'limestone', color: stone, thickness: 0.4 }, rng, (e, i) => (i === 0
    ? [{ x: 0, y: 0, hole: { w: pw, h: archH, shape: 'round' as const } }, ...[1, -1].map((q) => ({ x: q * (pw / 2 + wing / 2), y: 0.02, hole: { w: wing - 1, h: 3.5 } })), ...[1, -1].flatMap((q) => row(2, wing - 0.6, 4.5, { w: 1.1, h: 1.9, trim: 'keystone', trimColor: stone, shape: 'segmental' }).map((r) => ({ ...r, x: r.x + q * (pw / 2 + wing / 2) })))]
    : i === 2 ? [{ x: 0, y: 0, hole: { w: pw, h: archH, shape: 'round' as const } }] : []));
  b.at(0, 0, front, () => {
    rustication(b, { w, h: 4.1, color: stone, free: [[0, 0, pw + 0.8, 9], ...[1, -1].map((q) => [q * (pw / 2 + wing / 2), 0, wing - 0.95, 3.55] as const)] });
    for (const q of [1, -1]) b.at(q * (pw / 2 + wing / 2), 0, 0, () => shopfront(b, { w: wing - 1, h: 3.5, seed: rng.int(0, 1e6), sign: o.shops?.[q > 0 ? 0 : 1] }));
    if (b.lod < 2) {
      b.mat('limestone-pale', stone);
      const ring = Array.from({ length: 15 }, (_, i) => { const a = (i * Math.PI) / 14; return [(pw / 2) * Math.cos(a), archH - pw / 2 + (pw / 2) * Math.sin(a), 0] as const; });
      for (let i = 0; i < 14; i++) {
        const [p, q] = [ring[i]!, ring[i + 1]!], k = 1 + 0.42 / (pw / 2), c = archH - pw / 2;
        const out = ([x, y]: readonly [number, number, number]): [number, number, number] => [x * k, c + (y - c) * k, -0.12];
        b.quad(out(p), out(q), [q[0], q[1], -0.12], [p[0], p[1], -0.12]).quad([q[0], q[1], -0.12], [q[0], q[1], 0], [p[0], p[1], 0], [p[0], p[1], -0.12]);
        const [op, oq] = [out(p), out(q)];
        b.quad(oq, op, [op[0], op[1], 0], [oq[0], oq[1], 0]);
      }
      for (const q of [1, -1]) b.at(q * (pw / 2 + 0.28), 0, 0, () => pilaster(b, { h: archH - pw / 2, w: 0.5, out: 0.18, color: stone }));
      b.at(0, archH + 0.1, 0, () => cartouche(b, stone));
    }
    b.sign(o.name ?? 'AYNALI PASAJ', pw * 0.82, 0.62, { y: archH - 1.5, z: 0.3, background: '#1f2b27', color: '#e9c877', font: 'serif', glow: 0.9 });
    if (b.detail) b.mat('iron-black', iron).box(pw, 0.08, 0.08, { y: archH - 1.58, z: 0.35 }).box(pw, 0.08, 0.08, { y: archH - 0.86, z: 0.35 });
  });
  // Barrel vault between front and arcade.
  b.mat('plaster', shade(color, 1.1));
  const seg = b.detail ? 12 : 6, spring = archH - pw / 2;
  if (b.lod < 2) {
    for (let i = 0; i < seg; i++) {
      const [a, c] = [(i * Math.PI) / seg, ((i + 1) * Math.PI) / seg];
      const p = (t: number, z: number): [number, number, number] => [(pw / 2) * Math.cos(t), spring + (pw / 2) * Math.sin(t), z];
      b.quad(p(a, front + 0.2), p(a, d / 2), p(c, d / 2), p(c, front + 0.2));
    }
    b.quad([pw / 2, 0, front + 0.2], [pw / 2, 0, d / 2], [pw / 2, spring, d / 2], [pw / 2, spring, front + 0.2]).quad([-pw / 2, 0, d / 2], [-pw / 2, 0, front + 0.2], [-pw / 2, spring, front + 0.2], [-pw / 2, spring, d / 2]);
  }
  for (const q of [1, -1]) b.collideBox(wing, H, d, { x: q * (pw / 2 + wing / 2) });
  b.at(0, ground - 0.35, 0, () => stringCourse(b, { plan, h: 0.4, out: 0.25, color: stone }));
  b.at({ y: ground }, () => {
    const win: WindowOptions = { w: 1.1, h: 2.3, bars: 'cross', trim: 'pediment', trimColor: stone, frame: '#5a3c2a' };
    const n = Math.max(3, Math.round(w / 2.7));
    wallsOn(s, plan, { h: h * (floors - 1), mat: 'plaster', color }, rng, (e, i) => (i % 2 ? [] : Array.from({ length: floors - 1 }, (_, f) => row(n, e.length, f * h + 0.6, i === 0 ? { ...win, trim: f === 0 ? 'pediment' : 'hood' } : { ...win, trim: 'sill' })).flat()));
    for (let i = 0; i < n; i++) balconyOn(s, { x: w / 2 - ((i + 0.5) * w) / n, y: 0.4, z: front }, { w: 1.9, depth: 0.75, railing: 'scroll', slabColor: stone });
    b.at(0, 0, front, () => {
      for (let i = 0; i <= n; i++) b.at(w / 2 - 0.25 - ((w - 0.5) * i) / n, 0.1, 0, () => pilaster(b, { h: h * (floors - 1) - 0.3, w: 0.36, color: stone }));
    });
  });
  b.at({ y: H }, () => {
    cornice(b, { plan, out: 0.65, h: 0.7, style: 'modillion', color: stone });
    b.at(0, 0.7, 0, () => {
      flatRoof(b, { w, d, parapet: 0.7, mat: 'plaster', color });
      for (const q of [1, -1]) if (b.lod < 2) b.at(q * (w / 2 - 1.3), 0, front + 1.2, () => cornerDome(b, { r: 1, drum: 0.9 }));
    });
  });

  // The arcade: two storeys, shops below, windows above, glass on iron arches.
  const side = 5, aH = 8.2, k = Math.max(3, Math.round(len / 4.2)), p = len / k;
  for (const q of [1, -1]) b.at({ x: (q * pw) / 2, z: d / 2 + len / 2, ry: (q * Math.PI) / 2 }, () => {
    wallsOn(s, [[len / 2, 0], [-len / 2, 0]], { h: aH, mat: 'plaster', color: shade(color, 1.05) }, rng, () => Array.from({ length: k }, (_, i): Opening[] => {
      const x = len / 2 - (i + 0.5) * p;
      return [{ x, y: 0.02, hole: { w: p - 0.8, h: 3.4 } }, { x: x + p * 0.2, y: 4.7, window: { w: 1.05, h: 2.1, shape: 'round', trim: 'keystone', trimColor: stone } }, { x: x - p * 0.2, y: 4.7, window: { w: 1.05, h: 2.1, shape: 'round', trim: 'keystone', trimColor: stone } }];
    }).flat(), false);
    for (let i = 0; i < k; i++) b.at(len / 2 - (i + 0.5) * p, 0, 0, () => shopfront(b, { w: p - 0.8, h: 3.4, seed: rng.int(0, 1e6), sign: o.shops?.[2 + i * 2 + (q > 0 ? 0 : 1)], color: rng.pick(['#4b2f22', '#2f4a3c', '#3a2a2a']) }));
    for (let i = 0; i <= k; i++) b.at(len / 2 - i * p * 0.998 - (i ? 0 : 0.2), 0, 0, () => {
      pilaster(b, { h: aH - 0.3, w: 0.42, out: 0.14, color: stone });
      if (b.detail && i > 0 && i < k) {
        b.mat('brass').box(0.06, 0.06, 0.5, { y: 3.9, z: -0.35 }).mat('lamp').sphere(0.16, { y: 3.55, z: -0.6, segments: 10 });
      }
    });
    b.at(0, 4, 0, () => stringCourse(b, { w: len, h: 0.3, out: 0.2, color: stone }));
    b.at(0, aH - 0.4, 0, () => stringCourse(b, { w: len, h: 0.4, out: 0.24, color: stone }));
    if (b.lod < 2) b.mat('plaster', shade(color, 0.9)).box(len, aH, side, { z: side / 2 + 1.2, skip: 'bf' }).mat('roof-felt').box(len, 0.1, 1.4, { y: aH, z: 0.7 });
    b.collideBox(len, aH, side, { z: side / 2 });
  });
  b.mat('marble-grey').box(pw, 0.04, total, { z: len / 2, skip: 'b' });
  if (b.detail) {
    // Dark borders and a row of small lozenges down the middle.
    b.mat('marble', '#4a4642');
    for (const q of [1, -1]) b.box(0.16, 0.02, total, { x: q * (pw / 2 - 0.5), y: 0.03, z: len / 2, skip: 'b' });
    b.mat('marble-red');
    for (let i = 0; i < Math.floor(total / 1.5); i++) b.box(0.42, 0.02, 0.42, { z: front + 0.9 + i * 1.5, y: 0.03, skip: 'b', ry: Math.PI / 4 });
  }
  glassRoof(s, { w: pw, length: len, y: aH, z: d / 2 + len / 2, color: iron });
  for (let i = 0; i < 3; i++) b.light([0, 4.5, d / 2 + ((i + 0.5) * len) / 3], { color: '#ffd9a0', intensity: 80, range: 14 });
  // Far end: a wall with a door to the back street.
  b.at({ z: d / 2 + len, ry: 0 }, () => wallsOn(s, [[pw / 2, 0], [-pw / 2, 0]], { h: aH + 1.6, mat: 'plaster', color }, rng, () => [{ x: 0, y: 0, door: { w: 2, h: 3.2, style: 'iron-glass', color: iron, trim: 'stone' } }, { x: 0, y: 4.8, window: { w: 2.2, h: 2.6, shape: 'round', bars: 'grid', trim: 'keystone', trimColor: stone } }], false));
  b.collideBox(pw, aH, 0.3, { z: d / 2 + len });
}

/** Carved keystone with a shield between two garlands. */
function cartouche(b: ModelBuilderApi, stone: string): void {
  if (!b.detail) return;
  b.mat('limestone-pale', stone);
  b.box(0.75, 1.05, 0.26, { y: -0.3, z: -0.13, taper: [1.35, 1.2], bevel: 0.03 });
  b.at(0, 0.28, -0.3, () => medallion(b, { r: 0.34, color: stone }));
  for (const q of [1, -1]) b.at(q * 1.35, 0.5, -0.05, () => garland(b, { w: 1.7, color: stone }));
}

/** Pitched glass roof on iron arches over a passage or courtyard, ridge along z. */
export function glassArcadeRoof(b: ModelBuilderApi, o: { w: number; length: number; color?: string }): void {
  onSite(b, (s) => glassRoof(s, { ...o, y: 0, z: 0, color: o.color ?? '#2a3a34' }));
}

function glassRoof(s: Site, o: { w: number; length: number; y: number; z: number; color: string }): void {
  const { b } = s;
  const r = o.w / 2 + 0.25, rise = o.w * 0.34;
  b.at({ y: o.y, z: o.z }, () => {
    b.mat('glass');
    const l = o.length / 2;
    if (b.lod === 2) b.mat('window', '#5f7a80');
    b.quad([r, 0.1, l], [r, 0.1, -l], [0, rise, -l], [0, rise, l]).quad([-r, 0.1, -l], [-r, 0.1, l], [0, rise, l], [0, rise, -l]);
    if (b.lod === 2) return;
    const n = Math.max(2, Math.round(o.length / 2.1));
    for (let i = 0; i <= n; i++) s.part('truss', [o.w, o.color, b.lod], { z: -l + (o.length * i) / n }, (t) => {
      t.mat('iron-black', o.color);
      t.tube([[r, 0.1, 0], [0, rise, 0], [-r, 0.1, 0]], 0.05, { segments: 4 });
      if (!t.detail) return;
      const arch = Array.from({ length: 13 }, (_, k) => { const a = (k * Math.PI) / 12; return [r * 0.98 * Math.cos(a), -0.9 + (rise + 0.62) * Math.sin(a), 0] as const; });
      t.tube(arch, 0.045, { segments: 4 });
      for (const k of [2, 4, 8, 10]) {
        const [x, y] = arch[k]!;
        t.at({ x: x * 0.93, y: (y + 0.1 + (rise - 0.1) * (1 - Math.abs(x) / r)) / 2, rx: Math.PI / 2 }, () => t.at(0, -0.02, 0, () => t.torus(0.13, 0.02, { segments: 10 })));
      }
    });
    b.mat('iron-black', o.color);
    for (const k of [0, 0.33, 0.66, 1]) for (const q of k === 1 ? [1] : [1, -1]) b.box(0.05, 0.06, o.length, { x: q * r * (1 - k), y: 0.1 + (rise - 0.1) * k, z: 0 });
    if (!b.detail) return;
    const m = Math.round(o.length / 0.7);
    for (let i = 0; i < m; i++) for (const q of [1, -1]) {
      const z = -l + ((i + 0.5) * o.length) / m;
      b.at({ x: q * r, y: 0.12, z, rz: q * (Math.PI / 2 - Math.atan2(r, rise - 0.1)) }, () => b.box(Math.hypot(r, rise - 0.1), 0.03, 0.025, { x: (-q * Math.hypot(r, rise - 0.1)) / 2, skip: 'blr' }));
    }
  });
}
