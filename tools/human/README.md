# tools/human

Compiles the people of the game: `python build.py` reads the MakeHuman core assets (CC0) and writes `public/characters`.
Nothing here runs in the browser; the runtime half is [`src/kit/person`](../../src/kit/person/README.md).

```mermaid
flowchart LR
  A[(MakeHuman data<br/>3dobjs, targets, rigs)] --> M[mh.py]
  M --> S[shapes.py<br/>18 bodies, 26 bones, weights]
  S --> D[garments/*<br/>clothes, hair, hats, shoes<br/>on a reference dummy]
  D --> F[fit.py<br/>onto all 18 bodies]
  S --> K[skin.py<br/>head, eyes, hands, limbs]
  A --> X[morphs.py<br/>38 axes of the face]
  X --> K
  F --> L[levels.py<br/>3 levels, weights, uv]
  K --> L
  L --> B[bake.py + paint.py<br/>folds, seams, buttons]
  K --> C[face.py<br/>brows, lips, beard, wrinkles]
  L --> ST[stack.py<br/>what is worn over what]
  B & C & L & ST --> O[pack.py]
  O --> P[(public/characters)]
  D & K --> HE[hero.py<br/>the player: one fine level, hair of cards] --> P
  PH[(CC0 photographs<br/>of skin, brows, iris)] --> PO[portrait.py<br/>head and hands of the player] --> P
  HE -->|unwrapping| PO
  FA[fabric.py<br/>threads, leather, pores] --> P
  P --> SE[settle.ts<br/>outfits on moving bodies]
  SE --> P
  P --> SM[seams.py<br/>no black slits] --> P
```

| File | Job |
| --- | --- |
| `build.py` | Command line: which parts, cache, pack |
| `mh.py` | Reads the source files: base mesh, morph targets, rigs |
| `shapes.py` | 18 corner bodies (sex x age x weight) in one bind pose, joints, skin weights |
| `mesh.py`, `raster.py` | Triangle mesh operations; small software rasteriser for clay previews and bakes |
| `cloth.py` | Position based cloth against the distance field of the body |
| `piece.py` | `Piece`, the mesh of one garment while it is modelled |
| `garments/` | The clothes, haircuts, hats, shoes and props |
| `fit.py` | `Cage` carries a garment to every body and pushes it out of the skin |
| `skin.py` | Head, mouth, eyes, arms, hands and legs with exact positions per body |
| `morphs.py` | Axes that make faces different, each -1..1 |
| `levels.py` | Simplifies to three levels that share vertices, unwraps, transfers weights |
| `occlusion.py` | Sky visibility per vertex: shade under collars, arms, chins |
| `bake.py`, `paint.py` | Relief of the detailed mesh as a texture tile; stitches, plackets, buttons, zips, stripes |
| `face.py` | Young face, old face and their masks |
| `stack.py` | For every pair of layers: hidden triangles and how far the inner one gives way, cached per pair |
| `settle.ts` | After packing: moves every pair of layers through the poses a player sees, pulls the lower one in, leaves out what nobody sees |
| `hero.py` | The fine level of the player: same pieces, four times the triangles, a picture of 1024 texels per garment. Writes `hero.bin.gz` and `hero-<part>.webp`; run it again after `build.py --pack`, the bodies of both files must agree |
| `portrait.py` | `hero-skin.webp`: head and hands of the player from photographed skins, with stubble, faded hair, brows, oil, thin places and the iris. Run it after `hero.py --only head,hands` |
| `garments/strands.py` | Hair of the player in layers of cards: closed layer, visible hair, single locks, hairline, clipped sides |
| `fabric.py` | `fabric.webp`: close-up tiles of cloth, leather and skin from ambientCG scans (CC0) and drawn weaves |
| `seams.py` | After `settle.ts`: closes small holes of the coarse levels and calms triangles that reach across a seam of the texture |
| `parts.py` | Table of all parts: triangles per level, tile size, fit |
| `pack.py` | The file format; `src/kit/person/asset.ts` reads it |

```bash
python -m venv ~/.venv-human && ~/.venv-human/bin/pip install -r requirements.txt
python build.py --list                 # names of all parts
python build.py --model suit --no-pack # model and finish one part again (about 1 minute)
python build.py --pack                 # write public/characters from the cache
python hero.py --only jacket,short     # make parts of the player again and pack (about 10 s per part)
python portrait.py <folder>            # unpacked packs skins02 and makehuman_system_assets of static.makehumancommunity.org (skins/, eyebrows/, eyes/)
python fabric.py <folder>              # unpacked ambientCG materials Fabric019, Leather026
cd ../.. && node --experimental-strip-types tools/human/settle.ts   # always after --pack, once, about 8 minutes; --only jacket,coat for some outer clothes
cd tools/human && python seams.py      # then this, once
```

Source folder: `OWI_HUMAN_SOURCE` (the `data` folder of the MakeHuman core assets), cache: `OWI_HUMAN_CACHE`.
Only `data/3dobjs`, `data/targets`, `data/rigs` are read. The program code of MakeHuman is not used.
Modelling is cached per part, so a change to the shared code needs `--model` for the parts that shall see it.
Check the triangles of a part after a change (`build.py` prints them): copies of a vertex at one place cannot be simplified. They once ate three quarters of the jacket, and its big flat shoulders cut into the shirt.

How clothes hang, learned from pictures:

- **Headscarf** (`hair.py`): narrower than the shoulders and bound to head, neck and chest only; wide and bound to the arms it stood there like a plate. It lies on a sweater or a robe and goes *below* coat, jacket and suit (`UNDER` in `stack.py`, `over` in `src/kit/person/outfit.ts`).
- **Skirts** (`hang` in `bottoms.py`): below the knee on the shins, or the hem folds up when somebody sits. The lower edge is a single layer: a folded hem along pleats comes out in shreds.
- **Legs below skirts and trousers below a robe** end 9 cm above the hem (`TENTS` in `stack.py`).
- **Tie**: the shirt gives way 7 mm behind it. `settle.ts` must not touch it: the silk sank into the shirt.
- **Legs and scarf** are left alone by `settle.ts`: pulled in for every pose they became sticks and shreds.
- `stack.py` compares file dates: after a change that concerns few pairs, `touch` the others in `$OWI_HUMAN_CACHE/cover` and delete only those, or all 120 are made again (10 minutes).
- Wavy bands on light cloth were the shadow map of a test page (3 cm per texel), not cloth: look with `debug=relief` first.
