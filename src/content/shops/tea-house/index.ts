import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'tea-house',
  name: { tr: 'Kıraathane', en: 'Tea house' },
  poiTypes: ['amenity.cafe', 'amenity.internet_cafe'],
  share: { 'amenity.cafe': 3 },
  names: [
    'Muhabbet Kıraathanesi', 'Dostlar Kahvesi', 'Şans Kıraathanesi', 'Yeni Kıraathane', 'Emekliler Kahvesi', 'Tavşan Kanı', 'Mars Kıraathanesi',
    'Uğrak Kahvesi', 'Güneş Kıraathanesi', 'Rizeliler Kahvesi', 'Çift Okey', 'Kahveci Sıddık', 'Dede Kahvesi', 'Ulubatlı Kıraathanesi',
    'Sivaslılar Derneği', 'Meydan Kahvesi', 'Şeş Beş', 'Taşlık Kahvesi', 'Demli', 'Kastamonulular Kahvesi', 'Çaycı Rıza', 'Hoşsohbet', 'Kır Kahvesi',
    'Birlik Kıraathanesi', 'Zafer Kahvesi', 'Çaycı Hüseyin', 'Okey Dörtlü', 'Arka Sokak Kahvesi', 'İkinci Demlik', 'Paşa Kahvesi',
  ],
  sign: { background: '#6b1d1a', color: '#f6e7bd', font: 'serif' },
  opens: 6,
  closes: 0,
  keeper: 'tea-seller',
  greeting: { tr: 'Hoş geldin, otur. Dördüncü lazımdı.', en: 'Welcome, sit. We needed a fourth player.' },
  greetings: [
    { tr: 'Çay koyuyorum, açık mı demli mi?', en: 'Pouring tea. Light or strong?' },
    { tr: 'Gazete masada, dedikodu bende.', en: 'The paper is on the table, the gossip is with me.' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, veresiye defteri kapalı.', en: 'Enjoy, the credit book is closed.' },
    { tr: 'Tavşan kanı, bak rengine.', en: 'Red as rabbit’s blood, look at that colour.' },
  ],
  stock: [
    { item: 'tea', price: 30 }, { item: 'turkish-coffee', price: 110 }, { item: 'linden-tea', price: 60 }, { item: 'gazoz', price: 50 },
    { item: 'mineral-water', price: 30 }, { item: 'toast', price: 140 }, { item: 'simit', price: 20 },
  ],
  interior: 'tea-house',
  outdoorSeats: true,
  table: 'tea-house-set',
  blip: 'cafe',
} satisfies ShopType;
