# atmaca-wagon — the estate with the roof rack

"Tofan Kerkenez", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + long roof"] --> C["spec(loaded)"] --> D
  K["roof rack, luggage"] --> C
  D --> V[VehicleDef]
```

- Front half as in `atmaca-sedan`; the roof runs on to an upright tailgate, lamps stand on end beside it.
- Livery `bayram`: the rack is loaded for the drive to the village (suitcases, a rolled carpet, a blanket bundle).
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/atmaca-wagon/index.ts`.
