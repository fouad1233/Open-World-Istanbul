# Levent

Glass towers along Büyükdere Avenue and the garden houses of old Levent behind them.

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

Landmarks: İş Towers, Sapphire with viewing deck, Sabancı twin towers, Kanyon. Metrocity, Özdilek and Tekfen are map buildings with floor and facade overrides.

Sources: footprints, positions and map heights from the compiled map; real heights from encyclopaedic knowledge (CTBUH figures for Spine
and 42 Maslak through a web search). No photographs were available or compared.

## Known gaps

- Levent Loft and the viewing deck interior are not modelled (the terrace is not reachable).
- Which footprint is Özdilek and which Tekfen was not verified.
