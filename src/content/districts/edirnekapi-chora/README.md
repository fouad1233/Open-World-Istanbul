# Edirnekapı and Ayvansaray (`edirnekapi-chora`)

Village life under huge walls: small coloured houses, cobbles, tea on the doorstep.

```mermaid
flowchart LR
  map[compiled map] --> manifest[district.json] --> game
  kit[kit/fortress, kit/ottoman] --> landmarks --> game
```

| File | What |
| --- | --- |
| `district.json` | style, life, places, people, beads |
| `landmarks/kariye.ts` | Chora Church |
| `landmarks/mihrimah-sultan-camii.ts` | Mihrimah Sultan Mosque |
| `landmarks/tekfur-sarayi.ts` | Palace of the Porphyrogenitus |
| `landmarks/blahernai-surlari.ts` | Blachernae Walls |
| `landmarks/anemas-zindanlari.ts` | Anemas Dungeons |
| `landmarks.test.ts` | every landmark at three levels (floating check off: they follow the ground) |

Sources: footprints, lines and heights of the ground from the compiled map; shapes from general knowledge of the buildings.

Known gaps: no Ivaz Efendi or Atik Mustafa Pasha mosque model (the map draws them); the Anemas cells are not modelled; no interiors.
