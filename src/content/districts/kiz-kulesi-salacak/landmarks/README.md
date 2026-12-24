# Landmarks of Kız Kulesi and Salacak

```mermaid
flowchart TB
  K[kiz-kulesi.ts<br/>turns the parts] --> I[parts/maiden-islet.ts<br/>quay, boulders, seats, beacon]
  K --> F[parts/maiden-fort.ts<br/>court, wall walk, entrance house]
  K --> T[parts/maiden-tower.ts<br/>shaft, stairs, cabin, dome, mast]
  A[ayazma-camii.ts] --> O[kit/ottoman<br/>baroqueMosque, portico, gate]
  S[salacak-fatih-camii.ts] --> N[kit/ottoman<br/>neighbourhoodMosque]
  M[salacak-merdivenleri.ts] & P[salacak-iskelesi.ts] --> W[kit/waterfront]
```

| File | Remember |
| --- | --- |
| `kiz-kulesi.ts` | y = 0 is the sea, the quay lies at 1.2 m. Way up: gate beside the tower in the south wall, court, door in the north face, ten flights |
| `ayazma-camii.ts` | y = 0 is the court; the prayer hall stands on a platform of 2.4 m |
| `salacak-merdivenleri.ts` | origin on the edge of the quay, sea at −Z; cushions and `sit.N` anchors lie on the same rows |
| `salacak-iskelesi.ts` | origin on the edge of the quay; boats lie along the head at z = −16 |

Look at one: `node --no-warnings src/modules/engine/landmarks/tools/landmark.mjs views kiz-kulesi-salacak/kiz-kulesi`.
