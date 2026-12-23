# scenery — platforms, station halls, tunnels

```mermaid
flowchart LR
  L[line and stop] --> S["stations.ts<br/>side, height, width"] --> U["surroundings.ts<br/>what is near?"] --> J[(job trains/scene)] --> D["draw.ts<br/>sections pulled along the track"]
```

- A section is a list of `[x, y]` in the plane across the track; `band` sees it from the left of the way: floors run from right to left, ceilings from left to right.
- Halls and tubes close against each other, otherwise the sky shines in.
- Two tracks 7.5 to 20 m apart share an island platform (each way draws half of it); otherwise every track has its own.
