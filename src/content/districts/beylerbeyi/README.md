# Beylerbeyi

The palace at the foot of the first bridge with its two bathing pavilions, the mosque with two minarets by the pier, fish tables and tea under the trees; timber houses below, flats on the hills.

```mermaid
flowchart LR
  J[district.json] --> P[beylerbeyi-sarayi] & K[deniz-kosku x2] & C[beylerbeyi-camii]
  P & K --> A[kit/palace]
  C --> O[kit/ottoman]
```

| File | What |
| --- | --- |
| `district.json` | style, life, places, props, people |
| `landmarks/beylerbeyi-sarayi.ts` | the kit's sea front palace |
| `landmarks/deniz-kosku.ts` | bathing pavilion, used twice |
| `landmarks/beylerbeyi-camii.ts` | baroque single-domed mosque |

**Sources.** Footprints of the compiled map; heights estimated from knowledge of photographs, none measured.

**Gaps.** No tunnel under the palace garden, no pier building, the approach viaduct of the first bridge is left to the map, the old mansions only through the facade weights.

**Debugging.** `landmark plan beylerbeyi/beylerbeyi-camii`.
