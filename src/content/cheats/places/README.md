# cheats/places

Teleports to famous places: one row per place with the point where one stands and the direction one looks.

```mermaid
flowchart LR
  R["index.ts<br/>code, name, lat, lon, heading"] --> W[world.toLocal] --> P[player.teleport<br/>finds free ground near the point]
```
