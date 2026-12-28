# content/radio: the twelve stations

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[id/records.ts] --> I[id/index.ts] -->|folder scan| R[modules/gameplay/radio]
  W[id/words.ts<br/>slogans, presenter, tr and en] --> I
```

| Station | Dial | Plays |
| --- | --- | --- |
| `classical-istanbul` Radyo Dersaadet | 88.2 | romantic orchestra that looks to the East, a song of Üsküdar; from 23 to 1 o'clock shellac of 1916 to 1919 |
| `night-ferry` Gece Vapuru | 89.9 | quiet beats and guitars |
| `arabesque-heart` Radyo Efkâr | 91.4 | violins and sad folk songs |
| `news-34` Haber 34 | 92.7 | talk over quiet music |
| `rap-kule` Kule FM | 93.6 | beats without words |
| `bosphorus-pop` Simit FM | 95.8 | cheerful pop, mostly without words |
| `roman-party` Dokuz Sekiz FM | 97.9 | Romani, Balkan and klezmer party music |
| `folk-road` Radyo Çeşme | 98.3 | Turkish folk songs |
| `club-karakoy` Bodrum Kat FM | 101.4 | electronic and disco |
| `anatolian-rock` Radyo Bozkır | 102.7 | guitars of steppe and desert |
| `black-sea-storm` Fırtına FM | 104.6 | Black Sea and northern coasts |
| `jazz-galata` Galata Caz | 106.2 | jazz |

`stations.test.ts` checks all of them: recordings only, every file there, with artist, licence and source, enough minutes, words in both languages. How to add one: [`kit/music`](../../kit/music/README.md).
