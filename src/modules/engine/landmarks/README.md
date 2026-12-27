# landmarks — the hand-made buildings of all districts

Finds every `src/content/districts/*/district.json`, builds the models in workers and shows each landmark at the right level: a silhouette up to the
horizon, a model with collision, lights, seats and behaviour near the player. How to make one: [`docs/district-guide.md`](../../../../docs/district-guide.md)

```mermaid
flowchart TB
  D[district.json files] -->|world.districts| C[catalogue.ts<br/>sites: place, yaw, reach, tiles]
  C --> S[landmark-system.ts<br/>5 plans per second: who needs which level]
  R[levels.ts<br/>distances, triangle budget] --> S
  S -->|"jobs/silhouettes (6 per job)"| W1[worker: bake/<br/>flatten, coarsen, feet, skirt]
  S -->|"jobs/build"| W2[worker: bake/<br/>flatten, split colliders]
  F[(landmark files<br/>loaded on demand)] --> W1 & W2
  W1 --> K[scene/skyline.ts<br/>one mesh for the whole city]
  W2 --> T[scene/stand.ts<br/>model, collision, spots, live]
  T --> M[(models, physics, spots)]
  T -->|"jobs/floor: collision + terrain"| W3[worker: floor/<br/>where can people stand?]
  W3 --> F2[(service floors)] --> Q[world.surfaceHeight,<br/>world.isInsideBuilding, npcs]
  S -->|which shapes| K
  S -->|"everything slender, at every level"| TH[scene/threads.ts<br/>one draw call of lines]
  W1 -->|middle lines| TH
  X[clear-far.ts] -->|height 0| B[(world.far.buildings)]
  L[world layer 'landmarks'] -->|near tile waits| S
```

## Levels

Distances count from the edge of the landmark (`radius`), altitude included, and shrink on weaker presets (`DETAIL` in `levels.ts`).

| Level | Up to | What it is |
| --- | --- | --- |
| LOD 0 | 2.6 × height, 60–150 m (a third of the screen) | everything: collision, lights, spots, `live` |
| LOD 1 | 16 × size, 200–900 m | one model of the `models` service |
| LOD 2 full | while it is larger than about 45 pixels | part of the skyline mesh |
| LOD 2 coarse | while it is larger than about 4 pixels, at most 25 km | made from LOD 2 in the worker, about half its triangles, no part smaller than 1/20 of the whole |

*Size* = √(radius² + (height / 2)²). A new model is built hidden, gets its collision, and appears in the frame in which the old one goes; silhouette and
model never show together. The skyline costs one draw call per render class (nearly always one) and at most 110 000 triangles: if more
landmarks are in sight, the ones that look smallest are left out.

## Thin things

Cables, hangers, rails, masts, tower legs, minarets: whatever gets thinner than about two pixels would break into dots.

1. `bake/threads.ts` finds them in LOD 2: bars drawn with `thread` of the bridge kit are marked (`u` ≤ −1000 holds the radius), other bodies count when they are four times as long as wide.
2. `scene/threads.ts` draws their middle lines for all landmarks in one draw call: never narrower than 1.2 pixels, paler instead, with a soft edge. Hangers that stand closer than a pixel add up to a veil.
3. The bar itself shrinks to nothing in the vertex shader where the line stands in (`scene/thin.ts`), at LOD 0 and 1 as well: a bridge is LOD 0 as a whole although its far end is a kilometre away.
4. At night light strips are lines of their own with a wider glow. While `live` of LOD 0 runs its programs they are left out.

## Good to know

| Question | Answer |
| --- | --- |
| Base height | `y` of the entry, else the lowest ground (never below the sea) along the edges where the model touches y = 0. Coarse ground at first; when the exact tile arrives everything moves onto it |
| Collision | exists while the tile of the landmark is near (like that of ordinary buildings) or the viewer is within 130 m; big meshes are added in pieces |
| Ground for people, animals, things | [`floor/`](floor/README.md): exists as long as the collision, made again when the model or the terrain below changes |
| Loading screen, teleport | a near tile is ready when its landmarks stand and can be walked on; `arrive` builds what is within 150 m of the target in full detail while the viewer is still elsewhere |
| Clear zones | loaded tiles: `world`. Boxes of the far city: here, before other modules read them (`order` 5); a removed box has **height 0** |
| `world:landmark` | sent by the `world` module (`neighbourhood-watch.ts`), not here |
| Night | the material of the walls gets the light of floodlights (`scene/floodlight.ts`), on models and silhouettes alike. `floodlight` in the entry: colour or `false` |
| Something throws | the level is named in an error message and in F3 → *Landmarks* → *broken*; the next level or nothing stands there, everything else goes on |
| Memory | a model that leaves is given to the 64 MB cache of `models`; silhouettes stay, 20 to 200 KB each |

## Files

| File | Purpose |
| --- | --- |
| `catalogue.ts`, `levels.ts`, `clear-far.ts` | pure rules: sites, distances, budget, far boxes |
| `landmark-system.ts` | state of every landmark: orders, swaps, places on the ground, reports |
| [`floor/`](floor/README.md) | stairs, courts and walls for everybody who asks the map instead of the physics |
| [`scene/`](scene/README.md) | what is in the scene |
| [`bake/`](bake/README.md), [`jobs/`](jobs/README.md) | what happens in the worker |

**Debugging:** F3 → *Landmarks*. `?disable=landmarks` leaves them out. A landmark that is missing: look for its name in the console first; no message means that it is too small
or too far away. One that stands too low or too high: the ground under its whole footprint counts, set `y` or a terrain patch.
