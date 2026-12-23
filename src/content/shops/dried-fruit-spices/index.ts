import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'dried-fruit-spices',
  name: { tr: 'Kuruyemişçi ve baharatçı', en: 'Nuts and spices' },
  poiTypes: [
    'shop.nuts', 'shop.spices', 'shop.deli', 'shop.herbalist', 'shop.attar', 'shop.health_food', 'shop.beekeeper', 'shop.rice',
  ],
  stall: { props: ['stall-nuts', 'stall-spices', 'stall-olives', 'stall-cheese'], near: {} },
  names: [
    'Yedi Baharat', 'Çıtır Kuruyemiş', 'Baharatçı Nusret', 'Kavrulmuş', 'Leblebici Osman', 'Çorumlu Leblebi', 'Malatya Kayısı', 'Attar Ruhi Efendi',
    'Giresun Fındık', 'Safran ve Sumak', 'Kuruyemişçi Tarık', 'Bir Avuç', 'Badem Gözlüm', 'Tuzlu Fıstık', 'Baharat Yolu', 'Aktar Zeynep Hanım',
    'Siirt Fıstığı', 'Kuru İncir', 'Mısır Çarşılı Aktar', 'Karanfil Tarçın', 'Kabuklu', 'Kuruyemişçi Şenol', 'Aktar Lokman Dede', 'Çekirdekçi', 'Hibiskus',
    'Taze Kavruluyor', 'Kimyon', 'Nane Limon',
  ],
  sign: { background: '#a8480f', color: '#ffeab8', font: 'serif' },
  opens: 9,
  closes: 22,
  keeper: 'shopkeeper',
  greeting: { tr: 'Buyurun, önce bir fındık tadın.', en: 'Come in, taste a hazelnut first.' },
  greetings: [
    { tr: 'Öksürüğe ıhlamur, derde kahve.', en: 'Linden for the cough, coffee for the sorrow.' },
    { tr: 'Yüz gram mı, yarım kilo mu?', en: 'A hundred grams or half a kilo?' },
  ],
  thanks: [
    { tr: 'Bir avuç da yolluk koydum.', en: 'I put in a handful for the road.' },
  ],
  stock: [
    { item: 'hazelnuts', price: 160 }, { item: 'olives', price: 120 }, { item: 'white-cheese', price: 180 }, { item: 'leblebi', price: 70 },
    { item: 'sunflower-seeds', price: 50 }, { item: 'dried-apricots', price: 140 }, { item: 'chestnut-candy', price: 180 },
    { item: 'spice-bag', price: 120 }, { item: 'saffron', price: 650 }, { item: 'tea-pack', price: 210 }, { item: 'coffee-pack', price: 190 },
    { item: 'lentils', price: 70 }, { item: 'rice', price: 110 },
  ],
  goods: [
    { id: 'spice-bag', name: { tr: 'Baharat torbası', en: 'Bag of spices' }, icon: 'hazelnuts', kind: 'gift', price: 120, prop: 'seed-bag', about: { tr: 'Sumak, kimyon, pul biber. Valiz hâlâ kokuyor.', en: 'Sumac, cumin, red pepper. The suitcase still smells of it.' } },
    { id: 'saffron', name: { tr: 'Safran, bir gram', en: 'Saffron, one gram' }, icon: 'hazelnuts', kind: 'gift', price: 650, prop: 'seed-bag', about: { tr: 'Gerçeği. Vallahi.', en: 'The real thing. Honestly.' } },
    { id: 'tea-pack', name: { tr: 'Rize çayı, yarım kilo', en: 'Rize tea, half a kilo' }, icon: 'tea', kind: 'gift', price: 210, prop: 'gift-box', about: { tr: 'İlk sürgün, demini alır.', en: 'First flush, brews deep red.' } },
    { id: 'coffee-pack', name: { tr: 'Türk kahvesi, taze çekilmiş', en: 'Turkish coffee, freshly ground' }, icon: 'turkish-coffee', kind: 'gift', price: 190, prop: 'gift-box', about: { tr: 'Kese kâğıdı hâlâ sıcak.', en: 'The paper bag is still warm.' } },
  ],
  drawings,
  haggle: 0.2,
  blip: 'shop',
} satisfies ShopType;
