// Names the player reads: no company and no private person (AGENTS.md 8). OpenStreetMap has both, and sloppy spelling.
// Geographic, historic, religious and public names stay. Tables hold the famous cases, rules the rest.

/** Plan words of a name: lower case, no diacritics, no punctuation. Equal keys mean the same words. */
export function nameKey(name: string): string {
  return name.replace(/İ/g, 'i').toLowerCase().replace(/[çğışöüâîû]/g, (c) => PLAIN[c]!).replace(PUNCTUATION, ' ').trim();
}
const PUNCTUATION = /[\s.,;:'"’“”()&!?/\-–|_]+/g;
const PLAIN: Readonly<Record<string, string>> = { ç: 'c', ğ: 'g', ı: 'i', ş: 's', ö: 'o', ü: 'u', â: 'a', î: 'i', û: 'u' };

// --- Spelling -------------------------------------------------------------------------------------------------------

/** Words typed without Turkish letters or with a slip, lower case -> correct. */
const WORDS = new Map(Object.entries({
  istanbul: 'İstanbul', universitesi: 'Üniversitesi', üniversitsi: 'Üniversitesi', kapali: 'Kapalı', carsi: 'Çarşı', vakif: 'Vakıf', vakfi: 'Vakfı', saglik: 'Sağlık', fakultesi: 'Fakültesi',
  muzesi: 'Müzesi', müsesi: 'Müzesi', turbesi: 'Türbesi', gecidi: 'Geçidi', fransiz: 'Fransız', fatıh: 'Fatih', kutuphanesi: 'Kütüphanesi', parki: 'Parkı', karakoy: 'Karaköy', yesiltepe: 'Yeşiltepe',
  buyuk: 'Büyük', hamami: 'Hamamı', madresesi: 'Medresesi', merdıvenli: 'Merdivenli', aşkin: 'Aşkın', reahabilitasyon: 'Rehabilitasyon', polikliniğ: 'Polikliniği', poliklinği: 'Polikliniği', polikinliği: 'Polikliniği',
  göğüş: 'Göğüs', kapüsü: 'Kampüsü', enistitusu: 'Enstitüsü', bölümeri: 'Bölümleri', laleliyerleşkesi: 'Laleli Yerleşkesi', dayanisma: 'Dayanışma', yardimlasma: 'Yardımlaşma', derneği: 'Derneği', dernegi: 'Derneği',
  tasarim: 'Tasarım', sinav: 'Sınav', istambul: 'İstanbul', pırgıç: 'Pırgiç', ermenı: 'Ermeni', camii: 'Camii',
}));
/** These stay in capitals. */
const ACRONYMS = new Set('MSGSÜ TBMM AKDEM ASAM İSMEK IFSAK KOSGEB İBB İTÜ SBÜ YTÜ TCDD SALT ICEC MASKO MODOKO KEYAP İMES İSTOÇ İDDEF TESAK İSAM MATL MTAL TOKİ PTT TCG TDV BAU İZÜ AUZEF TİBU GSD İSTEK İMKB PAGEV İHKİB İDMİB İSOV YEKÜV İÜV EDC ADR III İPA İİ TEV TEB ENKA DHL MNG MBA FMV ERA'.split(' '));
const SMALL = new Set(['ve', 'ile', 'veya', 'of', 'and', 'the', 'in', 'de', 'santralistanbul']);

// The Turkish case functions are slow, and a tile is decoded in less than a millisecond: called only where they differ.
const upper = (w: string): string => (w[0]!.toLowerCase() === w[0] ? w[0]!.toLocaleUpperCase('tr') + w.slice(1) : w);
const lower = (w: string): string => (/[Iİ]/.test(w) ? w.toLocaleLowerCase('tr') : w.toLowerCase());
const SHOUTING = /^\p{Lu}{3,}(-\p{Lu}+)?$/u;

/** Capitals, missing Turkish letters and leftovers of the mapper -> a proper Turkish title. */
function spell(name: string): string {
  const words = name.split(';').find((part) => part.trim())?.replace(/T\.\s?C\.\s*(Sağlık Bakanlığı\s+)?/g, '').replace(/&/g, ' ve ')
    .replace(/\s*\((Turyol|Prenstur|m&h| ?m ve h|KMTAL|BILSEM|Tema Kampüsü|yapım aşamasında|yalnızca[^)]*)\)/g, '').replace(/İ\.Ü\.?/g, 'İstanbul Üniversitesi').trim().split(/\s+/) ?? [];
  const shouts = words.filter((w) => SHOUTING.test(w) && !ACRONYMS.has(w)).length;
  return words.map((w, i) => {
    const low = lower(w), fixed = WORDS.get(low) ?? WORDS.get(w.toLowerCase());
    if (fixed) return fixed;
    if (i && (low === 've' || low === 'ile')) return low;
    if (SHOUTING.test(w) && !ACRONYMS.has(w) && (shouts > 1 || w.length > 5)) return upper(low);
    return SMALL.has(w) ? w : upper(w);
  }).join(' ');
}

// --- Famous cases ---------------------------------------------------------------------------------------------------

/** `original>replacement`; nothing after `>` drops the name. Matched after `spell`, without case and diacritics. */
const EXACT = new Map(`
Sabancı Üniversitesi Sakıp Sabancı Müzesi>Atlı Köşk Müzesi
Rahmi M. Koç Müzesi>Hasköy Sanayi Müzesi
Türkiye İş Bankası Müzesi>Eminönü Bankacılık Müzesi
Türkiye İş Bankası Resim Heykel Müzesi>Beyoğlu Resim Heykel Müzesi
AK Bank Sanat Galerisi>Beyoğlu Sanat Galerisi
Borusan Holding>
Borusan Sanat>Beyoğlu Müzik Evi
Borusan Art Center>Beyoğlu Müzik Evi
SALT Galata>Galata Kültür Merkezi
SALT Beyoğlu>Beyoğlu Sergi Evi
ARTER>Dolapdere Sanat Müzesi
Meşher>Beyoğlu Sergi Salonu
Madame Tussauds>Balmumu Heykel Müzesi
Illusion Museum>İllüzyon Müzesi
Cat Museum>
Santralistanbul Enerji Müzesi>Silahtarağa Enerji Müzesi
Santralistanbul Kampüsü>Silahtarağa Kampüsü
Türvak Türker İnanoglu Vakfi>Sinema Müzesi
Türker İnanoglu Vakfi Ulvi Uraz Kitapligi>Ulvi Uraz Kitaplığı
Ural Ataman Classic Car Museum>Klasik Otomobil Müzesi
Rezan Has Museum>Cibali Müzesi
Aziz Mahmud Hüdayi Vakfı Gazanfer Ağa Medresesi Eğitim ve Kültür Merkezi>Gazanfer Ağa Medresesi
Hamidiye Kültür ve Eğitim Vakfı Topkapı Nusret>
X Media Art Müzesi>
Tasciri Spettacolo>
Lions Rug and Kilims Art Gallery>
Atatürk Museum, Şişli>Şişli Atatürk Müzesi
İsmet İnönü House Museum>İsmet İnönü Evi Müzesi
Sait Faik Abasıyanık Museum>Sait Faik Abasıyanık Müzesi
Yahya Kemal Museum>Yahya Kemal Müzesi
Museum of Turkish & Islamic Arts>Türk ve İslam Eserleri Müzesi
Museum of Turkish ve Islamic Arts>Türk ve İslam Eserleri Müzesi
İstanbul Cinema Museum>İstanbul Sinema Müzesi
İstanbul Photography Museum>İstanbul Fotoğraf Müzesi
Çinili Hamam Museum ve Cistern>Çinili Hamam Müzesi ve Sarnıcı
Institut français d'études anatoliennes>Fransız Anadolu Araştırmaları Enstitüsü
Cibali-Kadir Has Üniversitesi>Cibali Üniversitesi

TİM-Turker İnanoglu Gosteri Merkezi>Maslak Gösteri Merkezi
ENKA Eşref Denizhan Açıkhava Tiyatrosu>İstinye Açık Hava Tiyatrosu
ENKA İbrahim Betil Oditoryumu>İstinye Oditoryumu
Turkcell Vadi>Vadi Açık Hava Sahnesi
Paraf Kuruçeşme Açıkhava>Kuruçeşme Açık Hava Sahnesi
İŞ Sanat>Levent Sanat Merkezi
Vialand Açık Hava Sahnesi>Eyüp Açık Hava Sahnesi
Müjdat Gezen Tiyatrosu>Ziverbey Tiyatrosu
Müjdat Gezen Sanat Merkezi>Ziverbey Sanat Merkezi
Ali Poyrazoğlu Tiyatrosu>Mecidiyeköy Sahnesi
Eyüboğlu Eğitim Kurumları Tiyatrosu>
BKM>
BKM Mutfak>
DasDas>
Cafe Theatre>
Köşe>
CMYLMZ Fikir Sanat>

Bomontiada>Tarihi Bomonti Fabrikası
Turkuazoo>Bayrampaşa Akvaryumu
Turkuazoo Akvaryum>Bayrampaşa Akvaryumu
Kristal İstanbul>
Casas De Colores Estambul>
Pera Spa>
Sultan Spa and Wellness Center>
Terrace Fulya>
Gezi Parkı Olaylarının Gerçekleştiği Yer>
Rainbow Stairs>Renkli Merdivenler
Colorful Houses>Renkli Evler
Trotsky House>Troçki Evi
Prison of Anemas>Anemas Zindanları
Last Point Bosphorus Tours>
Terrace>
View of the Bosphorus>Boğaz Manzarası
Moda Sunset Spot>Moda Gün Batımı Noktası
İstanbul Sapphire>Levent Seyir Terası
Vialand İsfanbul Tema Park>Eyüp Lunaparkı
İsfanbul Tema Park>Eyüp Lunaparkı
Leroz Lunapark Florya>Florya Lunaparkı
Bostanci Lunapark>Bostancı Lunaparkı
Kidzania>
Playland>

İnistanbul Çarşı>
İnistanbul Site Yönetimi>
Sinpaş Palas Finans Şehir Şantiye>
İbrahim Cevahir Sosyal Tesisleri>Sosyal Tesisler
Gedikli Plaza>
İBB İsbak A.Ş>İBB Hizmet Binası
Turkcell Platinum Park>
Akasya Koru Evleri Parkı>Akasya Parkı
Vadi İstanbul>Ayazağa Vadisi
KİPTAŞ Venezia>Venezia
Kamil Koç>
Metro Market>

Balıklı Rum Hastanesi Vakfı>Balıklı Rum Hastanesi
Or-Ayahim Özel Balat Hastanesi>Balat Or-Ahayim Hastanesi
İtalyan Hastanesi - Giovanni Alberto Agnelli>İtalyan Hastanesi
Acıbadem Üniversitesi Kerem Aydınlar Yerleşkesi>Nilüfer Üniversitesi
Marmara Üniversitesi Recep Tayyip Erdoğan Külliyesi Maltepe Yerleşkesi>Marmara Üniversitesi Maltepe Yerleşkesi
Marmara Üniversitesi Recep Tayyip Erdoğan Külliyesi Sağlık Yerleşkesi>Marmara Üniversitesi Sağlık Yerleşkesi
Üsküdar University South Campus>Üsküdar Üniversitesi Güney Yerleşkesi
İstanbul University Institute of Marine Sciences and Management>İstanbul Üniversitesi Deniz Bilimleri Enstitüsü
İstanbul University İktisad Faculty Ek Bina 1>İstanbul Üniversitesi İktisat Fakültesi Ek Bina 1
İstanbul Foreign Student Affairs>İstanbul Üniversitesi Yabancı Öğrenci İşleri
Carrahpasa Tıp Fakultesi>Cerrahpaşa Tıp Fakültesi

BUDO>Kabataş Deniz Otobüsü İskelesi
Galataport>Galata Rıhtımı
Galataport Connect>Galata Rıhtımı
Mavimarmara.net>Motor İskelesi
Mavi Marmara İskelesi>Motor İskelesi
Port of İstanbul>İstanbul Limanı
`.trim().split('\n').filter(Boolean).map((line) => {
  const [from, to] = line.split('>') as [string, string];
  return [nameKey(from), to] as const;
}));

/** Stadiums and halls of sponsors and persons are called after their district. */
const STADIUMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Fenerbahçe Ülker/, 'Ataşehir Spor Salonu'], [/Tüpraş|Vodafone|BJK|İnönü Stad/, 'Beşiktaş Stadyumu'], [/Chobani|Ülker|Sara[cç]oğlu/, 'Kadıköy Stadyumu'],
  [/RAMS|Ali Sami Yen|Nef |Türk Telekom/, 'Seyrantepe Stadyumu'], [/Tayyip Erdoğan/, 'Kasımpaşa Stadyumu'], [/Fatih Terim/, 'Başakşehir Stadyumu'],
  [/Hasan Polat/, 'Maltepe Stadyumu'], [/Halit Kıvanç/, 'Gaziosmanpaşa Stadyumu'], [/Ahmet Cömert/, 'Bakırköy Spor Salonu'], [/Hidayet Türkoğlu/, 'Bayrampaşa Spor Kompleksi'],
  [/Semih Erden/, 'Spor Salonu'], [/^İBB /, ''],
];
/** Foundation universities of companies, wherever their name turns up. */
const UNIVERSITIES: ReadonlyArray<readonly [RegExp, string]> = [
  [/Koç (Üniversitesi|University)/, 'Erguvan Üniversitesi'], [/Medipol (Üniversitesi|University)/, 'Lale Üniversitesi'], [/Acıbadem Üniversitesi/, 'Nilüfer Üniversitesi'],
  [/Doğuş Üniversitesi/, 'Çınar Üniversitesi'], [/Okan Üniversitesi/, 'Manolya Üniversitesi'], [/Altınbaş Üniversitesi/, 'Zeytin Üniversitesi'],
  [/Kadir Has Üniversitesi/, 'Cibali Üniversitesi'], [/MEF Üniversitesi/, 'Maslak Üniversitesi'],
];
/** Companies, banks and their families inside a public name: cut out, the rest stays. */
const SPONSOR = new RegExp('(?<!\\p{L})(' + [
  '((Sakıp|Hacı|Dilek|Metin|Türkkan|Şevket) )?Sabancı', '(Hacı İslam Ülker Hacı Şakire |Ali |Asım |Sabri )?Ülker', 'Aydın Doğan', 'Ayhan Şahenk', '(Hüsnü M\\. |Dilnihat )Özyeğin',
  '(Kadir )?(Rezan )?Has(?= )', '(Asiye |Miktat )Ağaoğlu', 'Ekrem Cevahir', 'Turgay Ciner', '(Erdoğan )?Demirören', 'Gülden Soyak Tüfekçi', '((Bilge|Erkut|Yılmaz) )?Soyak', 'Eczacıbaşı',
  'Türk Telekom', 'Borsa [İI]stanbul', 'İMKB', 'EnerjiSA', 'Halkbank', 'Vakıfbank', 'Ziraat Bankası', 'Garanti( BBVA)?(?= Kültür)', 'Ford Otosan', 'TEB', 'Pakmaya', 'Profilo', 'E\\.C\\.A\\. Elginkan',
  'Emlak (Kredi )?Bankası', 'Otocenter', 'Tepe İnşaat', '(Beylerbeyi |Çengelköy )?\\bSabancı', 'İSOV Dinçkök', 'Mehmet Rıfat Evyap',
].join('|') + ')(?!\\p{L})', 'u');

// --- Rules per type -------------------------------------------------------------------------------------------------

const PUBLIC_HEALTH = /Eğitim|Devlet|Şehir Hastanesi|Numune|SBÜ|S\.B\.Ü|Aile (Sağlık|Sağlığı|Hekimliği)|ASM|Fizik Tedavi|Acil Durum|Ek Hizmet|Engelli|Deniz Hastanesi|Gülhane|Kamu|TRSM|Toplum|Verem|Belediye|Müdürlüğü|Göğüs|Ruh (ve Sinir|Sağlığı)|Sağlığı (Merkezi|Hastanesi)|Diş Sağlık|Kızılay|Üniversite|Meslek Hastalıkları|Semt|Komuta|Denetleme|Kadın Doğum|Kanuni|Zeynep Kamil|Fatih Sultan Mehmet|Baltalimanı|Cerrahpaşa|Rum|Ermeni|Surp|Amerikan Hastanesi|İtalyan Hastanesi|Fransız|Ahayim|Esnaf/;
const HOSPITAL = /hastane|hospital|medical|medicana|memorial|acıbadem|medipol|nightingale|bayındır|avicenna|dünya ?göz|dűnyagöz/i;
const CLINIC = /tıp merkezi|clinic|klini|poliklini|göz|tüp ?bebek/i;
const INVENTED = ['Boğaziçi Şifa', 'Erguvan Sağlık', 'Marmara Hayat', 'Lale Şifa', 'Çınar Sağlık', 'Mavi Liman', 'Yıldız Şifa', 'Defne Hayat', 'Ihlamur Sağlık', 'Gül Şifa', 'Sedef Sağlık', 'Martı Hayat'];
const QUARTER = /Altunizade|Ataşehir|Ataköy|Bahçelievler|Bağcılar|Başakşehir|Çamlıca|Çapa|Fatih|Fulya|Gaziosmanpaşa|Göztepe|İçerenköy|Kadıköy|Kozyatağı|Levent|Maslak|Şişli|Suadiye|Taksim|Ulus|Aksaray|Zincirlikuyu/;

/** A private clinic gets an invented name, stable for the same original. */
function invented(name: string): string {
  let hash = 2166136261;
  for (const c of nameKey(name).replace(/\b(ozel|hastanesi|hastane|hospital|international)\b/g, '')) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const made = INVENTED[(hash >>> 0) % INVENTED.length]!, quarter = QUARTER.exec(name)?.[0];
  return `${quarter ? `${quarter} ${made.slice(made.indexOf(' ') + 1)}` : made} ${CLINIC.test(name) ? 'Tıp Merkezi' : 'Hastanesi'}`;
}

function hospital(name: string): string | undefined {
  if (PUBLIC_HEALTH.test(name)) return name;
  return HOSPITAL.test(name) || CLINIC.test(name) ? invented(name) : undefined;
}

/** Private boat companies: the pier keeps its place and becomes what people call it. */
function pier(name: string): string {
  if (/^İDO /.test(name)) return name.replace(/^İDO /, '').replace(/ Terminali$/, ' Deniz Otobüsü İskelesi').replace(/(?<!Araba Vapuru) İskelesi$/, ' Deniz Otobüsü İskelesi').replace(/(Deniz Otobüsü )+/, 'Deniz Otobüsü ');
  if (name === 'Turyol İskelesi') return 'Vapur İskelesi';
  return name.replace(/^Turyol /, '').replace(/ (Turyol|Dentur) İskelesi$/, ' Motor İskelesi');
}

const SHOP = /Market(?!\p{L})|Tekel(?! Sahnesi)|Kuruyemiş|Pharmacy|Eczane|Gıda|Optik|Mağaza|AVM|A\.Ş|Şarküteri|Kırtasiye|Kurtasiye|Yay[ıi]n|Kitabevi|Carrefour/iu;
const MARKET = /Pazar|Çarşı|Han[ıi]?($| )|Bedesten|Belediye/;
const LIBRARY = /Kütüphane|Kitaplı[kğ]|Bilgi Evi|Kıraathane|Mektebi|Külliyesi|Arşivi|Enstitü|Institut|Library/;
const PRIVATE_SCHOOL = /Kolej|Okulları|Dershane|Kurs(u| Merkezi)?($| )|Sürücü|College|International|Schools|Montessori|Temel Lisesi|Özel Öğretim|Akademi|(^| )(Bilfen|Uğur|Doğa|Sınav|Final|Anabilim|ENKA|FMV|MEF|Nef|Mektebim|Big Chefs|Radisson|Google)( |$)/;
const OLD_SCHOOL = /Darüşşafaka|Galatasaray|Robert Kolej|Saint|Sainte|Sankt|Notre Dame|American Academy|Halk Eğitim|Mesleki Eğitim|Belediye|İBB|Musevi|Ermeni|Rum/;
/** Buildings carry whatever is written on their wall: only what is clearly public stays. */
const CIVIC = /Cami|Mescid|Kilise|Sinagog|Okul|Lisesi|Müze|Saray|Köşk|Kasr|Kule|Hisar|Han[ıi]?($| )|Çarşı|Kütüphane|Belediye|Müdürlüğü|Kaymakamlığı|Polis|İtfaiye|Kültür|İskele|Garı|Türbe|Hamam|Medrese|Külliye|Çeşme|Sarnı|Muhtarlığı|Fakülte|Yerleşke|Spor Salonu/;
// A cheap first look: most walls carry the name of a shop or a block of flats.
const NOTABLE = /cam|mesc|k[iİ]l[iİ]se|s[iİ]nagog|okul|l[iİ]se|m[üu]ze|museum|saray|köşk|kasr|kule|h[iİ]sar|han|çarş|kütüphane|beled|müdürlü|kaymakam|pol[iİ]s|tfa[iİ]ye|kültür|skele|gar|türbe|hamam|medrese|küll[iİ]ye|çeşme|sarn|muhtar|fakülte|yerleşke|salon|hastan|hosp|kl[iİ]n|cl[iİ]n|tıp|stad|arena|ün[iİ]vers[iİ]te/i;
const COMMERCE = /AYEDAŞ|AVM|Plaza|Tower|Otel|Hotel|Residence|Rezidans|Holding|Konut|Apart|Sitesi|Center|İş Merkezi/i;
const PARK_BRAND = /Turkcell|Sinpaş|Soyak|^Zorlu|^Mesa /;

/** Nothing but the company is in these. */
const COMPANY = /A\.Ş|Holding|Turkcell|Vodafone|MNG|Yurtiçi Kargo|Kamil Koç|Şok Market|Emaar|Medipol Mega|Sinpaş|Garanti Koza|Ağaoğlu (MY|Çarşı)|Doğuş Spor/;

/** `undefined`: nothing public is left of the name. */
function byType(name: string, type: string): string | undefined {
  switch (type) {
    case 'amenity.place_of_worship': return name;
    case 'amenity.hospital': return hospital(name);
    case 'amenity.ferry_terminal': return pier(name);
    case 'leisure.marina': return name.replace(/^Setur /, '');
    // Every other counter in this kind is a courier company.
    case 'amenity.post_office': return /PTT/.test(name) ? name : undefined;
    case 'amenity.marketplace': return MARKET.test(name) && !SHOP.test(name) ? name : undefined;
    case 'amenity.library': return LIBRARY.test(name) && !/Yay[ıi]n|Kitabevi|Kırtasiye/.test(name) ? name : undefined;
    case 'tourism.aquarium': return name === 'İstanbul Akvaryum' ? name : undefined;
    case 'amenity.school': case 'amenity.college': case 'amenity.kindergarten':
      return PRIVATE_SCHOOL.test(name) && !OLD_SCHOOL.test(name) ? undefined : name;
    case 'leisure.park': case 'leisure.garden': case 'leisure.playground': return PARK_BRAND.test(name) ? undefined : name;
    case 'leisure.sports_hall': return /Pilates|Club|Studio|Camp|Training|Boxing|Basketbol$/i.test(name) ? undefined : name;
    case 'building':
      if (/Hastane|Hospital|Tıp Merkezi/.test(name)) return hospital(name);
      return CIVIC.test(name) && !COMMERCE.test(name) && !SHOP.test(name) ? name : undefined;
    default: return /Hotel|Otel(i)?$/.test(name) ? undefined : name;
  }
}

function clean(raw: string, type: string): string | undefined {
  if (type === 'building' && !NOTABLE.test(raw)) return undefined;
  // Writing of other alphabets is a private note more often than a name.
  if (/[\p{Script=Arabic}\p{Script=Cyrillic}]/u.test(raw)) return undefined;
  let name = spell(raw);
  const known = EXACT.get(nameKey(name));
  if (known !== undefined) return known || undefined;
  // Religious names stay, whoever paid for the walls.
  if (type === 'amenity.place_of_worship' || (type === 'building' && /Cami|Kilise|Sinagog/.test(name))) return name || undefined;
  if (type !== 'amenity.hospital' && COMPANY.test(name)) return undefined;
  // Boat companies on stops and buildings; the piers themselves have their own rule.
  if (type !== 'amenity.ferry_terminal') name = name.replace(/Turyol (?=İskele)/, '').replace(/(?<!\p{L})İDO-? (?=İskele)/u, 'Deniz Otobüsü ').replace(/(?<!\p{L})İDO(?!\p{L})/u, 'İskele');
  if (type === 'leisure.stadium' || type === 'leisure.sports_hall' || (type === 'building' && /Stad|Arena/.test(name))) {
    const found = STADIUMS.find(([at]) => at.test(name));
    if (found?.[1]) return found[1];
    if (found) name = name.replace(found[0], '');
  }
  for (const [company, instead] of UNIVERSITIES) name = name.replace(company, instead);
  if (SPONSOR.test(name)) {
    // A park named after a company has nothing else to be called.
    if (/^leisure\.(park|garden|playground)$/.test(type)) return undefined;
    while (SPONSOR.test(name)) name = name.replace(SPONSOR, '').replace(/\s+/g, ' ').trim();
    name = name.replace(/^- | -(?= (İlkokulu|Ortaokulu)$)/g, '');
    if (name === 'Kütüphanesi') name = 'Halk Kütüphanesi';
  }
  return (name && byType(name, type)) || undefined;
}

const cache = new Map<string, string | undefined>();

/** The name of a place as the game shows it; `type` is the OSM type of the point (`amenity.hospital`) or `building`. */
export function publicPlaceName(name: string, type: string): string | undefined {
  const id = `${type}\t${name}`;
  let out = cache.get(id);
  if (out === undefined && !cache.has(id)) cache.set(id, (out = clean(name, type)));
  return out;
}
