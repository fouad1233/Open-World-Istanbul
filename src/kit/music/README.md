# kit/music: recordings, one after the other

Plays the recordings of `public/music`: the stations of the radio, the band in a room, the musicians on a pavement. Nothing is composed or synthesized here.

```mermaid
flowchart LR
  J[tools/music/pieces.json] -->|build.py| F[(public/music<br/>*.mp3)] & R[content/radio/id/records.ts<br/>place-records.ts]
  R --> P[programme.ts<br/>what comes when, from a seed]
  P --> Y[station-player.ts<br/>one piece at a time]
  F -->|stream| D[deck.ts<br/>one audio element, volume] --> O[radio module, room, street]
  D -.->|no audio elements| X[slice-deck.ts, mp3.ts<br/>slices of the file, joined to the sample] --> O
  F -->|fetched ahead| S[shelf.ts<br/>two or three pieces in memory] --> D
  Y --> D & S
  L[places.ts<br/>music without a radio] --> Y
```

| File | Task |
| --- | --- |
| `decode.ts` | a whole file to samples, at the rate it was stored in where the system can do that; used by `audio` and `ambience` |
| `slice-deck.ts` | the same record player for the program without a browser (`native/`), which has no audio elements: 10 s of the file decoded at a time |
| `mp3.ts` | pure: where the frames of a file lie (tested) |
| `programme.ts` | pure: song, one second of silence, presenter or jingle, half a second of silence, song. Every record plays once before one comes back; special hours have other records (tested) |
| `station-player.ts` | joins the programme where the station would be, plays it, fetches the next song ahead, helps itself when the line is dead (tested); `createStation` for the radio, `liveMusic` for a place |
| `deck.ts` | the audio element: seeks, fades, follows the pause menu, waits for the first click on Safari |
| `shelf.ts` | files in memory for the moment they are needed |
| `places.ts`, `place-records.ts` | `placeMusic(audio, 'fasil' \| 'oud' \| 'gramophone' \| 'street-band' \| 'wedding')` registers a sound and returns its id |

## A new station

A folder in `src/content/radio` with `index.ts` (`createStation({ id, name, frequency, genre, dj, color, records, sign, slogans, links })`) and `words.ts`; its pieces get a line in [`tools/music/pieces.json`](../../../tools/music/README.md), which writes `records.ts`.

- One audio element per station: two pieces can never sound at once. `sign` is the music between two songs; it goes down to 0.4 under the presenter, and the desk takes off another 8 dB while the browser really speaks.
- `level` lowers all songs of a talk station, `special: { from, to, records, links }` gives some hours their own records.
- The musicians are real people: the presenter says their names and titles and makes no jokes about them.
- **Slow line.** The next song is fetched into memory as soon as the rest of the current one is buffered, at the latest 75 s before its end. A piece that is not heard and of which nothing new arrives for 9 s is replaced by one that lies in memory, else by the next one; meanwhile `ready()` is false and the radio hisses softly.
- Debugging: F3 → Radio shows what is on. No sound at all: the browser waits for a first click.
