import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'clothes',
  name: { tr: 'Giyim mağazası', en: 'Clothes shop' },
  poiTypes: [
    'shop.clothes', 'shop.textiles', 'shop.leather', 'shop.fashion_accessories', 'shop.accessories', 'shop.accessory', 'shop.bag', 'shop.bag_shop',
    'shop.tailor', 'craft.tailor', 'craft.dressmaker', 'shop.sports', 'shop.baby_goods', 'shop.second_hand', 'shop.mall', 'shop.shopping_mall',
  ],
  names: [
    'Terzi Yani', 'Kumaş ve Düğme', 'Moda Nil', 'Yeni Sezon', 'Dolap', 'Pamuk İpliği', 'Gardırop', 'Astar', 'Leyla Giyim', 'Kruvaze', 'Terzi Hayrettin',
    'Çift Dikiş', 'İğne Oyası', 'Vitrin', 'Butik Safran', 'Kordon Giyim', 'Sandık', 'Beden Beden', 'Şık Mahalle', 'Terzi Sevim Hanım', 'Yün', 'Kapüşon',
    'Nazlı Butik', 'İndigo', 'Askı', 'Butik Mavi Kapı', 'Provada', 'Etek Boyu', 'Çarşı Giyim', 'Kaşmir', 'Düğmeci', 'Pera Terzisi', 'Yaka Paça',
    'Ceket Bende', 'İpek Böceği', 'Kasket ve Atkı',
  ],
  sign: { background: '#1c1a19', color: '#f7f1e6', font: 'sans' },
  opens: 10,
  closes: 22,
  keeper: 'shopkeeper',
  trade: 'wear',
  greeting: { tr: 'Hoş geldiniz, deneyebilirsiniz, kabin arkada.', en: 'Welcome, try anything on, the cabin is at the back.' },
  greetings: [
    { tr: 'Bu size çok yakıştı, daha giymeden belli.', en: 'That suits you, I can tell before you wear it.' },
    { tr: 'Bedeniniz? Medium gibi duruyorsunuz.', en: 'Your size? You look like a medium.' },
  ],
  thanks: [
    { tr: 'Güle güle giyin!', en: 'Wear it with joy!' },
    { tr: 'İyi günlerde eskitin.', en: 'May you wear it out in happy days.' },
  ],
  stock: [
    { item: 'umbrella', price: 300 },
  ],
  wear: [
    { id: 'tshirt', name: { tr: 'Tişört', en: 'T-shirt' }, price: 450, icon: 'tshirt', look: { top: { style: 'tshirt' } }, paint: 'top', colors: ['#1f2a3a', '#e9e4d8', '#8a2f2b', '#d2a13c', '#59683a', '#3e6ea0', '#6d4a7c', '#1c1a19'] },
    { id: 'shirt', name: { tr: 'Gömlek', en: 'Shirt' }, price: 950, icon: 'shirt', look: { top: { style: 'shirt' } }, paint: 'top', colors: ['#ffffff', '#a9c4e0', '#1f2a3a', '#8a2f2b', '#59683a'] },
    { id: 'sweater', name: { tr: 'Kazak', en: 'Sweater' }, price: 1400, icon: 'sweater', look: { top: { style: 'sweater' } }, paint: 'top', colors: ['#1f2a3a', '#e9e4d8', '#8a2f2b', '#d2a13c', '#59683a', '#3e6ea0', '#6d4a7c', '#1c1a19'] },
    { id: 'hoodie', name: { tr: 'Kapüşonlu', en: 'Hoodie' }, price: 1250, icon: 'hoodie', look: { top: { style: 'hoodie' } }, paint: 'top', colors: ['#1f2a3a', '#e9e4d8', '#8a2f2b', '#d2a13c', '#59683a', '#3e6ea0', '#6d4a7c', '#1c1a19'] },
    { id: 'jacket', name: { tr: 'Deri ceket', en: 'Leather jacket' }, price: 6500, icon: 'jacket', look: { top: { style: 'jacket' } }, paint: 'top', colors: ['#1c1a19', '#4a2f20', '#7a2a22'] },
    { id: 'coat', name: { tr: 'Palto', en: 'Coat' }, price: 5200, icon: 'coat', look: { top: { style: 'coat' } }, paint: 'top', colors: ['#3b3f46', '#1f2a3a', '#8c6a45', '#1c1a19'] },
    { id: 'suit', name: { tr: 'Takım elbise', en: 'Suit' }, price: 8900, icon: 'suit', look: { top: { style: 'suit' }, bottom: { style: 'trousers' } }, paint: 'top', colors: ['#1f2a3a', '#3b3f46', '#1c1a19', '#5b3d2a'] },
    { id: 'dress', name: { tr: 'Elbise', en: 'Dress' }, price: 2200, icon: 'dress', look: { top: { style: 'dress' }, bottom: { style: 'long-skirt' } }, paint: 'top', colors: ['#8a2f2b', '#2f6a67', '#d2a13c', '#6d4a7c', '#1c1a19'] },
    { id: 'jeans', name: { tr: 'Kot pantolon', en: 'Jeans' }, price: 1300, icon: 'jeans', look: { bottom: { style: 'jeans' } }, paint: 'bottom', colors: ['#2d4a73', '#1f2a3a', '#6d8bb0', '#1c1a19'] },
    { id: 'trousers', name: { tr: 'Kumaş pantolon', en: 'Trousers' }, price: 1500, icon: 'trousers', look: { bottom: { style: 'trousers' } }, paint: 'bottom', colors: ['#3b3f46', '#8c6a45', '#1c1a19', '#59683a'] },
    { id: 'shorts', name: { tr: 'Şort', en: 'Shorts' }, price: 700, icon: 'shorts', look: { bottom: { style: 'shorts' } }, paint: 'bottom', colors: ['#1f2a3a', '#e9e4d8', '#8a2f2b', '#d2a13c', '#59683a', '#3e6ea0', '#6d4a7c', '#1c1a19'] },
    { id: 'flat-cap', name: { tr: 'Kasket', en: 'Flat cap' }, price: 600, icon: 'flat-cap', look: { hat: { style: 'flat-cap' } }, paint: 'hat', colors: ['#5b3d2a', '#3b3f46', '#59683a'] },
    { id: 'beanie', name: { tr: 'Bere', en: 'Beanie' }, price: 350, icon: 'beanie', look: { hat: { style: 'beanie' } }, paint: 'hat', colors: ['#1f2a3a', '#e9e4d8', '#8a2f2b', '#d2a13c', '#59683a', '#3e6ea0', '#6d4a7c', '#1c1a19'] },
    { id: 'no-hat', name: { tr: 'Şapkasız', en: 'No hat' }, price: 0, icon: 'no-hat', look: { hat: { style: 'none', color: '#1c1a19' } } },
  ],
  interior: 'clothes-shop',
  blip: 'clothes',
} satisfies ShopType;
