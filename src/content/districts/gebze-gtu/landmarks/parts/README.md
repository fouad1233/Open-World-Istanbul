# gebze-gtu/landmarks/parts — a campus from a set of parts

A building is an outline of the map plus one function per side that dresses the wall.

```mermaid
flowchart LR
  F[front.ts<br/>drawing on a wall: u, y, d] --> D[dress.ts<br/>plain, punched, bays, fields, over]
  D --> B[body.ts<br/>outline, courts, storeys, parapet, collision]
  F --> E[entrance.ts<br/>doors, columns, names]
  S[skins.ts<br/>colours] --> D
  R[roof.ts<br/>solar field, lift house, plant, lantern] --> M[landmarks]
  B & E --> M
  H[hall.ts] & K[brick-block.ts] & C[carport.ts] & P[signpost.ts] & A[along.ts<br/>strips and kerbs] --> M
  TU[turnstile.ts] & FO[forecourt.ts] & Y[yard.ts] & T[topiary.ts] --> M
  MW[make-wall.mjs] --> WJ[(wall.json)] --> WP[wall-piece.ts] --> M
  SF[street-fence.ts] --> WP
  N[annex.ts] & G[green.ts<br/>hedges, bushes] & O[outside.ts, garden.ts, boards.ts<br/>small things] --> M
  J[heights.json] --> L[lie.ts<br/>ground under wide landmarks] --> M
  CU[cut.ts<br/>axis, heights, rows of logs] --> U[altgecit.ts]
  LG[logs.ts, juniper.ts, laid.ts,<br/>fittings.ts, graffito.ts, under-bridge.ts] --> U
  CU & SL[stream-line.ts<br/>level, course, section] --> D2[make-ground.mjs] --> DJ[(district.json: terrain, clear<br/>cut.json, stream.json)]
  DJ --> ST[stream.ts] --> S5[dere-*.ts]
  ST -. live .-> FL[flow.ts<br/>running water]
  PA[panels.ts<br/>white panels, square windows] & PO[portico.ts<br/>terracotta box, glass, porch, steps] & SB[slabs.ts<br/>washed slabs in fields] & SH[shelters.ts<br/>bus, bicycles, lamp, bare tree] --> M
```

```ts
const roof = body(b, {
  plan: rect(0, 0, 60, 40), courts: [rect(0, 0, 20, 12)], storeys: [3.7, 3.6, 3.6], wall: plain(WHITE),
  sides: { front: fields([5, plain(WHITE)], [0, bays({ wall: WHITE, every: 4, pier: 0.4 })], [5, plain(WHITE)]), back: punched({ wall: WHITE, size: [1.5, 1.7], sill: 1, every: 3 }) },
});
solar(b, 30, 12, { y: roof, z: -13 });
```

| File | Job |
| --- | --- |
| `front.ts` | `Front`: a stretch of wall as somebody in front of it sees it; `u` to the right, `y` up, `d` towards the viewer |
| `dress.ts` | facades: `plain`, `punched` (single windows), `bays` (glass between piers), `glaze` (one piece of glass with bars), `fields` (from left to right, 0 = share the rest), `over` (one on top of the other) |
| `body.ts` | `body` draws walls, parapet and roof over any outline and returns the height of the roof; `sides` by direction, `edges` by number |
| `entrance.ts`, `roof.ts` | doors, columns, letters, hedges; what stands on flat roofs |
| `hall.ts` | steel hall with open gables: the two aerospace halls |
| `brick-block.ts` | the two dark brick institutes and their screen of branches |
| `carport.ts`, `signpost.ts` | solar car parks, direction signs |
| `annex.ts` | plain block of one or two storeys with a red roof edge: architecture K and U |
| `green.ts` | `hedgeRow` along a line, `ballBush`: a dark core with leaves on its skin |
| `outside.ts` | air conditioners, thin railings, refuse bins on wheels, `farBars`: window frames for LOD 1 |
| `garden.ts` | log benches, picnic table, shelter, steel bin, cone post; the grey lamps of the campus come from the street furniture (`lamp-campus`) |
| `boards.ts`, `campus-map.json` | bird board, reading board, map of the campus on a post; all drawings our own, the map from OpenStreetMap |
| `lie.ts`, `heights.json` | heights of the ground under landmarks that reach over a slope |
| `along.ts` | what runs along a line on the ground: `strip` of paving, `paintedKerb` in yellow and white, colours of pavers and cycle lanes |
| `turnstile.ts` | ways of a gate: turnstile, swing gate, steel rail, lift gate, post that bends |
| `forecourt.ts` | level ground round the main gate: kerbs of its traffic islands, signs, covered walk, stand for bicycles, parcel lockers |
| `topiary.ts` | clipped green: `clipped` (egg, candle, spiral), `hedgeRow` along a line; leaves of cypress, juniper, grey hedge, barberry |
| `yard.ts` | `pathLamp`, `slatBench`, `binTrio`, `mapBoard`, `noticePanel`, `cutPlane` (plane tree cut back to its trunk), `stem` (tapered wood) |
| `street-fence.ts` | the wall along the street: `fenceBay` (split stone, iron panels, razor wire) and `pier`. Bars and wire are threads of the bridge kit: even lines from afar, no shimmer |
| `wall-piece.ts` | one landmark of that wall with its pavement, and what stands there: cabinet, signs, tarpaulin |
| `make-wall.mjs` → `wall.json` | lays the wall on the ground, one point per post; run it again when the map or a `terrain` patch near the street changes |
| `make-lanes.mjs` → `lanes.json` | lays the cycle ways of the map on the ground, terrain patches of the district included; leaves out zones whose `clear` names `roads` and `props`: there a landmark lays the street itself |
| `cut.ts` + `cut.json` | the cut of the underpass as numbers: middle line, height of the road, rows of logs, ground beside it |
| `stream-line.ts` + `stream-osm.json` | the stream as numbers: line of the map, level of the water (it only falls, the ground of the map does not), course and section of the bed |
| `make-ground.mjs` | digs cut and bed into the terrain: writes `terrain`, `clear`, `at`, `height` and `radius` of `gtu-altgecit` and `gtu-dere-*`, `cut.json` and `stream.json`, and says how far the ground would come through road or water |
| `stream.ts`, `flow.ts` | bed, banks, stones, reeds and bushes from the sections of `stream.json`; the moving surface with foam, browser only, one draw call per piece |
| `laid.ts` | `ribbon` between two lines with running texture metres, `Ground` = collision nobody sees, `castWall` = stained concrete with the joints of its formwork |
| `logs.ts`, `juniper.ts` | retaining wall of stacked concrete logs, slope under spreading juniper |
| `fittings.ts` | guard rail with round bars, mesh fence of the railway, lamp with a bent arm, orange lane posts, iron railing and bollards of the stream bridge |
| `under-bridge.ts`, `graffito.ts` | the bridge over the road with name boards, ceiling, lamps; the spray paint on its west wall (own drawing) |
| `panels.ts` | `panels`: dress of white panels with thin lines and square windows of four panes in pairs, brick under the lowest |
| `portico.ts` | entrance side of computer engineering: box of terracotta tiles with five framed windows, columns, glass wall, porch with the sign, steps |
| `slabs.ts` | `paving`: dark washed slabs in fields between light bands, `field` with a square inside a square |
| `shelters.ts` | `busShelter` with curved roof, `bikeShelter`, `campusLamp`, `bareTree` |

**Levels:** LOD 0 has real recesses and bars, LOD 1 flat glass on a closed wall, LOD 2 one strip of glass per storey. A dress decides by `f.b.lod`.
**Trap:** walls reach 1.2 m into the ground, so a model on a slope shows no gap; level the ground with `terrain` all the same.
`Front`, `dress` and `body` know nothing about the campus and would serve any modern building: candidates for a kit.
