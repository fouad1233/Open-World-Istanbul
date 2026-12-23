import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'eatery',
  name: { tr: 'Esnaf lokantası', en: 'Tradesmen’s eatery' },
  poiTypes: ['amenity.restaurant', 'shop.soup_shop', 'amenity.canteen', 'craft.caterer'],
  share: { 'amenity.restaurant': 3 },
  names: [
    'Bereket Lokantası', 'Hanımeli Lokantası', 'Çarşı Lokantası', 'Emek Lokantası', 'Anne Eli', 'Sulu Yemek Sefer Usta', 'Tencere', 'Kuru Pilav',
    'Halk Sofrası', 'Lokanta Muhsin Usta', 'Mahalle Lokantası', 'Öğle Arası', 'Esnafın Yeri', 'Karavana', 'Ocak Başında Ana', 'Günün Yemeği',
    'Şifa Lokantası', 'Doyum Lokantası', 'Sabah Çorbası', 'Nimet Lokantası', 'Çorbacı Rasim Usta', 'Tabldot', 'Kepçe', 'Az Pilav Üstü',
    'Ustalar Lokantası', 'Merdivenaltı Lokanta', 'Bolu Mutfağı', 'Aşçı Fehmi Usta', 'Huzur Lokantası', 'Gönül Sofrası', 'Yeni Doğan Lokantası',
    'Dolmabahçe Yokuşu', 'Aşevi Kadriye Hanım', 'Tepsi Tepsi', 'Buğulama', 'Kaşık Kaşık',
  ],
  sign: { background: '#23533a', color: '#fdf3d8', font: 'serif' },
  opens: 7,
  closes: 21,
  keeper: 'cook',
  craft: true,
  greeting: { tr: 'Hoş geldiniz, tepsinizi alın. Bugün kuru var.', en: 'Welcome, take a tray. Beans today.' },
  greetings: [
    { tr: 'Az mı olsun, tam mı? Üstüne pilav?', en: 'Half portion or full? Rice on top?' },
    { tr: 'Çorbayla başla, gerisi gelir.', en: 'Start with the soup, the rest will follow.' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, ekmek bedava, istediğin kadar.', en: 'Enjoy, bread is free, as much as you like.' },
    { tr: 'Tabağı bitirmeyene tatlı yok.', en: 'No dessert for those who leave food.' },
  ],
  stock: [
    { item: 'lentil-soup', price: 120 }, { item: 'white-beans', price: 200 }, { item: 'pilaf', price: 130 }, { item: 'karniyarik', price: 300 },
    { item: 'kofte', price: 320 }, { item: 'manti', price: 300 }, { item: 'menemen', price: 220 }, { item: 'baked-sutlac', price: 140 },
    { item: 'ayran', price: 40 }, { item: 'bread', price: 20 },
  ],
  interior: 'eatery',
  outdoorSeats: true,
  table: 'cafe-set-4',
  blip: 'food',
} satisfies ShopType;
