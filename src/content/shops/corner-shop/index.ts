import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'corner-shop',
  name: { tr: 'Bakkal', en: 'Corner shop' },
  poiTypes: [
    'shop.convenience', 'shop.grocery', 'shop.general', 'shop.kiosk', 'shop.alcohol', 'shop.wine', 'shop.beverages', 'shop.tobacco', 'shop.newsagent',
    'shop.food', 'shop.water', 'shop.water_delivery', 'shop.water_supplier',
  ],
  names: [
    'Bakkal Cemal Amca', 'Huzur Bakkal', 'Köşe Bakkal', 'Güven Gıda', 'Yıldırım Market', 'Bakkal Şükriye Teyze', 'Deniz Bakkaliyesi', 'Mahallenin Bakkalı',
    'Umut Gıda', 'Bakkal Necati', 'Çalışkan Market', 'Veresiye Yok', 'Kardeşler Gıda', 'Bakkal Hüsnü Dede', 'Yokuşbaşı Bakkal', 'Emek Gıda',
    'Akşam Sefası Tekel', 'Barış Bakkaliyesi', 'Kocabaş Gıda', 'Demirci Market', 'Bakkal Rahmi', 'Karanfil Gıda', 'Öz Kardeşler', 'Yaman Tekel',
    'Şirin Bakkal', 'Aslan Gıda', 'Dörtyol Market', 'Bakkal Zeynel', 'Nehir Gıda', 'Gece Bekçisi Tekel', 'Tuzla Biber Bakkal', 'Yeni Gün Market',
    'Bakkal Fatma Abla', 'Anahtar Bende', 'Bizim Bakkal Nuri', 'Tatlı Komşu', 'Kediler Bakkalı', 'Ekmek Gazete',
  ],
  sign: { background: '#14507a', color: '#ffffff', font: 'sans' },
  opens: 7,
  closes: 0.5,
  keeper: 'shopkeeper',
  greeting: { tr: 'Hoş geldin komşu, ne lazım?', en: 'Welcome, neighbour, what do you need?' },
  greetings: [
    { tr: 'Poşet lazımsa şurada, parası ayrı.', en: 'Bags are over there, they cost extra.' },
    { tr: 'Anahtarı bıraktın mı bana? Unutma.', en: 'Did you leave your keys with me? Remember.' },
    { tr: 'Sepeti sarkıtan sen miydin?', en: 'Was it you who let down the basket?' },
  ],
  thanks: [
    { tr: 'Bozuk yok, sakız vereyim mi?', en: 'No change left, will chewing gum do?' },
    { tr: 'Selam söyle annene.', en: 'Say hello to your mother.' },
  ],
  stock: [
    { item: 'bread', price: 20 }, { item: 'water', price: 15 }, { item: 'white-cheese', price: 180 }, { item: 'olives', price: 120 },
    { item: 'yoghurt', price: 95 }, { item: 'crisps', price: 60 }, { item: 'chocolate', price: 75 }, { item: 'wafer', price: 15 },
    { item: 'cola', price: 55 }, { item: 'gazoz', price: 50 }, { item: 'ayran', price: 40 }, { item: 'leblebi', price: 70 },
    { item: 'sunflower-seeds', price: 50 }, { item: 'cat-food', price: 60 }, { item: 'menemen-mix', price: 110 }, { item: 'toast-raw', price: 90 },
    { item: 'macaroni-tray', price: 130 },
  ],
  interior: 'corner-shop',
  blip: 'shop',
} satisfies ShopType;
