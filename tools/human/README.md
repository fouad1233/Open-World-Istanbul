# tools/human

Compiles the people of the game: `python build.py` reads the MakeHuman core assets (CC0) and writes `public/characters`.
Nothing here runs in the browser; the runtime half is [`src/kit/person`](../../src/kit/person/README.md).

```mermaid
flowchart LR
  A[(MakeHuman data<br/>3dobjs, targets, rigs)] --> M[mh.py]
  M --> S[shapes.py<br/>18 bodies, 26 bones, weights]
  S --> D[garments/base.py<br/>reference dummy]
  D --> G[garments/*<br/>clothes, hair, hats, shoes]
  C[cloth.py<br/>cloth solver] --> G
  P[piece.py<br/>working mesh] --> G
  S --> K[skin.py<br/>head, hands, eyes]
  G --> B[bake.py<br/>levels, 18 shapes, textures]
  K --> B
  B --> O[pack.py<br/>public/characters]
```

| File | Job |
| --- | --- |
| `mh.py` | Reads the source files: base mesh, morph targets, rigs |
| `shapes.py` | 18 corner bodies (sex x age x weight) in one bind pose, joints, skin weights |
| `mesh.py` | Triangle mesh operations: subdivide, clip, loops, smooth |
| `raster.py` | Small software rasteriser: clay previews and texture bakes |
| `cloth.py` | Position based cloth against the distance field of the body |
| `piece.py` | `Piece`, the mesh of one garment while it is modelled, and `Cage`, which carries it to every body |
| `garments/` | The clothes, haircuts, hats, shoes and props |

Source folder: `OWI_HUMAN_SOURCE` (the `data` folder of the MakeHuman core assets), cache: `OWI_HUMAN_CACHE`.
Only `data/3dobjs`, `data/targets`, `data/rigs` are read. The program code of MakeHuman is not used.
