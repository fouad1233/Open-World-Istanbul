# kit/vehicle — everything on wheels

Bodies from designer curves, the parts that go on them, two-wheelers, buses, lorries, machines, and the data a `VehicleDef` needs.
Metres, −Z is the front, the origin lies on the ground in the middle of the vehicle. Drivers sit on the left (x < 0).

```mermaid
flowchart LR
  Y["styles.ts<br/>saloonShape ... classicShape"] -->|CarShape| S["shape.ts, plan.ts, shell.ts<br/>CarBody: wall, deck, glass, roof"]
  X["box.ts<br/>BoxShape"] --> BB[BoxBody]
  S --> P["body.ts Panels<br/>where doors, lids and panes are"]
  R["region.ts<br/>cut, clip"] --> K["surface.ts<br/>skin, bead, seam, holeEdge"]
  P & K --> D["doors.ts, cabin.ts"]
  P & BB --> H["Host: lamps, face,<br/>details, race, livery, service"]
  D & H --> C["car.ts<br/>car(b, spec)"]
  BB --> U["bus.ts, lorry.ts + loads.ts"]
  F["forms.ts<br/>pod, cushion, slab"] --> T["bikes.ts, two-wheelers.ts, machines.ts"]
  W["wheels.ts"] --> C & U
  C & U & T --> E["define.ts<br/>carDef, bikeDef, boxWheels"]
  E --> Q["check.ts<br/>checkVehicle(def)"]
  E --> V["content/vehicles/*"]
```

## A whole car

```ts
import { carDef, hatchShape, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const spec: CarSpec = {
  shape: hatchShape({ length: 4.05, width: 1.75, height: 1.46, wheelbase: 2.52, frontOverhang: 0.82, wheel: { radius: 0.31, width: 0.195 } }),
  panels: { rear: 'hatch' }, wheels: { rim: 'cover' },
  head: [{ shape: [[0.5, 0.62], [0.5, 0.72], [0.9, 0.78], [1.0, 0.7]], round: 0.03, look: 'reflector', indicator: 0.2 }],
  tail: [{ shape: [[0.62, 0.8], [0.62, 1.0], [0.9, 1.0], [0.9, 0.82]], look: 'slats', indicator: 0.2, reverse: 0.2 }],
  grilles: [{ shape: [[0, 0.3], [0.5, 0.3], [0.55, 0.42], [0, 0.42]], look: 'cells' }],
};
export default carDef(manifest, spec, { drive: 'front', sound: { engine: 'petrol', horn: 'car' } });
```

Lamps, grilles and seams are outlines of `[a, y]`: `a` = metres from the centre line **measured around the corner**, `y` = height. One side is drawn, the other is its mirror image.
A character comes from (1) the tune of the shape, (2) lamp and grille outlines, (3) rim, wheel size and arches. Start with those three; add parts last.
What keeps a car from looking like a bar of soap: crease lines (`'corner'` in `flank` and `tail`: the shoulder line and the bumper shelf are there by default; move them for another character), a dark valance under the rear bumper (`{ shape, look: 'closed', end: 'tail' }`), one lamp shape that repeats a line of the grille, and tyres that fill the arches (`archGap` 0.03-0.05).
Complete examples: [`taxi`](../../content/vehicles/taxi/index.ts), [`supercar-falcon`](../../content/vehicles/supercar-falcon/index.ts) (car), [`dolmus`](../../content/vehicles/dolmus/index.ts) (van), [`city-bus`](../../content/vehicles/city-bus/index.ts) (box body), [`scooter-courier`](../../content/vehicles/scooter-courier/index.ts) (two wheels). Every spec of the catalogue is in [`dev/samples/vehicle.ts`](../../../dev/samples/vehicle.ts).

## Shapes and bodies

| Call | What |
| --- | --- |
| `saloonShape(size, tune)` · `hatchShape` · `wagonShape` · `suvShape` · `coupeShape` · `roadsterShape` · `supercarShape` · `vanShape` · `pickupShape(size, { cabEnd: 0.45 })` · `classicShape` | drawing of a body type from its dimensions; `tune` replaces single lines: `{ flare: [0.05, 0.06], cabin: { roofEnd: 1.4 } }` |
| `shift(shape.belt, 0.03)` | a line of a shape moved up or down |
| `car(b, spec)` | the whole car: body, doors, lids, lamps, wheels, cabin |
| `spec.extra: (b, p) => ...` · `doorExtra` · `bonnetExtra` · `bootExtra` | your parts, on the body or on what swings: a wing or spoiler on the lid goes into `bootExtra` |
| `spec.decor: (b, p, side) => { sideStrip(b, p, -1, 1.2, 0.5, 'chrome'); wallText(...) }` | strips, stripes, numbers and text on the metal. The kit mirrors it and cuts it at the doors and lids, so that nothing hangs in the air when one opens |
| `spec.panels: { rear: 'hatch' }` | `boot`, `hatch`, `engine` (glass lid), `bed` (pickup), `fixed`; also `cladding`, `archTrim`, `blind`, `frameless`, `open`, `glassTrim` ... |
| `boxBody(b, new BoxBody({ length: 12, ... }), { windows, doors, screens, openings })` | one-box body: buses, cabs, trams |
| `decal(b, box, [wall.side(z0, y0), ...], 'white')` | painted area on any wall |
| `bodyPanels` · `doors` · `bonnet` · `boot` · `wheelHouses` · `underside` · `cabin` | the steps of `car()`, for bodies it does not cover |

The material of strips, stripes, rails, spoilers and text can carry its tint: `'metal-painted#1d3f8f'`.

## Face, lamps, details

`p` is the `Panels` object that `extra` gets.

| Call | What |
| --- | --- |
| `headlamps(b, p, { shape, look: 'projector', count: 2, strip: 'bottom', indicator: 0.14 })` | looks: projector, reflector, led, matrix, round, bar, plain |
| `taillamps(b, p, { shape, look: 'rings' }, 'body')` | looks: led, bar, rings, round, slats, plain; `'boot'` = the part on the lid |
| `grille(b, p, { shape, look: 'mesh', frame: 'chrome' })` | bars, slats, vertical, mesh, cells, open, closed; `end: 'tail'` for vents behind |
| `badge(b, 'shield', 0.04, '#8d1420')` | oval, shield, disc, wing, bars, diamond: invented signs |
| `plateOn(b, p, 'tail', 0.75, plateNumber(b))` · `numberPlate(b, '34 ABC 123', { twoLines: true })` | Turkish plates |
| `lettering(b.mat('white'), 'KURYE', 0.12, { align: 'centre' })` | all Turkish capitals, digits, `- / + . :` |
| `wallText(b, p, p.car.wall.side(0.2, 0.7), 'POLİS', 0.16, 'black', { side })` · `sideStrip(b, p, -1, 1.2, 0.5, 'chrome')` | one side; in `decor`, on a box body in `b.mirrorX((c, side) => ...)` |
| `bumperStrip(b, p, 'nose', 0.42, 0.07, 'chrome', undefined, 0.09)` · `bumperSeams` · `chinLip(b, p, 'black')` | strips and seams |
| `doorMirror(b, p, 'round')` · `wipers(b, p)` · `exhausts(b, p, { x: 0.5, y: 0.27 }, 'twin')` · `aerial(b, p, 1.2, 'whip')` | set through `CarSpec` as a rule |
| `roofRails(b, p, -0.4, 1.3)` · `tailSpoiler(b, p, 'roof', 1.1, 0.24)` · `mudFlaps(b, p)` | small additions |
| `onRoof(b, p, 0, -0.2, (c) => taxiSign(c))` | stands anything on the roof |
| `taxiSign(b, 'DOLMUŞ')` · `sirenBar(b)` · `beacon(b)` · `roofBox(b)` · `roofRack(b, 1.1, 1.5)` · `ladder(b, 2.4)` · `bars(b, 1.1, [-0.4, 0.4])` | service parts |
| `rearWing(b, p, 1.95, 1.7, { strut: 'swan' })` · `splitter(b, p)` · `diffuser(b, p, 1.2)` · `louvres(b, p)` | racing |
| `stripes(b, p, [[0.06, 0.2]], 'metal-painted#1f3f8c')` · `doorNumber(b, p, '34', -0.2, 0.66, side)` | in `decor`; stripes run over bonnet, roof and boot |
| `patch(b, p, [[z, y], ...], 'metal-painted#1d3f8f')` · `label(b, p, [z, y], 'LODOS', 0.06, 'white', side)` · `doorNumber(b, p, '34', z, y, side, { r: 0.2 })` | in `decor`: painted areas cut at doors and arches, names and start numbers above them |
| `lidNumber(b, p, 'roof', 0.4, '34', 0.2)` · `banner(b, p, 'LODOS', '#1d3f8f', 'white')` · `divePlanes(b, p, [[a0, y0, a1, y1, reach]])` | number on bonnet or roof, band on the windscreen, small wings on the bumper |
| `glassText(b, p, 'backlight', 'GECE KUŞU', 0.76, 0.06, 'white')` · `sunStrip(b, p, 0.8, material)` · `curtain(b, p, p.panes().doors[1], '#5b2a8c')` | on and behind the glass |
| `standingBumper(b, p, 'nose', 0.445, 1.1, { material: 'plastic#1d1e20', insert: 'chrome' })` · `mirror: 'square'` | cars of the seventies and eighties |
| `def.build = (b, o) => slantedDoors(b, axis, shift, () => build(b, o))` | scissor and butterfly doors |
| `rollCage(b, p)` · `halo(b)` | racing |
| `spec.scoops: [{ outline: [[0.6, 0.4], [0.7, 0.7], [0.95, 0.72], [0.9, 0.42]], depth: 0.1 }]` | intakes in the flank, outline in `[z, y]`; keep them off the doors |

## Wheels

| Call | What |
| --- | --- |
| `wheel(b, { radius: 0.33, width: 0.22 }, { rim: 'five', rimSize: 0.7, color: '#c6c9cb' })` | rims: five, ten, twin, multi, turbine, mesh, star, split, aero, steel, cover, classic, wire, truck, dish, race |
| `calliper(b, size, 0.7, '#b3161d')` · `wheels(b, shape, look)` · `axleWheels(b, box, look)` · `wheelPair(b, 'wheel.f', 0.7, -1, size, look)` | brakes, cars, buses and lorries (`twin` tyres), anything else |

## Buses and lorries

| Call | What |
| --- | --- |
| `busCabin(b, box, { floor, rows, poles, driver })` · `busSeats(box, plan, 'door.1.a', -4.8)` | interior and the seats people can take |
| `ledSign(b, box, wall.nose(0, 2.6), 1.9, 0.26, '25E KABATAŞ')` · `busMirrors(b, box)` · `roofUnit(b, box, -1.6, 2.6)` · `bellows(b, 2.4, 2.8, 1.2)` | line number, mirrors, air conditioning, joint of an articulated bus |
| `new Lorry({ length: 7.6, axles: [-2.55, 1.75], twin: [1, 2], ... })` → `chassis(b, t, look)` · `lorryCab(b, t, look)` | a cab-over lorry; then `b.at({ y: t.shape.frame, z: t.load.z }, load)` |
| `cargoBox` · `dropSides` · `tarpaulin` · `tipper` · `tank` · `garbageBody` · `mixerDrum(b, [5.5, 2.4, 2.4])` | loads, always `[length, width, height]` |
| `shippingContainer(b, 6.06)` · `crates(b, [3, 2, 0.8])` · `mound(b, [3, 2, 0.4])` | things on a load bed |

## Two wheels and machines

| Call | What |
| --- | --- |
| `scooter(b, { frame: scooterFrame(), style: 'retro' })` | city, retro, maxi |
| `motorcycle(b, { frame: motorcycleFrame('naked'), style: 'naked' })` | naked, sport, cruiser, enduro, classic |
| `bicycle(b, { frame: bicycleFrame('city'), style: 'city' })` · `kickScooter(b)` | city, road, mountain; e-scooter |
| `deliveryBox(b, 0.45, '#d6271c')` · `carrier(b, 0.87, 0.58, 0.98)` | courier gear |
| `turning(b, frame, fn)` · `bikeWheel` · `forkLegs` · `mudguard` · `handlebar` · `bikeLamp` · `bikeTail` · `bikeSeat` · `sideStand` | parts for your own frame; what turns with the bar goes into `turning` |
| `tractor(b, tractorShape(1.1), { cab: true })` | tractor |
| `workCab(b, at, size)` · `crawlerTracks(b, 2.4, 0.6, 1.5)` · `diggerArm(b)` · `dozerBlade(b, 2.2, 0.7)` · `loaderBucket(b, 1.8, [0.5, -1])` | small machines; tracks are no wheels, `wheels[]` still needs nodes |

## Data

| Call | What |
| --- | --- |
| `carDef(manifest, spec, { drive, sound, physics })` · `bikeDef(manifest, frame, { mass, power, speed, seat, sound, build })` | the complete `VehicleDef` |
| `carPhysics('bus', { length, width, height })` · `bikePhysics('motorcycle', 260, 55, 210)` | values from class and size; the last argument overrides |
| `boxWheels(box, { steer: [0], drive: [1] })` · `boxColliders(box)` · `lorrySeats(t)` · `lorryColliders(t, 3.4)` · `tractorWheels(t)` · `machineSeat(hip, 1.5)` | the same for hand-made vehicles |
| `expect(checkVehicle(def).problems).toEqual([])` | the test of every pack: triangles, wheels on the ground, seats, doors, size, liveries |

## What the game expects

- Nodes: `wheel.*`, `door.fl/fr/rl/rr` (bus: `door.1.a`), `bonnet`, `boot`, `steering`. Rest rotation stays; a leaf hinged at its rear edge hangs on a node turned by `rx = π`.
- `headlight` in front = headlamp, `headlight` behind the middle = **reversing light**; `taillight`; `indicator` by its side; `led-blue`, `led-red` flash when `sound.siren` is set.
- LOD 1 has no cabin, no openings and no small parts; LOD 2 is a silhouette. `b.detail` is true only at LOD 0.
- Draw calls close by: 3 for the body (solid, paint, glass) and one per wheel, 7 for a car. LOD 1 and 2: 1.
- Triangles at LOD 0: a plain five-door costs 22 K with its cabin. A closed `cabin: null` saves 4 K, `rim: 'cover'` instead of `'multi'` 2 K.

## Files

| File | Job |
| --- | --- |
| `curve.ts`, `region.ts` | smooth lines with corners; 2D cutting |
| `plan.ts`, `shell.ts`, `shape.ts` | outline seen from above; wall, glass and lid surfaces; the four of them as one body |
| `surface.ts` | everything that lies on a surface: panels, beads, edges, gaps and seams, frames |
| `styles.ts` | body types |
| `body.ts`, `doors.ts`, `cabin.ts`, `car.ts` | panel division, moving parts, interior, the whole car |
| `box.ts`, `bus.ts`, `lorry.ts`, `loads.ts` | one-box bodies and what is built from them |
| `lamps.ts`, `face.ts`, `details.ts`, `race.ts`, `livery.ts`, `glass-decor.ts`, `service.ts`, `lettering.ts`, `wheels.ts`, `forms.ts` | parts |
| `hinge.ts` | doors on a slanted axis |
| `stand.ts` | height, pitch and roll of four wheels on uneven ground, for led and parked cars |
| `contact.ts` | dark strip under many vehicles, one draw call |
| `bikes.ts`, `two-wheelers.ts`, `machines.ts` | parts and types on two wheels; tractors, tracks |
| `define.ts`, `check.ts` | data and its inspection |

## Debugging

`npm run -s shot -- model dev/samples/vehicle.ts` draws the catalogue; its named exports (`bodies`, `cars`, `bikes`, `lorries`, `machines`, `parts`) draw one group.
Panel gaps (`gapEdge`, `rolledEdge`, `seam`) are a darker shade of the paint, 3 mm deep, lit like the panel and marked by baked shade; the game (`vehicles/view/car-materials.ts`) darkens them close up and fades them out before they get thinner than a pixel, where they would break up into dots.
A dark hole in a panel: an outline crosses itself or two openings touch. A lamp on the wrong side of the corner: `a` runs around the corner, not along x. A part that shimmers: it lies less than 2 mm off the skin.
