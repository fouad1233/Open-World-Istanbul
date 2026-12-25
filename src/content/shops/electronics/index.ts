import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'electronics',
  name: { tr: 'Elektronik ve telefoncu', en: 'Electronics and phones' },
  poiTypes: [
    'shop.mobile_phone', 'shop.mobile_phone_accessories', 'shop.electronics', 'shop.computer', 'shop.telecommunication', 'shop.hifi', 'shop.radiotechnics',
    'shop.photo', 'shop.video_games', 'craft.electronics_repair', 'shop.appliance', 'shop.vacuum_cleaner', 'shop.printer_ink',
  ],
  names: [
    'Kırık Ekran', 'Tamirci Umut', 'Çip Dünyası', 'Dijital Köşe', 'Volt', 'Şarj Aleti', 'Pikselci', 'Telefoncu Serkan', 'Ekran Değişir', 'Megabayt',
    'Kablo Kablo', 'Sinyal İletişim', 'Ampermetre', 'Yıldız İletişim', 'Uydu Elektronik', 'Telefoncu Burak', 'Tak Çalıştır', 'Lehim', 'Bluetooth Bahri',
    'Elektronikçi Orhan Usta', 'Anten', 'Format Atılır', 'Kılıf Dünyası', 'Tek Çubuk', 'Hafıza Kartı', 'Bip Elektronik', 'Garantili İkinci El',
  ],
  sign: { background: '#12263f', color: '#41e0ff', font: 'neon' },
  opens: 10,
  closes: 22,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldin kardeş, kılıf mı, ekran mı?', en: 'Welcome, brother, a case or a new screen?' },
  greetings: [
    { tr: 'Bu model geçen hafta çıktı, eskidi bile.', en: 'This model came out last week, already old.' },
    { tr: 'Nakitte bir şey yaparız.', en: 'For cash we can do something.' },
  ],
  thanks: [
    { tr: 'Ekran koruyucuyu takayım, benden.', en: 'I will put on a screen protector, on me.' },
  ],
  stock: [
    { item: 'phone', price: 24900 }, { item: 'headphones', price: 1900 }, { item: 'camera', price: 14500 }, { item: 'flashlight', price: 450 },
    { item: 'power-bank', price: 1200 },
  ],
  goods: [
    { id: 'phone', name: { tr: 'Akıllı telefon', en: 'Smartphone' }, icon: 'camera', kind: 'gift', price: 24900, prop: 'phone', about: { tr: 'Kamerası senden iyi görüyor.', en: 'Its camera sees better than you do.' } },
    { id: 'headphones', name: { tr: 'Kulaklık', en: 'Headphones' }, icon: 'camera', kind: 'gift', price: 1900, prop: 'gift-box', about: { tr: 'Metrobüste tek dost.', en: 'Your only friend on the Metrobüs.' } },
    { id: 'power-bank', name: { tr: 'Taşınabilir şarj', en: 'Power bank' }, icon: 'camera', kind: 'gift', price: 1200, prop: 'gift-box', about: { tr: 'Yüzde üçle gezenlere.', en: 'For people who live on three per cent.' } },
  ],
  drawings,
  haggle: 0.1,
  blip: 'shop',
} satisfies ShopType;
