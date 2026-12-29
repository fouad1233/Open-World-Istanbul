# kit/facade — what a building of Istanbul looks like

One deterministic description per building, used by every level of detail. The same map record gives the same house in the far city, in the
wall shader, in the balconies near the player and in the signs of its shops.

```mermaid
flowchart LR
  R[TileBuildings row<br/>or far box] --> S["buildingSpec()<br/>style, floors, colours, roof"]
  D[district.json] --> B["styleBook()"] --> S
  N[district-styles.ts<br/>defaults by neighbourhood] --> B
  T[style-table.ts<br/>one row per style] --> S
  S --> P["planBuilding()<br/>walls, bays, overhangs"]
  P --> F["storefrontSlots()<br/>shop signs, awnings"]
  P --> M[buildings module<br/>walls, relief, colliders]
  W[wavefront.ts<br/>roof planes] --> M
  A[modules.ts + painter.ts<br/>45 painted bays] --> M
```

| File | Purpose |
| --- | --- |
| `style-table.ts` | **Change the look of a style here**: floor heights, bay width, colours, balconies, roofs |
| `district-styles.ts` | Style mix of every neighbourhood without a district manifest; `styleBook` merges both |
| `building-spec.ts` | Picks style, floors, roof and colours for one record |
| `plan.ts` | Splits a footprint into pieces of wall, decides what stands in every bay, adds overhangs and bay windows |
| `storefronts.ts` | Shop fronts with position, size and direction |
| `outline.ts`, `wavefront.ts` | Smallest box, moved outlines; roof planes over any footprint (straight skeleton) |
| `painter.ts`, `modules.ts` | Windows, doors and shop fronts painted as relief into a texture array; `STYLE_BAYS` says which style uses which |
| `dice.ts` | Random numbers from the OSM id: every question has its own number, so a new question changes nothing else |

## Shop fronts

```ts
// main thread, once per tile
const styles = styleBook(view.data.buildings, view.source.districts, world.index.neighbourhoods);
// worker
for (let i = 0; i < tile.buildings.count; i++) for (const slot of storefrontSlots(tile, i, styles, source.overrides)) hang(slot);
```

`x, y, z` is the middle of the front on the wall at floor level, `yaw` looks out of the wall, `overhang` is how far the upper floors reach
over the pavement. The shader draws an empty sign board from 2.62 to 3.25 m (scaled with `height / 3.4`).

## Rules

- A storey row starts at `rowBase(run, floorH, row)`; rows below the terrain or above `floors` stay blank. Shader, relief and signs use the same rule.
- Edges with `EDGE.open` are openings of a street: a plain strip above the ceiling, then windows of their own. Such a house has no recess, and no kit builds it.
- Edges with `EDGE.party` are blind. Shops stand only on `EDGE.shops` edges, as many as `shopfronts` of the district says.
- Where the street slopes or lies more than 0.3 m off the entrance level, every shop is its own piece of wall with its floor on the pavement.
- The upper floors follow the footprint. When `recess` > 0 the ground floor stands back under them, as in most streets built after 1950.
- Stone `ottoman` stops at three storeys; anything taller in the old town becomes `levantine`.
- `STYLES`, `BAY` and `GROUND_BAY` are written into GPU data: append, never reorder.

**Debugging:** a building looks wrong → `buildingSpec(recordOf(tile.buildings, i), styles[n])` in a test prints everything that was decided.
