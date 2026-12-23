import type { PictogramId } from './pictograms.ts';

/** `warning` red triangle, `ban` red ring, `end` stop octagon, `yield` triangle on its head, `order` blue disc, `info` blue square, `no-stop` blue disc with red ring. */
export type SignForm = 'warning' | 'ban' | 'end' | 'yield' | 'order' | 'info' | 'no-stop' | 'no-entry';

export interface RoadSignDef {
  form: SignForm;
  /** Name in the Atlas. */
  about: string;
  picture?: PictogramId;
  /** Painted instead of a picture. */
  text?: string;
  /** Red bar across the picture. */
  struck?: boolean;
  /** Small white board below the sign. */
  plate?: string;
}

/** The road signs of Turkey that stand in every district. */
export const ROAD_SIGNS = {
  stop: { form: 'end', about: 'DUR, the stop sign', text: 'DUR' },
  yield: { form: 'yield', about: 'yield to the main road' },
  'no-entry': { form: 'no-entry', about: 'no entry' },
  closed: { form: 'ban', about: 'closed to all vehicles' },
  'speed-30': { form: 'ban', about: 'speed limit 30', text: '30' },
  'speed-50': { form: 'ban', about: 'speed limit 50', text: '50' },
  'speed-82': { form: 'ban', about: 'speed limit 82 of the ring roads', text: '82' },
  height: { form: 'ban', about: 'height limit 3.5 m', text: '3,5 m' },
  'no-right': { form: 'ban', about: 'no right turn', picture: 'turn-right', struck: true },
  'no-left': { form: 'ban', about: 'no left turn', picture: 'turn-left', struck: true },
  'no-u-turn': { form: 'ban', about: 'no U-turn', picture: 'u-turn', struck: true },
  'no-lorry': { form: 'ban', about: 'no lorries', picture: 'lorry' },
  'no-parking': { form: 'no-stop', about: 'no parking' },
  'no-stopping': { form: 'no-stop', about: 'no stopping, with tow-away plate', struck: true, plate: 'ÇEKİLİR' },
  'turn-right': { form: 'order', about: 'right turn only', picture: 'turn-right' },
  ahead: { form: 'order', about: 'straight ahead only', picture: 'up' },
  'keep-right': { form: 'order', about: 'pass on the right', picture: 'keep-right' },
  roundabout: { form: 'order', about: 'roundabout', picture: 'roundabout' },
  'bike-path': { form: 'order', about: 'bicycle path', picture: 'bicycle' },
  children: { form: 'warning', about: 'children, school', picture: 'children', plate: 'OKUL' },
  'crossing-ahead': { form: 'warning', about: 'pedestrian crossing ahead', picture: 'crossing' },
  bump: { form: 'warning', about: 'speed bump', picture: 'bump', plate: 'KASİS' },
  bend: { form: 'warning', about: 'dangerous bend', picture: 'bend' },
  slippery: { form: 'warning', about: 'slippery road', picture: 'skid' },
  works: { form: 'warning', about: 'road works', picture: 'digger' },
  'tram-ahead': { form: 'warning', about: 'tram crossing', picture: 'tram', plate: 'DİKKAT TRAMVAY' },
  cats: { form: 'warning', about: 'cats cross here', picture: 'cat', plate: 'KEDİ ÇIKABİLİR' },
  danger: { form: 'warning', about: 'danger', text: '!' },
  crossing: { form: 'info', about: 'pedestrian crossing', picture: 'crossing' },
  parking: { form: 'info', about: 'car park', text: 'P' },
  hospital: { form: 'info', about: 'hospital', text: 'H' },
  'one-way': { form: 'info', about: 'one-way street', picture: 'up' },
  'dead-end': { form: 'info', about: 'dead end', picture: 'dead-end' },
} as const satisfies Record<string, RoadSignDef>;

export type RoadSignId = keyof typeof ROAD_SIGNS;
