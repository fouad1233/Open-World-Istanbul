# Zeyrek and Cibali

Weathered timber houses on the slope, the Pantokrator above and the tobacco factory at the water.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props] --> G[game]
  L0[molla-zeyrek-camii] & L1[cibali-tutun-fabrikasi] --> G
```

| File | Purpose |
| --- | --- |
| `district.json` | look of the streets, people, props, places, beads |
| `landmarks/molla-zeyrek-camii.ts` | three brick churches, five domes, brick minaret |
| `landmarks/cibali-tutun-fabrikasi.ts` | four gabled brick halls |
| `landmarks.test.ts` | checks every landmark at three levels |

Positions and sizes: the compiled map (`landmark near` / `fit`); history from general knowledge.

Known gaps: Timber rows come from the street style, not from hand-made houses. Gül Mosque, the İMÇ blocks and the park are map only. Dome sizes estimated.
