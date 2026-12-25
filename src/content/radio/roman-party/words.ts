import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['düğün', 'kına', 'gelin', 'damat', 'takı', 'klarnet', 'davul', 'kaynana', 'bilezik', 'halay', 'pilav', 'gerdan', 'mendil', 'sokak', 'konfeti'],
  places: ['mahalle', 'Sulukule', 'salon', 'avlu', 'Kuştepe', 'kapı', 'pist', 'kahve', 'bahçe'],
  adjectives: ['oynak', 'şen', 'kıvrak', 'deli', 'şakır şakır', 'altın', 'coşkun', 'fıkır fıkır', 'mor'],
  phrases: ['Takılar Bende', 'Kaynanam Oynuyor', 'Pist Bizim', 'Enişte Kalk Oyna', 'Pilav Bitmeden', 'Gerdan Kır', 'Bir Daha Çal Usta', 'Salon Kapanıyor', 'Damat Kaçtı', 'Halay Başı Benim'],
  artists: {
    first: ['Klarnetçi', 'Darbukacı', 'Kemancı', 'Davulcu', 'Sazende', 'Usta'],
    last: ['Şinasi', 'Kıvrakoğlu', 'Cümbüşlü', 'Nazım Efendi', 'Fırfır', 'Parmaksız Hızlı', 'Şakrak'],
    groups: ['Dokuz Sekizlik Takım', 'Altın Gerdan Orkestrası', 'Kuştepe Nefeslileri', 'Organizasyon Cümbüş', 'Damadın Arkadaşları', 'Üçüncü Kat Düğün Salonu Grubu'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Dokuz Sekiz FM, 97 nokta 9. Düğün bizde bitmez!', en: 'Dokuz Sekiz FM, 97 point 9. The wedding never ends here!' },
  { tr: 'Oturmaya mı geldin? Kalk! Dokuz Sekiz FM.', en: 'Did you come to sit down? Get up! Dokuz Sekiz FM.' },
  { tr: 'Takıyı tak, gerdanı kır: Dokuz Sekiz FM.', en: 'Pin on the gold, shake those shoulders: Dokuz Sekiz FM.' },
  { tr: 'Komşu şikâyet etmez, o da oynuyor. 97 nokta 9.', en: 'The neighbour will not complain, he is dancing too. 97 point 9.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Ben Takıcı Necati! {artist} çaldı, salon yıkıldı. Damadın amcasından yarım altın geldi, alkış!', en: 'Takıcı Necati here! {artist} brought the house down. Half a gold coin from the groom’s uncle, applause!' },
  { tr: '“{title}” bitti, halay bitmedi. Halayın başı Üsküdar’da, sonu daha köprüyü geçemedi.', en: '“{title}” is over, the halay is not. Its head is in Üsküdar, its tail has not crossed the bridge yet.' },
  { tr: 'Anons: 34 plakalı gelin arabasının önünü kesen çocuklara zarf verilsin. Sırada {nextArtist}!', en: 'Announcement: envelopes for the kids blocking the bridal car, please. Next: {nextArtist}!' },
  { tr: 'Kaynana piste indi, geri çekilin. Onun için geliyor: “{nextTitle}”.', en: 'The mother-in-law has hit the floor, stand back. For her: “{nextTitle}”.' },
  { tr: 'Klarnetçinin nefesi yetiyor, bizim dizler yetmiyor. Yine de {nextArtist}!', en: 'The clarinettist still has breath, our knees do not. Still, here is {nextArtist}!' },
  { tr: 'Beşibirlik takan teyzeye bu parça armağan: “{nextTitle}”. Darısı diğer teyzelerin başına.', en: 'For the auntie who pinned on five gold coins: “{nextTitle}”. May the other aunties follow.' },
];
