import type { LatLon, LocalText } from '@contracts';

export interface Sight { id: string; name: LocalText; at: LatLon; /** Metres above the sea of what one looks at. */ y: number; about: LocalText }

const sight = (id: string, tr: string, en: string, lat: number, lon: number, y: number, aboutTr: string, aboutEn: string): Sight => ({ id, name: { tr, en }, at: [lat, lon], y, about: { tr: aboutTr, en: aboutEn } });

/** The skyline from both shores. */
export const SIGHTS: readonly Sight[] = [
  sight('galata', 'Galata Kulesi', 'Galata Tower', 41.02563, 28.97421, 85, 'Külahı 1967’de geri geldi; ondan önce yüz yıl şapkasızdı.', 'Its pointed hat came back in 1967, after a century without one.'),
  sight('ayasofya', 'Ayasofya', 'Hagia Sophia', 41.0086, 28.98, 85, 'Kubbesi göğe asılı gibi durur, 537’den beri.', 'Its dome has seemed to hang from the sky since 537.'),
  sight('sultanahmet', 'Sultanahmet Camii', 'Blue Mosque', 41.00541, 28.97682, 75, 'Altı minaresi var; say istersen.', 'Six minarets. Go on, count them.'),
  sight('topkapi', 'Topkapı Sarayı', 'Topkapı Palace', 41.01165, 28.98335, 70, 'Adalet Kulesi şehre bakar, şehir de ona.', 'The Tower of Justice watches the city, and the city watches back.'),
  sight('suleymaniye', 'Süleymaniye Camii', 'Süleymaniye Mosque', 41.01612, 28.96394, 100, 'Sinan’ın “kalfalık eserim” dediği yer.', 'Sinan called it the work of his journeyman years.'),
  sight('yenicami', 'Yeni Cami', 'New Mosque', 41.01685, 28.97157, 40, 'Adı yeni, kendi 1665’ten.', 'New by name, finished in 1665.'),
  sight('kizkulesi', 'Kız Kulesi', 'Maiden’s Tower', 41.02112, 29.00412, 14, 'Yılanlı sepet hikâyesini herkes bilir.', 'Everybody knows the story of the snake in the basket.'),
  sight('dolmabahce', 'Dolmabahçe Sarayı', 'Dolmabahçe Palace', 41.03914, 29.00047, 25, '285 oda, 1 saat: dokuzu beş geçe.', '285 rooms, and one clock that says five past nine.'),
  sight('ortakoy', 'Ortaköy Camii', 'Ortaköy Mosque', 41.04727, 29.02695, 25, 'Denize en yakın namaz, en güzel fotoğraf.', 'The mosque closest to the water, and the best picture.'),
  sight('kopru1', '15 Temmuz Şehitler Köprüsü', '15 July Martyrs Bridge', 41.04549, 29.03427, 105, 'İki kıta arası 1560 metre, trafikte iki saat.', '1,560 metres between two continents, two hours in traffic.'),
  sight('kopru2', 'Fatih Sultan Mehmet Köprüsü', 'Fatih Sultan Mehmet Bridge', 41.09126, 29.06122, 105, 'Boğaz’ın en dar yerine yakın, Rumeli Hisarı’nın hemen kuzeyinde.', 'Near the narrowest part of the strait, just north of the Rumeli fortress.'),
  sight('camlica-kule', 'Çamlıca Kulesi', 'Çamlıca Tower', 41.02799, 29.06862, 500, '369 metre; bulutun içinden yayın yapar.', '369 metres high; it broadcasts from inside the clouds.'),
  sight('camlica-cami', 'Çamlıca Camii', 'Çamlıca Mosque', 41.03453, 29.07035, 300, 'Şehrin en büyüğü, tepesinden belli.', 'The largest in the city, as the hill shows.'),
  sight('haydarpasa', 'Haydarpaşa Garı', 'Haydarpaşa Station', 40.9966, 29.01934, 25, 'Anadolu’dan gelen herkes denizi ilk buradan gördü.', 'Everyone who came from Anatolia saw the sea from its steps.'),
  sight('selimiye', 'Selimiye Kışlası', 'Selimiye Barracks', 41.00886, 29.01637, 50, 'Florence Nightingale koridorlarında lambayla dolaştı.', 'Florence Nightingale walked its corridors with her lamp.'),
  sight('beylerbeyi', 'Beylerbeyi Sarayı', 'Beylerbeyi Palace', 41.04273, 29.04, 18, 'Yazlık dediğin böyle olur.', 'Now that is a summer house.'),
  sight('rumeli', 'Rumeli Hisarı', 'Rumeli Fortress', 41.08472, 29.05611, 60, 'Dört ayda bitti; hangi inşaat dört ayda biter?', 'Built in four months. Which building site manages that today?'),
  sight('fatih', 'Fatih Camii', 'Fatih Mosque', 41.01972, 28.94972, 100, 'Fatih Sultan Mehmet burada yatar.', 'Mehmed the Conqueror lies here.'),
  sight('sapphire', 'Levent kuleleri', 'Levent towers', 41.0852, 29.0061, 280, 'Öğle arası asansör sırası sekiz dakika.', 'The lunch queue for the lift takes eight minutes.'),
  sight('adalar', 'Büyükada', 'Büyükada, Princes’ Islands', 40.857, 29.12, 160, 'Tepesindeki kiliseye çıplak ayak çıkılır.', 'People climb barefoot to the church on its top.'),
  sight('mihrimah', 'Mihrimah Sultan Camii', 'Mihrimah Sultan Mosque', 41.0269, 29.0161, 40, 'Üsküdar iskelesine inenlere ilk selamı o verir.', 'The first to greet whoever lands at Üsküdar.'),
  sight('beyazit', 'Beyazıt Yangın Kulesi', 'Beyazıt Fire Tower', 41.01276, 28.96425, 140, 'Işığının rengi yarının havasını söyler.', 'The colour of its light tells tomorrow’s weather.'),
];
