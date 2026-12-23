# trainer-plane

High-wing trainer for four, the reference aeroplane. Drawn by [`kit/aircraft`](../../../kit/aircraft/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: highWingTrainer()"] --> I
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop, prop.blur, aileron.l/r, flap.l/r, elevator.left/right, rudder, door.l/r, yoke.l/r, wheel.*"]
```

- Liveries: `school` (default), `club` (straight lines, glass cockpit), `plain` (no wheel fairings). Stripes = primary paint.
- Measures follow the common high-wing four-seaters: 8.3 m long, 11 m wide, 2.7 m high, stall about 85 km/h, top 230 km/h.
