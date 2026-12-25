# dev — tools for the people in the vehicles

```mermaid
flowchart LR
  V[vehicle, level 0] --> C[clash.ts<br/>skinned vertices against triangles] --> T[../seats.test.ts]
  P[body and pose] --> C
  V --> D[driver.ts<br/>vehicle with driver, for the eye]
  P --> D
```

| File | What |
| --- | --- |
| `clash.ts` | How far head, arms, knees and feet go through a surface, and whether that is outside. Upholstery gives way |
| `driver.ts` | `npm run -s shot -- model src/modules/gameplay/vehicles/dev/driver.ts --export taxi --views left,front --focus 0,1,0 --zoom 3` |
