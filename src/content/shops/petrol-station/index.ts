import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'petrol-station',
  name: { tr: 'Benzin istasyonu', en: 'Petrol station' },
  poiTypes: ['amenity.fuel', 'shop.fuel'],
  names: [
    'Yıldız Akaryakıt', 'Martı Petrol', 'Yol Yakıt', 'Bozkurtlar Petrol', 'Anafor Enerji', 'Kavşak Petrol', 'Hisar Akaryakıt', 'Doruk Petrol',
    'Yedi Gece Petrol', 'Uzun Farlar', 'Tepe Yakıt', 'Karaca Petrol', 'Rampa Akaryakıt', 'Kervan Petrol', 'Atlas Yakıt', 'Uçan Bidon', 'Pusula Petrol',
    'Lodos Akaryakıt', 'Dönemeç Petrol', 'Ufuk Yakıt', 'Kadran', 'Köprü Ayağı Petrol', 'Mavi Pompa', 'Yolcu Petrol', 'Otoban Akaryakıt', 'Gece Açık',
  ],
  sign: { background: '#d3121b', color: '#ffe600', font: 'sans' },
  opens: 0,
  closes: 24,
  keeper: 'worker',
  trade: 'fuel',
  greeting: { tr: 'Hoş geldiniz abi, fulleyelim mi?', en: 'Welcome, shall we fill her up?' },
  greetings: [
    { tr: 'Camları da silelim, benden.', en: 'I will do the windows too, on me.' },
    { tr: 'Pompa üç. Çay içeride.', en: 'Pump three. Tea is inside.' },
  ],
  thanks: [
    { tr: 'Yolunuz açık olsun!', en: 'Have a safe journey!' },
  ],
  stock: [
    { item: 'tea', price: 30 }, { item: 'filter-coffee', price: 130 }, { item: 'water', price: 15 }, { item: 'cola', price: 55 },
    { item: 'crisps', price: 60 }, { item: 'chocolate', price: 75 }, { item: 'toast', price: 140 },
  ],
  blip: 'garage',
} satisfies ShopType;
