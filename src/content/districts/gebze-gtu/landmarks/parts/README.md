# gebze-gtu/landmarks/parts — a campus from a set of parts

A building is an outline of the map plus one function per side that dresses the wall.

```mermaid
flowchart LR
  F[front.ts<br/>drawing on a wall: u, y, d] --> D[dress.ts<br/>plain, punched, bays, fields, over]
  D --> B[body.ts<br/>outline, courts, storeys, parapet, collision]
  F --> E[entrance.ts<br/>doors, columns, names]
  S[skins.ts<br/>colours] --> D
  R[roof.ts<br/>solar field, lift house, plant, lantern] --> M[landmarks]
  B & E --> M
  H[hall.ts] & K[brick-block.ts] & C[carport.ts] & P[signpost.ts] & A[along.ts<br/>strips and kerbs] --> M
  N[panels.ts<br/>white panels, square windows] & O[portico.ts<br/>terracotta box, glass, porch, steps] & L[slabs.ts<br/>washed slabs in fields] & T[shelters.ts<br/>bus, bicycles, lamp, bare tree] --> M
```

```ts
const roof = body(b, {
  plan: rect(0, 0, 60, 40), courts: [rect(0, 0, 20, 12)], storeys: [3.7, 3.6, 3.6], wall: plain(WHITE),
  sides: { front: fields([5, plain(WHITE)], [0, bays({ wall: WHITE, every: 4, pier: 0.4 })], [5, plain(WHITE)]), back: punched({ wall: WHITE, size: [1.5, 1.7], sill: 1, every: 3 }) },
});
solar(b, 30, 12, { y: roof, z: -13 });
```

| File | Job |
| --- | --- |
| `front.ts` | `Front`: a stretch of wall as somebody in front of it sees it; `u` to the right, `y` up, `d` towards the viewer |
| `dress.ts` | facades: `plain`, `punched` (single windows), `bays` (glass between piers), `glaze` (one piece of glass with bars), `fields` (from left to right, 0 = share the rest), `over` (one on top of the other) |
| `body.ts` | `body` draws walls, parapet and roof over any outline and returns the height of the roof; `sides` by direction, `edges` by number |
| `entrance.ts`, `roof.ts` | doors, columns, letters, hedges; what stands on flat roofs |
| `hall.ts` | steel hall with open gables: the two aerospace halls |
| `brick-block.ts` | the two dark brick institutes and their screen of branches |
| `carport.ts`, `signpost.ts` | solar car parks, direction signs |
| `along.ts` | what runs along a line on the ground: `strip` of paving, `paintedKerb` in yellow and white, colours of pavers and cycle lanes |
| `panels.ts` | `panels`: dress of white panels with thin lines and square windows of four panes in pairs, brick under the lowest |
| `portico.ts` | entrance side of computer engineering: box of terracotta tiles with five framed windows, columns, glass wall, porch with the sign, steps |
| `slabs.ts` | `paving`: dark washed slabs in fields between light bands, `field` with a square inside a square |
| `shelters.ts` | `busShelter` with curved roof, `bikeShelter`, `campusLamp`, `bareTree` |
| `make-lanes.mjs` → `lanes.json` | lays the cycle ways of the map on the ground, terrain patches of the district included |

**Levels:** LOD 0 has real recesses and bars, LOD 1 flat glass on a closed wall, LOD 2 one strip of glass per storey. A dress decides by `f.b.lod`.
**Trap:** walls reach 1.2 m into the ground, so a model on a slope shows no gap; level the ground with `terrain` all the same.
`Front`, `dress` and `body` know nothing about the campus and would serve any modern building: candidates for a kit.
