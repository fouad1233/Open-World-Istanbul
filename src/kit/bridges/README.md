# kit/bridges — the bridges of Istanbul

Everything that carries a road, a track or people over something, and the tunnels. The drivable **road surface comes from the map**; these functions
take its line and width and build around it: towers, cables, girders, piers, railings, lights. All three levels of detail, collision and night
lights are handled inside.

```mermaid
flowchart LR
  M[(map: points with height, width)] --> D[deck.ts<br/>Deck: way s, right x, up y]
  D --> F[furniture.ts<br/>railings, lamps, gantries, joints] & G[girders.ts] & P[piers.ts]
  F & G & P --> V[viaduct.ts] & S[suspension.ts + towers.ts] & C[stayed.ts<br/>pylons, station] & A[galata.ts<br/>restaurants, lifting span, pontoons] & B[footbridge.ts] & O[stone.ts]
  S & C & A --> L[glow-lines.ts<br/>part 'glow'] -.-> W[light-show.ts<br/>running colours, browser only]
  T[tunnel.ts]
```

## The deck

```ts
import { deckLine, MARTYRS_BRIDGE, suspensionBridge } from '@kit/bridges/index.ts';

const deck = deckLine(points, 33.4);          // points [x, y, z] of the road surface in the frame of the model, width in metres
const demo = straightDeck(60, 12, { y: 8, camber: 1 });   // along +X, for scenes without a map
deck.at(s, x, y); deck.yaw(s); deck.path({ from, to, x }); deck.places(step, { x }); deck.inside(b, s, (b) => ...);
```

`s` = metres along the way, `x` = to the right of it, `y` = above the road. The top of every girder lies 0.14 m below the road. `ground` is a height or
a function `(x, z) => height` in the frame of the model.

## Whole bridges

```ts
suspensionBridge(b, deck, { ...MARTYRS_BRIDGE, start: 231, ground });                   // sea level is y = 0; returns the towers and the cable curve
suspensionBridge(b, deck, { ...FATIH_BRIDGE, start: 29.6, feet: [54, 56], ground });    // towers stand on the hills, the girder ends behind them
suspensionBridge(b, deck, { ...MARTYRS_BRIDGE, hangers: { kind: 'inclined' } });        // before 2015
stayedBridge(b, deck, METRO_BRIDGE);                                                    // horn-shaped pylons
bridgeStation(b, deck, { from: 104, to: 283, name: 'HALİÇ' });  tracks(b, deck);
galataBridge(b, deck, { names: ['MARTI BALIK', 'POYRAZ'] });                            // restaurants, four towers, nodes leaf.1..4, anchors fish.N
pontoonBridge(b, deck, { pontoons: 24, water: 0 });                                     // Atatürk Bridge
viaduct(b, deck, { ...HALIC_BRIDGE, ground });
viaduct(b, deck, { span: 36, girder: { kind: 'beams' }, pier: { kind: 'round' }, edge: ['guard', 'sound'], lamps: 'edges', abutments: 'both', ground });
viaduct(b, deck, { ...METRO_VIADUCT, ground });
stoneBridge(b, deck, { arches: [5, 13, 5], shape: 'pointed', cutwater: true, relief: true });    // Ottoman
stoneBridge(b, deck, { arches: 7, mat: 'limestone', ring: 'brick-old' });               // railway viaduct
parkBridge(b, deck, { style: 'iron' });                                                 // wood, iron, rustic
footbridge(b, deck, { roof: 'vault', name: 'ZİNCİRLİKUYU', stairs: [{ s: 1.4, side: 1, run: 1 }], lifts: [{ s: 44, side: -1 }] });
tunnelPortal(b, { tubes: 2, style: 'concrete', name: 'KAĞITHANE TÜNELİ', signals: ['green', 'red'] });
```

## Parts

```ts
suspensionTower(b, { ...MARTYRS_BRIDGE.tower, h: 161, road: 60 });  anchorBlock(b, { width: 36, h: 12, cables: 14 });
pylon(b, { kind: 'a', h: 50, road: 13, width: 13 });                                    // horn, a, h, mast
girder(b, deck, { kind: 'aero', depth: 3 });                                            // aero, box, twin-box, beams, slab, truss; haunch + span = arched underside
pier(b, 11, { kind: 'hammerhead', width: 9, fender: true });                            // wall, hammerhead, twin, portal, round, slender, steel, stone
piers(b, deck, [40, 80], { kind: 'twin', drop: 2, ground });  abutment(b, { width: 12, h: 7 });
bascule(b, deck, { from: 190, to: 270 });  bridgeTower(b, { road: 6 });  restaurantBay(b, { style: 1 });
railing(b, deck, { x: [-6, 6], style: 'bars', gaps: [{ from: 9, to: 11 }] });           // rails, bars, fence, glass, iron; one call = shared draw calls; merged: true for moving parts
guardRail(b, deck, { x: 5, side: -1, double: true });  concreteBarrier(b, deck, { x: 0 });
soundWall(b, deck, { x: 6, style: 'panel' });  lampMasts(b, deck, { step: 38, arms: 'both' });
gantry(b, deck, { s: 40, signs: [{ text: 'Kadıköy', x: -3 }, { text: '70', x: 3, kind: 'lane' }] });
expansionJoint(b, deck, { s: 36 });  inspectionWalkway(b, deck, { x: 3, y: -3, hang: 2.5 });
stairway(b, deck, { s: 2, side: 1, run: 1 }, ground, '#5d7683', false);  lift(b, { h: 6, name: 'lift.1' });
roadway(b, deck, { lanes: [3, 3], walk: 2 });                                           // only where the map has no road
wallCollider(b, deck, { x: 6, h: 1.1 });
```

## Moving things and names

| Name | What |
| --- | --- |
| node `glow` | all light strips in one draw call. Without a program they shine in the still colours of `glow: [...]`. `glowName` gives another name when one model holds two bridges |
| nodes `leaf.1` … `leaf.4` | lifting span; `rotation.x` 0 closed, 1.2 open. With `leafSurface: true` the leaves bring their own road: hide the deck of the map between them while they move. They carry their railings along; the collision boxes stay where they are |
| nodes `lift.N` | cabins; move them in y between the anchors `lift.N.bottom` and `lift.N.top` |
| anchors | `tower.N.top`, `tower.N.foot`, `anchorage.N`, `pylon.N.foot`, `platform.left/right`, `fish.N`, `restaurant.N`, `sit.*` |

Running colours belong into the `live` function of the landmark, because they need the browser:

```ts
import { lightShow } from '@kit/bridges/light-show.ts';
live: (ctx, site) => lightShow(site.node('glow')!, 'flag'),     // calm, rainbow, flag, pulse, plain
```

It also keeps every strip about one pixel wide at night at any distance, resolution and zoom. `live` runs only while LOD 0 is shown; LOD 1 and LOD 2 shine in
the still colours of `glow`.

**Thin bars:** draw everything thinner than about 20 cm with `thread(b, path, radius)` and its true radius. The `landmarks` module turns such bars into even
lines where they are thinner than a pixel; at LOD 2 only these lines are left, one triangle per piece carries them.

## On the map of Istanbul

Measured in the map data. Take the mean line of both carriageways from the road graph as deck; `start` counts from its western end.

| Bridge | Deck (OSM ways) | `start` | Further options | `clear.osm`: the map has the towers as buildings |
| --- | --- | --- | --- | --- |
| 15 July Martyrs | 227607788, 4476153; 1,554 m, 66.9 m high | 220.5 | `sides` as in the preset | w403255153, w403255154, w403255157, w403142701, w403142702, w403142703 |
| Fatih Sultan Mehmet | 23235398, 124696545; 1,136 m | 29.6 | `feet: [54, 56], ground: 52` | w403376602, w403376605, w403376606, w403379442, w403379443, w403379444, w403379446 |
| Galata | 5169873, 4885624; 460 m, 5.9 m high | | width 42 | |

`y: 0` in the landmark entry (sea level), `radius` about half the length. Towers at night: `floodlight` of the entry, a dark colour (`#8a2626`), because it lights
the girder as well.

| File | Purpose |
| --- | --- |
| `deck.ts` | the line along which everything is built, thinned for each level of detail |
| `thread.ts` | cables, hangers, rails, masts that never break up |
| `shapes.ts` | columns through cross-sections, bars, sweep profiles |
| `furniture.ts`, `girders.ts`, `piers.ts` | parts on, in and below a deck |
| `suspension.ts`, `towers.ts` | suspension bridges, presets of both Bosphorus bridges |
| `stayed.ts` | cable-stayed bridges, pylons, the station on the bridge |
| `galata.ts` | Galata Bridge with restaurants and lifting span, pontoon bridge |
| `viaduct.ts`, `stone.ts`, `footbridge.ts`, `tunnel.ts` | what their names say |
| `glow-lines.ts`, `light-colors.ts`, `light-show.ts` | light strips, still colours, running colours |

**Debugging:** `npm run -s shot -- model dev/samples/bridges.ts [--export martyrs|fatih|metro|galata|ataturk|halic|viaducts|stone|footbridges|tunnels|towers|furniture] --query "eye=-430,70,4&focus=-537,95,0"`.
**Budget:** the Galata Bridge needs about 29 draw calls (roadway of the sample included) at LOD 0 (three liveries of restaurants, four nodes that move), more than the 12 of a landmark; keep its LOD 0 radius short.
A part that floats above the ground or sinks into it: print `deck.at(s)` and `ground` at that place, both are in the frame of the model.
