# environment / light

```mermaid
flowchart LR
  SL[sky/sky-light.ts] --> SU[sun-light.ts<br/>one DirectionalLight] --> CA[cascades.ts<br/>SunShadow node]
  CM[cascade-math.ts<br/>slices, spheres] --> CA
  CL[sky/clouds.ts<br/>cloud shadows] --> SU
  SL --> HA[harmonics.ts<br/>9 colours] --> RE[reflections.ts<br/>scene.environmentNode]
  DO[sky/dome.ts] --> RE
  CA --> M[materials]
  RE --> M
```

| File | Job |
| --- | --- |
| `sun-light.ts` | sun or moon; the colour is multiplied by the cloud shadow at each point |
| `cascades.ts` | several shadow maps, sharp near and coarse far; far ones are redrawn less often |
| `cascade-math.ts` | how the view is sliced; spheres keep their size when the camera turns, so edges stand still |
| `harmonics.ts` | light from all sides on matt surfaces as nine colours |
| `reflections.ts` | matt light from the nine colours, shiny surfaces from a 128² cube of sky, clouds and an invented skyline |

Shadows do not crawl because maps move in whole texels, slices are spheres, and the light turns in steps of 0.13°. Quality comes from `quality.shadowCascades`, `shadowMapSize`, `shadowDistance`.
