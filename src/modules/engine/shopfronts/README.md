# shopfronts — signs, shop windows, shutters, goods on the pavement

Gives every `storefrontSlot` of the facades a shop. A shop the map knows keeps its kind and name (asked from the `shops` service, so the sign and the
panel behind the door always agree); the others are drawn by lot from a mix that fits the quarter. Everything is a pure function of tile, slot and seed.

```mermaid
flowchart LR
  subgraph worker
    A["street/assign.ts<br/>which shop in which slot"] --> F["jobs/tile.ts<br/>one row of numbers per front"]
    A --> C["jobs/cell.ts<br/>boards, awnings, goods, texts of 128 m"]
    W["jobs/windows.ts<br/>pictures of 26 kinds of window"]
  end
  S["shops service<br/>identify(poi)"] --> A
  K["@kit/facade<br/>storefrontSlots"] --> A
  F --> M["front-material.ts<br/>door, glass, room, shutter"]
  W --> M
  F --> SP[spill-material.ts<br/>light on the pavement]
  C --> R["sign-ring.ts<br/>squares around the player"]
  R --> AT["@kit/render<br/>sign atlas, class materials"]
  R --> L["lights, physics<br/>(optional)"]
  E["environment<br/>time of day"] --> M & R
```

| File | Job |
| --- | --- |
| `index.ts` | tile layer, what the worker needs to know, the clock |
| `front-material.ts` | one quad per front; the pixel draws frame, door, goods in the window, the room behind, shutter, board from afar, mezzanine |
| `sign-ring.ts` | loads and drops the squares with signs and goods, their lamps and colliders |
| `spill-material.ts` | soft light of the open shops on the pavement at night |
| `meshes.ts`, `led-material.ts` | buffers to meshes; the blinking pharmacy cross |
| [`street/`](street/README.md) | trades, their looks, the mix of a quarter. **Change shops here** |
| [`build/`](build/README.md) | geometry of boards, awnings, lane signs, goods |
| [`paint/`](paint/README.md) | the window pictures, cards and posters |
| [`jobs/`](jobs/README.md) | the three worker jobs |

## Cost

| | |
| --- | --- |
| near tile | 1 draw call for all fronts, 1 more at night for their light on the pavement |
| square within 125 m | up to 4 draw calls: boards, goods (65 m), texts, pharmacy crosses |
| triangles | 2–18 K per square, goods stop at 12 K |
| lamps | up to 9 per square, offered to the `lights` service, only while the shop is open; the rest glows |

## Good to know

- Shutters follow `opens` and `closes` of the shop. Trades with `glazed` keep a lit window at night, `open` ones have no window at all.
- The door of a mapped shop stands where the map has its point, because the `shops` module opens it there.
- Upper case goes through `upper()`: `toUpperCase()` turns `i` into `I`.
- Texts are painted into the shared atlas a few per task, before the mesh that shows them is made.

**Debugging:** F3 → Shop fronts. `npm run -s shot -- page src/modules/engine/shopfronts/dev/windows.html` shows all window pictures;
`npm run -s shot -- game --at 41.017092,28.967918 --heading 277 --only jobs,render,environment,lights,world,terrain,streets,buildings,shops,shopfronts`.
`OWI_LIST=1 npx vitest run src/modules/engine/shopfronts --silent=false` lists triangles and worker time of every square.
