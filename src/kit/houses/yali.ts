import type { ModelBuilderApi, Vec2 } from '@contracts';
import { balcony } from './balconies.ts';
import { gardenGate, gardenWall } from './garden.ts';
import { row, wallsOn, type Opening } from './facade.ts';
import { bracketRow, cornerBoards, stringCourse } from './ornament.ts';
import { dice, PAINTS, shade } from './palette.ts';
import { chimney } from './rooftop.ts';
import { tiledRoof } from './roofs.ts';
import { bar, rod } from './shapes.ts';
import { onSite, type Site } from './site.ts';
import { timberSkin, type HouseOptions } from './timber.ts';
import type { WindowOptions } from './windows.ts';

export interface YaliOptions extends HouseOptions {
  /** Height of the quay above the sea. */
  quay?: number;
  /** Arches of the boathouse at sea level. */
  boathouse?: number;
  /** Width of the quay in front of the house; 0 puts the wall into the water. */
  terrace?: number;
  /** Garden walls to the left and right, in metres. */
  garden?: [number, number];
  /** Quay wall below the sea: how deep it goes. */
  depth?: number;
}

/** Waterside mansion of the Bosphorus. The front looks at the sea; y = 0 is the quay, the sea lies `quay` below. */
export function yali(b: ModelBuilderApi, o: YaliOptions = {}): void {
  onSite(b, (s) => yaliOn(s, o));
}

function yaliOn(s: Site, o: YaliOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 24, o.d ?? 13, o.floors ?? 2];
  const wear = o.wear ?? 0.05;
  const skin = timberSkin(rng, wear, o.color ?? rng.pick(PAINTS.yali));
  const trim = o.trim ?? '#f4efe4';
  const [quay, depth, terrace] = [o.quay ?? 0.9, o.depth ?? 2.5, o.terrace ?? 0];
  const boats = o.boathouse ?? 2;
  const ground = 3.4, upper = 4, H = ground + upper * (floors - 1);
  const front = -d / 2;
  const [left, right] = o.garden ?? [0, 0];

  // Quay wall down into the sea. In front of the boathouse the water runs under the house.
  const archW = 2.5, archH = quay + 1.75;
  const pitch = archW + 1;
  const boatX = -w / 2 + 1 + (boats * pitch) / 2;
  const quayFront = front - terrace;
  const wallTo = (x0: number, x1: number): void => {
    b.mat('limestone', '#b3a88f').box(x0 - x1, quay + depth, 1.2, { x: (x0 + x1) / 2, y: -quay - depth, z: quayFront + 0.6, skip: 'bk' });
    if (b.lod < 2) b.mat('marble-grey').box(x0 - x1, 0.16, 1.3 + terrace, { x: (x0 + x1) / 2, y: -0.12, z: quayFront + 0.55 + terrace / 2 });
    b.collideBox(x0 - x1, quay + depth, 1.2 + terrace, { x: (x0 + x1) / 2, y: -quay - depth, z: quayFront + 0.6 + terrace / 2 });
  };
  const openBoats = boats > 0 && terrace < 0.5;
  const [bl, br] = [boatX + (boats * pitch) / 2, boatX - (boats * pitch) / 2];
  if (openBoats) {
    wallTo(w / 2 + left, bl);
    wallTo(br, -w / 2 - right);
    for (let i = 0; i < boats; i++) b.at(bl - (i + 0.5) * pitch, -quay, front + 0.4, () => {
      b.mat('limestone', '#b8ad95').arch(archW, archH, 0.8, { shape: 'segmental', pier: 0.5, top: ground - archH + quay + 0.001 });
      // The slipway disappears in the dark.
      b.mat('black').quad([archW / 2 + 0.1, -depth, 4], [-archW / 2 - 0.1, -depth, 4], [-archW / 2 - 0.1, archH, 4], [archW / 2 + 0.1, archH, 4]);
      b.mat('rubble-wall', '#5a5245').ao(0.5);
      for (const q of [1, -1]) {
        const x = q * (archW / 2 + 0.02);
        if (q > 0) b.quad([x, -depth, -0.4], [x, -depth, 4], [x, archH, 4], [x, archH, -0.4]);
        else b.quad([x, -depth, 4], [x, -depth, -0.4], [x, archH, -0.4], [x, archH, 4]);
        b.box(0.5, depth, 0.8, { x: q * (archW / 2 + 0.25), y: -depth, skip: 'tbk' });
      }
      b.quad([archW / 2, archH, -0.4], [-archW / 2, archH, -0.4], [-archW / 2, archH, 4], [archW / 2, archH, 4]).ao(1);
      if (!b.detail) return;
      // Iron lattice gate pushed half up.
      b.mat('iron-black');
      for (let k = 0; k <= 8; k++) bar(b, -archW / 2 + (archW * k) / 8, archH - 1, 0.1, 0.025, 1, 0.025, 'tb');
      bar(b, 0, archH - 1, 0.1, archW, 0.05, 0.04, '');
    });
  } else wallTo(w / 2 + left, -w / 2 - right);
  if (b.detail) {
    b.mat('iron-black');
    for (let x = -w / 2 + 0.5; x < w / 2; x += 4) if (!openBoats || x > bl || x < br) b.at({ x, y: -0.45, z: quayFront - 0.05 }, () => b.at({ rx: Math.PI / 2 }, () => b.torus(0.13, 0.022, { segments: 12 })));
  }

  // Ground floor: plastered masonry, small windows between the boats and the salon.
  const win: WindowOptions = { w: 1.02, h: 2.35, bars: 'sash', trim: 'board', trimColor: trim, frame: trim, lattice: false };
  const low: WindowOptions = { ...win, h: 1.7, grille: 'bars' };
  const door = (width: number, anchor?: string): Opening['door'] => ({ w: width, h: 2.8, style: 'panel', color: o.joinery ?? '#33475a', trimColor: trim, lamp: o.lamp ?? true, anchor });
  const skinLow = { h: ground, mat: 'plaster', color: shade(trim, 0.96) };
  const seaFront = (n: number, length: number): Opening[] => {
    const list: Opening[] = row(n, length, 0.95, low);
    const k = Math.floor(n / 2);
    if (n > 2) list[k] = { x: list[k]!.x, y: 0.02, door: door(1.3, o.anchor ? `${o.anchor}.sea` : undefined) };
    return list;
  };
  const others = (e: { length: number }, i: number): Opening[] => {
    if (i !== 1) return row(4, e.length, 0.95, low);
    const list: Opening[] = row(9, e.length, 0.95, low);
    list[4] = { x: 0, y: 0.02, door: door(1.7, o.anchor) };
    return list;
  };
  if (openBoats) {
    // Behind the arches there is no wall, only the dark boathouse.
    wallsOn(s, [[w / 2, front], [bl, front]], skinLow, rng, (e) => seaFront(Math.max(1, Math.floor(e.length / 1.9)), e.length), false);
    wallsOn(s, [[br, front], [-w / 2, front]], skinLow, rng, () => [], false);
  } else wallsOn(s, [[w / 2, front], [-w / 2, front]], skinLow, rng, (e) => seaFront(Math.floor(e.length / 1.9), e.length), false);
  wallsOn(s, [[-w / 2, front], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, front]], skinLow, rng, others, false);
  b.collideBox(w, H, d);

  // Upper floor(s): timber, further out over the water, one window next to the other.
  const out = 0.7, midW = Math.min(8, w * 0.36), midOut = 1;
  const up: Vec2[] = [[w / 2, front - out], [midW / 2, front - out], [midW / 2, front - out - midOut], [-midW / 2, front - out - midOut], [-midW / 2, front - out], [-w / 2, front - out], [-w / 2, d / 2], [w / 2, d / 2]];
  const hUp = upper * (floors - 1);
  s.within({ y: ground }, () => {
    wallsOn(s, up, { h: hUp, mat: skin.mat, color: skin.color, thickness: 0.18 }, rng, (e, i) => {
      if (e.length < 1.3 && e.length > 0.8) return Array.from({ length: floors - 1 }, (_, f) => ({ x: 0, y: f * upper + 0.75, window: { ...win, w: 0.55 } }));
      const n = i < 6 ? Math.max(1, Math.round(e.length / 1.55)) : Math.round(e.length / 2.1);
      return Array.from({ length: floors - 1 }, (_, f) => row(n, e.length, f * upper + 0.75, win)).flat();
    });
    b.mat('white', shade(trim, 0.85)).polygon(up.slice(0, 6).map(([x, z]) => [x, 0, z] as const).concat([[-w / 2, 0, front], [w / 2, 0, front]]).reverse());
    cornerBoards(b, { plan: up, h: hUp, color: trim, width: 0.2 });
    for (let f = 0; f < floors; f++) b.at(0, f === floors - 1 ? hUp - 0.3 : f * upper - 0.08, 0, () => stringCourse(b, { plan: up, h: 0.28, out: 0.1, mat: 'white', color: trim }));
    // Panel lines above the windows.
    for (let f = 0; f < floors - 1; f++) b.at(0, f * upper + 3.32, 0, () => stringCourse(b, { plan: up, h: 0.07, out: 0.035, mat: 'white', color: trim }));
    s.within({ z: front }, () => {
      const wing = (w - midW) / 2;
      for (const q of [1, -1]) s.within({ x: q * (midW / 2 + wing / 2) }, () => bracketRow(b, { w: wing - 0.2, n: Math.max(3, Math.round(wing / 1.9)), out, drop: 0.95, color: trim }));
      bracketRow(b, { w: midW - 0.2, n: 5, out: out + midOut, drop: 1.25, color: trim, width: 0.18 });
    });
  });

  // Low roof with very wide eaves, and a pediment over the salon.
  s.within({ y: ground + hUp, z: -out / 2 }, () => {
    tiledRoof(b, { w, d: d + out, eave: 1.25, h: 2.6, soffit: trim, old: rng.chance(0.5) });
    s.within({ z: -(d + out) / 2 - midOut / 2 + 2 }, () => tiledRoof(b, { w: midW, d: midOut + 4, kind: 'gable', ridge: 'z', eave: 1, h: midW * 0.27, soffit: trim, gableMat: skin.mat, gableColor: skin.color, dies: true }));
    for (const x of [-w * 0.3, w * 0.12, w * 0.34]) b.at(x, 1.6, d * 0.12, () => chimney(b, { h: 1.6, w: 0.6, mat: 'plaster', color: '#e4dac6', pots: 3 }));
  });
  if (floors > 2) b.at(0, ground + upper, front - out - midOut, () => balcony(b, { w: midW * 0.5, railing: 'scroll', depth: 1 }));

  // Garden walls towards the sea with a gate and steps to the water.
  for (const [len, q] of [[left, 1], [right, -1]] as const) {
    if (len < 2.5) continue;
    b.at(q * (w / 2 + len / 2), 0, front + 0.3, () => {
      const l = (len - 2.6) / 2;
      for (const k of [1, -1]) if (l > 0.4) b.at(k * (len / 2 - l / 2), 0, 0, () => gardenWall(b, { length: l, style: 'plaster', color: shade(trim, 0.95), h: 2.6, tiled: true, ivy: true, seed: rng.int(0, 1e6) }));
      gardenGate(b, { w: 1.6, style: 'iron', color: '#24312c' });
      if (b.lod < 2) b.mat('marble-grey').at({ z: -0.3 - terrace, y: -quay - 0.5, ry: 0 }, () => {
        b.solid(() => b.stairs(2, (quay + 0.5) / 7, 0.3, 7, { z: -2.1 }));
      });
      if (b.detail) {
        b.mat('iron-black');
        rod(b, [[1.05, -quay - 0.3, -2.3 - terrace], [1.05, 0.7, -2.3 - terrace], [1.05, 0.95, -0.3 - terrace]], 0.025);
      }
    });
  }
}
