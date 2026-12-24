import type { LatLon, LocalText, MissionContext } from '@contracts';
import { pickOne, t } from './words.ts';

export interface City {
  name: LocalText;
  at: LatLon;
}

const place = (tr: string, en: string, lat: number, lon: number): City => ({ name: t(tr, en), at: [lat, lon] });

/** Where people want to go; every one lies at a street for cars (tested on the real map). */
export const PLACES: readonly City[] = [
  place('Taksim', 'Taksim', 41.0365, 28.9862), place('Galata Kulesi', 'Galata Tower', 41.0262, 28.9737), place('Karaköy', 'Karaköy', 41.0238, 28.9768), place('Eminönü', 'Eminönü', 41.0172, 28.9715),
  place('Sultanahmet', 'Sultanahmet', 41.0091, 28.978), place('Beşiktaş', 'Beşiktaş', 41.0425, 29.0065), place('Ortaköy', 'Ortaköy', 41.0482, 29.026), place('Nişantaşı', 'Nişantaşı', 41.05, 28.9935),
  place('Levent', 'Levent', 41.08, 29.011), place('Bebek', 'Bebek', 41.077, 29.0435), place('Fatih', 'Fatih', 41.019, 28.948), place('Balat', 'Balat', 41.031, 28.949),
  place('Eyüp', 'Eyüp', 41.047, 28.9345), place('Cihangir', 'Cihangir', 41.032, 28.984), place('Kadıköy', 'Kadıköy', 40.9905, 29.0255), place('Moda', 'Moda', 40.9835, 29.0265),
  place('Üsküdar', 'Üsküdar', 41.0255, 29.0168), place('Çengelköy', 'Çengelköy', 41.05, 29.053), place('Kuzguncuk', 'Kuzguncuk', 41.0365, 29.0305), place('Fenerbahçe', 'Fenerbahçe', 40.9735, 29.0405),
  place('Bağdat Caddesi', 'Bağdat Avenue', 40.965, 29.07), place('Kapalıçarşı', 'the Grand Bazaar', 41.0092, 28.9697), place('Dolmabahçe', 'Dolmabahçe', 41.0385, 28.9965), place('Şişli', 'Şişli', 41.06, 28.987),
];

const straight = (m: MissionContext, a: LatLon, b: LatLon): number => {
  const [x, , z] = m.point(a), [u, , v] = m.point(b);
  return Math.hypot(x - u, z - v);
};

/** The Bosphorus is wide and the bridges are far: a ride stays on its shore. */
const asia = ([lat, lon]: LatLon): boolean => lon > 29.008 + Math.max(0, lat - 41.025) * 0.62;

/** A place between `near` and `far` metres from here on the same shore; the closest fitting one when there is none. */
export function somewhere(m: MissionContext, from: LatLon, near: number, far: number, rng: { int(a: number, b: number): number }): City {
  const shore = PLACES.filter((p) => asia(p.at) === asia(from)), fits = shore.filter((p) => straight(m, from, p.at) > near && straight(m, from, p.at) < far);
  return fits.length ? pickOne(fits, rng) : [...shore].filter((p) => straight(m, from, p.at) > 200).sort((a, b) => straight(m, from, a.at) - straight(m, from, b.at))[0]!;
}
