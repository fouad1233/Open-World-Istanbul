# city-bus — the red 12 m city bus

A low-floor bus with three double doors, line number, poles and seats ("Kanat Metropol 12", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> V[VehicleDef]
  B["BoxBody"] --> X["boxBody<br/>windows, doors, screens"] & W[boxWheels] & C[boxColliders]
  P["BusCabin<br/>floor, rows, poles"] --> I[busCabin] & S[busSeats]
  R["ROUTES by seed"] --> L[ledSign]
  X & I & L --> V
  W & C & S --> V
```

- Doors are `door.<n>.a` (front leaf) and `door.<n>.b`; the `b` leaf hangs on a node turned by π so that the same angle opens both.
- People sit on the first 24 seats of `busSeats` and get in through the front door.
- One rigid hull; passengers do not walk about inside while it drives.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
