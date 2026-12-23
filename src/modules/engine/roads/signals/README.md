# roads/signals — traffic lights

```mermaid
flowchart LR
  N[nodes with a light] --> C[clusters.ts<br/>one junction] --> A[approaches.ts<br/>roads that arrive] --> P[plan.ts<br/>phases, colour at a time] --> B[signal-box.ts<br/>posts, queries]
```

- Lights within 38 m work together. A road between two of them is the inside of the junction and has no light of its own.
- Roads that run side by side (22°) or face each other (40°) are green together, all others one after the other: green 20–35 s, yellow 3 s, all red 2 s. Facing traffic that turns left has to wait for a gap.
- A light in the middle of a street gets an empty phase of 14 s: then people cross.
- Nothing runs: the colour is a function of `ctx.time.elapsed` and the place of the junction.
- The stop line is an estimate from the widths of the roads; the painted one is 4 m away in the median. Whoever needs it exactly looks for a `stop` mark near `post.position`.
