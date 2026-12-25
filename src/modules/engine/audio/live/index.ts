import type { SoundId } from '@contracts/ext/audio.ts';
import { combustion } from './combustion.ts';
import { ENGINES, type CombustionId } from './engine-specs.ts';
import { reverseWhine } from './gears.ts';
import { horn, HORN_IDS } from './horns.ts';
import { electric, jet, rotor } from './motors.ts';
import { rail } from './rail.ts';
import type { LiveFactory } from './rig.ts';
import { roll, scrape, skid, windSpeed } from './road.ts';

/** Sounds that follow the game while they play: engines, wheels, wind, horns. */
export const live: Partial<Record<SoundId, LiveFactory>> = {
  ...Object.fromEntries((Object.keys(ENGINES) as CombustionId[]).map((id) => [`engine.${id}`, combustion(id)])),
  ...Object.fromEntries(HORN_IDS.map((id) => [`horn.${id}`, horn(id)])),
  'engine.electric': electric,
  'engine.jet': jet,
  'engine.rotor': rotor,
  'engine.tram': rail('tram'),
  'engine.metro': rail('metro'),
  'engine.train': rail('train'),
  'vehicle.reverse-whine': reverseWhine,
  'tyre.roll': roll,
  'tyre.skid': skid,
  'wind.speed': windSpeed,
  'crash.scrape': scrape,
};
