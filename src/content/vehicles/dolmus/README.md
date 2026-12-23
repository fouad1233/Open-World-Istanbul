# dolmus — the yellow shared minibus

A long high-roof van with windows all round and rows of seats ("Kervan Hat 10+1", invented), route on roof sign and flanks.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["vanShape + spec(seed)"] --> D
  R["route by seed"] --> S
  D --> V["VehicleDef<br/>10 passengers + driver"]
```

- `glassSplits` divides the long rear windows; the seats come from `carSeats` with four rows, three abreast behind the driver.
- The body is large, so the kit draws it with a wider grid; it still uses nearly the whole budget of 25 K triangles. Take something away before adding.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
