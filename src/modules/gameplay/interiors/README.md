# interiors

Rooms one can live in: the way in and out, light, view and sound inside, and the life at home (cook, eat, wash, sleep, change clothes, television, cars in the garage).

```mermaid
flowchart LR
  D[doors<br/>district places, def.door] -->|enter| I[Interiors<br/>one room at a time, save]
  O[other modules] -->|services.get interiors .enter| I
  I --> W[Workshop] -->|worker jobs| J[jobs/build, jobs/view]
  C[content/interiors/*] --> J
  J -->|ModelData, painted view| R[room/Room<br/>model, colliders, lights, seats, people]
  R --> V[view/WindowView]
  R --> K[devices<br/>one per fixture]
  K --> P[panels]
  K --> G[cooking<br/>pure rules]
  R --> A[room/Atmosphere<br/>fog, exposure, sound of the city]
```

Rooms float 600 m over their own door, so the tiles around it stay loaded; the camera only sees 160 m while inside. The compass is kept: `view.headingDeg` is where -Z looks, and the real sun shines through the real windows.

## A new room

`src/content/interiors/<id>/index.ts` exports an `InteriorDef`. Three layers, all optional but the last:

1. `plan`: floors, ceilings, walls with windows and doors (`PlanWall`: the room is on the left when walking `from` -> `to`; outer walls run counter-clockwise). Colliders come along.
2. `furniture`: pieces from [`furniture/`](furniture/README.md) by name.
3. `build(b)`: what is special, and the **fixtures**: `b.anchor('fixture.<kind>[.<group>[.<number>]]', at, yaw)`. The shape is drawn and the behaviour attached by this module. Back at z = 0, front to -Z.

| Fixture | What one can do | Fixture | What one can do |
| --- | --- | --- | --- |
| `door` | leave | `television`, `radio` | switch on, next channel |
| `cooker` | hob, oven, tea | `cat` | stroke |
| `fridge` | take out, put in | `lamp-ceiling` (at the ceiling), `lamp-floor`, `lamp-table`, `lamp-wall`, `lamp-bare` (light only, warm), `lamp-tube` (light only, cold and wide) | light of the switch with the same group |
| `sink` | drink, wash up | `switch` | lamps of its group |
| `bin` | tie the bag, carry it down | `daylight` | soft light of a window |
| `table` (middle of the top) | serve, eat | `seat` (y = seat), `lean` | sit |
| `shower`, `tub` | wash off dirt and blood | `bed` | sleep, save |
| `basin`, `toilet`, `mirror` | small things | `wardrobe` | clothes |
| `balcony-door` | open | `garage` (workbench) | repair, paint |

Glass with the tint `#ffffff` gets the rain, `#faf5ea` is net curtain, every other glass is a vessel.

| File | |
| --- | --- |
| `interiors.ts` | the service: enter, leave, buy, save |
| `workshop.ts` | builds in a worker, keeps the last room ready |
| `room-builder.ts` | plan + furniture + build + fixtures -> `ModelData` |
| `saved.ts`, `catalogue.ts` | save format; folder scan |
| `room/underfoot.ts` | what one walks on, for the sound of the steps: a rug, the floor of the plan, or `ground` of a room without a plan |

Debugging: `?interior=home-cihangir` starts inside, `&room=x,y,z,yaw,pitch` (local metres, degrees) holds the camera there. F3 has buttons to enter every room and to leave. `OWI_PAINT=1 npx vitest run src/modules/gameplay/interiors/rooms.test.ts --disable-console-intercept` prints the floor plan of every room with the part one can walk in.
