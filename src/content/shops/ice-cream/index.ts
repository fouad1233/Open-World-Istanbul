import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'ice-cream',
  name: { tr: 'Maraş dondurmacısı', en: 'Maraş ice cream' },
  poiTypes: ['amenity.ice_cream', 'shop.ice_cream'],
  stall: { props: ['ice-cream-stand'], near: { 'tourism.attraction': 0.3, 'leisure.park': 0.06, 'amenity.ferry_terminal': 0.12, 'tourism.museum': 0.12 } },
  names: [
    'Maraşlı Kâmil', 'Dövme Dondurma', 'Kaymaklı Külah', 'Ahırdağı Dondurma', 'Kesme Dondurma', 'Maraşlı Veli Usta', 'Çıngıraklı Dondurmacı',
    'Külah Oyunu', 'Sakızlı Bahçe', 'Keçi Sütü', 'Kar Tanesi Dondurma', 'Üç Top', 'Düşmez Dondurma', 'Maraşlı İsa Usta', 'Salepli Rüya', 'Buzul Çağı',
    'Yaz Bitmesin', 'Kapamazsın', 'Serin Köşe', 'Beyaz Tokmak', 'Dondurmacı Ökkeş', 'Bıçakla Yenir', 'Karlı Tepe', 'Maraşlı Durdu Usta', 'Limonlu Vişneli',
    'Fıstıklı Kaymaklı',
  ],
  sign: { background: '#8d1b2f', color: '#ffe9b0', font: 'display' },
  opens: 10,
  closes: 0,
  keeper: 'shopkeeper',
  craft: true,
  greeting: { tr: 'Gel gel gel! Tut külahı… tutamadın!', en: 'Come, come! Take the cone… missed it!' },
  greetings: [
    { tr: 'Bu dondurma düşmez, istersen ters çevir.', en: 'This ice cream never falls, turn it over if you like.' },
    { tr: 'Şaka yapmadan vermem, baştan söyleyeyim.', en: 'No cone without a trick, just so you know.' },
  ],
  thanks: [
    { tr: 'Al bu sefer gerçek! Afiyet olsun.', en: 'This time for real! Enjoy.' },
  ],
  stock: [
    { item: 'maras-ice-cream', price: 120 }, { item: 'kunefe', price: 260 }, { item: 'baklava', price: 220 }, { item: 'cotton-candy', price: 60 },
    { item: 'water', price: 15 },
  ],
  blip: 'food',
} satisfies ShopType;
