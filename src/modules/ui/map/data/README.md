# data — places of the whole city

```mermaid
flowchart LR
  T[(public/worlds/id/tiles/*.owt)] --> B[build.mts] --> J[id.json<br/>hospitals, police, piers, stations,<br/>museums, mosques, parks...] --> P[../places.ts]
  W[id.waters.json<br/>names of seas and bays, by hand] --> P
```

Loaded tiles know only their own points; the map and its search need them everywhere. After the map was compiled anew:
`node --experimental-strip-types src/modules/ui/map/data/build.mts istanbul`. Source: OpenStreetMap (ODbL), which kinds are kept: `../place-kinds.ts`.
