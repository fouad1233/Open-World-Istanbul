import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bayOn, turretOn } from './bays.ts';
import { verandah } from './balconies.ts';
import { stepsHeight } from './doors.ts';
import { row, wallsOn, type Opening } from './facade.ts';
import { bracketRow, cornerBoards, stringCourse } from './ornament.ts';
import { dice } from './palette.ts';
import { chimney } from './rooftop.ts';
import { tiledRoof } from './roofs.ts';
import { rectPlan } from './shapes.ts';
import { onSite, type Site } from './site.ts';
import { timberSkin, wornBoards, type HouseOptions } from './timber.ts';
import type { WindowOptions } from './windows.ts';

export interface MansionOptions extends HouseOptions {
  turret?: 'left' | 'right' | 'none';
  turretRoof?: 'dome' | 'onion' | 'spire';
  /** Verandah along the garden front. */
  verandah?: boolean;
  shutters?: boolean;
}

/** Large timber mansion of Büyükada or Erenköy: verandah with fretwork, corner turret, carved gables, balcony. */
export function woodenMansion(b: ModelBuilderApi, o: MansionOptions = {}): void {
  onSite(b, (s) => mansionOn(s, o));
}

function mansionOn(s: Site, o: MansionOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 13, o.d ?? 11, o.floors ?? 3];
  const wear = o.wear ?? 0;
  const skin = timberSkin(rng, wear, o.color ?? (wear > 0.6 ? undefined : '#f2ede1'));
  const trim = o.trim ?? (wear > 0.6 ? skin.trim : '#ffffff');
  const joinery = o.joinery ?? '#3f5f4e';
  const steps = 6, foot = stepsHeight(steps), h = 3.5, H = foot + h * floors;
  const turretSide = o.turret === 'none' ? 0 : o.turret === 'right' ? -1 : 1;
  const porch = o.verandah ?? true, porchD = 2.4;
  const shutters = o.shutters ?? true;
  const win: WindowOptions = { w: 0.95, h: 2, bars: 'cross', trim: 'hood', trimColor: trim, frame: trim, shutters: shutters ? 'louver' : 'none', shutterColor: joinery };
  const plan = rectPlan(w, d);

  // The middle third steps forward and ends in a carved gable.
  const midW = w * 0.34, midD = 1.1, lift = 0.35, mainRise = 2.9, mainEave = turretSide ? 0.8 : 0.95;
  const front = -d / 2;
  wallsOn(s, plan, { h: foot, mat: 'rubble-wall' }, rng, (e, i) => (i === 0 ? [] : row(3, e.length, 0.3, { w: 0.8, h: 0.45, trim: 'none', bars: 'none', grille: 'bars' })));
  s.within({ y: foot }, () => {
    wallsOn(s, plan, { h: h * floors, mat: skin.mat, color: skin.color, thickness: 0.18 }, rng, (e, i) => {
      const list: Opening[] = [];
      for (let f = 0; f < floors; f++) {
        const y = f * h + 0.8;
        if (i === 0) {
          for (const q of [1, -1]) {
            if (q === turretSide) continue;
            const wing = (w - midW) / 2, n = Math.max(1, Math.floor(wing / 2));
            for (let k = 0; k < n; k++) list.push({ x: q * (midW / 2 + ((k + 0.5) * wing) / n), y, window: win });
          }
        } else list.push(...row(i === 2 ? 4 : 3, e.length, y, win));
      }
      return list;
    });
    cornerBoards(b, { plan, h: h * floors, color: trim, width: 0.22 });
    for (let f = 0; f < floors; f++) b.at(0, f * h - 0.08, 0, () => stringCourse(b, { plan, h: 0.26, out: 0.08, mat: 'white', color: trim }));
    if (wear > 0.4) b.at(0, 0, front, () => wornBoards(b, w, 0.3, h * floors - 0.5, 34, rng));

    // Projecting middle with the door, tall windows above and a gable room on top.
    s.within({ z: front }, () => {
      const box: Vec2[] = [[midW / 2, 0], [midW / 2, -midD], [-midW / 2, -midD], [-midW / 2, 0]];
      wallsOn(s, box, { h: h * floors + lift, mat: skin.mat, color: skin.color, thickness: 0.16 }, rng, (e, i) => {
        if (i !== 1) return [];
        const list: Opening[] = [{ x: 0, y: 0, door: { w: 1.5, h: 2.9, style: 'panel', color: joinery, trim: 'board', trimColor: trim, lamp: o.lamp ?? true, anchor: o.anchor } }];
        for (let f = 1; f < floors; f++) list.push(...row(3, e.length, f * h + 0.12, { ...win, w: 0.9, h: 2.65, shutters: 'none', bars: 'casement' }));
        return list;
      }, false);
      cornerBoards(b, { plan: [[midW / 2, 0.1], [midW / 2, -midD], [-midW / 2, -midD], [-midW / 2, 0.1]], h: h * floors + lift, color: trim, width: 0.18 });
      // The ridge of the gable runs back until it meets the slope of the main roof.
      const rise = midW * 0.38, meets = (lift + rise) / (mainRise / (d / 2 + mainEave)) - mainEave + midD + 0.35;
      b.at(0, h * floors + lift, meets / 2 - midD, () => tiledRoof(b, { w: midW, d: meets, kind: 'gable', ridge: 'z', eave: 0.7, h: rise, soffit: trim, gableMat: skin.mat, gableColor: skin.color, carved: true, dies: true }));
    });

    // Turret at the corner, one storey higher than the house.
    if (turretSide) {
      const r = 2;
      s.within({ x: turretSide * (w / 2 - 0.5), z: front + 0.4 }, () => turretOn(s, {
        r, h: h * floors + 1.4, floors, mat: skin.mat, color: skin.color, trimColor: trim, roof: o.turretRoof ?? 'spire', roofMat: 'lead',
        window: { ...win, w: 0.78, shutters: 'none', trim: 'board' }, hidden: turretSide > 0 ? [2, 3, 4] : [4, 5, 6],
      }, rng));
      b.at({ x: turretSide * (w / 2 - 0.5), z: front + 0.4, y: -foot }, () => b.mat('rubble-wall').cylinder(r + 0.12, foot, { segments: 8, flat: true, caps: false }));
      b.collideCylinder(r, h * floors, { x: turretSide * (w / 2 - 0.5), z: front + 0.4 });
    }
    // Square bay on the free wing, first floor and up.
    const wing = (w - midW) / 2;
    const bx = -(turretSide || 1) * (midW / 2 + wing / 2);
    if (floors > 1) s.within({ x: bx, y: h, z: front }, () => bayOn(s, { w: Math.min(wing - 0.7, 3), h, floors: 1, depth: 0.9, mat: skin.mat, color: skin.color, trimColor: trim, window: { ...win, shutters: 'none', trim: 'board' }, roof: 'lead', brackets: 'curved' }, rng));
  });

  b.collideBox(w, H, d);
  b.collideBox(midW, H, midD, { z: front - midD / 2 });

  // Verandah: from the turret to the other corner, the steps in front of the door.
  if (porch) {
    const from = turretSide > 0 ? w / 2 - 2.7 : w / 2, to = turretSide < 0 ? -w / 2 + 2.7 : -w / 2;
    const pw = from - to, bays = Math.max(3, Math.round(pw / 2.1));
    const entrance = Math.min(bays - 1, Math.max(0, Math.floor((from / pw) * bays)));
    const ex = from - ((entrance + 0.5) * pw) / bays;
    s.within({ x: (from + to) / 2, z: front - midD }, () => verandah(b, { w: pw, depth: porchD, h: 2.85, floor: foot, bays, entrance, color: trim, roof: floors < 3 || rng.chance(0.4) }));
    b.mat('wood-deck').box(pw, 0.08, midD, { x: (from + to) / 2, y: foot - 0.08, z: front - midD / 2 }).mat('rubble-wall').box(pw, foot - 0.08, midD, { x: (from + to) / 2, z: front - midD / 2, skip: 'tk' });
    b.collideBox(pw, foot, midD, { x: (from + to) / 2, z: front - midD / 2 });
    b.at(ex, 0, front - midD - porchD - 0.29 * steps, () => {
      b.mat('marble-grey').solid(() => b.stairs(pw / bays - 0.15, 0.17, 0.29, steps));
    });
    // Upper balcony on top of the verandah.
    b.at(0, foot + 3.1, front - midD, () => {
      b.mat('wood-deck').box(pw + 0.2, 0.08, porchD + 0.1, { x: (from + to) / 2, z: -porchD / 2 });
    });
    s.within({ x: (from + to) / 2, y: foot + 3.18, z: front - midD }, () => verandah(b, { w: pw, depth: porchD, h: 2.5, floor: 0, bays, color: trim, roof: true, railing: 'fretwork' }));
  }

  // Main roof with brackets under the eaves.
  s.within({ y: H }, () => {
    if (b.detail) for (const [x, z, ry, l] of [[0, front, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]] as const) {
      s.within({ x, z, ry }, () => bracketRow(b, { w: l - 0.4, n: Math.round(l / 1.6), out: 0.7, drop: 0.7, width: 0.1, kind: 'scroll', color: trim }));
    }
    tiledRoof(b, { w, d, eave: mainEave, h: mainRise, soffit: trim, old: wear > 0.4 });
    b.at(-w * 0.28, 1.6, 1.2, () => chimney(b, { h: 2, w: 0.6, pots: 3 }));
    b.at(w * 0.2, 1.6, 2, () => chimney(b, { h: 1.8, w: 0.55 }));
  });
}
