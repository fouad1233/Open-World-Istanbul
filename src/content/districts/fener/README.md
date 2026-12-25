# fener

Fener: the red Greek college on the hill, the Patriarchate with its shut black gate, Yavuz Selim mosque, St Mary of the Mongols and Pammakaristos; steps, children, cats, antiques.

```mermaid
flowchart LR
  P[pieces.json: fener] --> J[district.json] --> G[game]
  L[landmarks/*.ts] --> J
  T[landmarks.test.ts] --> L
```

| File | Content |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads, landmark placement |
| `landmarks/` | 5 builders |
| `landmarks.test.ts` | budgets and soundness at all three levels |

Sources: footprints and ground from the compiled OpenStreetMap / Copernicus map; heights and looks from general knowledge, no photographs used.

Known gaps: The painted stairs have no model of their own (the map draws the steps). The Aspar cistern is a place with benches only. The school heading is taken from the footprint, not from a photograph.
