import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'meatball-shop',
  name: { tr: 'Köfteci', en: 'Meatball shop' },
  poiTypes: ['amenity.restaurant', 'amenity.fast_food'],
  names: [
    'Köfteci Ali Rıza', 'Köfteci Selahattin Usta', 'Tekirdağlı Köfteci', 'İnegöllü Köfteci', 'Köfteci Hayri', 'Izgara Dumanı', 'Altı Köfte Bir Piyaz',
    'Piyazlı', 'Meydan Köftecisi', 'Köfteci Ziya Usta', 'Köfteci Nuri Baba', 'Ekmek Arası', 'Közbiber', 'Köfteci Sırrı', 'Porsiyon Köfte',
    'Köfteci Muammer', 'Maşa ve Mangal', 'Balkan Köftecisi', 'Rumeli Köfte', 'Köfteci Şevket Usta', 'Irmak Tatlısı', 'Köfteci Burhan',
    'Bir Buçuk Porsiyon', 'Köfteci Kazım Usta', 'Köfteci Hilmi Dede', 'Turşulu Köfte',
  ],
  sign: { background: '#7c2418', color: '#fff2cf', font: 'serif' },
  opens: 10,
  closes: 23,
  keeper: 'cook',
  craft: true,
  greeting: { tr: 'Köfte piyaz, başka bir şey bilmeyiz.', en: 'Meatballs and beans, that is all we know.' },
  greetings: [
    { tr: 'Bir porsiyon mu, bir buçuk mu?', en: 'One portion or one and a half?' },
    { tr: 'Ekmek arası mı, tabak mı?', en: 'In bread or on a plate?' },
  ],
  thanks: [
    { tr: 'Afiyet olsun. Tarif mi? Söylemem.', en: 'Enjoy. The recipe? I will not tell.' },
  ],
  stock: [
    { item: 'kofte-bread', price: 210 }, { item: 'kofte', price: 320 }, { item: 'white-beans', price: 200 }, { item: 'pilaf', price: 130 },
    { item: 'ayran', price: 40 }, { item: 'gazoz', price: 50 }, { item: 'revani', price: 90 },
  ],
  outdoorSeats: true,
  table: 'cafe-set-4',
  blip: 'food',
} satisfies ShopType;
