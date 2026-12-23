import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'fishmonger',
  name: { tr: 'Balıkçı', en: 'Fishmonger' },
  poiTypes: ['shop.seafood'],
  stall: { props: ['stall-fish'], near: { 'amenity.ferry_terminal': 0.08, 'leisure.marina': 0.3 } },
  names: [
    'Balıkçı Remzi', 'Gümüş Pul', 'Hamsi Var', 'Balıkçı Laz Ali', 'Kırmızı Tepsi', 'Taze Solungaç', 'Balıkçı Nejat', 'Ağdan Şimdi',
    'Karadeniz Balık Pazarı', 'Balıkçı Dursun Kaptan', 'Çinekop Zamanı', 'Balıkçı Zehra Abla', 'Lüferci', 'Buz Üstü', 'Balıkçı Hikmet Reis',
    'Palamut Akını', 'Mezgit', 'Pırıl Pırıl Balık', 'Balıkçı Celal', 'Oltacı', 'Balıkçı Şener', 'Karagöz', 'Kuyruklu', 'Balıkçı İsmet Baba', 'Mercan',
    'Balıkçı Salim Reis',
  ],
  sign: { background: '#0b5394', color: '#ffffff', font: 'display' },
  opens: 8,
  closes: 21,
  keeper: 'fishmonger',
  craft: true,
  greeting: { tr: 'Hamsi canlı, gözüne bak gözüne!', en: 'The anchovies are alive, look at the eyes!' },
  greetings: [
    { tr: 'Ayıklayayım mı? İki dakika.', en: 'Shall I gut it? Two minutes.' },
    { tr: 'Bugün palamut bol, fiyat düştü.', en: 'Plenty of bonito today, the price is down.' },
  ],
  thanks: [
    { tr: 'Kediye de bir kuyruk attım.', en: 'I threw a tail to the cat as well.' },
  ],
  stock: [
    { item: 'fish-raw', price: 160 }, { item: 'fried-fish', price: 280 }, { item: 'fish-sandwich', price: 220 }, { item: 'stuffed-mussels', price: 120 },
    { item: 'salgam', price: 50 },
  ],
  haggle: 0.12,
  blip: 'shop',
} satisfies ShopType;
