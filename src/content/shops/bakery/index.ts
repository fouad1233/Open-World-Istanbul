import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'bakery',
  name: { tr: 'Fırın', en: 'Bakery' },
  poiTypes: ['shop.bakery', 'craft.bakery'],
  stall: { props: ['stall-bread'], near: {} },
  names: [
    'Taş Fırın', 'Ekmek Teknesi', 'Halis Fırın', 'Başak Fırını', 'Trabzon Vakfıkebir Fırını', 'Sıcak Ekmek', 'Karadeniz Taş Fırın', 'Fırıncı Salih Usta',
    'Un Fabrikası Sokak Fırını', 'Altın Başak', 'Mahalle Fırını', 'Ekmekçi Nuriye Hanım', 'Kabuk', 'Fırıncı Bahattin Usta', 'Somun', 'Mis Fırın',
    'Tan Fırını', 'Fırıncı Temel Usta', 'Buğday', 'Odun Ekmeği', 'Sabah Beş', 'Ekşi Maya', 'Fırıncı Adem Usta', 'Tandır', 'Francala', 'Güneş Ekmek',
    'Rize Çınar Fırını', 'Kepekli', 'Kürek', 'Fırıncı Yakup Usta', 'Çavdar', 'Nimet Ekmek',
  ],
  sign: { background: '#b5651d', color: '#fff4dd', font: 'display' },
  opens: 5,
  closes: 22,
  keeper: 'baker',
  craft: true,
  greeting: { tr: 'Ekmek sıcak, ucunu yolda yersin.', en: 'Hot bread, you will eat the end on the way home.' },
  greetings: [
    { tr: 'Hoş geldiniz, ikinci posta yeni çıktı.', en: 'Welcome, the second batch is just out.' },
    { tr: 'Bir ekmek mi, iki mi? Askıya da bırakır mısın?', en: 'One loaf or two? And one on the hook for those in need?' },
  ],
  thanks: [
    { tr: 'Bereketli olsun.', en: 'May it be plentiful.' },
  ],
  stock: [
    { item: 'bread', price: 20 }, { item: 'simit', price: 20 }, { item: 'acma', price: 25 }, { item: 'pogaca', price: 25 }, { item: 'borek', price: 180 },
    { item: 'cake', price: 160 }, { item: 'ayran', price: 40 },
  ],
  interior: 'bakery',
  blip: 'food',
} satisfies ShopType;
