# race — line, opponents, ghost

```mermaid
flowchart LR
  C[RaceCourse: places] --> L[lay-out.ts<br/>route on the road graph or a curve, checkpoints]
  L --> T[track.ts<br/>position, direction, sensible speed per metre]
  T --> R[rival.ts<br/>bead on the line] --> K[(vehicles, kinematic)]
  T --> M[medal times]
  G[ghost.ts<br/>twice a second] --> V[(translucent copy)]
  R & G --> RA[race.ts<br/>grid, countdown, checkpoints, places]
```

- **Opponents** follow the line with the speeds their own vehicle could reach, times `pace`. They are led, so they never get stuck and race on at any distance. They dodge other cars; one that is rammed belongs to the physics for 1.6 s and then returns to the line.
- **Medals**: gold is 2 % slower than the best opponent, silver 14 %, bronze 35 %.
- **Spurs**: a place beside the road would send the route there and back; `withoutSpurs` cuts that off.
