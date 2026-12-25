# ortakoy/landmarks/parts

```mermaid
flowchart LR
  L[LEVEL, BAY<br/>heights and widths] --> H[hallBay] & G[giantColumns]
  H & G & W[lodgeBay] & R[archLine, lift] --> M[../ortakoy-camii.ts]
```

`mosque-bays.ts`: the repeated pieces of the Ortaköy Mosque. Every piece has its wall face on z = 0 and is drawn once and instanced; at LOD 2 they are empty, the mosque draws plain blocks instead.
