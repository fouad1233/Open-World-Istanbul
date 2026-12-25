# eyup

Eyüp Sultan: mosque with plane tree court and tomb, the cemetery slope, Pierre Loti coffee house, the cable car, Feshane, Zal Mahmut Paşa and the pier; toy stands, pigeons, pilgrims.

```mermaid
flowchart LR
  P[pieces.json: eyup] --> J[district.json] --> G[game]
  L[landmarks/*.ts] --> J
  T[landmarks.test.ts] --> L
```

| File | Content |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads, landmark placement |
| `landmarks/` | 7 builders |
| `landmarks.test.ts` | budgets and soundness at all three levels |

Sources: footprints and ground from the compiled OpenStreetMap / Copernicus map; heights and looks from general knowledge, no photographs used.

Known gaps: Mihrişah soup kitchen is a place only. Cemetery heights are a 13 x 44 m grid, so stones may sit slightly high or buried; its stones have no collision. Cable car cabins do not move.
