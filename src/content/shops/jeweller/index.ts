import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'jeweller',
  name: { tr: 'Kuyumcu', en: 'Jeweller' },
  poiTypes: ['shop.jewelry', 'craft.jeweller', 'shop.watches', 'craft.clockmaker', 'craft.watchmaker', 'shop.pawnbroker'],
  names: [
    'Yirmi İki Ayar', 'Kuyumcu Aram', 'Altın Oran', 'Zümrüt Kuyumculuk', 'Has Altın', 'Kuyumcu Garbis Usta', 'Bilezik', 'Telkâri', 'Kuyumcu Fahri',
    'Mercan Mücevher', 'Çeyrek', 'Yakut', 'Kuyumcu İlhami', 'Sarraf Mordo', 'İnci Tanesi', 'Kehribar', 'Sarraf Adil', 'Pırıltı', 'Kuyumcu Süleyman',
    'Altın Terazi', 'Safir Mücevher', 'Söz Yüzüğü', 'Kuyumcu Dikran', 'Gümüş Sokak', 'Elmas Kesim', 'Kuyumcu Nuray Hanım', 'Takı Sandığı',
    'Nişan Kuyumculuk',
  ],
  sign: { background: '#0e2a22', color: '#f3c64a', font: 'serif' },
  opens: 9,
  closes: 19.5,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldiniz, düğün mü var?', en: 'Welcome, is there a wedding?' },
  greetings: [
    { tr: 'Altın bugün düştü, yarın çıkar.', en: 'Gold is down today, tomorrow it rises.' },
    { tr: 'Buyurun, bir çay içerken bakın.', en: 'Have a look over a glass of tea.' },
  ],
  thanks: [
    { tr: 'Hayırlı uğurlu olsun.', en: 'May it bring luck and blessings.' },
  ],
  stock: [
    { item: 'gram-gold', price: 7200 }, { item: 'quarter-gold', price: 12400 }, { item: 'gold-bracelet', price: 58000 },
    { item: 'silver-ring', price: 2600 }, { item: 'watch', price: 9800 }, { item: 'nazar', price: 80 },
  ],
  goods: [
    { id: 'gram-gold', name: { tr: 'Gram altın', en: 'Gram of gold' }, icon: 'nazar', kind: 'gift', price: 7200, prop: 'gift-box', about: { tr: 'Düğünde takılır, sıkışınca bozdurulur.', en: 'Pinned on at weddings, cashed in when times are hard.' } },
    { id: 'quarter-gold', name: { tr: 'Çeyrek altın', en: 'Quarter gold coin' }, icon: 'nazar', kind: 'gift', price: 12400, prop: 'gift-box', about: { tr: 'Kırmızı kurdelesi üstünde.', en: 'With its red ribbon.' } },
    { id: 'gold-bracelet', name: { tr: 'Burma bilezik', en: 'Twisted gold bracelet' }, icon: 'nazar', kind: 'gift', price: 58000, prop: 'gift-box', about: { tr: 'Yirmi iki ayar, kolda şıngırdar.', en: 'Twenty-two carat, it sings on the wrist.' } },
    { id: 'silver-ring', name: { tr: 'Telkâri gümüş yüzük', en: 'Filigree silver ring' }, icon: 'nazar', kind: 'gift', price: 2600, prop: 'gift-box', about: { tr: 'Midyat işi, tel tel.', en: 'From Midyat, wire by wire.' } },
    { id: 'watch', name: { tr: 'Kurmalı kol saati', en: 'Wind-up wristwatch' }, icon: 'nazar', kind: 'gift', price: 9800, prop: 'gift-box', about: { tr: 'Dedeninki gibi, tık tık.', en: 'Ticks like grandfather’s.' } },
  ],
  drawings,
  haggle: 0.08,
  blip: 'shop',
} satisfies ShopType;
