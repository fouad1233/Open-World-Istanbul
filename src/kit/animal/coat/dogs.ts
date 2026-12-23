/** Street dogs, horses and the dolphin. */
import { smoothstep } from '@core/math/index.ts';
import { above, below, eye, fbm, hex, noise, over, set, shade, strands, type Coat, type Paint } from './brush.ts';

interface Look { base: Paint; back: Paint; pale: Paint; mask: Paint; maskSize: number; white: number; tan?: Paint; stripes?: number }
const WHITE = hex('#ece4d4');

function dog(look: Look): Coat {
  return (s, out) => {
    if (s.part === 'eye.l' || s.part === 'eye.r') return eye(s, out, hex('#6d4522'), 'round', [18, 14, 12]);
    if (s.part === 'tag') {
      // The municipality marks vaccinated and neutered dogs with a button in the ear.
      set(out, s.along < 0.12 ? [190, 160, 40] : [246, 204, 44]);
      return 0.35;
    }
    const around = Math.abs(s.around - 0.5), wob = fbm(s.x * 9 + 3, s.y * 9, s.z * 9, 21) - 0.5;
    set(out, look.base);
    shade(out, 0.86 + 0.28 * fbm(s.x * 48, s.y * 48, s.z * 34, 5));
    if (s.part === 'body') {
      over(out, look.back, below(around, 0.2 + wob * 0.12, 0.13) * above(s.z, -0.42, 0.06) * 0.75);
      over(out, look.pale, above(around, 0.36, 0.08) * 0.8);
      over(out, look.pale, above(s.y, 0.66, 0.03) * below(s.y, 0.71, 0.03) * above(around, 0.22, 0.1) * 0.35);
    } else if (s.part === 'tail') {
      over(out, look.back, below(Math.abs(s.around - 0.25), 0.2, 0.12) * 0.6);
      over(out, look.mask, above(s.along, 0.82, 0.06) * 0.6);
      over(out, look.pale, below(Math.abs(s.around - 0.75), 0.15, 0.12) * 0.7);
    } else if (s.part.startsWith('leg')) over(out, look.pale, above(s.along, 0.45, 0.2) * 0.55);
    if (look.stripes) {
      const band = Math.sin((s.part === 'body' ? s.z * 62 + (s.y - 0.5) * 12 : s.along * 26) + wob * 9);
      over(out, look.back, above(band, 0.2, 0.4) * look.stripes * above(noise(s.x * 14, s.y * 14, s.z * 7, 8), 0.3, 0.15));
    }
    if (look.tan) {
      if (s.part.startsWith('leg')) over(out, look.tan, above(s.along + wob * 0.1, 0.5, 0.05));
      if (s.part === 'body') {
        over(out, look.tan, above(-s.z, 0.545, 0.02) * above(around, 0.17, 0.05) * 0.95);
        over(out, look.tan, below(Math.hypot((Math.abs(s.x) - 0.04) / 0.014, (s.y - 0.8) / 0.011), 1, 0.3));
        over(out, look.tan, below(Math.hypot((Math.abs(s.x) - 0.05) / 0.045, (s.y - 0.55) / 0.05), 1, 0.2) * above(-s.z, 0.28, 0.02));
      }
    }
    if (look.white > 0) {
      let w = -1;
      if (s.part === 'body') w = s.z < -0.45 ? (0.018 + look.white * 0.02 + Math.max(0, -0.56 - s.z) * 0.9 - Math.abs(s.x) + wob * 0.03) * 22 : (0.4 + look.white * 0.08 + smoothstep(-0.16, -0.36, s.z) * 0.24 - s.y + wob * 0.12) * 14;
      else if (s.part.startsWith('leg')) w = (s.along - 0.72 + look.white * 0.3 + wob * 0.25) * 12;
      else if (s.part === 'tail') w = (s.along - 0.86) * 14;
      over(out, WHITE, smoothstep(-0.4, 0.4, w));
    }
    if (s.part === 'ear') over(out, look.mask, 0.55 + 0.35 * s.along);
    shade(out, strands(s, 0.15));
    if (s.part === 'body' && s.z < -0.47) {
      over(out, look.mask, above(-s.z + wob * 0.03, 0.6 - look.maskSize * 0.06, 0.03) * look.maskSize);
      over(out, [18, 14, 13], below(Math.hypot((Math.abs(s.x) - 0.052) / 0.021, (s.y - 0.772) / 0.014), 1, 0.2) * 0.8);
      over(out, [96, 50, 50], above(around, 0.45, 0.01) * above(-s.z, 0.55, 0.008) * below(-s.z, 0.642, 0.002));
      const nose = below(Math.hypot(s.x / 0.021, (s.y - 0.729) / 0.0135), 1, 0.15) * above(-s.z, 0.6495, 0.003);
      over(out, [22, 19, 20], nose);
      if (nose > 0.6) return 0.38;
    }
    if (s.part === 'jaw') {
      set(out, look.mask);
      if (Math.sin(s.around * Math.PI * 2) > 0.1) set(out, [188, 92, 92]);
    }
    if (s.part.startsWith('leg') && s.along > 0.965) set(out, [44, 38, 34]);
    return 0.94;
  };
}

function horse(base: Paint, points: Paint, dapple: number): Coat {
  return (s, out) => {
    if (s.part === 'eye.l' || s.part === 'eye.r') return eye(s, out, hex('#2c1a10'), 'dark', [14, 11, 10]);
    set(out, base);
    shade(out, 0.94 + 0.12 * fbm(s.x * 8, s.y * 8, s.z * 8, 2));
    if (dapple) over(out, [236, 236, 236], above(noise(s.x * 11, s.y * 11, s.z * 11, 4), 0.55, 0.12) * dapple * below(s.y, 1.5, 0.2));
    const around = Math.abs(s.around - 0.5);
    if (s.part === 'tail') set(out, points);
    if (s.part.startsWith('leg')) over(out, points, above(s.along, 0.45, 0.1));
    if (s.part.startsWith('leg') && s.along > 0.86) {
      set(out, [58, 50, 44]);
      return 0.5;
    }
    if (s.part === 'body') {
      // Mane, forelock, dark muzzle.
      over(out, points, below(around, 0.045 + 0.012 * noise(s.z * 60, 1, 1, 6), 0.012) * above(-s.z, 0.6, 0.05) * below(-s.z, 1.1, 0.02));
      over(out, points, above(-s.z, 1.36, 0.05) * 0.85);
    }
    if (s.part === 'jaw') set(out, points);
    shade(out, strands(s, s.part === 'tail' ? 0.4 : 0.05));
    return 0.62;
  };
}

const dolphin: Coat = (s, out) => {
  if (s.part === 'eye.l' || s.part === 'eye.r') return eye(s, out, hex('#2a2320'), 'dark', [40, 44, 50]);
  const around = Math.abs(s.around - 0.5);
  set(out, hex('#5b6874'));
  if (s.part === 'body') {
    // Dark cape, grey flank, white belly.
    over(out, hex('#3b4550'), below(around + 0.03 * Math.sin(s.z * 4), 0.16, 0.05));
    over(out, hex('#dfe3e4'), above(around - 0.03 * Math.sin(s.z * 3.2 + 1), 0.36, 0.035));
    over(out, hex('#2c333b'), below(Math.abs(s.y + 0.045), 0.004, 0.003) * above(-s.z, 1.02, 0.02) * 0.7);
  } else if (s.part !== 'jaw') set(out, hex('#3f4954'));
  else set(out, hex('#c6cccf'));
  shade(out, 0.95 + 0.1 * fbm(s.x * 9, s.y * 9, s.z * 5, 3));
  return 0.22;
};

export const DOGS: Record<string, Coat> = {
  sandy: dog({ base: hex('#c39a63'), back: hex('#94703f'), pale: hex('#e2c9a0'), mask: hex('#2c241f'), maskSize: 0.95, white: 0 }),
  'sandy-white': dog({ base: hex('#c08d52'), back: hex('#a3713a'), pale: hex('#e9d6b4'), mask: hex('#4a372a'), maskSize: 0.25, white: 0.6 }),
  'black-tan': dog({ base: hex('#282321'), back: hex('#1a1716'), pale: hex('#332b27'), mask: hex('#1c1816'), maskSize: 0.35, white: 0, tan: hex('#a06a37') }),
  brindle: dog({ base: hex('#8b6a45'), back: hex('#33281f'), pale: hex('#b79a72'), mask: hex('#2a221d'), maskSize: 0.9, white: 0.12, stripes: 0.75 }),
};
export const OTHERS: Record<string, Coat> = { bay: horse(hex('#6e3f22'), hex('#1c1512'), 0), 'dapple-grey': horse(hex('#8d9094'), hex('#3b3b3f'), 0.65), dolphin };
