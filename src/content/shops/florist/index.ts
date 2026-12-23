import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';
import drawings from './icons.ts';

export default {
  id: 'florist',
  name: { tr: 'Çiçekçi', en: 'Florist' },
  poiTypes: ['shop.florist', 'shop.garden_centre'],
  stall: { props: ['stall-flowers'], near: { 'railway.subway_entrance': 0.05, 'tourism.attraction': 0.06, 'amenity.hospital': 0.12, 'amenity.marketplace': 0.3 } },
  names: [
    'Çiçekçi Gülizar', 'Papatya', 'Kır Çiçeği', 'Buket', 'Çiçekçi Sultan Abla', 'Mor Menekşe', 'Açelya', 'Gonca', 'Çiçekçi Cafer', 'Sümbül',
    'Nergis Zamanı', 'Mimoza', 'Çiçekçi Pembe', 'Ortanca', 'Dalından Koptu', 'Fesleğen', 'Çiçekçi Bahriye', 'Kuru Dal', 'Yasemin', 'Çiğdem Çiçekçilik',
    'Saksı', 'Kardelen', 'Çiçekçi Nazmiye', 'Seviyor Sevmiyor', 'Erguvan', 'Begonvil',
  ],
  sign: { background: '#a02664', color: '#fff0f6', font: 'display' },
  opens: 8,
  closes: 22,
  keeper: 'shopkeeper',
  greeting: { tr: 'Gel yakışıklı, yengeye bir gül!', en: 'Come on, handsome, a rose for the lady!' },
  greetings: [
    { tr: 'Taze bunlar, sabah geldi mezattan.', en: 'Fresh ones, from this morning’s auction.' },
    { tr: 'Kime alıyorsun? Söyle, ona göre bağlayayım.', en: 'Who is it for? Tell me and I tie it accordingly.' },
  ],
  thanks: [
    { tr: 'Gönlünden kopan bereketimiz olsun.', en: 'May it bring us both luck.' },
  ],
  stock: [
    { item: 'rose', price: 100 }, { item: 'tulips', price: 350 }, { item: 'daisies', price: 180 }, { item: 'mimosa', price: 240 },
  ],
  goods: [
    { id: 'daisies', name: { tr: 'Papatya demeti', en: 'Bunch of daisies' }, icon: 'tulips', kind: 'gift', price: 180, prop: 'bouquet', about: { tr: 'Seviyor, sevmiyor, seviyor.', en: 'Loves me, loves me not, loves me.' } },
    { id: 'mimosa', name: { tr: 'Ada mimozası', en: 'Mimosa from the islands' }, icon: 'tulips', kind: 'gift', price: 240, prop: 'bouquet', about: { tr: 'Büyükada’dan, şubat vapuruyla.', en: 'From Büyükada, on the February ferry.' } },
  ],
  drawings,
  haggle: 0.25,
  blip: 'shop',
} satisfies ShopType;
