import type { InteriorPainting, InteriorScene, InteriorView } from '@contracts/ext/interiors.ts';
import { SeededRng } from '@core/math/index.ts';
import { avenue, bridge, degrees, elevation, galataTower, GREENS, LEAD, maidensTower, mosque, ROOFS, skyscraper, slope, WALLS, WHITE, type Eye } from './city-parts.ts';
import { hex, hills, shadeOf, Strip, wave, type Rgb } from './strip.ts';

const FAR = { width: 4096, height: 512, left: -100, right: 100, bottom: -7, top: 13 };

/** Angle from the direction the windows look to. */
const turn = (compass: number, heading: number): number => ((compass - heading + 540) % 360) - 180;

export function paintPanorama(view: InteriorView, seed: number): InteriorPainting | null {
  return view.scene === 'none' ? null : SCENES[view.scene](view, new SeededRng(`${view.scene}/${seed}`));
}

/** Layer of blue hills behind everything. */
function backdrop(s: Strip, eye: Eye, km: number, top: (u: number) => number, tone: Rgb): void {
  s.at(km).ridge(elevation(eye, km, 0), top, (u, v, x, y) => shadeOf(tone, 0.86 + ((x * 7 + y * 13) % 5) * 0.03));
}

/** Hills run out into the sea at the ends of a shore. */
const taper = (u: number, from: number, to: number): number => Math.sqrt(Math.max(0, Math.min(1, (u - from) / 14, (to - u) / 14)));

const SCENES: Record<Exclude<InteriorScene, 'none'>, (view: InteriorView, rng: SeededRng) => InteriorPainting> = {
  /** From the hill of Cihangir: Üsküdar, Maiden's Tower, the first bridge, the old city and the open sea. */
  bosphorus({ height, headingDeg }) {
    const eye: Eye = { height, stretch: 1.7 }, s = new Strip(FAR), at = (c: number): number => turn(c, headingDeg);
    const camlica = (u: number): number => 150 * Math.exp(-(((u - at(80)) / 16) ** 2));
    backdrop(s, eye, 11, (u) => elevation(eye, 11, 190 + 130 * hills(u / 14, 3)), hex('#72808a'));
    slope(s, eye, { from: at(40), to: at(150), near: 2.7, far: 6.2, green: 0.22, floors: [3, 8], rows: 34, ground: (u, t) => 4 + t * (70 + camlica(u) + 70 * hills(u / 9, 5)) * taper(u, at(40), at(152)) }, 'uskudar');
    // The television tower on Çamlıca.
    const tv = at(78);
    s.at(6.4).rect(tv - 0.09, elevation(eye, 6.4, 240), tv + 0.09, elevation(eye, 6.4, 400), hex('#c3c9cc'), 90).polygon([[tv - 0.13, elevation(eye, 6.4, 395)], [tv + 0.13, elevation(eye, 6.4, 395)], [tv + 0.26, elevation(eye, 6.4, 455)], [tv, elevation(eye, 6.4, 500)], [tv - 0.2, elevation(eye, 6.4, 450)]], hex('#d4d9db'), 160).rect(tv - 0.03, elevation(eye, 6.4, 490), tv + 0.03, elevation(eye, 6.4, 590), LEAD, 200, 255);
    mosque(s, eye, at(81), 6.1, 235, 72, [-1.1, -0.8, -0.55, 0.55, 0.8, 1.1], WHITE);
    mosque(s, eye, at(96), 2.75, 6, 26, [-0.95, 0.95]);
    mosque(s, eye, at(108), 2.9, 40, 34, [-1, 1]);
    bridge(s, eye, at(60), at(72), 4.4);
    // European shore on the left: Beşiktaş behind Dolmabahçe.
    slope(s, eye, { from: at(-20), to: at(52), near: 1.6, far: 3.6, green: 0.16, floors: [4, 9], rows: 24, ground: (u, t) => 5 + t * (90 + 50 * hills(u / 7, 9)) * taper(u, at(-40), at(53)) }, 'besiktas');
    mosque(s, eye, at(43), 1.7, 4, 34, [-1, 1], WHITE);
    // Old city on the right: palace woods, Hagia Sophia, Blue Mosque.
    slope(s, eye, { from: at(168), to: at(235), near: 1.9, far: 3.1, green: 0.4, floors: [2, 5], rows: 18, ground: (u, t) => 3 + t * (38 + 10 * wave(u / 6, 4)) * taper(u, at(167), at(260)) }, 'eminonu');
    s.at(2.1).rect(at(178), elevation(eye, 2.1, 38), at(186), elevation(eye, 2.1, 47), hex('#d3c8b2'), 40).rect(at(181), elevation(eye, 2.1, 40), at(181.4), elevation(eye, 2.1, 66), WHITE, 60).polygon([[at(180.9), elevation(eye, 2.1, 66)], [at(181.5), elevation(eye, 2.1, 66)], [at(181.2), elevation(eye, 2.1, 80)]], LEAD);
    mosque(s, eye, at(190), 2.6, 42, 56, [-1.05, -0.8, 0.8, 1.05], hex('#c79a80'));
    mosque(s, eye, at(196), 2.9, 38, 44, [-1.4, -1, -0.7, 0.7, 1, 1.4]);
    maidensTower(s, eye, at(122), 2.1);
    return { far: s, near: rooftops(eye, 'cihangir', 17), nearShape: { cylinder: 45 }, ground: 'water' };
  },

  /** From a waterside mansion on the Asian shore: woods, mansions and the fortress on the other side. */
  strait({ height, headingDeg }) {
    const eye: Eye = { height, stretch: 1.25 }, s = new Strip(FAR), at = (c: number): number => turn(c, headingDeg);
    const ground = (u: number, t: number): number => 3 + t * (58 + 60 * hills(u / 13, 21));
    backdrop(s, eye, 3.5, (u) => elevation(eye, 3.5, 130 + 60 * hills(u / 15, 23)), hex('#5f6f62'));
    slope(s, eye, { from: -100, to: 100, near: 0.95, far: 2.3, green: 0.62, floors: [2, 5], rows: 26, ground }, 'bebek');
    // Fortress: three round towers and a wall that climbs the hill.
    const f = at(300), stone = hex('#b3a58b'), el = (y: number): number => elevation(eye, 1.05, y);
    s.at(1.05).polygon([[f - 5, el(3)], [f - 5, el(16)], [f - 1.2, el(58)], [f + 1.5, el(60)], [f + 5.5, el(22)], [f + 5.5, el(3)], [f + 4.8, el(3)], [f + 4.6, el(14)], [f + 1, el(50)], [f - 0.8, el(48)], [f - 4.3, el(8)], [f - 4.3, el(3)]], stone);
    for (const [u, y, h, w] of [[f - 1, 48, 24, 1.3], [f + 1.7, 46, 26, 1.4], [f - 0.1, 2, 27, 1.5], [f - 5, 3, 14, 0.7], [f + 5.2, 3, 16, 0.7]] as const) {
      s.rect(u - w / 2, el(y), u + w / 2, el(y + h), stone, 50);
      for (let k = -0.5; k < 0.5; k += 0.25) s.rect(u + w * k, el(y + h), u + w * (k + 0.13), el(y + h + 2.4), stone);
    }
    bridge(s, eye, at(332), at(352), 2.3);
    // Mansions with their feet in the water.
    const rng = new SeededRng('yali'), tones = ['#9c3a2c', '#e9e3d2', '#d9b98c', '#8fa7a0', '#efe9dc', '#b4583f'].map(hex);
    for (let u = -99; u < 99;) {
      const w = rng.range(1, 2.3), h = rng.range(9, 14), c = rng.pick(tones), k = 0.94, top = elevation(eye, k, h);
      if (rng.chance(0.55)) {
        s.at(k).rect(u, elevation(eye, k, 0.6), u + w, top, c).polygon([[u - 0.06, top], [u + w + 0.06, top], [u + w * 0.78, elevation(eye, k, h + 4)], [u + w * 0.22, elevation(eye, k, h + 4)]], ROOFS[0]!);
        for (let x = 0.09; x < 0.9; x += 0.15) for (const y of [0.2, 0.6]) s.rect(u + w * x, elevation(eye, k, h * y), u + w * (x + 0.07), elevation(eye, k, h * (y + 0.26)), shadeOf(c, 0.42), rng.chance(0.5) ? 230 : 0);
      }
      u += w * rng.range(1, 1.5);
    }
    mosque(s, eye, at(255), 0.97, 3, 24, [-1, 1], WHITE);
    return { far: s, near: null, nearShape: null, ground: 'water' };
  },

  /** From a hotel in Pera to the south-west: the seven hills with their mosques over the Golden Horn. */
  'golden-horn'({ height, headingDeg }) {
    const eye: Eye = { height, stretch: 1.9 }, s = new Strip(FAR), at = (c: number): number => turn(c, headingDeg);
    backdrop(s, eye, 9, (u) => elevation(eye, 9, 90 + 40 * hills(u / 11, 31)), hex('#7d8489'));
    slope(s, eye, { from: -100, to: 100, near: 1.1, far: 2.6, green: 0.12, floors: [3, 6], rows: 28, ground: (u, t) => 3 + t * (34 + 30 * hills(u / 10, 33)) }, 'fatih');
    mosque(s, eye, at(217), 1.75, 48, 53, [-1.25, -0.95, 0.95, 1.25]);
    mosque(s, eye, at(187), 1.35, 4, 38, [-1, 1]);
    mosque(s, eye, at(247), 2.2, 58, 44, [-1, 1]);
    mosque(s, eye, at(266), 2.1, 52, 36, [-0.95, 0.95]);
    mosque(s, eye, at(172), 2.2, 40, 55, [-1.05, -0.8, 0.8, 1.05], hex('#c79a80'));
    galataTower(s, eye, at(158), 0.5, 36);
    // Galata bridge with its lamps.
    const el = (y: number): number => elevation(eye, 0.95, y);
    s.at(0.95).rect(at(163), el(0.8), at(188), el(7.5), hex('#a9a79f'), 120);
    for (let u = 163.5; u < 188; u += 0.45) s.rect(at(u), el(1.5), at(u + 0.24), el(5), hex('#5d5c58'), 235, u % 3 < 0.5 ? 230 : 0);
    return { far: s, near: rooftops(eye, 'pera', 29), nearShape: { cylinder: 60 }, ground: 'water' };
  },

  /** High over the towers of Levent. */
  skyline({ height, headingDeg }, rng) {
    const eye: Eye = { height, stretch: 1.25 }, s = new Strip({ ...FAR, bottom: -16, top: 14, height: 768 }), at = (c: number): number => turn(c, headingDeg);
    s.at(12).ridge(-16, (u) => elevation(eye, 12, 150 + 120 * hills(u / 13, 41)), (u, v, x, y) => shadeOf(hex('#7b868c'), 0.88 + ((x * 5 + y * 11) % 7) * 0.02));
    slope(s, eye, { from: -100, to: 100, near: 3.4, far: 8, green: 0.2, floors: [4, 11], rows: 40, ground: (u, t) => 20 + t * (90 + 90 * hills(u / 11, 43)) }, 'asia');
    // To the south-east the land falls to the Bosphorus; the ribbon of water carries the bridge.
    const strait = (u: number): number => Math.max(0, 1 - ((u - at(122)) / 26) ** 4);
    s.at(3).rect(at(92), elevation(eye, 2.4, 0), at(152), elevation(eye, 3.4, 22), hex('#6f97ad'));
    slope(s, eye, { from: -100, to: 100, near: 0.9, far: 2.6, green: 0.18, floors: [5, 12], rows: 40, ground: (u, t) => 85 + t * (15 - 95 * strait(u)) }, 'levent');
    bridge(s, eye, at(118), at(131), 3.6);
    avenue(s, eye, rng, at(158), 0.42, 5, 85);
    const glass = ['#5f7f93', '#6d8ea3', '#4b6474', '#8397a3', '#54707a', '#39505e'].map(hex);
    const place = (from: number, to: number, km: number, count: number, tall: readonly [number, number]): void => {
      for (let i = 0; i < count; i++) skyscraper(s, eye, rng, from + ((to - from) * (i + rng.range(0.1, 0.9))) / count, km * rng.range(0.85, 1.15), 95, rng.range(tall[0], tall[1]), rng.range(28, 46), rng.pick(glass));
    };
    // From far to near: the business quarters along the avenue, then the neighbours.
    place(at(60), at(230), 3.1, 34, [60, 150]);
    place(at(178), at(208), 2.4, 11, [90, 210]);
    place(at(132), at(178), 1.9, 13, [90, 220]);
    place(at(20), at(75), 1.5, 8, [80, 190]);
    place(at(76), at(112), 1.3, 6, [100, 215]);
    place(at(140), at(154), 0.95, 2, [120, 225]);
    place(at(166), at(182), 0.8, 2, [130, 240]);
    place(at(205), at(250), 0.62, 5, [110, 236]);
    place(at(100), at(112), 0.5, 1, [150, 171]);
    return { far: s, near: null, nearShape: null, ground: 'city' };
  },

  /** Across a narrow street in Balat: painted row houses with bay windows and washing lines. */
  street(_view, rng) {
    const s = new Strip({ width: 2048, height: 1024, left: -16, right: 16, bottom: -4, top: 12 });
    s.at(0.01);
    const tones = ['#c4563f', '#d9a441', '#5f8f8a', '#d98f9a', '#7a9bbd', '#e3d6b8', '#8b6f9e', '#b9c27a'].map(hex), white = WHITE;
    let k = rng.int(0, 7);
    for (let u = -16; u < 16;) {
      const w = rng.range(4, 5.2), h = rng.range(7.6, 9.4), c = tones[k++ % tones.length]!, dark = shadeOf(c, 0.72);
      s.rect(u, -4, u + w, h, c).rect(u, -4, u + 0.05, h, dark).rect(u, h, u + w, h + 0.25, white).rect(u, h - 0.12, u + w, h, shadeOf(c, 0.55));
      for (let y = -3.8; y < h - 0.3; y += 0.32) if (rng.chance(0.45)) s.rect(u + rng.range(0.1, w * 0.5), y, u + rng.range(w * 0.55, w), y + 0.02, shadeOf(c, 0.94));
      const bay = u + w / 2, bw = w * 0.3;
      s.rect(bay - bw - 0.1, 2.6, bay + bw + 0.1, h - 0.7, shadeOf(c, 1.12)).rect(bay + bw + 0.1, 2.5, bay + bw + 0.3, h - 0.9, dark).rect(bay - bw - 0.15, 2.45, bay + bw + 0.15, 2.65, white).rect(bay - bw - 0.15, h - 0.75, bay + bw + 0.15, h - 0.6, white);
      const pane = (x0: number, y0: number, x1: number, y1: number): void => {
        const lit = rng.chance(0.55) ? Math.round(rng.range(120, 240)) : 0;
        s.rect(x0 - 0.07, y0 - 0.07, x1 + 0.07, y1 + 0.07, white).rect(x0, y0, x1, y1, hex('#3b454b'), lit);
        // Net curtain gathered to the sides.
        for (const [a, b] of [[x0, x0 + (x1 - x0) * 0.32], [x1 - (x1 - x0) * 0.32, x1]] as const) s.rect(a, y0 + 0.05, b, y1, hex('#cfcabd'), Math.round(lit * 0.9));
        s.rect((x0 + x1) / 2 - 0.025, y0, (x0 + x1) / 2 + 0.025, y1, white).rect(x0, y0 + (y1 - y0) * 0.68, x1, y0 + (y1 - y0) * 0.68 + 0.05, white).rect(x0 - 0.12, y0 - 0.16, x1 + 0.12, y0 - 0.06, white);
      };
      for (const y of [3.1, 5.7]) {
        if (y + 1.6 > h - 0.8) continue;
        for (const x of [-0.72, 0, 0.72]) pane(bay + bw * x - 0.3, y, bay + bw * x + 0.3, y + 1.55);
        // Geraniums on the sill.
        for (let x = -bw; x < bw; x += 0.16) if (rng.chance(0.7)) s.rect(bay + x, y - 0.1, bay + x + 0.12, y + rng.range(0.02, 0.2), rng.chance(0.4) ? hex('#d2383f') : GREENS[1]!);
      }
      pane(u + 0.5, -0.4, u + 1.3, 1.2);
      s.rect(u + w - 1.6, -2.9, u + w - 0.6, 0.6, shadeOf(tones[(k + 3) % 8]!, 0.7)).rect(u + w - 1.5, 0, u + w - 0.7, 0.5, hex('#4b5054'), 200);
      s.rect(u + w - 1.8, -4, u + w - 0.4, -2.9, hex('#a29b8c'));
      s.polygon([[u - 0.1, h + 0.25], [u + w + 0.1, h + 0.25], [u + w * 0.8, h + 1.7], [u + w * 0.2, h + 1.7]], shadeOf(ROOFS[k % 4]!, 0.9));
      if (rng.chance(0.6)) s.rect(u + w * 0.7, h + 0.6, u + w * 0.7 + 0.5, h + 2.3, hex('#9b6a55'));
      u += w;
    }
    // Washing between the houses.
    for (const [y, sag] of [[2.35, 0.25], [4.9, 0.35]] as const) {
      const line = (u: number): number => y - sag * (1 - (((u + 16) % 8) / 4 - 1) ** 2);
      for (let u = -16; u < 16; u += 0.05) s.rect(u, line(u), u + 0.05, line(u) + 0.02, hex('#d8d4ca'));
      for (let u = -15; u < 15; u += rng.range(0.6, 1.1)) if (rng.chance(0.6)) s.rect(u, line(u) - rng.range(0.5, 0.95), u + rng.range(0.35, 0.6), line(u), shadeOf(rng.pick([...tones, white, white]), rng.range(0.9, 1.1)));
    }
    const far = new Strip({ ...FAR, width: 1024, height: 128 });
    backdrop(far, { height: 60, stretch: 1 }, 1, (u) => 2 + 2 * hills(u / 8, 51), hex('#8a7f73'));
    return { far, near: s, nearShape: { plane: 7.5 }, ground: 'city' };
  },
};

/** Roofs of the neighbourhood below the window, from 300 m down to the house next door. */
function rooftops(eye: Eye, seed: string, salt: number): Strip {
  const s = new Strip({ width: 4096, height: 1024, left: -100, right: 100, bottom: -52, top: 4 }), rng = new SeededRng(seed), own: Eye = { height: eye.height, stretch: 1 };
  // The hill falls towards the water: roofs far away lie deep below the eye.
  for (let km = 0.34; km > 0.022; km *= 0.86) {
    s.at(km);
    const drop = 9 + km * 105;
    for (let u = -101 + rng.range(0, 3); u < 101;) {
      const w = degrees(km, rng.range(9, 15)), ridge = own.height - drop + hills(u / 9 + km * 20, salt) * 6 - 3;
      const el = (y: number): number => elevation(own, km, ridge + y), k = rng.range(0.82, 1.06), wall = shadeOf(rng.pick(WALLS), k);
      if (rng.chance(0.13)) {
        // Dark dabs first, light ones on top of them: a crown lit from above.
        for (let i = 0; i < 150; i++) {
          const y = -9 + i / 18, x = u + w * (0.5 + rng.range(-0.5, 0.5) * Math.sqrt(Math.max(0.1, 1 - (y + 0.7) / 3))), r = rng.range(0.35, 0.95);
          s.polygon(Array.from({ length: 6 }, (_, j) => [x + degrees(km, Math.cos(j * 1.047) * r), el(y + rng.range(-0.8, 0.8) + Math.sin(j * 1.047) * r)] as const), shadeOf(rng.pick(GREENS), 0.55 + (i / 150) * 0.5 + rng.range(-0.08, 0.12)));
        }
        u += w * 0.9;
        continue;
      }
      s.rect(u, el(-26), u + w, el(0), wall).rect(u + w * 0.94, el(-26), u + w, el(0), shadeOf(wall, 0.8));
      for (let y = -2.6; y > -24; y -= 3.1) for (let x = 0.08; x < 0.9; x += 0.21) {
        const lit = rng.chance(0.42) ? Math.round(rng.range(110, 250)) : 0;
        s.rect(u + w * x, el(y - 0.1), u + w * (x + 0.12), el(y + 1.6), shadeOf(WHITE, 0.95)).rect(u + w * (x + 0.012), el(y), u + w * (x + 0.108), el(y + 1.5), hex('#47525a'), lit, rng.chance(0.2) ? 100 : 0);
      }
      if (rng.chance(0.7)) {
        // Hipped tiles, seen from above: the roof is a broad band with rows.
        const tile = shadeOf(rng.pick(ROOFS.slice(0, 4)), rng.range(0.85, 1.12)), h = rng.range(2.4, 3.6);
        s.polygon([[u - w * 0.03, el(0)], [u + w * 1.03, el(0)], [u + w * 0.8, el(h)], [u + w * 0.2, el(h)]], tile);
        for (let y = 0.3; y < h; y += 0.45) s.line([u + w * 0.2 * (y / h), el(y)], [u + w * (1 - 0.2 * (y / h)), el(y)], shadeOf(tile, 0.84));
        s.line([u + w * 0.2, el(h)], [u + w * 0.8, el(h)], shadeOf(tile, 1.2));
      } else s.rect(u, el(0), u + w, el(0.9), shadeOf(wall, 1.08)).rect(u + w * 0.05, el(0.2), u + w * 0.95, el(0.9), shadeOf(hex('#8f8c86'), k));
      // Chimneys, dishes that all look to the same satellite, water tanks.
      for (let i = rng.int(1, 3); i--;) {
        const x = u + w * rng.range(0.15, 0.85);
        s.rect(x, el(1), x + degrees(km, 0.8), el(rng.range(3.6, 5)), hex('#b08a76')).rect(x - degrees(km, 0.1), el(3.4), x + degrees(km, 0.9), el(3.7), hex('#7a5a4c'));
      }
      if (rng.chance(0.55)) {
        const x = u + w * rng.range(0.1, 0.9), r = 0.55;
        s.rect(x, el(1.5), x + degrees(km, 0.09), el(3.2), hex('#8d959b')).polygon(Array.from({ length: 9 }, (_, j) => [x + degrees(km, Math.cos(j * 0.7) * r * 0.75), el(3.3 + Math.sin(j * 0.7) * r)] as const), WHITE);
      }
      if (rng.chance(0.25)) s.rect(u + w * 0.6, el(0.9), u + w * 0.6 + degrees(km, 1.4), el(2.6), hex('#c9d3d6'));
      u += w * rng.range(1, 1.14);
    }
  }
  return s;
}
