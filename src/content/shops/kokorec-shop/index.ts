import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'kokorec-shop',
  name: { tr: 'Kokoreççi', en: 'Kokoreç shop' },
  poiTypes: ['amenity.fast_food', 'shop.pickle', 'shop.pickles'],
  share: { 'amenity.fast_food': 1.2 },
  stall: { props: ['kokorec-stand'], near: { 'amenity.nightclub': 0.25, 'amenity.bar': 0.04, 'leisure.stadium': 0.7 } },
  names: [
    'Kokoreççi Asım', 'Kokoreççi Cemil Usta', 'Gece Kuşu Kokoreç', 'Çeyrek Yarım Bütün', 'Bol Kekikli', 'İzmirli Kokoreç', 'Köz Kokoreç',
    'Kokoreççi Tayfun', 'Sabaha Kadar', 'Satır Sesi', 'Kokoreççi Hakan Usta', 'Şiş ve Satır', 'Dumanaltı', 'Kokoreççi Müslüm', 'Acılı Yarım',
    'Son Durak Kokoreç', 'Kokoreççi Bülent', 'Pul Biber', 'Tahta Üstü', 'Közde Sabah', 'Kokoreççi Sadık Usta', 'Doksan Dakika', 'Kokoreççi Yavuz',
    'Ekmek Arası Mutluluk', 'Kuzu Köz', 'Kokoreççi Nihat Usta',
  ],
  sign: { background: '#a3170f', color: '#ffd21f', font: 'neon' },
  opens: 11,
  closes: 4,
  keeper: 'cook',
  craft: true,
  greeting: { tr: 'Yarım mı, çeyrek mi? Acı koyayım mı?', en: 'Half a loaf or a quarter? Hot pepper?' },
  greetings: [
    { tr: 'Avrupa Birliği’ne girsek de bu tezgâh kalkmaz.', en: 'Even in the EU this counter stays.' },
    { tr: 'Satırın sesine geldin, belli.', en: 'The sound of the cleaver brought you, I can tell.' },
  ],
  thanks: [
    { tr: 'Kekiği bol koydum, afiyet olsun.', en: 'Extra thyme for you, enjoy.' },
  ],
  stock: [
    { item: 'kokorec', price: 260 }, { item: 'stuffed-mussels', price: 120 }, { item: 'fried-mussels', price: 250 }, { item: 'ayran', price: 40 },
    { item: 'salgam', price: 50 }, { item: 'cola', price: 55 },
  ],
  outdoorSeats: true,
  table: 'tea-house-set',
  blip: 'food',
} satisfies ShopType;
