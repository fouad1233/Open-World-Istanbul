# kit/rooms — parts shared by the public rooms

Counters, shelves with invented goods, tea trays and the "pay at the counter" helper that shops, tea houses, restaurants and
other rooms of `content/interiors` have in common. Opened on request for the author of the public interiors, who owns this folder.

```mermaid
flowchart LR
  B[ModelBuilderApi] --> R[rooms<br/>counters, shelves, goods, trays]
  C[GameContext] --> P[small helpers<br/>pay at the counter]
  R & P --> I[content/interiors/*]
  F[kit/props · furniture library of the interiors module] -. draws single pieces, not repeated here .-> I
```

Rules: imports only `@contracts`, `@core` and `@kit`; building parts are pure functions, helpers take the `GameContext` as an argument;
one line of TSDoc per export.
