# kit/boat — everything that floats on the Bosphorus

Hulls from a few lines, the parts that stand on them, and twenty finished types. Pure functions on the modelling language.
**y = 0 is the waterline**, −Z the bow, green light on +X (starboard).

```mermaid
flowchart LR
  L["HullLines<br/>length, beam, draft, sheer, rake,<br/>entry, stern, flare, chine"] --> F["hullForm()<br/>sheer(z), keel(z), half(z, y), edge()"]
  F --> S[skin.ts<br/>hull, deck, bulwark, strake, colliders]
  F -->|edge paths| R[fittings.ts<br/>rails, benches, stairs, rings, flag]
  C[cabins.ts, sleek.ts<br/>house, shell, bridge, wheel] --> T
  M[masts.ts, drives.ts<br/>mast, radar, funnel, lamps, screws, outboards] --> T
  S & R --> T["types<br/>small-wood · power · sail · ferries · ships"]
  T --> V[content/vehicles] & D[districts: moored boats]
```

## Whole boats

| Call | What |
| --- | --- |
| `classicFerry(b, { name: 'ERGUVAN' })` | the 67 m vapur: three walkable floors, 550 places to sit, gates, bridge |
| `catamaranFerry(b, { name: 'YAKAMOZ' })` | fast modern ferry, 36 m |
| `carFerry(b, { length: 82 })` | Harem - Sirkeci type, five open lanes, nodes `ramp.front`, `ramp.back` (x = −1.1 lowers) |
| `passengerBoat(b, { accent: '#1f5f8b' })` | two-deck motorboat of the short crossings, 24 m |
| `sandal(b, { motor: true })` | rowing boat, 4.6 m, oars or outboard |
| `fishingBoat(b, { length: 8.4, stripe: 'wood-painted#2f7d58' })` | wooden fishing boat with wheelhouse |
| `trawler(b, { net: 'fabric#27424a' })` | steel purse seiner, 28 m |
| `waterTaxi(b)` · `speedboat(b, { motors: 1 })` · `jetSki(b)` · `rib(b, { text: '' })` | fast craft; the RIB is the coast guard by default |
| `sailingYacht(b, { sails: false })` · `motorYacht(b, { length: 30 })` · `gulet(b)` | leisure |
| `royalCaique(b, { pairs: 13 })` | the sultans' caique; anchors `npc.rower.N` |
| `tug(b)` · `containerShip(b, { length: 260, load: 7 })` · `tanker(b)` | the strait |

## Your own hull

```ts
const form = hullForm({ length: 9, beam: 3, draft: .7, freeboard: .8, bowRise: .7, stern: 'cruiser' });
hull(b, form, { side: 'wood-painted#f0ece0', bottom: '#7c2b22', stripe: { paint: '#1f6aa5', height: .15, below: .1 } });
bulwark(b, form, { deck: (z) => form.sheer(z) - .4 });          // inner side and cap rail
deck(b, form, { y: (z) => form.sheer(z) - .4, holes: [{ x: 0, z: 1, w: 1, d: 2 }] });
strake(b, form, { below: .05, radius: .04 });                   // rubbing strake
stemPost(b, form, { r: .05, rise: .15 });                       // wooden stem that follows the bow
hullColliders(b, form, (z) => form.sheer(z) - .4);              // convex pieces, people stand on top
railing(b, form.edge({ inset: .1, from: -3, to: 3 }), { collide: true });   // right side; mirrored(path) = left
```

A colour is a `Paint` in one word: `'#f1efe8'` painted steel, `'wood-dark'` a material, `'wood-painted#2f6fae'` a material in a colour.

## Parts

| Call | What |
| --- | --- |
| `house(b, { plan: housePlan(6, 12, { front: 1 }), h: 2.4, doors: [{ x: 0, z: 6 }], interior: '#ece6d4', glass: 'glass' })` | cabin with a window row on every side; add `interior` when one can walk in |
| `shell(b, [[z, foot, roof, y0, y1], ...], { band: [.35, .85] })` | streamlined cabin with a glass band |
| `windscreen(b, { w: 2, z: -1, foot: () => .8 })` · `sportWheel(b, [x, y, z])` · `boatSeat(b)` · `cushion(b, w, h, d)` · `cleat(b, at)` | open boats |
| `helmDesk(b)` · `shipsWheel(b, at)` · `helmSeat(b)` · `portholes(b, 5, 1.5)` · `deckLamp(b)` | bridge and saloon |
| `railing` · `companionway(b, { h: 2.6 })` · `gangway(b, 'gangway', {})` · `awning(b, { w: 4, d: 5 })` | walking about |
| `b.instances(places, (m) => deckBench(m, { double: true, collide: true }))` | wooden benches |
| `lifeRing` · `lifeRaft` · `tyreFender` · `anchor` · `bollards` · `ventilator(b, { cowl: true })` · `ensign(b, { w: 1.2 })` | gear; rings and tyres hang on a wall that looks to −Z |
| `mast(b, { h: 7 })` · `radar(b, at)` · `funnel(b, { h: 6, body: '#e2a52c' })` · `searchlight(b)` · `satDome(b)` · `navigationLights(b, { side, mast, stern })` | above |
| `outboard(b, 'motor', at)` · `propeller(b, 'propeller', at, { r: .4 })` · `rudder(b, 'rudder', at)` · `oar(b)` · `winch(b)` · `netPile(b)` · `fishCrate(b)` | below and at work |
| `sail(b, [tack, clew, head])` · `accommodation(b, { w: 20, d: 12, floors: 6 })` | rigs and ship's houses |
| `dip(b, 'wood-painted#2f6fae').box(1, 1, 1)` · `PALETTE.teak` · `navLight(b, at, 'red', { real: 3 })` | brush for a `Paint`, the shared colours, one lamp |
| `wallColliders(b, path, 1.1)` · `grown(plan, .5)` · `podSections(rows)` | walls along a path, a plan with an overhang, rounded loft sections for cowls and pods |
| `CLASSIC_FERRY.upper` | deck heights of the ferry, for piers and passengers |
| `boatColliders(id, draw)` | collision bodies for `VehicleDef.colliders` |

## Moving nodes

`wheel` and `propeller[.N]` turn about z; `rudder`, `motor[.N]` and `radar` about y; `ramp.*` about x.
A model may hold a node name only once: for several boats in one model see `withPrefix` in [`dev/samples/boat.ts`](../../../dev/samples/boat.ts).

## Looking at it

`npm run -s shot -- model dev/samples/boat.ts` shows the whole catalogue; `--export openBoats | yachts | workers | ferries | ships | fittings`
one shelf, `--export gulet` one boat. On deck at eye height: `--export classicFerry --views eye-side --zoom 9 --focus 5.4,3.35,-11`.
