# rowing-boat

Wooden sandal, 4.6 m, with both oars in the rowlocks, blades on the water.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    K["kit/boat: sandal(), oar()"] --> I
    I --> D[VehicleDef]
    D --> N["nodes: oar.1, oar.2, rudder"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- The oars pivot at the rowlock; turn them about y to row.
