/** Look -> list of parts. Layers that would be hidden are left out, so nothing can poke through. */
import type { CharacterLook, HatStyle, TopStyle } from '@contracts';
import type { Slot } from './slots.ts';
import { luckOf } from './traits.ts';

export interface Worn {
  readonly part: string;
  /** Zones that something else covers. */
  readonly without?: readonly number[];
  /** Slots of the part that take their colour from another entry of the palette. */
  readonly as?: Partial<Record<Slot, Slot>>;
}

const HATS: Readonly<Record<Exclude<HatStyle, 'none'>, string>> = {
  cap: 'cap', beanie: 'beanie', 'flat-cap': 'flat_cap', fez: 'fez', helmet: 'helmet', 'police-cap': 'police_cap', captain: 'captain', chef: 'chef', 'sun-hat': 'sun_hat', 'hard-hat': 'hard_hat',
};

interface TopRule {
  wear: readonly Worn[];
  sleeves: 'short' | 'long';
  /** The throat is open down to the chest. */
  open?: boolean;
  /** A headscarf goes below it, so the collar stays. */
  over?: boolean;
}

const TOPS: Readonly<Record<TopStyle, TopRule>> = {
  tshirt: { wear: [{ part: 'tshirt' }], sleeves: 'short' },
  jersey: { wear: [{ part: 'jersey' }], sleeves: 'short', open: true },
  shirt: { wear: [{ part: 'shirt' }], sleeves: 'long', open: true },
  sweater: { wear: [{ part: 'sweater' }], sleeves: 'long' },
  hoodie: { wear: [{ part: 'hoodie' }], sleeves: 'long' },
  jacket: { wear: [{ part: 'jacket' }, { part: 'undershirt' }], sleeves: 'long', over: true },
  coat: { wear: [{ part: 'coat' }, { part: 'undershirt' }], sleeves: 'long', over: true },
  suit: { wear: [{ part: 'suit' }, { part: 'dickey' }], sleeves: 'long', over: true },
  vest: { wear: [{ part: 'shirt', without: [1, 2], as: { top: 'inner' } }, { part: 'knit_vest' }], sleeves: 'long', open: true },
  apron: { wear: [{ part: 'shirt', without: [2] }, { part: 'apron' }], sleeves: 'long', open: true },
  uniform: { wear: [{ part: 'tucked_shirt', without: [1, 2] }, { part: 'safety_vest' }, { part: 'belt' }], sleeves: 'long', open: true },
  dress: { wear: [{ part: 'dress' }], sleeves: 'short', open: true },
  robe: { wear: [{ part: 'robe' }], sleeves: 'long', open: true },
};

/** Which haircut a style means for this person. */
function haircut(look: CharacterLook): string | null {
  const { style } = look.hair;
  if (style === 'none' || style === 'buzz') return null;
  if (style === 'short') return look.sex === 'female' ? 'bob' : luckOf(look)(20) < 0.5 ? 'short' : 'crop';
  return style === 'bald-ring' ? 'bald_ring' : style;
}

export const sunglasses = (look: CharacterLook): boolean => look.age !== 'child' && luckOf(look)(21) < 0.3;

export function outfitOf(look: CharacterLook): Worn[] {
  const top = TOPS[look.top.style], hair = haircut(look), scarf = hair === 'headscarf', hat = look.hat && look.hat.style !== 'none' ? HATS[look.hat.style] : null;
  const bottom = look.bottom.style.replace('-', '_'), short = look.bottom.style === 'shorts' || look.bottom.style === 'skirt';
  const covered = look.top.style === 'robe';
  const out: Worn[] = [
    { part: 'head', without: [...(hair && hair !== 'bald_ring' ? [1] : []), ...(top.open && !scarf ? [] : [2])] },
    { part: 'eyes' }, { part: 'mouth' }, { part: 'hands' },
    // A scarf lies where the collar would be.
    ...top.wear.map((w) => (scarf && !top.over ? { ...w, without: [...(w.without ?? []), 3] } : w)),
  ];
  if (top.sleeves === 'short') out.push({ part: 'arms' });
  // A dress brings its own skirt; the robe hides everything down to the shoes.
  if (look.top.style === 'dress' || (short && !covered)) out.push({ part: 'legs' });
  if (look.top.style !== 'dress' && !covered) out.push({ part: bottom });
  else if (covered) out.push({ part: 'trousers' });
  if (hair) out.push({ part: hair, without: hat ? [1] : [] });
  if (look.beard === 'full') out.push({ part: 'beard' });
  if (look.beard === 'moustache') out.push({ part: 'moustache' });
  if (hat) out.push({ part: hat });
  if (look.glasses) out.push({ part: 'glasses', without: sunglasses(look) ? [] : [4] });
  if (look.backpack) out.push({ part: 'backpack' });
  const formal = look.top.style === 'suit' || look.top.style === 'coat' || look.top.style === 'robe' || (look.age === 'elder' && look.bottom.style === 'trousers');
  out.push({ part: formal ? 'dress_shoes' : 'sneakers' });
  return out;
}
