# vegetation — trees, bushes, flowers and grass

Draws the trees of the map and plants what the map only knows as "park", "forest", "garden", "cemetery", "scrub" or "yard".
The models are in [`kit/plants`](../../../kit/plants/README.md).

```mermaid
flowchart TB
  subgraph worker
    SH["jobs/shapes.ts + shapes.ts<br/>all plants as numbered corners"]
    TI["jobs/tile.ts + scatter.ts<br/>what grows where"] --> IN[instance.ts<br/>blocks of 64 plants]
    FA["jobs/far.ts + far-woods.ts<br/>woods of the whole city"] --> IN
  end
  W[world: addLayer near, mid] --> PL[planting.ts<br/>one bed per tile and ring] --> TI
  IN --> PO[plant-pool.ts<br/>texture array, 1 row = 1 block]
  SH --> SC[plant-nodes.ts<br/>PlantScene, shared TSL]
  SC --> AT[picture-atlas.ts<br/>24 pictures of every plant, once] --> PM[picture-material.ts]
  SC --> LM[leaf-material.ts]
  LS[lamp-shade.ts<br/>lamps in the crowns] --> LM
  PO --> PF[plant-field.ts<br/>lists when the camera moves] --> LM & PM
  PO --> TR[trunks.ts<br/>colliders near the player]
  TI -->|paved cells| GW[ground-window.ts<br/>128 m of ground round the camera] --> GR[grass.ts]
  TE[service terrain: meadow] -->|brightness, straw, soil| GW
```

| File | Job |
| --- | --- |
| `scatter.ts` | **Change here what grows where**: `GROWTH` = species and bushes per ground class, `COVER`, mapped trees, tulip beds along park paths. No crown grows into a bridge: beside one a tree is smaller, below a low one there is none (`reachesDeck`; it knows the bridges of its own tile only) |
| `far-woods.ts` | One stand-in per 28 m of wood for everything outside the loaded tiles |
| `reach.ts` | All distances: levels, blending, thinning out. Shaders and lists use the same formulas |
| `instance.ts` | A plant in four numbers: x, y, z, and shape + turn + size + rank in one integer |
| `shapes.ts` | Models to quads in one integer texture; the shader reads corner n of shape s |
| `plant-field.ts` | Which plants and blocks are drawn; seven meshes |
| `plant-pool.ts` | All plants in blocks on the graphics card. New blocks fade in by waves (`arrive`): their number in the lists is negative meanwhile, `PlantScene.coming` says how far they are |
| `near-first.ts` | Sorts a list by distance, near plants first |
| `leaf-material.ts`, `picture-material.ts` | Leaves, pictures; the light through leaves is `LeafMaterial` of `kit/render/foliage.ts` |
| `lamp-shade.ts` | holds back the light of lamps that hang in the crowns: at night a leaf never gets more than a few lux, so it stays green |
| `grass.ts`, `ground-window.ts` | Tufts, clover and wild flowers that the vertex shader plants itself |

## How it works

- **One draw call per level, whatever the species.** All shapes have the same number of corners and lie in one texture; an instance only says which shape.
- **Levels** (12 m tree): leaves to 28 m, fewer leaves to 100 m, then one picture that turns to the camera. Small plants change earlier, by `sizeFactor`. Two levels share the pixels by a noise while they change, so nothing pops.
- **Rank.** Every plant has a fixed random rank. In a closed wood the high ranks shrink away with distance and the others grow wider. Ranks above 0.6 exist only in near tiles.
- **Coverage.** The masks keep their share of solid pixels in every mip when they are cut at `LEAF_CUT`, so crowns neither thin out nor swell far away and no shader corrects it.
- **Overdraw.** Twigs are cut to their outline, and the lists run from near to far in rings: what stands behind a crown fails the depth test.
- **Light.** Normals follow the crown, not the card. Leaves look for shadows a part of the crown radius nearer to the sun, so the lit side is not speckled by its own twigs, and they glow when one looks against the sun.
- **Paving.** The class raster says what covers most of a square metre, so asphalt reaches into cells that it calls grass. `pavedCells` of `kit/world` marks every cell that the crisp polygons of the streets touch. Nothing planted stands there, a bush keeps its whole crown away from it, tufts end before it. Strips between two carriageways (`slivers`) stay bare. Mapped trees stay where the map has them. `city.test.ts` counts it on the real map: `OWI_EVERY=1` for all tiles.
- **Inside a crown** (climbing, chase camera) its twigs make room, otherwise they hang in the air as shreds.
- **Grass.** One card per tuft with one of four pictures. Patches near the feet are drawn up to four times with other tufts, farther out once (`grassShare`) and wider. How bright, dry or trodden a place is comes from the terrain and is packed into the window, so straw stands on straw and no tuft on bare soil.
- **Shadows.** Up to 42 m level 1 throws the shadow, beyond that the picture of the tree turned to the sun. Both meshes are in the scene all the time; in the picture their corners fall into one point.
- **Clear zones** of districts with `trees` or `buildings` keep planted trees away; mapped trees are removed by `openTile`.
- **Planting is fixed in the world**: the same place gives the same plant in every session and across tile borders.

## Debugging

F3 → Vegetation: plants and blocks in the pool, what is drawn per level, draw calls and triangles, time for the lists.
`no room for …` means the pool is full (`PlantPool` in `index.ts`: 64 blocks per layer).
Without the surface textures the pictures are taken from plain cards: they wait for `surfaceArrays().ready`.
A tree on a road: mapped trees are allowed there; anything else is a fault, see `city.test.ts`.
