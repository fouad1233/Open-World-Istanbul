# stage — missions without a game

```mermaid
flowchart LR
  T[missions.test.ts] --> PL[play.ts] --> F[fake-game.ts<br/>all services as stubs that count] & A[autopilot.ts]
  A -->|reads missions.waiting, obeys| F
  F -->|left| T
```

The autopilot knows every kind of `MissionWait` and does it: walks to the place, uses the prompt, gets in, presses the key, drives through the gates. Only a bare `m.until(...)` tells nobody what to do; use one of the named calls or give it a timeout.
