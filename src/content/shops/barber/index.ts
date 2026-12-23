import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'barber',
  name: { tr: 'Berber', en: 'Barber' },
  poiTypes: ['shop.hairdresser', 'shop.beauty'],
  names: [
    'Berber Kemal', 'Ustura', 'Sinekkaydı', 'Berber Nevzat Usta', 'Makas Sesi', 'Kolonya Kokusu', 'Erkek Kuaförü Tolga', 'Aynalı', 'Berber İhsan Usta',
    'Kırk Yıllık Berber', 'Saç Sakal', 'Berber Rıfat', 'Köpüklü', 'Kuaför Nermin', 'Üç Numara', 'Bıyık Altı', 'Berber Sezai Usta', 'Yandan Ayrık',
    'Kuaför Serpil', 'Tarak', 'Fön', 'Berber Aydın', 'Jilet Gibi', 'Damat Tıraşı', 'Kuaför Belgin', 'Berber Hamza Usta', 'Ense Tıraşı', 'Kuaför Levent',
    'Önden Alma', 'Sıcak Havlu', 'Favori Usta',
  ],
  sign: { background: '#1d3f8a', color: '#ffffff', font: 'serif' },
  opens: 9,
  closes: 21,
  keeper: 'barber',
  craft: true,
  trade: 'wear',
  greeting: { tr: 'Sıhhatler olsun! Otur koltuğa, sıra sende.', en: 'Good health! Take the chair, it is your turn.' },
  greetings: [
    { tr: 'Yanlar kısa, üst kalsın, değil mi?', en: 'Short at the sides, leave the top, right?' },
    { tr: 'Çay içer misin? Maçı izledin mi?', en: 'Tea? Did you see the match?' },
  ],
  thanks: [
    { tr: 'Sıhhatler olsun! Kolonya da vurduk.', en: 'Good health! With a splash of cologne.' },
  ],
  stock: [
    { item: 'cologne', price: 160 },
  ],
  wear: [
    { id: 'cut-short', name: { tr: 'Klasik tıraş', en: 'Classic cut' }, price: 500, icon: 'scissors', look: { hair: { style: 'short' } }, paint: 'hair', colors: ['#17120f', '#3a261a', '#6a4527', '#a9793f', '#8c8c8c'] },
    { id: 'cut-buzz', name: { tr: 'Üç numara', en: 'Buzz cut' }, price: 400, icon: 'clippers', look: { hair: { style: 'buzz' } } },
    { id: 'cut-curly', name: { tr: 'Kıvırcık perma', en: 'Curly perm' }, price: 1600, icon: 'curls', look: { hair: { style: 'curly' } }, paint: 'hair', colors: ['#17120f', '#3a261a', '#6a4527', '#a9793f'] },
    { id: 'cut-long', name: { tr: 'Uzun, uçlarından', en: 'Long, just the ends' }, price: 600, icon: 'comb', look: { hair: { style: 'long' } }, paint: 'hair', colors: ['#17120f', '#3a261a', '#6a4527', '#a9793f', '#9c2f2a'] },
    { id: 'cut-ponytail', name: { tr: 'At kuyruğu', en: 'Ponytail' }, price: 650, icon: 'comb', look: { hair: { style: 'ponytail' } } },
    { id: 'cut-bun', name: { tr: 'Topuz', en: 'Bun' }, price: 700, icon: 'comb', look: { hair: { style: 'bun' } } },
    { id: 'cut-none', name: { tr: 'Kazıt gitsin', en: 'Shave it all off' }, price: 450, icon: 'razor', look: { hair: { style: 'none' } } },
    { id: 'shave', name: { tr: 'Sinekkaydı tıraş', en: 'Close shave' }, price: 300, icon: 'razor', look: { beard: 'none' } },
    { id: 'stubble', name: { tr: 'Kirli sakal', en: 'Stubble' }, price: 250, icon: 'beard-stubble', look: { beard: 'stubble' } },
    { id: 'moustache', name: { tr: 'Pala bıyık', en: 'Moustache' }, price: 300, icon: 'moustache', look: { beard: 'moustache' } },
    { id: 'full-beard', name: { tr: 'Sakal şekillendirme', en: 'Full beard, trimmed' }, price: 350, icon: 'beard', look: { beard: 'full' } },
  ],
  interior: 'barber',
  blip: 'shop',
} satisfies ShopType;
