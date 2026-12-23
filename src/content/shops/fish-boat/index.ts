import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'fish-boat',
  name: { tr: 'Balık ekmek teknesi', en: 'Fish sandwich boat' },
  poiTypes: [],
  stall: { props: ['fish-sandwich-stall'], near: { 'amenity.ferry_terminal': 0.35, 'leisure.marina': 0.8, 'shop.fishing': 0.2 } },
  names: [
    'Haliç Yıldızı', 'Derya Kuzusu', 'Rıhtım Balık Ekmek', 'Reis’in Teknesi', 'Kaptan Salih', 'Martı Kapmasın', 'Lodos Baba', 'Yakamoz Balık',
    'Sallanan Tekne', 'Uskumru Reis', 'Kaptan Temel', 'Dalga Balık', 'İskele Ekmek Balık', 'Poyraz Reis', 'Altın Boynuz Teknesi', 'Kılçıksız',
    'Denizin Ekmeği', 'Köprüaltı Balıkçısı', 'Kaptan İdris', 'Çifte Kumrular', 'Turna Balığı', 'Mavi Pupa', 'Yeni Rota', 'Olta ve Ekmek', 'Soğanlı Olsun',
    'Palamut Dede',
  ],
  sign: { background: '#0f4a5c', color: '#ffe08a', font: 'display' },
  opens: 9,
  closes: 0,
  keeper: 'fisherman',
  craft: true,
  greeting: { tr: 'Balıııık ekmek! Soğanlı mı olsun?', en: 'Fiiish sandwich! With onions?' },
  greetings: [
    { tr: 'Tekne sallanır, lezzet sallanmaz.', en: 'The boat rocks, the taste does not.' },
    { tr: 'Limon masada, turşu suyu yanda.', en: 'Lemon on the table, pickle juice next door.' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, martılara dikkat!', en: 'Enjoy, and watch out for the gulls!' },
  ],
  stock: [
    { item: 'fish-sandwich', price: 220 }, { item: 'salgam', price: 50 }, { item: 'ayran', price: 40 }, { item: 'water', price: 15 },
    { item: 'lemonade', price: 80 },
  ],
  blip: 'food',
} satisfies ShopType;
