# scooter-courier — the delivery scooter

A 125 cc step-through scooter with a box on the carrier ("Arı Vızır 125", invented). Three delivery firms as liveries.

```mermaid
flowchart LR
  J["vehicle.json<br/>liveries: hop, pide, cicek"] --> D[bikeDef]
  F[scooterFrame] --> G["scooter + carrier + deliveryBox"] --> D
  L["FIRMS: colours, name"] --> G
  D --> V[VehicleDef]
```

- Without a livery the seed picks the firm. A new firm is one line in `FIRMS` and one entry in `vehicle.json`.
- The front wheel is a child of `steering`, both turn together.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
