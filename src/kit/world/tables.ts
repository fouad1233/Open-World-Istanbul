import type { BarrierKind, BuildingKind, GroundDef, GroundId, MarkKind, RailKind, RoadClass, TreeKind } from '@contracts';
import ground from '../../../worlds/ground.json' with { type: 'json' };

/** Ground classes in file order: the value of a raster cell is the index in this list. */
export const GROUND = ground as unknown as readonly GroundDef[];
const GROUND_INDEX = new Map(GROUND.map((g, i) => [g.id, i]));
export const groundIndex = (id: GroundId): number => GROUND_INDEX.get(id)!;

/** Flags of `TileBuildings.edges`; edge i runs from vertex i to the next vertex of its ring. */
export const EDGE = {
  /** Looks at a street or a square: main facade. */
  street: 1,
  /** Shared with a neighbour: blind wall below the neighbour's roof. */
  party: 2,
  /** The entrance is on this edge; exactly one per building. */
  door: 4,
  /** Looks at a shopping street: shopfronts on the ground floor. */
  shops: 8,
  /** A street runs through here (`gateways.json`): wall only above the opening. Has none of the other flags but `party`. */
  open: 16,
} as const;

/** The order of every list below is part of the file format: append, never reorder. */
export const ROAD_CLASSES: readonly RoadClass[] = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living', 'service', 'pedestrian', 'footway', 'steps', 'cycleway', 'track', 'busway'];
export const BUILDING_KINDS: readonly BuildingKind[] = ['yes', 'apartments', 'house', 'residential', 'office', 'commercial', 'retail', 'industrial', 'warehouse', 'school', 'university', 'hospital', 'hotel', 'public', 'mosque', 'church', 'synagogue', 'train_station', 'transportation', 'stadium', 'garage', 'roof', 'greenhouse', 'shed', 'historic', 'ruins', 'tower', 'military', 'terminal', 'hangar', 'construction'];
export const ROOF_SHAPES = ['unknown', 'flat', 'gabled', 'hipped', 'pyramidal', 'skillion', 'dome', 'round', 'mansard', 'onion', 'cone'] as const;
export const MARK_KINDS: readonly MarkKind[] = ['lane', 'centre', 'centre-dashed', 'edge', 'stop', 'zebra', 'parking', 'arrow-ahead', 'arrow-left', 'arrow-right', 'tram-rail'];
export const RAIL_KINDS: readonly RailKind[] = ['rail', 'tram', 'nostalgic-tram', 'metro', 'funicular', 'cable-car'];
export const TREE_KINDS: readonly TreeKind[] = ['generic', 'plane', 'cypress', 'pine', 'judas', 'linden', 'palm', 'olive', 'stone-pine', 'avenue-plane', 'cedar', 'old-pine'];
export const BARRIER_KINDS: readonly BarrierKind[] = ['wall', 'fence', 'city-wall', 'retaining', 'hedge', 'guard-rail', 'railing'];
export const DECK_KINDS = ['bridge', 'footbridge', 'lid', 'pier'] as const;

/** `w123` or `r123`; negative ids are relations. */
export const osmKey = (id: number): string => (id < 0 ? `r${-id}` : `w${id}`);
