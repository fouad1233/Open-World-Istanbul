import type { AnimationId } from '@contracts';

/** How a body does something that districts, interiors, spots and archetypes ask for by name. */
export interface Activity {
  pose: AnimationId;
  /** Exact clip when the pose alone is not enough. */
  clip?: string;
  /** Thing in the hand; absent = what they carry anyway, null = empty hands. */
  hold?: string | null;
  /** On top of the pose from time to time. */
  arms?: readonly AnimationId[];
  /** Other poses for a while, so that nobody is a machine. */
  rests?: ReadonlyArray<{ pose: AnimationId; clip?: string; seconds: number }>;
  /** Occasion of the lines, and the mean seconds between two of them. */
  says?: string;
  every?: number;
  /** Sits: metres from the surface of a seat down to the origin of the body. */
  seat?: number;
  /** Playback rate or ground speed. */
  speed?: number;
}

const SEAT = 0.45;
const idle: Activity = { pose: 'idle', rests: [{ pose: 'idle', clip: 'idle.folded', seconds: 12 }, { pose: 'idle', clip: 'idle.pockets', seconds: 15 }], says: 'idle', every: 70 };

export const ACTIVITIES: Readonly<Record<string, Activity>> = {
  idle, stand: idle, patrol: { ...idle, rests: [{ pose: 'idle', clip: 'idle.behind', seconds: 20 }] },
  guard: { pose: 'idle', clip: 'idle.behind', says: 'idle', every: 90 },
  talk: { pose: 'talk', rests: [{ pose: 'listen', seconds: 5 }, { pose: 'talk', clip: 'talk.direct', seconds: 4 }, { pose: 'listen', seconds: 7 }], says: 'gossip', every: 22 },
  argue: { pose: 'talk', clip: 'talk.insist', rests: [{ pose: 'listen', clip: 'listen.folded', seconds: 4 }], says: 'argue', every: 7 },
  listen: { pose: 'listen', rests: [{ pose: 'clap', seconds: 4 }, { pose: 'listen', clip: 'listen.folded', seconds: 14 }], says: 'music', every: 80 },
  clap: { pose: 'clap', rests: [{ pose: 'listen', seconds: 9 }], says: 'music', every: 60 },
  wave: { pose: 'wave', rests: [{ pose: 'idle', seconds: 9 }], says: 'greet', every: 40 },
  phone: { pose: 'phone', hold: 'phone', says: 'phone', every: 14 },
  text: { pose: 'phone', clip: 'phone.text', hold: 'phone' },
  photo: { pose: 'phone', clip: 'phone.text', hold: 'phone', rests: [{ pose: 'selfie', seconds: 6 }], says: 'photo', every: 25 },
  selfie: { pose: 'selfie', hold: 'phone', rests: [{ pose: 'phone', clip: 'phone.text', seconds: 5 }], says: 'photo', every: 25 },
  map: { pose: 'phone', clip: 'phone.text', hold: 'phone', says: 'lost', every: 20 },
  sit: { pose: 'sit', seat: SEAT, rests: [{ pose: 'sit', clip: 'sit.crossed', seconds: 40 }, { pose: 'sit', clip: 'sit.forward', seconds: 25 }], says: 'idle', every: 80 },
  'sit-tea': { pose: 'sit-tea', seat: SEAT, hold: 'tea', rests: [{ pose: 'sit', seconds: 14 }], says: 'tea', every: 45 },
  'sit-eat': { pose: 'sit-eat', seat: SEAT, rests: [{ pose: 'sit', seconds: 10 }], says: 'eat', every: 50 },
  'sit-ground': { pose: 'sit-ground', rests: [{ pose: 'sit-ground', clip: 'sit-ground.knees', seconds: 40 }], says: 'idle', every: 80 },
  edge: { pose: 'sit-ground', clip: 'sit-ground.edge', says: 'shore', every: 60 },
  backgammon: { pose: 'sit', clip: 'sit.forward', seat: SEAT, hold: null, rests: [{ pose: 'sit-tea', seconds: 9 }], says: 'backgammon', every: 9 },
  tea: { pose: 'drink', hold: 'tea', rests: [{ pose: 'idle', seconds: 12 }], says: 'tea', every: 40 },
  'stand-eat': { pose: 'stand-eat', hold: 'simit', rests: [{ pose: 'idle', seconds: 8 }], says: 'eat', every: 60 },
  drink: { pose: 'drink', hold: 'tea', rests: [{ pose: 'idle', seconds: 10 }] },
  fish: { pose: 'fish', hold: 'fishing-rod', says: 'fish', every: 50 },
  sell: { pose: 'sell', rests: [{ pose: 'idle', seconds: 7 }], says: 'sell', every: 11 },
  sweep: { pose: 'sweep', hold: 'broom', rests: [{ pose: 'idle', seconds: 6 }], says: 'idle', every: 70 },
  cook: { pose: 'cook', hold: null, says: 'sell', every: 25 },
  carry: { pose: 'carry', says: 'idle', every: 90 },
  lean: { pose: 'lean', says: 'shore', every: 70 },
  rail: { pose: 'lean', clip: 'lean.rail', says: 'shore', every: 70 },
  dance: { pose: 'dance', hold: null, rests: [{ pose: 'clap', seconds: 5 }], says: 'music', every: 40 },
  halay: { pose: 'halay', hold: null, says: 'wedding', every: 26 },
  'play-saz': { pose: 'play-saz', hold: 'saz' },
  pray: { pose: 'pray', hold: null },
  pet: { pose: 'pet', hold: null, rests: [{ pose: 'idle', seconds: 6 }], says: 'cat', every: 20 },
  'hands-up': { pose: 'hands-up', hold: null },
  kick: { pose: 'kick', hold: null, rests: [{ pose: 'idle', seconds: 2 }, { pose: 'clap', seconds: 2 }], says: 'play', every: 12 },
};

export const activityOf = (id: string): Activity => ACTIVITIES[id] ?? idle;
