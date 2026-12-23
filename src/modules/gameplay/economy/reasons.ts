import type { LocalText } from '@contracts';

const EXACT: Readonly<Record<string, LocalText>> = {
  'fare:taxi': { tr: 'Taksi', en: 'Taxi' },
  'fare:dolmus': { tr: 'Dolmuş', en: 'Dolmuş' },
  'fare:ferry': { tr: 'Vapur', en: 'Ferry' },
  'fare:tram': { tr: 'Tramvay', en: 'Tram' },
  'fare:metro': { tr: 'Metro', en: 'Metro' },
  'job:taxi': { tr: 'Taksicilik', en: 'Taxi driving' },
  'job:courier': { tr: 'Kuryelik', en: 'Courier work' },
  'fine:litter': { tr: 'Çevre cezası', en: 'Littering fine' },
  'fine:traffic': { tr: 'Trafik cezası', en: 'Traffic fine' },
  'service:fuel': { tr: 'Benzin', en: 'Fuel' },
  'service:hospital': { tr: 'Hastane masrafı', en: 'Hospital bill' },
  'service:barber': { tr: 'Berber', en: 'Barber' },
  'pickup:money': { tr: 'Yerde buldun', en: 'Found on the street' },
};

/** The word before the colon: enough for movements nobody has named. */
const GROUPS: Readonly<Record<string, LocalText>> = {
  buy: { tr: 'Alışveriş', en: 'Shopping' },
  shop: { tr: 'Alışveriş', en: 'Shopping' },
  sell: { tr: 'Satış', en: 'Sale' },
  fare: { tr: 'Yol parası', en: 'Fare' },
  job: { tr: 'İş', en: 'Work' },
  mission: { tr: 'Görev', en: 'Mission' },
  fine: { tr: 'Ceza', en: 'Fine' },
  service: { tr: 'Hizmet', en: 'Service' },
  vehicle: { tr: 'Araç', en: 'Vehicle' },
  car: { tr: 'Araba', en: 'Car' },
  weapon: { tr: 'Silah', en: 'Weapon' },
  clothes: { tr: 'Giyim', en: 'Clothes' },
  home: { tr: 'Ev', en: 'Home' },
  atm: { tr: 'Bankamatik', en: 'Cash machine' },
  pickup: { tr: 'Buluntu', en: 'Found' },
  cheat: { tr: 'Hile', en: 'Cheat' },
};

const OTHER: LocalText = { tr: 'Diğer', en: 'Other' };

/** `itemName` answers for `buy:<item>` and `sell:<item>`. */
export function reasonText(reason: string, itemName: (id: string) => LocalText | undefined): LocalText {
  const [group = '', detail = ''] = reason.split(':');
  return EXACT[reason] ?? itemName(detail || group) ?? GROUPS[group] ?? OTHER;
}
