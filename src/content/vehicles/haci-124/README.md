# haci-124 — the round-lamped saloon of the seventies

"Tofan Hacı 124", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + tune"] --> C["spec(wedding)"] --> D
  B[chrome bumpers] --> C
  W["wedding.ts<br/>ribbons, flowers, bows"] --> C
  D --> V[VehicleDef]
```

- Chrome bumpers with overriders, full-width chrome grille between two round lamps, thin pillars.
- Livery `wedding`: ribbons over the bonnet, flowers, bows on the door handles, and paper plates with a message.
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/haci-124/index.ts`.
