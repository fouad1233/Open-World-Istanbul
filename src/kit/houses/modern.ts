import type { ModelBuilderApi, Rng } from '@contracts';
import { balconyOn, clutterOn } from './balconies.ts';
import { row, wallOn, wallsOn, type Opening } from './facade.ts';
import { blend, dice, PAINTS, shade } from './palette.ts';
import { airConditioner, chimney, downpipe, laundryLine, satelliteDish, solarHeater, waterTank } from './rooftop.ts';
import { flatRoof, tiledRoof } from './roofs.ts';
import { bar, edges, face, rectPlan, rod } from './shapes.ts';
import { awning, shopfront } from './shopfront.ts';
import { onSite, type Site } from './site.ts';
import type { HouseOptions } from './timber.ts';
import { windowPane, type WindowOptions } from './windows.ts';

export interface BlockOptions extends HouseOptions {
  /** Name over the entrance, in the manner of the time. */
  name?: string;
  shops?: readonly string[] | false;
  accent?: string;
  roof?: 'tile' | 'flat';
}

const BLOCK_NAMES = ['HUZUR APT.', 'GÜNEŞ APT.', 'YILDIZ APT.', 'EMEK APT.', 'ÇAMLIK APT.', 'SAADET APT.', 'DENİZ APT.'];

/** Apartment block of the 1960s: closed projecting storeys, balconies with parapets, some glazed in, mosaic bands, air conditioners, dishes. */
export function sixtiesBlock(b: ModelBuilderApi, o: BlockOptions = {}): void {
  onSite(b, (s) => blockOn(s, o));
}

function blockOn(s: Site, o: BlockOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 14, o.d ?? 13, o.floors ?? 6];
  const wear = o.wear ?? 0.35;
  const color = blend(o.color ?? rng.pick(PAINTS.block), '#8a857a', wear * 0.35);
  const accent = o.accent ?? rng.pick(['#7a4a3a', '#4f6b6f', '#a8763f', '#5d6b52', '#8c5a5a']);
  const trim = '#e8e4d9', white = '#f1f0ec';
  const ground = 3.6, h = 2.9, out = 1.1, H = ground + h * (floors - 1), front = -d / 2;
  const tiled = (o.roof ?? (rng.chance(0.5) ? 'tile' : 'flat')) === 'tile';

  /* Ground floor, set back under the projecting storeys. */
  const doorW = 1.9, shopW = (w - doorW - 1.6) / 2, sx = doorW / 2 + 0.4 + shopW / 2;
  wallsOn(s, rectPlan(w, d), { h: ground, mat: 'plaster', color: shade(color, 0.92) }, rng, (e, i) => {
    if (i === 0) return [{ x: 0, y: 0.17, door: { w: doorW, h: 2.6, style: 'metal', trim: 'none', steps: 1, anchor: o.anchor } }, ...[1, -1].map((q): Opening => (o.shops === false ? { x: q * sx, y: 0.9, window: { w: 2.2, h: 1.6, bars: 'modern', trim: 'sill', trimColor: trim, frame: white, grille: 'bars' } } : { x: q * sx, y: 0.02, hole: { w: shopW, h: 3.1 } }))];
    return i === 2 ? row(3, e.length, 1.2, { w: 1.3, h: 1.3, bars: 'modern', trim: 'sill', frame: white, grille: 'bars' }) : [];
  });
  b.at(0, 0, front, () => {
    if (b.detail) {
      // Marble around the door, mosaic on the piers.
      b.mat('marble', '#cfc9bd');
      for (const q of [1, -1]) bar(b, q * (doorW / 2 + 0.2), 0, -0.03, 0.4, ground - 0.35, 0.06);
      bar(b, 0, 2.77, -0.03, doorW + 0.8, ground - 0.35 - 2.77, 0.06);
      b.mat('tile-white', accent);
      for (const q of [1, -1]) face(b, q * (w / 2 - 0.2), 0, -0.02, 0.4, ground - 0.3);
    }
    b.sign(o.name ?? rng.pick(BLOCK_NAMES), 1.7, 0.32, { y: 2.88, z: -0.07, background: '#cfc9bd', color: '#3b2c20', font: 'display', glow: 0.1 });
    b.light([0, 2.6, -0.7], { color: '#ffe2b0', intensity: 25, range: 7 });
    if (o.shops !== false) for (const [i, q] of [1, -1].entries()) b.at(q * sx, 0, 0, () => shopfront(b, { w: shopW, h: 3.1, style: rng.pick(['modern', 'modern', 'closed'] as const), sign: o.shops ? o.shops[i] : undefined, font: 'sans', signBackground: rng.pick(['#b3261e', '#1f5fa8', '#1f7a4a', '#e0b020', '#e9e6df']), signColor: '#101113', color: '#c9c7c0', seed: rng.int(0, 1e6) }));
  });

  /* Projecting storeys: closed bay left and right, balconies in the middle, over the whole front. */
  const box = w * 0.3, midW = w - box * 2;
  const win: WindowOptions = { w: 1.9, h: 1.45, bars: 'modern', frame: white, trim: 'sill', trimColor: trim, shutters: 'roller', shutterColor: '#d5d2c8' };
  s.within({ y: ground }, () => {
    const hUp = h * (floors - 1);
    wallsOn(s, [[midW / 2, front], [-midW / 2, front]], { h: hUp, mat: 'plaster', color: shade(color, 0.9) }, rng, () => Array.from({ length: floors - 1 }, (_, f): Opening[] => [
      { x: midW * 0.26, y: f * h + 0.05, window: { w: 0.85, h: 2.2, bars: 'none', trim: 'none', frame: white } },
      { x: -midW * 0.2, y: f * h + 0.8, window: { ...win, w: Math.min(1.9, midW * 0.4), trim: 'none' } },
    ]).flat(), false);
    wallsOn(s, [[-w / 2, front], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, front]], { h: hUp, mat: 'plaster', color }, rng, (e, i) => {
      if (i === 1) return Array.from({ length: floors - 1 }, (_, f) => row(4, e.length, f * h + 0.85, { ...win, w: 1.5 })).flat();
      return Array.from({ length: floors - 1 }, (_, f) => row(3, e.length, f * h + 1, { ...win, w: 1.1, h: 1.25 })).flat();
    }, false);
    for (const q of [1, -1]) {
      const x = q * (w / 2 - box / 2);
      s.within({ x, z: front }, () => {
        for (const [i, e] of edges([[box / 2, 0], [box / 2, -out], [-box / 2, -out], [-box / 2, 0]], false).entries()) s.within({ x: e.x, z: e.z, ry: e.ry }, () => wallOn(s, { w: e.length, h: hUp, mat: 'plaster', color, thickness: 0.2, openings: i === 1 ? Array.from({ length: floors - 1 }, (_, f) => ({ x: 0, y: f * h + 0.85, window: { ...win, w: Math.min(2.3, box - 1) } })) : [] }, rng));
        b.mat('plaster', shade(color, 0.8)).quad([box / 2, 0, -out], [box / 2, 0, 0], [-box / 2, 0, 0], [-box / 2, 0, -out]);
        b.mat('roof-felt').quad([box / 2, hUp, -out], [-box / 2, hUp, -out], [-box / 2, hUp, 0], [box / 2, hUp, 0]);
        if (b.lod === 2) return;
        // Coloured glass mosaic below the windows and a concrete band at every floor.
        for (let f = 0; f < floors - 1; f++) {
          b.mat('tile-white', accent);
          face(b, 0, f * h + 0.16, -out - 0.012, box, 0.6);
          b.mat('concrete', shade(trim, 0.95));
          bar(b, 0, f * h - 0.03, -out - 0.03, box + 0.06, 0.16, 0.08);
          if (rng.chance(0.55)) b.at(rng.range(-0.5, 0.5) * (box - 1.2), f * h + 0.18, -out, () => airConditioner(b));
          if (b.detail && rng.chance(0.25)) b.at({ x: q * (box / 2 - 0.3), y: f * h + 0.55, z: -out - 0.2, ry: rng.range(-0.4, 0.4) + 2.6 }, () => satelliteDish(b, { pole: 0.1 }));
        }
      });
    }
    for (let f = 0; f < floors - 1; f++) balconyBay(s, { x: 0, y: f * h, z: front, w: midW, d: out + 0.35, h, color, accent, glazed: rng.chance(0.25) }, rng);
    b.mat('plaster', shade(color, 0.86)).box(midW, 0.12, out + 0.3, { y: hUp - 0.12, z: front - (out + 0.3) / 2, skip: 'k' });
  });
  b.collideBox(w, ground, d).collideBox(w, H - ground, d + out, { y: ground, z: -out / 2 });

  /* Pipes, then the roof with everything that gathers there. */
  if (b.detail) {
    b.at(w / 2 - 0.1, 0, front, () => {
      // Yellow gas pipe with a branch to every flat.
      b.mat('metal-painted', '#d9b32a');
      rod(b, [[-0.75, 0.2, -0.05], [-0.75, ground - 0.15, -0.05]], 0.025);
      b.box(0.4, 0.5, 0.2, { x: -0.75, y: 0.6, z: -0.12 });
    });
    b.at({ x: -w / 2, z: front + 0.5, ry: Math.PI / 2 }, () => downpipe(b, { h: H }));
    b.at({ x: w / 2, z: front + 0.5, ry: -Math.PI / 2 }, () => downpipe(b, { h: H }));
  }
  b.at(0, H, -out / 2, () => {
    if (tiled) {
      tiledRoof(b, { w, d: d + out, eave: 0.45, h: 2.1, old: true, soffit: '#d8d4c8' });
      b.at({ x: w * 0.18, y: 1.1, z: -d * 0.12 }, () => satelliteDish(b, { r: 0.5, pole: 0.9 }));
    } else {
      flatRoof(b, { w, d: d + out, parapet: 0.9, mat: 'plaster', color });
      b.mat('plaster', color).box(3.2, 2.5, 4.2, { x: 0, z: 2.5, skip: 'b' }).mat('concrete').box(3.6, 0.15, 4.6, { y: 2.5, z: 2.5 });
      for (const x of [-w * 0.3, -w * 0.3 + 1.4, w * 0.36]) b.at(x, 0, 3.4, () => waterTank(b, { color: rng.pick(['#2f5f8f', '#2f5f8f', '#c9c7bf']) }));
      b.at(w * 0.24, 0.05, 0.6, () => solarHeater(b));
      b.at(-w * 0.18, 0.05, 0.2, () => solarHeater(b));
      for (let i = 0; i < 4; i++) b.at({ x: rng.range(-w / 2 + 1, w / 2 - 1), y: 0, z: -d * 0.4, ry: 2.6 + rng.range(-0.2, 0.2) }, () => satelliteDish(b, { r: rng.range(0.38, 0.55), pole: 1.3 }));
      laundryLine(b, { from: [w * 0.42, 2.1, -d * 0.22], to: [-w * 0.42, 2.1, -d * 0.22], seed: rng.int(0, 1e6) });
      if (b.detail) {
        b.mat('steel');
        for (const x of [w * 0.42, -w * 0.42]) rod(b, [[x, 0, -d * 0.22], [x, 2.2, -d * 0.22]], 0.03);
      }
    }
    b.at(-w * 0.36, tiled ? 0.7 : 0, -d * 0.1, () => chimney(b, { h: 2, w: 0.6, mat: 'plaster', color: shade(color, 0.85), pots: 3 }));
  });
}

/** One storey of the recessed middle: balcony with parapet, or glazed in by its owner. */
function balconyBay(s: Site, o: { x: number; y: number; z: number; w: number; d: number; h: number; color: string; accent: string; glazed: boolean }, rng: Rng): void {
  const { b } = s;
  s.within({ x: o.x, y: o.y, z: o.z }, () => {
    if (b.lod === 2) return void b.mat('plaster', shade(o.color, 1.05)).box(o.w, 0.9, 0.1, { y: 0, z: -o.d });
    balconyOn(s, { x: 0, y: 0.04 }, { w: o.w, depth: o.d, railing: o.glazed ? 'parapet' : rng.pick(['parapet', 'modern', 'bars'] as const), slab: 'concrete', consoles: 'none', railColor: undefined });
    if (o.glazed) {
      // Aluminium frames above the parapet: the owner won a room.
      b.at(0, 0.98, -o.d + 0.08, () => {
        b.mat('white', '#e3e1da');
        const n = Math.round(o.w / 0.8), hh = o.h - 1.1;
        for (let i = 0; i <= n; i++) bar(b, -o.w / 2 + 0.05 + ((o.w - 0.1) * i) / n, 0, 0, 0.06, hh, 0.06, 'tb');
        for (const y of [0, hh * 0.72, hh - 0.06]) bar(b, 0, y, 0, o.w, 0.06, 0.06, '');
        for (let i = 0; i < n; i++) b.at(-o.w / 2 + 0.05 + ((o.w - 0.1) * (i + 0.5)) / n, 0.05, -0.12, () => windowPane(b, { w: (o.w - 0.1) / n - 0.05, h: hh - 0.1 }, rng));
      });
      return;
    }
    if (!b.detail) return;
    b.at(0, 0.04, 0, () => clutterOn(b, o.w, o.d, rng));
    if (rng.chance(0.4)) laundryLine(b, { from: [o.w / 2 - 0.2, 2.1, -o.d + 0.2], to: [-o.w / 2 + 0.2, 2.1, -o.d + 0.2], seed: rng.int(0, 1e6) });
    else if (rng.chance(0.4)) b.at(0, 0, -o.d + 0.35, () => awning(b, { w: o.w - 0.1, y: o.h - 0.2, depth: 0.9, color: rng.pick(['#c77a2e', '#3f6f5a', '#8f3b34']) }));
  });
}
