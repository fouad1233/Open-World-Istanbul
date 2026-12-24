/** The doors on the street side by side: `npm run -s shot -- model src/modules/gameplay/interiors/dev/entrances.ts`. */
import type { InteriorDef, ModelBuilderApi } from '@contracts';
import { entrance } from '../doors/entrance.ts';

const DOORS = [{ id: 'home', name: { tr: 'Ev', en: 'Home' } }, { id: 'hamam', name: { tr: 'Tarihî hamam', en: 'Bath' }, blip: 'landmark' }, { id: 'er', name: { tr: 'Acil servis', en: 'ER' }, blip: 'hospital' }, { id: 'police', name: { tr: 'Polis karakolu', en: 'Police' }, blip: 'police' }, { id: 'garage', name: { tr: 'Garaj', en: 'Garage' }, bays: [] }];

export default (b: ModelBuilderApi): void => {
  b.mat('plaster', '#c9b79c').box(20, 5, 0.2, { z: 0.1 });
  for (const [i, def] of DOORS.entries()) b.at({ x: (2 - i) * 3.8 }, (c) => entrance(c, def as unknown as InteriorDef));
};
