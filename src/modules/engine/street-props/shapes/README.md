# street-props/shapes

```mermaid
flowchart LR
  K["kind: 'bin-litter', 'kiosk#1', '@stop-bus', '@light:green'"] --> KI[kinds.ts<br/>kit prop or own variant] --> B[build.ts]
  B -->|buildShape| P["PropShape: 3 levels, signs, lights,<br/>colliders, spots"] --> M[main thread]
  B -->|footOf| F[ground it takes] --> PL[planner]
```

- `id#seed` = another look of a kit prop; `@name:options` = a variant defined in `kinds.ts`.
- Signs that begin with `{0}`, `{1}` are placeholders: every copy brings its own lines (`PlacedProps.texts`).
- The states of a light follow each other in `LIT`; the planner always writes the red one.
