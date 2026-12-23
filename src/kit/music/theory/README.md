# music/theory — scales, rhythms, names

```mermaid
flowchart LR
  M[makam.ts<br/>steps in commas, cadences, chord loops] --> C[compose]
  R[rhythm.ts<br/>metres, usul strokes] --> C
  N[names.ts<br/>suffixes with vowel harmony] --> P[engine/programme]
```

- **Makam**: 53 commas to the octave. Values follow practice where it differs from the books: the second of uşşak is about 1.5 commas lower than written, the hicaz second is a little wide. `degreePitch(makam, 1)` of uşşak gives 1.49 semitones, `tempered` gives 2.
- **Usul**: three versions of each cycle, from bare to filled. `D` düm, `T` tek, `k` light tek. One character is a sixteenth.
- **Names**: `suffix.my('kitap')` → `kitabım`, `suffix.without('uyku')` → `uykusuz`. Check new word lists by printing twenty titles; make sure none is a well-known song.
