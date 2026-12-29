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
| `reach.ts` | All distances: levels, how a change of level runs, thinning out. Shaders and lists use the same formulas |
| `instance.ts` | A plant in four numbers: x, y, z, and shape + turn + size + rank in one integer |
| `shapes.ts` | Models to quads in one integer texture; the shader reads corner n of shape s. Behind the corners every quad has a place of its own: its middle and its turn in a change |
| `plant-field.ts` | Which plants and blocks are drawn; seven meshes |
| `plant-pool.ts` | All plants in blocks on the graphics card. New blocks come by waves (`arrive`), card by card: their number in the lists is negative meanwhile, `PlantScene.coming` says how far they are |
| `plant-nodes.ts` | TSL that all plant shaders share: reading shapes and instances, the change of level, wind |
| `near-first.ts` | Sorts a list by distance, near plants first |
| `leaf-material.ts`, `picture-material.ts` | Leaves, pictures; the light through leaves is `LeafMaterial` of `kit/render/foliage.ts` |
| `lamp-shade.ts` | holds back the light of lamps that hang in the crowns: at night a leaf never gets more than a few lux, so it stays green |
| [`dev/`](dev/README.md) | Single plants on trial: how alike the levels are, whether anything opens between them |
| `grass.ts`, `ground-window.ts` | Tufts, clover and wild flowers that the vertex shader plants itself |

## How it works

- **One draw call per level, whatever the species.** All shapes have the same number of corners and lie in one texture; an instance only says which shape.
- **Levels** (12 m tree): leaves, from 18 to 30 m fewer leaves, from 82 to 100 m one picture that turns to the camera. Small plants change earlier, by `sizeFactor`, and every plant a little earlier or later than its neighbour, by `ownFactor`.
- **A change has no pattern of pixels.** Every card of the coarse level stands for a group of twigs of the fine one. In its turn it grows, and then its twigs shrink (`grown`, `left` in `reach.ts`): no place is ever empty and the sky never shows through. Neighbours have their turn at about the same time. Only trunks and boughs, which stand in the same place in both levels, share the pixels. The picture comes spot by spot, with dice that belong to the plant and not to the screen, before the leaves go.
- **Pictures** are taken from the coarse level, with the normal as the picture sees it (right, up): a crown keeps its light top and its dark underside. How much light a spot lets through is in the alpha of the normals.
- **Far leaves are soft.** Where a leaf is smaller than a pixel the coarse level reads a smaller size of the leaf picture (`SOFT`), otherwise the crown sparkles.
- **Wind.** Plants swing slowly (0.1 to 0.25 Hz), boughs against each other, leaves tremble only near the eye. A way shorter than about half a pixel is no movement one could see, it only switches hard edges on and off: `sway` leaves it out, so what stands far away stands still. In a storm the ways are longer and more of the city moves. Shadows only lean.
- **Rank.** Every plant has a fixed random rank. In a closed wood the high ranks shrink away with distance and the others grow wider. Ranks above 0.6 exist only in near tiles.
- **Coverage.** The masks keep their share of solid pixels in every mip when they are cut at `LEAF_CUT`, so crowns neither thin out nor swell far away and no shader corrects it.
- **Overdraw.** Twigs are cut to their outline, and the lists run from near to far in rings: what stands behind a crown fails the depth test.
- **Light.** Normals follow the crown, not the card. Leaves look for shadows a part of the crown radius nearer to the sun, so the lit side is not speckled by its own twigs, and they glow when one looks against the sun.
- **Paving.** The class raster says what covers most of a square metre, so asphalt reaches into cells that it calls grass. `pavedCells` of `kit/world` marks every cell that the crisp polygons of the streets touch. Nothing planted stands there, a bush keeps its whole crown away from it, tufts end before it. Strips between two carriageways (`slivers`) stay bare. Mapped trees stay where the map has them. `city.test.ts` counts it on the real map: `OWI_EVERY=1` for all tiles.
- **Inside a crown** (climbing, chase camera) its twigs make room, otherwise they hang in the air as shreds.
- **Grass.** One card per tuft with one of four pictures. Patches near the feet are drawn up to four times with other tufts, farther out once (`grassShare`) and wider. How bright, dry or trodden a place is comes from the terrain and is packed into the window, so straw stands on straw and no tuft on bare soil.
- **Shadows.** Level 1 throws the shadow, from 32 to 42 m the picture of the tree turned to the sun takes over, card by card like everything else. Both meshes are in the scene all the time; in the picture their corners fall into one point.
- **Clear zones** of districts with `trees` or `buildings` keep planted trees away; mapped trees are removed by `openTile`.
- **Planting is fixed in the world**: the same place gives the same plant in every session and across tile borders.

## Debugging

F3 → Vegetation: plants and blocks in the pool, what is drawn per level, draw calls and triangles, time for the lists.
`no room for …` means the pool is full (`PlantPool` in `index.ts`: 64 blocks per layer).
Without the surface textures the pictures are taken from plain cards: they wait for `surfaceArrays().ready`.
Crowns full of holes on a real card but not here: somebody takes a slope (`dFdx`, `fwidth`) behind an `and`. The card skips what cannot change the answer, then the neighbours of a pixel have no value and the slope is nonsense. Take it before, with `toVar()` (issue #74; software never shows it).
A tree on a road: mapped trees are allowed there; anything else is a fault, see `city.test.ts`.
