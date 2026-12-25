# Nişantaşı

Fashion streets: pale, well-kept apartment blocks, shop windows on every ground floor.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props] --> G[game]
  L[landmarks/*.ts] --> G
```

| File | What |
| --- | --- |
| `district.json` | streets, people, places, beads, map buildings restyled |
| `landmarks/tesvikiye-camii.ts` | Teşvikiye Mosque with its columned porch |
| `landmarks/nisan-tasi.ts` | one target stone |
| `landmarks/ataturk-evi.ts` | Atatürk Museum house |
| `landmarks.test.ts` | size and budget of every landmark at three levels |

Sources: footprints, headings and ground heights from the compiled map (OSM, Copernicus); building facts from general knowledge, no photographs were compared.

Known gaps: Maçka Palas, the Italian apartments and the art park are missing; the mall is a restyled map building.
