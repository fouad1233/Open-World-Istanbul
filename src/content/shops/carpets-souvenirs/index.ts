import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'carpets-souvenirs',
  name: { tr: 'Halıcı ve hediyelik', en: 'Carpets and souvenirs' },
  poiTypes: [
    'shop.carpet', 'shop.carpet_store', 'shop.gift', 'shop.souvenir', 'shop.antiques', 'shop.art', 'shop.craft', 'shop.pottery', 'craft.pottery',
    'craft.handicraft', 'shop.novelty_store', 'shop.outpost', 'shop.collector', 'tourism.gallery',
  ],
  stall: { props: ['souvenir-stand', 'lamp-stand'], near: { 'tourism.attraction': 0.3, 'tourism.museum': 0.15 } },
  names: [
    'Kilim ve Hikâye', 'Halıcı Bahadır', 'Uçan Halı', 'Düğüm', 'Çifte Düğüm', 'Halıcı Selami', 'Anadolu Motifi', 'Nazar Değmesin', 'Halıcı Yakup Efendi',
    'Lale Devri', 'Kök Boya', 'Osmanlı Bohçası', 'Çeyiz Sandığı', 'Halıcı Mişel', 'Kandil Hediyelik', 'Eski Zaman', 'Hereke Yolu', 'Halıcı Tahir',
    'Semazen Hediyelik', 'Bakırcı Vahap Usta', 'Çini ve Cam', 'Bin Bir Hatıra', 'Kervansaray Halı', 'Mozaik Lamba', 'Halıcı Emine Hanım', 'Köy Dokuması',
    'Tezgâhtan', 'Hatıra Dükkânı', 'Püskül', 'Göbekli Halı',
  ],
  sign: { background: '#6e1423', color: '#ffdf9e', font: 'serif' },
  opens: 9,
  closes: 21,
  keeper: 'carpet-dealer',
  greeting: { tr: 'My friend! Yani… arkadaşım! Gel, bakmak bedava.', en: 'My friend! Come in, looking is free.' },
  greetings: [
    { tr: 'Hangi otel? Şaka şaka, otur bir çay iç.', en: 'Which hotel? Just kidding, sit and have a tea.' },
    { tr: 'Sana kardeş fiyatı. Önce çay.', en: 'For you, a brother’s price. First, tea.' },
    { tr: 'Bu halının bir hikâyesi var, vaktin var mı?', en: 'This carpet has a story, do you have time?' },
  ],
  thanks: [
    { tr: 'Beni batırdın ama canın sağ olsun.', en: 'You ruined me, but be well.' },
    { tr: 'Hayırlı olsun, güle güle kullan.', en: 'May it bring you joy.' },
  ],
  stock: [
    { item: 'silk-carpet', price: 48000 }, { item: 'wool-carpet', price: 18500 }, { item: 'kilim', price: 6400 }, { item: 'peshtemal', price: 650 },
    { item: 'iznik-tile', price: 900 }, { item: 'copper-pot', price: 750 }, { item: 'nazar', price: 80 }, { item: 'fridge-magnet', price: 60 },
    { item: 'tesbih', price: 350 }, { item: 'lokum-box', price: 450 },
  ],
  goods: [
    { id: 'silk-carpet', name: { tr: 'Hereke ipek halı', en: 'Silk carpet from Hereke' }, icon: 'iznik-tile', kind: 'gift', price: 48000, prop: 'gift-box', about: { tr: 'Santimde yüz düğüm. Üstüne basma, bak.', en: 'A hundred knots per centimetre. Do not step on it, look at it.' } },
    { id: 'wool-carpet', name: { tr: 'Uşak yün halı', en: 'Wool carpet from Uşak' }, icon: 'iznik-tile', kind: 'gift', price: 18500, prop: 'gift-box', about: { tr: 'Kök boya, bir kış sürdü dokuması.', en: 'Madder dye, a whole winter at the loom.' } },
    { id: 'kilim', name: { tr: 'Köy kilimi', en: 'Village kilim' }, icon: 'iznik-tile', kind: 'gift', price: 6400, prop: 'gift-box', about: { tr: 'Her motif bir söz söyler.', en: 'Every pattern says something.' } },
    { id: 'peshtemal', name: { tr: 'Peştamal', en: 'Hamam towel' }, icon: 'iznik-tile', kind: 'gift', price: 650, prop: 'gift-box', about: { tr: 'Hamamda da olur, plajda da.', en: 'Good for the bath and for the beach.' } },
  ],
  drawings,
  haggle: 0.45,
  interior: 'carpet-shop',
  blip: 'shop',
} satisfies ShopType;
