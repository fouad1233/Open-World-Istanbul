import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'bookshop',
  name: { tr: 'Kitapçı ve sahaf', en: 'Bookshop' },
  poiTypes: [
    'shop.books', 'shop.stationery', 'shop.copyshop', 'shop.library', 'shop.music', 'shop.toys', 'shop.games', 'shop.hobby',
  ],
  names: [
    'Sahaf Turgut', 'Cildi Yıpranmış', 'Ayraç', 'Yağmurda Kitap', 'Sahaf Lütfi Bey', 'Son Sayfa', 'Kırk Ambar Kitabevi', 'Dipnot', 'Sahaf Raif Efendi',
    'İkinci El Roman', 'Kelime', 'Önsöz Kitabevi', 'Virgül', 'Sarı Sayfalar', 'Sahaf Nadide Hanım', 'Kâğıt Kokusu', 'Mürekkep', 'Ters Çevrilmiş',
    'Kedi Uyuyan Kitapçı', 'Sahaf Vartan', 'Okur Yazar', 'Fasikül', 'Kurşun Kalem', 'Kitap Kurdu', 'Üçüncü Baskı', 'Merdivenli Kitapçı', 'Sahaf Behçet',
    'Yarım Roman',
  ],
  sign: { background: '#1f4d4a', color: '#fbf0d3', font: 'serif' },
  opens: 10,
  closes: 21,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldiniz, kediyi uyandırmayın.', en: 'Welcome, do not wake the cat.' },
  greetings: [
    { tr: 'Ne arıyorsunuz? Bulamazsanız o sizi bulur.', en: 'Looking for something? If you cannot find it, it finds you.' },
    { tr: 'Raflar alfabetik değil, duygusal.', en: 'The shelves are sorted by feeling, not by letter.' },
  ],
  thanks: [
    { tr: 'İyi okumalar. Ayraç benden.', en: 'Happy reading. The bookmark is on me.' },
  ],
  stock: [
    { item: 'poetry-book', price: 180 }, { item: 'novel', price: 320 }, { item: 'old-novel', price: 90 }, { item: 'city-map', price: 140 },
    { item: 'fridge-magnet', price: 60 },
  ],
  goods: [
    { id: 'poetry-book', name: { tr: 'Şiir kitabı', en: 'Book of poems' }, icon: 'chocolate', kind: 'gift', price: 180, prop: 'book', about: { tr: 'İstanbul’u dinliyor, gözleri kapalı.', en: 'Listening to Istanbul with closed eyes.' } },
    { id: 'novel', name: { tr: 'Polisiye roman', en: 'Crime novel' }, icon: 'chocolate', kind: 'gift', price: 320, prop: 'book', about: { tr: 'Katil kapıcı değil. Belki.', en: 'It was not the doorman. Perhaps.' } },
    { id: 'old-novel', name: { tr: 'Sahaftan eski roman', en: 'Old novel, second hand' }, icon: 'chocolate', kind: 'gift', price: 90, prop: 'book', about: { tr: 'İçinden 1974 tarihli bir vapur bileti çıktı.', en: 'A ferry ticket from 1974 fell out of it.' } },
    { id: 'city-map', name: { tr: 'Katlanır şehir haritası', en: 'Folding city map' }, icon: 'fridge-magnet', kind: 'gift', price: 140, prop: 'magazine-map', about: { tr: 'Açması kolay, katlaması imkânsız.', en: 'Easy to open, impossible to fold.' } },
  ],
  drawings,
  haggle: 0.15,
  interior: 'bookshop',
  blip: 'shop',
} satisfies ShopType;
