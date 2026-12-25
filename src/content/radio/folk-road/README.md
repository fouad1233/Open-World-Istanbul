# Radyo Çeşme 98.3 (folk-road)

Türkü and regional dances. Presenter: Sazcı Hıdır Emmi.

```mermaid
flowchart LR
  I[index.ts<br/>name, colour, frequency] --> R[radio module]
  W[worker.ts] --> P[program.ts] --> S[turku, uzun-hava,<br/>halay, zeybek, kasik] & J[jingle.ts] & X[words.ts<br/>titles, artists, presenter]
  S --> B[band.ts<br/>instruments]
```

| File | Content |
| --- | --- |
| `turku.ts` | voice and solo bağlama with tezene on the open strings, in 4, 5, 7 and 10 |
| `uzun-hava.ts` | unmetred bozlak, voice falling over trembling strings, mey or kaval shadow |
| `halay.ts` | davul and two zurnas, one holds the drone |
| `zeybek.ts` | slow nine-beat zeybek of the Aegean |
| `kasik.ts` | spoon dance in four, karşılama in nine |

The open strings sound the fourth or the fifth, whichever is the dominant of the makam (`openStrings`).
