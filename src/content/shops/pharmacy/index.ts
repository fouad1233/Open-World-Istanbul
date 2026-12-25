import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'pharmacy',
  name: { tr: 'Eczane', en: 'Pharmacy' },
  poiTypes: [
    'amenity.pharmacy', 'healthcare.pharmacy', 'shop.chemist', 'shop.cosmetics', 'shop.perfumery', 'shop.medical_supply', 'shop.medical', 'shop.beauty_supply', 'shop.nutrition_supplements', 'shop.hearing_aids', 'shop.wheelchair',
  ],
  names: [
    'Şifa Eczanesi', 'Hayat Eczanesi', 'Yeni Nesil Eczanesi', 'Merkez Eczanesi', 'Lokman Eczanesi', 'Umut Eczanesi', 'Deva Yolu Eczanesi',
    'Çınar Eczanesi', 'Ayşe Tuna Eczanesi', 'Papatya Eczanesi', 'Sahil Eczanesi', 'Gökkuşağı Eczanesi', 'Yaşam Eczanesi', 'Defne Eczanesi',
    'Meydan Eczanesi', 'Kemal Ersoy Eczanesi', 'Sema Eczanesi', 'Yonca Eczanesi', 'Ada Eczanesi', 'Selin Kaya Eczanesi', 'Zeynep Eczanesi',
    'Karanfil Eczanesi', 'İpek Eczanesi', 'Kule Eczanesi', 'Bahar Eczanesi', 'Güneş Eczanesi', 'Lale Eczanesi', 'Nöbetçi Eczanesi', 'Murat Eczanesi',
    'Akasya Eczanesi',
  ],
  sign: { background: '#c8102e', color: '#ffffff', font: 'sans' },
  opens: 8.5,
  closes: 19.5,
  keeper: 'doctor',
  greeting: { tr: 'Geçmiş olsun, neyiniz var?', en: 'Get well soon, what is the matter?' },
  greetings: [
    { tr: 'Reçeteniz var mı? Yoksa da bakarız.', en: 'A prescription? If not, we will see.' },
    { tr: 'Tansiyonunuza bakayım mı?', en: 'Shall I check your blood pressure?' },
  ],
  thanks: [
    { tr: 'Geçmiş olsun. Tok karnına, unutmayın.', en: 'Get well soon. After meals, remember.' },
  ],
  stock: [
    { item: 'painkiller', price: 95 }, { item: 'bandage', price: 140 }, { item: 'vitamins', price: 320 }, { item: 'cough-syrup', price: 180 },
    { item: 'cologne', price: 160 }, { item: 'water', price: 15 },
  ],
  goods: [
    { id: 'painkiller', name: { tr: 'Ağrı kesici', en: 'Painkillers' }, icon: 'chocolate', kind: 'food', price: 95, effect: { health: 35 }, about: { tr: 'Tok karnına bir tane.', en: 'One after a meal.' } },
    { id: 'bandage', name: { tr: 'Sargı bezi ve merhem', en: 'Bandage and ointment' }, icon: 'napkin', kind: 'food', price: 140, effect: { health: 60 }, about: { tr: 'Kediden, kapıdan, kavgadan.', en: 'For cats, doors and quarrels.' } },
    { id: 'vitamins', name: { tr: 'C vitamini', en: 'Vitamin C' }, icon: 'mandarin', kind: 'drink', price: 320, prop: 'water-glass', effect: { health: 10, stamina: 0.6 }, about: { tr: 'Suya at, fokurdasın.', en: 'Drop it in water and let it fizz.' } },
    { id: 'cough-syrup', name: { tr: 'Öksürük şurubu', en: 'Cough syrup' }, icon: 'cola', kind: 'drink', price: 180, effect: { health: 20, stamina: 0.1 }, about: { tr: 'Vişneli diyorlar, inanma.', en: 'They say it tastes of cherry. Do not believe it.' } },
    { id: 'cologne', name: { tr: 'Limon kolonyası', en: 'Lemon cologne' }, icon: 'mineral-water', kind: 'gift', price: 160, prop: 'gift-box', about: { tr: 'Uzat elini. Misafir hakkıdır.', en: 'Hold out your hands. Every guest gets some.' } },
  ],
  drawings,
  blip: 'hospital',
} satisfies ShopType;
