# street-props/plan

Decides what stands where on one tile. Pure functions on `TileData` and the roads of the tile; the same tile always gets the same furniture.

```mermaid
flowchart TB
  A["1 district files"] --> B["2 traffic lights, zebra signs<br/>junctions.ts"] --> C["3 places of the map: stops, taxi ranks,<br/>cash machines, markets — places.ts"]
  C --> D["4 rows of lamps — lamps.ts"] --> E["5 street names — junctions.ts"] --> F["6 cafe tables — places.ts"]
  F --> G["7 squares, parks, quays — furniture.ts"] --> H["8 kerb and wall rows — furniture.ts"]
  A & B & C & D & E & F & G & H --> P["planner.ts<br/>place, slide, around, hang"] --> S["site.ts<br/>is there room?"]
  R[rules.ts] -.-> C & D & F & G & H
```

Who comes first gets the place: the order in `plan.ts` is the order of importance.

| File | Job |
| --- | --- |
| `rules.ts` | tables: frequency, row, direction and quarters of every kind of furniture |
| `site.ts` | the ground in squares of 0.5 m, distances to traffic, walls and sea, taken places, the free way of 1.2 m |
| `planner.ts` | the ways to put something down, texts, result sorted by squares of 64 m |
| `lines.ts` | roads with points along them, street fronts, the lamp rows (shared with `jobs/city.ts`) |
| `real-tiles.ts` | test bench on the compiled map |

`fits` asks for every point under the foot of a prop: pavement (or lawn with `soft`), 0.6 m from traffic, not at a wall, not in front of a door, nothing else there, no steep slope; then for a free way of 1.2 m in front of it or behind it.
A foot is what the colliders below 1.9 m cover, so arms and awnings may hang over.
One exception: posts of the tall lamps on motorways stand in the line of the crash barrier (`holdsPost`), still off the asphalt.

**Debugging:** `street-props.test.ts` counts props on carriageways and in houses with the exact polygons of 50 tiles.
