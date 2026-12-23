import type { LocalText, WorldService } from '@contracts';
import { PLACE_KINDS, type PlaceFile } from './place-kinds.ts';
import { OF_LANDMARK, OF_PLACE, type Pins } from './pins.ts';
import { fold } from './search.ts';

const FILES = import.meta.glob<PlaceFile>('./data/*.json', { import: 'default' });
export interface WaterName { name: LocalText; x: number; z: number; /** Radians, clockwise. */ angle: number; from: number }

/** Landmarks of all districts, then hospitals, piers, museums... of the whole city, without what is there twice. */
export async function addPlaces(world: WorldService, pins: Pins): Promise<WaterName[]> {
  const taken: Array<{ key: string; x: number; z: number }> = [];
  for (const district of world.districts.values()) {
    for (const l of district.landmarks) {
      const { x, z } = world.toLocal(l.at);
      pins.add({ position: { x, y: 0, z }, icon: 'landmark', label: l.name }, { glyph: OF_LANDMARK[l.kind], category: 'sights', from: 26, landmark: l });
      taken.push({ key: fold(l.name.tr), x, z });
    }
    for (const p of district.places ?? []) {
      // Shops, homes and garages report themselves through their modules.
      if (['shop', 'food', 'cafe', 'home', 'garage', 'dealer', 'job', 'race'].includes(p.type)) continue;
      const { x, z } = world.toLocal(p.at), key = fold(p.name.tr);
      if (taken.some((t) => t.key === key && Math.hypot(t.x - x, t.z - z) < 300)) continue;
      const known = PLACE_KINDS.find((k) => k === p.type);
      pins.add({ position: { x, y: 0, z }, icon: 'landmark', label: p.name }, known ? { ...OF_PLACE[known], from: Math.max(8, OF_PLACE[known].from) } : { glyph: p.type === 'airport' ? 'airport' : 'landmark', category: p.type === 'airport' ? 'transit' : 'sights', from: 9 });
      taken.push({ key, x, z });
    }
  }
  const load = FILES[`./data/${world.pack.id}.json`], file = load ? await load() : null;
  for (const [kind, x, z, name] of file?.places ?? []) {
    const look = OF_PLACE[file!.kinds[kind] as keyof typeof OF_PLACE], key = fold(name);
    if (!look || taken.some((t) => Math.hypot(t.x - x, t.z - z) < (t.key === key ? 400 : 45))) continue;
    pins.add({ position: { x, y: 0, z }, icon: look.icon, label: name ? { tr: name, en: name } : look.nameless, show: look.radar ? 'both' : 'map' }, look);
  }
  const waters = FILES[`./data/${world.pack.id}.waters.json`] as unknown as (() => Promise<Array<{ name: LocalText; at: [number, number]; angle: number; from: number }>>) | undefined;
  return (waters ? await waters() : []).map((w) => ({ name: w.name, ...world.toLocal(w.at), angle: (w.angle * Math.PI) / 180, from: w.from }));
}
