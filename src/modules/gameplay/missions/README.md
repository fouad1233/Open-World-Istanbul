# missions — tutorial, jobs, races, challenges

Runs the scripts of [`src/content/missions`](../../../content/missions/README.md): one at a time, each a plain `async run(m)`. Everything a script takes goes back when it ends, however it ends.

```mermaid
flowchart TD
  C[content packs] -->|register| M[missions.ts<br/>list, start, retry, reward, save]
  G[game:started, ?mission=] --> M
  SP[start-points.ts<br/>glow, blip, prompt] -->|start| M
  M --> A["run/Attempt<br/>= MissionContext, one try"]
  A --> W[run/Waits<br/>asked once per frame]
  A --> B[run/Belongings<br/>given back in reverse order]
  A --> R[race/<br/>line, opponents, ghost, medals]
  A --> V[view/<br/>columns, rings, panel, ramp]
  A -.->|cars and people| L[run/Leftovers<br/>go when the player is gone]
  M --> P[page.ts<br/>list in the pause menu]
  T[stage/<br/>fake city + autopilot] -.->|tests| M
```

| File | Job |
| --- | --- |
| `missions.ts` | the service; loop of tries, universes, what is done |
| `records.ts` | best results, medals, ghosts |
| `start-points.ts`, `page.ts` | where missions begin: in the street and in the pause menu |
| [`run/`](run/README.md) | what a script can ask for |
| [`race/`](race/README.md) | races on roads, water and in the air |
| [`view/`](view/README.md) | everything visible |
| [`stage/`](stage/README.md) | plays missions in a test |
| `missions.test.ts` | every mission: done, given up at each moment, failed and tried again; nothing may be left |
| `routes.city.test.ts` | courses, starts, ramps on the real road graph and the real water |

## Rules

- **Skip.** The tutorial ends with one tap on the skip key, everything else when it is held for a second or with *Give it up* in the pause menu.
- **Try again** runs the script from the top without the steps that were finished; the player and the vehicle asked for with `ride: true` are where the failed step began. `m.memory` survives.
- **Universes.** A mission with `universe: 'x'` exists only while `missions.universe === 'x'`; without the field it exists in all of them. The save keeps it.
- Vehicles and people of a mission stay until the player is 140 m and 60 m away. The car the player sits in is his.

## Debugging

`?mission=race-walls` starts at once, `&steps=wake,breakfast` treats these steps as finished. F3 → *missions*: what the script waits for, *end as done*, *end as failed*. New course: `MISSIONS_TUNE=<course> npx vitest run src/modules/gameplay/missions/routes.city.test.ts --disable-console-intercept` prints places on the right carriageways, `MISSIONS_PRINT=1` lengths, medal times and free places for starts.
