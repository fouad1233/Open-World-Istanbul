# atmaca-sedan — the boxy saloon of the eighties and nineties

"Tofan Atmaca", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + tune"] --> C[CarSpec] --> D
  B["bumper, shelf, bead"] --> C
  D --> V[VehicleDef]
```

- Built from `classicShape` with a nearly vertical nose, a flat boot and tight corners; those three lines are what people recognise.
- `bumper` draws the thick plastic bumpers: the strips of the kit lie flat on the metal.
- On the parcel shelf stands the box of paper tissues, from the mirror hangs a blue bead.
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/atmaca-sedan/index.ts`.
