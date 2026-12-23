import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'lahmacun-pide',
  name: { tr: 'Lahmacun ve pide salonu', en: 'Lahmacun and pide' },
  poiTypes: ['amenity.restaurant', 'amenity.fast_food'],
  share: { 'amenity.restaurant': 2, 'amenity.fast_food': 1.5 },
  names: [
    'Taş Fırın Pide', 'Karadeniz Pide Salonu', 'Bafra Usulü', 'Fırıncı Şükrü Usta', 'Çıtır Lahmacun', 'Antep Usulü Lahmacun', 'Limon Maydanoz',
    'Kapalı Açık', 'Pideci Temel Usta', 'İnce Hamur', 'Kuşbaşılı', 'Samsunlu Cevat Usta', 'Odun Fırını', 'Tahta Kürek', 'Kaşarlı Yumurtalı',
    'Lahmacuncu Bekir Usta', 'Hamurun Şahı', 'Acılı Az Pişmiş', 'Pideci Dursun Ali', 'Rulo Yap', 'Terme Pidesi', 'Beş Lahmacun', 'Kiremit Fırın',
    'Pideci Osman Usta', 'Uzun Pide', 'Kıymalı Köşe', 'Un ve Ateş', 'Lahmacuncu Hüseyin Usta', 'Kıvrım Pide', 'Yağlı Ekmek',
  ],
  sign: { background: '#c2410c', color: '#fff5dc', font: 'display' },
  opens: 10,
  closes: 23,
  keeper: 'cook',
  craft: true,
  greeting: { tr: 'Fırın sıcak, hamur hazır. Kaç tane atayım?', en: 'Oven hot, dough ready. How many?' },
  greetings: [
    { tr: 'Lahmacun bir tane yenmez, bilirsin.', en: 'Nobody eats just one lahmacun, you know that.' },
    { tr: 'Pideye yumurta kırayım mı?', en: 'Shall I break an egg on the pide?' },
  ],
  thanks: [
    { tr: 'Limonunu sık, maydanozunu koy, dürüver.', en: 'Squeeze the lemon, add parsley, roll it up.' },
  ],
  stock: [
    { item: 'lahmacun', price: 130 }, { item: 'pide', price: 260 }, { item: 'cig-kofte', price: 100 }, { item: 'lentil-soup', price: 120 },
    { item: 'ayran', price: 40 }, { item: 'gazoz', price: 50 }, { item: 'sutlac', price: 110 },
  ],
  outdoorSeats: true,
  table: 'cafe-set-4',
  blip: 'food',
} satisfies ShopType;
