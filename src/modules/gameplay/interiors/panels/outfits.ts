import type { BottomStyle, CharacterLook, HairStyle, HatStyle, LocalText, TopStyle } from '@contracts';

type Named<T extends string> = ReadonlyArray<readonly [T, LocalText]>;

export const TOPS: Named<TopStyle> = [
  ['tshirt', { tr: 'Tişört', en: 'T-shirt' }], ['shirt', { tr: 'Gömlek', en: 'Shirt' }], ['sweater', { tr: 'Kazak', en: 'Sweater' }], ['hoodie', { tr: 'Kapüşonlu', en: 'Hoodie' }],
  ['jacket', { tr: 'Ceket', en: 'Jacket' }], ['coat', { tr: 'Palto', en: 'Coat' }], ['suit', { tr: 'Takım elbise', en: 'Suit' }], ['vest', { tr: 'Yelek', en: 'Waistcoat' }],
  ['jersey', { tr: 'Forma', en: 'Football shirt' }], ['dress', { tr: 'Elbise', en: 'Dress' }], ['robe', { tr: 'Bornoz', en: 'Bathrobe' }],
];
export const BOTTOMS: Named<BottomStyle> = [
  ['jeans', { tr: 'Kot', en: 'Jeans' }], ['trousers', { tr: 'Kumaş pantolon', en: 'Trousers' }], ['shorts', { tr: 'Şort', en: 'Shorts' }],
  ['skirt', { tr: 'Etek', en: 'Skirt' }], ['long-skirt', { tr: 'Uzun etek', en: 'Long skirt' }], ['shalwar', { tr: 'Şalvar', en: 'Shalwar' }],
];
export const HATS: Named<HatStyle> = [
  ['none', { tr: 'Şapkasız', en: 'No hat' }], ['flat-cap', { tr: 'Kasket', en: 'Flat cap' }], ['cap', { tr: 'Şapka', en: 'Baseball cap' }], ['beanie', { tr: 'Bere', en: 'Beanie' }],
  ['fez', { tr: 'Fes', en: 'Fez' }], ['sun-hat', { tr: 'Hasır şapka', en: 'Straw hat' }], ['captain', { tr: 'Kaptan şapkası', en: 'Captain’s hat' }],
];
export const HAIR: Named<HairStyle> = [
  ['short', { tr: 'Kısa', en: 'Short' }], ['buzz', { tr: 'Üç numara', en: 'Buzz cut' }], ['curly', { tr: 'Kıvırcık', en: 'Curly' }], ['long', { tr: 'Uzun', en: 'Long' }],
  ['ponytail', { tr: 'At kuyruğu', en: 'Ponytail' }], ['bun', { tr: 'Topuz', en: 'Bun' }], ['bald-ring', { tr: 'Tepesi açık', en: 'Balding' }], ['none', { tr: 'Kel', en: 'Bald' }], ['headscarf', { tr: 'Başörtülü', en: 'Headscarf' }],
];
export const BEARDS: Named<NonNullable<CharacterLook['beard']>> = [
  ['none', { tr: 'Tıraşlı', en: 'Shaved' }], ['stubble', { tr: 'Kirli sakal', en: 'Stubble' }], ['moustache', { tr: 'Bıyık', en: 'Moustache' }], ['full', { tr: 'Sakal', en: 'Beard' }],
];

/** Navy, wool, brick, olive, mustard... colours seen on İstiklal in the autumn. */
export const CLOTH = ['#1f2a3a', '#3b3f46', '#7a7f86', '#e9e4d8', '#8a2f2b', '#c4633a', '#d2a13c', '#59683a', '#2f6a67', '#3e6ea0', '#6d4a7c', '#5b3d2a'];
export const HAIR_COLORS = ['#17120f', '#3a261a', '#6a4527', '#a9793f', '#8c8c8c', '#e4e0d8'];
export const SHOES = ['#1c1a19', '#5a3a25', '#8c6a45', '#e8e6e0', '#9c2f2a', '#2e4a6e'];

/** The neighbour in a list, round and round. */
export function step<T extends string>(list: Named<T>, now: T, by: 1 | -1): T {
  const at = list.findIndex(([id]) => id === now);
  return list[(Math.max(0, at) + by + list.length) % list.length]![0];
}

/** Accepts what a save contains; null when it is no look at all. */
export function readLook(data: unknown): CharacterLook | null {
  const l = data as Partial<CharacterLook> | null;
  return l && typeof l === 'object' && l.top?.style && l.bottom?.style && l.hair?.style && l.shoes?.color && typeof l.height === 'number' ? (l as CharacterLook) : null;
}
