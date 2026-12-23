import type { Site } from '../room/site.ts';
import { attachBasin, attachShower, attachToilet, attachTub } from './bath.ts';
import { attachBed } from './bed.ts';
import { attachBin } from './bin.ts';
import { attachCooker } from './cooker.ts';
import { attachBalconyDoor, attachDoor } from './doors.ts';
import { attachFridge } from './fridge.ts';
import { attachLamp, attachSwitch } from './lamps.ts';
import { attachGarage } from '../garage/garage.ts';
import { attachCat, attachRadio, attachTelevision } from './living.ts';
import { attachSink } from './sink.ts';
import { attachTable } from './table.ts';
import { attachWardrobe } from './wardrobe.ts';

export interface Device {
  update?(dt: number): void;
  dispose?(): void;
}

const lamp = (color: string, intensity: number, range: number, y: number, z: number) => (site: Site): Device => attachLamp(site, { color, intensity, range }, [0, y, z]);

const DEVICES: Readonly<Record<string, (site: Site) => Device | void>> = {
  door: attachDoor, 'balcony-door': attachBalconyDoor, cooker: attachCooker, fridge: attachFridge, sink: attachSink, bin: attachBin, table: attachTable,
  shower: attachShower, tub: attachTub, basin: attachBasin, toilet: attachToilet, bed: attachBed, wardrobe: attachWardrobe, mirror: attachWardrobe,
  garage: attachGarage, television: attachTelevision, radio: attachRadio, cat: attachCat, switch: attachSwitch,
  'lamp-ceiling': lamp('#ffcf99', 5.5, 8, -0.85, 0), 'lamp-floor': lamp('#ffb877', 3.2, 6, 1.45, -0.2), 'lamp-table': lamp('#ffb06a', 1.7, 4.5, 0.32, 0),
  'lamp-wall': lamp('#ffba7c', 1.4, 4, 0.1, -0.16), 'lamp-bare': lamp('#ffb070', 1.6, 4, 0, 0), 'lamp-tube': lamp('#e8f0ff', 6, 10, 0, 0),
};

export function attachDevice(site: Site): Device | null {
  return DEVICES[site.name.kind]?.(site) ?? null;
}
