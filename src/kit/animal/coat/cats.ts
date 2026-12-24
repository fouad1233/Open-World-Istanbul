/** The cats of Istanbul. All patterns are painted in the standing pose, so stripes run around body, legs and tail. */
import { smoothstep } from '@core/math/index.ts';
import { above, below, eye, fbm, hex, noise, over, set, shade, strands, type Coat, type Paint, type Spot } from './brush.ts';

const NOSE_Z = -0.289;
interface Look {
  base: Paint;
  dark: Paint;
  belly: Paint;
  /** 0 = plain, 1 = strong tiger stripes. */
  stripes: number;
  /** Share of white: chest, paws, muzzle, flanks. */
  white: number;
  iris: Paint;
  irisLeft?: Paint;
  nose: Paint;
  /** Large patches of a second colour (tortoiseshell). */
  patches?: Paint;
  smoke?: number;
}

const WHITE = hex('#f1ece2');

/** How deep a pixel lies inside the white of a white-and-colour cat, about -1..1. */
function whiteness(s: Spot, white: number): number {
  const wob = (fbm(s.x * 26 + 5, s.y * 26, s.z * 26, 31) - 0.5) * 0.05;
  if (s.part === 'body') {
    const face = s.z < -0.21;
    // The mask: a blaze that widens towards the mouth.
    if (face) return (0.012 + (white - 0.4) * 0.03 + Math.max(0, 0.283 - s.y) * 0.75 + Math.max(0, -0.262 - s.z) * 0.45 - Math.abs(s.x) + wob * 0.5) * 40;
    const chest = smoothstep(-0.09, -0.19, s.z);
    return (0.135 + white * 0.035 + chest * 0.075 - s.y + wob) * 40;
  }
  if (s.part.startsWith('leg')) return (s.along - (s.part.startsWith('leg.f') ? 0.62 : 0.7) + white * 0.25 + wob * 5) * 14;
  if (s.part === 'jaw') return 1;
  return -1;
}

function stripes(s: Spot): number {
  const warp = fbm(s.x * 20, s.y * 24, s.z * 20, 3) - 0.5;
  if (s.part === 'tail') return above(Math.sin(s.along * 46 + warp * 3), 0.05, 0.45) * (0.65 + 0.35 * s.along) + above(s.along, 0.87, 0.03);
  // Shoulder and haunch continue the bands of the flank, further down rings run around the leg.
  if (s.part.startsWith('leg') && s.along < 0.36) return above(Math.sin(s.z * 150 + (s.y - 0.19) * 22 + warp * 7), 0.12, 0.42) * 0.9;
  if (s.part.startsWith('leg')) return above(Math.sin(s.along * 44 + warp * 5), 0.25, 0.4) * below(s.along, 0.78, 0.08) * 0.85;
  if (s.part !== 'body') return 0;
  const back = Math.abs(s.around - 0.5);
  if (s.z < -0.205) {
    // The M on the forehead, lines over the crown and from the eye across the cheek.
    const crown = above(Math.sin(s.x * 420 + warp * 1.5), 0.1, 0.4) * below(back, 0.16, 0.05) * above(s.z, -0.272, 0.006);
    const cheek = above(Math.sin(s.y * 330 + s.z * 160 + warp * 3), 0.35, 0.3) * above(back, 0.2, 0.04) * below(back, 0.37, 0.05) * above(s.z, -0.262, 0.01);
    return Math.max(crown, cheek * 0.8);
  }
  const spine = below(back, 0.045, 0.025), flank = Math.sin(s.z * 150 + (s.y - 0.19) * 22 + warp * 7);
  const broken = above(noise(s.x * 30, s.y * 34, s.z * 14, 5), 0.3, 0.15);
  return Math.max(spine, above(flank, 0.12, 0.42) * broken * below(back, 0.4, 0.07));
}

function cat(look: Look): Coat {
  return (s, out) => {
    if (s.part === 'eye.l' || s.part === 'eye.r') return eye(s, out, s.part === 'eye.l' ? (look.irisLeft ?? look.iris) : look.iris, 'slit', [26, 20, 17]);
    if (s.part === 'tag') return 0.9;
    const belly = s.part === 'body' ? above(Math.abs(s.around - 0.5), 0.37, 0.07) : 0;
    set(out, look.base);
    if (look.patches) {
      const p = fbm(s.x * 30 + 2, s.y * 30, s.z * 22, 41);
      over(out, look.patches, above(p, 0.56, 0.045));
      if (s.part === 'body' && s.z < -0.22) over(out, look.patches, above(s.x + (p - 0.5) * 0.02, 0.002, 0.002) * 0.95);
    }
    // Ticking: every hair is banded, seen from a step away the coat looks sprinkled.
    shade(out, 0.88 + 0.24 * fbm(s.x * 130, s.y * 130, s.z * 90, 17));
    over(out, look.belly, belly * 0.75);
    if (look.stripes > 0) over(out, look.dark, stripes(s) * look.stripes * (look.patches ? 0.35 : 1));
    if (look.smoke) over(out, [150, 156, 168], look.smoke * (0.4 + 0.6 * noise(s.x * 60, s.y * 60, s.z * 40, 9)) * above(s.y, 0.19, 0.05) * 0.35);

    if (s.part === 'body' && s.z < -0.255) {
      // Pale spectacles and chin.
      const spectacles = below(Math.hypot((Math.abs(s.x) - 0.0235) / 0.016, (s.y - 0.2815) / 0.0135), 1, 0.25);
      over(out, look.belly, spectacles * 0.55 * Math.min(1, look.stripes + 0.15));
      over(out, look.belly, above(-s.z, 0.281, 0.004) * below(s.y, 0.262, 0.006) * Math.min(1, look.stripes + 0.2) * 0.8);
      // A dark rim around the eye. Under the eyeball lies the closed lid: fur, and the line where it meets the lower one.
      const ex = (Math.abs(s.x) - 0.0243) / 0.0108, ey = (s.y - 0.2815) / 0.0092, ring = Math.hypot(ex, ey), rim: Paint = look.base[0] > 225 ? [150, 122, 112] : [24, 18, 15];
      over(out, rim, below(ring, 1, 0.12) * above(ring, 0.86, 0.08) * 0.75);
      over(out, [30, 22, 18], below(Math.abs(ey + 0.3 - 0.42 * ex * ex), 0.13, 0.09) * below(ring, 0.98, 0.06) * 0.85);
    }
    if (look.white > 0) over(out, WHITE, smoothstep(-0.35, 0.35, whiteness(s, look.white)));
    if (s.part === 'ear') {
      const front = above(Math.sin(s.around * Math.PI * 2), 0.15, 0.25);
      over(out, [206, 148, 134], front * 0.85 * below(s.along, 0.85, 0.1));
      over(out, look.belly, front * above(noise(s.along * 8, s.around * 60, 1, 3), 0.55, 0.15) * 0.6);
    }
    if (s.part === 'jaw') {
      set(out, look.white > 0 || look.stripes > 0 ? look.belly : look.base);
      if (Math.sin(s.around * Math.PI * 2) > 0.1) set(out, [196, 104, 104]);
    }
    shade(out, strands(s, 0.13));
    if (s.part === 'body' && s.z < -0.27) {
      // Lips and the split under the nose, roof of the mouth, then the nose itself.
      over(out, [70, 48, 42], below(Math.abs(s.x), 0.0012, 0.0008) * below(s.y, 0.2585, 0.001) * above(-s.z, 0.2855, 0.001) * 0.8);
      over(out, [150, 78, 78], above(Math.abs(s.around - 0.5), 0.455, 0.008) * above(-s.z, 0.27, 0.002) * below(-s.z, 0.2865, 0.001));
      const nose = below(Math.hypot(s.x / 0.0072, (s.y - 0.2625) / 0.0042), 1, 0.18) * above(-s.z, -NOSE_Z, 0.0012);
      over(out, look.nose, nose);
      if (nose > 0.6) return 0.45;
    }
    if (s.part.startsWith('leg') && s.along > 0.86) shade(out, 0.94 + 0.06 * Math.sin(s.around * Math.PI * 2));
    return 0.93;
  };
}

const tabby = { base: hex('#97836a'), dark: hex('#2f261e'), belly: hex('#c9b899'), iris: hex('#a9b04a'), nose: hex('#a8614f') };

export const CATS: Record<string, Coat> = {
  tabby: cat({ ...tabby, stripes: 0.92, white: 0 }),
  ginger: cat({ base: hex('#c98a4c'), dark: hex('#9c5828'), belly: hex('#f0d3a6'), stripes: 0.8, white: 0, iris: hex('#c98a2e'), nose: hex('#d98a7a') }),
  tuxedo: cat({ base: hex('#1d1b1c'), dark: hex('#141213'), belly: hex('#2a2728'), stripes: 0, white: 0.42, iris: hex('#b9c24d'), nose: hex('#3a2c2c') }),
  tortoiseshell: cat({ base: hex('#28211e'), dark: hex('#1b1512'), belly: hex('#7a5334'), stripes: 0.3, white: 0, iris: hex('#c49a34'), nose: hex('#54382f'), patches: hex('#ad6a35') }),
  white: cat({ base: hex('#f2eee6'), dark: hex('#e4ddd0'), belly: hex('#f7f3ec'), stripes: 0, white: 0, iris: hex('#d59a2b'), irisLeft: hex('#5aa6d8'), nose: hex('#e3a196') }),
  grey: cat({ base: hex('#77797d'), dark: hex('#58595e'), belly: hex('#95979b'), stripes: 0.35, white: 0, iris: hex('#c2a63a'), nose: hex('#4f5058'), smoke: 1 }),
  'tabby-white': cat({ ...tabby, base: hex('#8f7f6b'), stripes: 0.95, white: 0.62, nose: hex('#d58c7c') }),
  black: cat({ base: hex('#1b191b'), dark: hex('#100f10'), belly: hex('#262224'), stripes: 0, white: 0, iris: hex('#d2b13a'), nose: hex('#221c1d') }),
};
