# focal-hatch — compact hatchback

"Fordan Fokal" (invented): wedge profile with a climbing window line, a six-cornered lower grille and tail lamps that run up into the pillar.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["hatchShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- The plate sits on the lower grille.
- Look at it: `npm run -s shot -- model src/content/vehicles/focal-hatch/index.ts`.
