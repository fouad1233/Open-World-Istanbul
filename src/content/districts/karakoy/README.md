# Karaköy

Ferries, the cruise quay, İstanbul Modern, Bankalar Caddesi with the Ottoman Bank and the Kamondo Stairs, the Arap Mosque, the ironmongers of Perşembe Pazarı.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people, beads] --> G[game]
  L[landmarks/*.ts] --> G
  T[landmarks.test.ts] --> L
```

| File | What |
| --- | --- |
| `district.json` | style of the ordinary houses, life, 6 landmarks, places, props, people, vehicles, beads |
| `landmarks/` | one file per landmark, see its README |
| `landmarks.test.ts` | every landmark at three levels of detail |

## Known gaps

- Yeraltı Camii keeps its map shape; French Passage and the Tünel station are only places.
- The Galataport post office and terminal keep their map shape.
- Heights and facade details are from memory, not surveyed; no photograph was compared.
