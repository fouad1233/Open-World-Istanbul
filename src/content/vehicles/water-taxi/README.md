# water-taxi

Yellow-black covered water taxi, 9.4 m. Own see-through cabin with ten seats, helm and lit roof sign on a kit hull.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    B[build.ts] --> I
    K["kit/boat: hull, deck, outboard, seats"] --> B
    I --> D[VehicleDef]
    D --> N["nodes: wheel, motor.1, motor.2"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- Inner wall faces only exist at LOD0; glass is real glass so people inside are visible.
