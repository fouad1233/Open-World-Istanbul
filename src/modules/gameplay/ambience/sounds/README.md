# sounds: registered into `audio`

```mermaid
flowchart LR
  RE[recordings] --> K
  D[dsp.ts<br/>noise, filters, throats] --> R[recipes.ts<br/>name, length, loudness] --> K[tools/sounds/pack.mjs<br/>pack.ts, real-ambience.mp3, pack-ambience.mp3] --> G[register.ts<br/>factory per id]
```

Ids start with `ambience.`. Recorded: traffic, tower-wind, awning-rain, surf, generator, children, football, church-bell, cheer. Computed: room, davul-zurna, street-band, fans (vowels, never words).
`db` = loudness of both kinds. After a change of a recipe run `node tools/sounds/pack.mjs`. The tests render every recipe in node and check peak and loudness.
