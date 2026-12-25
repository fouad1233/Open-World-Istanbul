# npcs/mind/tasks — the tasks

```mermaid
flowchart LR
  walk[walk.ts<br/>Stroll, Errand, Together, Wait] --> act[act.ts<br/>Pause, Station, Sit]
  danger[danger.ts<br/>Flee, Freeze, Call, Fight, Down, Gawk]
  ordered[ordered.ts<br/>Ordered, Chat] --> danger
```

`carryOn` in `walk.ts` chooses what comes next: something postponed, the party, or the next walk.
