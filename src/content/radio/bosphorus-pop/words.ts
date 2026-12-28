/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Simit FM, 95 nokta 8. Çıtır çıtır pop!', en: 'Simit FM, 95 point 8. Pop with a crunch!' },
  { tr: 'İki kıta, tek frekans: Simit FM.', en: 'Two continents, one frequency: Simit FM.' },
  { tr: 'Trafik durur, Simit FM durmaz.', en: 'Traffic stops. Simit FM does not.' },
  { tr: 'Susamı bol, reklamı az. Simit FM!', en: 'Plenty of sesame, hardly any adverts. Simit FM!' },
];

export const links: readonly LocalText[] = [
  { tr: 'Az önce {artist} çaldı: “{title}”. Şimdi sesi açıyoruz!', en: 'That was {artist} with “{title}”. Now turn it up!' },
  { tr: 'Ben Pelin Susam. Köprü kilit, sahil yolu kilit, kalbim açık. Geliyor: “{nextTitle}”.', en: 'Pelin Susam here. The bridge is jammed, the coast road is jammed, my heart is open. Here comes “{nextTitle}”.' },
  { tr: 'Üsküdar’dan Ayşe Hanım soruyor: “Bunların sözleri nerede?” Sözler sizden Ayşe Hanım, müzik bizden. “{nextTitle}”!', en: 'Ayşe from Üsküdar asks where the words are. The words are up to you, Ayşe, the music is up to us. “{nextTitle}”!' },
  { tr: 'Camları indir, komşu araba da dinlesin. “{nextTitle}” başlıyor.', en: 'Roll the windows down and let the next car listen. This is “{nextTitle}”.' },
  { tr: 'Vapurda simidi martıya kaptırdım, yine de keyfim yerinde. Sırada {nextArtist}.', en: 'A seagull took my simit on the ferry and I am still in a good mood. Next, {nextArtist}.' },
  { tr: 'Hava 24 derece, çay 90 derece, sen kaç derecesin? Sırada “{nextTitle}” var.', en: 'Air 24 degrees, tea 90 degrees, and how hot are you? Next up: “{nextTitle}”.' },
];
