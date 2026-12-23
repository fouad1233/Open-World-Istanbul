# sailing-yacht

12.4 m sloop with its sails set.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    K["kit/boat: sailingYacht(), sail()"] --> I
    I --> D[VehicleDef]
    D --> N["nodes: wheel, rudder, propeller, sail.main, sail.jib"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- Swing `sail.main` about the mast and `sail.jib` about the stem head, or hide them when moored.
