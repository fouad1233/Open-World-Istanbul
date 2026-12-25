import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'hunting-shop',
  name: { tr: 'Av bayii ve balıkçılık', en: 'Hunting and fishing shop' },
  poiTypes: [
    'shop.hunting', 'shop.hunting_gear_shop', 'shop.weapons', 'shop.fishing', 'shop.outdoor', 'shop.scuba_diving', 'shop.water_sports',
  ],
  names: [
    'Av Bayii Orhan', 'Keklik Av Malzemeleri', 'Çifte Namlu', 'Olta Dünyası', 'Bıldırcın', 'Av Bayii Hulusi', 'Lüfer Zokası', 'Yaban Ördeği', 'Bozkır Av',
    'Çakıl Av Bayii', 'Tetik', 'Istranca Av', 'Av Bayii Rasim', 'Olta ve Misina', 'Saçma Sapan', 'Alageyik', 'Dürbün', 'Av Bayii Settar', 'Şamandıra',
    'Kurşungeçirmez Hikâyeler', 'Belgrad Ormanı Av', 'Çapari', 'Tüfekçi Kadri Usta', 'Bozayı', 'Av Bayii Muzaffer', 'Sabah Pususu',
  ],
  sign: { background: '#2c3a1e', color: '#f0d9a0', font: 'serif' },
  opens: 9,
  closes: 20,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldin. Ruhsatın var mı? Olta için lazım değil.', en: 'Welcome. Do you have a licence? Not for a rod.' },
  greetings: [
    { tr: 'Lüfer mi, levrek mi? Ona göre zoka.', en: 'Bluefish or bass? The lure depends on it.' },
    { tr: 'Atış serbest değil, bakmak serbest.', en: 'No shooting here, looking is allowed.' },
  ],
  thanks: [
    { tr: 'Rastgele!', en: 'Good hunting!' },
  ],
  stock: [
    { item: 'fishing-rod', price: 1800 }, { item: 'binoculars', price: 2200 }, { item: 'flashlight', price: 450 }, { item: 'parachute', price: 7500 },
    { item: 'umbrella', price: 300 }, { item: 'water', price: 15 },
  ],
  interior: 'hunting-shop',
  blip: 'weapon',
} satisfies ShopType;
