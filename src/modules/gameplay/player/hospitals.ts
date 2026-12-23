import type { LocalText, Vec3, WorldService } from '@contracts';

/** Real hospitals all over the city, for places where the map has none loaded. [latitude, longitude] of the main gate. */
const HOSPITALS: ReadonlyArray<readonly [lat: number, lon: number, name: string]> = [
  [41.0163, 28.9395, 'Çapa Tıp Fakültesi'], [41.0049, 28.9402, 'Cerrahpaşa'], [41.0147, 28.9512, 'Haseki'], [41.0367, 28.9853, 'Taksim İlk Yardım'],
  [41.0585, 28.9873, 'Şişli Etfal'], [41.0637, 28.9957, 'Zincirlikuyu'], [41.0843, 28.9779, 'Okmeydanı'], [41.1056, 29.0227, 'Maslak'], [41.0436, 29.0052, 'Beşiktaş'],
  [41.1105, 29.0553, 'İstinye'], [41.1668, 29.0502, 'Sarıyer'], [41.0272, 29.0186, 'Üsküdar'], [40.9907, 29.0243, 'Kadıköy'], [41.0068, 29.0217, 'Haydarpaşa Numune'],
  [41.0202, 29.1066, 'Ümraniye'], [41.1212, 29.0905, 'Beykoz'], [40.9874, 29.0942, 'Göztepe'], [40.9155, 29.1723, 'Kartal'], [40.8797, 29.2337, 'Pendik'],
  [40.8163, 29.3018, 'Tuzla'], [40.9817, 28.8717, 'Bakırköy'], [41.0009, 28.7746, 'Küçükçekmece'], [41.0626, 28.8093, 'Başakşehir'], [40.9925, 28.7167, 'Avcılar'],
  [41.0204, 28.5871, 'Büyükçekmece'], [41.0736, 28.2466, 'Silivri'], [41.1435, 28.4606, 'Çatalca'], [41.1755, 29.6128, 'Şile'], [40.8744, 29.1287, 'Büyükada'],
  [41.1095, 28.8653, 'Gaziosmanpaşa'], [41.0389, 28.8571, 'Bağcılar'],
];
const NEAR = 1500;

export interface Refuge {
  at: Vec3;
  name: LocalText | null;
}

/** The nearest hospital that stands on land. */
export function nearestHospital(world: WorldService, from: { x: number; z: number }): Refuge {
  let best: Refuge | null = null, distance = Infinity;
  const offer = (x: number, z: number, name: string | undefined): void => {
    const d = Math.hypot(x - from.x, z - from.z);
    if (d >= distance || world.isWater(x, z)) return;
    distance = d;
    best = { at: [x, 0, z], name: name ? { tr: name, en: name } : null };
  };
  for (const p of world.poisNear(from.x, from.z, NEAR, ['amenity.hospital', 'amenity.clinic'])) offer(p.x - Math.sin(p.yaw) * 4, p.z - Math.cos(p.yaw) * 4, p.name);
  if (!best) for (const [lat, lon, name] of HOSPITALS) {
    const { x, z } = world.toLocal([lat, lon]);
    offer(x, z, name);
  }
  return best ?? { at: [from.x, 0, from.z], name: null };
}

/** A free place on the street near a point, once its tiles are there: not inside a house, not in the water. */
export function openPlace(world: WorldService, x: number, z: number): Vec3 {
  for (let r = 0; r <= 60; r += 3) {
    const n = Math.max(1, Math.round(r * 1.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (!world.isInsideBuilding(px, pz) && !world.isWater(px, pz)) return [px, world.surfaceHeight(px, pz), pz];
    }
  }
  return [x, world.surfaceHeight(x, z), z];
}

