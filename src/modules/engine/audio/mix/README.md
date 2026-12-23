# mix — from many sounds to two loudspeakers

```mermaid
flowchart LR
  P["play()"] --> ST[stage.ts<br/>keeps handles, elects voices 10 times a second]
  H[hearing.ts<br/>distance, air, pan, Doppler, election] --> ST
  ST --> SO["sound.ts<br/>source - level - treble - left/right"]
  SO --> BUS[bus: sfx, engine, ambience, voice] --> WO[world: pause, under water] --> MA
  SO -->|send| RV[reverb.ts + impulse.ts<br/>street, tunnel, room, hall, water] --> WO
  SO --> UI[bus: ui, music] --> MA[master] --> LI[limiter] --> CL[soft clip] --> OUT[out]
```

- Half volume at `refDistance`, then 6 dB per doubling, silent at 60 times that distance.
- At most 48 voices, at most 18 of them engines and wheels. Score = loudness at the ear x importance; a sounding voice has a small advantage.
- Loops without a voice keep their parameters and start again later; one-shots are dropped.
- Important one-shots farther than 30 m arrive late, at 343 m/s.
- In the open there is no convolver in the graph. While two spaces cross over there are two.
- The Web Audio compressor adds make-up gain by itself; `desk.ts` takes it out again.
