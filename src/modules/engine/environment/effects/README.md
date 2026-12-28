# environment / effects

```mermaid
flowchart LR
  L[weather look] --> E[effects.ts<br/>is there a roof above?]
  E --> P[precipitation.ts<br/>rain, snow: 3 nested boxes]
  E --> FE[feet.ts<br/>shade under people and animals]
  E --> M[lamp-mirrors.ts<br/>lamps on wet streets]
  E --> S[splashes.ts<br/>drops on the ground]
  E --> B[lightning.ts] --> F[air.flash<br/>sky, clouds, city]
  BO[bolt.ts<br/>jagged line] --> B
  LS[light-shafts.ts<br/>shaft-math.ts] --> PO[render: post effect]
  SC[light/cascades.ts<br/>ray] --> LS
  RL[real lamps of the scene] --> LS
  B --> EV((env:lightning<br/>env:thunder))
```

| File | Job |
| --- | --- |
| `precipitation.ts` | up to 20 000 drops in one draw call, moved by the vertex shader; streaks lean with wind and camera speed |
| `splashes.ts` | 320 little crowns on real ground (`world.surfaceHeight`), mostly in front of the camera |
| `lightning.ts` | strikes, four strokes each, thunder after distance / 343 m/s |
| `feet.ts` | dark spots under everybody within 28 m, one draw call without texture; vehicles bring their own |
| `lamp-mirrors.ts` | long reflections of the burning real lights of the scene on wet ground: strips between the eye and the foot of the lamp, only at night in the wet; irregular noise breaks them like puddles do |
| `light-shafts.ts` | rays between shadows, shade in haze and mist, lamps that shine into the mist; F3 *light shafts* |
| `shaft-math.ts` | how much dust hangs in the air, when it is worth painting, which lamps count |
| `bolt.ts` | midpoint displacement with branches |

Under a roof (physics ray upwards, 18 m) drops stay away from the camera in a radius that grows with the height of the roof; behind it the rain goes on. Without `physics` it rains everywhere, without `world` splashes lie at y = 0.

## Light one can see

The fog of the materials adds sunlight as if nothing stood in its way. In a quarter of the size `light-shafts.ts` walks from the eye to the surface (8 steps on `medium`, 14 on `high`, 16 on `ultra`,
up to the end of the shadow maps) and asks the maps of the sun at every step. What lies in the shadow is taken away again; where a ray crosses both light and shadow a little is added for dust, most in the
low sun, nothing at noon. A place that lies in the sun as a whole gets no veil. By night the nearest 8 or 16 real lamps shine into the air: along a ray the light of a lamp is spread evenly over the angle
seen from the lamp, three or four looks at even angles take care of its cone. Nearer than 0.7 m to the lamp its halo (`lights/glow.ts`) shines instead.

Nothing is painted while the strongest ray would stay under 1.2 % of a white wall and no lamp burns. Off on `low` and on phones.
