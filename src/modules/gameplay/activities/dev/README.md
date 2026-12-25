# activities/dev — activities without a city

A page for work on the pictures of an activity; loads in seconds.

```mermaid
flowchart LR
  P[preview.ts<br/>stand-in player] --> K[Kernel] --> U[ui, input, interaction] & A[activities] --> S[picture]
```

`npx vite`, then `/src/modules/gameplay/activities/dev/index.html?activity=okey`. Things in the world (models, people, camera) are missing here on purpose: look at them with `npm run -s shot -- game --query activity=kite`.
