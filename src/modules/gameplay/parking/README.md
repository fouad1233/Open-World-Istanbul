# parking — cars that stand about

Every tile gets its parked cars: at the kerb, half on the pavement where the street is narrow, in the painted bays of car parks, at taxi ranks, and where a district manifest (`vehicles`) wants one (nothing on rails: trams stand at their terminus by the timetable of `trains`). The same place always holds the same car.

```mermaid
flowchart LR
  T[tile arrives] --> B[index.ts build<br/>a few streets per frame]
  B --> S["slots.ts<br/>kerb, bays, ranks"]
  R[(roads)] & G[(ground raster)] & M[(paint of the car park)] --> S
  D[(district: parkedCars, vehicles)] --> P[palette.ts<br/>which car]
  S & P --> C[car-park.ts]
  C -->|"< 30 m, more in a fast car"| V[vehicles.spawn, mode parked]
  C -->|further| I[copies.ts<br/>instanced, levels 1 and 2]
  V -->|entered, hit, pushed| E[place stays empty]
```

| File | Job |
| --- | --- |
| `slots.ts` | Pure: where cars fit. All four wheels on the drawn ground. Never on a lane, a zebra, a corner, a bus stop or in a wall |
| `palette.ts` | At most twelve models per district, by share, price and wealth |
| `car-park.ts` | Which place is real, which is a picture; remembers the stolen ones while the game runs |
| `copies.ts` | One instanced set per model and level for the whole neighbourhood, rebuilt 1 ms per frame, with a contact shadow; a real car leaves only when its picture is there |
| `parking.test.ts` | Kadıköy: number of places, free lanes, same result twice |

Cars that somebody moved are taken away 260 m from the player. `locked` ones (70 %) need a broken window.

**Debugging:** F3 → *Traffic* → parked. No cars in a street? Its class has no share in `FULL`, it is a bridge, or the raster beside it is no pavement.
