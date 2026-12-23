import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'repair-garage',
  name: { tr: 'Oto tamirhane', en: 'Repair garage' },
  poiTypes: [
    'shop.car_repair', 'shop.tyres', 'shop.car_parts', 'shop.motorcycle_repair', 'shop.car_services', 'amenity.car_wash', 'amenity.vehicle_inspection',
  ],
  names: [
    'Oto Tamir Recai Usta', 'Kaportacı Nizam', 'Balans Ayarı', 'Rot Başı', 'Motorcu Celal Usta', 'Lastikçi Seyit', 'Sanayi Köşesi', 'Oto Elektrik Fuat',
    'Yağ Lekesi', 'Yolda Kaldım', 'Kaportacı Zekeriya Usta', 'Buji', 'Amortisör', 'Motorcu Hayri Usta', 'Rektifiye', 'Egzozcu Bilal', 'Somun Anahtarı',
    'Lastikçi Mümtaz', 'Kriko', 'Oto Tamir Şevki Usta', 'Triger Kayışı', 'Bu Ses Nereden', 'Debriyaj', 'Kaportacı Agah', 'On Üç Anahtar',
    'Oto Tamir İdris Usta', 'Çırak Aranıyor',
  ],
  sign: { background: '#1b2a4a', color: '#ffb400', font: 'display' },
  opens: 8,
  closes: 20,
  keeper: 'worker',
  craft: true,
  trade: 'garage',
  greeting: { tr: 'Bu ses nereden geliyor? Aç kaputu.', en: 'Where is that noise coming from? Open the bonnet.' },
  greetings: [
    { tr: 'Kim yaptı bunu sana? Bozmuşlar abi.', en: 'Who did this to you? They ruined it.' },
    { tr: 'Akşama hazır. Hangi akşam, onu sorma.', en: 'Ready by the evening. Do not ask which one.' },
  ],
  thanks: [
    { tr: 'Bir daha o kasise öyle girme.', en: 'Do not take that speed bump like that again.' },
  ],
  stock: [
    { item: 'tea', price: 30 }, { item: 'water', price: 15 },
  ],
  blip: 'garage',
} satisfies ShopType;
