# mega-yacht

A 60 m motor yacht: navy hull, three tiers of white superstructure, helipad over the foredeck, walk-in saloon, bridge with helm, pool, jacuzzi, swim platform. Invented yard and name.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  B[body.ts<br/>hull, helipad, stern] --> I
  C[decks.ts<br/>saloon, bridge, sun deck] --> B
  K[kit/boat parts] --> B & C
```

- Anchors `helipad` (middle of the landing circle, 4.55 m above the water), `seat.driver`, `exhaust`; node `radar` turns.
- Debugging: `npm run -s shot -- model src/content/vehicles/mega-yacht/index.ts --views front-right,back-left --zoom 2`.
