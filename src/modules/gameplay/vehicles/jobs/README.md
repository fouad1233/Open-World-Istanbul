# vehicles/jobs

```mermaid
flowchart LR
  V["vehicles/model { id, lod, livery }"] --> B["content/vehicles/id/index.ts → build(b)"] --> P[../model-parts.ts<br/>lamps out, glass apart, far levels in one piece] --> R[(VehicleModel<br/>buffers are moved, not copied)]
```

`model.ts` runs in a worker. Without the `jobs` service (Node tests) `../models.ts` calls the same function directly.
