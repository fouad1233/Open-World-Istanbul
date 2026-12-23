import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'kebab-house',
  name: { tr: 'Dönerci ve kebapçı', en: 'Döner and kebab house' },
  poiTypes: ['amenity.restaurant', 'amenity.fast_food', 'amenity.food_court'],
  share: { 'amenity.restaurant': 3, 'amenity.fast_food': 3 },
  names: [
    'Ateşbaşı Mahmut Usta', 'Köşem Kebap', 'Közde Adana', 'Urfalı Halil Usta', 'Çift Şiş', 'Odun Ateşi', 'Mangalbaşı', 'Fırat Kebap', 'Dicle Ocakbaşı',
    'Yaprak Döner', 'Zırh Kebap', 'Antepli Cuma Usta', 'Kervan Sofrası', 'Dönerci Mustafa Usta', 'Bıçakarası', 'Sac Üstü', 'Lavaş Arası',
    'Şalgamcı Adana Sofrası', 'Kebapçı Memet Usta', 'Yörük Ocakbaşı', 'Et Dünyası Kenan Usta', 'Pul ve Sumak', 'Balcalı Kebap', 'Közzade',
    'Harran Sofrası', 'Ocakbaşı Selim Usta', 'Tek Şiş', 'Yarım Ekmek', 'Meşe Kömürü', 'Dönerci Rıza Usta', 'Acılı Ezme', 'Toros Ocakbaşı',
    'Şişçi Turgut Usta', 'Üç Lavaş', 'Kuyruk Yağı', 'Çukurova Kebap', 'Ceyhan Ocakbaşı', 'Nar Ekşisi',
  ],
  sign: { background: '#8f1d14', color: '#ffe7b3', font: 'display' },
  opens: 10,
  closes: 0,
  keeper: 'cook',
  craft: true,
  greeting: { tr: 'Buyurun efendim, ateş hazır!', en: 'Welcome, the fire is ready!' },
  greetings: [
    { tr: 'Döner mi, dürüm mü? Soğan olsun mu?', en: 'Döner in bread or a wrap? Onions?' },
    { tr: 'Bir oturun, mezeler gelsin.', en: 'Have a seat, let the starters come.' },
    { tr: 'Acılı mı olsun, çocuk gibi mi?', en: 'Spicy, or the way children eat it?' },
  ],
  thanks: [
    { tr: 'Afiyet bal şeker olsun.', en: 'May it be honey and sugar to you.' },
    { tr: 'Çay ikramımız, içmeden gitmek yok.', en: 'Tea is on the house, nobody leaves without it.' },
  ],
  stock: [
    { item: 'doner-bread', price: 220 }, { item: 'doner-wrap', price: 240 }, { item: 'adana-wrap', price: 290 }, { item: 'tantuni', price: 230 },
    { item: 'cig-kofte', price: 100 }, { item: 'lentil-soup', price: 120 }, { item: 'ayran', price: 40 }, { item: 'salgam', price: 50 },
    { item: 'cola', price: 55 }, { item: 'kunefe', price: 260 },
  ],
  outdoorSeats: true,
  table: 'cafe-set-4',
  blip: 'food',
} satisfies ShopType;
