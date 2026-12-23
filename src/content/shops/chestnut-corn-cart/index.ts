import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'chestnut-corn-cart',
  name: { tr: 'Kestane ve mısır arabası', en: 'Chestnut and corn cart' },
  poiTypes: [],
  stall: { props: ['chestnut-corn-cart', 'chestnut-cart', 'corn-cart', 'corn-pot'], near: { 'amenity.ferry_terminal': 0.5, 'railway.subway_entrance': 0.1, 'tourism.attraction': 0.35, 'tourism.viewpoint': 0.2, 'leisure.park': 0.12, 'amenity.place_of_worship': 0.05, 'railway.tram_stop': 0.08 } },
  names: [
    'Kestane Kebap', 'Kor Kestane', 'Bursa Kestanesi', 'Süt Mısır', 'Közde Mısır', 'Kestaneci Niyazi', 'Kestaneci Dursun', 'Mısırcı Hamdi', 'Közün Başı',
    'Kış Güneşi', 'Sahil Mısır', 'Kestane Kokusu', 'Mangal Başı', 'Mısırcı Emin', 'Sıcacık', 'Kestaneci Zeki', 'Tuzlu Mısır', 'Çatır Çatır',
    'Kömür Karası', 'Kestaneci Baba', 'Altın Koçan', 'Bol Tereyağlı', 'Rıhtım Mısır', 'Kestaneci Tahsin', 'Dumanı Üstünde', 'Yüz Gram Yeter',
  ],
  sign: { background: '#8a1f17', color: '#ffe2a0', font: 'display' },
  opens: 10,
  closes: 1,
  keeper: 'shopkeeper',
  greeting: { tr: 'Kestane kebap, yemesi sevap!', en: 'Roasted chestnuts, a good deed to eat!' },
  greetings: [
    { tr: 'Süt mısır, haşlama közleme!', en: 'Sweet corn, boiled or grilled!' },
    { tr: 'Elini ısıtır, içini de.', en: 'Warms your hands and your belly.' },
  ],
  thanks: [
    { tr: 'Dikkat et, içi hâlâ kor gibi.', en: 'Careful, still hot as coals inside.' },
    { tr: 'Tuzunu sen at, ben karışmam.', en: 'Salt it yourself, I stay out of that.' },
  ],
  stock: [
    { item: 'chestnuts', price: 150 }, { item: 'corn', price: 60 }, { item: 'corn-cup', price: 80 }, { item: 'water', price: 15 },
  ],
  blip: 'food',
} satisfies ShopType;
