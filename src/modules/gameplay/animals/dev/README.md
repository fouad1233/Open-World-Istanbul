# Viewer

```mermaid
flowchart LR
  Z[zoo.html, zoo.ts<br/>exhibits next to a 1.75 m figure] --> K[@kit/animal]
  S[scene.html, scene.ts<br/>square, sky, street with running brains] --> L[../life, ../brains] --> K
  T[touch.html, touch.ts<br/>somebody strokes an animal] --> R[rehearsal.ts<br/>person and animal without a game] --> H[../touch] --> K
  R --> TT[../touch/touch.test.ts]
```

`npm run -s shot -- page src/modules/gameplay/animals/dev/zoo.html --query "kind=cat&coats=1"` and `.../scene.html --query "scene=square&seconds=20"`. The queries are explained at the top of each file.
