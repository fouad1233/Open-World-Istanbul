import type { LocalText } from '@contracts';

/** Names of the throws, high die first. Half Persian, half Turkish, all shouted. */
const THROWS: Record<string, string> = {
  '66': 'Düşeş', '55': 'Dübeş', '44': 'Dört cihar', '33': 'Düse', '22': 'Dubara', '11': 'Hepyek',
  '65': 'Şeş beş', '64': 'Şeş cihar', '63': 'Şeşü se', '62': 'Şeşü dü', '61': 'Şeş yek', '54': 'Cihar-ü penc', '53': 'Pencü se', '52': 'Pencü dü',
  '51': 'Pencü yek', '43': 'Cihar-ü se', '42': 'Cihar-ü dü', '41': 'Cihar-ı yek', '32': 'Seba-i dü', '31': 'Se yek', '21': 'İki bir',
};

export function throwName(a: number, b: number): string {
  return THROWS[`${Math.max(a, b)}${Math.min(a, b)}`]!;
}

export const HIT_YOU: readonly LocalText[] = [
  { tr: 'Kırdım, kusura bakma!', en: 'Got you. Nothing personal!' },
  { tr: 'O pul orada tek başına üşüyordu.', en: 'That piece looked cold out there on its own.' },
  { tr: 'Açık bırakırsan alırım abi.', en: 'Leave it open and I take it.' },
  { tr: 'Bir çay da benden, acını alır.', en: 'Have a tea on me, it eases the pain.' },
];
export const HIT_ME: readonly LocalText[] = [
  { tr: 'Vay, bunu da mı yapacaktın bana!', en: 'Oh, you would do that to me?' },
  { tr: 'Zar tutuyorsun sen, belli.', en: 'You are holding the dice, I can tell.' },
  { tr: 'Tamam, o pulu zaten sevmezdim.', en: 'Fine, I never liked that piece.' },
];
export const STUCK: readonly LocalText[] = [
  { tr: 'Gele! Bekle bakalım.', en: 'No move! You wait.' },
  { tr: 'Kapı duvar. Gele attın.', en: 'Doors shut. You rolled a dud.' },
];
export const MY_STUCK: readonly LocalText[] = [
  { tr: 'Gele attım, olur mu öyle şey!', en: 'No move for me? Unbelievable!' },
  { tr: 'Bu zarlar küs bana.', en: 'These dice are not speaking to me.' },
];
export const GOOD_THROW: readonly LocalText[] = [
  { tr: 'Oh, yağ gibi!', en: 'Oh, smooth as butter!' },
  { tr: 'Zar dediğin böyle gelir.', en: 'Now that is how dice should fall.' },
  { tr: 'Çaycı, gördün mü? Yaz bir kenara!', en: 'Tea man, did you see that? Write it down!' },
];
export const WON: readonly LocalText[] = [
  { tr: 'Koltuğunun altına al tahtayı, evde çalışırsın.', en: 'Tuck the board under your arm and practise at home.' },
  { tr: 'Üzülme, bende otuz sene var.', en: 'Don’t worry, I have thirty years on you.' },
];
export const LOST: readonly LocalText[] = [
  { tr: 'Ustanı geçtin, helal olsun!', en: 'You have beaten the master. Well played!' },
  { tr: 'Zarın bugün pek kibardı, bir daha oynayalım.', en: 'Your dice were very polite today. Again?' },
];
