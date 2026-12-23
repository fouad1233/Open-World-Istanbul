import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'boat-dealer',
  name: { tr: 'Tekne satışı', en: 'Boat dealer' },
  poiTypes: ['shop.boat', 'leisure.marina', 'amenity.boat_storage', 'craft.boatbuilder'],
  names: [
    'Rota Tekne', 'Pruva', 'İskele Sancak', 'Dümen Suyu', 'Alesta Denizcilik', 'Çapa', 'Usturmaça', 'Tornistan', 'Sintine Denizcilik', 'Neta',
    'Pupa Yelken', 'Kaptan Rauf Denizcilik', 'Baştankara', 'Lodosçu', 'Fribord', 'Karinası Temiz', 'Mendirek', 'Kıç Altı', 'Kaptan Şefika',
    'Deniz Feneri Yat', 'Yekesiz', 'Loça', 'Omurga', 'Vira Bismillah', 'Kaptan Nedim Yat', 'Palamar',
  ],
  sign: { background: '#073b4c', color: '#ffffff', font: 'sans' },
  opens: 9,
  closes: 19,
  keeper: 'fisherman',
  trade: 'vehicles',
  vehicles: ['boat'],
  greeting: { tr: 'Hoş geldiniz kaptan! Karinası temiz, motoru saat gibi.', en: 'Welcome, captain! Clean hull, engine like a clock.' },
  greetings: [
    { tr: 'Denize indirelim, içinize sinsin.', en: 'Let us put her in the water, so you can be sure.' },
    { tr: 'Tekne sahibi iki gün güler: alırken, satarken.', en: 'A boat owner smiles twice: buying and selling.' },
  ],
  thanks: [
    { tr: 'Pruvanız neta olsun!', en: 'May your bow stay clear!' },
  ],
  stock: [],
  blip: 'marina',
} satisfies ShopType;
