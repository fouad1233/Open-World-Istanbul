# live — sounds that follow the game

Built from native Web Audio nodes, so they cost little and glide without steps.

```mermaid
flowchart LR
  subgraph combustion.ts
    P[crank.ts<br/>one second of cylinder pulses<br/>soft, hard, noise envelope] -->|"playbackRate = rpm / refRpm"| M[mix by load] --> DR[saturation] --> F[pipe resonances] --> LP[brightness] --> G[level]
    N[noise] -->|gated by the pulses| F
  end
  S[engine-specs.ts<br/>firing order, pipes, noise] --> P & F
  LV[engine-levels.ts<br/>measured] --> G
  RIG[rig.ts<br/>nodes, glides, Doppler, clean stop] --- combustion.ts
```

| File | Voices |
| --- | --- |
| `combustion.ts` | 16 engines from the scooter single to the V12, truck, bus, ferry diesel, propeller plane |
| `motors.ts` | electric car, jet, helicopter |
| `rail.ts` | tram, metro, train: rolling, rail joints at the true axle distances, stepping inverter |
| `road.ts` | tyres on 11 surfaces, skid, wind, metal scrape |
| `horns.ts` | electric and air horns, the two-tone ferry |
| `clip-voice.ts` | plays a drawn sound |

- Pitch: firing frequency = cylinders x rpm / 120 for a four-stroke. It is exact because the whole engine is one buffer source.
- Character comes from the firing order: the V8 has uneven pulses per bank, the twin fires at 270 and 450 degrees.
- `rpm` of `engine.jet` is 0..10000 (hundredths of a percent of fan speed), of `engine.rotor` the main rotor, about 390.
- After a change in `engine-specs.ts` the numbers in `engine-levels.ts` are no longer true; measure them again.
