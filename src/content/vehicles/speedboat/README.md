# speedboat

Open sports boat, 7.2 m, two outboards. Drawn by [`kit/boat`](../../../kit/boat/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/boat: speedboat()"] --> I
  D --> N["nodes: wheel, motor.1, motor.2, motor.N.prop"]
```

- y = 0 is the waterline. Body = primary paint, stripe = secondary paint.
- Steer by turning `motor.1` and `motor.2` about y; the screws turn about z.
