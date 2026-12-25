# interiors/mosque-ayasofya

The nave of Hagia Sophia at real size: 40 windows under a ribbed dome of 31 m, half domes, two storeys of green and porphyry columns,
the eight great boards, carpet turned towards Mecca, coronation stones.

```mermaid
flowchart LR
  G[gate of the landmark<br/>districts/ayasofya] -->|interiorDoor| I[index.ts<br/>lamps, pulpit, people, facts]
  I --> M[kit/ottoman/interior-mosque<br/>room of the interiors module]
  H[hall.ts<br/>measures, colours, paint] --> I
  H --> V[kit/ottoman/interior-vaults<br/>domes, arcades, walls]
```

| File | |
| --- | --- |
| `hall.ts` | everything painted and everything solid |
| `index.ts` | what one can touch, who is there |
| `hall.test.ts` | budget, free way from the gate |

Known simplifications: the galleries cannot be climbed, their floors are only seen from below; the mosaics are ornament, not portraits;
the turn of the rows (10 degrees) is an estimate.

Look at it: `?interior=mosque-ayasofya&room=0,1.7,-29,180,12` (room metres, degrees).
