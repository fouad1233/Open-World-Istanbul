import type { ShopType } from '@contracts';
import '@contracts/ext/shops.ts';

export default {
  id: 'hardware',
  name: { tr: 'Züccaciye ve nalbur', en: 'Household and hardware' },
  poiTypes: [
    'shop.houseware', 'shop.hardware', 'shop.doityourself', 'shop.kitchen', 'shop.household_items_shop', 'shop.household_linen', 'shop.home_goods',
    'shop.home_good_store', 'shop.variety_store', 'shop.electrical', 'shop.electrics', 'shop.umbrella', 'shop.lighting', 'shop.paint', 'shop.trade',
    'shop.pet', 'shop.animal_food', 'shop.water_filter', 'shop.cleaning_supplies', 'shop.building_materials', 'shop.yapi_malzemeleri', 'shop.locksmith', 'shop.key_cutter', 'shop.keys_shop', 'craft.key_cutter', 'craft.locksmith',
  ],
  names: [
    'Nalbur Seyfi', 'Vida Somun', 'Her Şey Var', 'Züccaciye Nurten', 'Çekiç Çivi', 'Nalbur Cavit', 'Bin Çeşit', 'Tencere Kapak', 'Nalbur Tekin Usta',
    'Hırdavatçı İzzet', 'İnce Belli Bardak', 'Süpürge', 'Nalbur Halit', 'Çeyizci Melahat', 'Pense', 'Dübel', 'Nalbur Garo', 'Bardak Tabak', 'Boya Badana',
    'Tava', 'Hırdavatçı Ömer', 'Ampul', 'Elek ve Oklava', 'Nalbur Vedat', 'Kapı Kolu', 'Mandal', 'Yarım Metre', 'Ne Ararsan',
  ],
  sign: { background: '#d1580f', color: '#ffffff', font: 'sans' },
  opens: 8.5,
  closes: 20.5,
  keeper: 'shopkeeper',
  greeting: { tr: 'Buyur, kaç milim olacak?', en: 'Yes? How many millimetres?' },
  greetings: [
    { tr: 'Yağmur geliyor, şemsiye iki yüz elli… yok üç yüz.', en: 'Rain is coming, umbrellas two fifty… no, three hundred.' },
    { tr: 'Aradığın burada, bulana kadar bekle.', en: 'What you want is here, wait until I find it.' },
  ],
  thanks: [
    { tr: 'Olmazsa getir, değiştiririz.', en: 'If it does not fit, bring it back.' },
  ],
  stock: [
    { item: 'umbrella', price: 300 }, { item: 'broom', price: 180 }, { item: 'flashlight', price: 450 }, { item: 'copper-pot', price: 750 },
    { item: 'cat-food', price: 60 }, { item: 'cologne', price: 160 },
  ],
  blip: 'shop',
} satisfies ShopType;
