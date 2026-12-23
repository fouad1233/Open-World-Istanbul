import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'supermarket',
  name: { tr: 'Süpermarket', en: 'Supermarket' },
  poiTypes: ['shop.supermarket', 'shop.department_store', 'shop.wholesale', 'shop.dairy', 'shop.cheese', 'shop.farm'],
  names: [
    'Yedi Tepe Market', 'Hesaplı Market', 'Komşum Market', 'Boğaz Market', 'Sepet Dolusu', 'Marmara Gıda Pazarı', 'Hanımın Pazarı', 'Taze Market',
    'Bereket Market', 'Turunç Market', 'Şehir Pazarı', 'Uygun Market', 'Kervan Market', 'Nar Market', 'Ekonomi Pazarı', 'Vatandaş Market', 'Çarşım',
    'Gün Market', 'Pratik Pazar', 'Kırmızı Sepet', 'Dolu Poşet', 'Yakın Market', 'Aile Pazarı', 'Bol Market', 'Mis Market', 'İki Kıta Market',
    'Fındık Market', 'Reyon', 'Erzak', 'Kiler Dolu',
  ],
  sign: { background: '#0d7a3e', color: '#fff34d', font: 'sans' },
  opens: 9,
  closes: 22,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldiniz, poşet ister misiniz?', en: 'Welcome, would you like a bag?' },
  greetings: [
    { tr: 'Kasa üç açılıyor, buyurun.', en: 'Till three is opening, please.' },
    { tr: 'Kartınız var mı bizde? Yok mu? Peki.', en: 'Do you have our card? No? All right.' },
  ],
  thanks: [
    { tr: 'Fişinizi unutmayın, iyi günler.', en: 'Do not forget the receipt, have a good day.' },
  ],
  stock: [
    { item: 'bread', price: 18 }, { item: 'white-cheese', price: 165 }, { item: 'olives', price: 105 }, { item: 'yoghurt', price: 85 },
    { item: 'menemen-mix', price: 100 }, { item: 'sucuk-eggs-raw', price: 150 }, { item: 'lentils', price: 65 }, { item: 'rice', price: 100 },
    { item: 'aubergines', price: 190 }, { item: 'cake-batter', price: 110 }, { item: 'rice-pudding-mix', price: 80 }, { item: 'beans-raw', price: 80 },
    { item: 'chicken-raw', price: 210 }, { item: 'water', price: 12 }, { item: 'cola', price: 50 }, { item: 'crisps', price: 55 },
    { item: 'chocolate', price: 68 }, { item: 'cat-food', price: 55 },
  ],
  blip: 'shop',
} satisfies ShopType;
