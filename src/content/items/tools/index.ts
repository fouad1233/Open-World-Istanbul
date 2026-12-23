import type { ItemDef } from '@contracts';

/** Using a tool takes it into the hand, using it again puts it away. */
export default [
  { id: 'fishing-rod', name: { tr: 'Olta', en: 'Fishing rod' }, icon: 'fishing-rod', kind: 'tool', price: 1800, prop: 'fishing-rod', about: { tr: 'Galata Köprüsü’nde yerini kap.', en: 'Claim your place on Galata Bridge.' } },
  { id: 'flashlight', name: { tr: 'El feneri', en: 'Torch' }, icon: 'flashlight', kind: 'tool', price: 450, prop: 'flashlight', about: { tr: 'Sarnıçlar ve elektrik kesintileri için.', en: 'For cisterns and power cuts.' } },
  { id: 'camera', name: { tr: 'Fotoğraf makinesi', en: 'Camera' }, icon: 'camera', kind: 'tool', price: 14500, prop: 'camera', about: { tr: 'Işık güzelse durma, çek.', en: 'When the light is good, do not wait.' } },
  { id: 'parachute', name: { tr: 'Paraşüt', en: 'Parachute' }, icon: 'parachute', kind: 'tool', price: 7500, about: { tr: 'Çantanda dursun, atlarken lazım olur.', en: 'Keep it in the bag; it opens when you jump.' } },
  { id: 'umbrella', name: { tr: 'Şemsiye', en: 'Umbrella' }, icon: 'umbrella', kind: 'tool', price: 300, prop: 'umbrella', about: { tr: 'Yağmur başlayınca iki katına satılır.', en: 'Costs twice as much once it rains.' } },
  { id: 'binoculars', name: { tr: 'Dürbün', en: 'Binoculars' }, icon: 'binoculars', kind: 'tool', price: 2200, prop: 'binoculars', about: { tr: 'Çamlıca’dan karşı kıyıyı seyret.', en: 'Watch the other shore from Çamlıca.' } },
  { id: 'broom', name: { tr: 'Süpürge', en: 'Broom' }, icon: 'broom', kind: 'tool', price: 180, prop: 'broom', about: { tr: 'Kapının önünü süpüren mahalleyi süpürür.', en: 'Sweep your own doorstep and the street is clean.' } },
  { id: 'tesbih', name: { tr: 'Tespih', en: 'Prayer beads' }, icon: 'tesbih', kind: 'tool', price: 350, prop: 'tesbih', about: { tr: 'Çek çek, zaman geçsin.', en: 'Click, click, and time goes by.' } },
] satisfies ItemDef[];
