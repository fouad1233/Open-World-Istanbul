import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'tea-garden',
  name: { tr: 'Çay bahçesi', en: 'Tea garden' },
  poiTypes: ['amenity.cafe', 'amenity.hookah_lounge', 'shop.hookah', 'leisure.outdoor_seating'],
  names: [
    'Çınaraltı', 'Yedi Çınar', 'Manzara Çay Bahçesi', 'Ihlamur Bahçesi', 'Asma Çardak', 'Semaver', 'Gölgelik', 'Akasya Çay Bahçesi', 'Boğaza Nazır',
    'Tahta İskemle', 'Ağaçlı Çay Bahçesi', 'Mor Salkım', 'İnce Belli', 'Leylak Bahçesi', 'Kameriye', 'Sefa Çay Bahçesi', 'Yaprak', 'Fıskiye',
    'Erguvan Çay Bahçesi', 'Set Üstü', 'Karanfil Bahçe', 'Seyir Çay Bahçesi', 'Kestane Dibi', 'Rüzgârlı Bahçe', 'Zeytinli Bahçe', 'Hanımeli Çardağı',
    'Nargile ve Sohbet', 'Üç Ağaç',
  ],
  sign: { background: '#1f5a3c', color: '#fff6dd', font: 'serif' },
  opens: 8,
  closes: 1,
  keeper: 'tea-seller',
  greeting: { tr: 'Buyurun, gölge masa boş.', en: 'Welcome, a table in the shade is free.' },
  greetings: [
    { tr: 'Çay taze, manzara bedava.', en: 'Fresh tea, the view is free.' },
    { tr: 'Semaver mi getireyim, bardak mı?', en: 'A samovar or by the glass?' },
  ],
  thanks: [
    { tr: 'Bardak boşalınca kaşığı üstüne koy, anlarım.', en: 'Put the spoon on the glass when you have had enough.' },
  ],
  stock: [
    { item: 'tea', price: 35 }, { item: 'apple-tea', price: 60 }, { item: 'turkish-coffee', price: 110 }, { item: 'linden-tea', price: 60 },
    { item: 'gazoz', price: 50 }, { item: 'lemonade', price: 80 }, { item: 'toast', price: 140 }, { item: 'gozleme', price: 160 },
    { item: 'sunflower-seeds', price: 50 },
  ],
  interior: 'nargile-garden',
  outdoorSeats: true,
  table: 'tea-house-copper',
  blip: 'cafe',
} satisfies ShopType;
