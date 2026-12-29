# buildings — the 583 000 houses of the city

```mermaid
flowchart TB
  K["@kit/facade<br/>spec + plan of every building"]
  subgraph worker
    SH["jobs/shell.ts<br/>walls, roofs, colliders of a tile"]
    CE["jobs/cell.ts<br/>balconies, cornices, roof equipment"]
    FA["jobs/far.ts<br/>32 bytes per building"]
    BA["jobs/bays.ts<br/>painted windows and doors"]
  end
  K --> SH & CE & FA & BA
  W[world: addLayer] -->|near, mid| SH --> TM["2 draw calls per tile<br/>facade-material.ts + solid"]
  C[camera] -->|75-210 m by preset| RR[relief-ring.ts] --> CE --> RM[2-3 meshes per 128 m cell,<br/>in squares of 64 m]
  SH -->|near| PH[(physics: walls and roofs)]
  FA --> FC[far/city.ts<br/>2 draw calls] 
  E[world:tile] -->|hide what is loaded| FC
  BA --> TM
  EN[environment: hour, day] --> U[facade-uniforms.ts<br/>lit rooms] --> TM & FC
```

| Folder / file | Job |
| --- | --- |
| `facade-material.ts`, `facade-room.ts`, `facade-shelves.ts` | The wall shader: storey and bay per pixel, glass behind the wall face, rooms with curtains behind the glass, shops with shelves of bottles, boxes and cloth |
| `distance.ts` | What near walls and far boxes share: average window, darkness of the street |
| `shell/` | Walls (one instance per piece), roofs, collision triangles |
| `relief/` | What stands out from walls and roofs near the player |
| `far/` | Boxes with hipped roofs beyond the loaded tiles, mosque silhouettes |
| `special/` | Mosques, churches and towers from the kits, scaled to the footprint and turned the right way |
| `relief-ring.ts`, `meshes.ts` | Loading by distance, GPU buffers |

## How it works

- **A wall is one instance** of a quad with 24 numbers (`shell/wall-rows.ts`). The shader computes storey and bay from metres along and up the wall, so windows are never cut by a corner: the bay width divides the wall evenly.
- **Depth** comes from reading the painted bay twice: at the wall face, and where the look would hit the glass. If that second point lies outside the opening one sees the cheek of the opening.
- **Beyond 175 m** balconies, air conditioners and window bars are part of the picture; closer they are real and the picture shows only the door behind them.
- **Evenings**: `litShares` says how many homes, offices and shops have light at an hour; `evening` changes at noon, so other windows are lit every day.
- **Far** buildings know their neighbours' rules: same colours, floors and roofs. Per tile they are sorted by size, so small ones can be dropped with distance (`STEPS` in `far/pack.ts`). The shader sinks each house into the ground before its tile drops it, so nothing pops; the ground below has the average colour of the roofs.
- **Flat roofs from 320 m on** keep a pale rim and the two largest things that stand on them near by (`shell/roof-spots.ts` is one list for both).
- **On a slope** nothing hangs lower than 2.4 m above the street: bay windows start a storey higher (`shell/headroom.ts`), balconies become a railing in the door frame.
- **Windows smaller than a pixel** become the average window (`PANE`), first across and then up, so storeys stay visible as stripes. Then blocks of 3 by 2 windows and single houses differ a little in brightness, so a far wall is no plain box. Beyond the shadow map walls darken towards the street (`streetShade`); the far ground does the same in `terrain/ground-look.ts`.
- **Streets through houses** (`gateways.json`, 128 gates): `planBuilding` leaves the wall away below the ceiling (`BuildingPlan.gates`), so relief, shop fronts, colliders and both levels follow; `shell/gateway.ts` adds side walls, ceiling, beams, lamps and the frame. 440 houses only stand back from the street, 86 are left out, also in the distance (height 0 in `far/pack.ts`).
- Mosques turn their back wall to Mecca (151.6° from north); the entrance side of the footprint follows.

## Debugging

F3 → Buildings: pieces of wall, loaded relief cells, far boxes; the switch *relief* shows the painted versions everywhere.
`npm run -s shot -- game --at 41.0305,28.9480 --only render,world,terrain,environment,buildings` draws the houses alone.
