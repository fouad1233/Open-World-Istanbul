# interiors/mosque-suleymaniye

Süleymaniye: light stone, red and white arches, four columns of pink granite, five domes over each aisle, coloured glass and a few tiles only on the side of Mecca.

```mermaid
flowchart LR
  G[portal in the courtyard<br/>districts/suleymaniye] -->|interiorDoor| I[index.ts<br/>lamps, pulpit, people, facts]
  H[hall.ts<br/>measures, colours, paint] --> I
  I --> M[kit/ottoman/interior-mosque]
  H --> V[kit/ottoman/interior-vaults]
```

| File | |
| --- | --- |
| `hall.ts` | everything painted and everything solid |
| `index.ts` | what one can touch, who is there |
| `hall.test.ts` | budget, free way from the gate |

Look at it: `?interior=mosque-suleymaniye&room=0,1.7,-22,180,12`.
