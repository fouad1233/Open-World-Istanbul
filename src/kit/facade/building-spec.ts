import type { DistrictStyle, FacadeStyle, RoofStyle, TileBuildings } from '@contracts';
import { BUILDING_KINDS } from '../world/tables.ts';
import { between, choose, rgb, roll, seedOf, shade, weighted } from './dice.ts';
import { smallestBox } from './outline.ts';
import { STYLE_TABLE } from './style-table.ts';
import type { BuildingOverride, BuildingRecord, BuildingSpec, RoofSpec, WallStyle } from './types.ts';

/** Estimates come in steps of one storey on top of a parapet (`tools/geo`). */
const STOREY = 2.72, TOP = 0.8;
/** `ROOF_SHAPES` of the map as roofs we build; pyramids, cones and mansards become hipped. */
const MAP_ROOFS: ReadonlyArray<RoofStyle | null> = [null, 'flat', 'gabled', 'hipped', 'hipped', 'metal', 'dome', 'metal', 'hipped', 'dome', 'hipped'];

const TILES = ['#a8644a', '#9c5b45', '#b27254', '#8f5644', '#ad7459', '#80574a', '#99614e', '#b57f62', '#8b6354'];
const FLATS = ['#8f8b84', '#a29e95', '#7c7a76', '#b3afa6', '#97928a', '#6f6e6c', '#a9a196'];
const SHEETS = ['#8e999f', '#9ba4a6', '#7b8a92', '#8a5a48', '#5f7f7a', '#a4a8a5', '#6e7d6f'];

/** Facts about building `i` of a tile. */
export function recordOf(b: TileBuildings, i: number): BuildingRecord {
  const box = smallestBox(b.xz, b.ringStart[b.polyStart[i]], b.ringStart[b.polyStart[i] + 1]);
  return {
    osm: b.osm[i], kind: BUILDING_KINDS[b.kind[i]] ?? 'yes', width: box.width, depth: box.depth, height: b.height[i], levels: b.levels[i], estimate: b.estimate[i],
    roof: b.roof[i], roofHeight: b.roofHeight[i], wallColor: b.wallColor[i], roofColor: b.roofColor[i],
  };
}

/** One deterministic description of a building. Same record and style: same house, in every level of detail. */
export function buildingSpec(r: BuildingRecord, district: DistrictStyle, override: BuildingOverride = {}): BuildingSpec {
  const seed = seedOf(r.osm), area = r.width * r.depth, storeys = r.levels || Math.max(1, Math.round(((r.height || r.estimate) - TOP) / STOREY));
  const wanted = override.facade ?? styleOf(r, district, seed, area, storeys);
  // Stone inns and baths have at most three storeys; what is taller in the old town dates from after 1880.
  const tooTall = wanted === 'ottoman' && !override.facade && (r.levels || r.height / 4) > 3.5 && r.kind !== 'tower' && r.kind !== 'historic';
  const special = specialOf(r, wanted), style: WallStyle = tooTall ? 'levantine' : wanted === 'mosque' || wanted === 'church' ? 'ottoman' : wanted, t = STYLE_TABLE[style];
  const groundH = between(seed, 1, ...t.groundH);
  let floorH = between(seed, 2, ...t.floorH);
  const known = override.height ?? r.height, count = override.floors ?? r.levels;
  const floors = count || (known > 0 ? Math.max(1, Math.round((known - groundH) / floorH) + 1) : guessFloors(style, district, storeys, area, seed));
  let height = groundH + (floors - 1) * floorH;
  if (known > 0) {
    height = Math.max(2.4, known);
    if (floors > 1) floorH = Math.max(2.3, (height - groundH) / (floors - 1));
  }

  const wear = Math.min(1, Math.max(0, district.wear + (roll(seed, 3) - 0.5) * 0.6));
  const roof = roofOf(r, style, district, seed, floors, area, override.roof), flat = roof.pitch === 0;
  const paint = override.color ? rgb(override.color) : r.wallColor ? r.wallColor & 0xffffff : rgb(choose(seed, 4, t.palette ?? district.palette));
  const surface = weighted(seed, 5, t.surfaces);
  const wall = override.color || r.wallColor ? paint : shade(paint, between(seed, 6, 0.9, 1.05) - wear * 0.06, roll(seed, 7) - 0.5);
  const tight = Math.min(r.width, r.depth) < 5.5 || floors < 2;
  return {
    seed, style, special, floors, groundH: Math.min(groundH, height), floorH, height, roof, wear, surface: surface === 'plaster' && wear > 0.86 ? 'plaster-worn' : surface,
    parapet: flat ? between(seed, 8, 0.45, 1.05) : 0,
    wall: surface === 'brick-red' ? shade(0x93604c, between(seed, 6, 0.88, 1.15)) : wall, trim: rgb(choose(seed, 9, t.trims)), joinery: rgb(choose(seed, 10, t.joinery)),
    bay: between(seed, 11, ...t.bay), bands: roll(seed, 12) < t.bands, quoins: roll(seed, 13) < t.quoins,
    recess: !tight && roll(seed, 14) < t.recess ? between(seed, 15, 0.7, 1.1) : 0,
    projection: tight ? 'none' : weighted(seed, 16, t.projection), projectionDepth: between(seed, 17, ...t.projectionDepth),
    balconies: floors < 2 ? 'none' : weighted(seed, 18, t.balconies),
  };
}

function specialOf(r: BuildingRecord, style: FacadeStyle): BuildingSpec['special'] {
  if (style === 'mosque' || style === 'church') return style;
  if (r.kind === 'synagogue' || r.kind === 'tower') return r.kind;
  return r.kind === 'roof' ? 'canopy' : null;
}

function styleOf(r: BuildingRecord, district: DistrictStyle, seed: number, area: number, storeys: number): FacadeStyle {
  const share = (s: FacadeStyle): number => district.facades[s] ?? 0, narrow = Math.min(r.width, r.depth), old = share('rowhouse') + share('timber') + share('ottoman') + share('levantine') > 25;
  switch (r.kind) {
    case 'mosque': return 'mosque';
    case 'church': return 'church';
    case 'industrial': case 'warehouse': case 'hangar': case 'greenhouse': return 'industrial';
    case 'garage': case 'shed': return 'informal';
    case 'school': return 'school';
    case 'university': case 'public': case 'train_station': case 'military': case 'stadium': case 'terminal': case 'transportation': return area < 60 ? 'office' : 'civic';
    case 'hospital': return storeys > 5 ? 'office' : 'civic';
    case 'historic': case 'ruins': case 'synagogue': case 'tower': return 'ottoman';
    case 'office': case 'commercial': return storeys >= 13 ? 'glass-tower' : old && roll(seed, 20) < 0.6 ? 'levantine' : 'office';
    case 'hotel': return old && storeys < 9 ? 'levantine' : storeys >= 15 ? 'glass-tower' : 'office';
    case 'retail': if (area > 1300) return 'mall'; break;
    case 'construction': return 'informal';
    case 'house': if (area > 45 && share('villa') + share('apartment') > 60 && storeys < 4) return roll(seed, 20) < 0.6 ? 'villa' : 'informal'; break;
    default: break;
  }
  const homes = r.kind === 'apartments' || r.kind === 'residential' || r.kind === 'house';
  if (storeys >= 13) return !homes && roll(seed, 20) * 100 < share('glass-tower') * 4 + share('office') ? 'glass-tower' : 'estate';
  if (!homes && area > 2600 && storeys < 6) return old ? 'ottoman' : roll(seed, 20) < 0.3 ? 'mall' : 'industrial';
  if (!homes && area > 1100 && storeys < 4 && narrow > 18) return old ? (roll(seed, 20) < 0.5 ? 'ottoman' : 'civic') : roll(seed, 20) < 0.62 ? 'industrial' : 'office';
  // Only styles that fit the plot take part in the draw.
  const fits: Partial<Record<FacadeStyle, boolean>> = {
    villa: area > 55 && area < 420, rowhouse: area < 170 && narrow < 11, timber: area < 280 && storeys < 6, yali: area > 90, levantine: area > 40 && storeys < 10, estate: area > 130, ottoman: area > 140,
    'glass-tower': storeys > 10, office: area > 110, industrial: area > 260, mall: area > 1200, informal: area < 230 && storeys < 6, school: area > 400, civic: area > 250,
  };
  const facades = Object.fromEntries(Object.entries(district.facades).filter(([k]) => fits[k as FacadeStyle] ?? true)) as DistrictStyle['facades'];
  if (area < 26) return old ? 'rowhouse' : 'informal';
  return Object.keys(facades).length ? weighted(seed, 20, facades) : 'apartment';
}

/** The surface model is coarse and reads low in narrow streets: lean towards what is usual in the district. */
function guessFloors(style: WallStyle, d: DistrictStyle, storeys: number, area: number, seed: number): number {
  if (area < 14) return 1;
  if (style === 'industrial' || style === 'mall') return Math.min(3, Math.max(1, Math.round(storeys / 2)));
  if (style === 'ottoman') return Math.min(3, Math.max(1, Math.round(storeys * 0.6)));
  if (storeys > d.floors.max + 2) return storeys;
  const limit: Partial<Record<WallStyle, number>> = { villa: 3, rowhouse: 4, timber: 4, yali: 3, informal: 4, civic: 5, school: 5 };
  const max = Math.min(d.floors.max, limit[style] ?? 99, area < 32 ? 2 : area < 50 ? 4 : 99), typical = Math.min(max, d.floors.typical), min = area < 60 ? 1 : Math.min(max, d.floors.min);
  const lean = style === 'villa' || area < 60 ? 0.35 : 0.6;
  return Math.min(max, Math.max(min, Math.round(storeys * (1 - lean) + typical * lean + (roll(seed, 21) - 0.5) * 1.9)));
}

function roofOf(r: BuildingRecord, style: WallStyle, d: DistrictStyle, seed: number, floors: number, area: number, wanted?: RoofStyle): RoofSpec {
  const own = STYLE_TABLE[style].roofs, mapped = MAP_ROOFS[r.roof], low = Math.min(r.width, r.depth);
  let kind: RoofStyle = wanted ?? mapped ?? 'flat';
  if (!wanted && !mapped) {
    if (floors > 9 || low > 34) kind = style === 'industrial' ? 'metal' : 'flat';
    else {
      // District and style both have a say.
      const both: Partial<Record<RoofStyle, number>> = {};
      for (const k of ['flat', 'hipped', 'gabled', 'metal', 'dome', 'garden'] as const) both[k] = (own[k] ?? 0) * (0.15 + (d.roofs[k] ?? 0));
      kind = weighted(seed, 22, both);
    }
  }
  const color = r.roofColor ? r.roofColor & 0xffffff : null, wide = Math.max(0.4, low / 2);
  const steep = r.roofHeight > 0.3 && mapped !== 'flat' ? Math.min(1.2, r.roofHeight / wide) : 0;
  if (kind === 'hipped' || kind === 'gabled') return { kind, pitch: steep || between(seed, 23, 0.32, 0.5), mat: 'roof-tile', color: color ?? rgb(choose(seed, 24, TILES)), eaves: between(seed, 25, 0.25, style === 'timber' || style === 'yali' ? 0.8 : 0.5) };
  if (kind === 'metal') return { kind, pitch: steep || between(seed, 23, 0.1, 0.24), mat: 'corrugated', color: color ?? rgb(choose(seed, 24, SHEETS)), eaves: 0.18 };
  if (kind === 'dome') return { kind, pitch: 0, mat: 'lead', color: color ?? 0x8b9196, eaves: 0 };
  return { kind, pitch: 0, mat: kind === 'garden' ? 'grass' : 'roof-felt', color: color ?? (kind === 'garden' ? 0x6f8a4a : rgb(choose(seed, 24, FLATS))), eaves: 0 };
}
