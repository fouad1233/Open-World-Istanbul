import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'fish-restaurant',
  name: { tr: 'Balık lokantası', en: 'Fish restaurant' },
  poiTypes: ['amenity.restaurant'],
  names: [
    'Yakamoz', 'Lüfer Mevsimi', 'Balıkçı Aleko', 'Palamut', 'Mavi Boncuk Balık', 'Ağların Ucunda', 'Kıyı Balık', 'Çinekop', 'Balıkçı Yorgo',
    'İskele Restoran', 'Kılıç Balığı', 'Balıkçı Sıtkı', 'Deniz Kızı', 'Poyraz Balık', 'Levrek ve Ötesi', 'Martı Balık', 'Sahil Balık Evi',
    'Balıkçı Meliha Hanım', 'Dip Akıntısı', 'Tekir', 'Rıhtım Balıkçısı', 'Balıkçı Hristo', 'Fener Balık', 'Barbunya', 'Balıkçı Tevfik', 'Kalkan Zamanı',
    'Boğaz Akıntısı', 'Kaptanın Sofrası', 'İstavrit',
  ],
  sign: { background: '#0c4a6e', color: '#f3f9ff', font: 'serif' },
  opens: 12,
  closes: 1,
  keeper: 'waiter',
  greeting: { tr: 'Hoş geldiniz! Balıklar bu sabahın.', en: 'Welcome! This morning’s catch.' },
  greetings: [
    { tr: 'Lüfer var, ama yarına kalmaz.', en: 'We have bluefish, but not for long.' },
    { tr: 'Pencere kenarı mı istersiniz?', en: 'A table by the window?' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, kılçığına dikkat.', en: 'Enjoy, mind the bones.' },
  ],
  stock: [
    { item: 'fried-fish', price: 280 }, { item: 'fish-sandwich', price: 220 }, { item: 'fried-mussels', price: 250 },
    { item: 'stuffed-mussels', price: 120 }, { item: 'white-cheese', price: 180 }, { item: 'salgam', price: 50 }, { item: 'gazoz', price: 50 },
    { item: 'mineral-water', price: 30 },
  ],
  interior: 'fish-restaurant',
  outdoorSeats: true,
  table: 'cafe-set-umbrella',
  blip: 'food',
} satisfies ShopType;
