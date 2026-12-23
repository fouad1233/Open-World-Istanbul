/** Feathers: gulls, pigeons and the hooded crow. */

import { above, below, eye, fbm, hex, noise, over, set, shade, type Coat, type Paint, type Spot } from './brush.ts';

/** Vanes of the open wing: thin dark gaps between the long feathers of the trailing half. */
function vanes(s: Spot, out: Paint, count: number, amount: number): void {
  const q = s.around < 0.5 ? s.around * 2 : (1 - s.around) * 2, long = above(q, 0.42, 0.06), f = s.along * count - q * 1.2, edge = Math.abs(f - Math.round(f));
  shade(out, 1 - amount * long * below(edge, 0.09, 0.07));
  // Two rows of short covering feathers in front.
  shade(out, 1 - amount * 0.5 * below(Math.abs(q - 0.44 - 0.02 * Math.sin(s.along * count * 6)), 0.018, 0.012));
  shade(out, 1 - amount * 0.3 * below(Math.abs(q - 0.26 - 0.02 * Math.sin(s.along * count * 8)), 0.016, 0.012));
}

/** Distance from the leading to the trailing edge, 0..1, whichever side is seen. */
const chord = (s: Spot): number => (s.around < 0.5 ? s.around * 2 : (1 - s.around) * 2);
const isUnder = (s: Spot): boolean => s.around > 0.5;
const scales = (s: Spot, size: number): number => 0.5 + 0.5 * Math.sin(s.along * size + 1.3 * Math.sin(s.around * size * 2.2));

function gull(young: boolean): Coat {
  const mantle = hex(young ? '#8c7c69' : '#8b949c'), white = hex(young ? '#d9cfbf' : '#f3f3f0'), black = hex(young ? '#2f2824' : '#17181a'), yellow = hex(young ? '#c9a58e' : '#e8bf3c');
  const mottle = (s: Spot, out: Paint, k: number): void => {
    if (young) over(out, hex('#6d5c4a'), above(noise(s.x * 110, s.y * 110, s.z * 70, 4), 0.5, 0.15) * k);
  };
  return (s, out) => {
    switch (s.part) {
      case 'eye.l': case 'eye.r': return eye(s, out, hex(young ? '#4a3524' : '#e6cf6a'), 'round', hex(young ? '#3a2c22' : '#c4442a'));
      case 'leg': case 'foot':
        set(out, yellow);
        shade(out, 0.88 + 0.12 * Math.sin(s.along * 40));
        return 0.55;
      case 'jaw':
        set(out, young ? hex('#3a302b') : yellow);
        // The red spot the chicks peck at.
        if (!young) over(out, hex('#c8321e'), below(Math.abs(s.along - 0.66), 0.14, 0.05));
        return 0.4;
      case 'tail':
        set(out, white);
        if (young) over(out, black, above(s.along, 0.66, 0.05));
        shade(out, 0.93 + 0.07 * Math.cos(s.around * Math.PI * 24));
        return 0.8;
      case 'wing': {
        const under = isUnder(s), q = chord(s);
        set(out, under ? white : mantle);
        mottle(s, out, under ? 0.35 : 0.7);
        if (!under) over(out, white, above(q, 0.93, 0.015) * below(s.along, 0.72, 0.03));
        else shade(out, 0.94);
        // Black hand with white mirrors at the very tip.
        const tip = above(s.along - (q - 0.5) * 0.14, under ? 0.8 : 0.75, 0.018);
        over(out, black, tip * (under ? 0.8 : 1));
        if (!young) over(out, white, below(Math.hypot((s.along - 0.955) / 0.022, (q - 0.45) / 0.35), 1, 0.2) + below(Math.hypot((s.along - 0.9) / 0.014, (q - 0.8) / 0.12), 1, 0.2));
        vanes(s, out, 22, 0.16);
        return 0.82;
      }
      case 'folded':
        set(out, mantle);
        mottle(s, out, 0.8);
        over(out, white, below(Math.abs(s.along - 0.6), 0.02, 0.012) * 0.9);
        over(out, black, above(s.along, 0.66, 0.02));
        if (!young) over(out, white, below(Math.abs(s.along - 0.76), 0.014, 0.008) + below(Math.abs(s.along - 0.87), 0.014, 0.008));
        shade(out, 0.94 + 0.08 * scales(s, 40));
        return 0.82;
      default:
        break;
    }
    set(out, white);
    const back = Math.abs(s.around - 0.5);
    over(out, mantle, below(back, 0.2, 0.03) * above(s.z, -0.075, 0.02) * below(s.z, 0.15, 0.012));
    mottle(s, out, 0.5);
    shade(out, 0.97 + 0.05 * scales(s, 130));
    if (s.z < -0.226) {
      set(out, young ? hex('#3a302b') : yellow);
      over(out, hex('#b58f2a'), below(Math.abs(s.y - 0.3035), 0.0008, 0.0005) * (young ? 0 : 0.8));
      return 0.38;
    }
    return 0.85;
  };
}

interface PigeonLook { body: Paint; head: Paint; wing: Paint; bars: Paint; chequer: number; sheen: number; tailBand: number }

function pigeon(look: PigeonLook): Coat {
  return (s, out) => {
    switch (s.part) {
      case 'eye.l': case 'eye.r': return eye(s, out, hex('#e0762a'), 'round', hex('#6b5a55'));
      case 'leg': case 'foot':
        set(out, hex('#c2564f'));
        return 0.6;
      case 'jaw':
        set(out, hex('#3b3638'));
        return 0.45;
      case 'tail':
        set(out, look.body);
        over(out, look.bars, below(Math.abs(s.along - 0.86), 0.08, 0.03) * look.tailBand);
        shade(out, 0.93 + 0.07 * Math.cos(s.around * Math.PI * 24));
        return 0.82;
      case 'wing': {
        const q = chord(s), under = isUnder(s);
        set(out, under ? [214, 216, 220] : look.wing);
        if (!under) {
          over(out, look.bars, below(Math.abs(q - 0.88), 0.055, 0.02) * below(s.along, 0.55, 0.03) + below(Math.abs(q - 0.66), 0.045, 0.02) * below(s.along, 0.42, 0.03));
          over(out, look.bars, look.chequer * below(q, 0.6, 0.05) * above(noise(s.along * 26, q * 13, 2, 3), 0.5, 0.06));
        }
        over(out, look.bars, above(s.along + q * 0.12, 0.8, 0.12) * (under ? 0.35 : 0.7));
        vanes(s, out, 20, 0.2);
        return 0.85;
      }
      case 'folded': {
        set(out, look.wing);
        const low = Math.cos(s.around * Math.PI * 2) * -0.06, p = s.along + low;
        over(out, look.bars, below(Math.abs(p - 0.43), 0.028, 0.012) + below(Math.abs(p - 0.57), 0.032, 0.012));
        over(out, look.bars, look.chequer * below(p, 0.55, 0.05) * above(noise(s.along * 24, s.around * 13, 5, 3), 0.48, 0.06));
        over(out, look.bars, above(s.along, 0.78, 0.04) * 0.85);
        shade(out, 0.94 + 0.08 * scales(s, 44));
        return 0.84;
      }
      default:
        break;
    }
    set(out, look.body);
    const neck = above(-s.z, 0.066, 0.012) * above(s.y, 0.109, 0.01) * below(s.y, 0.169, 0.006);
    over(out, look.head, above(s.y, 0.164, 0.008));
    // The shimmer of the neck: green above, violet towards the breast.
    const green: Paint = [52, 122, 98], violet: Paint = [122, 74, 130];
    over(out, below(s.y + (noise(s.x * 140, s.y * 140, s.z * 140, 6) - 0.5) * 0.02, 0.141, 0.008) > 0.5 ? violet : green, neck * look.sheen);
    if (look.sheen > 0.3) over(out, [226, 228, 232], below(Math.abs(s.around - 0.5), 0.2, 0.04) * above(s.z, 0.055, 0.008) * below(s.z, 0.09, 0.008) * 0.8);
    shade(out, 0.95 + 0.07 * scales(s, 110));
    if (s.z < -0.1185) {
      set(out, hex('#3d3739'));
      // White cere on the root of the bill.
      over(out, [232, 226, 220], above(s.z, -0.1262, 0.0008) * above(s.y, 0.1835, 0.0008));
      return 0.45;
    }
    return neck * look.sheen > 0.4 ? 0.5 : 0.86;
  };
}

const crow: Coat = (s, out) => {
  const black = hex('#17171a'), grey = hex('#9a9690');
  if (s.part === 'eye.l' || s.part === 'eye.r') return eye(s, out, hex('#241a15'), 'dark', [16, 16, 18]);
  set(out, black);
  if (s.part === 'body') {
    const wob = (fbm(s.x * 60, s.y * 60, s.z * 60, 8) - 0.5) * 0.03, hood = above(s.y + wob * 0.6, 0.232, 0.008), bib = above(Math.abs(s.around - 0.5), 0.34, 0.05) * above(-s.z + wob, 0.084, 0.01);
    set(out, grey);
    over(out, black, Math.max(hood, bib));
    shade(out, 0.94 + 0.08 * scales(s, 100));
    if (s.z < -0.196) return 0.32;
    return 0.8;
  }
  if (s.part === 'wing') vanes(s, out, 20, 0.35);
  if (s.part === 'wing' && isUnder(s)) over(out, [70, 70, 74], 0.4);
  if (s.part === 'folded') shade(out, 0.8 + 0.4 * scales(s, 44));
  if (s.part === 'leg' || s.part === 'foot') return 0.5;
  return 0.55;
};

const slate = { body: hex('#8d95a1'), head: hex('#59616e'), wing: hex('#a3aab3'), bars: hex('#2b2c31'), tailBand: 1, sheen: 0.85 };

export const BIRD_COATS: Record<string, Coat> = {
  gull: gull(false),
  'gull-young': gull(true),
  'pigeon-blue': pigeon({ ...slate, chequer: 0 }),
  'pigeon-chequer': pigeon({ ...slate, body: hex('#6e7581'), head: hex('#474d59'), wing: hex('#8b929d'), chequer: 0.9 }),
  'pigeon-white': pigeon({ body: hex('#efeeea'), head: hex('#f1efea'), wing: hex('#efeeea'), bars: hex('#d9d7d2'), chequer: 0, tailBand: 0.2, sheen: 0.08 }),
  'pigeon-red': pigeon({ body: hex('#a98b7c'), head: hex('#8c5f4c'), wing: hex('#c4aa9b'), bars: hex('#8a4c38'), chequer: 0.45, tailBand: 0.3, sheen: 0.4 }),
  crow,
};
