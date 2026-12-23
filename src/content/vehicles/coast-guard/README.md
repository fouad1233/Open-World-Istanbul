# coast-guard

White patrol cutter, 27 m, with the red diagonal stripe, raked bridge, mast with radar, blue lights, gun mount and a RIB on the after deck.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    B[build.ts] --> I
    K["kit/boat: hull, house, mast, radar"] --> B
    I --> D[VehicleDef]
    D --> N["nodes: wheel, radar, propeller.1, propeller.2"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- The stripe is a strip laid on the hull skin (`band()`); move it with its z and lean.
