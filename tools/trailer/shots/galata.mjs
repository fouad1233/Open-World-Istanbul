/** The shot the drawing of the city ends in. */
import { orbit } from '../path.mjs';

export const SHOTS = {
  'galata-golden': {
    // The tower itself; the player waits, unseen, in the street below. graphics/roads.html ends on the first picture: who moves this camera paints that end again.
    at: [41.02564, 28.97417], stand: [-40, -40], time: 19.4, weather: 'clear', seconds: 6,
    camera: orbit({ radius: 160, up: [118, 104], lookUp: 76, from: 222, to: 282, seconds: 6, fov: 38 }),
  },
};
