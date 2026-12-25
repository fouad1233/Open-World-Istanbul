# Üsküdar

The square at the landing stage and the shore down to Şemsi Paşa: ferry crowds, the pious, tea on the steps.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people, beads] --> G[game]
  M[landmarks/*.ts] --> G
  K[kit/ottoman, kit/station] --> M
  T[landmarks.test.ts] --> M
```

| File | Purpose |
| --- | --- |
| `district.json` | style of the houses, life, landmarks, places, props, people, vehicles, beads |
| `landmarks/` | the buildings (see its README) |
| `landmarks.test.ts` | every landmark at all three levels: sound, within budget, size as declared |

**Sources.** Positions, footprints and headings from the compiled OpenStreetMap data (`landmark near/fit/plan`). Years, patrons and plans from general knowledge of the encyclopaedic literature;
heights of domes and minarets are estimates (only Mihrimah uses the measurements of the kit preset). Two Wikimedia Commons contact sheets were looked at; further searches were rate-limited.

**Known gaps.** The landing stage itself keeps its map shape. Aziz Mahmud Hüdayi has only a building entry, a place and a bead. The fish market is a shop with a fishmonger, not a modelled hall.
Ayazma and Atik Valide mosques are not on this piece's list and are left to the map.
