import type { LatLon, LocalText } from '@contracts';

/** Latitude, longitude, metres over the ground, hint in Turkish and English. */
export type Row = readonly [lat: number, lon: number, y: number, tr: string, en: string];

export interface Place { at: LatLon; y: number; hint: LocalText }

export const place = ([lat, lon, y, tr, en]: Row): Place => ({ at: [lat, lon], y, hint: { tr, en } });

/** Beads for the parts of the city whose districts have none of their own yet: quays, stairs, parks, towers. */
export const BEADS: readonly Row[] = [
  [41.02292, 28.97387, 1.2, 'Karaköy’de vapur halatlarının dibinde.', 'By the ferry ropes at Karaköy.'], [41.02484, 28.97343, 1.4, 'Kamondo Merdivenleri’nin kıvrımında.', 'Where the Camondo Steps bend.'],
  [41.02640, 28.98280, 1.2, 'Tophane’de saat kulesinin gölgesinde.', 'In the shade of the Tophane clock tower.'], [41.02860, 28.98374, 1.5, 'Cihangir’e çıkan boyalı merdivende.', 'On the painted stairs up to Cihangir.'],
  [41.03180, 28.98334, 1.3, 'Cihangir’de kedilerin toplandığı duvarda.', 'On the wall where the cats of Cihangir meet.'], [41.03400, 28.97850, 1.4, 'İstiklal’de tramvayın döndüğü yere yakın.', 'Near the bend of the İstiklal tram.'],
  [41.02709, 28.97389, 1.4, 'Tünel Meydanı’nda, sazcıların önünde.', 'On Tünel Square, by the saz shops.'], [41.04120, 29.00680, 1.2, 'Beşiktaş iskelesinde bilet kuyruğunun yanında.', 'Beside the ticket queue at Beşiktaş pier.'],
  [41.04360, 29.00480, 1.4, 'Beşiktaş çarşısında kartalın kanadının altında.', 'Under the eagle’s wing in Beşiktaş market.'], [41.04880, 29.01481, 1.3, 'Yıldız Parkı’nda yokuşun nefes aldığı yerde.', 'In Yıldız Park, where the hill takes a breath.'],
  [41.05008, 29.01077, 1.3, 'Yıldız’da gölün kıyısında, ördeklere yakın.', 'By the pond in Yıldız, close to the ducks.'], [41.05610, 29.03487, 1.2, 'Kuruçeşme’de teknelerin bağlandığı yerde.', 'Where the boats tie up in Kuruçeşme.'],
  [41.06757, 29.04381, 1.2, 'Arnavutköy’de akıntının en hızlı olduğu burunda.', 'On the point at Arnavutköy where the current races.'], [41.07698, 29.04397, 1.2, 'Bebek Parkı’nda çınarın altında.', 'Under the plane tree in Bebek Park.'],
  [41.08425, 29.05540, 1.3, 'Rumeli Hisarı’nın denize bakan duvarında.', 'On the seaward wall of the Rumeli fortress.'], [41.09250, 29.05509, 1.2, 'Baltalimanı’nda köprü ayağının altında.', 'Below the bridge pier in Baltalimanı.'],
  [41.10720, 29.05510, 1.2, 'Emirgan’da çay bahçesinin önünde.', 'In front of the tea garden in Emirgan.'], [41.10880, 29.05280, 1.3, 'Emirgan Korusu’nda lale tarhlarının arasında.', 'Between the tulip beds of Emirgan Grove.'],
  [41.02650, 29.01537, 1.2, 'Üsküdar iskelesinde, Mihrimah’ın önünde.', 'At Üsküdar pier, before the Mihrimah mosque.'], [41.02554, 29.01177, 1.2, 'Şemsi Paşa’da, kuşların konmadığı kubbenin yanında.', 'By Şemsi Paşa, whose dome no bird dares to land on.'],
  [41.03496, 29.02986, 1.3, 'Kuzguncuk’ta renkli evlerin merdiveninde.', 'On the steps between the coloured houses of Kuzguncuk.'], [41.03670, 29.03197, 1.3, 'Kuzguncuk bostanında kabakların arasında.', 'Among the pumpkins of the Kuzguncuk garden.'],
  [41.05120, 29.05314, 1.2, 'Çengelköy’de ulu çınarın kolunun altında.', 'Under the arm of the great plane tree in Çengelköy.'], [41.06282, 29.05770, 1.2, 'Kuleli’nin önünden geçen yolda.', 'On the road past the twin towers of Kuleli.'],
  [41.08195, 29.06668, 1.3, 'Anadolu Hisarı’nda derenin ağzında.', 'At the mouth of the stream by the Anatolian fortress.'], [41.02790, 29.06840, 1.4, 'Çamlıca Tepesi’nde şehir ayaklarının altındayken.', 'On Çamlıca hill, with the city at your feet.'],
  [41.03424, 29.06971, 1.3, 'Büyük Çamlıca’da caminin avlusunda.', 'In the courtyard of the Çamlıca mosque.'], [40.99680, 29.01880, 1.3, 'Haydarpaşa’nın denize inen basamaklarında.', 'On the steps of Haydarpaşa that go down to the sea.'],
  [40.99236, 29.02326, 1.2, 'Kadıköy iskelesinde mendireğe bakarken.', 'At Kadıköy pier, facing the breakwater.'], [40.99038, 29.02867, 1.4, 'Boğa heykelinin boynuzuna yakın.', 'Close to the horn of the bull.'],
  [40.98826, 29.02627, 1.4, 'Kadıköy çarşısında turşucunun köşesinde.', 'By the pickle shop in Kadıköy market.'], [40.98100, 29.02350, 1.2, 'Moda’da gün batımı seyredilen kayalıkta.', 'On the rocks in Moda where people watch the sunset.'],
  [40.97937, 29.02769, 1.2, 'Moda iskelesinin ucunda.', 'At the end of Moda pier.'], [40.98760, 29.03690, 1.4, 'Kadıköy’de stadın çevresinde, sarı lacivert duvarda.', 'Near the stadium, on the yellow and blue wall.'],
  [40.96427, 29.06406, 1.2, 'Caddebostan sahilinde kumla çimin buluştuğu yerde.', 'Where sand meets lawn on Caddebostan beach.'], [40.97030, 29.03787, 1.2, 'Kalamış’ta yelkenlerin arasında.', 'Among the sails of Kalamış.'],
  [41.02933, 28.95046, 1.3, 'Balat’ta çamaşır iplerinin altında.', 'Under the washing lines of Balat.'], [41.03010, 28.94974, 1.4, 'Fener’de kırmızı okula çıkan yokuşta.', 'On the hill up to the red school in Fener.'],
  [41.03160, 28.94674, 1.2, 'Balat’ta demir kilisenin bahçe duvarında.', 'On the garden wall of the iron church.'], [41.05367, 28.93374, 1.3, 'Eyüp’te tepeye çıkan mezarlık yolunda.', 'On the path through the cemetery above Eyüp.'],
  [41.05415, 28.93292, 1.3, 'Piyer Loti’de kahve içilen terasta.', 'On the terrace where Pierre Loti drank his coffee.'], [41.03850, 28.94000, 1.3, 'Ayvansaray’da surların denize indiği yerde.', 'Where the walls meet the water at Ayvansaray.'],
  [41.02870, 28.93627, 1.4, 'Edirnekapı’da Mihrimah’ın surlarına bakan köşede.', 'At Edirnekapı, on the corner facing the walls.'], [41.01986, 28.95013, 1.3, 'Fatih Camii’nin geniş avlusunda.', 'In the wide court of the Fatih mosque.'],
  [41.01610, 28.95544, 1.4, 'Bozdoğan Kemeri’nin bir gözünde.', 'Under an arch of the Valens aqueduct.'], [41.01060, 28.96810, 1.4, 'Kapalıçarşı’nın kapısında, kalabalığın aktığı yerde.', 'At a gate of the Grand Bazaar, where the crowd flows.'],
  [41.01100, 28.96444, 1.3, 'Beyazıt Meydanı’nda güvercinlerin arasında.', 'Among the pigeons of Beyazıt Square.'], [41.00404, 28.95194, 1.3, 'Yenikapı’da eski limanın üstünde.', 'Above the old harbour of Yenikapı.'],
  [40.99377, 28.92306, 1.4, 'Yedikule’nin altın kapısında.', 'At the Golden Gate of Yedikule.'], [41.00200, 28.97400, 1.2, 'Cankurtaran’da surla deniz arasında.', 'Between the wall and the sea at Cankurtaran.'],
];

/** Views worth a picture. Districts add their viewpoints; these fill up to fifty. */
export const VIEWS: readonly Row[] = [
  [41.02176, 28.97477, 0, 'Karaköy’den tarihî yarımada', 'The old city from Karaköy'], [41.01800, 28.97120, 0, 'Eminönü’den Galata', 'Galata from Eminönü'], [41.01640, 28.96480, 0, 'Süleymaniye’den Haliç', 'The Golden Horn from Süleymaniye'],
  [41.00640, 28.97664, 0, 'Meydandan altı minare', 'Six minarets from the square'], [41.00817, 28.97965, 0, 'Çeşmeden Ayasofya', 'Hagia Sophia from the fountain'], [41.01423, 28.98541, 0, 'Sarayburnu’ndan Boğaz’ın ağzı', 'The mouth of the Bosphorus from Seraglio Point'],
  [41.03386, 28.98637, 0, 'Fındıklı’dan karşı kıyı', 'The other shore from Fındıklı'], [41.03170, 28.98424, 0, 'Cihangir merdiveninden Kız Kulesi', 'The Maiden’s Tower from the Cihangir steps'], [41.03860, 28.99760, 0, 'Dolmabahçe Saat Kulesi', 'Dolmabahçe Clock Tower'],
  [41.04739, 29.02554, 0, 'Ortaköy: cami ve köprü', 'Ortaköy: the mosque and the bridge'], [41.06800, 29.04420, 0, 'Arnavutköy yalıları', 'The mansions of Arnavutköy'], [41.07774, 29.04439, 0, 'Bebek koyu', 'Bebek bay'],
  [41.08540, 29.05669, 0, 'Hisardan ikinci köprü', 'The second bridge from the fortress'], [41.05456, 28.93276, 0, 'Piyer Loti’den Haliç', 'The Golden Horn from Pierre Loti'], [41.02973, 28.94925, 0, 'Balat’ın renkli evleri', 'The coloured houses of Balat'],
  [41.02107, 29.00886, 0, 'Salacak’tan Kız Kulesi', 'The Maiden’s Tower from Salacak'], [41.02613, 29.01215, 0, 'Üsküdar’dan gün batımı', 'Sunset from Üsküdar'], [41.02813, 29.06843, 0, 'Çamlıca’dan bütün şehir', 'The whole city from Çamlıca'],
  [41.03488, 29.03025, 0, 'Kuzguncuk sokağı', 'A street in Kuzguncuk'], [41.05165, 29.05268, 0, 'Çengelköy’den köprü', 'The bridge from Çengelköy'], [40.99630, 29.01900, 0, 'Haydarpaşa Garı', 'Haydarpaşa Station'],
  [40.98078, 29.02327, 0, 'Moda burnundan Adalar', 'The islands from Moda point'], [40.99313, 29.02267, 0, 'Kadıköy vapurları', 'The ferries of Kadıköy'], [40.96422, 29.06497, 0, 'Caddebostan’dan gün batımı', 'Sunset from Caddebostan'],
  [41.01573, 28.95561, 0, 'Bozdoğan Kemeri ve trafik', 'The aqueduct and the traffic'], [41.02558, 28.97366, 0, 'Dar sokaktan Galata Kulesi', 'Galata Tower down a narrow street'], [41.03690, 28.98510, 0, 'Taksim Meydanı', 'Taksim Square'],
  [41.03330, 28.97760, 0, 'İstiklal’in kalabalığı', 'The crowds of İstiklal'], [40.99350, 28.92260, 0, 'Yedikule surları', 'The walls of Yedikule'], [41.01137, 28.96391, 0, 'Beyazıt Meydanı ve kapı', 'Beyazıt Square and its gate'],
  [41.04960, 29.01430, 0, 'Yıldız Parkı’nın yokuşu', 'The hill of Yıldız Park'], [41.10780, 29.05440, 0, 'Emirgan Korusu', 'Emirgan Grove'], [41.00878, 29.01227, 0, 'Harem’den Sarayburnu', 'Seraglio Point from Harem'],
];

/** Radio cassettes: title and artist are invented. */
export interface Tape { title: string; artist: string }
export const TAPES: ReadonlyArray<readonly [...Row, title: string, artist: string]> = [
  [41.03620, 28.98341, 0.9, 'Taksim’de eski plakçının önünde', 'By the old record shop in Taksim', 'Boğaz Geceleri', 'Nevin Işıl'], [41.02605, 28.97258, 0.9, 'Şişhane yokuşunda bir basamakta', 'On a step of the Şişhane hill', 'Dolmuşun Arka Koltuğu', 'Grup Pena'],
  [41.02200, 28.97560, 0.9, 'Karaköy’de hırdavatçıların arasında', 'Among the hardware shops of Karaköy', 'Martı Dediğin', 'Sahil Orkestrası'], [41.01650, 28.97031, 0.9, 'Mısır Çarşısı’nın yan kapısında', 'At the side door of the Spice Bazaar', 'Baharat', 'Zerrin Demirkan'],
  [41.01330, 28.97380, 0.9, 'Sirkeci’de peronun ucunda', 'At the end of the platform in Sirkeci', 'Son Tren 23.40', 'Kemal Tuna'], [41.00930, 28.97124, 0.9, 'Çemberlitaş’ta sütunun dibinde', 'At the foot of the burnt column', 'Yanık Sütun', 'Anadolu Fırtınası'],
  [41.01010, 28.96660, 0.9, 'Kapalıçarşı’nın halıcılar kapısında', 'At the carpet sellers’ gate of the bazaar', 'Halı Dokuyan Kız', 'Safiye Narin'], [41.00458, 28.97722, 0.9, 'Sultanahmet’in arka sokağında', 'In a back street of Sultanahmet', 'Pansiyon', 'Leyla ve Kiracılar'],
  [41.00345, 28.97967, 0.9, 'Cankurtaran’da tren yolunun altında', 'Under the railway in Cankurtaran', 'Rayların Altı', 'Dört Vagon'], [41.01910, 28.94804, 0.9, 'Fatih’te çarşamba pazarının köşesinde', 'On the corner of the Wednesday market', 'Pazar Arabası', 'Neşeli Hüseyin'],
  [41.02860, 28.94890, 0.9, 'Balat’ta antikacının önünde', 'By the antique dealer in Balat', 'Çatlak Fincan', 'Müzeyyen Taş'], [41.04710, 28.93370, 0.9, 'Eyüp çarşısında oyuncakçılarda', 'By the toy sellers of Eyüp', 'Teneke Trampet', 'Oyuncak Müzesi'],
  [41.03890, 28.98570, 0.9, 'Gezi Parkı’nda bir bankın altında', 'Under a bench in Gezi Park', 'Bank Üstü', 'Mavi Kapşon'], [41.04370, 28.98744, 0.9, 'Harbiye’de konser salonunun arkasında', 'Behind the concert hall in Harbiye', 'Kulis', 'Senfonik Dolmuş'],
  [41.04800, 28.99217, 0.9, 'Nişantaşı’nda vitrinlerin önünde', 'In front of the windows of Nişantaşı', 'Kürk Manto Yok', 'Ajda Pektunç'], [41.04250, 29.00840, 0.9, 'Beşiktaş’ta balık pazarında', 'In the fish market of Beşiktaş', 'Balık Pazarı Bülteni', 'Siyah Beyaz'],
  [41.04790, 29.02680, 0.9, 'Ortaköy’de tezgâhların arkasında', 'Behind the stalls of Ortaköy', 'Kumpir Tango', 'Dolgun Altılı'], [41.07640, 29.04314, 0.9, 'Bebek’te tekne iskelesinde', 'On the boat landing in Bebek', 'Yelken Fora', 'Koy Çocukları'],
  [41.02530, 29.01640, 0.9, 'Üsküdar’da kitapçılar sokağında', 'In the bookshop street of Üsküdar', 'Üsküdar’a Gelirken', 'Yağmur Takımı'], [41.02044, 29.01157, 0.9, 'Salacak’ta eski evin duvarında', 'On the wall of an old house in Salacak', 'Fener Işığı', 'Kule Bekçileri'],
  [41.03420, 29.02901, 0.9, 'Kuzguncuk’ta fırının kapısında', 'At the door of the Kuzguncuk bakery', 'Sıcak Pide', 'Mahalle Korosu'], [40.99122, 29.02492, 0.9, 'Kadıköy’de rıhtım büfesinin yanında', 'Beside the kiosk on Kadıköy quay', 'Rıhtım Rock', 'Mendirek'],
  [40.98720, 29.02930, 0.9, 'Kadıköy’de plakçılar pasajında', 'In the record arcade of Kadıköy', 'Kırk Beşlik', 'Pasaj Psikedelik'], [40.98385, 29.02602, 0.9, 'Moda’da nostaljik tramvay durağında', 'At the old tram stop in Moda', 'Çın Çın', 'Vatman'],
  [40.98623, 29.02281, 0.9, 'Moda sahilinde bisiklet yolunda', 'On the bicycle path in Moda', 'Rüzgâra Karşı', 'İki Teker'], [40.99720, 29.02130, 0.9, 'Haydarpaşa’da bekleme salonunun önünde', 'By the waiting room of Haydarpaşa', 'Tahta Bavul', 'Gurbet Radyosu'],
  [40.96730, 29.05890, 0.9, 'Bağdat Caddesi’nde klasik arabaların arasında', 'Among the old cars of Bağdat Avenue', 'Cadde Turu', 'Üstü Açık'], [41.02941, 29.06624, 0.9, 'Çamlıca’da radyo vericisinin çitinde', 'On the fence of the Çamlıca transmitter', 'Parazit', 'Frekans 88'],
  [41.03083, 28.97316, 0.9, 'Tepebaşı’nda otelin köşesinde', 'On the hotel corner in Tepebaşı', 'Şark Ekspresi Blues', 'Agatha’nın Bavulu'], [41.03212, 28.98017, 0.9, 'Çukurcuma’da eskicinin tezgâhında', 'On a junk stall in Çukurcuma', 'Eskiler Alırım', 'Hurdacı Funk'],
];
