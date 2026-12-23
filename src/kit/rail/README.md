# kit/rail — everything on rails and ropes

Trams, metros, trains, funiculars, cable cabins: finished types with rooms to walk through, and the parts they are made of. Pure functions on the
modelling language. **y = 0 is the rail head**, −Z the direction of travel, every car is drawn around its own middle.

```mermaid
flowchart LR
  P["profile.ts<br/>cross-section with round corners"] --> S["shell.ts: RailShell<br/>skin wrapped round the cab ends<br/>point(u, y), atX, on, plan"]
  S --> H["sheet.ts<br/>painted fields, windows, reveals, glass<br/>swoosh, endWall"]
  H --> C["car.ts: railCar(spec)<br/>skin + walls inside + floor + ceiling + cabs + colliders"]
  D[doors.ts<br/>sliding leaves] & B[cab.ts · lamps.ts] & I[saloon.ts<br/>seats, poles, straps, maps, lights] & G[gangway.ts] --> C
  R[running-gear.ts · roof.ts<br/>bogies, couplers, pantographs] --> T
  C --> T["types<br/>tram-city · tram-nostalgic · metro · commuter · highspeed · funicular<br/>cablecar · shunter · steam · freight · trolley"]
  T --> K["set.ts: couple()<br/>RailSet: cars, doors, pivots"]
  K --> V["railVehicle() → content/vehicles"] & M[rail module:<br/>curves, equal cars together] & Q["drawSet() → stations, depots, museums"]
```

## Whole trains

`drawSet(b, train)` draws any of them, straight, centred. Every type has options for livery, line, destination and stops.

| Call | What |
| --- | --- |
| `cityTram({ line: 'T1', destination: 'BAĞCILAR' })` | low-floor tram, five sections, 29.7 m |
| `nostalgicTram({ number: '410', trailer: true, collector: 'pole' })` | red and cream, two axles, open platforms, wooden saloon |
| `metroTrain({ line: 'M2', cars: 8, accent: '#0f8a4b' })` | benches along the walls, four doorways a side |
| `commuterTrain({ destination: 'HALKALI', cars: 10 })` | the train under the Bosphorus, five doorways a side |
| `highSpeedTrain({ cars: 8 })` | 6 m nose, armchairs, carpet, luggage racks |
| `tunelCar()` · `kabatasCar()` · `funicular({ slope: .3, length: 12, landings: 3 })` | stepped landings that are level once the car is pitched up by `atan(slope)`, front uphill |
| `cableCabin(b, { seats: 6, names: new Names('cabin.3/') })` | cabin for 8 or 6; floor at y = 0.12, rope through the anchor `grip` at y = 4.35 |
| `dieselShunter({ number: 'DE 11024' })` | hood, cab, walkways, three axles |
| `steamTrain({ carriages: 4 })` · `steamLocomotive()` · `oldCarriage({ seats: 'cloth', grade: 1 })` | eight-coupled locomotive, tender, balcony carriages |
| `couple('ore', [...steamLocomotive(), freightCar('open'), freightCar('tank')])` | your own train; kinds `box open flat tank hopper container` |
| `maintenanceTrolley({ drive: 'hand' })` | motor trolley with crane, or hand car |

## Your own car

```ts
railCar(b, names, {
  shell: { length: 16, profile: [[1.2, .5], [1.3, .9, .5], [1.28, 2.7, 2], [1.1, 3.2, .4], [0, 3.35]],          // half width, height, rounding
           front: { depth: .9, power: 3.5, rake: [[.5, .1], [1, 0], [3.3, .7]] } },                              // rake: height, metres behind the tip
  floor: .9, ceiling: 3, paint: 'paint', zones: [{ u: [-8, 8], y: [1.4, 1.5], paint: '#c8202c' }],
  windows: [{ u: [-4, -2], y: [1.7, 2.6], round: .1 }], doors: [{ z: 0, w: 1.3 }],
  doorStyle: { y: [.88, 2.8], kind: 'plug', paint: '#c8202c', glass: { edge: .1, y: [1.4, 2.6] } },
  front: { screen: { x: 1, y: [1.7, 2.9] }, lamps: [{ at: [.9, 1.2], size: [.4, .16] }], wall: 1.8, seat: [0, 1.2], desk: { w: 1.8, at: .9 } },
  furnish: (b, names) => seatRow(b, names), dress: (b) => bogie(b),
});
const { doors } = { doors: carDoors(spec) };                                                                     // the same doorways as data
```

A `Paint` is a colour in one word: `'#c8202c'` smooth panel, `'steel'` a material, `'fabric#24508c'` a material in a colour, `'paint'` the vehicle colour of the game.
On the skin `u` is z along the straight part and goes on around the nose; `shell.atX(.8)` finds it 0.8 m beside the middle of the face.

## Parts

| Call | What |
| --- | --- |
| `new RailShell({ length, profile, front, rear, lean }, b.lod)` · `shell.on(b, u, y, side, fn)` · `shell.plan(y)` | the skin as a surface; a frame on it; an outline for floors |
| `sheet(b, shell, 1, { u, y, paint, zones, holes, thick: .07, glass: 'glass' })` · `swoosh(b, shell, 1, top, bottom, '#1fa3c4')` · `endWall(b, shell, 8, 1, '#ddd', { gap: { w: 1.4, y: [1, 3] } })` | wall, painted band, flat end |
| `profile(corners)` · `stationAt(stations, y)` · `smoothCurve(points)` · `dip(b, 'steel')` | cross-section, one height of it, curve without overshoot, brush for a `Paint` |
| `doorLeaves(b, names, shell, doors, style)` · `doorways(doors, style, half, floor)` | leaves as nodes; the same doorways as data |
| `bogie(b, { kind: 'freight', base: 1.8 })` · `wheelset(b, { r: .7, spokes: 13, node: 'axle.1' })` · `railWheel(b, .4)` · `axleGuard(b, 1, { x: .8, r: .4, top: .55 })` | on the rail |
| `coupler(b, 'auto')` · `buffers(b, { y: 1.05 })` · `underfloor(b, { from: -5, to: 5, y: .9, w: 2.7 })` · `footboard(b, [1, .4, 0], .7)` | under the floor; ends look to −Z |
| `pantograph(b, { up: 1.7 })` · `diamondPantograph(b)` · `trolleyPole(b)` · `roofUnit(b, 1.7, 3)` · `roofFairing(b, 1.9, 4)` · `torpedoVents(b, [-2, 2], 3.2)` · `roofConduit(b, path)` | on the roof |
| `cabLamps(b, shell, 'front', { at: [1, 1.2], size: [.5, .2] })` · `roundLamp(b, .15)` · `railWiper(b)` · `railMirror(b)` | on the face |
| `seatRow(b, names, { style: 'coach', count: 2 })` | `shell`, `cloth`, `coach`, `wood`; looks to −Z, marks `sit.N` |
| `grabPole(b, [0, 1, 0], 2.1, { split: true })` · `handrail(b, path)` · `handStraps(b, [.7, 2.9], -2, 2)` · `benchEnds(b, 1.2)` | to hold on to |
| `lineMap(b, 1.5, ['Taksim', 'Osmanbey'], { title: 'M2' })` · `destinationDisplay(b, 'KABATAŞ', 1.5, .2)` · `sticker(b, 'ÖNCELİKLİ')` · `cardReader(b)` · `extinguisher(b)` | on the walls |
| `litCeiling(b, { y: 3.2, w: 2.6, from: -9, to: 9 })` · `saloonLights(b, 3, -9, 9)` | glowing strips; lamps for the light service |
| `driverDesk(b, 1.8)` · `driverSeat(b)` · `cabWall(b, names, { w: 2.6, h: 2.1, door: 'cab' })` · `driverPlace(b, seat, eye)` · `tramController(b, names, 'crank')` · `panel(b, 2, 2, openings, '#e2a41c')` | cabs |
| `bellows(b, { w: 1.9, h: 2.4, l: .5, y: .9 })` · `passage(b, { w: 1.4, h: 2, l: .5, y: 1.1 })` | between two cars, outside and inside |

## For the module that runs the trains

- `RailVehicleDef.consist` holds the cars one by one: `kind` (equal kinds can share one model), `z`, `turned`, `pivots`, `draw`. `carOnTrack(car, at)` puts a car on a curve.
- `setDoors(set)` / `def.doors`: node of every leaf, `slide` = its offset when wide open in the frame of the car, `collider` = the box to add while shut. `railColliders` leaves the doorways open.
- Nodes: `car.N`, `car.N/door.r1.a`, `car.N/cab.front` (hinged, about y), `axle.N` (about x), `rods.r` and `rods.l` of the steam locomotive (circle of 0.3 m), `crank.*` (about y), `lever` of the hand car (about x).
- Anchors: `sit.N`, `stand.N`, `seat.driver`, `view.cab` (eyes of the driver), `grip`, `chimney`, `exhaust`, `fireman`.
- `SeatDef` has no direction, so `def.seats` holds only places that look ahead. Use `sit.N` with its yaw for the rest.

## Looking at it

`npm run -s shot -- model dev/samples/rail.ts --export parts` (or `cityTram`, `metroPair`, `steamTrain`, `freightCars` ...). Inside at eye height:
`--export metroPair --views eye-front --zoom 20 --focus 0,2.6,-10`. A window that shows no hole at LOD 0 lies outside the `y` range of its sheet;
a skin that looks inside out has a profile whose heights fall.
