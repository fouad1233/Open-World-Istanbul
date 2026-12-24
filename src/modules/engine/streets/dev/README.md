# streets/dev — look at single tiles

A small page that builds the streets of one near tile and draws them with the four materials of the module, without the game. It starts in
seconds, so it is the quick way to judge looks. The ground under the streets is only the class raster in flat colours: how grass, sand and gravel
grow over their edges can be seen in the game only.

```mermaid
flowchart LR
  F[tiles/*.owt<br/>fixed copies of near tiles] --> D[decodeTile] --> B["buildStreets (../build)"] --> S[scene: ground, marks, solid, screens]
  D --> R[terrain grid + class raster colours] --> S
  Q["?views=..."] --> C[one camera per view] --> S --> P[one contact sheet]
  P --> W[window.__shot.done]
```

| File | Job |
| --- | --- |
| `view.html`, `view.ts` | the page: reads the query, renders every view into one sheet |
| `tiles/` | a handful of city tiles, gzipped. They are not updated with the map: copy a fresh one from `public/worlds/istanbul/tiles/` when its data matters |

```bash
npm run -s shot -- page src/modules/engine/streets/dev/view.html --query "views=1_-4:147,159,65,2.2,-8;1_-4:170,150,240,8,-30&cols=2"
```

| Parameter | Meaning |
| --- | --- |
| `views` | `tile:x,z,heading,height,pitch[,absolute]` separated by `;`. x, z are metres inside the tile, heading is clockwise from north, height is above the terrain (above sea level when `absolute` is 1) |
| `w`, `h`, `cols` | size of one view and views per row (640, 400, 2) |
| `wet` | wetness of the paving, 0..1 |
| `hide` | meshes to leave out, for example `marks,screens` |

**Debugging:** the label in each view is `tile:x,z,heading,height`, ready to be pasted into `views`. A world position (atlas: `npm run -s atlas -- ground <lat,lon>`)
minus `512 · tile` gives x and z.
