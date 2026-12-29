# Yıldız and Çırağan (`yildiz-ciragan`)

The grove between Yıldız and the water: Çırağan Palace with its bridge over the street, the Hamidiye mosque and clock tower, two park pavilions.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people] --> G[game]
  L[landmarks/*.ts<br/>6 models] --> G
  T[landmarks.test.ts] --> L
```

| File | What |
| --- | --- |
| `district.json` | look of the streets, life, places, beads, landmark entries |
| `landmarks/` | ciragan-sarayi, ciragan-gecidi, yildiz-hamidiye-camii, yildiz-saat-kulesi, malta-kosku, cadir-kosku |
| `landmarks.test.ts` | every landmark is sound at all three levels |

Sources: `ciragan-gecidi` from photographs on Wikimedia Commons (looked at only) and the article on the palace in the Turkish Wikipedia; footprints, positions and ground from the compiled OSM map (`landmark fit`, `atlas find`); heights and building dates from general knowledge.

Known gaps: Palace courts, Galatasaray University and the Feriye / Kabataş school are styled map buildings only. Ponds are what the map draws. Çırağan is the palace kit preset and is over the common triangle budget at LOD 0 (about 186 K).
