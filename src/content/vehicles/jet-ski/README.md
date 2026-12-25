# jet-ski

Water scooter for two, 3.3 m: the kit hull with a two-colour swoosh, boarding step, saddle strap and registration.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    K["kit/boat: jetSki()"] --> I
    I --> D[VehicleDef]
    D --> N["nodes: wheel, propeller"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- Body = primary paint, deck and swoosh = secondary paint.
