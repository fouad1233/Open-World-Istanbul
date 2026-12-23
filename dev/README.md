# dev — development pages

```mermaid
flowchart LR
  T["npm run -s shot -- model file.ts"] --> V[viewer.html + viewer.ts] --> K[kit: buildModel + createModel] --> P[PNG]
  I[developer's browser] -->|"/dev/viewer.html?src=/src/..."| V
```

`viewer.html?src=/src/content/vehicles/x/index.ts&views=front-right,back-left&lod=1&night` shows one model; without `shot` the mouse turns it.
The default export may be any object with `build(b, { lod })` (landmark, vehicle, interior) or a plain function. The orange figure is 1.75 m tall.
`eye=x,y,z&focus=x,y,z` puts the camera anywhere, for example at eye level in a street. It is lit by a sun and the open sky of `sky.ts`. Weather through `--query`: `wet=1`, `snow=1`, `wind=12`, `time=3`, together with `--night` as you like.
