# Kadıköy Çarşı

Dense 3-7 floor blocks with shops everywhere, cobbled market lanes, students, cats.

```mermaid
flowchart LR
  D[district.json<br/>style, life, places] --> G[game]
  D --> L0[boga-heykeli]
  D --> L1[sureyya-operasi]
  D --> L2[aya-efimia]
  D --> L3[haldun-taner-sahnesi]
  D --> L4[iskele-meydani-cardagi]
  D --> L5[muze-gazhane]
```

| File | What |
| --- | --- |
| `district.json` | style, life, landmarks, places, props, people, vehicles, beads |
| `landmarks/boga-heykeli.ts` | bronze bull of Altıyol (own sculpt) |
| `landmarks/sureyya-operasi.ts` | Süreyya Opera House front on Bahariye |
| `landmarks/aya-efimia.ts` | Greek church in the market (church kit) with belfry |
| `landmarks/haldun-taner-sahnesi.ts` | old covered market of 1927, now a theatre |
| `landmarks/iskele-meydani-cardagi.ts` | gazebo of the pier square |
| `landmarks/muze-gazhane.ts` | gasholder frames, brick halls and chimney |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions and footprints from the compiled map (`landmark fit`, `near`); looks from general knowledge, no photographs were searched.

Known gaps: Gazhane and the bull are sized from memory of photographs. The municipality is only a restyled map building. The tram runs by the rails module, not from here. Surp Takavor is left to the map.
