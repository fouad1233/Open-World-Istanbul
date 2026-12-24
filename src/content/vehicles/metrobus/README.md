# metrobus — Kanat Koridor 20

Articulated rapid-transit bus, 19.5 x 2.55 m, three axles (front steered, rear driven, twin tyres behind), four doors on the right, lines 34 to 34G. The front and rear halves are two `BoxBody`s; the bellows and turntable are the node `articulation`. Nothing bends it yet: it drives as one rigid body. About 32 K triangles at LOD 0, above the 25 K of an ordinary vehicle because of the length and six wheels.

```mermaid
flowchart LR
  F["front BoxBody<br/>driver, doors 1-2"] --> D[def: VehicleDef]
  J["node articulation<br/>bellows, turntable"] --> D
  R["rear BoxBody<br/>doors 3-4, raised floor"] --> D
  W["wheels f, 2, r"] --> D
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | two box bodies, rear cabin, stripes, distant model, wheels, seats and hulls |
| `metrobus.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/metrobus/index.ts --views front-right,back-left,right,front --nohuman`; LOD 2 is its own function `distant`.
