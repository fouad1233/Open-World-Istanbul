import type { CharacterLook, HairStyle, LocalText } from '@contracts';

type Beard = NonNullable<CharacterLook['beard']>;
export interface Cut {
  name: LocalText;
  hair?: HairStyle;
  beard?: Beard;
  /** Share of the price of a full service. */
  share: number;
}

const MEN: readonly Cut[] = [
  { name: { tr: 'Saç: klasik kısa', en: 'Hair: classic short' }, hair: 'short', share: 0.7 },
  { name: { tr: 'Saç: üç numara', en: 'Hair: buzz cut' }, hair: 'buzz', share: 0.5 },
  { name: { tr: 'Saç: biraz uzat, dalgalı kalsın', en: 'Hair: keep it curly' }, hair: 'curly', share: 0.7 },
  { name: { tr: 'Saç: kazıyalım usta', en: 'Hair: shave it all off' }, hair: 'none', share: 0.6 },
];
const WOMEN: readonly Cut[] = [
  { name: { tr: 'Saç: kısa kesim', en: 'Hair: a short cut' }, hair: 'short', share: 0.9 },
  { name: { tr: 'Saç: fön, açık kalsın', en: 'Hair: blow-dry, worn down' }, hair: 'long', share: 0.7 },
  { name: { tr: 'Saç: at kuyruğu', en: 'Hair: ponytail' }, hair: 'ponytail', share: 0.5 },
  { name: { tr: 'Saç: topuz', en: 'Hair: bun' }, hair: 'bun', share: 0.6 },
];
const BEARDS: readonly Cut[] = [
  { name: { tr: 'Sakal: ustura tıraşı', en: 'Beard: straight-razor shave' }, beard: 'none', share: 0.4 },
  { name: { tr: 'Sakal: bıyık kalsın', en: 'Beard: leave the moustache' }, beard: 'moustache', share: 0.4 },
  { name: { tr: 'Sakal: düzelt, gür kalsın', en: 'Beard: trim it, keep it full' }, beard: 'full', share: 0.4 },
  { name: { tr: 'Sakal: kirli sakal', en: 'Beard: stubble' }, beard: 'stubble', share: 0.4 },
];

/** What makes sense for this head: never what it already has. */
export function offers(look: CharacterLook, what: 'hair' | 'beard'): readonly Cut[] {
  if (what === 'beard') return look.sex === 'male' ? BEARDS.filter((c) => c.beard !== (look.beard ?? 'none')) : [];
  return (look.sex === 'male' ? MEN : WOMEN).filter((c) => c.hair !== look.hair.style);
}

export const cut = (look: CharacterLook, { hair, beard }: Cut): CharacterLook => ({ ...look, hair: hair ? { ...look.hair, style: hair } : look.hair, beard: beard ?? look.beard });
