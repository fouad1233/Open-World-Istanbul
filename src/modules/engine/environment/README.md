# environment

Clock, calendar, weather, sky, sunlight and shadows. The only writer of `src/kit/render/globals.ts`.

```mermaid
flowchart LR
  C[clock + date] --> A[sky/astronomy.ts<br/>sun, moon, stars] --> SL[sky/sky-light.ts<br/>every colour of the picture]
  W[weather/<br/>8 looks, cycle, wetness, snow] --> SL
  SL --> T[(sky table<br/>16 × 96 texels)]
  T --> D[sky/dome.ts<br/>sky, sun, moon] & F[sky/air.ts<br/>scene.fogNode]
  SL --> CL[sky/clouds.ts<br/>map of the whole sky + shadow map]
  CL --> D
  SL --> S[light/<br/>sun with cascades, matt light, mirror cube]
  W --> E[effects/<br/>rain, snow, splashes, lightning]
  W --> G[kit/render/globals.ts<br/>time, night, wetness, snow, sun, wind]
  S --> M[every material]
  F --> M
  G --> M
```

| File | Job |
| --- | --- |
| `environment-system.ts` | the service: clock, order of the work in a frame, F3 panel |
| [`sky/`](sky/README.md) | where sun, moon and stars stand; air, clouds, sky dome, fog |
| [`light/`](light/README.md) | sunlight, cascaded shadows, light from the sky, mirror image |
| [`weather/`](weather/README.md) | what each weather is made of, blending, the automatic cycle |
| [`effects/`](effects/README.md) | things that fall and flash |
| [`jobs/`](jobs/README.md) | cloud noise in a worker |
| [`dev/`](dev/README.md) | test page without the city |

## For users of the service

- Time: one game minute in two real seconds (`timeScale = 0.5`, game minutes per second). The game starts on 26 May 2026 at 10:30. Istanbul is UTC+3, so the sun is highest at about 13:00, in the south (`+z`).
- `setWeather(id, seconds)` blends (default 50 s) and keeps its choice for half a game day; then the cycle goes on. `autoWeather = false` stops the cycle for a mission.
- `env:hour` on every full hour, `env:weather` when a new weather begins, `env:jump` when clock, date or weather have jumped and the light with them, `env:lightning` with the flash, `env:thunder` when the sound arrives.
- `sunDirection` is the real sun. `globals.sunDirection` and `globals.sunColor` are the light that throws the shadows: the sun by day, the moon at night.
- `globals.wetness` rises in about a minute of rain and falls over game hours, faster in the sun. `globals.snow` settles the same way. Read them in the material; do nothing else.
- Additive materials (glows, beams) switch fog off and multiply by `environment.airTransmittance(position)`. Water and mirrors read `environment.skyColor(direction)`.

## Units

Light is relative: a white wall in the midday sun has a radiance of about 1.2. The eye adapts: `sky-light.ts` compresses the fall of light at dusk (`ADAPTATION`), so night values are about 1/20 of the day and not 1/1000000. A street lamp of 100–200 candela therefore looks right at night and is invisible by day.

## Cost

The table is renewed one row per frame, the clouds in 36 pieces over 2.8 seconds, the mirror cube one face per frame every 4 seconds, shadow maps 30, 15, 10 and 6 times a second (sooner when the camera moves or turns).

## Debugging

F3, group *Environment*: clock, weather buttons, time slider, lightning. Sky without the city: see `dev/`. If the whole picture is grey, look at `air.fog`: every material passes through it.
A picture right after a jump shows a sky painted in one go; in play it is painted in pieces. Test changes of `clouds.ts` with `run: 6`, only then the second path is on the screen.
Known limits: clouds are drawn from below only (they stay at least 500 m above the camera); the ground is flat, so far objects do not sink below the horizon.
