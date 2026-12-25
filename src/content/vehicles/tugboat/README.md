# tugboat

Harbour tug, 28 m: `tug()` of `kit/boat` (high house forward, low working deck, tyres all round) with fire monitors, beacons, coiled hawsers and towing hook. Invented name.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/boat: tug()"] --> B[body.ts] --> I
```

- From 150 m on a block silhouette; the colliders always come from the full drawing.
- Debugging: `npm run -s shot -- model src/content/vehicles/tugboat/index.ts --views front-right,back-left`.
