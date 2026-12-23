# passenger-motor

Small wooden motor of the Üsküdar - Beşiktaş line, 17 m: windowed saloon, benches on the roof, varnished wheelhouse on top.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    B[build.ts] --> I
    K["kit/boat: hull, house, benches"] --> B
    I --> D[VehicleDef]
    D --> N["nodes: wheel, propeller, rudder"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- The wheelhouse stands on the saloon roof; `ROOF` in build.ts places both.
