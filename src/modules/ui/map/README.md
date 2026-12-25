# map — radar and city map

One picture for both: a worker draws map tiles from the world files, the radar and the big map lay names, badges and the route over them.

```mermaid
flowchart LR
  F[(far.owc, roads.owc,<br/>rails.owc, ferries.json, tiles/*.owt)] --> W[render/worker.ts<br/>tiles, street search, routes]
  W -->|ImageBitmap 512 px + street names| A[atlas.ts<br/>keeps 130 tiles, never a hole]
  D[(data/istanbul.json)] --> P[places.ts] --> N[pins.ts<br/>all blips by category]
  X[other modules] -->|"services.tryGet('map').addBlip()"| N
  W -->|answers| G[guide.ts<br/>waypoint, route, new route]
  A & N & G --> R[radar.ts] --> H["hud.radar"]
  A & N & G --> B[page/ MapPage] --> M["page 'map' of the pause menu,<br/>M key: whole screen"]
  V[discovery.ts<br/>visited neighbourhoods] --> B
  V & G --> T[travel.ts<br/>taxi = fast travel] --> B
  V <--> S[(save section 'map')]
```

| File | Job |
| --- | --- |
| `index.ts` | the `map` service, when what is open |
| `projection.ts` | tiles, zoom levels, world to screen and back, rim of the radar (tested) |
| `atlas.ts` | asks the worker for missing tiles, shows enlarged ones until they arrive |
| `radar.ts` | the small map, redrawn at most 30 times a second; also draws route line and arrow for both |
| `guide.ts` | waypoint, remaining way, arrival, wrong turns |
| `pins.ts`, `places.ts`, `place-kinds.ts` | blips, their categories and from which scale on they show |
| `icons.ts` | our own signs for every `BlipIcon` and for landmarks |
| `labels.ts`, `cluster.ts` | names that never overlap, badges that join when they would |
| `search.ts` | search without Turkish marks, with abbreviations and one wrong letter (tested) |
| `discovery.ts` | where the player has been, per neighbourhood; unknown parts are paler |
| `travel.ts` | price and reasons against a taxi ride |

Folders: [`render/`](render/README.md) runs in the worker, [`page/`](page/README.md) is the big map, [`data/`](data/README.md) the places of the city, [`preview/`](preview/README.md) shows everything without the game.

- **Blips**: `addBlip({ position, icon, label, sticky, show })`; `position` may be a live object, it is read every frame. `y = 0` means "height unknown".
  Food and shops appear below 1.6 m per pixel, everything else a module adds appears at every scale.
- **Route**: computed in the worker from `roads.owc`, so nothing hangs while driving. One-way streets count; on foot the way is searched on pavements first, over 2.5 km by car.
- **Zoom**: level 0 = 64 m per pixel, each level doubles; from level 6 (1 m) on the exact footprints of the tile files are used.
- Debugging: F3, group `Map`: milliseconds, tiles, route, "discover everything". The keys `day/1/6/3/-4` in the atlas are theme, line density, level, x, y.
