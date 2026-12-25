/** How every trade looks on the street. Kinds of shop come from `content/shops`; the trades without a counter for the player are defined here. */

/** Window pictures, in the order of the texture layers (`paint/themes.ts`). */
export const THEMES = [
  'bread', 'cakes', 'meat', 'fish', 'fruit', 'nuts', 'lokum', 'books', 'phones', 'clothes', 'shoes', 'jewels', 'carpets', 'souvenirs', 'hardware', 'pharmacy', 'market', 'cafe', 'tables', 'doner',
  'barber', 'office', 'garage', 'flowers', 'bar', 'vacant',
] as const;
export type Theme = (typeof THEMES)[number];

export type Pair = readonly [ground: string, ink: string];
export type Goods = 'fruit' | 'sacks' | 'market' | 'shoes' | 'clothes' | 'carpets' | 'souvenirs' | 'flowers' | 'hardware' | 'books' | 'stools' | 'menu' | 'tyres' | 'fish' | 'nothing';
export type Font = 'sans' | 'serif' | 'display' | 'neon';

export interface TradeLook {
  theme: Theme;
  /** Board colours besides those of the shop type. */
  boards?: readonly Pair[];
  fonts?: readonly Font[];
  /** Small second line of the sign. */
  words: readonly string[];
  /** Text of the sign that sticks out into the street. */
  blade?: string;
  goods?: Goods;
  /** 0..1 chance of an awning. */
  awning?: number;
  /** No window: the whole front stands open while the shop is. */
  open?: boolean;
  /** At night the window stays visible behind glass instead of a shutter. */
  glazed?: boolean;
}

export const LOOKS: Readonly<Record<string, TradeLook>> = {
  bakery: { theme: 'bread', words: ['EKMEK · SİMİT · POĞAÇA', 'Taş fırında odun ateşi', 'GÜNDE ÜÇ POSTA SICAK EKMEK', 'Unlu mamuller'], blade: 'FIRIN', awning: 0.4, boards: [['#f4e6c8', '#8a3b12'], ['#7a1f16', '#ffe9b8'], ['#f0b323', '#4a1d0c']] },
  bank: { theme: 'office', words: ['BANKACILIK HİZMETLERİ', 'ŞUBE · BANKAMATİK'], blade: 'BANKA', glazed: true, boards: [['#ffffff', '#0a2f5c'], ['#0f6b4f', '#ffffff'], ['#b3122a', '#ffffff']] },
  barber: { theme: 'barber', words: ['ERKEK KUAFÖRÜ', 'Saç · Sakal · Cilt bakımı', 'BAY KUAFÖRÜ', 'Damat tıraşı yapılır'], blade: 'BERBER', boards: [['#15171a', '#e8c878'], ['#ffffff', '#1d3f8a'], ['#5a1a1a', '#ffffff']] },
  'boat-dealer': { theme: 'office', words: ['SATIŞ · KİRALAMA · BAKIM'], glazed: true },
  bookshop: { theme: 'books', words: ['KİTAP · KIRTASİYE', 'Yeni ve ikinci el kitap', 'KIRTASİYE · FOTOKOPİ · OYUNCAK', 'Sahaf'], blade: 'KİTAP', goods: 'books', awning: 0.3, boards: [['#f3ead2', '#1f4d4a'], ['#6b2f1a', '#fbe9c6'], ['#f2c318', '#1a1a1a']] },
  'borek-shop': { theme: 'bread', words: ['SU BÖREĞİ · KOL BÖREĞİ', 'El açması börek', 'BÖREK · ÇAY · POĞAÇA'], blade: 'BÖREK', awning: 0.4, boards: [['#8a1f17', '#ffe7a8'], ['#fff3d6', '#9c2a12']] },
  butcher: { theme: 'meat', words: ['ET · TAVUK · SAKATAT', 'Günlük taze et', 'DANA · KUZU · KÖFTE'], blade: 'KASAP', awning: 0.45, boards: [['#ffffff', '#b3121b'], ['#7d0f12', '#ffffff']] },
  'car-dealer': { theme: 'office', words: ['ALIM · SATIM · TAKAS', 'İkinci el oto'], glazed: true, boards: [['#c21a1a', '#ffffff'], ['#ffd21a', '#111111']] },
  'carpets-souvenirs': { theme: 'carpets', words: ['HALI · KİLİM', 'Hediyelik eşya · Seramik', 'EL DOKUMASI HALILAR', 'CARPET · KILIM · CERAMICS'], blade: 'HALI', goods: 'carpets', awning: 0.55, boards: [['#16324a', '#f1d48a'], ['#f0dfb8', '#6e1423'], ['#2c1a10', '#e9b949']] },
  clothes: { theme: 'clothes', words: ['GİYİM', 'BAY · BAYAN · ÇOCUK', 'TOPTAN · PERAKENDE', 'Tekstil', 'Büyük beden bulunur'], goods: 'clothes', glazed: true, awning: 0.15, boards: [['#ffffff', '#171717'], ['#e9e3d8', '#2a2a2a'], ['#d7263d', '#ffffff'], ['#0f5e6b', '#ffffff'], ['#f7c6cf', '#7a1838']] },
  'coffee-house': { theme: 'cafe', words: ['KAHVE · TATLI', 'Üçüncü nesil kahve', 'Taze kavrulmuş', 'KAHVALTI · KAHVE'], blade: 'KAHVE', glazed: true, awning: 0.45, boards: [['#efe6d6', '#2a1a12'], ['#1f3b32', '#f3e6c4'], ['#111111', '#ffffff'], ['#a4552d', '#fff2df']] },
  'corner-shop': { theme: 'market', words: ['MARKET · TEKEL', 'GIDA · İÇECEK · SİGARA', 'BAKKALİYE', '7 gün açık', 'Su · Tüp siparişi alınır'], blade: 'MARKET', goods: 'market', awning: 0.35, boards: [['#d9141e', '#ffffff'], ['#f6d21b', '#c2121a'], ['#ffffff', '#14507a'], ['#176b3a', '#ffffff']] },
  'dried-fruit-spices': { theme: 'nuts', words: ['KURUYEMİŞ · KAHVE · BAHARAT', 'Aktariye · Şifalı bitkiler', 'BAHARAT · ÇAY · LOKUM', 'Taze kavrulmuş kuruyemiş'], blade: 'KURUYEMİŞ', goods: 'sacks', open: true, awning: 0.5, boards: [['#2b5a2f', '#ffe7a1'], ['#f3d98b', '#5b2410'], ['#5a1b12', '#ffd873']] },
  eatery: { theme: 'tables', words: ['EV YEMEKLERİ', 'ÇORBA · SULU YEMEK · IZGARA', 'Esnaf lokantası', 'Günlük taze yemek'], blade: 'LOKANTA', goods: 'menu', awning: 0.35, boards: [['#fff7e2', '#23533a'], ['#8a1c14', '#fff0cf'], ['#1c3d63', '#ffffff']] },
  electronics: { theme: 'phones', words: ['CEP TELEFONU · AKSESUAR', 'TEKNİK SERVİS', 'Ekran ve batarya değişimi', 'KONTÖR · FATURA ÖDEME'], blade: 'GSM', boards: [['#0f59b5', '#ffffff'], ['#f37021', '#ffffff'], ['#ffffff', '#0f59b5'], ['#5b1a8a', '#ffffff']], fonts: ['neon', 'sans', 'sans'] },
  'fish-restaurant': { theme: 'tables', words: ['BALIK · MEZE', 'Balık lokantası'], blade: 'BALIK', goods: 'menu', glazed: true, awning: 0.4 },
  fishmonger: { theme: 'fish', words: ['TAZE BALIK', 'Günlük deniz ürünleri', 'BALIK PİŞİRİLİR'], blade: 'BALIK', goods: 'fish', open: true, awning: 0.9, boards: [['#ffffff', '#0b5394'], ['#0e7a8a', '#ffffff']] },
  florist: { theme: 'flowers', words: ['ÇİÇEKÇİLİK', 'Buket · Çelenk · Saksı', 'Adrese teslim'], blade: 'ÇİÇEK', goods: 'flowers', awning: 0.6, boards: [['#ffffff', '#a02664'], ['#2b6e3f', '#ffffff']] },
  greengrocer: { theme: 'fruit', words: ['SEBZE · MEYVE', 'Halden günlük', 'TAZE MEYVE SEBZE'], blade: 'MANAV', goods: 'fruit', open: true, awning: 0.95, boards: [['#f7e11c', '#1c6b2b'], ['#ffffff', '#2f7d32'], ['#c8221c', '#ffffff']] },
  hardware: { theme: 'hardware', words: ['HIRDAVAT · NALBURİYE', 'Boya · Elektrik · Su tesisatı', 'ZÜCCACİYE · PLASTİK', 'TOPTAN · PERAKENDE', 'Anahtar yapılır'], blade: 'NALBUR', goods: 'hardware', awning: 0.35, boards: [['#f5c518', '#111111'], ['#ffffff', '#c2410c'], ['#164a8a', '#ffffff']] },
  hotel: { theme: 'office', words: ['OTEL', 'HOTEL ★★★', 'BUTİK OTEL'], blade: 'OTEL', glazed: true, boards: [['#1b1b1b', '#d9b45b'], ['#5a1420', '#f3dca0'], ['#f2ead8', '#3b2a14']] },
  'hunting-shop': { theme: 'hardware', words: ['AV · BALIK · KAMP MALZEMELERİ', 'Olta takımları'], goods: 'nothing' },
  'ice-cream': { theme: 'cakes', words: ['MARAŞ DONDURMASI', 'Dövme dondurma · Tatlı'], blade: 'DONDURMA', awning: 0.5, boards: [['#ffd9e2', '#a3123f'], ['#ffffff', '#c2185b']] },
  jeweller: { theme: 'jewels', words: ['ALTIN · GÜMÜŞ · PIRLANTA', 'Kuyumculuk', 'Saat · Takı'], blade: 'KUYUMCU', boards: [['#111111', '#e7bd52'], ['#7a0f1c', '#ffe08a'], ['#f4ecd8', '#6b4a12']] },
  'kebab-house': { theme: 'doner', words: ['DÖNER · KEBAP · PİDE', 'Ocakbaşı', 'PAKET SERVİS VARDIR', 'ET DÖNER · TAVUK DÖNER', 'Urfa · Adana · Şiş'], blade: 'KEBAP', goods: 'menu', awning: 0.4, boards: [['#c8141b', '#ffffff'], ['#f3c21a', '#a8140f'], ['#1a1512', '#ffb52e'], ['#ffffff', '#b3121b']] },
  'kokorec-shop': { theme: 'doner', words: ['KOKOREÇ · MİDYE', 'Sabaha kadar açık'], blade: 'KOKOREÇ', open: true, goods: 'menu' },
  'lahmacun-pide': { theme: 'doner', words: ['LAHMACUN · PİDE', 'Taş fırın', 'KARADENİZ PİDESİ'], blade: 'PİDE', goods: 'menu', awning: 0.35, boards: [['#fff1d0', '#b3240f'], ['#12406e', '#ffffff'], ['#8a1a12', '#ffe39a']] },
  'lokum-shop': { theme: 'lokum', words: ['LOKUM · ŞEKER · HELVA', "1890'DAN BERİ", 'TURKISH DELIGHT · BAKLAVA', 'Akide şekeri'], blade: 'LOKUM', awning: 0.5, boards: [['#0f4a4a', '#ffe3a3'], ['#f6e6cf', '#7b1e4b'], ['#b5122f', '#fff0cc']] },
  'meatball-shop': { theme: 'doner', words: ['KÖFTE · PİYAZ', 'Izgara köfte'], blade: 'KÖFTE', goods: 'menu', awning: 0.35, boards: [['#ffffff', '#1c6b2b'], ['#b3121b', '#ffffff']] },
  meyhane: { theme: 'bar', words: ['MEYHANE', 'Meze · Balık · Rakı', 'BAR · CANLI MÜZİK', 'BİRA · ŞARAP'], blade: 'BAR', glazed: true, awning: 0.3, boards: [['#101010', '#ff5a3c'], ['#14304a', '#ffd34d'], ['#0f3d2c', '#ffe3a0']], fonts: ['neon', 'neon', 'serif'] },
  patisserie: { theme: 'cakes', words: ['PASTANE', 'Yaş pasta · Kurabiye · Baklava', 'PASTA · KAHVE · DONDURMA', "1957'den beri"], blade: 'PASTANE', glazed: true, awning: 0.55, boards: [['#fdeef0', '#8a2444'], ['#16463f', '#ffe6b5'], ['#ffffff', '#5a1f3d']] },
  pharmacy: { theme: 'pharmacy', words: ['ECZANE'], blade: 'E', glazed: true, boards: [['#ffffff', '#c8102e']], fonts: ['sans'] },
  'repair-garage': { theme: 'garage', words: ['OTO TAMİR · BAKIM', 'Lastik · Balans · Rot', 'OTO ELEKTRİK · KAPORTA', 'Motosiklet servisi', 'Yağ değişimi'], blade: 'OTO', goods: 'tyres', open: true, boards: [['#ffd400', '#111111'], ['#c61a1a', '#ffffff'], ['#ffffff', '#1b2a4a']] },
  shoes: { theme: 'shoes', words: ['AYAKKABI · ÇANTA', 'Deri mamulleri', 'Toptan · Perakende', 'Lostra · Tamir'], goods: 'shoes', awning: 0.2, boards: [['#ffffff', '#c2121a'], ['#121212', '#ffffff'], ['#e8c83a', '#1a1a1a']] },
  'snack-bar': { theme: 'doner', words: ['TOST · HAMBURGER · MEYVE SUYU', 'BÜFE', 'Taze sıkılmış meyve suyu'], blade: 'BÜFE', open: true, goods: 'menu', boards: [['#d7141d', '#ffe100'], ['#ffffff', '#d7141d'], ['#1a7a3a', '#ffffff']], fonts: ['neon', 'display', 'sans'] },
  supermarket: { theme: 'market', words: ['SÜPERMARKET', 'Şarküteri · Manav · Kasap', 'HER GÜN UYGUN FİYAT'], blade: 'MARKET', goods: 'market', boards: [['#f58220', '#ffffff'], ['#ffffff', '#d3121b'], ['#1550a5', '#ffe11a']] },
  'tea-garden': { theme: 'cafe', words: ['ÇAY BAHÇESİ', 'Nargile · Çay · Tavla'], blade: 'ÇAY', goods: 'stools', open: true, awning: 0.6 },
  'tea-house': { theme: 'cafe', words: ['KIRAATHANE', 'ÇAY OCAĞI', 'Çay · Oralet · Okey'], blade: 'ÇAY', goods: 'stools', awning: 0.3, boards: [['#ffffff', '#8a1c1c'], ['#1c4f7a', '#ffffff']] },
  'petrol-station': { theme: 'market', words: ['AKARYAKIT'], glazed: true },
};

/** A trade the player only sees. `places` are the map types it covers. */
export interface StreetTrade extends TradeLook {
  id: string;
  names: readonly string[];
  places?: readonly string[];
  opens: number;
  closes: number;
}

export const STREET_TRADES: readonly StreetTrade[] = [
  { id: 'estate-agent', theme: 'office', places: ['office.estate_agent', 'shop.estate_agent'], names: ['Anahtar Emlak', 'Yuva Gayrimenkul', 'Kapı Komşu Emlak', 'Çatı Emlak', 'Üç Oda Bir Salon', 'Tapu Emlak', 'Kiremit Gayrimenkul', 'Köşe Daire Emlak', 'Balkon Gayrimenkul'], words: ['SATILIK · KİRALIK', 'Emlak danışmanlığı', 'Kiralık daire bulunur'], blade: 'EMLAK', boards: [['#ffcf1a', '#15161a'], ['#b3121b', '#ffffff'], ['#0f3b6b', '#ffffff']], opens: 9, closes: 19 },
  { id: 'optician', theme: 'jewels', places: ['shop.optician', 'shop.hearing_aids'], names: ['Göz Nuru Optik', 'Ufuk Optik', 'Net Optik', 'Berrak Optik', 'Mercek Optik', 'Bakış Optik', 'Işık Optik'], words: ['GÖZLÜK · LENS', 'Numaralı gözlük'], blade: 'OPTİK', glazed: true, boards: [['#ffffff', '#0e6aa8'], ['#0e3a5a', '#ffffff'], ['#15171a', '#9be0f0']], opens: 9, closes: 20 },
  { id: 'travel', theme: 'office', places: ['shop.travel_agency', 'shop.ticket', 'office.travel_agent'], names: ['Yelkovan Turizm', 'Kırlangıç Turizm', 'Boğaz Rüzgârı Turizm', 'Pusula Turizm', 'Yedi Liman Turizm', 'Mavi Bavul Turizm', 'Kervansaray Turizm'], words: ['UÇAK · OTOBÜS BİLETİ', 'TOUR · TICKET · TRANSFER', 'Yurt içi ve yurt dışı turlar'], blade: 'TURİZM', glazed: true, boards: [['#ffffff', '#0b6fb8'], ['#0b5c8a', '#ffe15a'], ['#f28c1a', '#ffffff']], opens: 9, closes: 20 },
  { id: 'dry-cleaner', theme: 'clothes', places: ['shop.dry_cleaning', 'shop.laundry'], names: ['Kar Beyaz', 'Pırıl Kuru Temizleme', 'Kolalı Yaka', 'Ütücü Dede', 'Buhar', 'Tertemiz', 'Lavanta'], words: ['KURU TEMİZLEME · ÜTÜ', 'Halı yıkama · Terzi', 'Aynı gün teslim'], boards: [['#ffffff', '#1585b5'], ['#1a6a9c', '#ffffff']], opens: 8.5, closes: 20 },
  { id: 'tailor', theme: 'clothes', places: ['craft.sewing'], names: ['Makas Terzi', 'İğne İplik', 'Terzi Sami', 'Düğme', 'Son Prova', 'Yüksük Terzi'], words: ['TERZİ · TADİLAT', 'Paça · Fermuar · Daraltma'], boards: [['#efe5cc', '#3b1f14'], ['#274a3a', '#ffffff']], opens: 9, closes: 19 },
  { id: 'curtains', theme: 'carpets', places: ['shop.curtain', 'shop.fabric', 'shop.interior_decoration', 'shop.furniture', 'shop.bed', 'shop.upholsterer', 'craft.upholsterer'], names: ['Tül Perde', 'Saray Perde', 'Desen Perde', 'Yumak Tuhafiye', 'Kadife Döşeme', 'Minder Ev Tekstili', 'Gergef', 'Yastık Yorgan'], words: ['PERDE · TÜL · STOR', 'DÖŞEMELİK KUMAŞ', 'Ev tekstili · Çeyiz'], glazed: true, boards: [['#7a1f3a', '#ffe9d0'], ['#ffffff', '#6a2a5a'], ['#d9c49a', '#3a2412']], opens: 9, closes: 20 },
  { id: 'haberdashery', theme: 'market', places: ['shop.sewing', 'shop.haberdashery'], names: ['Bobin Tuhafiye', 'Boncuk Tuhafiye', 'Çıtçıt', 'Rengârenk İplik', 'Kurdele Tuhafiye', 'Dantel'], words: ['TUHAFİYE · DÜĞME · FERMUAR', 'Yün · İplik · Boncuk', 'TOPTAN AKSESUAR'], goods: 'nothing', boards: [['#ffffff', '#b3126a'], ['#5a2a8a', '#ffffff']], opens: 9, closes: 19.5 },
  { id: 'wholesale-bags', theme: 'shoes', names: ['Kösele Çanta', 'Valiz Dünyası', 'Heybe', 'Tahtakale Çanta Pazarı', 'Sırt Sırta Çanta', 'Fermuar Çanta'], words: ['ÇANTA · VALİZ · KEMER', 'TOPTAN · PERAKENDE'], goods: 'clothes', boards: [['#d81e2a', '#ffffff'], ['#ffd21a', '#141414'], ['#ffffff', '#141414']], opens: 8.5, closes: 19 },
  { id: 'toys-party', theme: 'souvenirs', names: ['Balon Parti', 'Şenlik Oyuncak', 'Topaç Oyuncak', 'Uçurtma', 'Konfeti Süs', 'Bilye Oyuncak'], words: ['OYUNCAK · PARTİ · SÜS', 'Doğum günü malzemeleri', 'TOPTAN OYUNCAK'], goods: 'souvenirs', boards: [['#ff5a1f', '#ffffff'], ['#1c8fd6', '#fff04a'], ['#e0218a', '#ffffff']], opens: 9, closes: 19.5 },
  { id: 'packaging', theme: 'hardware', names: ['Koli Bant', 'Poşet Ambalaj', 'Kutu Ambalaj', 'Naylon Pazarı', 'Rulo Ambalaj'], words: ['AMBALAJ · KOLİ · POŞET', 'TOPTAN SATIŞ', 'Plastik · Kâğıt ürünleri'], goods: 'hardware', boards: [['#0c7a4a', '#ffffff'], ['#ffffff', '#0a4a9a']], opens: 8.5, closes: 18.5 },
  { id: 'cosmetics', theme: 'pharmacy', places: ['shop.beauty_supply', 'shop.massage', 'shop.tattoo'], names: ['Ayna', 'Lale Kozmetik', 'Allık Parfümeri', 'Esans', 'Gül Suyu Kozmetik', 'Rimel'], words: ['KOZMETİK · PARFÜM', 'Güzellik ürünleri'], glazed: true, boards: [['#e7327c', '#ffffff'], ['#14121a', '#ff9ec4'], ['#ffffff', '#a3166a']], opens: 9.5, closes: 21 },
  { id: 'lottery', theme: 'office', places: ['shop.lottery', 'shop.bookmaker'], names: ['Şans Durağı', 'Uğurlu Köşe', 'Yıldız Şans', 'Dört Yapraklı Yonca'], words: ['ŞANS OYUNLARI', 'Piyango bileti bulunur'], blade: 'ŞANS', boards: [['#0b7a3a', '#ffe81a'], ['#ffd800', '#c0151c']], opens: 9, closes: 23 },
  { id: 'exchange', theme: 'office', names: ['Beş Kuruş Döviz', 'Kambiyo Döviz', 'Kese Döviz', 'Galata Kambiyo', 'Liman Döviz'], words: ['DÖVİZ · EXCHANGE', 'KOMİSYONSUZ · NO COMMISSION', 'ALTIN · DÖVİZ'], blade: 'DÖVİZ', boards: [['#0a5a36', '#ffffff'], ['#ffcc00', '#111111']], opens: 9, closes: 20 },
  { id: 'music-shop', theme: 'souvenirs', places: ['shop.musical_instrument'], names: ['Mızrap Müzik', 'Bam Teli', 'Tını Müzik', 'Akort', 'Re Majör', 'Perde Saz Evi'], words: ['SAZ · GİTAR · UD', 'Müzik aletleri · Tamir'], blade: 'MÜZİK', boards: [['#2a1a12', '#f2c46a'], ['#f2e4c6', '#7a1f14']], opens: 10, closes: 20 },
  { id: 'appliances', theme: 'phones', places: ['shop.appliance', 'shop.electrical_goods'], names: ['Fişek Elektrik', 'Prizma Ev Aletleri', 'Sigorta Elektrik', 'Amper Elektrik', 'Buzluk Beyaz Eşya'], words: ['BEYAZ EŞYA · SERVİS', 'Avize · Kablo · Ampul'], glazed: true, boards: [['#ffffff', '#c8141b'], ['#0a4fa3', '#ffffff']], opens: 9, closes: 20 },
];

/** Plates of offices on the upper floors. */
export const OFFICES: readonly string[] = [
  'AVUKATLIK BÜROSU', 'DİŞ POLİKLİNİĞİ', 'MALİ MÜŞAVİR', 'İNGİLİZCE KURSU', 'SİGORTA ACENTESİ', 'MİMARLIK OFİSİ', 'GÜZELLİK MERKEZİ', 'PİLATES STÜDYOSU', 'ETÜT MERKEZİ', 'TERZİ · 1. KAT', 'BİLARDO SALONU', 'NOTER',
  'SÜRÜCÜ KURSU', 'TERCÜME BÜROSU', 'PSİKOLOJİK DANIŞMANLIK', 'DANS KURSU', 'MATBAA · DAVETİYE', 'FOTOĞRAF STÜDYOSU', 'BAĞLAMA KURSU', 'BİLGİSAYAR KURSU', 'DİKİŞ NAKIŞ KURSU', 'LAZER EPİLASYON', 'KUAFÖR · 2. KAT', 'GÖZ HASTALIKLARI',
];
