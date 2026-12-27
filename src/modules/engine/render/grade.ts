import { Vector3, type Node, type UniformNode } from 'three/webgpu';
import { Fn, If, luminance, uniform, vec3 } from 'three/tsl';
import type { GradeLook } from '@contracts/ext/render.ts';

type Rgb = readonly [number, number, number];

/** One look, in values of the finished picture (0 = black, 1 = white). */
export interface Tone {
  /** What black becomes. */
  lift: Rgb;
  /** Above 1 lightens the middle of a colour and leaves black and white alone. */
  gamma: Rgb;
  /** What white becomes. */
  gain: Rgb;
  /** Extra steepness at the middle grey. */
  contrast: number;
  saturation: number;
}

/** What the look depends on. */
export interface Hour {
  /** Height of the sun in degrees, below the horizon negative. */
  sun: number;
  /** 0..24. */
  time: number;
  night: number;
  wetness: number;
  snow: number;
  /** 0..1, what falls right now. */
  rain: number;
  /** Metres of clear view. */
  visibility: number;
}

/** 18 % grey on the screen: contrast turns about it. */
const MIDDLE = 0.52;

const NOON: Tone = { lift: [-0.004, 0, 0.012], gamma: [1.07, 1.05, 1.045], gain: [1.012, 1.005, 0.99], contrast: 0.26, saturation: 1.03 };
const MORNING: Tone = { lift: [0, 0.004, 0.018], gamma: [1.06, 1.06, 1.08], gain: [1.012, 1.006, 0.995], contrast: 0.22, saturation: 1.04 };
const GOLDEN: Tone = { lift: [-0.006, 0.006, 0.044], gamma: [1.1, 1, 0.93], gain: [1.02, 0.995, 0.93], contrast: 0.2, saturation: 1.08 };
const BLUE: Tone = { lift: [-0.004, 0.006, 0.024], gamma: [1.07, 1.09, 1.1], gain: [1.02, 1, 0.985], contrast: 0.15, saturation: 0.96 };
// Streets without a lamp are nearly black already: their shadows stay as light as the film curve leaves them.
const NIGHT: Tone = { lift: [-0.004, 0.006, 0.014], gamma: [1.1, 1.12, 1.13], gain: [1.02, 1, 0.97], contrast: 0.14, saturation: 1.05 };
const GREY: Tone = { lift: [0, 0.006, 0.014], gamma: [0.97, 1.02, 1.08], gain: [0.98, 1, 1.02], contrast: 0.16, saturation: 0.76 };
const SNOW: Tone = { lift: [0, 0.004, 0.014], gamma: [1.14, 1.17, 1.24], gain: [1.03, 1.04, 1.06], contrast: 0.2, saturation: 0.95 };

/** Height of the sun in degrees → look. */
const EVENING: ReadonlyArray<readonly [number, Tone]> = [[-12, NIGHT], [-5, BLUE], [0, GOLDEN], [9, GOLDEN], [24, NOON]];
const DAWN: ReadonlyArray<readonly [number, Tone]> = [[-12, NIGHT], [-5, BLUE], [0, GOLDEN], [4, GOLDEN], [12, MORNING], [30, MORNING], [48, NOON]];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ramp = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const rgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function blend(a: Tone, b: Tone, t: number): Tone {
  if (t <= 0 || a === b) return a;
  return {
    lift: rgb(a.lift, b.lift, t), gamma: rgb(a.gamma, b.gamma, t), gain: rgb(a.gain, b.gain, t),
    contrast: lerp(a.contrast, b.contrast, t), saturation: lerp(a.saturation, b.saturation, t),
  };
}

function atSun(stops: ReadonlyArray<readonly [number, Tone]>, sun: number): Tone {
  const next = stops.findIndex(([h]) => h > sun);
  if (next < 0) return stops[stops.length - 1]![1];
  if (next === 0) return stops[0]![1];
  const [from, a] = stops[next - 1]!, [to, b] = stops[next]!;
  return blend(a, b, ramp(from, to, sun));
}

/** The look of an hour. Every input may creep: nothing in the result jumps. */
export function toneOf({ sun, time, night, wetness, snow, rain, visibility }: Hour, vivid = false): Tone {
  let tone = blend(atSun(EVENING, sun), atSun(DAWN, sun), ramp(12, 10, time) * ramp(2, 3, time));
  const dull = Math.max(rain, ramp(9000, 900, visibility), wetness * 0.35);
  // Lamps stay golden on a wet night.
  tone = blend(tone, GREY, Math.min(1, dull) * (1 - night * 0.7));
  tone = blend(tone, SNOW, snow * (1 - night * 0.8));
  return vivid ? { ...tone, contrast: tone.contrast + 0.1, saturation: tone.saturation + 0.16 } : tone;
}

/** One channel of a tone at `x`. */
export function curveOf(t: Tone, channel: 0 | 1 | 2, x: number): number {
  const y = Math.max(0, lerp(t.lift[channel], t.gain[channel], x)) ** (1 / t.gamma[channel]);
  return y + t.contrast * 4 * y * (1 - y) * (y - MIDDLE);
}

/** The cubic through the curve at 0, 1/3, 2/3 and 1: three multiplications per pixel instead of a power. */
export function cubicOf(t: Tone, channel: 0 | 1 | 2): [number, number, number, number] {
  const at = (x: number): number => curveOf(t, channel, x), a = x0(t, channel), b = at(1 / 3), c = at(2 / 3), d = at(1);
  return [a, -5.5 * a + 9 * b - 4.5 * c + d, 9 * a - 22.5 * b + 18 * c - 4.5 * d, -4.5 * a + 13.5 * b - 13.5 * c + 4.5 * d];
}
/** Below black counts too: it is what makes a channel start later. */
const x0 = (t: Tone, channel: 0 | 1 | 2): number => t.lift[channel];

const vector = (): UniformNode<'vec3', Vector3> => uniform(new Vector3());
const terms = [vector(), vector(), vector(), vector()] as const;
const saturation = uniform(1);
/** 0 = the branch is not taken. */
const running = uniform(0);

/** Values of the next picture. `natural` leaves the film curve as it is. */
export function setGrade(look: GradeLook, hour: Hour): void {
  running.value = look === 'natural' ? 0 : 1;
  if (look === 'natural') return;
  const tone = toneOf(hour, look === 'vivid');
  for (const channel of [0, 1, 2] as const) cubicOf(tone, channel).forEach((v, i) => terms[i]!.value.setComponent(channel, v));
  saturation.value = tone.saturation;
}

/** How much a warm pixel keeps of its own colour, whatever the look does with the rest. */
const SPARED = 0.7;

/** Finished picture → graded picture. About 12 operations with three numbers each. */
export const grade = Fn(([picture]: [Node<'vec3'>]) => {
  const c = picture.toVar();
  If(running.greaterThan(0), () => {
    const [a, b, d, e] = terms;
    const x = c.mul(e).add(d).mul(c).add(b).mul(c).add(a).toConst(), grey = luminance(x).toConst();
    const skin = c.r.sub(c.b).mul(2.5).clamp(0, SPARED);
    c.assign(vec3(grey).add(x.sub(grey).mul(saturation.sub(saturation.sub(1).mul(skin)))).clamp(0, 1));
  });
  return c;
}) as unknown as (picture: Node<'vec3'>) => Node<'vec3'>;
