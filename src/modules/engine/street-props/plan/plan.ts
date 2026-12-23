import type { TileData } from '@contracts';
import type { PlacedProps, StreetPropsInput } from '@contracts/ext/street-props.ts';
import { openGround, sidewalks } from './furniture.ts';
import { crossings, junctions, namePlates, trafficLights } from './junctions.ts';
import { LampMap, lamps } from './lamps.ts';
import { mapPlaces, terraces } from './places.ts';
import { Planner } from './planner.ts';

/** All props of a tile. The order is the order of importance: who comes first gets the place. */
export function planTile(input: StreetPropsInput, tile: TileData): PlacedProps {
  const t = performance.now(), p = new Planner(input, tile), lit = new LampMap(), corners = junctions(p);
  for (const a of input.authored) p.force(a);
  trafficLights(p, corners);
  crossings(p, corners);
  mapPlaces(p);
  lamps(p, lit);
  namePlates(p, corners);
  terraces(p);
  openGround(p, lit);
  sidewalks(p);
  return { ...p.result(), ms: performance.now() - t };
}
