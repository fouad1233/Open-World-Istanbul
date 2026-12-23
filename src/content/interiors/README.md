# Interiors

One folder per room, found by folder scan. How a room is described: [`src/modules/gameplay/interiors/README.md`](../../modules/gameplay/interiors/README.md).

```mermaid
flowchart LR
  D[index.ts<br/>InteriorDef] --> P[plan: walls, windows]
  D --> F[furniture by name]
  D --> B[build: special things, fixtures]
  P & F & B --> M[module interiors]
```

| Folder | Room | View |
| --- | --- | --- |
| `home-cihangir` | the first flat, belongs to the player | Bosphorus |
| `home-balat` | wooden house with a stove | street |
| `home-yali` | waterside mansion in Kanlıca | strait, water light on the ceiling |
| `penthouse-levent` | glass on two sides | skyline |
| `hotel-room` | paid per night | Golden Horn |
| `garage` | four bays, workbench | street |
