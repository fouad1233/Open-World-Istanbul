# kit/fortress — walls, towers and ancient remains

Pure drawing functions `(b, options)` for the Byzantine, Genoese and Ottoman fortifications of Istanbul and for what is left of the ancient
city. Every function handles the three levels of detail itself, adds its collision boxes and its lamps, and faces −Z.

```mermaid
flowchart LR
  line[plan-line<br/>path with mitred corners] --> masonry
  noise[noise<br/>decay, breaches] --> masonry
  styles[styles<br/>eight ways of building] --> masonry
  masonry[masonry<br/>drawWall, collideWall] --> curtain & towers & gates & aqueduct & remains & monuments & landmarks
  greenery[greenery<br/>ivy, joints, crests] --> curtain & towers & gates & aqueduct & remains
  curtain[curtain<br/>wall, battlements, steps] --> landwalls[landwalls<br/>whole systems]
  towers --> landwalls & gates
  cistern
  arms
```

```ts
import * as fortress from '@kit/fortress/index.ts';
fortress.landWalls(b, { path: [[75, 2, 0], [0, 4, 3], [-75, 3, 0]], ground: (x, z) => heightAt(x, z), decay: 0.4 });
```

**Paths.** A wall follows a list of `[x, y, z]` points on the ground under its **outer** face. The outside lies on the **right** of the way, the
town on the left: a wall whose path runs from +x to −x looks to −z. Heights may differ from point to point; courses stay level, the crest
follows smoothly and gets steps. `s` is always the distance along the path in metres.

**State.** `decay` 0 = restored, 1 = ruin (crest, battlements, facing, plants together); `worn`, `breaches`, `ivy` override single parts.
**Style** is a key of `MASONRY` (`theodosian`, `restored`, `sea`, `ottoman`, `genoese`, `marble`, `hewn`, `core`) or an own `Masonry` object.

## One line per function

| Function | Example |
| --- | --- |
| **landwalls.ts** | |
| `landWalls` inner wall, terrace, outer wall, moat, about 55 m deep | `landWalls(b, { path, ground, decay: 0.4 })` |
| `innerWall` 11.5 m wall, towers of 18.5 m every 55 m | `innerWall(b, { path, towers: ['square', 'octagon'] })` |
| `outerWall` 7 m wall with small towers | `outerWall(b, { path, decay: 0.5 })` |
| `seaWall` patched masonry with spolia | `seaWall(b, { path, breaches: 0.3 })` |
| `genoeseWall` grey stone without brick bands | `genoeseWall(b, { path })` |
| `moat` breastwork, cross walls, market gardens | `moat(b, { path, w: 18, depth: 3 })` |
| `vegetableBeds` | `vegetableBeds(b, { w: 8, d: 12, crop: 2 })` |
| **curtain.ts** | |
| `curtainWall` one wall; returns the height of its crest at `s` | `curtainWall(b, { path, h: 9, style: 'ottoman', battlements: { cap: 'pitched' } })` |
| — with a breach | `curtainWall(b, { path, breaches: [{ s: 20, w: 12, depth: 0.8 }], ivy: 0.4 })` |
| `battlements` teeth on any plan line | `battlements(b, { line, style: masonry('sea'), y: () => 8 })` |
| `rubbleHeap` fallen masonry at the foot of a breach | `rubbleHeap(b, { r: 5 })` |
| **towers.ts** | |
| `wallTower` square, pentagon, hexagon, octagon, round, horseshoe | `wallTower(b, { shape: 'octagon', h: 19, decay: 0.3 })` |
| — cracked from top to bottom | `wallTower(b, { decay: 0.6, split: 0.3, ivy: 0.4 })` |
| `greatTower` drums stepping back: Rumeli Hisarı, Yedikule | `greatTower(b, { r: 13.3, h: 19, footing: 9 })` |
| — twelve sides, with lead cone | `greatTower(b, { sides: 12, roof: true, stages: [{ r: 7.4, h: 6 }] })` |
| **gates.ts** | |
| `wallGate` gate between two towers, arch or lintel | `wallGate(b, { head: 'lintel', style: 'restored' })` |
| — a postern without towers | `wallGate(b, { towers: false, length: 12, w: 2.4, h: 3.6, wallH: 8 })` |
| `goldenGate` triumphal arch between marble towers | `goldenGate(b, { blocked: true })` |
| `gateLeaves` planks and iron bands, `open` in radians | `gateLeaves(b, 4, 4.6, { open: 0.5 })` |
| **landmarks.ts** | |
| `genoeseTower` type of Galata Tower, 62.6 m | `genoeseTower(b)` |
| `isletTower` type of the Maiden's Tower with its quay | `isletTower(b)` |
| **aqueduct.ts** | |
| `valensAqueduct` two rows of arches, level crest over a valley | `valensAqueduct(b, { path, crest: 63 })` |
| **cistern.ts** | |
| `cistern` columns, vaults, mirrored water, hidden lamps | `cistern(b, { columns: [12, 8] })` |
| `cisternColumn`, `groinVault`, `medusaHead` | `cisternColumn(b, { h: 8, capital: 'corinthian' })` |
| **monuments.ts** | |
| `egyptianObelisk` Obelisk of Theodosius on its bronze cubes | `egyptianObelisk(b)` |
| `walledObelisk`, `serpentColumn` | `serpentColumn(b, { fence: true })` |
| `honorificColumn` `hooped` (Çemberlitaş), `granite`, `goths` | `honorificColumn(b, { kind: 'goths' })` |
| `monumentFence` low iron fence | `monumentFence(b, 4)` |
| **remains.ts** | |
| `foundations` excavated ground plan | `foundations(b, { w: 22, d: 14, apse: true })` |
| `ruinedHall`, `brokenColumn` | `brokenColumn(b, { fallen: true, l: 4 })` |
| **greenery.ts** | |
| `ivy`, `jointPlants`, `crestPlants`, `bush` | `ivy(b, { path, h: 9, amount: 0.5 })` |
| **arms.ts** | |
| `cannon` `bombard`, `carriage`, `field` | `cannon(b, { kind: 'bombard' })` |
| `cannonballs`, `gunPlatform` | `cannonballs(b, { stone: true, r: 0.33 })` |

Flags and flag poles: `flagPole`, `turkishFlag` in `kit/props/street/flags.ts`.

## How the masonry is made

`drawWall` cuts a face into courses and columns. Upright joints jump from course to course, every course tucks its foot 3 cm behind the head
of the one below, colour changes in larger areas (repairs), fallen facing lies back and shows the core, single blocks stand proud. Where the
facing has fallen the joints stay in line, because there the courses must meet exactly. Level 1 keeps the brick bands, level 2 is one quad per
24 m with one colour.

## Still water of the cistern

At LOD 0 the water is no surface at all: the hall is drawn a second time upside down below the water level, darker. So nothing may be drawn
between the water level and `2 * water - columnH - 3` under the hall: leave the terrain out there. `reflection: false` gives a dark glassy
surface over a brick floor instead.

## Cost (triangles at LOD 0 / 1 / 2)

| Part | LOD 0 | LOD 1 | LOD 2 | Build, CPU time at LOD 0 |
| --- | --- | --- | --- | --- |
| 150 m of `landWalls` with gardens | 141 000 | 10 000 | 2 600 | 0.8 s |
| 154 m of `valensAqueduct` | 25 000 | 6 400 | 1 600 | 0.3 s |
| `genoeseTower` | 45 000 | 7 500 | 500 | 0.9 s |
| `wallGate` | 28 000 | 2 000 | 360 | 0.4 s |
| `greatTower` | 12 000 | 3 100 | 730 | 0.1 s |
| `isletTower` | 18 000 | 2 000 | 380 | 0.1 s |

Build land walls in stretches of 100 to 200 m per model, so that the far ones drop to LOD 1; `moat: { gardens: false }` saves a third.

## Debugging

- The picture of everything: `npm run -s shot -- model dev/samples/fortress.ts --views front`; scenes with `--export landWalls | castle |
  galata | maiden | aqueduct | golden | cistern | gates | towers | monuments | walls | details`.
- Wall invisible or battlements on the wrong side: the path runs the wrong way round.
- `fortress.test.ts` builds every part at every level and holds the triangle limits.
