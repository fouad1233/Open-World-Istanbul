# Maslak

A windy glass canyon with forest, campus and car workshops behind it.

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

Landmarks: 42 Maslak, Spine Tower, Maslak Pavilions, gate of the Technical University.

Sources: footprints, positions and map heights from the compiled map; real heights from encyclopaedic knowledge (CTBUH figures for Spine
and 42 Maslak through a web search). No photographs were available or compared.

## Known gaps

- The positions of Spine Tower, the pavilions and the university gate are estimates, not verified against a source.
- No Uniq stage; the car showrooms are places and parked cars only; Diamond of Istanbul is left out (not finished).
