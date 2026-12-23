import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';

/** Clear height of a Beyoğlu flat from around 1905. */
export const HEIGHT = 3.25;
export const N = -4.6, S = 2.2, W = -5.7, E = 5.7;
const CREAM = '#e6d9bd', SAGE = '#b9c2a8', ROSE = '#d9b5a2', WOOD = '#8a5c37', CURTAIN = '#7d3a35';

const PI = Math.PI;
/** Yaw of something with its back to that wall. */
const NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;

export const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [2.5, 0], mat: 'wood-deck', tint: WOOD, h: HEIGHT, ceiling: { mat: 'plaster', tint: '#f3eee2' } },
    { min: [-2.3, 0], max: [2.5, S], mat: 'wood-deck', tint: WOOD, h: HEIGHT },
    { min: [W, 0], max: [-2.3, S], mat: 'terrazzo', tint: '#c9d3cf', h: HEIGHT },
    { min: [2.5, N], max: [E, S], mat: 'terrazzo', tint: '#d8cdb8', h: HEIGHT },
    // Bay window.
    { min: [-1.1, -5.45], max: [1.3, N], mat: 'wood-deck', tint: WOOD, h: 2.75 },
    // Balcony, open to the sky.
    { min: [2.6, -5.7], max: [4.5, N - 0.05], y: -0.02, mat: 'terrazzo', tint: '#b9b2a4' },
  ],
  walls: [
    {
      from: [E, N], to: [W, N], h: HEIGHT, t: 0.32, tint: CREAM, openings: [
        { x: 2.2, w: 1.2, h: 2.3, fit: 'hole' },
        { x: 5.6, w: 2.4, h: 2.75, fit: 'hole' },
        { x: 9.7, y: 0.85, w: 1.2, h: 1.9, curtain: '#5f7a86', net: true },
      ],
    },
    { from: [1.3, N], to: [1.3, -5.45], h: 2.75, t: 0.14, tint: CREAM, trim: null, openings: [{ x: 0.47, y: 0.62, w: 0.56, h: 1.95 }] },
    { from: [1.3, -5.45], to: [-1.1, -5.45], h: 2.75, t: 0.14, tint: CREAM, trim: null, openings: [{ x: 0.62, y: 0.62, w: 1.02, h: 1.95, net: false }, { x: 1.78, y: 0.62, w: 1.02, h: 1.95 }] },
    { from: [-1.1, -5.45], to: [-1.1, N], h: 2.75, t: 0.14, tint: CREAM, trim: null, openings: [{ x: 0.38, y: 0.62, w: 0.56, h: 1.95 }] },
    { from: [W, N], to: [W, S], h: HEIGHT, tint: SAGE },
    { from: [W, S], to: [E, S], h: HEIGHT, tint: CREAM },
    { from: [E, S], to: [E, N], h: HEIGHT, tint: '#e3ddcb' },
    // Between the rooms.
    { from: [-2.3, N], to: [-2.3, 0], h: HEIGHT, t: 0.12, tint: CREAM, inner: true, openings: [{ x: 3.85, w: 0.86, h: 2.2 }] },
    { from: [-2.3, 0], to: [-2.3, S], h: HEIGHT, t: 0.12, tint: CREAM, inner: true, openings: [{ x: 1.1, w: 0.8, h: 2.1 }] },
    { from: [2.5, S], to: [2.5, N], h: HEIGHT, t: 0.12, tint: CREAM, inner: true, openings: [{ x: 1.1, w: 0.9, h: 2.2 }] },
    { from: [-2.3, 0], to: [2.5, 0], h: HEIGHT, t: 0.16, tint: CREAM, inner: true, openings: [{ x: 2.4, w: 2.1, h: 2.55, fit: 'arch' }] },
    { from: [W, 0], to: [-2.3, 0], h: HEIGHT, t: 0.12, tint: ROSE, inner: true },
  ],
};

export const furniture: readonly Furnishing[] = [
  /* Salon */
  { kind: 'rug', at: [-0.55, -2.5], w: 2.9, d: 2, yaw: PI / 2 * 0, color: '#8c2f2a', color2: '#e0cfa6' },
  { kind: 'rug', at: [0.1, 0.95], w: 2.6, d: 0.95 },
  { kind: 'sofa', at: [-2.24, -2.45], yaw: WEST, w: 2.05, color: '#6d3a2e', color2: '#e6d3a0' },
  { kind: 'coffee-table', at: [-0.75, -2.45], yaw: PI / 2 },
  { kind: 'armchair', at: [1.95, -4.1], yaw: PI * 0.8, color: '#3d6b62' },
  { kind: 'divan', at: [0.1, -5.4], yaw: NORTH, w: 2.3, color: '#a5472f' },
  { kind: 'bookshelf', at: [1.83, -0.03], yaw: SOUTH, w: 1.22, h: 2.25 },
  { kind: 'drawers', at: [-1.6, -0.03], yaw: SOUTH, w: 0.95 },
  { kind: 'plant', at: [-1.85, -4.2], h: 1.5, color: '#b06a45' },
  { kind: 'picture', at: [-2.27, 1.55, -2.0], yaw: WEST, w: 0.62, h: 0.44, color: '#8fb1bd' },
  { kind: 'picture', at: [-2.27, 1.5, -2.78], yaw: WEST, w: 0.36, h: 0.48, color: '#d9c7a0' },
  { kind: 'picture', at: [-1.6, 1.62, -0.03], yaw: SOUTH, w: 0.4, h: 0.5, color: '#c9bfa4' },
  { kind: 'radiator', at: [2.47, -4.0], yaw: EAST, w: 0.6 },
  { kind: 'copper-pot', at: [2.2, 0, -0.95], h: 0.4 },
  { kind: 'sill-pots', at: [-0.5, 0.62, -5.52], w: 0.9 },
  { kind: 'book-pile', at: [-0.8, 0.43, -2.85], yaw: 0.4 },
  { kind: 'stool', at: [0.75, -3.35] },
  /* Hall */
  { kind: 'shoe-rack', at: [-0.75, S - 0.02], yaw: SOUTH, w: 0.85 },
  { kind: 'coat-hooks', at: [-0.75, 1.75, S - 0.02], yaw: SOUTH, w: 0.95 },
  { kind: 'mirror', at: [1.85, 1.2, S - 0.02], yaw: SOUTH, w: 0.6, h: 0.9 },
  { kind: 'drawers', at: [1.85, S - 0.02], yaw: SOUTH, w: 0.7, h: 0.8, d: 0.32, color: '#5b3a25' },
  { kind: 'plant', at: [1.62, 0.8, S - 0.18], h: 0.42 },
  /* Kitchen */
  { kind: 'counter', at: [E - 0.02, -4.12], yaw: EAST, w: 0.92 },
  { kind: 'counter', at: [E - 0.02, -1.62], yaw: EAST, w: 0.86 },
  { kind: 'wall-cupboard', at: [E - 0.02, 1.48, -3.65], yaw: EAST, w: 1.9 },
  { kind: 'wall-cupboard', at: [E - 0.02, 1.48, -1.62], yaw: EAST, w: 0.86 },
  { kind: 'worktop-things', at: [E - 0.02, 0.88, -1.62], yaw: EAST, w: 0.8 },
  { kind: 'boiler', at: [E - 0.02, 1.62, -4.32], yaw: EAST },
  { kind: 'washing-machine', at: [E - 0.02, -0.12], yaw: EAST },
  { kind: 'table', at: [3.95, 0.95], w: 1.25, d: 0.8, color2: '#c9d8d2' },
  { kind: 'breakfast', at: [3.95, 0.759, 0.95] },
  { kind: 'chair', at: [3.6, 0.32], yaw: PI, color2: '#b5533e' },
  { kind: 'chair', at: [4.3, 0.32], yaw: PI, color2: '#b5533e' },
  { kind: 'chair', at: [3.62, 1.58], yaw: 0.12, color2: '#b5533e' },
  { kind: 'chair', at: [4.32, 1.6], yaw: -0.2, color2: '#b5533e' },
  { kind: 'clock', at: [3.95, 1.9, S - 0.02], yaw: SOUTH },
  { kind: 'picture', at: [2.53, 1.5, -1.2], yaw: WEST, w: 0.4, h: 0.3, color: '#dcb06b' },
  { kind: 'rug', at: [4.3, -2.6], w: 0.75, d: 1.9 },
  { kind: 'plant', at: [2.95, 0, -5.4], h: 0.75 },
  { kind: 'sill-pots', at: [3.6, 0, -5.55], w: 0.7 },
  /* Bedroom */
  { kind: 'bed', at: [W + 0.03, -2.45], yaw: WEST, w: 1.6, color: '#6e4429', color2: '#7d94a3' },
  { kind: 'drawers', at: [W + 0.03, -3.68], yaw: WEST, w: 0.5, h: 0.55, d: 0.4 },
  { kind: 'book-pile', at: [W + 0.22, 0.55, -3.78], yaw: 1 },
  { kind: 'rug', at: [-3.35, -3.1], w: 1.2, d: 1.8, color: '#33546b', color2: '#d8c79f' },
  { kind: 'picture', at: [W + 0.02, 1.62, -2.45], yaw: WEST, w: 0.8, h: 0.5, color: '#9fb7a8' },
  { kind: 'radiator', at: [-4, N + 0.02], yaw: NORTH, w: 0.95 },
  { kind: 'sill-pots', at: [-4, 0.85, N - 0.08], w: 0.6 },
  { kind: 'stool', at: [-2.85, -4.15] },
  /* Bathroom */
  { kind: 'towel-rail', at: [-2.45, 1.35, 0.42], yaw: EAST },
  { kind: 'bath-mat', at: [-3.55, 0.95] },
  { kind: 'plant', at: [-4.65, 0, 0.3], h: 0.6, color: '#7d9aa0' },
];
