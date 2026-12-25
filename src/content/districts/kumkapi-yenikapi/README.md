# Kumkapı and Yenikapı

Worn, crowded blocks full of shops; fish taverns in the evening, boats in the harbour.

```mermaid
flowchart LR
  J[district.json<br/>streets, life, places] --> G[game]
  kumkapi-meydani["kumkapi-meydani"] & balikci-barinagi["balikci-barinagi"] & ermeni-patriklik-kilisesi["ermeni-patriklik-kilisesi"] --> G
```

| File | What it is |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads |
| `landmarks/kumkapi-meydani.ts` | fountain, tavern tables and strings of bulbs |
| `landmarks/balikci-barinagi.ts` | small boats along the three jetties of the map |
| `landmarks/ermeni-patriklik-kilisesi.ts` | the church of the Armenian Patriarchate, from the parish church of the church kit |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions, footprints and headings from the compiled map (`landmark fit`, `near`); heights and history from general knowledge, no photographs searched.

Known gaps: ferry terminal is the map building; transfer station and rally ground are only places.
