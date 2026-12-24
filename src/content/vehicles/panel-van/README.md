# panel-van — Fordan Kurye

A small delivery van (4.16 x 1.76 x 1.8 m, invented make): blind cargo box, sliding door on the kerb side, split rear doors,
two seats in front of a bulkhead. The seed picks one of four liveries: plain, a bakery, a cargo company or a florist.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V[vanShape] --> S["spec(livery)"] --> D
  S --> P["shopSide<br/>pictures, mirrored"] & N["shopNames<br/>each side on its own"]
  D --> R[VehicleDef]
```

- The blind side is two surfaces (painted wall below the window line, the sheet of the glasshouse above it); `faceAt` picks
  the one a picture or a line of text lies on.
- The sliding door does not move: doors of the game only swing. Only the two front doors open.
- Look at a livery: `npm run -s shot -- model src/content/vehicles/panel-van/index.ts --livery bakery`.
