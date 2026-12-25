# Şişli ve Bomonti

Old bourgeois flats, new towers, a brewery yard and the Sunday antiques of Feriköy.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props] --> G[game]
  L[landmarks/*.ts] --> G
```

| File | What |
| --- | --- |
| `district.json` | streets, people, places, beads, map buildings restyled |
| `landmarks/sisli-camii.ts` | Şişli Mosque |
| `landmarks/bomonti-bira.ts` | brewery yard with chimney and stage |
| `landmarks/abide-i-hurriyet.ts` | Monument of Liberty |
| `landmarks.test.ts` | size and budget of every landmark at three levels |

Sources: footprints, headings and ground heights from the compiled map (OSM, Copernicus); building facts from general knowledge, no photographs were compared.

Known gaps: Darülaceze, La Paix and the Feriköy cemetery have no models; the antiques market is a row of tables.
