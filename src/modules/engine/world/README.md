# world — the map around the player

Streams 512 m tiles in and out, builds the registered tile layers on them and answers every question about the ground.
The service is `WorldService` in [`src/contracts/world.ts`](../../../contracts/world.ts), the file format is in [`docs/world-format.md`](../../../../docs/world-format.md).

```mermaid
flowchart TB
  F[focus.ts<br/>position, speed, altitude] --> P["rings.ts: ringOf()<br/>near / mid / far"]
  P --> S[tile-streamer.ts<br/>plan, load, build, swap, unload]
  subgraph one tile
    direction LR
    W[world-files.ts<br/>download, keep 48 MB] --> J["jobs/open.ts (worker)<br/>decode, correct, index"]
    D[district.json files] --> Z[zones.ts<br/>patches, clear zones, corrections] --> J
    J --> T[LoadedTile] --> G[tile-stage.ts<br/>all layers in a hidden group] --> V[shown when the<br/>essential layers are done]
  end
  S --> W
  L[other modules] -->|addLayer| G
  T --> Q[ground-queries.ts + tile-index.ts<br/>height, ground, buildings, decks, places]
  X[(far.owc)] --> FG[far-grid.ts] --> Q
  V -->|world:tile| E[event bus]
  F --> N[neighbourhood-watch.ts] -->|world:district, world:landmark| E
```

## For layer authors

- Call `world.addLayer(...)` in `init`. `build` runs inside the main-thread budget, once per tile and level; pass `view.priority` and `view.signal` on to `jobs.run`.
- Add objects to `view.group`. It is hidden until the **essential** layers of the tile are done: those with `required`, and those that serve both levels (the other level shows them already). Everything else may appear later.
- Essential layers of all near tiles come before the other layers of any tile; `view.priority` says so to the workers too.
- From `init` of this module on tiles are downloaded and decoded; layers are built once all modules have registered theirs (`streamer.building`).
- Going from `mid` to `near` builds a new view first and drops the old one afterwards, so the same tile can exist twice for a moment. For 0.45 s one fades into the other (`Fades` of `kit/render`): both groups are in the scene, their meshes wear a twin of their material and get the plain one back.
- `prepare` waits up to 2.5 s longer for the optional layers of its near tiles, so the curtain opens on a complete picture.
- A part that comes after its tile (optional layer) is hidden until its `build` has ended, then it fades in as a whole.
- What lies behind the camera is built later: `BEHIND` in `tile-streamer.ts`.
- `world:tile` fires in the frame in which the picture changes; when the first version of a middle tile comes, it fires after its fade, so the far city stands until then. `level: 'far'` means: only the coarse city is left here.
- `onDispose` runs when the frame has time, a little after the tile became invisible.
- A layer that throws is logged and skipped; the tile is shown without it.

## Good to know

| Question | Answer |
| --- | --- |
| When is a tile near? | closer than `quality.nearRadius` to the way the player covers in the next 5 s; altitude above 150 m counts as distance |
| Fast travel | the near ring stretches ahead up to 600 m, the mid ring moves ahead by up to 35 % of its radius |
| No file for a tile | open sea, or land beyond the last street: ground and height of the far city, never waits |
| Download fails | tried again after 0.8, 1.6, 3.2 s; after the 4th failure it counts as sea for 45 s |
| `surfaceHeight` | terrain **plus the kerb** of sidewalks and islands, or a bridge deck, a lid or a pier not above `yMax` |
| `onArrival` | `prepare` was called: build what stands around this place as if somebody were there. The curtain waits up to 5 s for it (`landmarks`: full models within 150 m) |
| `addFloor` | another module knows ground that is not in the tiles: stairs, courts and walls of `landmarks`. `surfaceHeight` and `isInsideBuilding` ask it too |
| `isInsideBuilding` | walls only: open canopies, parts more than 2 m above the door and passages of streets do not count |
| Streets through houses | `gateways.json`, handed to each tile as `TileSource.openings`; missing file = one warning and closed walls |
| `poisNear(…, ['shop'])` | a type or a whole family: `shop.bakery` or `shop` |
| `y: 'average'` in a terrain patch | mean of the uncorrected 4 m terrain in the shape, the same in every tile it touches |
| `world:landmark` | `near` within 120 m of the edge of the landmark, `far` again 60 m further out |
| No compiled map | in development an invented city takes its place, see [`synthetic/`](synthetic/README.md) |

`?synthetic` forces the invented city. F3 → World shows the rings, the queue and the ground under the player. A warning at start lists names in district manifests that the map does not know.
