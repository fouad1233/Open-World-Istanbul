# kit/render

Turns `ModelData` into three.js objects. There is **one** material per render class.

```mermaid
flowchart LR
  D[ModelData] --> M[model-mesh.ts<br/>createModel, ModelAsset] --> O[(Group)]
  G[globals.ts<br/>time, night, wetness, snow, sun, wind] --> W[weather.ts<br/>wet, puddles, snow] & L[glow.ts<br/>lit windows, lamps]
  T[material-table.ts<br/>constants per vertex] --> C[materials.ts, foliage.ts<br/>classMaterial]
  F[(public/textures)] --> K[surface-worker.ts<br/>decode] --> A[surface-textures.ts<br/>two texture arrays] --> C
  W & L --> C --> M
  S[signs.ts<br/>text → texture] --> M
  ENV[environment module] -->|writes every frame| G
```

| Class | Used for |
| --- | --- |
| `solid` | walls, stone, metal, ground |
| `glass` | transparent glass |
| `paint` | vehicle paint with clear coat and flakes: the colour comes from the object (`setPaint`) |
| `foliage` | two-sided leaves; height channel = opacity mask, sways in `globals.wind` |
| `sign` | surfaces with text |

Modules usually go through the `models` service instead of using this directly.

## Writing your own shader

```ts
const s = sampleSurface(int(textureLayer('asphalt')), uvInMetres.div(4));   // colour (mean 1, multiply by a tint), roughness factor, normal, ao, height
const w = weather({ color: tint.mul(s.color), roughness: s.roughness.mul(0.92), metalness: float(0), normal: s.normal }, { height: s.height, open: float(1) });
material.colorNode = w.color; material.roughnessNode = w.roughness; material.normalNode = normalMap(w.normal.mul(0.5).add(0.5));
```

`weather` gives your surface the same rain, puddles and snow as the rest of the city; `w.snow` (0..1) tells where markings and glow are covered.
Night and wind come from `globals`.

## Loading

The first use of a material starts the download. Until `surfaceArrays().ready` resolves every layer is white and flat, afterwards the same
materials show the textures; nothing has to be rebuilt. Loading screens and screenshots wait for `ready`. `setSurfaceResolution(256)` before
the first material halves the resolution for weak devices.

**Debugging:** `npm run -s shot -- model dev/samples/materials.ts` shows every material with its name; `--query "wet=1"` and `--query "snow=1"` change the weather.
