# live — sounds that follow the game

Built from native Web Audio nodes, so they cost little and glide without steps.

```mermaid
flowchart LR
  subgraph engine.ts
    A[loop below] & B[loop above] -->|"crossfade.ts: rate = rpm / recorded rpm"| T[low-pass<br/>opens with the throttle] --> G[level]
  end
  S[engine-specs.ts<br/>rev range, level, brightness] --> T & G
  R[../samples] --> A & B
  RIG[rig.ts<br/>nodes, glides, Doppler, clean stop] --- O[road, horns, rail, gears, motors]
```

| File | Voices |
| --- | --- |
| `engine.ts`, `crossfade.ts` | 16 piston engines and the helicopter from recordings: one or two buffer sources, one filter |
| `engine-specs.ts` | rev range, measured level and brightness of each engine |
| `motors.ts` | electric car (a soft whine), jet |
| `rail.ts` | tram, metro, train: rolling, rail joints at the true axle distances, stepping inverter |
| `road.ts` | tyres on 11 surfaces, skid (recorded rubber, computed gravel), wind, metal scrape |
| `gears.ts` | whine of the straight-cut reverse gear |
| `horns.ts` | car and scooter recorded; air horns and the two-tone ferry computed |
| `clip-voice.ts` | plays a piece of a stored file |

- `rpm` of `engine.jet` is 0..10000 (hundredths of a percent of fan speed), of `engine.rotor` the main rotor, about 390.
- `load` opens the low-pass, `rpm` hardly does; `loud` adds dB at full load (sports cars 4), `cabin` 1 is the engine from the driver's seat.
- The playback rate stays above 0.6. Above the last recording it is free: 1.0 to 1.4 for ordinary engines, up to 2 for V10 and V12, 3 to 4 for the Formula 1 car.

## Loudness

Integrated loudness (LUFS) at the loudspeaker with the default sliders, own vehicle, `tools/sounds`. Nobody has listened to it here: these are numbers, not ears.

| | before | now | goal |
| --- | --- | --- | --- |
| idle (`i4`) | -38.1 | -46.0 | -46 |
| 80 km/h, light throttle, with tyres and wind | -29.9 | -37.4 | -38 |
| full throttle, 5200 rpm (`i4`) | -29.2 | -30.8 | -32 |
| full throttle, V8 sports car | -28.7 | -28.0 | -28 |
| horn | -22.6 | -30.0 | -30 |
| skid | -19.7 | -34.2 | -34 |
| full braking in the test drive | -21.6 | -35.6 | |
| steps on asphalt | | -41.5 | -42 |

The engine alone at full throttle: all cars -32, truck -30, bus -31, motorcycle -30.5, ferry -31, outboard -30.5, propeller -28, helicopter -33.5; electric car -40.
Nothing between 2 and 5 kHz stands more than 4.5 dB over the smooth curve, except the skid (5.9 dB at 2 kHz) and the two pure tones of the alarm chirp.
The radio and speech were not measured with this meter.
