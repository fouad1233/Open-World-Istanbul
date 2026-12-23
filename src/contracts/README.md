# contracts — the shared language

Types only, no running code. Modules do not know each other, they know **this folder**; that is why a module can be deleted or
rewritten without affecting the others.

```mermaid
flowchart LR
  subgraph contracts
    kernel[kernel.ts<br/>module life cycle, GameContext]
    services[services.ts<br/>service names → types]
    events[events.ts<br/>event names → payloads]
    world[world.ts · tile.ts<br/>map, tiles, road graph]
    model[model.ts · builder.ts<br/>model data and modelling language]
    content[content.ts · vehicles.ts · characters.ts · life.ts<br/>content packs]
    ext[ext/*.ts<br/>services and events added by modules]
  end
  ext -. declaration merging .-> services & events
  modules[modules/*] --> contracts
  content2[content/*] --> contracts
  kit[kit] --> contracts
```

| File | Content |
| --- | --- |
| `common.ts` | `Vec3`, `LatLon`, `LocalText`, `Unsubscribe` |
| `kernel.ts` | `ModuleManifest`, `GameModule`, `GameContext`, settings, debug panel |
| `services.ts` / `events.ts` | all service and event names |
| `world.ts` / `tile.ts` | world service, tile data, `TileLayer`, road graph, rails |
| `jobs.ts` | worker pool |
| `model.ts` / `builder.ts` | plain model data, `ModelBuilderApi` |
| `render.ts` | picture, sky and weather, water, lights, effects, model service |
| `physics.ts` / `entities.ts` | physics and the things in the world |
| `player.ts` / `ui.ts` / `audio.ts` | player, camera, input, interface, map markers, sound, radio |
| `vehicles.ts` / `characters.ts` | catalogues of vehicles and people, running instances |
| `life.ts` | interaction, items, shops, interiors, money, police, cheats, missions, saves |
| `content.ts` | definitions of districts, landmarks and rail lines |

**Rule:** do not change an existing field; add a new optional one. If your module needs its own service or event, use `ext/`.
