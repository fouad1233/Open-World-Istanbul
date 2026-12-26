# audio — all sound of the game

Engines, horn, skid, doors, gear lever, starter and handbrake are recordings (CC0, [`public/sounds`](../../../../public/sounds/README.md)); everything else is computed.
The ids that other modules may play are typed in [`src/contracts/ext/audio.ts`](../../../contracts/ext/audio.ts).

```mermaid
flowchart LR
  subgraph makes[How a sound is made]
    R[recipes<br/>150 ms - 14 s drawn into memory] --> D[dsp: sketch, bake<br/>in a worker] --> C[clips.ts<br/>AudioBuffers]
    F[samples<br/>recordings, cut into loops] --> L & C
    L[live<br/>engines, wheels, wind, horns<br/>native nodes that follow rpm, load, speed]
  end
  subgraph who[Who asks]
    W[wiring<br/>vehicles, weather, place, events]
    O["other modules<br/>audio.play(id, opts)"]
  end
  W & O --> S[mix/stage.ts<br/>best 48 voices]
  C & L --> S
  S --> V[mix/sound.ts<br/>volume, air, left-right, Doppler] --> K[mix/desk.ts<br/>buses, reverb, limiter] --> E[loudspeaker]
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
