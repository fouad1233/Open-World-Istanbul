# Tophane, Fındıklı, Kabataş (`tophane-kabatas`)

Tophane to Kabataş: two great mosques, the domed cannon foundry, the marble fountain, the clock tower and the shore with students.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people] --> G[game]
  L[landmarks/*.ts<br/>7 models] --> G
  T[landmarks.test.ts] --> L
```

| File | What |
| --- | --- |
| `district.json` | look of the streets, life, places, beads, landmark entries |
| `landmarks/` | kilic-ali-pasa-camii, kilic-ali-pasa-hamami, tophane-i-amire, tophane-cesmesi, nusretiye-camii, tophane-saat-kulesi, molla-celebi-camii |
| `landmarks.test.ts` | every landmark is sound at all three levels |

Sources: footprints, positions and ground from the compiled OSM map (`landmark fit`, `atlas find`); heights and building dates from general knowledge.

Known gaps: No own model for the academy (styled map buildings), the Kabataş piers or the funicular. Foundry dimensions are estimated from the map footprint; the five-dome hall is from written knowledge, no photograph was available (rate limit).
