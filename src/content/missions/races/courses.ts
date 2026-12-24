import type { LatLon, LocalText } from '@contracts';
import type { RaceCourse } from '@contracts/ext/missions.ts';
import { t } from '../words.ts';

export interface RaceEntry {
  name: LocalText;
  about: LocalText;
  course: RaceCourse;
  money: number;
  /** Hour the race is run at; absent = now. */
  hour?: number;
  /** Glow in the street, where the course itself begins on water or in the air. */
  start?: LatLon;
  /** Two voices on the start line. */
  talk: ReadonlyArray<readonly [who: string, text: LocalText]>;
  requires?: readonly string[];
}

/** Every course is checked on the real road graph and the real water by `routes.city.test.ts` of the missions module. */
export const RACES: readonly RaceEntry[] = [
  {
    name: t('Bağdat Caddesi Gecesi', 'Bağdat Avenue by Night'), about: t('Vitrinler yanıyor, cadde bizim.', 'The shop windows are lit and the avenue is ours.'), money: 4000, hour: 23.5,
    start: [40.95334, 29.09537],
    course: { id: 'race-bagdat', kind: 'road', via: [[40.95334, 29.09537], [40.95683, 29.08803], [40.96455, 29.07302], [40.97230, 29.05832], [40.97930, 29.04490]], vehicle: 'atmaca-tuned', color: '#d8232a', rivals: ['drift-silva', 'pony-gt', 'karera-9', 'gt3-racer'], pace: 0.74 },
    talk: [['Tolga', t('Cadde boş, polis çayda. Var mısın?', 'The avenue is empty and the police are having tea. Are you in?')], ['Selin', t('Kaybeden kumpir ısmarlar, baştan söyleyeyim.', 'The loser buys the baked potatoes, just so you know.')]],
  },
  {
    name: t('Boğaz Yolu', 'The Bosphorus Road'), about: t('Ortaköy\'den İstinye\'ye, deniz hep sağında.', 'From Ortaköy to İstinye with the sea always on your right.'), money: 5000, hour: 6,
    course: { id: 'race-bogaz', kind: 'road', via: [[41.04867, 29.02667], [41.06760, 29.04305], [41.07732, 29.04351], [41.08501, 29.05695], [41.10367, 29.05633]], vehicle: 'focal-hatch', rivals: ['clia-hatch', 'rally-hatch', 'miyata', 'karera-9'], pace: 0.74 },
    talk: [['Selin', t('Virajda denize bakan denize uçar, haberin olsun.', 'Look at the sea in the bends and you end up in it. You have been warned.')], ['Kaptan Nuri', t('Balıkçılara dikkat et evladım, oltalar yola taşıyor!', 'Mind the anglers, my child, their rods hang over the road!')]],
  },
  {
    name: t('Levent Kuleleri', 'The Towers of Levent'), about: t('Büyükdere Caddesi\'nde plazaların arasında.', 'Along Büyükdere Avenue between the office towers.'), money: 6000, hour: 21.5,
    course: { id: 'race-levent', kind: 'road', via: [[41.06717, 29.01367], [41.08028, 29.01106], [41.09353, 29.00546], [41.10757, 29.01688]], vehicle: 'supercar-falcon', color: '#f0b400', rivals: ['cavallo-296', 'toro-v12', 'muscle-69', 'touring-car'], pace: 0.7 },
    talk: [['Cem', t('Gündüz burada saatte üç kilometre gidiyorum. Bu gece intikam gecesi.', 'By day I crawl here at three kilometres an hour. Tonight I take revenge.')]],
  },
  {
    name: t('Surların Çevresi', 'Along the Land Walls'), about: t('Yedikule\'den Ayvansaray\'a, bin altı yüz yıllık duvarın dibinden.', 'From Yedikule to Ayvansaray beside a wall sixteen centuries old.'), money: 4500,
    course: { id: 'race-walls', kind: 'road', via: [[40.99446, 28.92064], [41.00705, 28.92136], [41.01868, 28.92301], [41.02997, 28.93414], [41.03936, 28.94323]], vehicle: 'haci-124', color: '#f2efe6', rivals: ['anatol-s16', 'haci-124', 'toroslu-12', 'egeli-sedan'], pace: 0.72 },
    talk: [['Rıza Usta', t('Hacı dediğin böyle ses çıkarır. Dinle bak, senfoni!', 'That is how a proper Hacı sounds. Listen to it, a symphony!')], ['Tolga', t('Usta o egzoz değil, bagaj kapağı.', 'That is not the exhaust, master, that is the boot lid.')]],
  },
  {
    name: t('İki Köprü', 'Two Bridges'), about: t('Avrupa\'dan Asya\'ya, sonra geri: iki kıta, iki köprü. Uzun soluklu.', 'Europe to Asia and back again: two continents, two bridges. The long one.'), money: 9000,
    course: { id: 'race-bridges', kind: 'road', via: [[41.06133, 29.01124], [41.04562, 29.03438], [41.09139, 29.06151], [41.0922, 29.0530]], vehicle: 'karera-9', rivals: ['gt3-racer', 'supercar-falcon', 'pony-gt', 'nevera', 'touring-car'], pace: 0.68 },
    talk: [['Selin', t('Köprüde trafik yoksa ya bayramdır ya biz varız.', 'If there is no traffic on the bridge it is either a holiday or it is us.')]],
  },
  {
    name: t('Büyükada Bisiklet Turu', 'Büyükada Bicycle Tour'), about: t('Araba yok, motor yok. Çamlar, faytonsuz yollar ve bacakların.', 'No cars, no engines. Pines, quiet lanes and your legs.'), money: 2500, hour: 9,
    course: { id: 'race-island', kind: 'road', via: [[40.87158, 29.12627], [40.86924, 29.11785], [40.86250, 29.1190]], vehicle: 'city-bike', rivals: ['mountain-bike', 'city-bike', 'mountain-bike', 'city-bike'], pace: 0.78, paths: true },
    talk: [['Madam Eleni', t('Elli senedir bu yokuşu çıkarım. Sen de çıkarsın, hadi bakalım.', 'I have cycled up this hill for fifty years. You will manage, off you go.')]],
  },
  {
    name: t('Orman Kenarı Rallisi', 'Forest Edge Rally'), about: t('Belgrad Ormanı\'na doğru, Fatih Ormanı\'nın dar yollarında.', 'Towards Belgrade Forest on the narrow lanes of Fatih Forest.'), money: 6000, hour: 8,
    course: { id: 'race-forest', kind: 'road', via: [[41.10815, 29.02922], [41.11461, 29.03247], [41.11969, 29.02534]], vehicle: 'rally-hatch', rivals: ['rally-hatch', 'atmaca-tuned', 'clia-hatch', 'focal-hatch'], pace: 0.72, paths: true },
    talk: [['Hakan', t('Notlarımı evde unuttum. "Sola, sonra yine sola" gibi bir şeydi.', 'I left my pace notes at home. It was something like "left, then left again".')]],
  },
  {
    name: t('Sahil Yolu', 'The Shore Road'), about: t('Yenikapı\'dan Sarayburnu\'na, surla deniz arasında.', 'From Yenikapı to the Seraglio Point between the sea wall and the sea.'), money: 4000,
    course: { id: 'race-shore', kind: 'road', via: [[41.0030, 28.9543], [41.0159, 28.9852]], vehicle: 'superbike', rivals: ['enduro', 'superbike', 'chopper', 'vespina'], pace: 0.68 },
    talk: [['Melis', t('Kaskını tak, saçın bozulsun. Kafan bozulmasın.', 'Put your helmet on. Better messy hair than a messy head.')]],
  },
  {
    name: t('Haliç Turu', 'Round the Golden Horn'), about: t('Karaköy\'den başla, Eyüp\'ten dön, Balat\'ta bitir.', 'Start in Karaköy, turn at Eyüp, finish in Balat.'), money: 7000,
    course: { id: 'race-halic', kind: 'road', via: [[41.02430, 28.97256], [41.03223, 28.96427], [41.04637, 28.94519], [41.03286, 28.94608]], vehicle: 'atmaca-sedan', rivals: ['egeli-sedan', 'atmaca-wagon', 'police-sedan', 'focal-hatch'], pace: 0.72 },
    talk: [['Tolga', t('Balat\'ta çamaşırlara takılma, geçen sefer bir çarşafla bitirdim.', 'Watch out for the washing in Balat, last time I finished with a bed sheet.')]],
  },
  {
    name: t('Çamlıca Tırmanışı', 'Çamlıca Hill Climb'), about: t('Üsküdar iskelesinden şehrin tepesine.', 'From the pier of Üsküdar to the roof of the city.'), money: 5000, hour: 17.5,
    course: { id: 'race-camlica', kind: 'road', via: [[41.02565, 29.01646], [41.02188, 29.04226], [41.02676, 29.05874], [41.02717, 29.06792]], vehicle: 'muscle-69', rivals: ['drift-silva', 'pony-gt', 'miyata', 'atmaca-tuned'], pace: 0.72 },
    talk: [['Selin', t('Tepede çay benden. Yetişebilirsen.', 'The tea at the top is on me. If you get there.')]],
  },
  {
    name: t('Haliç Sprinti', 'Golden Horn Sprint'), about: t('Fener ile Eyüp arasında sürat motoruyla.', 'By speedboat between Fener and Eyüp.'), money: 4000,
    start: [41.02849, 28.95732],
    course: { id: 'boat-halic', kind: 'water', via: [[41.0290, 28.9585], [41.0335, 28.9520], [41.0378, 28.9475], [41.0440, 28.9430], [41.0378, 28.9475], [41.0335, 28.9520], [41.0290, 28.9585]], vehicle: 'speedboat', rivals: ['speedboat', 'speedboat', 'jet-ski'], pace: 0.72 },
    talk: [['Kaptan Nuri', t('Dalga yapma, tekneler bağlı! Yani... az yap.', 'No wake, the boats are moored! Well... a small one.')]],
  },
  {
    name: t('Kız Kulesi Slalomu', 'Maiden\'s Tower Slalom'), about: t('Jet ski ile kulenin etrafında iki tur.', 'Two laps round the tower by jet ski.'), money: 3500,
    start: [41.0215, 29.0075],
    course: { id: 'boat-tower', kind: 'water', laps: 2, via: [[41.0245, 29.0030], [41.0210, 28.9985], [41.0170, 29.0010], [41.0172, 29.0048], [41.0205, 29.0056], [41.0228, 29.0052], [41.0245, 29.0030]], vehicle: 'jet-ski', rivals: ['jet-ski', 'jet-ski', 'jet-ski'], pace: 0.7 },
    talk: [['Deniz', t('Kulede bekleyen yılan masal, ama vapurlar gerçek. Dikkat et.', 'The snake in the tower is a fairy tale, the ferries are not. Take care.')]],
  },
  {
    name: t('Boğaz Düellosu', 'Bosphorus Duel'), about: t('Bir köprünün altından ötekinin altına.', 'From under one bridge to under the other.'), money: 7000,
    start: [41.04727, 29.02650],
    course: { id: 'boat-bosphorus', kind: 'water', via: [[41.0400, 29.0220], [41.0452, 29.0335], [41.0580, 29.0420], [41.0690, 29.0500], [41.0800, 29.0600], [41.0905, 29.0625], [41.0985, 29.0615]], vehicle: 'speedboat', rivals: ['speedboat', 'speedboat', 'jet-ski', 'coast-guard'], pace: 0.74 },
    talk: [['Kaptan Nuri', t('Akıntı Arnavutköy\'de çekiştirir, dümeni sıkı tut.', 'The current pulls hard off Arnavutköy, hold on to the wheel.')]],
  },
  {
    name: t('Adalar Regattası', 'Islands Regatta'), about: t('Büyükada, Heybeli, Burgaz, Kınalı: dört ada tek nefes.', 'Büyükada, Heybeli, Burgaz, Kınalı: four islands in one breath.'), money: 7000,
    start: [40.87376, 29.12789],
    course: { id: 'boat-islands', kind: 'water', via: [[40.8800, 29.1250], [40.8850, 29.1080], [40.8860, 29.0850], [40.8890, 29.0680], [40.8980, 29.0610], [40.9130, 29.0580]], vehicle: 'speedboat', rivals: ['speedboat', 'jet-ski', 'speedboat', 'speedboat'], pace: 0.74 },
    talk: [['Deniz', t('Son gelen herkese dondurma alır, ada kuralı.', 'Whoever comes last buys ice cream for everyone. Island rules.')]],
  },
  {
    name: t('Köprü Altı Uçuşu', 'Under the Bridges'), about: t('Pervaneliyle iki köprünün altından geç. Kulağını tut.', 'Fly a propeller plane under both bridges. Hold on to your ears.'), money: 9000,
    start: [41.02750, 29.01478],
    course: { id: 'air-bridges', kind: 'air', via: [[41.0290, 29.0110, 130], [41.0375, 29.0225, 70], [41.0453, 29.0342, 32], [41.0590, 29.0430, 60], [41.0760, 29.0525, 65], [41.0911, 29.0613, 32], [41.1040, 29.0640, 90], [41.1150, 29.0680, 160]], vehicle: 'trainer-plane', rivals: ['trainer-plane', 'trainer-plane', 'paramotor'], pace: 0.8 },
    talk: [['Pilot Aylin', t('Kule soruyor: "Nereye?" Ben diyorum: "Altına."', 'The tower asks: "Where to?" I say: "Underneath."')]],
  },
  {
    name: t('Kulelerin Arasında', 'Between the Towers'), about: t('Levent ve Maslak gökdelenlerinin arasında helikopterle.', 'By helicopter between the skyscrapers of Levent and Maslak.'), money: 8000,
    course: { id: 'air-towers', kind: 'air', via: [[41.0600, 29.0060, 190], [41.0690, 29.0085, 170], [41.0765, 29.0145, 190], [41.0830, 29.0035, 200], [41.0920, 29.0040, 180], [41.1040, 29.0140, 200], [41.1120, 29.0240, 220]], vehicle: 'helicopter-news', rivals: ['helicopter-news', 'rescue-helicopter'], pace: 0.72 },
    talk: [['Pilot Aylin', t('Camdan toplantı izleyenler var, el salla ama gazı kesme.', 'People are watching from their meetings. Wave, but keep the power on.')]],
  },
  {
    name: t('Yedi Tepe Turu', 'Seven Hills Tour'), about: t('Kubbeler ve minareler üstünde, Haliç\'ten Marmara\'ya.', 'Over domes and minarets from the Golden Horn to the Marmara.'), money: 8000, hour: 18,
    start: [41.0480, 28.9345],
    course: { id: 'air-hills', kind: 'air', via: [[41.0560, 28.9300, 180], [41.0420, 28.9430, 150], [41.0290, 28.9560, 170], [41.0215, 28.9700, 150], [41.0190, 28.9890, 130], [41.0030, 28.9850, 150], [40.9960, 28.9600, 140], [40.9890, 28.9200, 160]], vehicle: 'trainer-plane', rivals: ['trainer-plane', 'trainer-plane'], pace: 0.82 },
    talk: [['Pilot Aylin', t('Martılar geçiş üstünlüğüne sahip. Bir de minareler.', 'Gulls have right of way. So do minarets.')]],
  },
];
