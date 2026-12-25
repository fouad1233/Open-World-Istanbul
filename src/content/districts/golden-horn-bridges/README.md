# Golden Horn Bridges

```mermaid
flowchart LR
  D[district.json<br/>style, life, places] 
  D --> L0[halic-metro-koprusu]
  D --> L1[ataturk-koprusu]
  D --> L2[halic-koprusu]
  D --> L3[eski-galata-koprusu]
```

| File | What |
| --- | --- |
| `landmarks/halic-metro-koprusu.ts` | stayed M2 bridge, horn pylons, Haliç station; deck = way 813207977 |
| `landmarks/ataturk-koprusu.ts` | pontoon bridge; deck = way 23276976 |
| `landmarks/halic-koprusu.ts` | motorway girder bridge on tall piers; deck = way 46625689 |
| `landmarks/eski-galata-koprusu.ts` | moored pontoons of the old Galata Bridge and a rowing jetty |
| `landmarks.test.ts` | every landmark at all three levels |

**Sources.** Deck lines measured from the bridge decks of the compiled map; pylon height and spans from the kit preset (encyclopaedic values).

**Known gaps.** The map keeps its own slim supports under the three decks, so they stand between the piers of the models. The place of the old bridge remains is approximate.
