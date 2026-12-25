# npcs — the people of Istanbul

Service `npcs`. Who is out at which hour and where, how they walk, what they do and say, how they meet the player and run from danger.
Bodies and movements come from `characters`, seats and stops from `spots` and the map, streets from `roads`.

```mermaid
flowchart TB
  T[map tile] -->|worker: jobs/grid.ts| G[(nav/foot-map.ts<br/>what every square metre is on foot)]
  FL[(service floors:<br/>stairs, courts, walls of landmarks)] --> G
  R[road graph, traffic lights] --> N[nav/<br/>which street next, A* over the metres]
  G --> N
  G --> P[life/population.ts<br/>how full, who comes, who leaves]
  D[district: life, people] --> P & ST[life/stations.ts<br/>people placed by hand]
  P --> SC[life/scenes.ts<br/>musicians, halay, football, anglers, queues]
  P & ST & SC --> C[life/crowd.ts<br/>NpcService]
  C -->|5 times a second| M[mind/<br/>one task at a time, by rank]
  C -->|every frame| B[body/<br/>steps, neighbours, falls]
  M -->|send| N
  M -->|say| L[talk/<br/>lines, bubbles, dialogs, favours]
  B --> H[characters: handles]
```

## The idea in five sentences

- **Ground.** A worker turns each near tile into one byte per square metre: pavement, plaza, green, road, zebra, edge of a lane without pavement, wall. Bridges get their pavements from the road graph. All walking, sitting down and spawning asks this map, so nobody can be inside a wall.
- **Way.** The road graph says which street comes next (`routes.ts`), A* finds the metres in between (`path.ts`). A road metre costs 14 for an old lady and 1.5 for somebody who runs for their life; that alone makes zebras, jaywalkers and panic.
- **Mind.** Everybody has one `Task`. A task of higher `RANK` interrupts a lower one: habit < social < talk < ordered < danger < body. Stations and orders are resumed afterwards.
- **How full.** `density.ts` gives people per 64 m square from pavement, shops, street, water, hour, weekday, weather and `life.pedestrians` of the district. When that is more than the machine takes, far squares thin out first.
  Famous squares (big plaza, busy district) are a goal of their own and get waiting groups (`meeting`).
- **Unseen.** People come and go behind the camera, behind houses, far away, or through the door of a shop.

## For other modules

```ts
const npcs = ctx.services.get('npcs');
const p = npcs.spawn({ archetype: 'waiter', position, yaw, activity: 'sit-tea', persistent: true });  // activities: mind/activities.ts
p.command({ type: 'goto', to, speed: 'run' });   // goto, follow, animate, enter, attack, flee; until done or `release()`
p.say({ tr: 'Hoş geldin!', en: 'Welcome!' });
npcs.panic(position, 40, player);                // cause player = shots, vehicle = crash
npcs.witnesses(position, 25);                    // who sees it
```

- Archetypes without a folder in `content/characters` get an understudy (`cast.ts`); the real folder takes over as soon as it exists.
- `persistent` people with an activity stand exactly where they were put; seats: `position` is the floor under the hips.
- Events: `npc:favour` (small jobs from the street), `npc:called-police`, `npc:talked`. A finished call goes to `wanted.crime`.
- New lines: `talk/packs/<name>.ts`, by occasion. Nobody in the city repeats a line within an hour; only cries and sales talk may.
- New scene: an entry in `SCENES` of `life/scenes.ts` with its chance and a `build`.

| Folder | Job |
| --- | --- |
| `nav/` | ground bytes, search, choice of streets |
| `body/` | `Person`, parties, steps and avoidance, shells for shots |
| `mind/` | tasks, senses, activities |
| `life/` | the city around, crowd, population, cast, scenes |
| `talk/` | lines, jokes, directions, favours, bubbles, dialogs |
| `dev/` | the real map without a picture, for tests |

## Debugging

F3, group *People in the street*: numbers, time, task of the nearest person, *Panic here*. `dev/simulate.ts` counts who is in walls, on roads or stuck.
Cost on the build server (shared with 25 others): 350 people (preset high) in 0.5-1.3 ms per frame, `world` included.
