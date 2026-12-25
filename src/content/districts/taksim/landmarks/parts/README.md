# taksim/landmarks/parts

```mermaid
flowchart LR
  O[outline.ts<br/>one frame per wall of a footprint] --> L[landmarks]
  B[bronze.ts<br/>figure: dress, hat, arms, flag, rifle] --> M[cumhuriyet-aniti]
  F[flowers.ts<br/>clipped border and blossoms] --> M & G[gezi-parki]
```

`alongOutline` accepts outlines in either direction and always looks outwards (`outline.test.ts`). `figure` is 1.8 m tall, about 500 triangles; scale it with `b.at({ s })`.
