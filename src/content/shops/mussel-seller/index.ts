import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'mussel-seller',
  name: { tr: 'Midyeci', en: 'Stuffed mussel seller' },
  poiTypes: [],
  stall: { props: ['mussel-stand'], near: { 'amenity.bar': 0.12, 'amenity.pub': 0.15, 'amenity.nightclub': 0.4, 'railway.subway_entrance': 0.05, 'amenity.ferry_terminal': 0.15, 'amenity.cinema': 0.2 } },
  names: [
    'Mardinli Midyeci', 'Limonlu Midye', 'Midyeci Cemal', 'Midyeci Ferhat', 'Bir Tane Daha', 'Say Bakalım', 'Kara Kabuk', 'Midyeci Sinan', 'Dolma Kabuk',
    'Gece Midyecisi', 'Midyeci Azad', 'İnci Çıkmaz', 'Midyeci Serhat', 'Bol Limon', 'Midyeci Baran', 'Son Tepsi', 'Midyeci Yunus', 'Kabuk Kabuğa',
    'Tek Lokma', 'Midyeci Orhan', 'Deniz Lokması', 'Midye Köşesi', 'Midyeci Rojhat', 'Acılı Acısız', 'On Tane Elli Tane', 'Midyeci Kemal',
  ],
  sign: { background: '#123c5a', color: '#ffd34d', font: 'display' },
  opens: 13,
  closes: 3,
  keeper: 'shopkeeper',
  greeting: { tr: 'Gel abi gel, dolu dolu midye!', en: 'Come on, mussels stuffed to the brim!' },
  greetings: [
    { tr: 'Say ye, parayı sonra konuşuruz.', en: 'Count as you eat, we talk money later.' },
    { tr: 'Limonu ben sıkarım, sen aç ağzını.', en: 'I squeeze the lemon, you open wide.' },
  ],
  thanks: [
    { tr: 'Bir tane de benden, saymadım.', en: 'One more on me, I did not count it.' },
    { tr: 'Dur diyene kadar vermeye devam.', en: 'I keep going until you say stop.' },
  ],
  stock: [
    { item: 'stuffed-mussels', price: 120 }, { item: 'fried-mussels', price: 250 }, { item: 'water', price: 15 }, { item: 'cola', price: 55 },
  ],
  blip: 'food',
} satisfies ShopType;
