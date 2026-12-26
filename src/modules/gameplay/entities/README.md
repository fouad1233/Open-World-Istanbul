# entities — everything that lives in the world

One list of all players, people, animals, vehicles, trains and loose props, with ids and quick answers to "who is near me?".

```mermaid
flowchart LR
  P[player, npcs, vehicles, trains, animals] -->|"add(entity)"| R[entity-registry.ts]
  R -->|assigns| ID[id, unique for the session]
  K[fixedUpdate + update] -->|refresh| H[SpatialHash, 32 m cells]
  R --> H
  C[combat, wanted, npcs, audio...] -->|"near · nearest · get"| R
```

- `entity.position` stays **live**: the registry reads it, nobody has to report a move. The grid is refreshed before every
  step and every frame; in between, answers stay right for moves of up to 4 m. A teleport is found from the next refresh on.
- Distances are 3D, from centre to centre. For long things add `entity.radius` to the radius you ask for.
- `near` answers from 8 arrays in turn and allocates nothing. If you call `near` again inside a loop over its answer, copy the answer first. `nearest` is always safe.
- An entity that is removed and added again gets a new id.

| File | Purpose |
| --- | --- |
| `entity-registry.ts` | the service: ids, grid, queries; sorted again every third step, the search looks 4 m further |
| `entity-registry.test.ts` | compared with brute force while 900 things move; speed |

Debugging: F3 → *Entities* shows how many of each kind exist; `owi.services.get('entities').near(...)` in the console.
