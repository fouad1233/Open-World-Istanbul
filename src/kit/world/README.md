# kit/world — tile data

Brings the map files into the form the game uses. Format: [`docs/world-format.md`](../../../docs/world-format.md)

```mermaid
flowchart LR
  N[names.ts: publicPlaceName] --> D
  B[(.owt)] --> D[decode-tile.ts<br/>paint.ts: polygons into the class raster] --> P[zones.ts: terrain patches] --> C[clear zones] --> T[TileData]
  S[TileSource<br/>can be copied to a worker] --> O["openTile(source)"] --> B
  T --> PV["paving.ts: which cells the streets touch,<br/>strips between carriageways"]
  T --> H["heights.ts: sampleHeight, nodeNormal, gridIndices"]
  F[(far.owc)] --> FD[decode-far.ts] --> U[FarData]
  R[(roads.owc)] --> RD["decode-roads.ts: openRoads"] --> RT[RoadData]
  L[(rails.owc)] --> LD["decode-rails.ts: openRails"] --> LT["RailLineData[]"]
```

- **In a worker:** `const tile = await openTile(input.source)`; the result is cached, treat it as read-only.
- **Height:** a 4 m cell is split along the south-west to north-east diagonal. The picture (`gridIndices`), `sampleHeight` and Rapier use the same triangles; a test compares all three.
- **Tables:** the order of `GROUND`, `BUILDING_KINDS`, `EDGE`... is part of the file format; add only at the end.
- `centre`, `pickPolygons`: small operations on polygon sets.
- **Roads:** `openRoads(bytes)` gives the graph as typed arrays (`nodes`, `edges`, `points`, `names`); edge e owns points `edges.start[e]` to `edges.start[e + 1]`. Bits: `ROAD_FLAGS`, `NODE_FLAGS`.
- **Rails:** `openRails(bytes)` gives one `RailLineData` per line: `out` is the track of one direction, `back` the track of the other one (`null`: both share `out`), each in the direction of travel with its own `stations`. `leavesAtStart` / `leavesAtEnd`: the real track goes on beyond the map.
- **Ground raster:** the file stores only the land between the polygons; `paint.ts` paints ponds, footprints and surfaces over it with the same arithmetic as `tools/geo/owi_geo/pack_raster.py`. Change both or neither.
- **Names:** `names.ts` takes companies and private persons out of every name (`tile.pois[].name`, `tile.names`): sponsors of stadiums become the district, a private hospital gets an invented name that is stable, traders lose theirs. Famous cases are lines `original>replacement` in its table; rules per OSM type follow. After a change add the case to `names.test.ts` and rebuild the map data (`src/modules/ui/map/data`). Street names come from `decode-roads.ts` and are not touched.
- `tile.deckMarks`: road paint on bridges, separate from `marks` because it lies on `decks`.
- `ortakoy.owt` is a real tile, the fixture of `files.test.ts`. After a change of the format copy `public/worlds/istanbul/tiles/7_-6.owt` here.
