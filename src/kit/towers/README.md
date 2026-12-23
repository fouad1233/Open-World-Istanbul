# kit/towers — high-rise Istanbul

Towers and big buildings of Levent, Maslak, Şişli, Ataşehir and Zorlu type, plus their parts. Every function takes the builder and options with
good defaults; all three levels of detail, collision, lit rooms and signs are handled inside.

```mermaid
flowchart LR
  subgraph base
    plans[plans.ts<br/>outlines] --> shell[shell.ts<br/>faces of an outline that changes with height] --> facades[facades.ts<br/>glass by room, belts, uprights, balconies]
  end
  facades --> tower[tower.ts<br/>storeys, setbacks, podium]
  crowns & roof & gardens & lobby --> tower
  tower --> blocks[blocks.ts<br/>hotel, 1970s office, hospital]
  facades --> mall & construction & tv-tower
  glass-roofs --> mall
  base --> parking & hall
  tower & blocks & mall & parking & hall & tv-tower & construction --> D[districts, landmarks]
```

A building stands on y = 0, centred, front to −Z. `left` is −X, as for somebody who walks out of the door. Parts that belong on a wall lie at z = 0 and look to −Z.

## Towers

```ts
import { FACADES, chamferPlan, tower } from '@kit/towers/index.ts';

tower(b);                                                                             // 36 storeys of glass with a hall
tower(b, { plan: rectPlan(46, 26), floors: 60, facade: 'double', gardens: [{ at: 0.4, side: 'front' }], crown: { kind: 'blades', h: 14, glow: '#bfe0ff' }, mast: 34, podium: { margin: 9 } });
tower(b, { plan: chamferPlan(38, 38, 5), floors: 44, facade: { ...FACADES.unitised, glass: '#4f6f8c' }, setbacks: [{ at: 0.6, inset: 2.5 }], crown: 'steps' });
tower(b, { plan: rectPlan(34, 34), twist: 1.1, taper: 0.85, facade: 'fins', crown: 'screen' });   // turning tower
tower(b, { plan: chamferPlan(38, 34, 12), top: chamferPlan(34, 26, 1), crown: 'slope' });         // crystal: one outline becomes another
tower(b, { plan: roundedPlan(36, 30), floorHeight: 3.4, facade: 'residence', helipad: true, windowCrane: true });
const { roof, height, shell } = tower(b, { ... });                                    // to add own things on top
```

| Option | Values |
| --- | --- |
| `plan` | `rectPlan chamferPlan roundedPlan ovalPlan lensPlan trianglePlan ellPlan teePlan` or any outline |
| `facade` | `unitised bands fins double grid stripes residence punched ribs blank`, or `{ ...FACADES.fins, glass: '#456' }` |
| `sides` | another facade for `front`, `back`, `left` or `right`: `sides: { left: 'blank' }` |
| `crown` | `flat screen slope blades steps pyramid lantern dome`; `glow` = light lines at night |
| `mechanical`, `gardens`, `setbacks` | places as shares of the height, 0..1 |
| `lobby` | `{ h, wall, wallTint, core, name, canopy, desk }`, or `false` for a facade from the ground up |
| `podium` | `{ plan or margin, floors, facade, garden }`; the hall then lies in the podium |

## Buildings

```ts
hotelSlab(b, { w: 58, floors: 18, name: 'OTEL LODOS', balconies: true });
officeBlock70s(b, { floors: 9, color: '#8fa3a0', shops: ['LOKANTA', 'ECZANE'] });
hospitalBlock(b, { w: 84, floors: 12, name: 'ŞEHİR HASTANESİ' });
shoppingMall(b, { w: 120, d: 76, name: 'ÇINAR PARK' });
const bays = carPark(b, { decks: 4 });                  // drivable; bays = places for parked cars
exhibitionHall(b, { bays: 3, name: 'BOĞAZ FUAR MERKEZİ' });
tvTower(b);                                             // 369 m: concrete body 201 m, steel mast 168 m
constructionTower(b, { floors: 30, glazed: 0.45 });     // nodes crane.jib, hoist.cage
backdropBlocks(b, [[0, 0, 30, 24, 90], [40, 10, 26, 26, 120]]);   // x, z, width, depth, height
```

## Parts

```ts
revolvingDoor(b, { node: true });  glassCanopy(b, { w: 8 });  driveCanopy(b);  receptionDesk(b);
escalator(b, { rise: 5 });                              // climbs towards +Z, returns its length
atriumEntrance(b, { w: 28, h: 22, name: 'ÇINAR PARK' });  mediaWall(b, { w: 10, h: 6 });
glassRoof(b, { w: 16, l: 40, kind: 'barrel' });  glassDome(b, { r: 9 });
helipad(b, { r: 11 });  mast(b, { h: 26, style: 'lattice' });  windowCrane(b);  coolingTower(b);  aviationLight(b);  roofTree(b);
spiralRamp(b, { turns: 3 });  barrier(b);
towerCrane(b, { h: 80, jib: 46 });  hoist(b, { h: 90 });  siteFence(b, { plan: rectPlan(40, 30), name: 'KULE NOVA' });
```

## How the light works

The wall is one sheet of `curtain-wall`, one piece per room. The texture has eight panes; the lowest quarter of each never glows. A room shows either one
stretched pane (lit as a whole), its real panes (some lit) or only the dark quarter. `night` in the facade is the share of lit rooms, at most 0.4.
By day all pieces look the same, because the tint of the dark quarter is raised by its own shade. If `tools/textures/synth.py` changes the drawing of
`curtain-wall`, the numbers `PANE STOREY SILL SILL_GAIN` in `facades.ts` have to follow.

Light lines are `glass-lit`, not `lamp`: a lamp keeps its full colour by day and looks like a painted stripe.

## Files

| File | Content |
| --- | --- |
| `plans.ts` | outlines, all in one direction, front first |
| `shell.ts` | `Shell` (point on the wall by face, distance, height), `patch`, `belt`, `upright`, `rear`, `Sheet` (batch of quads) |
| `facades.ts` | table of facades and `skin`, which draws any of them |
| `tower.ts` | `tower`: storeys, technical floors, setbacks, podium, collision |
| `crowns.ts`, `roof.ts`, `gardens.ts`, `lobby.ts` | tops and masts; roof equipment; sky and roof gardens; entrance hall |
| `blocks.ts`, `mall.ts`, `glass-roofs.ts`, `parking.ts`, `hall.ts`, `tv-tower.ts`, `construction.ts`, `escalator.ts` | see above |

To see it: `npm run -s shot -- model dev/samples/towers.ts --export skyline --views front [--night]`; also `facades crowns blocks halls parts television crane all`.

Debugging: a model with several towers is cheap in triangles (5–20 K each) but long; pass `buildModel(fn, { budget })` for groups. A wall that stays dark
at night has `night: 0`, or its floors were drawn above the roof, where nobody works.
