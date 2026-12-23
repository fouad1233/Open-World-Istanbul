import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'borek-shop',
  name: { tr: 'Börekçi', en: 'Börek shop' },
  poiTypes: ['amenity.fast_food', 'shop.pasta'],
  names: [
    'Su Böreği', 'Kat Kat Börek', 'Börekçi Sabri Usta', 'Kol Böreği', 'Boşnak Böreği', 'Tepsi Böreği Naciye Hanım', 'El Açması', 'Börekçi Rüstem Usta',
    'Kıymalı Peynirli', 'Yufka Yufka', 'Börekçi Hikmet', 'Sabah Tepsisi', 'Pudra Şekerli', 'Oklava', 'Çıtır Kat', 'Börekçi Mestan Usta', 'Rumeli Böreği',
    'Bir Dilim', 'Börekçi İlyas Usta', 'Ispanaklı', 'Tereyağlı Kat', 'Merdane', 'Börekçi Davut Usta', 'İlk Tepsi', 'Börekçi Emine Hanım',
    'Kürt Böreği Köşesi',
  ],
  sign: { background: '#d49a1c', color: '#3b1d0c', font: 'display' },
  opens: 5.5,
  closes: 19,
  keeper: 'baker',
  craft: true,
  greeting: { tr: 'Günaydın! Peynirli yeni çıktı.', en: 'Good morning! The cheese one is just out.' },
  greetings: [
    { tr: 'Kaç dilim keseyim? Pudra şekeri ister misin?', en: 'How many slices? Icing sugar on top?' },
    { tr: 'Çayı koydum bile.', en: 'The tea is already poured.' },
  ],
  thanks: [
    { tr: 'Afiyet olsun, ucundan bir parça da benden.', en: 'Enjoy, and a corner piece from me.' },
  ],
  stock: [
    { item: 'borek', price: 180 }, { item: 'pogaca', price: 25 }, { item: 'acma', price: 25 }, { item: 'simit', price: 20 }, { item: 'tea', price: 30 },
    { item: 'ayran', price: 40 }, { item: 'lentil-soup', price: 120 },
  ],
  outdoorSeats: true,
  table: 'cafe-set-2',
  blip: 'food',
} satisfies ShopType;
