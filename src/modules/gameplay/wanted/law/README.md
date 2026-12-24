# law — what the police know

```mermaid
stateDiagram-v2
  clean --> search: a call or an officer reports
  search --> chase: a unit sees the player
  chase --> search: 2.5 s without a glance, the stars blink
  search --> clean: ESCAPE seconds unseen
```

| File | Job |
| --- | --- |
| `rules.ts` | **every number**: heat of a crime, stars, who comes, how fast, how long they search |
| `case.ts` | heat, stars, phase, last place, disguise; pure |
| `incidents.ts` | ten blows are one brawl; matches telephone calls to deeds; pure |
| `witnesses.ts` | officer = at once, passer-by = 5.5 to 9 seconds of telephone, nobody = never happened |

The search clock runs faster outside the search area (1.5 against 0.8), twice as fast in new clothes or another car, and 1.4 times faster behind a door. Until the first unit has arrived it runs at 40 %, and callers report every 4 s where the player is going; after the first sighting the police rely on their own eyes.
