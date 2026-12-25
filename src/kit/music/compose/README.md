# music/compose — from a seed to notes

```mermaid
flowchart TD
  S[seed] --> P["planSong<br/>tempo, metre, makam, key, form"] --> B[SongBuilder<br/>time, chords, tracks]
  B --> T["composeTheme<br/>14 candidates, best one wins"] --> A["composeAnswers<br/>runs in the holes"]
  T & A --> F["perform<br/>slides, trills, grace notes, plectrum"]
  B --> G["drums, usul, fill"] & H["bass, chords, arpeggio"]
  F & G & H --> K[(Score)]
```

- `composeFree` writes unmetred improvisations (taksim, uzun hava): phrases that travel towards resting tones and hold them.
- `planSong` is cheap: the programme needs the length of every song, not its notes.
- A theme is a pattern of phrases: `a a b c` repeats the rhythm and mostly the melody, `as` sings it one step lower. The half cadence rests on the makam's dominant, the last phrase ends with one of its closing formulas.
- `song.dice(name)` gives an independent random stream, so a new track does not change the others.
- `perform(..., { manner })` decides what a player does with the same tones: the bağlama hammers and repeats long tones, the clarinet slides, the singer turns at the end of a line.
