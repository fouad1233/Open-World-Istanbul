# live — sounds that follow the game

Built from native Web Audio nodes, so they cost little and glide without steps.

```mermaid
flowchart LR
  subgraph combustion.ts
    P[crank.ts<br/>one second of cylinder pulses<br/>soft, hard, noise envelope] -->|"playbackRate = rpm / refRpm"| M[mix by load] --> DR[a little saturation] --> F[pipe resonances] --> LP[brightness] --> G[level]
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
| `gears.ts` | whine of the straight-cut reverse gear |
| `horns.ts` | electric and air horns, the two-tone ferry |
| `clip-voice.ts` | plays a drawn sound |

- Pitch: firing frequency = cylinders x rpm / 120 for a four-stroke. It is exact because the whole engine is one buffer source.
- Character comes from the firing order: the V8 has uneven pulses per bank, the twin fires at 270 and 450 degrees.
- `rpm` of `engine.jet` is 0..10000 (hundredths of a percent of fan speed), of `engine.rotor` the main rotor, about 390.
- `load` opens the low pass, `rpm` hardly does; `loud` adds dB at full load (race and super cars 4), `cabin` 1 is the engine from the driver's seat.
- After a change in `engine-specs.ts` the numbers in `engine-levels.ts` are no longer true; measure them again.

## Loudness

The owner found the exhaust much too strong, so everything that drives was measured again: offline render in Chromium, mean over 1.4 s after K weighting, dB at the
input of the bus. On the same scale the radio lies at **-22** with the default sliders (stations -16 LUFS, music 0.7, effects 0.9). Nobody has listened to it here:
these are numbers, not ears.

| Family car (`i4`) | idle | 50 km/h | 90 km/h | full throttle |
| --- | --- | --- | --- | --- |
| before | -33 | -27 | -24 | -18 |
| **now, follow camera** | **-35** | **-35** | **-32** | **-27** |
| below the radio | 13 | 13 | 10 | 5 |
| 1.5 to 4 kHz, before | -62 | -47 | -41 | -28 |
| 1.5 to 4 kHz, now | -74 | -64 | -57 | -38 |
| tyres on asphalt, before / now | | -28 / -35 | -21 / -30 | |
| wind, before / now | | -39 / -45 | -29 / -35 | |

At full throttle: V8 -17 / -26, diesel -19 / -27, truck -17 / -25, motorcycle -17 / -26, V12 -17 / -26 and Formula 1 -14 / -24, plus 4 dB in race and super cars.
Electric car at 50 and 90 km/h: -33 / -41 and -27 / -35. Inside (first person, bonnet camera) the engine is 2 dB quieter and its low pass sits an octave lower.
