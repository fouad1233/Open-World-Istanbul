# kit/stadium — sport, crowds and fun

Football stadiums from numbers, sports grounds, racing, the amusement park and the places of an evening out. Pure functions of a `ModelBuilderApi`.

```mermaid
flowchart LR
  spec[StadiumSpec] --> plan[plan.ts<br/>ring, tiers, seats] --> stadium[stadium.ts]
  bowl[bowl.ts] & roofs[roofs.ts] & facades[facades.ts] & pitch[pitch.ts] & plaza[plaza.ts] --> stadium
  draw[draw.ts] --> sports[sports.ts] & racing[racing.ts] & funfair[funfair.ts] & venues[venues.ts] & play[play.ts]
  track[track.ts<br/>coaster function] --> funfair
```

All parts are centred at the origin with the front (entrance, audience side) to −Z unless noted. Catalogue:
`npm run -s shot -- model dev/samples/stadium.ts --export dolmabahce|kadikoy|seyrantepe|district|inside|sports|racing|horses|funfair|venues|park`.

## Stadiums

```ts
stadium(b, STADIUMS.dolmabahce)                 // also .kadikoy, .seyrantepe
stadium(b, { capacity: 8000, roof: 'membrane', facade: 'fins', colours: ['#0f6b45', '#f1f1ee'], pattern: 'checker', crowd: 0.3, plaza: 16 })
stadiumPlan(spec).size                          // [x, height, z] without the plaza, to clear the plot; .seats, .rows
ringPlan(60, 40, 14); terraces(b, ring, tierPlan(30, 2), { crowd: 0.5 })
stadiumRoof(b, ring, roof); stadiumFacade(b, ring, 40, 20, { kind: 'arches' }); stadiumPlaza(b, { w: 200, d: 170 })
footballPitch(b); goal(b, 7.32, 2.44); net(b, 6, 3); adBoards(b, -20, 0, 20, 0); dugout(b); playersTunnel(b); scoreboard(b, { score: '2 - 1' })
ticketBooth(b); turnstiles(b, { count: 5 }); flagPole(b); floodMast(b, { h: 20 }); fence(b, -10, 0, 10, 0)
```

Roofs: `ring` `truss` `girder` `membrane` `none` (corner masts). Facades: `colonnade` `fins` `arches` `skin` `frame` `none`.
Long axis along x, goals at ±x. Players walk in through the gate at each corner (anchors `gate.1`–`gate.4`, `gate.main`, `tunnel`, `pitch.centre`).

## Sport

```ts
haliSaha(b, { name: 'YILDIZ HALI SAHA' }); basketballCourt(b); basketHoop(b); tennisCourts(b, { courts: 2 })
swimmingPool(b); athleticsStadium(b); sportsHall(b, { name: 'SPOR SALONU' }); skatePark(b); quarterPipe(b)
```

## Racing

```ts
horseTrack(b); grandstand(b, { length: 40, rows: 10 }); pitBuilding(b, { bays: 8 }); startGantry(b); marshalPost(b)
kerb(b, path); raceBarrier(b, path, { kind: 'water' })    // concrete | water | tyres | fence
```

## Amusement park

```ts
const track = rollerCoaster(b)                  // train nodes coaster.car.0..3; move car n to track.at(s - n * 2.1), speed track.speed(s)
coasterTrack(points).at(s)                      // position, tangent, right, up, yaw, pitch
ferrisWheel(b)                                  // node ferris.wheel turns about z; cabins ferris.cabin.n go to ferrisCabinAt(n, 10, 14, angle)
carousel(b); bumperCars(b); shipSwing(b)        // nodes carousel.platform (y), bumper.car.n, swing.ship (x)
fairLights(b, [0, 4, 0], [10, 4, 0])
```

## Venues and parks

```ts
concertStage(b); truss(b, [0, 0, 0], [0, 8, 0]); festivalTent(b, { label: 'GÖZLEME' }); openAirTheatre(b); bandstand(b)
weddingHall(b); cinemaFront(b); theatreFront(b); zooEntrance(b, { kind: 'aquarium' })
playground(b); slide(b); swingSet(b); seesaw(b); outdoorGym(b)
```

Give `id` to a part with moving nodes when one model holds two of them: node names must be unique.

| File | Content |
| --- | --- |
| `plan.ts` | pure geometry and seat counting of the bowl |
| `bowl.ts` `roofs.ts` `facades.ts` | terraces with seats and crowd; four roofs; four outer walls |
| `stadium.ts` `pitch.ts` `plaza.ts` | assembly and presets; pitch furniture; forecourt |
| `sports.ts` `racing.ts` `funfair.ts` `track.ts` `venues.ts` `play.ts` | the other themes |
| `draw.ts` | paint on the ground, beams, fences, floodlight masts |

Debugging: LOD 0 of a full stadium is near the 120 000 triangle budget, mostly seats and crowd; lower `crowd` first.
