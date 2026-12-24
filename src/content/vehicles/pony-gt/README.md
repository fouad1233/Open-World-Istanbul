# pony-gt — the modern pony car

Long bonnet, big mouth, three lamps on each side of a black panel, two stripes ("Fordan Pony GT", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + spec"] --> D
  P["eyes, vents, stripes,<br/>trio of tail lamps"] --> S
  D --> V[VehicleDef]
```

- `stripes` replaces the one of the kit: on this ridged bonnet the paint needs a finer grid and 5 mm of height.
- `header` must not be 0.0: with exactly that value the kit joins the roof outline the wrong way and tears the rear window.
- The grids of wall, glass and lid are coarser than usual; the face spends those triangles.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/pony-gt/index.ts --views front-right,back-left`.
