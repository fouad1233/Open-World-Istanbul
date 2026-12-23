# rails — lines, stations and the tracks around the player

Provides `rails` ([`RailService`](../../../contracts/world.ts) with additions in [`ext/rails.ts`](../../../contracts/ext/rails.ts)) and draws what lies on the ground: beds, sleepers, rails, wires, masts, buffer stops, cable car ropes and towers.
Trains come from `traffic`, paving around tram rails from `streets`, stations from the content packs.

```mermaid
flowchart LR
  F[(rails.owc)] --> N["network/rail-network.ts<br/>lines, ways, sample"] --> S{{rails}}
  T[(map tile)] --> J["jobs/tile.ts (worker)"]
  N -- "ropes, third rail" --> J
  J --> B["tracks/build.ts"] --> M["index.ts<br/>at most 3 meshes per tile"]
  M --> W[wire-material.ts]
  M --> P[physics: bed and masts]
```

| Part | Job |
| --- | --- |
| [`network/`](network/README.md) | the service: sampling, both directions, stations |
| [`tracks/`](tracks/README.md) | geometry of one tile, pure functions |
| [`jobs/`](jobs/README.md) | the worker job around it |
| `wire-material.ts` | wires as bands that face the camera, at least one pixel wide |

## Good to know

- `m2` is the way out, `m2:back` the way back. `lines` holds only the ways out; `ways` holds both.
- Heights of `sample` are the rail head, where wheels run. `points` in the map file are the bed: [`tracks/sizes.ts`](tracks/sizes.ts) holds the difference.
- A cable car way is the rope, 2.6 m to the right of the middle.
- Tracks in tunnels are not drawn.
- Sleepers and small parts are a mesh of their own and hidden beyond 130 m.

**Debugging:** F3 → World → rails: lines, milliseconds of the last tile. `npx vitest run src/modules/engine/rails` builds real tiles: no mast on a track, faces outwards, no jumps along any line.
