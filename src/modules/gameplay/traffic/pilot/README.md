# pilot — driving with pedals, wheel and rudder

```mermaid
flowchart LR
  T["DriverTask<br/>to, follow, path, style"] --> D["drivers.ts<br/>one handle per vehicle"]
  D -->|calm, normal, hurried| L[lanes of sim/]
  D -->|race, chase, flee, path, follow| W["wheel-pilot.ts<br/>pure pursuit, bends, obstacles, reverse"]
  D -->|boats| S["skipper.ts<br/>open water, starboard rule"]
  LI[line.ts] --> W & S
  W & S --> C[(vehicle.controls)]
```

- A car that is hit while on the lanes is shaken for a moment, drives back with physics and joins again.
- No way over the lanes to the goal (one-way dead ends of the map): the pilot takes the route with physics.
- `WheelPilot` that cannot move for 1.3 s backs out with the wheel turned the other way.
- `Skipper` asks `waterDepth` along 15 courses, two or three times a second.
