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
| `road.ts` | tyres on 11 surfaces, skid (recorded rubber, computed gravel), wind, metal scrape (recorded) |
| `gears.ts` | whine of the straight-cut reverse gear |
| `horns.ts` | car, scooter, bus and ferry recorded (first the tongue, then a steady stretch as long as the button is held); the other air horns computed |
| `clip-voice.ts` | plays a piece of a stored file |

- `rpm` of `engine.jet` is 0..10000 (hundredths of a percent of fan speed), of `engine.rotor` the main rotor, about 390.
- `load` opens the low-pass, `rpm` hardly does; `loud` adds dB at full load (sports cars 2.5); what the closed windows of a car leave of it stands in `mix/cabin.ts`.
- The playback rate stays above 0.6. Above the last recording it is free: 1.0 to 1.4 for ordinary engines, up to 2 for V10 and V12, 3 to 4 for the Formula 1 car.

## Loudness

Integrated loudness (LUFS) at the loudspeaker with the default sliders, own vehicle alone, `tools/sounds/drive.mjs`. Nobody has listened to it here: these are numbers, not ears. The radio is at -25.

| | |
| --- | --- |
| idle (`i4`) | -43 |
| 80 km/h, light throttle, with tyres and wind | -35.5 |
| full throttle, 5200 rpm (`i4`) | -28 |
| full throttle, V8 sports car | -26.5 |
| full throttle: bus, motorcycle, electric car | -31.6, -27, -39 |
| horn | -30 |
| full braking in the test drive | -32 |
| steps on asphalt | -33 |

Nothing between 2 and 5 kHz stands more than 4.5 dB over the smooth curve, except the skid (5.9 dB at 2 kHz) and the two pure tones of the alarm chirp.
