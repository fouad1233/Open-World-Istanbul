import type { CheatDef } from '@contracts';

/** Code, name, where one stands (lat, lon) and which way one looks (compass degrees). */
const PLACES: ReadonlyArray<readonly [code: string, alias: string, tr: string, en: string, lat: number, lon: number, heading: number]> = [
  ['GALATA', 'TOWEROFGENOA', 'Galata Kulesi', 'Galata Tower', 41.02505, 28.97425, 335],
  ['KIZKULESI', 'LEANDER', 'Kız Kulesi', 'Maiden’s Tower', 41.02118, 29.00435, 20],
  ['CAMLICA', 'HIGHESTHILL', 'Çamlıca Tepesi', 'Çamlıca Hill', 41.02735, 29.06905, 275],
  ['ORTAKOY', 'BAKEDPOTATO', 'Ortaköy Meydanı', 'Ortaköy Square', 41.04745, 29.02625, 60],
  ['SULTANAHMET', 'HIPPODROME', 'Sultanahmet Meydanı', 'Sultanahmet Square', 41.00655, 28.97665, 200],
  ['AYASOFYA', 'HOLYWISDOM', 'Ayasofya', 'Hagia Sophia', 41.00745, 28.97895, 25],
  ['TAKSIM', 'REPUBLICSQUARE', 'Taksim Meydanı', 'Taksim Square', 41.03675, 28.98535, 270],
  ['ISTIKLAL', 'GRANDERUE', 'İstiklal Caddesi', 'İstiklal Avenue', 41.03385, 28.97795, 215],
  ['EYUPSULTAN', 'STANDARDBEARER', 'Eyüpsultan', 'Eyüpsultan', 41.04735, 28.93435, 300],
  ['EMINONU', 'SPICEBAZAAR', 'Eminönü', 'Eminönü', 41.01755, 28.97255, 20],
  ['BESIKTAS', 'EAGLESNEST', 'Beşiktaş Meydanı', 'Beşiktaş Square', 41.04175, 29.00635, 150],
  ['KADIKOY', 'CHALCEDON', 'Kadıköy İskelesi', 'Kadıköy pier', 40.99165, 29.02315, 280],
  ['USKUDAR', 'CHRYSOPOLIS', 'Üsküdar Meydanı', 'Üsküdar Square', 41.02635, 29.01525, 290],
  ['RUMELIHISARI', 'THROATCUTTER', 'Rumeli Hisarı', 'Rumeli Fortress', 41.08415, 29.05675, 30],
  ['ANADOLUHISARI', 'SWEETWATERS', 'Anadolu Hisarı', 'Anatolian Fortress', 41.08215, 29.06705, 280],
  ['DOLMABAHCE', 'CRYSTALSTAIRS', 'Dolmabahçe Sarayı', 'Dolmabahçe Palace', 41.03875, 28.99945, 60],
  ['BALATTAYIM', 'COLOURFULHOUSES', 'Balat sokakları', 'Streets of Balat', 41.03115, 28.94765, 240],
  ['MODASAHILI', 'PICNICONTHEROCKS', 'Moda Sahili', 'Moda shore', 40.97985, 29.02335, 230],
  ['LEVENT', 'SKYSCRAPER', 'Levent gökdelenleri', 'Levent towers', 41.07795, 29.01215, 0],
  ['PIYERLOTI', 'AZIYADE', 'Pierre Loti Tepesi', 'Pierre Loti Hill', 41.05355, 28.93415, 130],
  ['BUYUKADA', 'PRINKIPO', 'Büyükada', 'Büyükada', 40.87385, 29.12795, 160],
  ['KAPALICARSI', 'FORTYTHIEVES', 'Kapalıçarşı', 'Grand Bazaar', 41.01035, 28.97055, 280],
  ['BEBEK', 'GOODMORNINGBABY', 'Bebek Sahili', 'Bebek shore', 41.07655, 29.04425, 60],
  ['HAYDARPASA', 'BAGDADRAILWAY', 'Haydarpaşa Garı', 'Haydarpaşa Station', 40.99735, 29.01915, 330],
  ['SULEYMANIYE', 'MASTERSINAN', 'Süleymaniye', 'Süleymaniye', 41.01585, 28.96265, 60],
  ['GTUKAMPUS', 'ENGINEERSGATE', 'Gebze Teknik Üniversitesi', 'Gebze Technical University', 40.80905, 29.3656, 272],
  ['SABIHAGOKCEN', 'FIRSTWOMANPILOT', 'Sabiha Gökçen Havalimanı pisti', 'Runway of Sabiha Gökçen Airport', 40.89287, 29.29385, 64],
];

const RAD = Math.PI / 180;

export default PLACES.map(([code, alias, tr, en, lat, lon, heading]): CheatDef => ({
  code, aliases: [alias], category: 'player', name: { tr: `Işınlan: ${tr}`, en: `Teleport: ${en}` }, needs: ['player', 'world'],
  async run({ services }) {
    const { x, z } = services.get('world').toLocal([lat, lon]), move = services.get('player').teleport({ x, z }, -heading * RAD);
    await (services.tryGet('loading')?.during(move, { title: { tr, en } }) ?? move);
  },
}));
