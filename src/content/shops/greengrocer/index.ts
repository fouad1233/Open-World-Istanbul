import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'greengrocer',
  name: { tr: 'Manav', en: 'Greengrocer' },
  poiTypes: ['shop.greengrocer', 'shop.fruit', 'amenity.marketplace'],
  share: { 'amenity.marketplace': 2 },
  stall: { props: ['stall-fruit', 'stall-vegetables', 'stall-greens', 'stall-berries'], near: {} },
  names: [
    'Manav Selim', 'Taze Dalından', 'Tarladan Sofraya', 'Manav Hatice Abla', 'Yeşil Köşe', 'Bostan', 'Manav Ali Dayı', 'Çengelköy Hıyarı', 'Bahçıvan',
    'Al Yanak', 'Manav Durmuş', 'Kiraz Zamanı', 'Meyve Sepeti', 'Turfanda', 'Manav Yusuf', 'Yedikule Marulu', 'Mis Kokulu', 'Hal Fiyatına', 'Manav Gülsüm',
    'Limon Bahçesi', 'Sabah Hali', 'Manav Cabbar', 'Çıtır Hıyar', 'Domates Biber', 'Manav Fikret', 'Üç Mandalina',
  ],
  sign: { background: '#2f7d32', color: '#fffbe6', font: 'display' },
  opens: 7,
  closes: 22,
  keeper: 'shopkeeper',
  greeting: { tr: 'Gel vatandaş gel! Hepsi bu sabahın!', en: 'Come, citizens, come! All from this morning!' },
  greetings: [
    { tr: 'Karpuz kesmece, beğenmezsen alma.', en: 'I cut the melon first, if you do not like it, leave it.' },
    { tr: 'Sıkma ablacım, hepsi olgun.', en: 'No squeezing, they are all ripe.' },
  ],
  thanks: [
    { tr: 'Bir avuç maydanoz da benden.', en: 'A handful of parsley on me.' },
  ],
  stock: [
    { item: 'apple', price: 15 }, { item: 'banana', price: 20 }, { item: 'mandarin', price: 10 }, { item: 'watermelon', price: 40 },
    { item: 'cherries', price: 120 }, { item: 'cucumber', price: 40 }, { item: 'aubergines', price: 210 }, { item: 'menemen-mix', price: 110 },
    { item: 'olives', price: 120 }, { item: 'orange-juice', price: 90 },
  ],
  haggle: 0.12,
  blip: 'shop',
} satisfies ShopType;
