# Yedikule (`yedikule`)

Low houses and small workshops under the dungeon towers, lettuce beds below the walls.

```mermaid
flowchart LR
  map[compiled map] --> manifest[district.json] --> game
  kit[kit/fortress, kit/ottoman] --> landmarks --> game
```

| File | What |
| --- | --- |
| `district.json` | style, life, places, people, beads |
| `landmarks/yedikule-hisari.ts` | Yedikule Fortress |
| `landmarks/imrahor-manastiri.ts` | Studios Monastery |
| `landmarks/mermer-kule.ts` | Marble Tower |
| `landmarks.test.ts` | every landmark at three levels (floating check off: they follow the ground) |

Sources: footprints, lines and heights of the ground from the compiled map; shapes from general knowledge of the buildings.

Known gaps: the market gardens along the walls are drawn by the land-walls piece; no railway works; the fortress is simplified (seven towers, no interior rooms).
