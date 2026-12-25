# view — what a mission shows

```mermaid
flowchart LR
  A[Attempt, StartPoints, Race] --> I{{StageView}}
  I --> G[game-view.ts] --> M[marks.ts<br/>columns, circles, arrows, rings] & B[board.ts<br/>clock, rows, 3-2-1]
  G --> GH[ghost skin] & R[ramp: job + collider]
  I --> N[blankView: tests]
```

Two materials per look, shapes shared: a mark costs two or three draw calls, and few are ever in sight. The light is weaker at night because the exposure opens.
