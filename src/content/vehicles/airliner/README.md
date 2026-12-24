# airliner

Hezarfen HZ 200 of Lale Hava Yolları: single-aisle twin jet, 37.6 m long, 35.8 m wide, tulip on the tail. The aeroplane is
[`airliner()`](../../../kit/aircraft/README.md) of the kit, the paint is drawn here on the same surfaces.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: airliner(), airlinerLayout()"] --> I
  L["livery.ts: tulip of petals, ribbon, name, engine rings"] --> I
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop.1/2 (fans), gear.*, wheel.*, flap.*, aileron.*, elevator.*, rudder"]
```

- Tail, engines and winglets take the primary paint. The tulip ends in front of the rudder, because the rudder moves.
- Measures and power follow the common 180-seat twins: 62 t, 2 x 118 kN, stall about 205 km/h.
- **Debugging.** The fin in `livery.ts` repeats the ribs of the kit; when the kit changes its fin, the tulip sinks in or floats.
