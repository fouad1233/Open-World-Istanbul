# business-jet

Lodos Boğaz 650: eight seats, T-tail, engines at the tail, 15.7 m long, 16 m wide. Drawn by `businessJet()` of the
[kit](../../../kit/aircraft/README.md), with the club chairs visible behind the windows.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: businessJet()"] --> I
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: door, prop.1/2 (fans), gear.*, wheel.*, flap.*, aileron.*, elevator.*, rudder, yoke.*"]
```

- Liveries: `gece` (default, primary paint all over with a champagne line), `sedef` (white, belt in the primary paint), `kaptan` (white and gold).
- 7.6 t, 2 x 16 kN, stall about 155 km/h, top 800 km/h.
