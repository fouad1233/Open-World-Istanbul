# muscle-69 — the supercharged fastback

Hidden-lamp nose with a chrome keel, fins beside the rear window, blower through the bonnet ("Dodger 69", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + spec"] --> D
  P["sailPanels, blower,<br/>brightwork"] --> S
  D --> V[VehicleDef]
```

- `sailPanels` start at the edge of the roof and end at z = 2.12 beside the boot lid; move them together with `roofEnd` and `heel`.
- The blower belongs to the bonnet and opens with it.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/muscle-69/index.ts --views front-right,back-left`.
