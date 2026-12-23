import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'hotel',
  name: { tr: 'Otel', en: 'Hotel' },
  poiTypes: ['tourism.hotel', 'tourism.guest_house', 'tourism.hostel', 'tourism.motel', 'tourism.apartment'],
  names: [
    'Otel Yedi Tepe', 'Halice Bakan', 'Otel Leylek', 'Pansiyon Mercan', 'Erguvan Otel', 'Otel Son Vapur', 'Kule Manzara', 'Otel Kırlangıç',
    'Gümüş Anahtar', 'Otel Sardunya', 'Cumbalı Konak', 'Otel Poyraz', 'Beş Oda', 'Otel Mavi Panjur', 'Pansiyon Despina', 'Otel Gülhatmi', 'Avlulu Han',
    'Otel Kaptan Köşkü', 'Otel Yakamoz', 'Taş Merdiven', 'Otel Sahilhane', 'Terasta Kahvaltı', 'Otel Mimoza', 'Rüya Palas', 'Otel Asude', 'Ihlamur Konak',
    'Otel Turkuaz Kapı', 'Minyatür Otel', 'Otel Pembe Yalı',
  ],
  sign: { background: '#241a3a', color: '#f4d58a', font: 'serif' },
  opens: 0,
  closes: 24,
  keeper: 'office-worker',
  trade: 'hotel',
  greeting: { tr: 'Hoş geldiniz, rezervasyonunuz var mıydı?', en: 'Welcome, did you have a reservation?' },
  greetings: [
    { tr: 'Kahvaltı onda biter, manzara bitmez.', en: 'Breakfast ends at ten, the view never does.' },
    { tr: 'Asansör dar, bavul önce çıksın.', en: 'The lift is narrow, let the suitcase go first.' },
  ],
  thanks: [
    { tr: 'İyi istirahatler efendim.', en: 'Have a good rest.' },
  ],
  stock: [
    { item: 'tea', price: 40 }, { item: 'turkish-coffee', price: 140 }, { item: 'water', price: 25 }, { item: 'toast', price: 180 },
  ],
  interior: 'hotel-room',
  blip: 'home',
} satisfies ShopType;
