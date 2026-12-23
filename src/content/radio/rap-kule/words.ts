import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['sokak', 'mahalle', 'kira', 'akbil', 'kule', 'simit', 'dolmuş', 'fatura', 'yokuş', 'hayal', 'mevzu', 'nöbet', 'bakkal', 'duvar', 'çay'],
  places: ['Kuledibi', 'yokuş', 'mahalle', 'durak', 'arka sokak', 'Tophane', 'çatı', 'köşe', 'alt geçit'],
  adjectives: ['ağır', 'sert', 'yorgun', 'eski', 'net', 'gizli', 'son', 'kayıp', 'dik'],
  phrases: ['Kira Zamanı', 'Yokuş Yukarı', 'Akbil Yetersiz', 'Mevzu Derin', 'Bakkala Yaz', 'Asansör Bozuk', 'Anam Aradı', 'Zam Geldi Yine', 'Kule Bizim', 'Dolmuşta Kaldım'],
  artists: {
    first: ['MC', 'Küçük', 'Koca', 'Deli', 'Kara', 'Usta', 'Çırak'],
    last: ['Yokuş', 'Fatura', 'Kafiye', 'Nefessiz', 'Kuledibi', 'Merdiven', 'Tayfa'],
    groups: ['Yedi Kat Yokuş', 'Akbil Çetesi', 'Kafiye Esnafı', 'Kiracılar', 'Bodrumsuz Çatı', '34 Nefes'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Kule FM, 93 nokta 6. Yukarıdan bakıyoruz, aşağıdan konuşuyoruz.', en: 'Kule FM, 93 point 6. Looking from above, talking from below.' },
  { tr: 'Asansör yok, mazeret yok. Kule FM!', en: 'No lift, no excuses. Kule FM!' },
  { tr: 'Bas yüksek, kira daha yüksek. Kule FM.', en: 'The bass is high, the rent is higher. Kule FM.' },
  { tr: 'İki yüz basamak, sıfır nefes, bol kafiye. Kule FM.', en: 'Two hundred steps, no breath, plenty of rhymes. Kule FM.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Yo! Ben MC Asansörsüz. {artist} geçti mahalleden, sırada {nextArtist}.', en: 'Yo! MC Asansörsüz here. {artist} just passed through the block, next is {nextArtist}.' },
  { tr: '“{title}”… Abi bu nakaratı bakkal bile ezberlemiş. Veresiye defterine yazdırdık.', en: '“{title}”… even the grocer knows that hook. We put it on the tab.' },
  { tr: 'Anneler dikkat: çocuk “ben rapçi olacağım” dediyse panik yok, önce odasını toplasın. Geliyor “{nextTitle}”.', en: 'Mums: if your kid says he will be a rapper, stay calm, make him tidy his room first. Here comes “{nextTitle}”.' },
  { tr: 'Stüdyo altıncı katta, ben hâlâ nefesleniyorum. Sen dinle: {nextArtist}.', en: 'The studio is on the sixth floor and I am still out of breath. You just listen: {nextArtist}.' },
  { tr: 'Diss atmak serbest, ama çay parasını ödemeden gitmek yasak. {artist}, duydun mu?', en: 'Diss tracks are allowed, leaving without paying for your tea is not. Hear that, {artist}?' },
  { tr: 'Tophane’den selam var, Kasımpaşa’dan cevap var, bizden de “{nextTitle}” var.', en: 'A shout from Tophane, an answer from Kasımpaşa, and from us: “{nextTitle}”.' },
];
