import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'meyhane',
  name: { tr: 'Meyhane', en: 'Meyhane' },
  poiTypes: ['amenity.bar', 'amenity.pub', 'amenity.nightclub', 'amenity.biergarten'],
  names: [
    'Çiçekli Meyhane', 'Akşamcı', 'Aslan Sütü', 'Yengeç Meyhanesi', 'Son Kadeh', 'Madam Eleni', 'Asmalı Avlu', 'Dem Meyhane', 'Fasıl', 'Meyhaneci Artin',
    'İki Tek', 'Rakı Balık Ayvaz', 'Agop’un Komşusu', 'Beyaz Leblebi', 'Sardunya', 'Gramofon', 'Çilingir Sofrası', 'Kalender', 'Ud ve Kanun', 'Cumartesi',
    'Buzlu Badem', 'Meyhaneci Vasil', 'Şerefe', 'Hicaz', 'Sokak Lambası', 'Nihavent', 'Barba Niko', 'Yarım Kalan Şarkı',
  ],
  sign: { background: '#4a1230', color: '#ffd9a0', font: 'neon' },
  opens: 16,
  closes: 3,
  keeper: 'waiter',
  greeting: { tr: 'Hoş geldin, masan hazır, buzun da.', en: 'Welcome, your table is ready and so is the ice.' },
  greetings: [
    { tr: 'Mezeyi tepsiden seç, gerisini bana bırak.', en: 'Pick the starters from the tray, leave the rest to me.' },
    { tr: 'Bu akşam fasıl var, erken kalkmak yok.', en: 'Live music tonight, nobody leaves early.' },
  ],
  thanks: [
    { tr: 'Şerefe! Yavaş yavaş, gece uzun.', en: 'Cheers! Slowly, the night is long.' },
  ],
  stock: [
    { item: 'raki', price: 380 }, { item: 'beer', price: 190 }, { item: 'white-cheese', price: 180 }, { item: 'fried-mussels', price: 250 },
    { item: 'fried-fish', price: 280 }, { item: 'leblebi', price: 70 }, { item: 'salgam', price: 50 }, { item: 'mineral-water', price: 30 },
  ],
  goods: [
    { id: 'raki', name: { tr: 'Kadeh rakı', en: 'Glass of rakı' }, icon: 'salgam', kind: 'drink', price: 380, prop: 'water-glass', effect: { health: 3, stamina: -0.1 }, about: { tr: 'Suyunu sen koy, muhabbeti biz.', en: 'You add the water, we add the talk.' } },
    { id: 'beer', name: { tr: 'Bardak bira', en: 'Glass of beer' }, icon: 'lemonade', kind: 'drink', price: 190, prop: 'water-glass', effect: { hunger: -0.04, stamina: -0.04 }, about: { tr: 'Köpüğü iki parmak.', en: 'Two fingers of foam.' } },
  ],
  drawings,
  interior: 'meyhane',
  outdoorSeats: true,
  table: 'cafe-set-4',
  blip: 'food',
} satisfies ShopType;
