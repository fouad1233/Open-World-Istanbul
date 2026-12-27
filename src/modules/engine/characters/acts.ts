/** From the words of the game (`play('walk', { speed: 1.2 })`) to clips. Pure. */
import type { AnimationId, CharacterLook } from '@contracts';
import { luckOf } from '@kit/person/traits.ts';
import { CLIPS, clipFor, type ClipId, type Gait } from '@kit/person/motion/index.ts';

/** What the whole body does. */
export interface Act {
  /** For gaits only a hint: the ground speed decides. */
  clip: ClipId;
  gait: boolean;
  /** Metres per second over the ground, negative = backwards; gaits only. */
  ground: number;
  rate: number;
  once: boolean;
  /** Stays in the last pose when it is over. */
  hold: boolean;
}

export type Steps = Required<Gait>;
export interface PlayWish { speed?: number; fade?: number; once?: boolean }

/** Metres per second of `speed: 1` for everybody who moves handles; the feet then fit the ground by themselves. */
export const GROUND: Partial<Record<AnimationId, number>> = { idle: 0, walk: 1.35, run: 3.4, sprint: 6.6 };
/** Clip while moving and while standing; `speed: 1` = that many metres per second. */
const TWO: Partial<Record<AnimationId, readonly [moving: ClipId, still: ClipId, speed: number]>> = {
  crouch: ['crouch.walk', 'crouch', 1.1], carry: ['carry.walk', 'carry', 1], 'push-cart': ['push-cart', 'push-cart.wait', 1],
};
/** Guns that need both hands and the shoulder. */
const LONG = new Set(['rifle', 'sniper-rifle', 'shotgun', 'launcher']);

export const standing = (): Act => ({ clip: 'idle', gait: true, ground: 0, rate: 1, once: false, hold: false });

export function actOf(animation: AnimationId, wish: PlayWish, luck: number, steps: Steps): Act {
  const speed = wish.speed ?? 1, once = wish.once ?? false, ground = GROUND[animation];
  if (ground !== undefined) return { ...standing(), clip: steps[ground === 0 ? 'idle' : animation as 'walk' | 'run' | 'sprint'], ground: ground * speed };
  const two = TWO[animation];
  if (two) {
    const moves = wish.speed !== undefined && Math.abs(speed) > 0.05, clip = two[moves ? 0 : 1];
    return { clip, gait: false, ground: 0, rate: moves ? (speed * two[2]) / (CLIPS[clip].speed ?? two[2]) : 1, once, hold: false };
  }
  // `once` with a clip that something follows (knockdown -> get up): whoever asks decides what comes next.
  return { clip: clipFor(animation, luck), gait: false, ground: 0, rate: speed, once, hold: once && animation === 'knockdown' };
}

/** Clip of the upper body; long guns are aimed in another way. */
export function upperOf(animation: AnimationId, luck: number, held: string | null): ClipId {
  if (held && LONG.has(held) && (animation === 'aim' || animation === 'shoot')) return `${animation}.long` as ClipId;
  return clipFor(animation, luck);
}

const IDLES: readonly ClipId[] = ['idle', 'idle.watch', 'idle', 'idle.pockets', 'idle.watch', 'idle.folded'], SKIRT_IDLES: readonly ClipId[] = ['idle', 'idle.watch', 'idle.folded'];
/** Hands behind the back: old men and policemen. */
const OLD_IDLES: readonly ClipId[] = ['idle.behind', 'idle', 'idle.watch'];

/** How this person walks and waits. The player (`plain`) moves without peculiarities. */
export function stepsOf(look: CharacterLook, plain: boolean): Steps {
  const luck = luckOf(look)(50), run: ClipId = luck < 0.4 && !plain ? 'run.jog' : 'run';
  if (plain) return { idle: 'idle', walk: 'walk', run: 'run', sprint: 'sprint' };
  const idles = look.age === 'elder' || look.top.style === 'uniform' ? OLD_IDLES : /skirt|shalwar/.test(look.bottom.style) || look.top.style === 'dress' || look.top.style === 'robe' ? SKIRT_IDLES : IDLES;
  const idle = idles[Math.floor(luckOf(look)(51) * idles.length)]!;
  if (look.age === 'elder') return { idle, walk: 'walk.elder', run: 'run.jog', sprint: 'run' };
  if (look.sex === 'female' && (look.top.style === 'suit' || look.top.style === 'dress') && luck < 0.6) return { idle, walk: 'walk.heels', run, sprint: 'sprint' };
  return { idle, walk: luck < 0.1 ? 'walk.tired' : luck > 0.85 ? 'walk.brisk' : 'walk', run, sprint: 'sprint' };
}

/** Gait of the crowd for a ground speed. */
export const gaitAt = (steps: Steps, ground: number): ClipId => {
  const v = Math.abs(ground);
  return v < 0.12 ? steps.idle : v < 2.1 ? steps.walk : v < 5 ? steps.run : steps.sprint;
};

type Style = 'level' | 'high' | 'tray' | 'hang' | 'loose';
const HANGS = new Set(['plastic-bag', 'shopping-bag', 'grocery-bag', 'handbag', 'briefcase', 'suitcase', 'garbage-bag', 'umbrella-closed', 'bucket', 'rubbish-bin']);
const HIGH = new Set(['umbrella', 'balloon', 'flag', 'torch-fire']);
const LOOSE = new Set(['pistol', 'smg', 'shotgun', 'rifle', 'sniper-rifle', 'launcher', 'grenade', 'molotov', 'knife', 'baseball-bat', 'hammer', 'spanner', 'screwdriver', 'tesbih', 'walkie-talkie', 'fishing-rod', 'fishing-rod-short', 'broom', 'broom-twig', 'mop', 'shovel', 'saz', 'darbuka', 'football']);

export const styleOf = (prop: string): Style => (HANGS.has(prop) ? 'hang' : HIGH.has(prop) ? 'high' : LOOSE.has(prop) ? 'loose' : prop.startsWith('tray-') ? 'tray' : 'level');

/** Clips in which the arms are free to carry something. */
const FREE = /^(idle|walk|run|sit$|sit\.|sit-ride|lean|listen)/;

/** The arm that carries, while nothing else is asked of it. */
export function carryOf(act: Act, right: string | null): ClipId | null {
  if (!right || !(act.gait || FREE.test(act.clip)) || Math.abs(act.ground) > 5) return null;
  const style = styleOf(right);
  return style === 'hang' || style === 'loose' ? null : `hold.${style}`;
}

/** Movements that make no sense with empty hands bring their thing along. */
const BRINGS: Readonly<Record<string, readonly [hand: 0 | 1, prop: string]>> = {
  phone: [0, 'phone'], selfie: [0, 'phone'], fish: [0, 'fishing-rod'], sweep: [0, 'broom'], 'sit-tea': [0, 'tea'], 'play-saz': [1, 'saz'],
};

/** What is in a hand (0 right, 1 left) when nobody has put anything there. */
export function bringsTo(hand: 0 | 1, act: Act, upper: ClipId | null): string | null {
  const thing = BRINGS[(upper ?? act.clip).split('.')[0]!];
  return thing && thing[0] === hand ? thing[1] : null;
}

/**
 * What the two hands show (right, left). Bags go to the left hand while it is free: waving, drinking and phoning are
 * right-handed, and a shopping bag swung over the head is what that looked like.
 */
export function handsOf(right: string | null, left: string | null, act: Act, upper: ClipId | null): [string | null, string | null] {
  const l = left ?? bringsTo(1, act, upper);
  if (right && !l && styleOf(right) === 'hang') return [bringsTo(0, act, upper), right];
  return [right ?? bringsTo(0, act, upper), l];
}
