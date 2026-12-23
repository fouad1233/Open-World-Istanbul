import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'simit-cart',
  name: { tr: 'Simitçi', en: 'Simit cart' },
  poiTypes: [],
  stall: { props: ['simit-cart', 'simit-rack'], near: { 'amenity.ferry_terminal': 0.8, 'railway.subway_entrance': 0.22, 'railway.tram_stop': 0.25, 'railway.station': 0.3, 'amenity.bus_station': 0.4, 'amenity.university': 0.3, 'tourism.attraction': 0.2 } },
  names: [
    'Taze Simit', 'Çıtır Simit', 'Susamlı Rüya', 'Halka Halka', 'Sabahın Simidi', 'Gevrekçi Bahri', 'Martı Simit', 'Vapur Simitçisi', 'Simitçi Kadir',
    'Simitçi Recep', 'Simitçi Halil Dede', 'Bol Susam', 'Fırından Şimdi', 'Sıcak Sıcak', 'İskele Simitçisi', 'Kıtır Halka', 'Simitçi Şaban', 'Ay Çöreği',
    'Köşebaşı Simit', 'Beş Dakikalık Simit', 'Simitçi Yaşar', 'Yedi Susam', 'Çayın Yanına', 'Dört Mevsim Simit', 'Simitçi Bayram', 'Simit Durağı 34',
  ],
  sign: { background: '#b3261e', color: '#fff3d6', font: 'display' },
  opens: 5.5,
  closes: 20,
  keeper: 'shopkeeper',
  greeting: { tr: 'Taze simit, çıtır simit! Buyur abi.', en: 'Fresh simit, crispy simit! Here you go.' },
  greetings: [
    { tr: 'Fırından yeni çıktı, elin yanar.', en: 'Just out of the oven, mind your fingers.' },
    { tr: 'Birini sen ye, birini martıya at.', en: 'One for you, one for the gulls.' },
    { tr: 'Susamı bol, parası az!', en: 'Plenty of sesame, little money!' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, çayı da unutma.', en: 'Enjoy, and do not forget the tea.' },
    { tr: 'Kese kâğıdı da benden.', en: 'The paper bag is on me.' },
  ],
  stock: [
    { item: 'simit', price: 20 }, { item: 'acma', price: 25 }, { item: 'pogaca', price: 25 }, { item: 'ayran', price: 40 }, { item: 'water', price: 15 },
  ],
  blip: 'food',
} satisfies ShopType;
