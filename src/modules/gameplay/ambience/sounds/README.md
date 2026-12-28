# sounds: computed, registered into `audio`

```mermaid
flowchart LR
  D[dsp.ts<br/>noise, filters, throats] --> R[recipes.ts<br/>name, length, loudness] --> K[tools/sounds/pack.mjs<br/>pack.ts + pack-ambience.mp3] --> G[register.ts<br/>factory per id]
```

Ids start with `ambience.`. Loops: traffic, tower-wind, awning-rain, surf, room, davul-zurna,
street-band, fans, generator. After a change of a recipe run `node tools/sounds/pack.mjs`. Single calls: market-cry, children, football, church-bell, cheer. Voices are
vowels only, never words. The tests render every recipe in node and check peak and loudness.
