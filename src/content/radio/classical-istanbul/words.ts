import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['mehtap', 'gül', 'bülbül', 'hicran', 'seher', 'nağme', 'sevda', 'bahar', 'hazan', 'gönül', 'şebnem', 'rüya', 'firkat', 'erguvan', 'sandal', 'lale', 'vuslat', 'akşam', 'leylak', 'kadeh'],
  places: ['Göksu', 'Kalamış', 'Çamlıca', 'Emirgân', 'sahil', 'korusu', 'Boğaz', 'Kanlıca', 'bahçe', 'yalı'],
  adjectives: ['nazlı', 'solgun', 'mahzun', 'gümüş', 'sessiz', 'eski', 'ince', 'mestane', 'dilber', 'sırlı'],
  phrases: ['Bir Nigâh Eyle', 'Gönül Yine Sende', 'Mehtapta Kürek Sesi', 'Sensiz Geçen Bahar', 'Erguvan Vakti', 'Yine Akşam Oldu', 'Unutma Beni Ey Peri', 'Küçüksu’da Bir Seher', 'Ah O Eski Günler', 'Kapıda Kaldı Gözlerim'],
  artists: {
    first: ['Neyzen', 'Tanburi', 'Kanuni', 'Udi', 'Hanende', 'Kemençevi', 'Hafız', 'Bestekâr'],
    last: ['Sadık Bey', 'Rauf Efendi', 'Mihriban Hanım', 'Şefik Bey', 'Nevres Efendi', 'Lütfiye Hanım', 'Münir Dede', 'Suphi Bey', 'Şevkiye Hanım'],
    groups: ['Dersaadet Fasıl Heyeti', 'Kanlıca Musiki Cemiyeti', 'Çamlıca İncesaz Takımı', 'Üsküdar Meşk Halkası', 'Perşembe Akşamı Sazendeleri'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Dersaadet, 88 nokta 2. Acelesi olan başka kapıya.', en: 'Radio Dersaadet, 88 point 2. Those in a hurry, try next door.' },
  { tr: 'Usul ile, edep ile. Radyo Dersaadet.', en: 'With measure and with manners. Radio Dersaadet.' },
  { tr: 'Mehtap bizden, sandal sizden. 88 nokta 2.', en: 'We provide the moonlight, you bring the boat. 88 point 2.' },
  { tr: 'Radyo Dersaadet: bir peşrev, bir nefes, bir de çay.', en: 'Radio Dersaadet: a prelude, a breath, and a tea.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Efendim, {artist} icrasıyla “{title}” dinlediniz. Şimdi huzurlarınızda {nextArtist}.', en: 'You have been listening to “{title}”, performed by {artist}. And now, may I present {nextArtist}.' },
  { tr: 'Ben Nezih. Bu eserin usulü ağırdır; trafikte dinleyene ayrıca sabır dilerim. “{nextTitle}”.', en: 'Nezih speaking. This piece moves slowly; to those in traffic, extra patience. “{nextTitle}”.' },
  { tr: 'Bir hanımefendi aramış, “Hızlandıramaz mısınız?” buyurmuş. Hanımefendi, peşrev vapur değildir. Sırada {nextArtist}.', en: 'A lady rang to ask if we could speed up. Madam, a peşrev is not a ferry. Next, {nextArtist}.' },
  { tr: 'Stüdyo kedisi kanunun üzerinde uyuyakalmış; usulca kaldırıyoruz. Arkasından “{nextTitle}”.', en: 'The studio cat fell asleep on the kanun; we are lifting it gently. Then, “{nextTitle}”.' },
  { tr: 'Korna çalmayınız efendim, makamı bozuyorsunuz. {nextArtist} geliyor.', en: 'Kindly do not sound your horn, sir, you are spoiling the makam. Here is {nextArtist}.' },
  { tr: 'Dedem “iyi musiki çayı soğutur” derdi. Bardağınızı kontrol ediniz. “{nextTitle}”.', en: 'My grandfather said good music lets your tea go cold. Please check your glass. “{nextTitle}”.' },
];
