/** Shots that prove the camera: an orbit, a night over water, a ride, a lens. */
import { ride } from '../../qa/play/film.mjs';
import { orbit } from '../path.mjs';

export const SHOTS = {
  'galata-golden': {
    // The tower itself; the player waits, unseen, in the street below. The drawing of the city (graphics/roads.html) ends on its first picture.
    at: [41.02564, 28.97417], stand: [-40, -40], time: 19.4, weather: 'clear', seconds: 6,
    camera: orbit({ radius: 160, up: [118, 104], lookUp: 76, from: 222, to: 282, seconds: 6, fov: 38 }),
  },
  'bridge-night': {
    // Middle of the Bosphorus Bridge, seen from over the water to the south.
    at: [41.04537, 29.03417], stand: [-620, 190], time: 21.6, weather: 'clear', seconds: 6,
    camera: [
      { t: 0, from: [-430, 26, -620], look: [0, 72, 0], fov: 50 },
      { t: 3, from: [-300, 36, -560], look: [10, 76, 0], fov: 48 },
      { t: 6, from: [-170, 52, -520], look: [20, 80, 0], fov: 46 },
    ],
  },
  'taxi-follow': {
    at: [41.0437, 29.0072], time: 17.5, weather: 'clear', seconds: 5, follow: 'vehicle', preroll: 1,
    setup: (g) => ride(g, [41.0437, 29.0072], 0, 'taxi', { topSpeed: 15 }),
    camera: [
      { t: 0, from: [4.5, 1.4, -7], look: [0, 1, 2], fov: 50 },
      { t: 5, from: [-3.5, 2.6, -8], look: [0, 1, 3], fov: 45 },
    ],
  },
  'taxi-lens': {
    at: [41.0437, 29.0072], time: 21.5, weather: 'rain', seconds: 2, follow: 'vehicle', preroll: 1, lens: 0.05,
    setup: (g) => ride(g, [41.0437, 29.0072], 0, 'taxi', { topSpeed: 15 }),
    camera: [
      { t: 0, from: [2.2, 0.9, 5.5], look: [0, 0.9, 1.5], fov: 32 },
      { t: 2, from: [1.6, 0.9, 5], look: [0, 0.9, 1.5], fov: 32 },
    ],
  },
};
