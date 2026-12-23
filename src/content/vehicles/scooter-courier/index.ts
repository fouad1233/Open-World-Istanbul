import type { ModelBuilderApi } from '@contracts';
import { bikeDef, carrier, deliveryBox, lettering, letteringWidth, plateNumber, scooter, scooterFrame } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRAME = scooterFrame(1.29, 0.225);
/** Invented delivery firms: colour of box and lid, name, ink. */
const FIRMS: Record<string, readonly [box: string, lid: string, name: string, ink: string]> = {
  hop: ['#d6271c', '#1d1e21', 'HOP', 'white'],
  pide: ['#e8a317', '#7a2b12', 'PİDECİ', 'black'],
  cicek: ['#2f7d4f', '#1f4d33', 'ÇİÇEK', 'white'],
};
const NAMES = Object.keys(FIRMS);

function draw(b: ModelBuilderApi, livery: string | undefined, seed: number): void {
  scooter(b, { frame: FRAME, style: 'city', rimColor: '#24262a', screen: 0.32, plate: plateNumber(b) });
  // The box stands on a carrier behind the seat and overhangs the tail a little.
  carrier(b, 0.87, 0.58, 0.98, 0.3, [0.1, 0.7, 0.62]);
  const [box, lid, name, ink] = FIRMS[livery ?? NAMES[Math.abs(seed) % NAMES.length]!] ?? FIRMS.hop!;
  b.at(0, 0.88, 0.755, (c) => {
    deliveryBox(c, 0.45, box, lid);
    if (b.lod > 0) return;
    const height = Math.min(0.12, (0.12 * 0.34) / letteringWidth(name, 0.12)), y = 0.215 - height / 2;
    c.at({ y, z: 0.2145, ry: Math.PI }, (d) => void lettering(d.mat(ink), name, height));
    for (const side of [1, -1]) c.at({ x: side * 0.2265, y, ry: -side * Math.PI / 2 }, (d) => void lettering(d.mat(ink), name, height));
  });
}

export default bikeDef(manifest, FRAME, {
  mass: 195, power: 8.8, speed: 95, sound: { engine: 'scooter', horn: 'scooter' }, seat: [0.785, 0.42], build: draw,
});
