# tour-boat

Two-deck Bosphorus sightseeing boat, 29 m: glazed saloon with tables below, open benches above, awning aft, strings of lamps.

```mermaid
flowchart LR
    J[vehicle.json] --> I[index.ts]
    B[build.ts] --> I
    K["kit/boat: hull, house, deck, awning"] --> B
    I --> D[VehicleDef]
    D --> N["nodes: wheel, radar, propeller, rudder"]
```

- y = 0 is the waterline, -Z the bow. Drawn with [`kit/boat`](../../../kit/boat/README.md).
- Deck heights `MAIN` and `UPPER` in build.ts also place the seats.
