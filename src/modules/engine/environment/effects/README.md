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
  B --> EV((env:lightning<br/>env:thunder))
```

| File | Job |
| --- | --- |
| `precipitation.ts` | up to 20 000 drops in one draw call, moved by the vertex shader; streaks lean with wind and camera speed |
| `splashes.ts` | 320 little crowns on real ground (`world.surfaceHeight`), mostly in front of the camera |
| `lightning.ts` | strikes, four strokes each, thunder after distance / 343 m/s |
| `feet.ts` | dark spots under everybody within 28 m, one draw call without texture; vehicles bring their own |
| `lamp-mirrors.ts` | long reflections of the burning real lights of the scene on wet ground: strips between the eye and the foot of the lamp, only at night in the wet |
| `bolt.ts` | midpoint displacement with branches |

Under a roof (physics ray upwards, 18 m) drops stay away from the camera in a radius that grows with the height of the roof; behind it the rain goes on. Without `physics` it rains everywhere, without `world` splashes lie at y = 0.
