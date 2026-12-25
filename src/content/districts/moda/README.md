# Moda

Calm leafy apartment streets, dogs and cats, beer and tea on the shore facing the sunset.

```mermaid
flowchart LR
  D[district.json<br/>style, life, places] --> G[game]
  D --> L0[moda-iskelesi]
  D --> L1[moda-cay-bahcesi]
  D --> L2[moda-sahili]
  D --> L3[all-saints-moda]
```

| File | What |
| --- | --- |
| `district.json` | style, life, landmarks, places, props, people, vehicles, beads |
| `landmarks/moda-iskelesi.ts` | tiled pier (waterfront preset) |
| `landmarks/moda-cay-bahcesi.ts` | tea garden under planes (waterfront kit) |
| `landmarks/moda-sahili.ts` | breakwater rocks, seats |
| `landmarks/all-saints-moda.ts` | small stone church with bellcote |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions and footprints from the compiled map (`landmark fit`, `near`); looks from general knowledge, no photographs were searched.

Known gaps: Barış Manço house and the French school are restyled map buildings. No grass lawns of our own: the map draws them. The test forgives the loose-part note on the two kit models.
