import type { SoundId } from '@contracts/ext/audio.ts';
import { engine } from './engine.ts';
import { ENGINES, ROTOR, type CombustionId } from './engine-specs.ts';
import { reverseWhine } from './gears.ts';
import { horn, HORN_IDS } from './horns.ts';
import { electric, jet } from './motors.ts';
import { rail } from './rail.ts';
import { recording } from '../samples/library.ts';
import { OTHER_TAKES } from '../samples/takes.ts';
import type { LiveFactory } from './rig.ts';
import { roll, scrape, skid, windSpeed } from './road.ts';

/** Fetches the recordings a live sound needs, for rendering faster than real time. */
export async function prepare(ctx: BaseAudioContext, id: string): Promise<void> {
  const spec = id === 'engine.rotor' ? ROTOR : ENGINES[id.replace('engine.', '') as CombustionId], file = spec?.takes ?? OTHER_TAKES[id === 'horn.scooter' ? 'horn.car' : id]?.file;
  if (file) await recording(ctx, file);
}

/** Sounds that follow the game while they play: engines, wheels, wind, horns. */
export const live: Partial<Record<SoundId, LiveFactory>> = {
  ...Object.fromEntries((Object.keys(ENGINES) as CombustionId[]).map((id) => [`engine.${id}`, engine(ENGINES[id])])),
  ...Object.fromEntries(HORN_IDS.map((id) => [`horn.${id}`, horn(id)])),
  'engine.electric': electric,
  'engine.jet': jet,
  'engine.rotor': engine(ROTOR),
  'engine.tram': rail('tram'),
  'engine.metro': rail('metro'),
  'engine.train': rail('train'),
  'vehicle.reverse-whine': reverseWhine,
  'tyre.roll': roll,
  'tyre.skid': skid,
  'wind.speed': windSpeed,
  'crash.scrape': scrape,
};
