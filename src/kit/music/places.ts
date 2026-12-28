/** Music that does not come out of a radio: the band of the tavern, a saz in the garden, the gramophone of the bookshop, musicians on the pavement. */
import type { AudioService } from '@contracts';
import { PLACE_RECORDS } from './place-records.ts';
import { liveMusic } from './station-player.ts';

export type Place = keyof typeof PLACE_RECORDS;

/** Registers the music of a place with the desk when it is needed for the first time; play the answer as a loop at a position. */
export function placeMusic(audio: AudioService, place: Place): string {
  const id = `place-music.${place}`;
  if (!audio.has(id)) audio.register(id, liveMusic({ id, records: PLACE_RECORDS[place] }));
  return id;
}
