import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'shoes',
  name: { tr: 'Ayakkabıcı', en: 'Shoe shop' },
  poiTypes: ['shop.shoes', 'shop.shoe_repair', 'craft.shoemaker'],
  names: [
    'Pabuççu Hayati', 'Kırk İki Numara', 'Kösele', 'Bağcık', 'Ayakkabıcı Sami Usta', 'Yürüyen Kösele', 'Topuk Tıkırtısı', 'Çarık', 'Ökçe', 'Kundura Evi',
    'Tabanvay', 'Pabuç Bırakmaz', 'Ayakkabıcı Meryem', 'Sol Teki', 'Kaldırım Kundura', 'Mest', 'Uzun Yol', 'Kunduracı Bedri Usta', 'Pençe',
    'Yedi Tepe Kundura', 'Cilalı', 'Çift Bağcık', 'Kunduracı Onnik', 'Adım Adım', 'Ayağını Yerden Kes', 'Rahat Pabuç',
  ],
  sign: { background: '#5a3a25', color: '#fbeed6', font: 'sans' },
  opens: 10,
  closes: 21,
  keeper: 'shopkeeper',
  trade: 'wear',
  greeting: { tr: 'Hoş geldiniz, kaç numara?', en: 'Welcome, what size?' },
  greetings: [
    { tr: 'Bir yürüyün bakalım, sıkıyor mu?', en: 'Walk a little, do they pinch?' },
    { tr: 'Yokuş çıkacaksan bunu al.', en: 'If you climb hills, take these.' },
  ],
  thanks: [
    { tr: 'Güle güle giy, yolun açık olsun.', en: 'Wear them well, and may your road be open.' },
  ],
  stock: [
    { item: 'umbrella', price: 300 },
  ],
  wear: [
    { id: 'sneakers', name: { tr: 'Spor ayakkabı', en: 'Trainers' }, price: 2400, icon: 'sneakers', look: {}, paint: 'shoes', colors: ['#e8e6e0', '#1c1a19', '#9c2f2a', '#2e4a6e', '#59683a'] },
    { id: 'leather-shoes', name: { tr: 'Deri ayakkabı', en: 'Leather shoes' }, price: 3200, icon: 'leather-shoes', look: {}, paint: 'shoes', colors: ['#1c1a19', '#5a3a25', '#8c6a45'] },
    { id: 'boots', name: { tr: 'Bot', en: 'Boots' }, price: 3900, icon: 'boots', look: {}, paint: 'shoes', colors: ['#3a261a', '#1c1a19', '#8c6a45'] },
    { id: 'plimsolls', name: { tr: 'Bez ayakkabı', en: 'Plimsolls' }, price: 850, icon: 'plimsolls', look: {}, paint: 'shoes', colors: ['#d2a13c', '#8a2f2b', '#3e6ea0', '#e9e4d8'] },
    { id: 'yemeni', name: { tr: 'El dikişi yemeni', en: 'Hand-stitched yemeni' }, price: 1800, icon: 'yemeni', look: {}, paint: 'shoes', colors: ['#8a2f2b', '#1c1a19', '#d2a13c'] },
  ],
  blip: 'clothes',
} satisfies ShopType;
