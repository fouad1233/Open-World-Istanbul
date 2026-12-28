# audio — all sound of the game

Almost everything is a recording ([who made them](../../../../public/sounds/README.md)): engines, steps, streets, sea, animals, weather, crashes, weapons, homes. Computed are the interface, sirens, tram bell, under water, some gears and air horns.
Everything that is not steered while it plays lies ready in small files written by [`tools/sounds/pack.mjs`](../../../../tools/sounds/README.md): no device draws sounds while the city loads.
The ids that other modules may play are typed in [`src/contracts/ext/audio.ts`](../../../contracts/ext/audio.ts).

```mermaid
flowchart LR
  subgraph makes[How a sound is made]
    REC[recordings] -->|tools/sounds/recordings| P
    R[recipes + dsp<br/>150 ms - 14 s] -->|tools/sounds/pack.mjs, once| P[public/sounds/real-*.mp3, pack-*.mp3] --> C[clips.ts<br/>pieces of AudioBuffers]
    R -.->|file missing: in a worker| C
    F[samples<br/>recordings, cut into loops] --> L
    L[live<br/>engines, wheels, wind, horns<br/>native nodes that follow rpm, load, speed]
  end
  subgraph who[Who asks]
    W[wiring<br/>vehicles, weather, place, events]
    O["other modules<br/>audio.play(id, opts)"]
  end
  W & O --> S[mix/stage.ts<br/>best 28 voices, 14 on a phone]
  C & L --> S
  S --> V[mix/sound.ts<br/>volume, air, left-right, Doppler] --> K[mix/desk.ts<br/>buses, order of hearing, reverb, limiter] --> E[loudspeaker]
```

| File | Job |
| --- | --- |
| `index.ts` | starts at the first gesture, moves the ears every frame, connects settings and pause |
| `catalogue.ts` | bus, range, importance and echo of every sound |
| [`recipes`](recipes/README.md) | loudness, length and loop of every stored sound, and how it is drawn where there is no recording |
| [`live`](live/README.md) | sounds with parameters: 22 drive units, tyres, skid, wind, horns, scrape |
| [`samples`](samples/README.md) | recordings of vehicles: files, takes, loading |
| [`dsp`](dsp/README.md) | filters, noise, strings, throats, loudness, the store of drawn sounds |
| [`mix`](mix/README.md) | voices, space, reverb, buses, limiter |
| [`wiring`](wiring/README.md) | which event and which service makes which sound |
| [`jobs`](jobs/README.md) | drawing in a worker |

## The order of hearing

1. **Speech** (`voice` bus, the voice of the browser through `audio.speaking(true)`): one voice at a time, everything else at a third to a half while it lasts.
2. **What the player does or drives**: never dulled by distance or walls.
3. **What is near and matters** (horn, siren, shot, crash): the radio and the city step back for 1.2 s.
4. **The radio**; the city steps back a little.
5. **The city**: one calm bed. In a closed car it is dull and far away.

A one-shot that cannot start within 0.3 s is dropped, every id has a shortest pause between two starts (`gap` in `catalogue.ts`, 50 ms for shots, 1.5 s for thunder), never the same take twice in a row, of ten equal engines three sound ([`mix/manners.ts`](mix/manners.ts), [`mix/hearing.ts`](mix/hearing.ts)).

While somebody speaks, radio and city go down by 8 dB and the player's own things by 4, within 0.1 to 0.2 s, and come back in about 0.6 s. An explosion nearby pushes everything else down for a second. The pause menu silences the world.

## Levels

One gain at the desk (`LOUD` in [`mix/desk.ts`](mix/desk.ts)) and two for the city (`BEDS` and `CALLS` in the `ambience` module); what frightens keeps its level through `trim` in [`catalogue.ts`](catalogue.ts).
Integrated loudness in LUFS with the default sliders, measured with `ffmpeg -af ebur128` on the scenes of `tools/sounds/stand.mjs`:

| | version 0.8 | now | goal |
| --- | --- | --- | --- |
| busy square (Taksim by day) | -36 | -31 | -31 to -29 |
| ferry pier | -33 | -30 | -31 to -29 |
| market street on foot | | -25.2 | -27 to -25 |
| quiet street at night | -36 | -39 | really quiet |
| in the car, radio on | -19.6 | -23.7 | -24 |
| in the car, radio off, 30 to 70 km/h | | -33 | |
| engine at full throttle from outside: four cylinders, V8 sports car | -29, -28 | -28, -26.5 | |
| police chase with shots | -20.0 | -20.9 | -20 |
| highest true peak, dB | -4.7 | -5.2 | below -3 |

A phone gets 6.5 dB more in front of the limiter (goal: -18 on average). The voice of the browser does not run through the desk, its level was never measured.

## A city that does not tire the ear

With the first recordings in it a busy square had -26 LUFS and the owner found it a little noisy. What disturbs is not the loudness but what is there all the time: the hiss of streets, waves and microphones. Its level between 2 and 12 kHz in the quietest tenth of the time (`tools/sounds/city.py`):

| | before | now | on a phone |
| --- | --- | --- | --- |
| Taksim | -47 | -54 | -47 |
| ferry pier | -40 | -50 | -44 |
| market street | -46 | -55 | -48 |
| quiet street at night | -52 | -57 | |

- The recordings are cleaned by [`recordings/soften.py`](../../../../tools/sounds/recordings/README.md): 5 to 9 dB less hiss, no rumble, loud moments of a bed by half.
- The bus of the city falls by 5 dB above 4 kHz and ends at 60 Hz (`CITY` in [`mix/desk.ts`](mix/desk.ts)). A small loudspeaker has little treble by itself: on a phone it is 2.5 dB and 130 Hz.
- One bed stands in front, the others 7 dB behind it.
- A single sound of the city (gull, plate, brakes of a bus) rises at most about 12 dB above the murmur around it (`ABOVE` in [`mix/stage.ts`](mix/stage.ts)). Horns, sirens, crashes, shots, thunder and what the player does are free.
- The player has a slider for all of it: *Şehir sesi* (`cityVolume`). Echoes follow the slider of their bus.

## In a car

Whoever sits in a car sits inside, wherever the camera hangs. [`mix/cabin.ts`](mix/cabin.ts) says for every sound what the closed windows leave of it. A song has its melody and its voices between 300 and 3000 Hz, so there the car keeps silent.
Decibels below the radio, taken apart with `tools/sounds/stems.mjs` (recorded song, average of the scene):

| | steady 50 to 90 km/h | hard acceleration | goal |
| --- | --- | --- | --- |
| own engine, tyres and wind together, six kinds of engine | 13.5 to 19 | 8 to 13 | 12, 8 |
| the street outside | 23 | 23 | 18 |
| share of the melody range that is covered | 1 % | 1 % | |

Before that everything else together was 1.9 dB below the music and covered 88 % of the melody range: nobody could tell what he heard.
Horns, sirens and crashes come through; people, steps, birds, doors and foreign radios do not. With the radio off the car comes about 6 dB closer. On a motorbike, in a cabrio and in a formula car nothing is muffled, but the wind of the own speed blows the murmur of the city away.
Getting in is calm ([`wiring/ignition.ts`](wiring/ignition.ts)): door, belt after 0.5 s, starter after 1.3 s, engine after 2.1 s, and after 2.6 s the radio rises in a second. Whoever steps on the gas gets the starter at once.

## What must never come back

- **Sounds that a device calculates at the start.** They waited behind the jobs of the map: with 300 of those in the stand every step of the first scene was lost and the crowd came after 25 s. Everything is read from files now.
- **Voices that nobody steers.** When the main thread hangs, an engine stays on one tone and short loops run round and round. `Desk.steered()` is called for every picture; without it the world sinks after half a second and is back within 50 ms.
- **More work than the audio thread gets time for.** Chrome counts how often the loudspeaker had nothing to play. In the first minute at Taksim and in the car version 0.8 had 1980 such breaks (20 s of 82 s) on a busy test machine, now there are 3. [`mix/relief.ts`](mix/relief.ts) gives up voices as long as that number grows.
- **Speeds measured with the clock of the loudspeaker.** It leaps; every hitch bent the pitch of everything outside.
- **A new song at every shop door.** One foreign radio at a time, and it stays until it is out of reach.

## What the audio thread may cost

Measured with 28 noises through one moving low-pass each: 17 % of a core with the default filter, 7 % with `automationRate = 'k-rate'`, 4 % standing still. So build filters with `biquad()` and move knobs with `slide()` of `live/rig.ts`.
`tools/sounds/stand.mjs` plays three minutes of game in real time and counts voices, late sounds, breaks and the time of the audio thread: 12 % of a core on average, 21 % at most.

## For other modules

```ts
const audio = ctx.services.tryGet('audio');
audio?.play('animal.gull', { position });                 // one-shot
const pan = audio?.play('home.fry', { position });        // loop: keep the handle
pan?.setParam('intensity', 0.5);
pan?.stop(0.5);
audio?.register('fun.kazoo', (ac, out) => { /* build nodes into out */ return { stop: (when) => osc.stop(when) }; });
```

- A registered factory is a loop unless `play` gets `loop: false`.
- A loop that nobody can hear has no nodes; its handle stays valid and the sound comes back when the player does.
- Before the first gesture loops wait, one-shots are dropped. In the pause menu only the `ui` bus sounds.
- Steps: `step.<ground>`, for a run `step.<ground>.run` where there are such takes. In a room the floor of the room decides (`interiors.underfoot`): wood, tiles, carpet.
- Radio stations register a factory and play it on the `music` bus: that bus never loses its voice.

## Debugging

`dev/audio.html` plays everything with sliders, a spectrum and a car that drives past. F3 → *Audio* shows voices, how many may sound, the six loudest by id, the space, the memory, and **breaks in the sound**: how often and how long the loudspeaker had nothing to play on this device. When somebody says that the sound freezes, ask for that number.
`window.__audio.wav(id, { params, seconds, score })` on that page returns a WAV rendered offline; `tools/sounds` renders a whole drive through the real mixing desk and measures it.
