# recipes — every stored sound: how loud, how long, how drawn

One entry = one sound: length, loudness, number of takes and a function that draws it layer by layer on a `Sketch`.
Most of them are recordings by now (`samples/pack.ts` says which: files `real-*`). Then `level`, `loop` and `stereo` still count, takes and length come from the file, and the drawing is only used when the file cannot be read. Entries without `draw` exist as recordings only.

```mermaid
flowchart LR
  I[index.ts] --> A[steps, body] & B[nature, people] & C[vehicle, signals, weapons] & D[home, ui]
  A & B & C & D -->|"draw(s, variant)"| S[dsp/sketch.ts] --> N[dsp/level.ts<br/>same loudness for the same number]
```

| File | Sounds |
| --- | --- |
| `steps.ts` | shoes on the 11 surfaces, snow, tiles and carpet, walking and running; `bubbles` for everything wet |
| `body.ts` | cloth, jump, landing, fall, punch, splash, swimming, parachute |
| `nature.ts` | rain, wind, thunder, waves at a quay, fountain, under water, gulls, pigeons, sparrows, crows, cats, dogs, crickets, cicadas |
| `people.ts` | speech without words (Turkish vowels), crowd, market, tea house, building site |
| `vehicle.ts` | crashes, glass, doors, gears, beeps, bells, chimes; entries without `draw` are recordings |
| `signals.ts` | sirens and the melody horn: tones whose pitch curve closes with the loop; loudness of the recorded horns of ferry and bus |
| `weapons.ts` | shots, reloading, explosion, bullets passing and hitting |
| `home.ts` | frying, boiling, tap, oven bell, rubbish bag, tea glass, television, eating |
| `ui.ts` | clicks, coins, phone, stings on a long-necked lute in the Hijaz scale |

- `level` is the loudest 100 ms in dB after ear weighting. Orientation: explosion -7, car horn -15, step -30, interface click -32.
- A loop is seamless by construction (everything wraps round); modulation must have a whole number of cycles per loop.
- Things that repeat often need at least three `variants`.
- Test: `recipes.test.ts` draws all of them and checks level, peak, offset, seam and tail.
