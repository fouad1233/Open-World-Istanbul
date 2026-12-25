# anatol-s16 — the glass-fibre coupé of 1973

"Anatol S16", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + tune"] --> C[CarSpec] --> D
  R["stripes, sill band, vents"] --> C
  D --> V[VehicleDef]
```

- Built from `coupeShape`: long bonnet, short cab, fastback that ends in a cut-off tail with a black panel.
- Twin black stripes run over bonnet and roof, a thin one along the flank; the model name stands on the door above the black sill.
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/anatol-s16/index.ts`.
