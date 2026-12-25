import type { RailKind } from '@contracts';

/** Metres from the bed in the map file up to the rail head. Rails of trams lie flush in the street. */
export const HEAD: Record<RailKind, number> = { rail: 0.36, metro: 0.36, funicular: 0.36, tram: 0.04, 'nostalgic-tram': 0.04, 'cable-car': 0 };
/** Half a gauge between the middles of the rails: standard and metre gauge. */
export const HALF_GAUGE: Record<RailKind, number> = { rail: 0.7525, metro: 0.7525, funicular: 0.7525, tram: 0.7525, 'nostalgic-tram': 0.535, 'cable-car': 0 };
/** Contact wire above the rail head: where the pantographs of `kit/rail` end. */
export const WIRE: Record<RailKind, number> = { rail: 5.56, metro: 5.3, funicular: 0, tram: 4.84, 'nostalgic-tram': 4.84, 'cable-car': 0 };
/** Metres between two masts on straight track. */
export const SPAN: Record<RailKind, number> = { rail: 48, metro: 42, funicular: 0, tram: 30, 'nostalgic-tram': 28, 'cable-car': 0 };
/** Every rope of a cable car hangs this far from the middle of the line. */
export const ROPE_SIDE = 2.6;
