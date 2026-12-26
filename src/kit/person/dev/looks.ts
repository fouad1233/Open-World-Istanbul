/** Example people for the preview page: a street, and one sheet per kind of clothing. */
import type { BottomStyle, CharacterLook, HairStyle, HatStyle, TopStyle } from '@contracts';

type Short = Partial<Omit<CharacterLook, 'hair' | 'top' | 'bottom' | 'shoes' | 'hat'>> & {
  hair?: [HairStyle, string]; top?: [TopStyle, string, string?]; bottom?: [BottomStyle, string]; shoes?: string; hat?: [HatStyle, string];
};

export function person({ hair = ['short', '#241812'], top = ['shirt', '#b8c4d0'], bottom = ['jeans', '#35465f'], shoes = '#3a3a3d', hat, ...rest }: Short): CharacterLook {
  return {
    sex: 'male', age: 'young', height: 1.76, build: 0.45, skin: '#d9a582', ...rest,
    hair: { style: hair[0], color: hair[1] }, top: { style: top[0], color: top[1], accent: top[2] }, bottom: { style: bottom[0], color: bottom[1] }, shoes: { color: shoes },
    hat: hat && { style: hat[0], color: hat[1] },
  };
}

const TOPS: TopStyle[] = ['tshirt', 'shirt', 'sweater', 'jacket', 'coat', 'suit', 'vest', 'apron', 'uniform', 'jersey', 'dress', 'hoodie', 'robe'];
const HAIR: HairStyle[] = ['none', 'short', 'buzz', 'curly', 'long', 'ponytail', 'bun', 'bald-ring', 'headscarf'];
const HATS: HatStyle[] = ['cap', 'beanie', 'flat-cap', 'fez', 'helmet', 'police-cap', 'captain', 'chef', 'sun-hat', 'hard-hat'];
const COLORS = ['#7f2f2b', '#c9cdd2', '#2f4b6b', '#4c5a3c', '#8a6b43', '#2a2c33', '#7a5a78', '#d8d2c4', '#31505a', '#b5482f', '#46618a', '#5a5f66', '#3b3550'];
const SKINS = ['#e3b492', '#d19a74', '#c58a63', '#edc3a5', '#b87c57', '#8a5a3c'];

export const SETS: Record<string, () => CharacterLook[]> = {
  street: () => [
    person({ height: 1.78, build: 0.4, beard: 'full', top: ['jacket', '#3d4a3f'], hair: ['short', '#1e1511'], skin: '#d29c77' }),
    person({ sex: 'female', height: 1.63, build: 0.35, hair: ['headscarf', '#8f5a5f'], top: ['coat', '#8d8478'], bottom: ['long-skirt', '#3a3b45'], skin: '#e4b698', shoes: '#4b3a32' }),
    person({ age: 'elder', height: 1.7, build: 0.62, hair: ['bald-ring', '#b9b5ae'], beard: 'moustache', top: ['vest', '#6b4a3a', '#a58a5e'], bottom: ['trousers', '#4b4a46'], hat: ['flat-cap', '#5a5148'], skin: '#c98f69', shoes: '#2b211c' }),
    person({ sex: 'female', age: 'young', height: 1.68, build: 0.25, hair: ['long', '#3b2417'], top: ['tshirt', '#e9e4da', '#b5482f'], bottom: ['jeans', '#5a7396'], skin: '#e8bb9b', shoes: '#efece6', backpack: '#2f4b6b' }),
    person({ age: 'adult', height: 1.8, build: 0.5, top: ['suit', '#2b3040'], bottom: ['trousers', '#2b3040'], hair: ['short', '#2b211b'], beard: 'stubble', skin: '#d8a27e', shoes: '#1d1613' }),
    person({ age: 'child', height: 1.28, build: 0.4, top: ['jersey', '#f0c419', '#8c1d2a'], bottom: ['shorts', '#22283a'], hair: ['short', '#2a1b12'], skin: '#dcab88', shoes: '#c8452e' }),
    person({ sex: 'female', age: 'adult', height: 1.6, build: 0.7, hair: ['short', '#6b4327'], top: ['sweater', '#b89a6a'], bottom: ['trousers', '#33343a'], skin: '#e2b190', glasses: true }),
    person({ age: 'adult', height: 1.74, build: 0.8, top: ['apron', '#dfe3e6', '#7f2f2b'], bottom: ['trousers', '#2c2c30'], hair: ['buzz', '#1b1310'], beard: 'moustache', skin: '#c88e67' }),
    person({ age: 'adult', height: 1.77, build: 0.55, top: ['uniform', '#2f4a72', '#c8e01e'], bottom: ['trousers', '#1f2a40'], hat: ['police-cap', '#1f2a40'], hair: ['short', '#1a1310'], skin: '#d09a75' }),
    person({ sex: 'female', height: 1.66, build: 0.4, hair: ['ponytail', '#22150e'], top: ['dress', '#2f5a52', '#e9dcc0'], skin: '#d9a784', shoes: '#c9b79c' }),
    person({ age: 'young', height: 1.83, build: 0.3, hair: ['curly', '#1d130d'], top: ['hoodie', '#8a8d92', '#e8e8e8'], bottom: ['jeans', '#22262e'], skin: '#b67b55', shoes: '#efeae2', glasses: true }),
    person({ sex: 'female', age: 'elder', height: 1.55, build: 0.75, hair: ['headscarf', '#d8cfc0'], top: ['robe', '#4a4038'], bottom: ['shalwar', '#403a45'], skin: '#d8a583', shoes: '#2a211d' }),
  ],
  tops: () => TOPS.map((top, i) => person({ sex: top === 'dress' ? 'female' : 'male', height: 1.72 + (i % 4) * 0.03, top: [top, COLORS[i]!], hair: top === 'dress' ? ['bun', '#3a2418'] : ['short', '#2a1c14'], bottom: [i % 2 ? 'trousers' : 'jeans', i % 2 ? '#3a3b40' : '#3b4d68'], skin: SKINS[i % 6]! })),
  /** Something worn over something else, dark below light: every shred would show. The first one is the player who reported them. */
  layers: () => [
    person({ height: 1.78, build: 0.35, beard: 'full', top: ['jacket', '#a01f24'], bottom: ['jeans', '#6b4fa0'], hat: ['cap', '#a01f24'], hair: ['short', '#6b3f22'], skin: '#c99a76', shoes: '#c8342e' }),
    person({ height: 1.78, build: 0.35, beard: 'stubble', top: ['jacket', '#2e4a3f', '#e9e4d8'], bottom: ['jeans', '#2f3b4f'], hair: ['short', '#231a15'], skin: '#c99a76', shoes: '#ece8df' }),
    person({ sex: 'female', height: 1.66, build: 0.3, top: ['jacket', '#d9b23a'], bottom: ['jeans', '#26324a'], hair: ['ponytail', '#2a1a12'], skin: '#dcaa86' }),
    person({ age: 'adult', height: 1.8, build: 0.9, top: ['coat', '#b79a72'], bottom: ['trousers', '#22242a'], hair: ['short', '#1d1511'], skin: '#d09a75' }),
    person({ age: 'adult', height: 1.8, build: 0.5, top: ['suit', '#4a5a78'], bottom: ['trousers', '#4a5a78'], hair: ['short', '#2b211b'], skin: '#d8a27e' }),
    person({ age: 'elder', height: 1.7, build: 0.7, top: ['vest', '#8a3b2a', '#e0c890'], bottom: ['trousers', '#4b4a46'], hair: ['bald-ring', '#b9b5ae'], skin: '#c98f69' }),
    person({ sex: 'female', age: 'adult', height: 1.62, build: 0.6, top: ['apron', '#3d5a7a', '#efe9dc'], bottom: ['trousers', '#2c2c30'], hair: ['bun', '#3a2418'], skin: '#e2b190' }),
    person({ age: 'adult', height: 1.77, build: 0.55, top: ['uniform', '#24344e', '#c8e01e'], bottom: ['trousers', '#1f2a40'], hair: ['buzz', '#1a1310'], skin: '#d09a75' }),
  ],
  /** What a player finds in the wardrobe, for the fine level. The first one is who they are on the first day. */
  player: () => [
    person({ height: 1.78, build: 0.35, beard: 'stubble', top: ['jacket', '#2e4a3f', '#e9e4d8'], bottom: ['jeans', '#2f3b4f'], hair: ['short', '#231a15'], skin: '#c99a76', shoes: '#ece8df' }),
    ...([['tshirt', '#c9cdd2'], ['shirt', '#8fa9c4'], ['hoodie', '#6f747c'], ['sweater', '#8a5a3a'], ['coat', '#4a4540']] as const).map(([top, color], i) => person({ height: 1.7 + i * 0.03, build: 0.2 + i * 0.15, beard: i % 2 ? 'none' : 'stubble', top: [top, color], bottom: [i % 2 ? 'trousers' : 'jeans', i % 2 ? '#3a3b40' : '#4a5d7a'], hair: ['short', ['#1d1410', '#5a3a22', '#2a1c14'][i % 3]!], skin: SKINS[i % 6]!, shoes: '#3a3a3d' })),
  ],
  women: () => TOPS.map((top, i) => person({ sex: 'female', height: 1.6 + (i % 4) * 0.03, build: (i % 5) / 4, top: [top, COLORS[(i + 3) % 13]!], hair: [HAIR[3 + (i % 6)]!, '#3a2418'], bottom: [(['jeans', 'skirt', 'trousers', 'long-skirt'] as const)[i % 4]!, '#3b4257'], skin: SKINS[i % 6]! })),
  bottoms: () => (['jeans', 'trousers', 'shorts', 'skirt', 'long-skirt', 'shalwar'] as const).flatMap((b, i) => (['male', 'female'] as const).map((sex) => person({ sex, top: ['tshirt', COLORS[i]!], bottom: [b, COLORS[(i + 5) % 13]!], hair: [sex === 'male' ? 'short' : 'bun', '#2a1c14'] }))),
  hair: () => HAIR.flatMap((h, i) => (['male', 'female'] as const).map((sex) => person({ sex, height: sex === 'male' ? 1.76 : 1.64, hair: [h, h === 'headscarf' ? COLORS[i]! : ['#1d1410', '#4a2d1a', '#7a5230'][i % 3]!], top: ['tshirt', '#dcd8cf'], skin: SKINS[i % 6]!, beard: sex === 'male' ? (['none', 'stubble', 'moustache', 'full'] as const)[i % 4]! : 'none' }))),
  hats: () => HATS.map((h, i) => person({ sex: h === 'sun-hat' ? 'female' : 'male', hat: [h, h === 'chef' ? '#f4f2ec' : h === 'hard-hat' ? '#f0c419' : h === 'fez' ? '#8c1d2a' : COLORS[(i + 5) % 13]!], hair: [h === 'sun-hat' ? 'long' : 'short', '#2a1c14'], top: ['shirt', COLORS[i]!], skin: SKINS[i % 6]! })),
  faces: () => Array.from({ length: 24 }, (_, i) => person({
    sex: i % 2 ? 'female' : 'male', age: (['young', 'adult', 'elder', 'young', 'adult', 'child'] as const)[Math.floor(i / 2) % 6]!, height: 1.6 + i * 0.011, build: ((i * 7) % 10) / 9, skin: SKINS[(i * 5) % 6]!,
    hair: [i % 2 ? (['long', 'ponytail', 'headscarf', 'short', 'bun', 'curly'] as const)[(i >> 1) % 6]! : (['short', 'buzz', 'bald-ring', 'short', 'curly', 'short'] as const)[(i >> 1) % 6]!, ['#1d1410', '#38241a', '#8d8a86', '#5a3a22'][i % 4]!],
    beard: i % 2 || Math.floor(i / 2) % 6 === 5 ? 'none' : (['stubble', 'full', 'moustache', 'none'] as const)[(i >> 1) % 4]!, top: [(['tshirt', 'shirt', 'sweater', 'hoodie'] as const)[i % 4]!, COLORS[i % 13]!], glasses: i % 7 === 3,
  })),
  ages: () => (['child', 'young', 'adult', 'elder'] as const).flatMap((age) => (['male', 'female'] as const).flatMap((sex) => [0, 0.5, 1].map((build) => person({ age, sex, build, height: age === 'child' ? 1.3 : sex === 'male' ? 1.76 : 1.63, top: ['tshirt', '#8fa3b5'], bottom: ['jeans', '#3b4d68'], hair: [sex === 'male' ? 'short' : 'ponytail', age === 'elder' ? '#a8a39b' : '#2a1c14'] })))),
};
