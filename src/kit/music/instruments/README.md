# music/instruments — sound sources

```mermaid
flowchart LR
  C[catalogue.ts<br/>createInstrument id] --> S[sampler.ts] & T[tone.ts] & N[nature.ts]
  S --> P[pluck.ts<br/>waveguide strings] & K[struck.ts<br/>tines, partials] & X[percussion.ts<br/>membranes, metal, noise]
```

| File | How it sounds |
| --- | --- |
| `pluck.ts` | One delay loop per string, two or three strings per course, plectrum point, body resonances or a magnetic pickup. Computed once per pitch, then played from memory. |
| `struck.ts` | Electric piano by frequency modulation; piano, vibraphone, bells, santur as decaying partials. |
| `percussion.ts` | Every stroke in three slightly different takes: drum kit, darbuka, davul, bendir, jingles, spoons, effects. |
| `tone.ts` | Held notes: two wave tables (soft and loud) that blend with the breath, vibrato, scoop, glide, breath noise, formants for voices. Sections of players share one long table, so ten violins cost as much as one. |
| `nature.ts` | The sea at a quay. |

`bank.ts` reads recorded notes, `recorded.ts` turns them into instruments of the same names (a string section is one violin note, eight times).

`level` in the catalogue is calibrated: each instrument at velocity 0.8 measures about -20 dB (K-weighted). Measure again after changing a waveform.
