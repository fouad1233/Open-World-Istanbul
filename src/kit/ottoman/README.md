# kit/ottoman — the parts of Ottoman Istanbul

Pure drawing functions `(b, options)`. Every function handles the three levels of detail itself, adds its collision boxes, its lamps and its
anchors, and faces −Z. Whole mosques are in [`mosques/`](mosques/README.md).

```mermaid
flowchart LR
  shapes[shapes<br/>mouldings, muqarnas, lofts] --> domes & minaret & portal
  parts[parts<br/>collects repeated parts] --> windows & domes & arcades
  windows --> domes --> arcades --> courtyard
  portal --> courtyard
  fountains --> courtyard
  domes & arcades & portal & windows --> complexes[complexes<br/>tomb, madrasa, han, bath, bazaar]
  windows & arcades --> civic[civic<br/>clock tower, aqueduct]
  tiles --> fountains
  courtyard & domes & minaret & portal --> mosques[mosques/<br/>compositions]
  mahya
```

```ts
import * as ottoman from '@kit/ottoman/index.ts';
ottoman.imperialMosque(b, ottoman.IMPERIAL_MOSQUES.suleymaniye);
```

## One line per function

| Function | Example |
| --- | --- |
| **domes.ts** | |
| `leadDome` ribbed or lobed lead dome with finial | `leadDome(b, { r: 13.2, rise: 10.5 })` |
| `drum` ring of windows with small buttresses | `drum(b, { r: 13, h: 3.6, windows: 32 })` |
| `semiDome` half dome or exedra on its half drum | `semiDome(b, { r: 11, windows: 9 })` |
| `littleDome` unit of porticos and roofs | `littleDome(b, 2.2)` |
| `weightTower` turret over a pier | `weightTower(b, { r: 2, h: 14, cap: 'dome' })` |
| `pendentiveMass` great arches, tympana and stepped shoulders under a drum | `pendentiveMass(b, { span: 26, h: 17, drumR: 13.5, tympana: [false, true, false, true] })` |
| `buttress` stepped, back at z = 0 | `buttress(b, { w: 2.4, h: 14, d: 3 })` |
| `archRing` two-coloured voussoirs on a wall | `archRing(b, 3, 1.7, 4, .4, -.02, 13)` |
| `alem` gilded finial | `alem(b, 2.5)` |
| **minaret.ts** | |
| `minaret` `classical`, `fluted`, `baroque`, `empire`, `brick` | `minaret(b, { height: 76, balconies: 3, style: 'fluted' })` |
| **windows.ts** | |
| `facade` wall with rows of windows and doors | `facade(b, { length: 20, h: 9, rows: [{ kind: 'grille', w: 1.5, h: 2.5, y: 1, count: 5 }] })` |
| `ottomanWindow` one window: `grille`, `lattice`, `glass`, `tall`, `round` | `ottomanWindow(b, { kind: 'lattice', w: 1.4, h: 2.6 })` |
| `ironGrille` forged grille with knots | `ironGrille(b, 1.5, 2.4)` |
| `windowHole` matching opening for `b.wall` | `windowHole({ kind: 'tall', w: 1, h: 2 }, 3, 1)` |
| **arcades.ts** | |
| `column` marble column with stalactite capital | `column(b, { h: 5, capital: 'muqarnas' })` |
| `archBay`, `arcade` pointed arches on columns | `arcade(b, { bays: 5, bay: 4, columnH: 4.5, top: 7.5 })` |
| `portico` domed bays, back edge at z = depth | `portico(b, { bays: 7, bay: 4.4, depth: 5.5 })` |
| `lantern` hanging lamp | `lantern(b, 0, 4, 2, 6)` |
| **portal.ts** | |
| `portal` high portal with muqarnas hood | `portal(b, { w: 8, h: 14, d: 3, open: true })` |
| `gate` gate of a precinct wall | `gate(b, { style: 'baroque' })` |
| `woodenDoor`, `inscription` | `woodenDoor(b, 2, 3); inscription(b, 3, .7, { y: 3.4 })` |
| **courtyard.ts** | |
| `courtyard` colonnaded court with three portals and fountain | `courtyard(b, { width: 58, depth: 46, bays: [9, 7] })` |
| `horseshoeCourtyard` half-elliptical court | `horseshoeCourtyard(b, { width: 43, depth: 30 })` |
| **fountains.ts** | |
| `ablutionFountain` | `ablutionFountain(b, { r: 3.5, sides: 8 })` |
| `tapRow` taps with stools along a wall | `tapRow(b, { count: 12, roof: true })` |
| `wallFountain` street fountain | `wallFountain(b, { tiles: true })` |
| `sebil`, `squareFountain` (type of Ahmed III) | `squareFountain(b, { size: 9 })` |
| `tap`, `wellHead` | `wellHead(b, .7)` |
| **tiles.ts** `iznikPanel` | `iznikPanel(b, 3, 2, { y: 1 })` |
| **enclosures.ts** | |
| `courtyardWall` precinct wall with grilles | `courtyardWall(b, { length: 24, h: 3.2 })` |
| `graveyard`, `tombstone` stones with turban, fez or flowers | `graveyard(b, { width: 14, depth: 10 })` |
| **complexes.ts** | |
| `tomb`, `library` | `tomb(b, { sides: 8, r: 6 })` |
| `madrasa` cells round a cloister | `madrasa(b, { width: 38, depth: 34 })` |
| `soupKitchen`, `chimney` | `soupKitchen(b, { units: 4 })` |
| `hammam`, `bottleGlassDome` | `hammam(b, { width: 16 })` |
| `han` two-storey courtyard | `han(b, { width: 40, depth: 36 })` |
| `bazaarRoof` roofscape of domes or vaults; the caller sets its height | `bazaarRoof(b, { width: 60, depth: 45, kind: 'domes' })` |
| **civic.ts** | |
| `clockTower`, `clockFace` | `clockTower(b, { h: 27, hour: 10.2 })` |
| `aqueduct` two tiers of arches | `aqueduct(b, { length: 120, h: 26 })` |
| `openAirPrayerPlace` | `openAirPrayerPlace(b)` |
| **mahya.ts** `mahya` lights between two minarets | `mahya(b, { from: [21, 38, 0], to: [-21, 38, 0], text: 'Hoş geldin' })` |
| **shapes.ts** `moulding`, `muqarnas`, `ringLoft`, `archCurve`, `polygonOutline`, `rectOutline` | `moulding(b, rectOutline(10, 8), 6)` |

## Insides of the great mosques

`interior-*.ts` paint a hall as one mesh with the light of windows and lamps written into its corners, so a room of 60 x 60 x 50 m costs one draw call
and no real light. Used by `content/interiors/mosque-*`; not exported from `index.ts`, because `interior-show.ts` needs the renderer.

```mermaid
flowchart LR
  spec[CoverSpec<br/>span, heights, half domes, niches] --> vaults[interior-vaults<br/>domes, arches, walls, columns, boards]
  letters[interior-letters<br/>calligraphy as outlines] --> vaults
  vaults --> skin[interior-skin<br/>patches, windows, light per corner]
  paint[interior-paint<br/>12 pictures per palette, drawn on a canvas] --> show
  skin --> show[interior-show<br/>material, sunbeams, halos]
  show --> mosque[interior-mosque<br/>room: lamps, shoes, people, facts]
  door[interior-door<br/>prompt at the portal] --> mosque
```

| Function | Example |
| --- | --- |
| `cover` everything above the ceiling of the aisles | `cover(skin, spec)` |
| `arcade`, `column`, `pier`, `flutedPier`, `innerWall`, `bentWall` | `arcade(skin, [[0, -9], [0, 0], [0, 9]], { y: 0, spring: 8, top: 12, wall, stripes, column })` |
| `mihrab`, `roundel`, `domeVerse` | `roundel(skin, [0, 15, 20], [-1, 0, 0], 3.75, LETTERS.allah)` |
| `mosque` `InteriorDef` of the whole room | `mosque({ id, walls, paint, palette, light, hoops, ... })` |

Traps: `from` is a point the surface is seen from, a wrong one turns the patch away; `right` of a window is the right hand of somebody inside who looks at it;
niches must stay inside `walls`, otherwise the ceiling cannot be triangulated.

## Sharing parts between functions

A mosque has some 250 windows and 100 columns. `Parts` (`parts.ts`) collects them over all calls, so a kind costs one draw call:

```ts
const parts = new Parts();
parts.at(b, { x: 0, y: 2, z: -30 }, () => courtyard(b, court, parts));   // not b.at: the collection needs the frame too
parts.flush(b);                                                         // once, in the frame where it was created
```

`flush(b, 0)` puts everything into the main mesh, for buildings that are merged into tiles. Without `parts` a function flushes by itself.
A drawing function given to `parts.add` must not call `b.instances`.

## Debugging

- See everything: `npm run -s shot -- model dev/samples/ottoman.ts --views front-left`; single groups with `--export details|buildings|towers|neighbourhood`.
- A part at the wrong place almost always means `b.at` where `parts.at` was needed.
- `lattice` windows carry `glass-lit` panes behind a plaster grille and glow after dark; `grille` and `tall` use `window`.
- `ottoman.test.ts` runs `checkModel` over every part: inverted faces, loose parts, budgets.
