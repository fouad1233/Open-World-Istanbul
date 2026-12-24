# widebody

Hezarfen HZ 900 of Hüma Airlines: long-range twin jet, 63.7 m long, 60.3 m wide, four-wheel legs, raked wing tips. The aeroplane is
`airliner()` of the [kit](../../../kit/aircraft/README.md) with the measures `WIDE_BODY`.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: airliner(WIDE_BODY)"] --> I
  L["livery.ts: blue belly, golden line, feathers, name, engine rings"] --> I
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop.1/2 (fans), gear.*, wheel.*.1-4, flap.*, aileron.*, elevator.*, rudder"]
```

- Belly, tail and engines take the primary paint; the feathers stay golden.
- 190 t, 2 x 320 kN, stall about 225 km/h.
- **Debugging.** The fin in `livery.ts` repeats the ribs of the kit; when the kit changes its fin, the feathers sink in or float.
