import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'snack-bar',
  name: { tr: 'Büfe', en: 'Snack bar' },
  poiTypes: ['amenity.fast_food', 'amenity.juice_bar', 'shop.kiosk'],
  share: { 'amenity.fast_food': 2 },
  stall: { props: ['juice-stand', 'rice-cart'], near: { 'railway.subway_entrance': 0.06, 'amenity.ferry_terminal': 0.2, 'amenity.bus_station': 0.3, 'tourism.attraction': 0.15 } },
  names: [
    'Köşe Büfe', 'Islak Hamburger', 'Kıvılcım Büfe', 'Meydan Büfe', 'Gece Büfesi', 'Vitamin Bar', 'Portakal Suyu', 'Çift Kaşarlı', 'Büfeci Cengiz',
    'Yirmi Dört Saat', 'Ayaküstü', 'Ada Büfe', 'Sıkma Suyu', 'Yıldız Büfe', 'Atom Büfe', 'Büfeci Metin', 'Kumpirci Songül', 'Son Vapur Büfe', 'Neşe Büfe',
    'Taze Sıkılmış', 'Garaj Büfe', 'Karışık Tost', 'Pratik Büfe', 'Büfeci Volkan', 'İki Kaşar', 'Mola Büfe', 'Ekspres Büfe', 'Tavuklu Pilav',
  ],
  sign: { background: '#e0a106', color: '#1c1a19', font: 'neon' },
  opens: 7,
  closes: 3,
  keeper: 'shopkeeper',
  greeting: { tr: 'Ne vereyim? Islak mı, tost mu?', en: 'What will it be? Wet burger or toast?' },
  greetings: [
    { tr: 'Atom yapayım mı? Muzlu, ballı, fıstıklı.', en: 'Shall I mix you an “atom”? Banana, honey, nuts.' },
    { tr: 'Hızlı söyle, sıra uzuyor!', en: 'Quick, the queue is growing!' },
  ],
  thanks: [
    { tr: 'Peçete solda. Afiyet olsun.', en: 'Napkins on the left. Enjoy.' },
  ],
  stock: [
    { item: 'wet-burger', price: 90 }, { item: 'toast', price: 140 }, { item: 'kumpir', price: 280 }, { item: 'chicken-rice', price: 120 },
    { item: 'orange-juice', price: 90 }, { item: 'pomegranate-juice', price: 120 }, { item: 'ayran', price: 40 }, { item: 'cola', price: 55 },
    { item: 'tea', price: 30 },
  ],
  blip: 'food',
} satisfies ShopType;
