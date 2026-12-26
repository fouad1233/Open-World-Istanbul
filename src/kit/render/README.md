# kit/render

Turns `ModelData` into three.js objects. There is **one** material per render class.

```mermaid
flowchart LR
  D[ModelData] --> M[model-mesh.ts<br/>createModel, ModelAsset] --> O[(Group)]
  G[globals.ts<br/>time, night, wetness, snow, sun, wind] --> W[weather.ts<br/>wet, puddles, snow] & L[glow.ts<br/>lit windows, lamps]
  T[material-table.ts<br/>constants per vertex] --> C[materials.ts, foliage.ts<br/>classMaterial]
  F[(public/textures)] --> K[surface-worker.ts, up to four<br/>surface-pixels.ts: decode, levels<br/>block-encoder.ts: BC7 or ASTC] --> A[surface-textures.ts<br/>two texture arrays] --> C
  K <--> CS[(browser cache)]
  W & L --> C --> M
  B[blocks.ts<br/>one large mesh in squares] --> O
  X[sign-atlas.ts<br/>distance-field.ts, shelf-packer.ts<br/>all texts of the city in one texture] --> Y[sign-material.ts<br/>signGeometry] --> C & M
  ENV[environment module] -->|writes every frame| G
```

| Class | Used for |
| --- | --- |
| `solid` | walls, stone, metal, ground |
| `glass` | transparent glass |
| `paint` | vehicle paint with clear coat and flakes: the colour comes from the object (`setPaint`) |
| `foliage` | two-sided leaves; height channel = opacity mask, sways in `globals.wind` |
| `sign` | all texts: `new Mesh(signGeometry(signs), classMaterial('sign'))`, one draw call for any number of signs |

Modules usually go through the `models` service instead of using this directly.

## Writing your own shader

```ts
const s = sampleSurface(int(textureLayer('asphalt')), uvInMetres.div(4));   // colour (mean 1, multiply by a tint), roughness factor, normal, ao, height
const w = weather({ color: tint.mul(s.color), roughness: s.roughness.mul(0.92), metalness: float(0), normal: s.normal }, { height: s.height, open: float(1) });
material.colorNode = w.color; material.roughnessNode = w.roughness; material.normalNode = normalMap(w.normal.mul(0.5).add(0.5));
```

`weather` gives your surface the same rain, puddles and snow as the rest of the city; `w.snow` (0..1) tells where markings and glow are covered.
Night and wind come from `globals`.

## Signs

A text is painted once as a distance field (56 px per line, sharp from any distance) and shared by every sign that carries it; colours, light
box and neon belong to the sign. `signGeometry` takes the signs of one model or of a whole street and gives its texts back to the atlas when the
geometry is disposed. `signAtlas().stats` tells how full it is. `signs.ts` (`signMaterial`, one texture per sign) is the older way.

## Lit windows

At night every pane of `window` and `curtain-wall` is lit or dark by itself. `glowSeeds` (kit/materials) numbers the panes of a mesh in the
fraction of its `material` attribute; `meshGeometry` calls it. A module that builds its own buffers calls it once in its worker, otherwise
panes that were cut into several triangles may light up in halves.

## Loading

The first use of a material starts the download. Until `surfaceArrays().ready` resolves every layer is white and flat, afterwards the same
materials show the textures; nothing has to be rebuilt. Loading screens and screenshots wait for `ready`.

`setSurfaceResolution(1024 | 512, renderer)` before the first material decides what is loaded and how it is packed:

| | File | On the card | A texel |
| --- | --- | --- | --- |
| computer | 1024 px for `SHARP_LAYERS`, 512 px for the rest, 14 MB | 1024 px BC7, 159 MB | 1 byte |
| phone, preset low | 512 px, 5 MB | 512 px BC7 or ASTC 4 x 4, 40 MB | 1 byte |
| card without both formats | 512 px, 5 MB | 256 px RGBA8, 40 MB | 4 bytes |

Packing costs about 1.2 µs per block of 16 texels, 11 s of processor time for the large set and 3 s for the small one, shared by up to four
workers. The result stays in the browser cache under `SURFACE_VERSION`, which `tools/textures/build.py` renews with every change of a file.
A block is one line through its colours; in the detail array red (normal x) gets a line of its own where that is closer to the original.

**Reads are what a surface costs.** `sampleSurface` reads colour and detail once each, and only what you use of it. Where two layers meet,
choose one per pixel and hand over `slopes` instead of reading and mixing both.

**Debugging:** `npm run -s shot -- model dev/samples/materials.ts` shows every material with its name; `--query "wet=1"` and `--query "snow=1"` change the weather.
