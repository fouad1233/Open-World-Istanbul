# environment / weather

```mermaid
stateDiagram-v2
  [*] --> holding
  holding --> blending: setWeather(id, seconds)
  holding --> blending: hours are over and autoWeather
  blending --> holding: look reached
  note right of blending: every number of the look moves,<br/>wetness and snow follow with inertia
```

| File | Job |
| --- | --- |
| `looks.ts` | the numbers of the eight weathers: clouds, haze, mist, wind, rain, snow, lightning |
| `cycle.ts` | what may follow what, by season and hour: sea fog in spring mornings, lodos and snow in winter |
| `weather.ts` | blending, hold time of scripts, wetness and snow on the ground |

A new look is one entry in `LOOKS` plus its chances in `cycle.ts`. Wind directions say where the wind blows **to**: poyraz 215°, lodos 20°.
