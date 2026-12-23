# cheats/bring

Finds the place where a wished vehicle appears.

```mermaid
flowchart LR
  W[VehicleWish] --> B[bringer.ts<br/>chooses from the catalogue] --> P[places.ts<br/>search, pure] --> G[ground.ts<br/>world, roads, physics]
  B --> S[vehicles.spawn]
```

Cars: along the road if there is one, otherwise with the side to the player. Boats: nearest water that is deep and wide enough for the whole hull, up to 4 km; far away the player reads where. Aeroplanes: already flying with the player on board. Trams: nearest point of a line. At most ten brought vehicles stay; empty ones far away go first.
