import type { CharacterLook, LocalText } from '@contracts';

/** Remarks about what the player wears. The city sees everything. */
const REMARKS: ReadonlyArray<{ tr: string; en: string; fits(l: CharacterLook, m: { month: number; rain: number; hour: number }): boolean }> = [
  { tr: 'Bu sıcakta palto mu, evladım?', en: 'A coat in this heat, son?', fits: (l, m) => l.top.style === 'coat' && m.month > 5 && m.month < 10 },
  { tr: 'Üşümüyor musun sen öyle?', en: 'Aren’t you cold like that?', fits: (l, m) => (l.top.style === 'tshirt' || l.bottom.style === 'shorts') && (m.month < 4 || m.month > 10) },
  { tr: 'Şapkan pek yakışmış.', en: 'That hat suits you.', fits: (l) => !!l.hat && l.hat.style !== 'none' && l.hat.style !== 'fez' },
  { tr: 'Fesli birini görmeyeli çok olmuştu.', en: 'Haven’t seen anybody in a fez for ages.', fits: (l) => l.hat?.style === 'fez' },
  { tr: 'Takım elbise de tam oturmuş ha.', en: 'Now that is a suit that fits.', fits: (l) => l.top.style === 'suit' },
  { tr: 'Düğüne mi böyle, damat bey?', en: 'Off to a wedding, groom?', fits: (l) => l.top.style === 'suit' },
  { tr: 'O forma o tarafta giyilmez, benden söylemesi.', en: 'I wouldn’t wear that shirt around here.', fits: (l) => l.top.style === 'jersey' },
  { tr: 'Gözlükler havalıymış.', en: 'Cool glasses.', fits: (l) => l.glasses === true },
  { tr: 'Gece gece güneş gözlüğü mü?', en: 'Glasses at this hour of the night?', fits: (l, m) => l.glasses === true && (m.hour > 21 || m.hour < 5) },
  { tr: 'Usta, mutfak yanmasın?', en: 'Chef, isn’t something burning?', fits: (l) => l.hat?.style === 'chef' || l.top.style === 'apron' },
  { tr: 'Sakal gür maşallah, bakımı zor mu?', en: 'What a beard. Is it a lot of work?', fits: (l) => l.beard === 'full' },
  { tr: 'O renk herkese gitmez, sana gitmiş.', en: 'Not everyone can wear that colour. You can.', fits: (l) => parseInt(l.top.color.slice(1, 3), 16) > 170 && parseInt(l.top.color.slice(5, 7), 16) < 110 },
  { tr: 'Çanta ağır galiba, kolay gelsin.', en: 'Heavy bag, that. Take care.', fits: (l) => !!l.backpack },
  { tr: 'Islanmışsın sırılsıklam, gir şuraya.', en: 'You’re soaked, get under here.', fits: (_, m) => m.rain > 0.4 },
];

export const remarksOn = (look: CharacterLook, m: { month: number; rain: number; hour: number }): LocalText[] => REMARKS.filter((r) => r.fits(look, m)).map(({ tr, en }) => ({ tr, en }));
