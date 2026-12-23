import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'car-dealer',
  name: { tr: 'Oto galeri', en: 'Car dealer' },
  poiTypes: ['shop.car', 'shop.motorcycle', 'shop.motors', 'shop.caravan'],
  names: [
    'Güven Oto Galeri', 'Boyasız Hatasız', 'Otomobilci Tarkan', 'Az Kullanılmış', 'Doktordan Temiz', 'Asfalt Oto', 'Yaman Otomotiv', 'Kaporta Hikâyesi',
    'Dört Teker', 'Vites Oto', 'Galerici Sedat', 'Sıfır Kilometre', 'Hız Sınırı', 'Köprüden Önce Oto', 'Marmara Otomotiv', 'Galerici Nejat Bey', 'Tork',
    'İlk Sahibinden', 'Virajlı Yol Oto', 'Pistonlar', 'Boğaz Otomotiv', 'Galerici Suat', 'Kontak', 'Öğretmenden', 'Beş Kapı', 'Takas Olur',
  ],
  sign: { background: '#0b1f33', color: '#ffffff', font: 'sans' },
  opens: 9,
  closes: 20,
  keeper: 'office-worker',
  trade: 'vehicles',
  vehicles: ['car', 'bike'],
  greeting: { tr: 'Hoş geldiniz! Bunu bir öğretmen hanım kullandı, haftada bir.', en: 'Welcome! A lady teacher drove this one, once a week.' },
  greetings: [
    { tr: 'Boya yok, değişen yok, tramer yok. Var gibi durur, yok.', en: 'No paint, no new parts, no accidents. It may look like it. No.' },
    { tr: 'Bir motor sesini dinleyin, sonra konuşuruz.', en: 'Listen to the engine first, then we talk.' },
  ],
  thanks: [
    { tr: 'Hayırlı olsun, kazasız belasız!', en: 'Congratulations, may you never have an accident!' },
  ],
  stock: [],
  blip: 'dealer',
} satisfies ShopType;
