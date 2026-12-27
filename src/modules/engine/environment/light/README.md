# environment / light

```mermaid
flowchart LR
  SL[sky/sky-light.ts] --> SU[sun-light.ts<br/>one DirectionalLight] --> CA[cascades.ts<br/>SunShadow node]
  CC[casters.ts<br/>who throws a shadow into the view] --> CA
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
| `cascades.ts` | several shadow maps, sharp near and coarse far; redrawn 30 to 6 times a second by the clock, one at a time, the nearest one in every picture while the camera rides; nine comparisons only in the nearest one of `high` and `ultra` |
| `cascade-math.ts` | how the view is sliced; spheres keep their size when the camera turns, so edges stand still |
| `casters.ts`, `caster-math.ts` | which mesh each map draws: its shadow must fall into the view, and it must be thicker than two texels |
| `harmonics.ts` | light from all sides on matt surfaces as nine colours |
| `reflections.ts` | matt light from the nine colours, shiny surfaces from a 128² cube of sky, clouds and an invented skyline |

Shadows do not crawl because maps move in whole texels and slices are spheres. Two traps that made the whole picture twitch:

- The light must not turn in steps. With steps of 0.13° all shadows of the city jumped together once a second. Now every map takes the sun as it is, and its
  grid is counted from its last place; counted from the middle of the world, 40 km away, the same turn would shift the grid by 90 m and draw every edge anew.
- A map that is one picture old leaves the shadow of the own car half a metre behind in every second picture. Above 6 m/s (`RIDING`) the nearest map is new in every picture.

 Quality comes from `quality.shadowCascades`, `shadowMapSize`, `shadowDistance`.

**Casters.** Every map has a layer of its own (from 8 on); before a map is drawn, `casters.ts` sets this layer on the meshes it needs. A mesh whose parts are much smaller than itself names their thickness in metres in `userData.shadowSize`, or has a line in the table `THIN`. Meshes called `...-shadow` are taken out of the picture itself. A map is drawn again at once when the camera has turned by 8°, because it holds only what the view needs. If a shadow is missing, look there first.
