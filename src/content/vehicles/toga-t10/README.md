# toga-t10 — TOGA T10

The Turkish electric SUV (4.6 x 1.89 x 1.68 m, invented badge): a closed nose covered in small tulips, a thin lamp above a
round-optics lamp, flush handles, a black roof with a spoiler and one light bar across the tail. Rear drive, one gear.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V["suvShape, raked screen and tail"] --> S[spec] --> D
  T[TULIP outline] --> F[tulipField] & E[emblem]
  F & E --> S
  D --> R[VehicleDef]
```

- The emblem (a tulip on a red disc) is our own; it must never look like a real badge.
