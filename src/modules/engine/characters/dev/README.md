# characters/dev — the crowd on an empty plane

```mermaid
flowchart LR
  Q[query: show, n, eye, sun] --> C[crowd.ts<br/>who stands where] --> S[stage.ts<br/>renderer, sun, jobs without workers] --> M[the real module]
```

```bash
npm run -s shot -- page src/modules/engine/characters/dev/crowd.html --query "show=walk&n=200" --size 1280x720 -o /tmp/crowd.png
npm run -s shot -- page src/modules/engine/characters/dev/crowd.html --query "show=hero" --tour views.txt -o /tmp/people.png   # many pictures, one browser
```

A line of `views.txt`: `above show=walk n=300 eye=14 z=12`. `show` = `walk`, `sheet` (`kind=tourist`), `close`, `hero`, `levels` (`near=2 middle=4` forces the far
bodies), `leak`. `debug=color|normal` draws what the light works with, `bench=1` reports `card`, milliseconds of the card for one picture, `shader=1` leaves the shader code in `window.shader`.
`pose=idle,sit,walk` gives the people of a `sheet` or `close` something to do, `wear=headscarf,long-skirt` takes only those who wear this, `turn` turns them, `aim` is the height the camera looks at. `debug=relief` shows folds and threads without light.
The shadow map covers 8 m (`walk`: 30 m; `shadows=` changes it) with the bias of the game; with coarser texels every shirt gets wavy bands.
