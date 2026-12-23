# hamam: hot room of a bathhouse

Eight-sided warm stone under a dome with star-shaped lights, basins with brass taps, clogs and towels.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, scrub, steam] --> P[parts.ts<br/>starDome, warmStone, kurna, lantern]
  I -->|heal, stamina, home:washed| H[player]
  I -->|benches, pose| K[kit/rooms]
```

The plan has no ceiling: `starDome` draws the flat ring, the drum and the dome. Every star is a glowing plate just inside the shell; one cold light in the dome stands for all of them.
