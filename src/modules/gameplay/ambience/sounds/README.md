# sounds: computed, registered into `audio`

```mermaid
flowchart LR
  D[dsp.ts<br/>noise, filters, throats] --> R[recipes.ts<br/>name, length, loudness] --> G[register.ts<br/>bake in a worker, factory per id]
```

Ids start with `ambience.`. Loops: traffic, shop-music, tower-wind, awning-rain, surf, room, davul-zurna,
street-band, fans, generator. Single calls: market-cry, children, football, church-bell, cheer. Voices are
vowels only, never words. The tests render every recipe in node and check peak and loudness.
