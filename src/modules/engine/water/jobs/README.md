# water/jobs

Work of the water module that runs in a worker, once at the start or whenever the camera has moved on.

```mermaid
flowchart LR
  start([start of the game]) --> t[water/textures<br/>ripples and foam] --> ripples
  start --> m[water/sea-map<br/>exposure, depth, current, coast] --> map[sea-map, horizon]
  move([camera moved 160 m or a tile arrived]) --> s[water/shore<br/>distance and depth, 2 m] --> window[shore-window]
```

| File | Input → output |
| --- | --- |
| `textures.ts` | size → two tileable RGBA pictures |
| `sea-map.ts` | far height grid and far buildings → `SeaMapData` |
| `shore.ts` | shoreline cells of the tiles in the window, bridge piers → RGBA picture |

Input and output are typed in `src/contracts/ext/water.ts`. The files only name the job; the pure functions live one folder up and have the tests.
