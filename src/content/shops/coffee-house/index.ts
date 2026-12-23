import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'coffee-house',
  name: { tr: 'Kahveci', en: 'Coffee shop' },
  poiTypes: ['amenity.cafe', 'shop.coffee', 'shop.tea'],
  share: { 'amenity.cafe': 3 },
  names: [
    'Kırk Yıl', 'Telve', 'Çekirdek', 'Üçüncü Dalga', 'Köpük', 'Kavruk', 'Demleme', 'Öğütücü', 'Fincan Fincan', 'Orta Şekerli', 'Fal ve Fincan',
    'Kahve Molası No 7', 'Sabah Sekiz', 'Ters Fincan', 'Filtre', 'Sütsüz', 'Moka', 'Kedi ve Kahve', 'İkinci Fincan', 'Ada Kahve Kavurma', 'Yokuş Kahve',
    'Kuytu', 'Pervaz', 'Kahve Atölyesi', 'Bi Fincan', 'Taş Değirmen', 'Apartman Kahve', 'Kaldırım Kahvesi', 'Buğu', 'Tortu', 'Asma Kat', 'Sahi Kahve',
    'Balkon Kahve', 'Merdiven Kahve',
  ],
  sign: { background: '#22262b', color: '#f2e9da', font: 'sans' },
  opens: 8,
  closes: 23,
  keeper: 'waiter',
  greeting: { tr: 'Merhaba! Bugün Etiyopya var, çiçeksi.', en: 'Hi! We have an Ethiopian today, floral.' },
  greetings: [
    { tr: 'Süt? Yulaf, badem, bir de inek.', en: 'Milk? Oat, almond and, well, cow.' },
    { tr: 'İsmin neydi? Bardağa yazayım.', en: 'Your name? For the cup.' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, şifre fişin üstünde.', en: 'Enjoy, the wifi password is on the receipt.' },
    { tr: 'Bir fincanın kırk yıl hatırı var.', en: 'One cup is remembered for forty years.' },
  ],
  stock: [
    { item: 'filter-coffee', price: 130 }, { item: 'turkish-coffee', price: 110 }, { item: 'cake', price: 160 }, { item: 'lemonade', price: 80 },
    { item: 'boza', price: 100 }, { item: 'salep', price: 110 }, { item: 'water', price: 15 }, { item: 'toast', price: 140 },
  ],
  outdoorSeats: true,
  table: 'cafe-set-2',
  blip: 'cafe',
} satisfies ShopType;
