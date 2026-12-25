# Beşiktaş Market (`besiktas`)

Beşiktaş market: dense shopping streets with breakfast tables, the eagle, the triangular fish market and Barbaros square.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people] --> G[game]
  L[landmarks/*.ts<br/>7 models] --> G
  T[landmarks.test.ts] --> L
```

| File | What |
| --- | --- |
| `district.json` | look of the streets, life, places, beads, landmark entries |
| `landmarks/` | kartal-heykeli, balik-carsisi, barbaros-aniti, barbaros-turbesi, sinan-pasa-camii, ihlamur-kasri, besiktas-iskelesi |
| `landmarks.test.ts` | every landmark is sound at all three levels |

Sources: footprints, positions and ground from the compiled OSM map (`landmark fit`, `atlas find`); heights and building dates from general knowledge.

Known gaps: Eagle, fish market and monument proportions come from memory, not from a survey. The mosques, pier and pavilion are kit presets.
