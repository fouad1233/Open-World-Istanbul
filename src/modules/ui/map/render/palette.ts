import type { GroundId, RoadClass } from '@contracts';

export type Theme = 'day' | 'night';
export type Cover = 'hard' | 'sand' | 'field' | 'green' | 'forest' | 'water';

/** Ground classes that get a colour of their own; everything else is plain city ground. Later ones lie on top. */
export const COVERS: readonly Cover[] = ['hard', 'sand', 'field', 'green', 'forest', 'water'];
export const COVER_OF: Readonly<Partial<Record<GroundId, Cover>>> = {
  plaza: 'hard', quay: 'hard', pier: 'hard', apron: 'hard', runway: 'hard', parking: 'hard', 'pitch-hard': 'hard', industrial: 'hard',
  sand: 'sand', dirt: 'sand', rock: 'sand', farmland: 'field', scrub: 'field', grass: 'green', park: 'green', garden: 'green', cemetery: 'green', 'pitch-grass': 'green', playground: 'green',
  forest: 'forest', grove: 'forest', water: 'water', sea: 'water',
};

interface RoadPaint { fill: string; edge: string }

export interface Palette {
  land: string;
  /** Beyond the edge of the world. */
  beyond: string;
  covers: Record<Exclude<Cover, 'water'>, string>;
  /** From the shore outwards. */
  shore: string;
  shallow: string;
  deep: string;
  /** Strength of the hill shading. */
  relief: number;
  shadow: string;
  /** Four steps from low to high. */
  buildings: readonly [string, string, string, string];
  buildingEdge: string;
  /** Places of worship, stations, hospitals, schools and other buildings everybody knows. */
  civic: string;
  roads: Record<'fast' | 'primary' | 'secondary' | 'street' | 'walk', RoadPaint>;
  path: string;
  ferry: string;
  railEdge: string;
  /** Lies over districts the player has not seen yet. */
  veil: string;
  text: string;
  textHalo: string;
  capsText: string;
  waterText: string;
  streetText: string;
}

export const PALETTES: Readonly<Record<Theme, Palette>> = {
  day: {
    land: '#f3ecdf', beyond: '#dfd8ca', covers: { hard: '#e9e1d2', sand: '#efdfb4', field: '#dfe2b8', green: '#c3dba0', forest: '#a5cb8c' },
    shore: '#a8e0e6', shallow: '#62b4cf', deep: '#2c79a8', relief: 0.5,
    shadow: 'rgba(74, 58, 48, .2)', buildings: ['#ddd1c0', '#d6c8b6', '#cdbdaa', '#c2b09d'], buildingEdge: 'rgba(120, 98, 80, .38)', civic: '#e2b99a',
    roads: {
      fast: { fill: '#f39a4e', edge: '#b9632a' }, primary: { fill: '#fbc963', edge: '#c08d35' }, secondary: { fill: '#fdeaa8', edge: '#c6aa66' },
      street: { fill: '#ffffff', edge: '#cabda9' }, walk: { fill: '#fbe9e2', edge: '#dcb9ab' },
    },
    path: '#b98d6a', ferry: 'rgba(255, 255, 255, .72)', railEdge: 'rgba(255, 255, 255, .85)', veil: 'rgba(233, 230, 224, .62)',
    text: '#33291f', textHalo: 'rgba(255, 252, 245, .92)', capsText: '#6d4c5c', waterText: '#e9fbff', streetText: '#5b4c3e',
  },
  night: {
    land: '#1b2430', beyond: '#121922', covers: { hard: '#212c39', sand: '#2c3036', field: '#1e2e2f', green: '#1c3833', forest: '#17332e' },
    shore: '#2f7f97', shallow: '#164a67', deep: '#0a2138', relief: 0.42,
    shadow: 'rgba(4, 8, 13, .42)', buildings: ['#2b3745', '#324051', '#3b4a5d', '#47586d'], buildingEdge: 'rgba(120, 146, 172, .2)', civic: '#6b5647',
    roads: {
      fast: { fill: '#ffb35c', edge: '#5d3a1b' }, primary: { fill: '#d99a4e', edge: '#40301f' }, secondary: { fill: '#a07f52', edge: '#2c2a28' },
      street: { fill: '#566577', edge: '#151d27' }, walk: { fill: '#6d5a66', edge: '#1a1c26' },
    },
    path: '#7d6a5b', ferry: 'rgba(150, 214, 235, .5)', railEdge: 'rgba(10, 16, 24, .85)', veil: 'rgba(17, 23, 31, .58)',
    text: '#f5ecdc', textHalo: 'rgba(12, 18, 26, .9)', capsText: '#e7b7cf', waterText: '#8fd3e6', streetText: '#c9c3b8',
  },
};

export interface RoadStyle {
  paint: keyof Palette['roads'] | 'path';
  /** First level that shows it. */
  from: number;
  /** Least width in pixels where the real one would be thinner. */
  least: number;
}

export const ROAD_STYLES: Readonly<Record<RoadClass, RoadStyle>> = {
  motorway: { paint: 'fast', from: 0, least: 3.6 }, trunk: { paint: 'fast', from: 0, least: 3.4 }, primary: { paint: 'primary', from: 0, least: 2.9 },
  secondary: { paint: 'secondary', from: 1, least: 2.4 }, tertiary: { paint: 'street', from: 3, least: 2 }, residential: { paint: 'street', from: 4, least: 1.5 },
  living: { paint: 'street', from: 4, least: 1.5 }, busway: { paint: 'street', from: 5, least: 1.4 }, service: { paint: 'street', from: 5, least: 1.1 },
  pedestrian: { paint: 'walk', from: 4, least: 1.8 }, footway: { paint: 'path', from: 6, least: 1 }, steps: { paint: 'path', from: 6, least: 2 },
  cycleway: { paint: 'path', from: 6, least: 1 }, track: { paint: 'path', from: 5, least: 1 },
};
