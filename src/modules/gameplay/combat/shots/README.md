# shots — from the trigger to the hole

```mermaid
flowchart LR
  S[Shot] --> G[gunshot.ts]
  B[ballistics.ts<br/>pure: range, spread, recoil, zones, hit chance] --> G
  G -->|terrain, walls, cars, props| R[(physics.raycast)]
  G -->|people, animals| C[bodies.ts<br/>upright cylinders]
  G --> T[tracers.ts<br/>streaks, brass] & V[(vfx, audio)]
```

- People have ray shells only within 45 m and only 26 of them, so bodies are found by calculation: works at any distance, costs microseconds.
- A bullet through a car window goes on to whoever sits behind it. Tyres burst, the engine and the tank take more; `armoured` vehicles take 12 %.
- All pellets of one shot are added up before `harm`, so a shotgun throws people off their feet.
- `kick(def, n)`: the climb is the same for every burst of a weapon. That is what players learn.
