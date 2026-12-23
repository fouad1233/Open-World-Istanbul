# fishing-boat

Wooden fishing boat, 8.4 m, with wheelhouse, net and tyres. Drawn by [`kit/boat`](../../../kit/boat/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/boat: fishingBoat()"] --> I
  S[seed] -->|"one of five colour schemes and names"| I
```

- y = 0 is the waterline. Nodes: `propeller`, `rudder`, `wheel`.
