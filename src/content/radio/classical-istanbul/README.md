# Radyo Dersaadet 88.2 (classical-istanbul)

Turkish art music. Presenter: Nezih Bey.

```mermaid
flowchart LR
  I[index.ts<br/>name, colour, frequency] --> R[radio module]
  W[worker.ts] --> P[program.ts] --> S[pesrev, semai,<br/>sarki, taksim] & J[jingle.ts] & X[words.ts<br/>titles, artists, presenter]
  S --> B[band.ts<br/>instruments]
```

| File | Content |
| --- | --- |
| `pesrev.ts` | four hane and teslim on a cycle of eight slow beats; the third hane is the meyan |
| `semai.ts` | saz semaisi in aksak semai (10/8), soloists between the refrains |
| `sarki.ts` | zemin, nakarat, meyan with soloist and unison chorus, curcuna or aksak |
| `taksim.ts` | one instrument alone over a held tone |

No chords and no bass: the ensemble plays heterophony, each player in his own register and manner (`together`). Real makam intervals.
