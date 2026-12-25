# Parts shared by the landmarks of Galata

```mermaid
flowchart LR
  E[elevation.ts<br/>bayPlaces, windows, band] --> H[Doğan, Crimea, lodge, gate, Neve Shalom, SS Peter and Paul]
  I[instruments.ts<br/>guitar, darbuka, drumKit] --> M[music shops]
```

- `elevation.ts`: windows for large closed walls. `bayPlaces` spreads them along a wall of a plan, `windows` draws every pane on its own (each room lights up by itself at night)
  and all frames as one instanced part; `band` runs a moulding round the plan. Plans list their corners from left to right as seen from outside, like `kit/houses`.
- `instruments.ts`: a guitar is 1 m tall and hangs from its head; drums stand on y = 0.
