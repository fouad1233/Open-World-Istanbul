# Bodrum Kat FM 101.4 (club-karakoy)

Techno and house from the cellars of Karaköy. Presenter: Sarp Zilbasan.

```mermaid
flowchart LR
  I[index.ts<br/>name, colour, frequency] --> R[radio module]
  W[worker.ts] --> P[program.ts] --> S[styles] & J[jingle.ts] & X[words.ts<br/>titles, artists, presenter]
```

| File | Style |
| --- | --- |
| `techno.ts` | 128–134 bpm, kick on every beat with a rumble under it, one acid line that slowly opens, builds and drops |
| `house.ts` | 120–124 bpm, swung sixteenths, electric piano off the beat, round bass, chopped vocal |
| `rooftop.ts` | 121–125 bpm melodic house: dotted arpeggio, long pads, ney in makam, soft darbuka |

`station.test.ts` checks the instruments of each style and the level of the mix.
