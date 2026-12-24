# npcs/dev — the city without a picture

```mermaid
flowchart LR
  M[(public/worlds)] --> C[city.ts<br/>kernel, world, roads, puppets] --> S[simulate.ts<br/>who is in a wall, on the road, stuck] --> T[npcs.play.test.ts]
```

`openCity(lat, lon)` runs the real modules in Node; `sky` sets hour, date and rain. Nothing here is part of the game.
