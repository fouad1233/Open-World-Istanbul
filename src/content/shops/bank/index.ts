import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'bank',
  name: { tr: 'Banka', en: 'Bank' },
  poiTypes: ['amenity.bank', 'amenity.atm', 'amenity.bureau_de_change', 'amenity.money_transfer', 'amenity.payment_centre'],
  names: [
    'Boğaziçi Tasarruf', 'Yedi Tepe Bankası', 'Marmara Birikim', 'Haliç Kredi', 'Emanet Bankası', 'İki Yaka Bankası', 'Kumbara', 'Rumeli Bankası',
    'Galata Sandığı', 'Damla Birikim', 'Anadolu Kasası', 'Bakır Kuruş', 'Lira Sandığı', 'Pusula Bank', 'Çınar Bank', 'Kuruş Kuruş', 'Vefa Sandığı',
    'Yakamoz Bank', 'Köprü Bankası', 'Dönüşüm Bank', 'Altın Kumbara', 'Fener Bankası', 'Ortak Sandık', 'Kervan Bank', 'Bozuk Para', 'Mahalle Bankası',
  ],
  sign: { background: '#0a2f5c', color: '#ffffff', font: 'sans' },
  opens: 9,
  closes: 17,
  keeper: 'office-worker',
  trade: 'bank',
  greeting: { tr: 'Sıra numaranızı alın. Numaranız: 247.', en: 'Please take a number. Yours is 247.' },
  greetings: [
    { tr: 'Hoş geldiniz, birikim mi, çekim mi?', en: 'Welcome, saving or withdrawing?' },
    { tr: 'Şifrenizi kimseye söylemeyin. Bana da.', en: 'Never tell anyone your PIN. Not even me.' },
  ],
  thanks: [
    { tr: 'Bizi tercih ettiğiniz için teşekkürler.', en: 'Thank you for choosing us.' },
  ],
  stock: [],
  blip: 'shop',
} satisfies ShopType;
