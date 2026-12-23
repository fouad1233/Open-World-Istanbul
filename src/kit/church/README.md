# kit/church — churches, synagogues and the schools of the old communities

Pure drawing functions `(b, options)`. Every function handles the three levels of detail itself, adds its collision boxes and anchors,
glows at night through `window` and `stained-glass`, and faces −Z (the door side).

```mermaid
flowchart LR
  shapes[shapes<br/>arches, faces, barrel roofs] --> windows[windows<br/>arched, rose, doors]
  details[details<br/>crosses, gates, walls, graves]
  windows & details --> towers[towers<br/>bell towers, gable front]
  windows --> byzantine[byzantine<br/>drums, apses, churches]
  windows --> basilica[basilica<br/>Hagia Sophia type]
  towers --> stephen[stephen<br/>iron church] & churches[churches<br/>Gothic, neo-Byzantine] & parish[parish<br/>behind walls]
  byzantine --> parish
  details & windows --> synagogue & schools
  ottoman[kit/ottoman<br/>domes, minarets, arch curves] --> byzantine & basilica
```

```ts
import * as church from '@kit/church/index.ts';
church.byzantineChurch(b, church.BYZANTINE_CHURCHES.chora);
```

## One line per function

| Function | Example |
| --- | --- |
| **basilica.ts** `greatBasilica` dome 31 m, half domes, buttresses, four minarets; origin under the dome, about 83 x 101 m, 62 m high | `greatBasilica(b, { minarets: 4 })` |
| **byzantine.ts** | |
| `byzantineChurch` presets `BYZANTINE_CHURCHES`: chora, pammakaristos, zeyrek, littleHagiaSophia | `byzantineChurch(b, { width: 14, depth: 14, chapel: -1 })` |
| `byzantineDrum` drum with scalloped eaves and dome | `byzantineDrum(b, { r: 3.5, h: 3.2, roof: 'tile' })` |
| `byzantineApse` back on z = 0, projects to −Z | `byzantineApse(b, { r: 3, h: 8 })` |
| `bandedBlock` brick with stone courses | `bandedBlock(b, 8, 6, 5)` |
| `blindNiche` | `blindNiche(b, 2, 3, 0, 0.3)` |
| **stephen.ts** `ironChurch` St Stephen of the Bulgarians, 40 m tower | `ironChurch(b)` |
| `ironBellTower` | `ironBellTower(b, { h: 18 })` |
| **churches.ts** `gothicChurch` St Anthony type | `gothicChurch(b, { width: 24, depth: 40 })` |
| `courtGate` apartment block with arched passage to a court | `courtGate(b, { width: 30 })` |
| `neoByzantineChurch` Hagia Triada type | `neoByzantineChurch(b)` |
| `chapelFront` | `chapelFront(b, { w: 7 })` |
| **parish.ts** `walledChurch` wall, gate, court, church, tower, graves | `walledChurch(b, { width: 30, depth: 36, community: 'armenian' })` |
| `parishChurch` | `parishChurch(b, { width: 12, depth: 20 })` |
| **synagogue.ts** `synagogueFront` street front on z = 0: `modern`, `old`, `ornate` | `synagogueFront(b, { style: 'ornate' })` |
| `synagogue` front and hall | `synagogue(b, { w: 14, depth: 18 })` |
| **schools.ts** `redBrickSchool` Greek college of Fener | `redBrickSchool(b)` |
| `stoneCollege` Robert College type | `stoneCollege(b, { width: 38 })` |
| `towerSchool` Haydarpaşa type with clock towers | `towerSchool(b, { width: 80 })` |
| `monumentalGate` Galatasaray type | `monumentalGate(b, { open: true })` |
| `timberInstitution` Büyükada orphanage; `decay` breaks windows | `timberInstitution(b, { decay: 0.4 })` |
| `communitySchool` school or hospital with emblem | `communitySchool(b, { emblem: 'star' })` |
| **towers.ts** `bellTower` caps `lantern spire cone onion flat` | `bellTower(b, { h: 18, cap: 'cone' })` |
| `towerCap`, `gableFront` | `gableFront(b, { w: 10, h: 8 })` |
| **windows.ts** `archWindow`, `windowSet` (instanced) | `archWindow(b, { w: 1.2, h: 2.8 }, 0, 1)` |
| `stainedGlass` leaded panes in jewel colours, glows at night | `stainedGlass(b, 1.2, 3)` |
| `archDoor`, `roseWindow` | `roseWindow(b, 1.6, {}, 0, 8)` |
| **details.ts** `cross` `latin orthodox armenian trefoil` | `cross(b, 2, { style: 'armenian' })` |
| `precinctWall`, `ironGate`, `bell` | `precinctWall(b, { length: 24, open: true })` |
| `cemetery`, `marbleGrave` | `cemetery(b, { width: 10, depth: 12 })` |
| `starOfDavid`, `tablets` | `starOfDavid(b, 1, 0, 4)` |
| **shapes.ts** `SURF` colours, `archFrame`, `barrelRoof`, `pediment`, `faces` | `barrelRoof(b, 6, 12, 2, SURF.lead, SURF.brick)` |

## Debugging

- See everything: `npm run -s shot -- model dev/samples/church.ts --views front-left --draft`; one building with `--export hagiaSophia|chora|stStephen|stAnthony|hagiaTriada|fenerSchool|orphanage|…`.
- Wall faces are drawn looking to −Z of their frame; a polygon on such a face runs clockwise in x, y.
- `faces(b, w, d, fn)` turns the frame to each side of a block. Inside its callback never go back to `b.at` with outer coordinates.
- `church.test.ts` runs `checkModel` over every part at all levels of detail.
