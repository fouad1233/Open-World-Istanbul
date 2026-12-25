# city-events: small street scenes

By place, hour and weather a scene begins out of the player's sight, lasts a minute or a few and is cleared away.
One at a time, with a pause of 45 to 120 s between; never during a mission, a chase or indoors.

```mermaid
flowchart LR
  F[events/*.ts<br/>found by glob] --> D[director.ts<br/>weights, cooldowns, one at a time]
  G[index.ts<br/>situation, blocked] --> D
  D --> S[site.ts<br/>out of view, right ground] --> T[stage.ts<br/>people, cars, things, sounds, lights]
  T --> P[npcs, vehicles, drivers, animals, models, lights, vfx, audio, environment]
  D -- city:scene --> E[event bus]
```

| File | Job |
| --- | --- |
| `types.ts` | what an event file declares |
| `director.ts` | pure: picks, times, ends |
| `site.ts` | a place behind or far from the player, on road, pavement or shore |
| `stage.ts` | tracked spawning; `end()` takes everything back |
| `props.ts` | chestnut cart, stall, film camera, lamps, flag, roses |
| [`events`](events/README.md) | the scenes |

A new scene is one file in `events/`. Debugging: F3, group *city-events*, starts any of them; `?event=<id>` does the same at start.
The power cut only emits `city:power`: no service can darken windows and street lamps yet.
The sounds `ambience.*` come from the `ambience` module; without it the scenes are silent but still happen.
