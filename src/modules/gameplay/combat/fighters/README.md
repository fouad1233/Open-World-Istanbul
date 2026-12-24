# fighters — people who fight

```mermaid
flowchart LR
  W[(wanted: police)] & G[gangs.ts<br/>quarrels in back streets] -->|combat.engage| F[fighter.ts<br/>looks, walks, shoots, reloads]
  T[tactics.ts<br/>pure: next move, rhythm, danger] --> F
  F -->|follow, goto, attack| N[(npcs)]
  F -->|shoot| S[(shots)]
```

- `tactics.ts` decides, `fighter.ts` does. Hits are drawn by chance from distance, speed, crouching and skill; the bullet then really flies there, so walls and cars protect.
- Walking uses the command `follow`: it comes to a distance and keeps facing the target.
- Quarrels: every few minutes at night, rarely by day, never while the police are after the player; two against two, words first. Test: F3 → *Combat* → *quarrel*.
