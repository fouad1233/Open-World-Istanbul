# Interiors

One folder per room, found by folder scan. How a room is described: [`src/modules/gameplay/interiors/README.md`](../../modules/gameplay/interiors/README.md).

```mermaid
flowchart LR
  D[index.ts<br/>InteriorDef] --> P[plan: walls, windows]
  D --> F[furniture by name]
  D --> B[build: special things, fixtures]
  P & F & B --> M[module interiors]
```

`door.at` must lie inside a real building and `headingDeg` point to its street: `doors.real.test.ts` of the module checks it on the map (`OWI_LIST=1` prints what lies in front).

Homes, a hotel room and a garage; the shops and public rooms next to them have their own READMEs. `public.play.test.ts` enters every public room with real physics and uses everything on offer.

| Folder | Room | View |
| --- | --- | --- |
| `home-cihangir` | the first flat, belongs to the player | Bosphorus |
| `home-balat` | wooden house with a stove | street |
| `home-yali` | waterside mansion in Kanlıca | strait, water light on the ceiling |
| `penthouse-levent` | glass on two sides | skyline |
| `hotel-room` | paid per night | Golden Horn |
| `garage` | four bays, workbench | street |
| [`gtu-bilgisayar`](gtu-bilgisayar/README.md) | ground floor of Computer Engineering at GTÜ: hall, corridor, lecture room | courtyard, square |
