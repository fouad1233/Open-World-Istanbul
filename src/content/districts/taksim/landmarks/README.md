# taksim/landmarks

```mermaid
flowchart LR
  P[parts/<br/>outline, bronze, flowers] --> A[cumhuriyet-aniti] & C[taksim-camii] & O[akm] & M[maksem] & G[gezi-parki] & B[gumussuyu-kislasi]
  OT["@kit/ottoman"] --> C & M
  CH["@kit/church"] --> T[aya-triada] & B & C
  TW["@kit/towers"] --> H[meydan-oteli] & Z[gezi-oteli] & S[gokkafes]
```

| File | What | Front (−Z) |
| --- | --- | --- |
| `cumhuriyet-aniti.ts` | Republic Monument, 16 bronze figures | İstiklal |
| `taksim-camii.ts` | Taksim Mosque on its real plot | the square |
| `akm.ts` | opera: aluminium veil, see-through hall, red ball, wings, culture street | the square |
| `meydan-oteli.ts` | hotel tower on its base | the square |
| `maksem.ts` | octagon of 1732 and the reservoir wall with the cascade | the square |
| `aya-triada.ts` | Hagia Triada from the church kit, on a socle, stone apse | Meşelik street |
| `gezi-parki.ts` | round fountain, rose beds, pergolas with seats | the square |
| `gumussuyu-kislasi.ts` | barracks, today university, on the slope | İnönü street |
| `gezi-oteli.ts`, `gokkafes.ts` | skyline: hotel slab behind the park, tower over the stadium valley | north, the hill |

Origin and sizes are at the top of every file. Buildings on slopes have deep socles instead of terrain patches; only the monument and the opera level the ground.
