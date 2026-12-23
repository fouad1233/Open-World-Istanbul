import type { RoofStyle } from '@contracts';
import type { TextureId } from '../materials/table.ts';
import type { Projection, Railing, WallStyle } from './types.ts';

type Range = readonly [number, number];

export interface StyleRow {
  floorH: Range;
  groundH: Range;
  bay: Range;
  surfaces: Partial<Record<TextureId, number>>;
  trims: readonly string[];
  /** Window frames, doors, railings. */
  joinery: readonly string[];
  /** Share of buildings with relief courses and with corner stones. */
  bands: number;
  quoins: number;
  /** Share of buildings whose ground floor stands back under the upper floors. */
  recess: number;
  projection: Partial<Record<Projection, number>>;
  projectionDepth: Range;
  balconies: Partial<Record<Railing, number>>;
  /** Used when the district has no opinion. */
  roofs: Partial<Record<RoofStyle, number>>;
  /** Plaster colours when the district palette would be wrong: glass, sheet metal, stone. */
  palette?: readonly string[];
}

const PVC = ['#ecece6', '#ecece6', '#ecece6', '#e4e2da', '#6b4a33', '#5a3b28', '#9aa0a4'] as const;
const WOOD = ['#f1efe6', '#f1efe6', '#e9e2cf', '#5d3a26', '#3f5147', '#7a3328'] as const;

/** Everything that tells one kind of facade from another. Change the look of a style here. */
export const STYLE_TABLE: Record<WallStyle, StyleRow> = {
  apartment: {
    floorH: [2.75, 2.95], groundH: [3.1, 3.6], bay: [2.9, 3.6], surfaces: { plaster: 6, 'plaster-worn': 2, 'facade-mosaic': 2 },
    trims: ['#f0ede4', '#f0ede4', '#dcd6c8', '#b9b3a6', '#8a6f58', '#7d8790'], joinery: PVC, bands: 0.4, quoins: 0, recess: 0.55,
    projection: { none: 5, pair: 3, centre: 2 }, projectionDepth: [0.7, 1.1], balconies: { bars: 5, solid: 4, glass: 1 }, roofs: { hipped: 6, flat: 3, gabled: 1 },
  },
  estate: {
    floorH: [2.95, 3.1], groundH: [3.4, 4], bay: [3.3, 3.9], surfaces: { plaster: 5, 'facade-mosaic': 2, travertine: 2 },
    trims: ['#e8e6e0', '#6f747a', '#8b5e45', '#4b5056', '#c7bba6'], joinery: ['#3c4146', '#3c4146', '#2e3236', '#ecece6'], bands: 0.35, quoins: 0, recess: 0.2,
    projection: { none: 6, pair: 3, centre: 1 }, projectionDepth: [0.6, 1.2], balconies: { glass: 7, solid: 3 }, roofs: { flat: 7, hipped: 3 },
  },
  levantine: {
    floorH: [3.5, 3.9], groundH: [4.2, 4.9], bay: [2.1, 2.7], surfaces: { plaster: 6, limestone: 3, concrete: 1 },
    trims: ['#efe8d8', '#e4dac4', '#d8ccb2', '#f3efe6', '#cfc3aa'], joinery: WOOD, bands: 1, quoins: 0.45, recess: 0,
    projection: { none: 5, centre: 5, pair: 2 }, projectionDepth: [0.6, 0.95], balconies: { belly: 5, bars: 3, none: 2 }, roofs: { flat: 5, hipped: 4, metal: 1 },
  },
  timber: {
    floorH: [2.95, 3.3], groundH: [3.0, 3.4], bay: [1.75, 2.2], surfaces: { 'wood-siding': 1 },
    trims: ['#f4f0e4', '#f4f0e4', '#eee6d2', '#6b4430', '#d9d2bf'], joinery: ['#f4f0e4', '#f4f0e4', '#6b4430', '#8c2f33'], bands: 1, quoins: 1, recess: 0,
    projection: { centre: 5, wide: 4, pair: 2, none: 1 }, projectionDepth: [0.7, 1.05], balconies: { none: 6, bars: 1 }, roofs: { hipped: 6, gabled: 4 },
    palette: ['#e8dcc0', '#d8b98a', '#c9d3cf', '#a9bdb8', '#b5543f', '#8f3b2d', '#dfe3dc', '#c8a06a', '#7d8f86', '#f0e9d8', '#8d7a64', '#a88b6d', '#6e5b48', '#d3c6d6'],
  },
  rowhouse: {
    floorH: [2.9, 3.2], groundH: [3.1, 3.6], bay: [1.75, 2.3], surfaces: { plaster: 5, 'plaster-worn': 3, 'brick-red': 2 },
    trims: ['#f0ebdf', '#e6dcc6', '#d5c8ae', '#f6f3ea'], joinery: WOOD, bands: 0.9, quoins: 0.3, recess: 0,
    projection: { centre: 7, wide: 2, none: 3 }, projectionDepth: [0.55, 0.85], balconies: { none: 5, belly: 1, bars: 1 }, roofs: { gabled: 6, flat: 3, hipped: 1 },
  },
  yali: {
    floorH: [3.3, 3.8], groundH: [3.4, 3.8], bay: [1.9, 2.4], surfaces: { 'wood-siding': 1 },
    trims: ['#f7f4ea', '#f7f4ea', '#efe7d4'], joinery: ['#f7f4ea', '#f7f4ea', '#5d3a26'], bands: 1, quoins: 1, recess: 0,
    projection: { centre: 5, wide: 3, pair: 2 }, projectionDepth: [0.9, 1.3], balconies: { bars: 2, none: 3 }, roofs: { hipped: 1 },
    palette: ['#8f3b2d', '#a8482f', '#f0ead9', '#e9dcc0', '#dfe5df', '#c9d6d8', '#e6c9a4', '#d9a79a'],
  },
  ottoman: {
    floorH: [3.8, 4.4], groundH: [4, 4.6], bay: [2.6, 3.4], surfaces: { 'ashlar-rough': 4, 'brick-byzantine': 4, limestone: 2 },
    trims: ['#cfc4a8', '#bfb396', '#d9cfb6'], joinery: ['#4a3524', '#33312c'], bands: 0.6, quoins: 0.4, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { hipped: 6, flat: 3, gabled: 1 },
    palette: ['#b7aa8c', '#a89a7e', '#c4b594', '#b0937a', '#bda68a'],
  },
  office: {
    floorH: [3.3, 3.7], groundH: [4, 4.8], bay: [2.8, 3.6], surfaces: { concrete: 4, travertine: 3, 'facade-mosaic': 2 },
    trims: ['#d7d8d6', '#8f959a', '#5e646a', '#b7a78d'], joinery: ['#2f3438', '#474d52', '#8d9499'], bands: 0.3, quoins: 0, recess: 0.35,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { flat: 1 },
    palette: ['#cfd0cc', '#b9b6ad', '#a7a9a8', '#d8d2c2', '#8f979c', '#c4b7a0', '#dedcd6'],
  },
  'glass-tower': {
    floorH: [3.6, 4], groundH: [5, 6.5], bay: [2.9, 3.4], surfaces: { flat: 1 },
    trims: ['#6f7a82', '#8d979c', '#3f474e', '#b8bfc2'], joinery: ['#3a4248', '#596168', '#9aa2a6'], bands: 0, quoins: 0, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { flat: 1 },
    palette: ['#5d7482', '#4d6a78', '#6d8891', '#566470', '#7a8c8f', '#3f5563', '#86959a'],
  },
  informal: {
    floorH: [2.55, 2.75], groundH: [2.7, 3], bay: [2.7, 3.4], surfaces: { 'plaster-worn': 5, plaster: 3, 'brick-red': 3 },
    trims: ['#d9d4c8', '#b5afa3', '#a8b7b9', '#c9b18f'], joinery: PVC, bands: 0.25, quoins: 0, recess: 0.15,
    projection: { none: 7, pair: 1 }, projectionDepth: [0.5, 0.8], balconies: { bars: 6, solid: 2, none: 2 }, roofs: { gabled: 3, metal: 3, flat: 4 },
  },
  industrial: {
    floorH: [4.6, 5.8], groundH: [5, 6.5], bay: [4.4, 5.6], surfaces: { corrugated: 5, concrete: 3, plaster: 2 },
    trims: ['#7c8489', '#9aa0a0', '#4a6a86', '#a04a3a'], joinery: ['#4b5157', '#6d7378', '#35506b'], bands: 0.2, quoins: 0, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { metal: 7, flat: 3 },
    palette: ['#b9bfc0', '#a3abad', '#c9c6bb', '#8fa3af', '#cfd2cd', '#a9b5a6', '#b7a58c'],
  },
  mall: {
    floorH: [4.6, 5.4], groundH: [5.4, 6.4], bay: [4.6, 5.6], surfaces: { 'metal-plate': 3, travertine: 3, concrete: 2 },
    trims: ['#e6e6e2', '#6c7378', '#a65a3c', '#35606f'], joinery: ['#33383c', '#8d9499'], bands: 0.5, quoins: 0, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { flat: 1 },
    palette: ['#cfcfca', '#b8b4aa', '#d9d3c4', '#a9b0b3', '#c7b49a'],
  },
  civic: {
    floorH: [3.7, 4.3], groundH: [4, 4.6], bay: [2.6, 3.2], surfaces: { limestone: 4, plaster: 4, concrete: 2 },
    trims: ['#e8e0cc', '#d9cfb8', '#f1ece0'], joinery: ['#f1ede2', '#5d3a26', '#3f474c'], bands: 0.8, quoins: 0.3, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { hipped: 6, flat: 4 },
    palette: ['#ddd3ba', '#e6d9b8', '#cfc3a8', '#e9e2d2', '#d8c3a0', '#c9b79c'],
  },
  villa: {
    floorH: [2.9, 3.2], groundH: [3, 3.3], bay: [2.6, 3.4], surfaces: { plaster: 7, travertine: 1, 'wood-siding': 1 },
    trims: ['#f4f1e8', '#e9e2d2', '#8a6f58'], joinery: ['#f1efe6', '#5d3a26', '#3c4146'], bands: 0.3, quoins: 0.25, recess: 0,
    projection: { none: 6, centre: 3 }, projectionDepth: [0.6, 1], balconies: { bars: 4, solid: 2, glass: 2, none: 2 }, roofs: { hipped: 7, gabled: 2, flat: 1 },
  },
  school: {
    floorH: [3.4, 3.7], groundH: [3.6, 3.9], bay: [2.9, 3.5], surfaces: { plaster: 1 },
    trims: ['#f3efe2', '#b5533c', '#8d5a3a', '#e9dfc6'], joinery: ['#ecece6', '#ecece6', '#6b4a33'], bands: 1, quoins: 0, recess: 0,
    projection: { none: 1 }, projectionDepth: [0, 0], balconies: { none: 1 }, roofs: { hipped: 8, flat: 2 },
    palette: ['#efd9a0', '#f0cfa2', '#e9c3a8', '#f3e6c4', '#dfe3cc', '#e8b98f'],
  },
};
