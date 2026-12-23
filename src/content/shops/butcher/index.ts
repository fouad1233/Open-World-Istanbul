import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'butcher',
  name: { tr: 'Kasap', en: 'Butcher' },
  poiTypes: ['shop.butcher'],
  names: [
    'Kasap Hüseyin Usta', 'Bonfile', 'Kasap Ekrem', 'Trakya Et', 'Balıkesir Kuzu', 'Kasap Yılmaz Usta', 'Kuşbaşı', 'Satır Kasap', 'Kasap Osman Dede',
    'Güven Et', 'Çayır Et', 'Zırhlı Kasap', 'Kasap İbrahim Usta', 'Kekik Kuzusu', 'Pirzola', 'Merada', 'Kasap Tuncay', 'Kıvırcık Kuzu', 'Yayla Et',
    'Kasap Remzi Usta', 'Uğur Et Pazarı', 'İki Kere Çekilmiş', 'Kasap Lütfü', 'Sucuk Asılı', 'Kapıdağ Et', 'Kasap Şaban Usta',
  ],
  sign: { background: '#a51c1c', color: '#ffffff', font: 'sans' },
  opens: 8,
  closes: 21,
  keeper: 'shopkeeper',
  craft: true,
  greeting: { tr: 'Buyurun, kıyma iki kere çekilsin mi?', en: 'Welcome, minced twice?' },
  greetings: [
    { tr: 'Köftelik mi, dolmalık mı?', en: 'For meatballs or for stuffing?' },
    { tr: 'Az yağlı mı, lezzetli mi?', en: 'Lean or tasty?' },
  ],
  thanks: [
    { tr: 'Kemiğini de köpeğe ayırdım.', en: 'I put the bone aside for the dog.' },
  ],
  stock: [
    { item: 'kofte-mix', price: 240 }, { item: 'chicken-raw', price: 230 }, { item: 'karniyarik-raw', price: 230 }, { item: 'sucuk-eggs-raw', price: 160 },
    { item: 'manti-raw', price: 190 }, { item: 'roast-chicken', price: 340 },
  ],
  blip: 'shop',
} satisfies ShopType;
