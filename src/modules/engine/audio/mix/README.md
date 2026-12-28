# mix — from many sounds to two loudspeakers

```mermaid
flowchart LR
  P["play()"] --> ST[stage.ts<br/>keeps handles, elects voices 10 times a second]
  H[hearing.ts<br/>distance, air, pan, Doppler, election] --> ST
  M[manners.ts<br/>who steps back for whom, doubles, lateness] --> ST
  RE[relief.ts<br/>fewer voices while the sound is torn] --> ST
  CA[cabin.ts<br/>closed windows, the wind of an open ride] --> SO
  ST --> SO["sound.ts<br/>source - level - treble - left/right"]
  SO --> BUS[bus: sfx, engine, ambience, voice] --> WO[world: pause, hang, under water] --> MA
  SO -->|send| RV[reverb.ts + impulse.ts<br/>street, tunnel, room, hall, water] --> WO
  SO --> UI[bus: ui, music] --> MA[master] --> LI[limiter] --> CL[soft clip] --> OUT[out]
```

- Half volume at `refDistance`, then 6 dB per doubling, silent at 60 times that distance.
- At most 28 voices, at most 10 of them engines and wheels and at most 21 of them loops; on a phone 14, 5 and 9, and no reverb. The places that loops leave free are for single sounds: a shot must not throw an engine out. Score = loudness at the ear x importance, what the player does himself 8 times, the city half; a sounding voice has a small advantage.
- Loops without a voice keep their parameters and start again later; one-shots are dropped.
- Important one-shots farther than 120 m arrive late, at 343 m/s.
- Speeds for the Doppler effect are measured with the time of the game. The clock of the loudspeaker leaps by 20 ms and more: with it every car that kept up with the player warbled.
- `Stage` wakes the loudspeaker once a second when a phone call, a locked screen or an unplugged headphone has stopped it, and restarts it when its clock stands still.
- In the open there is no convolver in the graph. While two spaces cross over there are two.
- The Web Audio compressor adds make-up gain by itself; `desk.ts` takes it out again.
