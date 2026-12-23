# kit/aircraft — everything that flies over Istanbul

Fuselages, wings, engines, rotors, legs and cockpits as parts, and seventeen finished types made from them. Pure functions on the
modelling language: `(b, options)`. The nose looks to −Z, **y = 0 is the ground** the wheels stand on (the waterline for the seaplane),
z = 0 is close to the centre of mass. All three levels of detail are handled inside.

```mermaid
flowchart LR
  S["BodySpec<br/>top, bottom, half: lines from nose to tail"] --> B["Body (Surface)<br/>body.ts"]
  R["ribs<br/>leading edge, chord, thickness"] --> W["Wing (Surface)<br/>lifting.ts"]
  B --> F["fuselage()<br/>panes, doors, zones, seams, lining"]
  W --> G["wing()<br/>flaps, ailerons, rudders as nodes"]
  B & W --> P["places on the skin<br/>flankPlace, finPlace, onSkin"]
  P --> L[fittings.ts<br/>letters, emblems, lamps, cameras]
  E[propulsion.ts · rotors.ts] & U[gear.ts] & C[cockpit.ts · bubble.ts] --> T
  F & G & L --> T["types<br/>trainer · sport · airliner · business-jet · fighter<br/>utility-, rescue-, tandem-helicopter · gyrocopter · balloon · drone"]
  A[liveries.ts<br/>invented airlines] --> T
  T --> V[content/vehicles] & D[districts: apron, heliport, sky]
```

See all of it: `npm run -s shot -- model dev/samples/aircraft.ts --export parts` (also `lightAircraft`, `helicopters`, `fastAircraft`, `airliners`, or one type).

## Whole aircraft

| Call | What |
| --- | --- |
| `highWingTrainer(b, { registration: 'TC-ABC', scheme: 'line', panel: 'glass' })` | four-seat school aeroplane, 11 m span. **Reference aeroplane** |
| `seaplane(b, { lift: 0.42 })` | the same on two floats; `lift` for a slipway |
| `aerobaticBiplane(b)` · `stuntPlane(b, { stripe: '#1f6aa5' })` · `cropDuster(b)` | tail-wheel aeroplanes, stand nose up on their wheels |
| `airliner(b, { airline: 'erguvan' })` | narrow-body, 37.6 m; every measure can be changed: `{ length: 44.5 }` is the stretched one |
| `airliner(b, { airline: 'kervan', cargo: true })` | freighter without windows |
| `wideBodyAirliner(b, { airline: 'poyraz' })` | 63.7 m, four-wheel legs, raked wing tips |
| `businessJet(b, { stripe: '#1d3150' })` | eight seats, T-tail, club chairs behind the windows |
| `fighterJet(b, { number: '3' })` | display jet of no real type |
| `utilityHelicopter(b, { scheme: 'band' })` · `newsHelicopter(b, { text: 'LODOS HABER' })` · `policeHelicopter(b)` | six seats, skids. **Reference helicopter** |
| `rescueHelicopter(b, { text: 'KURTARMA' })` | twin-engine, stretcher, hoist, fan in the fin |
| `tandemHelicopter(b, { text: 'ORMAN YANGIN' })` | two rotors, 25 m; anchor `hook` for loads |
| `gyrocopter(b)` · `cameraDrone(b, { size: 1.2, parcel: true })` | small ones |
| `hotAirBalloon(b, { height: 24, pattern: 'zigzag' })` · `paraglider(b, { tandem: true })` | without an engine; the people are figures of the game |

Wheels and seats for `VehicleDef`: `TRAINER_WHEELS` → `wheelDefs(...)`, `TRAINER_SEATS`, `BUSINESS_JET_*`, `FIGHTER_*`, `*_HELICOPTER_SEATS`, `GYROCOPTER_*`, `BALLOON_SEATS`, `PARAGLIDER_SEATS`;
of an airliner: `airlinerLayout({ length: 44.5 }).wheels / .seats / .door` (sill of the front door, for stairs and jet bridges; `WIDE_BODY` = measures of the wide-body).
`AIRLINES`: `erguvan`, `poyraz`, `bogazici`, `yakamoz`, `kervan`; an `Airline` object of your own works too.

## Your own aircraft

```ts
const BODY = new Body({ top: [[-4, 1.5], [-2, 2.1], [4, 1.6]], bottom: [[-4, 1], [-2, .8], [4, 1.4]], half: [[-4, .4], [-2, .55], [4, .07]], noseCap: .2 });
fuselage(b, BODY, {
  paint: 'metal-painted#f1f0ea', step: .12,                                   // grid near by; larger bodies want .2 to .5
  panes: [{ outline: [[-2, 1.5], [-1.2, 1.5], [-1.2, 1.9], [-1.8, 1.9]], corner: .07, door: 'door' }],
  doors: [{ name: 'door', outline: [[-2.1, .9], [-1.1, .9], [-1.1, 2], [-2.1, 2]] }],          // nodes door.l, door.r
  zones: [belt([[-3.7, 1.2], [3.5, 1.4]], [[-3.7, 1.3], [3.5, 1.5]], 'paint'), ringZone(BODY, 2.5, 4, 'paint-2')],
});
const WING = new Wing(planform({ root: [0, 2.2, -2], span: 5.5, chord: [1.6, 1.1], dihedral: .03, sweep: .05 }));
bothSides((side, n) => wing(b, WING, { paint: '#f1f0ea', flaps: [{ name: `aileron.${n}`, span: [2.7, 5.2], hinge: .78 }] }, side));
registration(b, BODY, 'TC-ABC', 1.4, 1.5, .26);
```

A corner is `[z, y]` in the side view, or `[z, x, 'top']` near the middle of the back, where `y` says nothing. An outline that reaches x = 0 continues on the other side.
`jetBody({ from, length, radius, axis })` and `jetWindscreen(...)` give a round jet with its six cockpit windows. `TailStance` tilts a tail-wheel aeroplane onto its wheels.

## Parts

| Call | What |
| --- | --- |
| `propeller(b, 'prop', at, { r: 1, blades: 3, tip: 'scimitar' })` · `blade(b, { r: 1 })` | with veil `prop.blur` |
| `radialEngine(b, .6)` · `ringCowl(b, .7, .9, '#a5241f')` · `exhaustPipe(b, path, .04)` | piston engines |
| `turbofan(b, { r: 1.2, length: 3.3 })` · `turbofan(b, { r: .5, length: 2.2, core: false })` · `fan(b, 'prop.1', at, 1)` | airliner, business jet |
| `turboprop(b, 'prop', { r: .4, length: 2.4, prop: 1.1 })` · `jetNozzle(b, 'nozzle', at, { r: .6 })` · `pylon(b, from, to, paint)` | flame = node `nozzle.flame` |
| `mainRotor(b, 'rotor.main', at, { r: 5.3, blades: 3 })` · `tailRotor(b, 'rotor.tail', at, { r: .9 })` · `shroudedTailRotor(b, 'rotor.tail', at, { r: .5, w: .3 })` · `skids(b, {...})` | rotorcraft |
| `springGear` · `oleo` · `rollingWheel` · `wheelPant` · `tailWheel` · `floats(b, { track: 2.3, length: 6.3, ... })` | fixed legs |
| `foldingGear(b, { name: 'gear.left', top, wheels: wheelGroup('wheel.left', [-3.8, 0, 1], { r: .58, w: .43, gap: .9 }), r: .16, folds: 'in' })` | one node that folds, wheels ride on it |
| `instrumentPanel(b, { w: 1, h: .45, style: 'dials', pilot: .25 })` · `gauge(b, 'attitude')` · `flightDisplay(b)` · `mapDisplay(b)` · `radioStack(b)` · `switches(b, 6)` | lit softly at night |
| `yoke` · `stick` · `collectiveLever` · `pedals` · `pushRods` · `throttleBox(b, 2)` · `aircraftSeat(b, at)` · `ejectionSeat(b, at)` | cockpit; a seat's origin is its surface, as in `SeatDef` |
| `canopy(b, GLASS, { sill: [1.6, 1.5], bows: [-.6] })` · `cockpitHole` · `cockpitTub` · `windshield(b, at)` | open cockpits and bubbles |
| `navigationLights(b, tip, tail)` · `flashLights(b, beacon, strobes)` · `landingLight(b, at)` | red left, green right; nodes `strobe`, `beacon` |
| `cameraBall(b, at)` · `searchLamp(b, at)` · `hoist(b, at)` · `aerial(b, at, 'dome')` · `pitot(b, at)` | equipment |
| `skinText(b, flankPlace(BODY, side, z, y), 'POYRAZ', .8)` · `wingRegistration(b, WING, 'TC-ABC', 3.5, .5)` · `emblem(b, finPlace(FIN, side, 1.5, .4), 'gull', 1)` | letters and signs that follow the skin |

## Nodes the game moves

| Node | Move |
| --- | --- |
| `prop`, `prop.N` | turn about z; `rotor.main`, `rotor.main.N` about y; `rotor.tail` about x |
| `<name>.blur`, `<name>.flame` | drawn 50 times too small; `scale.setScalar(HIDDEN_SCALE)` shows them |
| `aileron.l/r`, `flap.l/r`, `flap.l.1`, `elevator.left/right` | +x lowers the trailing edge; `rudder` about y |
| `gear.nose/left/right` | about x, 0 = down, 1.55 = folded; wheels are children of the leg |
| `door.l/r`, `canopy`, `camera`, `searchlight`, `strobe`, `beacon` | doors and camera about y, canopy about x |

## Files

| File | What |
| --- | --- |
| `frame.ts` | sides, hinges, hidden nodes, `strut` |
| `body.ts`, `lifting.ts` | the two surfaces and what is cut into them |
| `propulsion.ts`, `rotors.ts`, `gear.ts`, `cockpit.ts`, `bubble.ts`, `fittings.ts`, `liveries.ts` | parts |
| `trainer.ts`, `sport.ts`, `airliner.ts`, `business-jet.ts`, `fighter.ts`, `utility-helicopter.ts`, `rescue-helicopter.ts`, `tandem-helicopter.ts`, `gyrocopter.ts`, `balloon.ts`, `drone.ts` | types |

**Debugging.** A pane that shows a wedge of the cabin beside it: two outlines overlap. Paint that flickers: two zones at the same height, later zones lie higher.
A pointed tip in the wrong colour: a `ringZone` with `slant` starts at the end of the body; use slant 0 there. A `turned` profile that does not start and end at radius 0 gets lids unless `open: true`.
