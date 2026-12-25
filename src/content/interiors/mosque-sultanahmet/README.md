# interiors/mosque-sultanahmet

The Blue Mosque: four fluted piers of 5 m under a dome of 23.5 m, four half domes, galleries on three sides, İznik tiles, some 290 windows, a ring of low lamps 15 m wide.

```mermaid
flowchart LR
  G[portal in the courtyard<br/>districts/sultanahmet] -->|interiorDoor| I[index.ts<br/>lamps, pulpit, people, facts]
  H[hall.ts<br/>measures, colours, paint] --> I
  I --> M[kit/ottoman/interior-mosque]
  H --> V[kit/ottoman/interior-vaults]
```

| File | |
| --- | --- |
| `hall.ts` | everything painted and everything solid |
| `index.ts` | what one can touch, who is there |
| `hall.test.ts` | budget, free way from the gate |

Look at it: `?interior=mosque-sultanahmet&room=0,1.7,-22,180,12`.
