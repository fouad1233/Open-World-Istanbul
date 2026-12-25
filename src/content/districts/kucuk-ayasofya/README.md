# Küçük Ayasofya

Low timber-looking and row houses, small hotels and carpet shops between the Hippodrome and the sea walls.

```mermaid
flowchart LR
  J[district.json<br/>streets, life, places] --> G[game]
  kucuk-ayasofya-camii["kucuk-ayasofya-camii"] & sokollu-camii["sokollu-camii"] & bukoleon-sarayi["bukoleon-sarayi"] --> G
```

| File | What it is |
| --- | --- |
| `district.json` | style, life, places, props, people, vehicles, beads |
| `landmarks/kucuk-ayasofya-camii.ts` | Saints Sergius and Bacchus, the preset of the church kit |
| `landmarks/sokollu-camii.ts` | Sinan's mosque with its courtyard |
| `landmarks/bukoleon-sarayi.ts` | the sea front of the palace with its three marble windows |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions, footprints and headings from the compiled map (`landmark fit`, `near`); heights and history from general knowledge, no photographs searched.

Known gaps: no model of the Sphendone wall; Akbıyık street is left to the map.
