# nevera — the electric storm

"Rimaş Yıldırım" (invented). Real measure: 4.75 x 1.99 x 1.21 m, wheelbase 2.75 m, 2150 kg, 1900 hp, 412 km/h, one gear.

```mermaid
flowchart LR
  S["supercarShape + spec"] --> D[carDef]
  J[vehicle.json] --> D --> B["visor.ts<br/>black glasshouse"] --> H["@kit hinge.ts<br/>slantedDoors"] --> V[VehicleDef]
```

- Signature: necktie-shaped intake behind the door, black roof and pillars that read as one visor, a light line over the whole tail, no exhaust.
- `blackVisor` wraps `b.mesh` and turns paint above bonnet and boot black; mirrors stand further out and keep the paint.
- Look at open doors with `--nodes door.fr:0:1.2:0,door.fl:0:-1.2:0`.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
