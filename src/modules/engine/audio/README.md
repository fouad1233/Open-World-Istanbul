# audio — all sound of the game

Engines, horn, skid, doors, gear lever, starter and handbrake are recordings (CC0, [`public/sounds`](../../../../public/sounds/README.md)); everything else is computed once by [`tools/sounds/pack.mjs`](../../../../tools/sounds/README.md) and read from small files: no device draws sounds while the city loads.
The ids that other modules may play are typed in [`src/contracts/ext/audio.ts`](../../../contracts/ext/audio.ts).

```mermaid
flowchart LR
  subgraph makes[How a sound is made]
    R[recipes + dsp<br/>150 ms - 14 s] -->|tools/sounds/pack.mjs, once| P[public/sounds/pack-*.mp3] --> C[clips.ts<br/>pieces of AudioBuffers]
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
| [`recipes`](recipes/README.md) | sounds that are drawn once: steps, animals, crashes, weapons, weather, kitchen, interface |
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

A one-shot that cannot start within 0.3 s is dropped, the same noise never sounds twice within 80 ms, of ten equal engines three sound ([`mix/manners.ts`](mix/manners.ts), [`mix/hearing.ts`](mix/hearing.ts)).

## What the audio thread may cost

Measured with 28 noises through one moving low-pass each: 17 % of a core with the default filter, 7 % with `automationRate = 'k-rate'`, 4 % standing still. So build filters with `biquad()` and move knobs with `slide()` of `live/rig.ts`.
`tools/sounds/stand.mjs` plays three minutes of game in real time and counts voices, late sounds and the time of the audio thread.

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
- Radio stations register a factory and play it on the `music` bus: that bus never loses its voice.

## Debugging

`dev/audio.html` plays everything with sliders, a spectrum and a car that drives past. F3 → *Audio* shows voices, place and memory.
`window.__audio.wav(id, { params, seconds, score })` on that page returns a WAV rendered offline; `tools/sounds` renders a whole drive through the real mixing desk and measures it.
