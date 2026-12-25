import type { LocalText } from '@contracts';

export const JOKES: readonly LocalText[] = [
  { tr: 'Temel vapura son anda atlamış, “Yetiştim!” demiş. Kaptan: “Kardeşim, biz iskeleye yanaşıyorduk.”', en: 'Temel leaps onto the ferry at the last second: “Made it!” The captain says: “Friend, we were just arriving.”' },
  { tr: 'Hocaya sormuşlar: “Ay mı faydalı, güneş mi?” “Ay,” demiş, “güneş gündüz çıkıyor, zaten aydınlık.”', en: 'They asked the Hodja: “Which is more useful, the moon or the sun?” “The moon. The sun only comes out by day, when it is light anyway.”' },
  { tr: 'İstanbul’da iki mesafe var: “beş dakika” ve “köprüyü geçince”.', en: 'There are two distances in Istanbul: “five minutes” and “once we’re over the bridge”.' },
  { tr: 'Bir martı bir martıya demiş ki: “Balık mı yesek?” Öbürü: “Yok, turist simidi hafif oluyor.”', en: 'One gull says to another: “Fish today?” The other: “No, tourist simit is lighter.”' },
  { tr: 'Taksiciye “Taksim’e gider misin?” dedim. “Giderim,” dedi, bastı gitti.', en: 'I asked the taxi driver: “Do you go to Taksim?” “I do,” he said, and drove off.' },
  { tr: 'Adam balıkçıya “Balık taze mi?” demiş. “Taze ne demek abi, daha yüzmeyi yeni öğrenmişti.”', en: 'A man asks the fishmonger: “Is it fresh?” “Fresh? It had only just learned to swim.”' },
  { tr: 'Dayım diyetteydi, çayı şekersiz içti. Baklavayı da çaya batırmadı, düşün.', en: 'My uncle is on a diet: tea without sugar. He didn’t even dip the baklava in it.' },
  { tr: 'Ev sahibi “Deniz manzaralı” dedi. Doğruymuş, duvarda takvim var.', en: 'The landlord said “sea view”. It’s true, there’s a calendar on the wall.' },
];

/** What people answer to “what is new”. `who` as in the line packs. */
export const STORIES: ReadonlyArray<LocalText & { who?: string }> = [
  { tr: 'Ne olsun, geçinip gidiyoruz. Sokağın kedisi doğurdu, beş yavru. Bütün mahalle dede oldu.', en: 'Not much, getting by. The street cat had five kittens. The whole neighbourhood is a grandparent now.' },
  { tr: 'Üst kat yine tadilatta. Üç yıldır banyo yapıyorlar, saray olsa biterdi.', en: 'The flat upstairs is renovating again. Three years for one bathroom, a palace would be finished by now.', who: 'local' },
  { tr: 'Ben kırk yıldır bu semtteyim. Şu köşede eskiden bozacı vardı, sesini duyunca kar yağacak derdik.', en: 'Forty years I’ve lived here. There was a boza seller on that corner; when we heard him we knew snow was coming.', who: 'elder' },
  { tr: 'Vizeler bitti, üç gün uyudum. Şimdi de parasızım.', en: 'Midterms are over, I slept for three days. Now I’m broke.', who: 'student' },
  { tr: 'Lodos olunca vapurlar durur, herkes birbirine küser. Dikkat et, bugün öyle bir hava var.', en: 'When the south wind blows the ferries stop and everyone falls out. Careful, it’s that kind of day.' },
  { tr: 'Galata’ya çıkarken nefesim kesildi ama değdi. İki yüz fotoğraf çektim, yüz doksanı martı.', en: 'The climb to Galata left me breathless, but it was worth it. Two hundred photos, a hundred and ninety of them gulls.', who: 'visitor' },
  { tr: 'İşler kesat. Bakan çok, alan yok. Ama çay her zaman var.', en: 'Business is slow. Many look, few buy. But there is always tea.', who: 'seller' },
  { tr: 'Büyük balık karşıya kaçtı diyorlar. Kırk yıldır karşıya kaçıyor o balık.', en: 'They say the big fish has gone over to the other side. It’s been going there for forty years.', who: 'fisherman' },
  { tr: 'Geçen gece Boğaz’da yunus gördüm. Kimse inanmıyor, telefonum da cebimdeydi, tüh.', en: 'I saw dolphins in the Bosphorus the other night. Nobody believes me. And my phone was in my pocket.' },
  { tr: 'Tramvayda biri bana yer verdi. Kalktım aynaya baktım, yaşlanmış mıyım diye.', en: 'Somebody offered me a seat on the tram. I went home and checked the mirror.', who: 'adult elder' },
  { tr: 'Toplantı üstüne toplantı. Öğlen deniz kenarına kaçtım, telefonu da sessize aldım.', en: 'One meeting after another. At noon I escaped to the shore and muted my phone.', who: 'office-worker businessman' },
  { tr: 'Öğretmen yarın yazılı yapacakmış. Yağmur duası gibi kar duası var mı?', en: 'There’s a test tomorrow. Is there a prayer for snow?', who: 'child' },
];

export const THANKS: ReadonlyArray<LocalText & { who?: string }> = [
  { tr: 'Allah razı olsun evladım, sofran bereketli olsun.', en: 'God bless you, my child, may your table be full.', who: 'elder' },
  { tr: 'Yok artık… Sağ ol be kardeşim, günümü güzelleştirdin.', en: 'No way… Thank you, you’ve made my day.' },
  { tr: 'Ne gerek vardı? Ama çok ince bir davranış, teşekkür ederim.', en: 'You shouldn’t have. But how kind, thank you.', who: 'female adult' },
  { tr: 'Gerçekten mi? İstanbul’u bu yüzden seviyorum!', en: 'Really? This is why I love Istanbul!', who: 'visitor' },
  { tr: 'Eyvallah abi, bir gün ben de sana ısmarlarım.', en: 'Cheers, the next one is on me.', who: 'young male' },
  { tr: 'Teşekkür ederim abi! Anneme de söyleyeceğim!', en: 'Thank you, mister! I’ll tell my mum!', who: 'child' },
];
