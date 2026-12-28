# lights

Thousands of lamps register; the best 8–32 become real lights, all of them glow. Streets, signs, shops and vehicles call `lights.add`.

```mermaid
flowchart LR
  A[lights.add] --> R[lamp.ts<br/>position, colour, switch-on moment]
  R --> S[selection.ts<br/>score: strength, distance, view<br/>loyalty to lamps already lit] --> P[light-system.ts<br/>pool of SpotLights, fading]
  N[environment.night] --> S
  P --> C[clusters.ts<br/>three: ClusteredLighting<br/>WebGL2: DynamicLighting] --> M[every material]
  R --> G[glow.ts<br/>one halo per lamp, one draw call]
```

| File | Job |
| --- | --- |
| `clusters.ts` | three's clustered lighting; by day, when no lamp burns, its lists are not written again and no pixel looks into them; by night distance and cone are asked first |
| `light-system.ts` | the service; a quarter of all lamps is judged per frame, active ones follow their owner every frame |
| `selection.ts` | score, hysteresis, fading with distance, the best N of a list |
| `lamp.ts` | the handle: `position`, `color`, `intensity`, `visible`, `remove()` |
| `glow.ts` | halos up to the horizon, thinned by haze and fog |

## Rules for users

- `intensity` is in candela: street lamp 150–250, shop sign 30–80, headlight 600 with `direction` and `angle`. `range` is where the light ends.
- A long, level spot (`range` 40 m and more: headlights) fades with distance^0.9 instead of the square law and matches it at 16 m, so the car in front is lit and not burnt white.
- A spot that looks up (`direction` y above 0.35) is a floodlight: it fades with 1/distance and matches the square law at 0.4 · `range`, so the foot of the wall is not white while the cornice is dark. 120–250 cd is enough for pale stone 3–8 m away; look at it at 22:00 from the quay and from 200 m.
- `when: 'night'` lamps switch on one after the other at dusk; give the lamp glass an emissive that follows `globals.night`.
- Moving lamps: change `handle.position` and `handle.direction` in place, nothing else to call.
- After a teleport (over 40 m in one frame) or a jump of the clock all lamps shine at once; otherwise they fade within 0.35 s.
- Real lamps throw no shadows.

## Debugging

F3, group *Lights*: real / registered. A lamp that stays dark: too far (`range + 95 m · √(intensity / 100)`), behind the camera, or beaten by `quality.maxLights` better ones; its halo must still be there.
