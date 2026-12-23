/** Everything the desk can say. Invented news, invented shops, real places. */
import type { LocalText, WeatherId } from '@contracts';

export type Band = 'night' | 'morning' | 'day' | 'rush' | 'evening';

const t = (tr: string, en: string): LocalText => ({ tr, en });

export const HEADLINES: readonly LocalText[] = [
  t('Kadıköy’de bir vatandaş, aradığı yere park yeri buldu. Yetkililer inceleme başlattı.', 'A man in Kadıköy found a parking space where he wanted one. Officials have opened an inquiry.'),
  t('Eminönü martıları toplu sözleşme istedi: simidin yanında artık peynir de şart.', 'The gulls of Eminönü demand a new deal: cheese with every simit from now on.'),
  t('Beşiktaş’ta iki kişi “Hesabı ben ödeyeceğim” diye tartışırken lokanta kapandı.', 'Two friends argued in Beşiktaş over who pays until the restaurant closed.'),
  t('Üsküdar’da bir kedi, muhtarlık koltuğuna oturdu. Mahalleli memnun, mühür patide.', 'A cat in Üsküdar took the headman’s chair. The neighbours are pleased; the seal is in safe paws.'),
  t('Balat’ta boyanmamış son ev bulundu. Sahibi, “Fotoğraf çektirmekten yoruldum” dedi.', 'The last unpainted house in Balat has been found. “I am tired of photographs,” says the owner.'),
  t('Vapurda çayını dökmeden güverteye çıkan yolcuya alkış ve ikinci çay ikram edildi.', 'A ferry passenger reached the deck without spilling his tea and was rewarded with a second one.'),
  t('Fatih’te yapılan ankete göre İstanbulluların yüzde yüzü “Bu şehirden gideceğim” dedi, hiçbiri gitmedi.', 'A poll in Fatih: every single resident says they will leave the city. None has.'),
  t('Şişli’de asansör tamircisi asansörde mahsur kaldı. İtfaiye merdivenle çıktı, çünkü asansör bozuktu.', 'A lift repairman got stuck in a lift in Şişli. The firemen took the stairs.'),
  t('Moda’da gün batımını izleyenlerin sayısı güneşi geçti; güneşten yorum gelmedi.', 'More people than ever watched the sunset at Moda. The sun declined to comment.'),
  t('Kapalıçarşı’da bir turist pazarlık yapmadan alışveriş yaptı. Esnaf hâlâ kendine gelemedi.', 'A tourist in the Grand Bazaar paid without haggling. The shopkeeper has not recovered.'),
  t('Galata Köprüsü’nde bir olta, sahibinden fazla balık tuttuğunu iddia etti.', 'A fishing rod on Galata Bridge claims it has caught more fish than its owner.'),
  t('Sarıyer’de yeni börek rekoru: sıra, börekçiden Rumeli Hisarı’na kadar uzadı.', 'A börek record in Sarıyer: the queue now reaches Rumeli Hisarı.'),
];

export const ADVERTS: readonly LocalText[] = [
  t('Reklam: Yorgancı Sabri’den kışlık yorgan. Altına giren bir daha işe gitmiyor!', 'Advert: winter quilts from Sabri. Whoever gets under one never goes to work again!'),
  t('Reklam: Çatalçeşme Çorbacısı yirmi dört saat açık, çünkü anahtarı kaybettik.', 'Advert: Çatalçeşme soup house, open all day and night because we lost the key.'),
  t('Reklam: Hızlı Sevim Nakliyat. Piyanonuz altıncı kata çıkar, inşallah tek parça.', 'Advert: Speedy Sevim Removals. Your piano goes to the sixth floor, hopefully in one piece.'),
  t('Reklam: Berber Kudret. Konuşmadan tıraş artık yüzde yirmi zamlı.', 'Advert: Kudret the barber. A silent haircut now costs twenty per cent extra.'),
];

export const TRAFFIC: Record<Band | 'any', readonly LocalText[]> = {
  night: [
    t('Yollar boş. O kadar boş ki taksi bile boş geçip durmuyor.', 'The roads are empty. So empty that even empty taxis will not stop.'),
    t('Sahil yolu açık, köprü açık, gözlerim kapanıyor.', 'Coast road clear, bridge clear, my eyes closing.'),
    t('E-5’te tek tük kamyon, bir de eve nasıl döneceğini düşünen düğün konvoyu.', 'A few lorries on the E-5, and one wedding convoy wondering how to get home.'),
    t('Barbaros Bulvarı’nda yokuş aşağı süzülmek serbest, hız yapmak değil.', 'You may coast down Barbaros Boulevard, but not race down it.'),
  ],
  morning: [
    t('Boğaziçi Köprüsü’nde Anadolu’dan Avrupa’ya herkes aynı anda işe gitmeye karar vermiş.', 'On the Bosphorus Bridge everyone decided to go to work at the same moment.'),
    t('Mecidiyeköy kilit. Kahvaltısını arabada yapanlara afiyet olsun.', 'Mecidiyeköy is locked solid. Enjoy your breakfast behind the wheel.'),
    t('Vapurlar tıklım tıklım ama en azından manzara var.', 'The ferries are packed, but at least there is a view.'),
    t('Okul servisleri yolda; on kişilik araçta on bir sırt çantası sayıldı.', 'School runs are out: eleven satchels counted in a ten-seat van.'),
  ],
  day: [
    t('Trafik akıcı sayılır. İstanbul’da “sayılır” çok iş yapar.', 'Traffic is flowing, more or less. In İstanbul “more or less” does a lot of work.'),
    t('Karaköy’de bir kamyonet dondurma indiriyor, arkasında yirmi araç ve bir çocuk ordusu.', 'A van is unloading ice cream in Karaköy: twenty cars and an army of children behind it.'),
    t('İstiklal’de yaya yoğunluğu var; tramvay zilini çala çala yaşlandı.', 'Crowds on İstiklal; the tram has grown old ringing its bell.'),
    t('Kennedy Caddesi açık, surların dibinde tek engel manzaraya bakıp yavaşlayanlar.', 'Kennedy Avenue is clear; the only obstacle is people slowing down to admire the walls.'),
  ],
  rush: [
    t('Köprüde trafik durdu. Seyyar satıcılar su, simit ve sabır satıyor.', 'The bridge has stopped. Vendors are selling water, simit and patience.'),
    t('E-5 Cevizlibağ yönü otopark kıvamında. Metrobüs kuyruğu Edirne’ye selam ediyor.', 'The E-5 at Cevizlibağ is a car park. The metrobus queue sends greetings to Edirne.'),
    t('Beşiktaş iskele önü kilit, kornalar makamdan çıktı.', 'Gridlock at Beşiktaş pier; the horns are out of tune.'),
    t('İkinci köprüde ağır seyir. Evine varan olursa lütfen bize haber versin.', 'Slow going on the second bridge. If anyone gets home, please let us know.'),
  ],
  evening: [
    t('Akşam trafiği çözülüyor, direksiyon başındakiler de yavaş yavaş.', 'The evening jam is melting away, and so are the drivers.'),
    t('Ortaköy sahilinde kumpir arayanlar yüzünden hafif yoğunluk.', 'A little congestion at Ortaköy: people hunting for stuffed potatoes.'),
    t('Bağdat Caddesi’nde herkes tur atıyor, kimse bir yere gitmiyor.', 'On Bağdat Avenue everyone is cruising and nobody is going anywhere.'),
    t('Taksim çevresinde park yeri aramayın; bulan arkadaş hâlâ çıkamadı.', 'Do not look for parking near Taksim; the man who found a space has never left it.'),
  ],
  any: [
    t('Vatandaş, sinyal kolu süs değil.', 'Citizens, the indicator stalk is not an ornament.'),
    t('Emniyet şeridinden gidenleri görüyorum, anneleriniz de görsün isterdim.', 'I can see you on the hard shoulder. I wish your mothers could.'),
    t('Benden bu kadar; ben de trafikteyim, dakika bir, ilerleme sıfır.', 'That is all from me; I am stuck too: one minute, zero metres.'),
  ],
};

export const SKIES: Record<WeatherId | 'any', readonly LocalText[]> = {
  clear: [
    t('Gökyüzü pırıl pırıl. Adalar çıplak gözle görülüyor, borçlar da öyle.', 'A spotless sky. You can see the Princes’ Islands with the naked eye, and your debts too.'),
    t('Bulut yok, bahane yok: çamaşırı asabilirsiniz.', 'No clouds, no excuses: hang out the washing.'),
  ],
  'few-clouds': [
    t('Parçalı bulutlu. Güneş bir görünüyor, bir kayboluyor, tıpkı elektrikçi.', 'Some cloud. The sun comes and goes, like your electrician.'),
    t('Birkaç bulut Çamlıca üstünde oyalanıyor, niyetleri belli değil.', 'A few clouds are loitering over Çamlıca, intentions unknown.'),
  ],
  overcast: [
    t('Gökyüzü kapalı, belediye açana kadar böyle.', 'The sky is closed until the council opens it.'),
    t('Gri, gri, biraz da gri. Simit yiyip rengi ısıtabilirsiniz.', 'Grey, grey and a touch of grey. A warm simit may help.'),
  ],
  rain: [
    t('Yağmur yağıyor. Şemsiyeciler köşe başlarında mantar gibi bitti.', 'It is raining. Umbrella sellers have sprung up on every corner like mushrooms.'),
    t('Yokuşlar kaygan, taksiler kayıp. Her yağmurda olduğu gibi.', 'The slopes are slippery and the taxis have vanished, as in every shower.'),
    t('Rögar kapaklarına basmadan yürüyün, altında sürpriz var.', 'Walk around the drain covers; there are surprises under them.'),
  ],
  storm: [
    t('Fırtına uyarısı! Vapur seferleri iptal olabilir, balkondaki halıyı içeri alın.', 'Storm warning! Ferries may be cancelled; bring the carpet in from the balcony.'),
    t('Gök gürlüyor, yıldırım düşüyor. Bu havada kule tepesinde selfie çekilmez.', 'Thunder and lightning. Not the weather for a selfie on top of a tower.'),
  ],
  fog: [
    t('Boğaz’da yoğun sis. Karşı kıyı yerinde mi, teyit edemiyoruz.', 'Thick fog on the Bosphorus. We cannot confirm that the other shore is still there.'),
    t('Vapurlar düdük çala çala gidiyor, martılar yürümeyi tercih ediyor.', 'The ferries feel their way with their horns; the gulls prefer to walk.'),
  ],
  snow: [
    t('Kar yağıyor! İki santim kar, iki gün tatil beklentisi.', 'Snow! Two centimetres of it, and everyone expects two days off.'),
    t('Zincirsiz yokuşa çıkmayın. Salep satışlarında patlama var.', 'No chains, no hills. Sales of hot salep are booming.'),
  ],
  lodos: [
    t('Lodos esiyor. Başınız ağrıyorsa sizden değil, ondan.', 'The lodos is blowing. If your head aches, blame the wind, not yourself.'),
    t('Güneybatıdan sert rüzgâr; deniz iskeleye tırmanıyor, şapkalar Üsküdar’a gidiyor.', 'A hard south-westerly: the sea is climbing the quay and hats are heading for Üsküdar.'),
  ],
  any: [
    t('Büyükanneme göre dizleri sızlıyorsa hava değişecek. Dizler sessiz.', 'My grandmother says aching knees mean a change in the weather. The knees are quiet.'),
    t('Yine de yanınıza bir hırka alın. İstanbul bu, söz vermez.', 'Take a cardigan all the same. This is İstanbul; it makes no promises.'),
    t('Meteoroloji uzmanımız pencereden bakmaya devam ediyor.', 'Our weather expert continues to look out of the window.'),
  ],
};

export const HOURS: Record<Band, LocalText> = {
  night: t('Gece serin. Balkonda oturan son kişi ışığı söndürsün.', 'A cool night. Last one on the balcony, switch off the light.'),
  morning: t('Sabah serinliği var; ilk çay gelene kadar kimseyle konuşmayın.', 'A fresh morning; speak to nobody before the first tea.'),
  day: t('Öğle saatleri ılık, gölge kapmaca serbest.', 'Mild around noon; the hunt for shade is open.'),
  rush: t('Akşama doğru rüzgâr artacak, saç yaptıranlar dikkat.', 'The wind picks up towards evening; mind your hairdo.'),
  evening: t('Akşam hava yumuşak; sahilde çekirdek için ideal.', 'A soft evening, ideal for cracking sunflower seeds by the sea.'),
};

export const CALLERS: ReadonlyArray<readonly [LocalText, LocalText]> = [
  [t('Üsküdar’dan Hayriye Teyze: “Alt komşum balıkçı, evim iskele gibi kokuyor.”', 'Hayriye from Üsküdar: “My neighbour below fries fish; my flat smells like a pier.”'), t('Teyzecim, ekmek arası isteyin, barış sağlanır.', 'Ask him for a fish sandwich, and peace will follow.')],
  [t('Bağcılar’dan Tuncay: “Üç saattir minibüsteyim, para üstümü hâlâ bekliyorum.”', 'Tuncay from Bağcılar: “Three hours in the minibus and still waiting for my change.”'), t('Para üstü elden ele geliyor Tuncay Bey, sabır.', 'It is coming back hand to hand, Tuncay. Patience.')],
  [t('Kadıköy’den Ece: “Kedim beni sadece mama saatinde seviyor.”', 'Ece from Kadıköy: “My cat only loves me at feeding time.”'), t('O zaman sık sık mama saati yapın. Herkes öyle.', 'Then have feeding time often. We are all like that.')],
  [t('Bakırköy’den Rıfat: “Komşu her sabah altıda matkap çalıştırıyor.”', 'Rıfat from Bakırköy: “My neighbour starts drilling at six every morning.”'), t('Demek ki duvar bitmiyor Rıfat Bey. Siz de klarnete başlayın.', 'That wall is never finished. Take up the clarinet, Rıfat.')],
  [t('Eyüpsultan’dan Melahat Hanım: “Oğlum evlenmiyor, radyodan söyleyin.”', 'Melahat from Eyüpsultan: “My son will not marry. Tell him on the radio.”'), t('Söylüyoruz: oğlum, anneni üzme, en azından bulaşığı yıka.', 'We are telling him: do not upset your mother, at least wash the dishes.')],
  [t('Sarıyer’den balıkçı Temel: “Dün kolum kadar lüfer tuttum, inanan yok.”', 'Temel the fisherman: “Yesterday I caught a bluefish as long as my arm and nobody believes me.”'), t('Biz inanıyoruz Temel Usta. Kolunuz kısaysa o da ayrı.', 'We believe you. Perhaps you have short arms.')],
];
