# ortakoy/landmarks

```mermaid
flowchart LR
  B[parts/mosque-bays.ts<br/>curved window bay, giant columns, lodge bay] --> A[ortakoy-camii.ts<br/>hall, great arches, corner towers, dome, lodge, 2 minarets]
  P["@kit/palace, @kit/ottoman"] --> A & B
  P --> E[esma-sultan.ts<br/>brick shell with real openings, glass hall inside]
  U["@kit/waterfront"] --> V[ortakoy-rihtimi.ts<br/>quay wall and walk along the water]
  K["@kit/props"] --> T[kumpir-tezgahlari.ts<br/>10 stalls]
  O["@kit/ottoman"] --> F[damat-ibrahim-pasa-cesmesi.ts] & H[husrev-kethuda-hamami.ts] & D[defterdar-camii.ts]
  C["@kit/church"] --> S[etz-ahayim-sinagogu.ts<br/>walled garden, hall, midrash] & G[aya-fokas-kilisesi.ts] & M[meryemana-kilisesi.ts]
  Y["@kit/houses"] --> Q[hatice-sultan-yalisi.ts, fehime-sultan-yalisi.ts]
```

The origin and the direction of every model are written at the top of its file; the origin lies on `at` in `district.json`. `ortakoy-camii`, `esma-sultan`, `ortakoy-rihtimi` and `kumpir-tezgahlari`
are drawn here, the others are kit calls with the measurements of the map.
