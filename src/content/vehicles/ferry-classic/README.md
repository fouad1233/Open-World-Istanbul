# ferry-classic

The 67 m Bosphorus ferry. All shapes come from [`kit/boat`](../../../kit/boat/README.md); this folder adds physics, seats and sound.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/boat: classicFerry()"] --> I
  D --> M[main deck 1.75 m<br/>saloon, side benches, 4 gates] --> U[upper deck 4.40 m<br/>saloon, open ends] --> T[top deck 7.05 m<br/>bridge, funnel, rafts]
```

- y = 0 is the waterline. `livery: 'historic'` gives the black funnel of the steam age.
- Nodes: `propeller`, `rudder`, `wheel`, `radar`, `gangway.<left|right>.<front|back>`. Anchors: `sit.N`, `seat.driver`, `npc.teaman`, `counter.tea`, `exhaust`.
- Debugging: `npm run -s shot -- model src/content/vehicles/ferry-classic/index.ts --views front-right --zoom 3 --focus 0,4,-18`.
