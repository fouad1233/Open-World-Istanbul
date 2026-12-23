import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'lokum-shop',
  name: { tr: 'Lokumcu ve şekerci', en: 'Turkish delight shop' },
  poiTypes: ['shop.confectionery', 'shop.candy', 'shop.chocolate', 'craft.confectionery'],
  names: [
    'Güllü Lokum', 'Şekerci Cevdet', 'Çifte Kavrulmuş Lokum', 'Lokumcu Baba', 'Sakızlı', 'Şekerci Münir Efendi', 'Akide', 'Horoz Şekeri', 'Lokum Konağı',
    'Fıstıklı Lokum', 'Şekerci Nazmi', 'Badem Ezmesi', 'Nar Lokumu', 'Tatlı Hatıra', 'Lokumcu Şefik', 'Gül Yaprağı', 'Şekerci Dilber Hanım', 'Kutu Kutu',
    'Bayram Şekeri', 'Hindistan Cevizli', 'Şekerci Ethem', 'Pudralı', 'Lokumcu İshak', 'Bergamot', 'Şeker Bayramı', 'Kaymaklı Lokum',
  ],
  sign: { background: '#7b1e4b', color: '#ffe5c4', font: 'serif' },
  opens: 9,
  closes: 21,
  keeper: 'shopkeeper',
  craft: true,
  greeting: { tr: 'Buyurun, tadına bakmadan almak yok!', en: 'Come in, nobody buys without tasting!' },
  greetings: [
    { tr: 'Güllü, fıstıklı, narlı… Hangisi?', en: 'Rose, pistachio, pomegranate… which one?' },
    { tr: 'Hediyelik mi, yolda biter mi?', en: 'A gift, or will it be gone on the way?' },
  ],
  thanks: [
    { tr: 'Ağzınızın tadı hiç bozulmasın.', en: 'May your mouth always stay sweet.' },
  ],
  stock: [
    { item: 'lokum', price: 90 }, { item: 'lokum-box', price: 450 }, { item: 'chestnut-candy', price: 180 }, { item: 'macun', price: 50 },
    { item: 'chocolate', price: 75 }, { item: 'cotton-candy', price: 60 }, { item: 'hazelnuts', price: 160 },
  ],
  haggle: 0.15,
  blip: 'shop',
} satisfies ShopType;
