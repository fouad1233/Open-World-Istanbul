# kit/render

Turns `ModelData` into three.js objects. There is **one** material per render class.

```mermaid
flowchart LR
  D[ModelData] --> M[model-mesh.ts<br/>createModel, ModelAsset] --> O[(Group)]
  G[globals.ts<br/>time, night, wetness, snow, sun, wind] --> C[materials.ts<br/>classMaterial]
  A[surface-textures.ts<br/>shared texture arrays] --> C
  C --> M
  S[signs.ts<br/>text → texture] --> M
  ENV[environment module] -->|writes every frame| G
```

| Class | Used for |
| --- | --- |
| `solid` | walls, stone, metal |
| `glass` | transparent glass |
| `paint` | vehicle paint: the colour comes from the object (`setPaint`) |
| `foliage` | two-sided leaves |
| `sign` | surfaces with text |

Modules usually go through the `models` service instead of using this directly. If you write your own shader, read the variables in `globals`: night and rain then work by themselves.
