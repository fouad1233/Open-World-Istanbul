# Theodosian Land Walls (`land-walls`)

The triple walls from the Marmara to Tekfur Sarayı, following the line of the map, in 13 stretches of 350 to 550 m. Inner wall with great
towers, outer wall, moat (with lettuce beds south of Mevlanakapı), five gates with their names, gaps where streets and railway cross.

```mermaid
flowchart LR
  map[map barriers, roads, rails, heights] --> lines[landmarks/parts/lines.json<br/>measured runs and gates]
  lines --> stretch[landmarks/parts/stretch.ts] --> files[landmarks/kara-suru-*.ts] --> manifest[district.json]
```

| File | What |
| --- | --- |
| `district.json` | stretches, gate viewpoints, tea garden, gardeners, beads |
| `landmarks/kara-suru-*.ts` | one line each: which stretch |
| `landmarks/parts/stretch.ts` | walls from `@kit/fortress`, gates, ruin heaps, gardens, skyline boxes |
| `landmarks/parts/lines.json` | runs in model metres (heading 0, `y` of the manifest is the base) |

Sources: line, gates, crossing streets and heights from the compiled map and the OpenStreetMap extract; wall dimensions from the kit.

Known gaps: the Yedikule fortress and the Blachernae walls belong to the neighbouring pieces. Stretches are far over the triangle budget of one
building (up to about 350 K at LOD 0, see the test). The terrain is not dug out for the moat.
