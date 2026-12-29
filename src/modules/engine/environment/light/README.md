# environment / light

```mermaid
flowchart LR
  SL[sky/sky-light.ts] --> SU[sun-light.ts<br/>one DirectionalLight] --> CA[cascades.ts<br/>SunShadow node]
  CC[casters.ts<br/>who throws a shadow into the view] --> CA
  SE[soft-edge.ts<br/>width of an edge] --> CA
  CA -. ray .-> LS[effects/light-shafts.ts]
  CM[cascade-math.ts<br/>slices, spheres] --> CA
  CL[sky/clouds.ts<br/>cloud shadows] --> SU
  SL --> HA[harmonics.ts<br/>9 colours] --> RE[reflections.ts<br/>scene.environmentNode]
  SW[street-walls.ts<br/>houses in 48 directions] --> RE
  DO[sky/dome.ts] --> RE
  CA --> M[materials]
  RE --> M
```

| File | Job |
| --- | --- |
| `sun-light.ts` | sun or moon; the colour is multiplied by the cloud shadow at each point |
| `cascades.ts` | several shadow maps, sharp near and coarse far; redrawn 30 to 6 times a second by the clock, one at a time, the nearest one in every picture while the camera rides. The maps belong to the cascades, so light in the air reads them too (`ray`) |
| `facing.ts` | which surfaces turn away from the sun and ask for no shadow and no cloud |
| `soft-edge.ts` | nearest map: edges sharp at the foot of a thing, soft far from it; F3 *soft shadows* |
| `cascade-math.ts` | how the view is sliced; spheres keep their size when the camera turns, and nearly always when the view widens with the speed of a car, so edges stand still |
| `casters.ts`, `caster-math.ts` | which mesh each map draws: its shadow must fall into the view, and it must be thicker than two texels |
| `harmonics.ts` | light from all sides on matt surfaces as nine colours |
| `reflections.ts` | matt light from the nine colours, shiny surfaces from a 128² cube of sky, clouds and the houses that stand around the camera |
| `street-walls.ts` | height and tone of the houses in 48 directions, from the boxes of `world.far`: a car in a narrow street shows dark walls and a strip of sky |

**Soft edges.** 6 looks (`medium`) or 9 (`high`, `ultra`) within 33 cm read what stands in the light and how far away. When none or all of them find something, one
comparison finishes the pixel; otherwise 9, 12 or 16 comparisons cover a width of 3.5 cm per metre of distance (a sun of two degrees; the real half degree is too little to see at the
resolution of the map). The looks stand like a comb, so no pole thicker than their distance slips through; what is thinner keeps a sharp shadow. No noise: the places are fixed in the map, and
the map stands still in the world. Every sample follows the plane of the surface. A material can have only 16 textures on many cards, therefore there is no extra map of blockers.
WebGL2 cannot read the depth of a map it compares with: there, and with a single map (`low`, phones), edges keep their fixed width.

Shadows do not crawl because maps move in whole texels and slices are spheres. Two traps that made the whole picture twitch:

- The light must not turn in steps. With steps of 0.13° all shadows of the city jumped together once a second. Now every map takes the sun as it is, and its
  grid is counted from its last place; counted from the middle of the world, 40 km away, the same turn would shift the grid by 90 m and draw every edge anew.
- A map that is one picture old leaves the shadow of the own car half a metre behind in every second picture. Above 6 m/s (`RIDING`) the nearest map is new in every picture.

 Quality comes from `quality.shadowCascades`, `shadowMapSize`, `shadowDistance`.

**Casters.** Every map has a layer of its own (from 8 on); before a map is drawn, `casters.ts` sets this layer on the meshes it needs. A mesh whose parts are much smaller than itself names their thickness in metres in `userData.shadowSize`, or has a line in the table `THIN`. Meshes called `...-shadow` are taken out of the picture itself. A map is drawn again at once when the camera has turned by 8°, because it holds only what the view needs. If a shadow is missing, look there first.
