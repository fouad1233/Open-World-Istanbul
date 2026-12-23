import type { ItemDef } from '@contracts';

/** Using a gift gives it to the person next to you. */
export default [
  { id: 'rose', name: { tr: 'Kırmızı gül', en: 'Red rose' }, icon: 'rose', kind: 'gift', price: 100, prop: 'rose', about: { tr: '“Abi yengeye bir gül?”', en: '“A rose for the lady, sir?”' } },
  { id: 'tulips', name: { tr: 'Lale demeti', en: 'Bunch of tulips' }, icon: 'tulips', kind: 'gift', price: 350, prop: 'tulips', about: { tr: 'Nisanda Emirgân’dan.', en: 'April, from Emirgân.' } },
  { id: 'nazar', name: { tr: 'Nazar boncuğu', en: 'Evil-eye bead' }, icon: 'nazar', kind: 'gift', price: 80, prop: 'nazar', about: { tr: 'Maşallah de, tak.', en: 'Wards off envy and bad parking.' } },
  { id: 'fridge-magnet', name: { tr: 'Kız Kulesi magneti', en: 'Maiden’s Tower magnet' }, icon: 'fridge-magnet', kind: 'gift', price: 60, prop: 'fridge-magnet', about: { tr: 'Buzdolabında bir tane daha yer var.', en: 'There is always room for one more on the fridge.' } },
  { id: 'lokum-box', name: { tr: 'Kutu lokum', en: 'Box of Turkish delight' }, icon: 'lokum-box', kind: 'gift', price: 450, prop: 'gift-box', about: { tr: 'Eli boş gidilmez.', en: 'Nobody visits empty-handed.' } },
  { id: 'iznik-tile', name: { tr: 'İznik çinisi', en: 'İznik tile' }, icon: 'iznik-tile', kind: 'gift', price: 900, prop: 'iznik-tile', about: { tr: 'El boyaması, mercan kırmızısı kabarık.', en: 'Hand painted; you can feel the coral red.' } },
  { id: 'copper-pot', name: { tr: 'Bakır cezve', en: 'Copper coffee pot' }, icon: 'copper-pot', kind: 'gift', price: 750, prop: 'cezve', about: { tr: 'Kapalıçarşı’dan, pazarlıkla.', en: 'From the Grand Bazaar, after some haggling.' } },
  { id: 'cat-food', name: { tr: 'Kedi maması', en: 'Cat food' }, icon: 'cat-food', kind: 'gift', price: 60, prop: 'pet-food', about: { tr: 'Mahallenin asıl sahiplerine.', en: 'For the real owners of the neighbourhood.' } },
] satisfies ItemDef[];
