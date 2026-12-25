# Mecidiyeköy

Crowds, the metrobus under its footbridge, flower sellers and towers.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props] --> G[game]
  L[landmarks/*.ts] --> J
  K[kit/towers, bridges] --> L
  P[landmarks/parts/place.ts] --> L
```

| File | Content |
| --- | --- |
| `district.json` | street style, life, places, props, people, vehicles, beads, facade overrides |
| `landmarks/` | one file per landmark |
| `landmarks.test.ts` | every landmark at all three levels of detail |

Landmarks: leaning twin towers, Torun Center, the liqueur factory with its tower, Cevahir with the giant clock, metrobus stop with footbridge.

Sources: footprints, positions and map heights from the compiled map; real heights from encyclopaedic knowledge (CTBUH figures for Spine
and 42 Maslak through a web search). No photographs were available or compared.

## Known gaps

- The real clock of Cevahir lies only in the glass roof; the second face on the front is added so it is seen from the street.
- Which of the four 160 m footprints is Quasar was not verified. Profilo and the Fulya tower are not modelled.
