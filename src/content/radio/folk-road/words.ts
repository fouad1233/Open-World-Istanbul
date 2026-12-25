import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['turna', 'pınar', 'yayla', 'gurbet', 'sıla', 'ayva', 'nar', 'keklik', 'yol', 'harman', 'çeşme', 'gelin', 'çoban', 'kervan', 'duman', 'gül', 'selvi', 'ekin', 'yazma', 'mendil'],
  places: ['yayla', 'köy', 'bağ', 'pınar', 'Erciyes', 'Kızılırmak', 'harman yeri', 'Toros', 'ova', 'değirmen'],
  adjectives: ['al', 'yeşil', 'ince', 'yüce', 'sarı', 'garip', 'telli', 'çifte', 'uzun', 'karlı', 'mor'],
  phrases: ['Yol Ver Dağlar', 'Sunam Gelmedi', 'Aman Haydar', 'Telli Turnam Nereden', 'Evlerinin Önü Kavak', 'Kaşların Arasında', 'Mendilim Sende Kalsın', 'Su Başında Üç Güzel', 'Gelin Alma Halayı', 'Koyun Gelir Yata Yata', 'Bizim Oranın Yazı', 'Heybemde Sıla'],
  artists: {
    first: ['Âşık Veli', 'Hıdır', 'Emine', 'Sultan', 'Dursun Ali', 'Gülsüm', 'Haydar', 'Seyfi', 'Fadime', 'Rıza'],
    last: ['Pınarbaşı', 'Kırşehirli', 'Yaylagül', 'Sazıbozuk', 'Telvereli', 'Ekincioğlu', 'Kavalcı', 'Yozgatlı', 'Harmandalı'],
    groups: ['Köy Odası Sazları', 'Üç Telli Kardeşler', 'Çeşme Başı Ekibi', 'Davulcu Sami ve Zurnacıları', 'Turnalar Topluluğu'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Çeşme, 98 nokta 3. Suyu soğuk, sazı sıcak.', en: 'Radio Fountain, 98 point 3. Cold water, warm saz.' },
  { tr: 'Yol uzun, türkü bol. Radyo Çeşme.', en: 'The road is long, the songs are many. Radio Fountain.' },
  { tr: 'Gurbette kulağın, köyde yüreğin. 98 nokta 3.', en: 'Your ear abroad, your heart in the village. 98 point 3.' },
  { tr: 'Üç tel, bin söz. Radyo Çeşme.', en: 'Three strings, a thousand words. Radio Fountain.' },
];

export const links: readonly LocalText[] = [
  { tr: '{artist} çaldı söyledi: “{title}”. Eline diline sağlık. Ardından {nextArtist} geliyor.', en: '{artist} played and sang “{title}”. Bless those hands and that voice. {nextArtist} follows.' },
  { tr: 'Ben Hıdır Emmi. Tezeneyi ararken koltuğun altında 1998 yılını buldum. Sırada “{nextTitle}”.', en: 'Uncle Hıdır here. Looking for my plectrum, I found 1998 under the sofa. Next, “{nextTitle}”.' },
  { tr: 'Yeğenim “emmi bunun elektronik hâli yok mu” dedi. Var yeğenim: prizi çek, saz çalıyor. {nextArtist}!', en: 'My nephew asked for an electronic version. Unplug everything, nephew: the saz still plays. {nextArtist}!' },
  { tr: 'Halay başı mendili unutmuş, peçeteyle idare ediyor. Geliyor: “{nextTitle}”.', en: 'The leader of the line forgot his handkerchief and is waving a napkin. Here is “{nextTitle}”.' },
  { tr: 'Metrobüste halay çekilmez diyenler denemedi. {nextArtist} söylüyor.', en: 'Those who say you cannot line-dance on the Metrobus never tried. {nextArtist} sings.' },
  { tr: 'Sazın teli koptu, çay molası veremiyoruz, semaver de bozuk. “{nextTitle}”.', en: 'A string broke and the samovar is out, so no tea break. “{nextTitle}”.' },
];
