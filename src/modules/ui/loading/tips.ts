import type { LocalText } from '@contracts';

/** The city and how life in it works: true on every device. */
const CITY: readonly LocalText[] = [
  { tr: 'Şehir bire bir ölçekte. İstiklal Caddesi’ni baştan sona yürümek yaklaşık yirmi dakika sürer.', en: 'The city is built at full scale. Walking İstiklal Avenue from end to end takes about twenty minutes.' },
  { tr: 'Boğaz’da iki akıntı vardır: üstteki Karadeniz’den Marmara’ya, alttaki ters yöne akar.', en: 'The Bosphorus has two currents: the upper one runs from the Black Sea to the Marmara, the lower one the other way.' },
  { tr: 'Radarın altındaki halka bir simit. Acıktıkça yenir. Bitmeden bir simitçi bul.', en: 'The ring below the radar is a simit. It gets eaten as you grow hungry. Find a street seller before it is gone.' },
  { tr: 'Galata Kulesi’ni 1348’de Cenevizliler yaptı.', en: 'The Genoese built the Galata Tower in 1348.' },
  { tr: 'Tünel 1875’te açıldı. Londra’nınkinden sonra dünyanın en eski ikinci yeraltı hattıdır.', en: 'The Tünel opened in 1875. Only London has an older underground line.' },
  { tr: 'Boğaz’ın en dar yeri iki hisarın arasıdır: yaklaşık 700 metre.', en: 'The Bosphorus is narrowest between the two fortresses: about 700 metres.' },
  { tr: 'Sağ üstte yıldız varsa polis peşinde. Gözden kaybol, birer birer sönerler.', en: 'Stars in the corner mean the police are after you. Stay out of sight and they go out one by one.' },
  { tr: 'Dolmuşta inmek için “müsait bir yerde” demek yeter.', en: 'To get off a dolmuş, just say “müsait bir yerde”: anywhere convenient.' },
  { tr: 'Yerebatan Sarnıcı’nın tavanını 336 sütun taşır.', en: 'The roof of the Basilica Cistern rests on 336 columns.' },
  { tr: 'Lodos estiğinde deniz kabarır, vapurlar kıyıda bekler.', en: 'When the lodos blows from the south the sea rises and the ferries stay at the pier.' },
  { tr: 'Her semtte saklı mavi boncuklar var. Yukarılara da bak.', en: 'Blue beads are hidden in every district. Look up, too.' },
  { tr: 'Erguvanlar nisanda Boğaz yamaçlarını pembeye boyar. Bu ekrandaki renk oradan geliyor.', en: 'In April the Judas trees turn the Bosphorus slopes pink. That is where the colour on this screen comes from.' },
  { tr: 'Ayasofya’nın yapımı altı yıldan kısa sürdü. 537’den beri ayakta.', en: 'The Hagia Sophia was built in less than six years. It has stood since 537.' },
  { tr: 'Kapalıçarşı’da altmıştan fazla sokak var. Kaybolmak ayıp değil.', en: 'The Grand Bazaar has more than sixty streets. Getting lost is no shame.' },
  { tr: 'Haliç denizdir: karaya yedi buçuk kilometre sokulur.', en: 'The Golden Horn is part of the sea, reaching seven and a half kilometres inland.' },
  { tr: 'Çöpünü kutuya at. Belediye fark eder.', en: 'Put your litter in the bin. The city notices.' },
];

/** Need keys or buttons, so nobody with a touch screen gets them. `{action}` becomes the key of the player. */
const KEYS: readonly LocalText[] = [
  { tr: '{interact}: Banka, çimene, çay bahçesine otur. Acelen yok.', en: '{interact}: Sit on a bench, on the grass, in a tea garden. There is no hurry.' },
  { tr: '{enter-exit}: Araca bin ya da in. Taksi, vapur, helikopter: hepsi olur.', en: '{enter-exit}: Get in or out. Taxi, ferry, helicopter: anything goes.' },
  { tr: '{map}: Haritayı aç, bir yere işaret koy, yol çizilsin.', en: '{map}: Open the map, set a mark, and the way is drawn for you.' },
  { tr: '{handbrake}: El freni. Cihangir’in virajlarında işe yarar.', en: '{handbrake}: Handbrake. Handy in the bends of Cihangir.' },
  { tr: '{radio-next}: Radyoda başka bir istasyon ara.', en: '{radio-next}: Look for another radio station.' },
  { tr: 'Hileler oynarken harf harf yazılır. Bulduklarını menüde görürsün.', en: 'Cheats are typed letter by letter while playing. The menu lists the ones you have found.' },
  { tr: '{camera}: Kamerayı değiştir. Vapurda en güzeli güverteden bakmak.', en: '{camera}: Change the camera. On a ferry the view from the deck is best.' },
  { tr: 'Tuşların hepsi menüden değiştirilebilir.', en: 'Every key can be changed in the menu.' },
];

const MIXED = CITY.flatMap((tip, i) => (KEYS[i] ? [tip, KEYS[i]] : [tip]));

/** One at a time under the map; `n` just counts on. */
export function tipFor(n: number, touch: boolean): LocalText {
  const tips = touch ? CITY : MIXED;
  return tips[n % tips.length]!;
}
