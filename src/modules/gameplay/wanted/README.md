# wanted — the police

Service `wanted` (contract: `life.ts` + [`ext/wanted.ts`](../../../contracts/ext/wanted.ts)). Five stars, fair and escapable.

```mermaid
flowchart TB
  C[(combat, vehicles, shops,<br/>npcs, animals)] -->|crime, combat:hit, vehicle:stolen| S[system.ts]
  S --> W[law/witnesses.ts<br/>who saw it?] -->|officer: at once<br/>telephone: 5 to 9 s| F[law/case.ts<br/>heat, stars, phase]
  F --> D[dispatch.ts<br/>who is missing? from where?] --> U[units/<br/>officers, cars, blocks,<br/>helicopter, boats]
  U -->|sees| F
  U -->|hand on the shoulder| A[arrest.ts<br/>tea money, station, fine]
  P[patrols.ts<br/>tea, crossing, patrol car] -.->|recruited| D
  F & U --> V[view.ts<br/>line under the stars, radar]
  R[law/rules.ts<br/>all numbers] --> F & D & A
```

| File | Job |
| --- | --- |
| `system.ts` | the service, what counts as a crime, clothes and cars that change |
| `scene.ts` | what every unit is told, `Unit`, the `Eye` |
| `places.ts` | hidden lanes, road blocks ahead, closed bridges, police stations |
| `dispatch.ts` | the control room |
| `arrest.ts` | bribe, curtain, police station |
| `patrols.ts` | the police of every day |
| [`law/`](law/README.md), [`units/`](units/README.md), [`sim/`](sim/README.md) | rules, people and vehicles, simulated chases |

## The stars

| | Who comes | Shots |
| --- | --- | --- |
| 1 | officers on foot, a patrol car that stays behind | none |
| 2 | two cars that ram now and then, a motorcycle | only at somebody with a gun in the hand |
| 3 | three cars, road blocks with spikes | yes |
| 4 | armoured trucks with the special unit, helicopter with searchlight | yes |
| 5 | water cannon, more trucks, bridges closed | yes, from the air, too |

On the water boats of the coast guard come instead of cars.

## Losing them

- Nobody looks for 2.5 s: the stars blink. Then `ESCAPE` seconds, faster outside the red area, in other clothes, in another car, behind a door.
- A respray while they search ends it at once. At one and two stars the officer may take tea money (75 % and 50 %).
- The helicopter searches only where its light falls, leaves for fuel after 70 s and needs 60 s.
- `emote` (B) raises the hands. Death, a police station and `set(0)` clear everything.

## For other modules

```ts
wanted.crime('theft', position, victim);     // counts when somebody saw it
wanted.phase; wanted.searchArea; wanted.escape;
```

A blip can carry `radius` (search area); the map module may draw it as a circle. The stars blink through `:root[data-police-search]`, the only rule in `wanted.css` that touches an element of the HUD.

**Debugging:** F3 → *Police*: one star more, clean record, *they lose sight*, state of the case. No cars come? `roads`, `drivers` and `vehicles` must be loaded; the log group `wanted` names what failed. Tables: `npx vitest run src/modules/gameplay/wanted --silent=false`.
