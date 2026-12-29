# World files

The map is compiled once (`tools/geo`), the game reads finished files. All binary files share one container: **OWC**.
Writer: `tools/geo/owi_geo/columns.py` · Reader: `src/core/columns/columns.ts` · Tile decoder: `src/kit/world/decode-tile.ts`

```mermaid
flowchart LR
  OSM[(OSM + DEM)] --> GEO[tools/geo]
  GEO --> IDX[index.json]
  GEO --> TILE[tiles/tx_tz.owt<br/>512 m tile]
  GEO --> FAR[far.owc<br/>whole city, coarse]
  GEO --> ROADS[roads.owc<br/>road graph]
  GEO --> RAILS[rails.owc<br/>rail lines]
  GEO --> FERRY[ferries.json]
  TILE --> KIT["@kit/world<br/>openTile()"]
  KIT --> LAYERS[layers: terrain, roads, buildings, trees...]
  FAR --> WORLD[world module]
  ROADS --> GRAPH[roads module]
  RAILS --> RAIL[rails module]
```

Place: `public/worlds/<world>/`. World definition: `worlds/<world>/world.json`. Ground classes: `worlds/ground.json`.
The map may be compiled in parts (`partOf`, see [`tools/geo`](../tools/geo/README.md)); the finished files know nothing of it: one index, one far city, one road graph.

## Axes

x = east, y = up, z = **south**, metres. Sea level y = 0. Tile (tx, tz): `x ∈ [tx·512, tx·512+512)`, `z ∈ [tz·512, tz·512+512)`.
`yaw` = `rotation.y` of three.js: 0 looks north, positive turns left.

## The OWC container

```
gzip( "OWC1" | u32 header length | header JSON | pad to 4 | column data, each padded to 4 )
header = { meta: {...}, columns: [ { name, type, count, at, codec?, stride?, planes?, scale?, offset? } ] }
```

- `type`: u8 i8 u16 i16 u32 i32 f32, little endian.
- `codec: "delta"`: the value is the difference to the value `stride` places before. `codec: "grid"`: the difference to the prediction `left + up − upleft`, row length = `stride`.
- `planes: 1`: bytes are written plane by plane (all low bytes first).
- Real value = stored × `scale` + `offset`. The header says how a column is stored, readers never assume it: scales below are what the writer uses today.
- **Adding a column breaks no reader.** Removing one, changing its meaning or changing the order of a table raises the version (`meta.v`).

## Tile: `tiles/<tx>_<tz>.owt`

`meta = { v: 1, tx, tz, names: string[], decks: [{ kind, osm, ground, thickness }] }`

Plan positions (`*.xz`) are i16 **relative to the tile centre**, steps of 1/64 m, `delta` 2, so they may reach ±256 m beyond the tile. The decoder turns them into metres from the tile corner.
Rings are not closed (last point = first point is not written). Outer rings run counter-clockwise on a north-up map, holes clockwise.

| Column | Type | Count | Content |
| --- | --- | --- | --- |
| `height` | i16 ×0.02, grid 131 | 131² | 4 m grid with 1 extra row on each side. Corrections for roads, squares and quays are **included**; under a bridge it is the ground below |
| `ground.run` `ground.class` | u16 u8 | run | 1 m cells, 512², row number in `worlds/ground.json`, row by row from the north-west, as run lengths and values. Holds only the land **between** the polygons: the decoder paints ponds (`water`), footprints (`building`, not kind `roof`) and surfaces over it, in this order; a cell belongs to a polygon when its centre lies inside |
| `ground` | u8 | 512² | the same without tricks, all cells; a file has either this column or the two above |
| `b.rings` / `b.ringSize` | u8 / u16 | building / ring | number of rings / number of vertices |
| `b.xz` | plan | 2·vertex | |
| `b.osm` | u32, delta 1 | building | bit 31 = relation. **Buildings are sorted by this value**, parts follow each other |
| `b.yBase` `b.yDoor` | i16 ×0.02 | building | lowest ground under the footprint / ground at the door |
| `b.height` | u16 ×0.1 | building | wall-top height on the map (from `yDoor`), 0 = unknown |
| `b.estimate` | u16 ×0.1 | building | estimate from the surface model and the neighbours, always filled |
| `b.minHeight` `b.roofHeight` | u16 ×0.1 | building | |
| `b.levels` `b.kind` `b.roof` | u8 | building | storeys, `BUILDING_KINDS`, `ROOF_SHAPES` |
| `b.wallColor` `b.roofColor` | u32 | building | `0x1RRGGBB` or 0 |
| `b.neighbourhood` | u16 | building | `index.json` → `neighbourhoods` |
| `b.edges` | u8 | vertex | `EDGE` flags: street 1, party 2, door 4, shops 8 |
| `b.name` | i32 | building | index into `names` or −1 |
| `s.rings` `s.ringSize` `s.xz` `s.ground` | u16 u16 plan (1/32 m) u8 | surface | crisp ground areas; they **never overlap** and are clipped to the tile |
| `m.size` `m.xz` `m.kind` `m.width` | u16 plan u8 u16 ×0.05 | line | road paint, `MARK_KINDS` |
| `dm.size` `dm.xz` `dm.kind` `dm.width` | as `m.*` | line | road paint **on bridges**: lies on the decks, not on the ground |
| `deck.verts` `deck.tris` `deck.parapets` `deck.piers` | u32 | deck | counts |
| `deck.xz` `deck.y` | plan, i16 ×0.02 | vertex | top surface of bridges, overpasses and underpass lids |
| `deck.index` `deck.parapet` | u32 | 3·triangle, 2·edge | vertex number inside the deck; on a parapet edge the outside is on the right |
| `deck.pierXz` `deck.pierY` `deck.pierYaw` `deck.pierWidth` | plan i16 ×0.02 i16 ×π/32768 u16 ×0.05 | pier | top level, direction, width across |
| `r.size` `r.xz` `r.y` `r.kind` `r.flags` | u16 plan i16 ×0.02 u8 u8 | track | `RAIL_KINDS`; 1 bridge, 2 tunnel |
| `t.xz` `t.kind` `t.height` | plan u8 u8 ×0.1 | tree | only mapped trees and street trees; forests and parks are scattered in the game from the class raster |
| `f.size` `f.xz` `f.kind` `f.height` | u16 plan u8 u16 ×0.05 | fence or wall | `BARRIER_KINDS` |
| `p.rings` `p.ringSize` `p.xz` `p.level` | u8 u16 plan i16 ×0.02 | pond | waters above sea level |
| `poi.xz` `poi.type` `poi.yaw` `poi.name` `poi.building` | plan u16 i16 ×π/32768 i32 i32 | place | index into `poiTypes`; places in a building sit on its front, `yaw` looks outwards |

| `e.node` `e.move` `e.y` | u16 delta 1, i8 ×0.05 pairs, i16 ×0.02 | node | only tiles with a quay. Nodes of the 131² grid that stand at the wall: how far they move sideways (x z) and their height there. `height` itself holds the level of the pavement up to one cell out over the sea; a node with `e.y` < 0 is the foot of the wall or sea bed |
| `v.node` `v.y` | u16 delta 1, i8 ×0.1 | node | height of nodes of the 8 m grid when seen from afar, so that coarse squares cross the water on the coastline |
| `q.size` `q.xz` | u16 plan | line | quay walls, water on the right |

The diagonal of a terrain cell must be **the same** in the picture, in `sampleHeight` and in the collision surface; see `src/kit/world/README.md`.

## Far city: `far.owc`

`meta = { v, x, z, heights: {cell: 32, width, height}, ground: {cell: 8, ...}, neighbourhood: {cell: 64, ...}, tiles: ["tx_tz", ...] }` (x, z = north-west corner of the world)
The grids are one rectangle around all tiles, 106 x 83 of them today. Where nothing was compiled they hold open sea; land without tiles (the woods of Ömerli) has heights and ground but no boxes.

| Column | Type | Content |
| --- | --- | --- |
| `h` | i16 ×0.05, grid width | height nodes, sea bed negative |
| `g` / `n` | u8 / u16 | ground class / neighbourhood number |
| `b.count` | u32 / tile | number of boxes in the tile; boxes have **the same order** as the buildings in the tile file |
| `b.xz` | i16 1/64, delta 2 | box centre relative to the tile centre |
| `b.yaw` | u8 ×π/256 | |
| `b.width` `b.depth` | u16 ×0.1 | |
| `b.y` `b.height` | i16 ×0.1, u16 ×0.1 | `yBase`; height is `height` or `estimate`, from the base |
| `b.kind` `b.neighbourhood` `b.osm` | u8 u16 u32 delta 1 | |

## Road graph: `roads.owc`

`meta = { v, names: string[] }`. Junctions and dead ends are nodes, the pieces between them edges. World metres.

| Column | Type | Content |
| --- | --- | --- |
| `n.xz` | i32 ×1/32, delta 2 | node |
| `n.flags` | u8 | 1 traffic lights, 2 edge of the world |
| `e.from` `e.to` | u32 delta 1 | node numbers |
| `e.class` | u8 | `ROAD_CLASSES` |
| `e.lanesF` `e.lanesB` `e.speed` | u8 | lanes, km/h |
| `e.width` | u16 ×0.05 | carriageway width |
| `e.flags` | u8 | 1 bridge, 2 tunnel, 4 roundabout, 8 slip road, 16 open to cars, 32 open to pedestrians, 64 inside a building |
| `e.name` `e.osm` | u32 | `e.name` = index into `names`, 0 = no name |
| `e.size` | u16 | number of points (ends included) |
| `pt.xz` / `pt.y` | i32 ×1/32 delta 2 / i16 ×0.02 | centre line of the driven surface |

## Rail lines: `rails.owc`

`meta = { v, lines: [{ id, name, kind, color, loop, stations: [{ name, s }], leaves: [start, end], back?: { track, stations, leaves } }] }`; `l.size` u32 per track, `pt.xz` i32 ×0.01 delta 2, `pt.y` i16 ×0.02, `pt.flags` u8 (1 bridge, 2 tunnel).
Track i is line i on the way out; the tracks of the way back follow, `back.track` is their number. No `back`: both directions share the track, or it is a `loop`. `s` = metres along the plan. `leaves`: the real track goes on beyond the map. The lines are chosen by the files `src/content/rail/*.json`.

## `index.json`, `ferries.json`

`index.json` = `WorldIndex` (`src/contracts/tile.ts`). `tiles[key]`: `bytes` of the file, number of `buildings`, `land` = share of the tile that is not sea, `top` = highest building or ground in metres above the sea. Tiles that are nothing but open sea, or land that is seen only from afar, are not listed and have no file: the far city says which of the two it is. `ferries.json` = `[{ name, points: [[x, z], ...] }]`.

## `gateways.json`

Streets for cars that run through houses, written by `tools/geo/gateways.ts` from the packed map; types in `src/contracts/ext/gateways.ts`. `openTile` puts it into the tile, so every reader of
`TileData` sees the same houses. Without the file the streets run into walls.

| Field | |
| --- | --- |
| `map` | `stampOf` the index and the size of `roads.owc`: a test compares it |
| `tiles[key].houses` | `osm`, `rings` (x, z, edge flags per corner; replaces the footprint), `gates`. Edge flag 16 = opening: wall only above it |
| `gates[].area` `walls` `line` | ground of the passage; side walls ax, az, bx, bz with the passage on their outer side; middle of the street |
| `tiles[key].out` | houses that are left out |
| `tiles[key].lay` | paving where houses stood: row of `ground.json`, then x, z |
| `tiles[key].lids` | OSM ways whose lid is taken away: it stands in the air and carries nothing |

Tile-local metres. The height of a gateway is not in the file: 4.5 m to the ceiling, 4.2 m below its beams, less in low houses but never below 2.8 m (`planBuilding`).
