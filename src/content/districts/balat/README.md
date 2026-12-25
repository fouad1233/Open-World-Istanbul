# balat

Balat: coloured row houses with washing on Merdivenli Yokuş, the iron church of St Stephen, Ahrida synagogue, Ferruh Kethüda mosque and the pier; antique auction street, old cars, cats.

```mermaid
flowchart LR
  P[pieces.json: balat] --> J[district.json] --> G[game]
  L[landmarks/*.ts] --> J
  T[landmarks.test.ts] --> L
```

| File | Content |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads, landmark placement |
| `landmarks/` | 5 builders |
| `landmarks.test.ts` | budgets and soundness at all three levels |

Sources: footprints and ground from the compiled OpenStreetMap / Copernicus map; heights and looks from general knowledge, no photographs used.

Known gaps: Or-Ahayim hospital is not modelled (not found among the named map buildings). The row stands on a levelled patch, not stepped. Which side of Ahrida is the front is a guess.
