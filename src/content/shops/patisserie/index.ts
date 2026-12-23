import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'patisserie',
  name: { tr: 'Pastane ve baklavacı', en: 'Patisserie and baklava' },
  poiTypes: ['amenity.cafe', 'shop.pastry', 'shop.dessert', 'shop.dessert_shop', 'shop.desserts', 'craft.confectionery'],
  names: [
    'Şerbet', 'Kırk Kat Baklava', 'Pastane Nergis', 'Antepli Baklavacı Fuat', 'Tatlı Dil', 'Fıstıklı Köşe', 'Menekşe Pastanesi', 'Zambak Pastanesi',
    'Baklavacı Şahin Usta', 'Kaymaklı', 'Havuç Dilimi', 'Lale Pastanesi', 'Petek Pastanesi', 'Milföy', 'Baklavacı Mehmet Usta', 'Tatlıcı Safiye Hanım',
    'Gülsuyu', 'Şekerpare', 'Kristal Pastanesi', 'Yufkadan İnce', 'Kadayıf', 'Çifte Kavrulmuş', 'Beyoğlu Pastanesi Mösyö Anton', 'Profiterol Pastanesi',
    'Bülbül Yuvası', 'Vanilya', 'Çikolatalı Rüya', 'Tel Tel', 'Muhallebici Şaziye Hanım', 'Bayramlık', 'Tatlı Telaş', 'Pamuk Şeker',
  ],
  sign: { background: '#5a1f3d', color: '#ffe9d2', font: 'serif' },
  opens: 7.5,
  closes: 23,
  keeper: 'baker',
  craft: true,
  greeting: { tr: 'Hoş geldiniz! Baklava bugün açıldı, kırk kat.', en: 'Welcome! Today’s baklava, forty layers.' },
  greetings: [
    { tr: 'Tatlı yiyelim, tatlı konuşalım.', en: 'Eat sweet, talk sweet.' },
    { tr: 'Tepsiden mi, porsiyon mu?', en: 'From the tray or a portion?' },
  ],
  thanks: [
    { tr: 'Kaymağını da koydum. Afiyet olsun.', en: 'I added the clotted cream. Enjoy.' },
  ],
  stock: [
    { item: 'baklava', price: 220 }, { item: 'kunefe', price: 260 }, { item: 'cake', price: 160 }, { item: 'kazandibi', price: 120 },
    { item: 'sutlac', price: 110 }, { item: 'revani', price: 90 }, { item: 'halka-tatli', price: 50 }, { item: 'lokma', price: 100 },
    { item: 'pogaca', price: 25 }, { item: 'tea', price: 30 }, { item: 'turkish-coffee', price: 110 },
  ],
  interior: 'patisserie',
  outdoorSeats: true,
  table: 'cafe-set-2',
  blip: 'cafe',
} satisfies ShopType;
