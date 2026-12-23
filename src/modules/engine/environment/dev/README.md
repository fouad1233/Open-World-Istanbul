# environment / dev

Sky, weather, shadows and lamps without the city: a square with test spheres, a street with 200 lamps, hills 3 to 38 km away.

```mermaid
flowchart LR
  U[address parameters] --> P[playground.ts] --> K[small Kernel<br/>jobs, render, environment, lights]
  K --> S[show view] --> SH[(window.__shot)]
```

| File | Job |
| --- | --- |
| `index.html`, `playground.ts` | the page; parameters are the fields of `View`, plus `set=empty` for the bare plain |

```bash
npm run -s shot -- page src/modules/engine/environment/dev/index.html --query "time=19.6&heading=290&pitch=10"
```

By hand: open the page without `shot`, then `await playground.show({ time: 22, weather: 'rain', run: 2 })` in the console.
