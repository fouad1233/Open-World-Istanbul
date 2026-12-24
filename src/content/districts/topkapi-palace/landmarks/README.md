# topkapi-palace/landmarks

```mermaid
flowchart LR
  kits[kit/palace, kit/ottoman, kit/church] --> parts[parts<br/>range, porch]
  parts --> R[gates, council hall, harem, wards, kitchens]
  kits --> K[kiosks, museum, Hagia Irene, small monuments]
```

| File | Remember |
| --- | --- |
| `bab-i-humayun.ts` | outer gate; the passage is open |
| `aya-irini.ts` | axis 2 m beside the origin; `EAST` and `WEST` are the middles of the two domes |
| `babus-selam.ts` | the gate stands 3 m beside the middle of its block (`GATE`) |
| `adalet-kulesi.ts` | council hall, tower and outer treasury |
| `saray-mutfaklari.ts` | outer wing goes down 15 m on the side of the sea |
| `babus-saade.ts`, `arz-odasi.ts`, `ucuncu-ahmet-kutuphanesi.ts` | middle axis of the third court |
| `kutsal-emanetler.ts`, `fatih-kosku.ts` | ranges around the third court |
| `harem.ts` | outline and courts from the map; `UPPER` lists the halls that rise over the roofs, small domes fill the free places |
| `bagdat-kosku.ts` | marble terrace with Baghdad, Revan and circumcision kiosks, pool, bower; y = 0 is the marble |
| `mecidiye-kosku.ts`, `arkeoloji-muzesi.ts`, `cinili-kosk.ts`, `alay-kosku.ts` | single buildings |
| `gulhane-kapisi.ts` | gate of the park around the gap in the wall of the map |
| `gotlar-sutunu.ts`, `ahirkapi-feneri.ts` | kit calls; the lens of the lighthouse turns after dark |

**Debugging.** `landmark views topkapi-palace/<file>`. Inside shared `Parts` move the frame with `parts.at`, never with `b.at`.
