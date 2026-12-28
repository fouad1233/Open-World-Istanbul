# terrain — the ground everywhere

Draws the ground of all loaded tiles, the whole city beyond them, and gives near tiles their collision surface.
Everything is instanced: four draw calls, whatever the view distance.

```mermaid
flowchart TB
  subgraph worker
    T["jobs/tile.ts<br/>paint.ts: normals, 2 m colours"]
    F["jobs/far.ts<br/>far-surface.ts + noise-image.ts"]
  end
  W[world: addLayer] -->|near, mid| T --> P[tile-pool.ts<br/>texture arrays, one layer per tile]
  W -->|near| C[heightfield collider<br/>only with physics]
  W -->|no tile, but land| EG[edge-ground.ts<br/>coarse collider]
  ED["@kit/waterfront/edge.ts<br/>exact edge of the sea"] --> SH[shore.ts] --> T
  SH -->|jobs/shore.ts: cells at the wall as triangles| C
  E[world:tile] --> TG[tile-ground.ts<br/>which tile, which grid, frustum]
  E --> FG[far-ground.ts<br/>cuts loaded tiles out]
  P --> TM[tile-materials.ts<br/>near: two classes per pixel<br/>mid: colour picture] --> TG
  F --> FM[far-material.ts] --> FG
  FP[far-patches.ts<br/>quadtree] --> FG
  GS[ground-shading.ts<br/>variation, rain, snow, sea bed] --> TM & FM
  WV[waves.ts<br/>where the noise is read] --> GS & ME[meadow.ts<br/>service for the vegetation]
  GL[ground-look.ts<br/>colour, material, edges per class] --> T & F & GS
  G[grid-geometry.ts<br/>flat grid + skirt] --> TG & FG
```

| File | Job |
| --- | --- |
| `shore.ts` | Quays: which nodes move onto the coastline, and the ground for bodies there |
| `ground-look.ts` | How every ground class looks: change colours, softness of edges and patchiness **here** |
| `ground-shading.ts` | TSL shared by all three materials, so near, mid and far ground match where they meet |
| `waves.ts`, `meadow.ts` | Straw, soil and brightness: numbers for shader and processor, and the service `terrain` that tells them to what grows there |
| `tile-materials.ts`, `far-material.ts` | The three materials |
| `tile-pool.ts`, `slots.ts`, `textures.ts` | GPU memory; a tile that is mid and near at the same time is stored once |
| `tile-ground.ts` | Lists the visible tiles every frame: near 4 m squares, mid 8 m, beyond 1.1 km 16 m |
| `far-ground.ts`, `far-patches.ts`, `far-surface.ts` | The city on the horizon and 12 km of plain land and sea around the map |
| `edge-ground.ts` | Past the last street the map has no tiles: here the coarse land carries whoever walks or drives on, so nobody falls out of the world |
| `grid-geometry.ts` | One flat grid for all tiles; the vertex shader looks the height up |

## How it works

- **Same surface everywhere.** The near grid has exactly the triangles of `gridIndices`, so wheels, feet, `groundHeight` and the picture agree.
- **Quays.** Beside every height stand three packed bytes: metres sideways (x, z) and metres up for the coarse squares. At a quay one row of near nodes moves to the top of the wall and the next one to its foot, both exactly on the coastline, with no extra triangle or texture read. The wall itself is drawn by `streets`. Districts with their own ground keep it (`yieldTo` in `edge.ts`).
- **No gaps.** A tile and its piece of the far city are exchanged in the frame of `world:tile`. Skirts hide the cracks between grids with different squares.
- **No visible change.** Between half and 85 % of the near radius the near ground turns into the plain look of the middle ring, and between half and 90 % of the middle radius that one takes the averaged picture of the far city. When a tile changes its ring both sides look the same already. The near material is close to the limit of 16 textures per shader (shadow maps and mirrors count): it reads the normals at its corners and the looks from uniforms. Put no texture into it.
- **Strips between two carriageways** that the map calls grass are painted as asphalt (`slivers` of `kit/world`).
- **Edges.** The shader reads the four nearest cells of the 1 m raster. Between two kinds of growth a noise shifts the reading position and the higher texture wins; along pavement the edge follows the raster.
- **Far coast.** Within 64 m of the sea the height of a far node is its distance to the coast in the 8 m raster, so squares of any size cut the water where the shore really is. Water narrower than that is lost in the far city.
- **Distance.** Surface textures fade into the 2 m colour picture as soon as a pixel covers more than half a metre.
- **Weather** comes from `globals.wetness` and `globals.snow`: soil darkens, pavement shines, puddles stand on flat pavement, snow lies on flat ground first.
- **Sea.** Below y = 0 the ground turns dark and green; the `water` module draws the surface.

## Debugging

F3 → World: `terrain pool` (used / available layers for all tiles, for near tiles) and `far patches`.
A tile that stays coarse although it is loaded means the pool is full: see `poolSize` in `index.ts`.
`npm run -s shot -- game --at 41.0369,28.9851 --only render,world,terrain` draws the ground alone.
