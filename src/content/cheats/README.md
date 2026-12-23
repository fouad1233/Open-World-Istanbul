# cheats

Codes typed while playing, as in the great open-world games of 2004: a Turkish word that is easy to remember plus an alias in the style of that time.

```mermaid
flowchart LR
  city["city/<br/>player, vehicles, driving, world,<br/>people, police, weapons, fun"] --> M[cheats module]
  places["places/<br/>25 famous places"] --> M
  M --> P[powers, bring, rain, disco] -.->|"ctx.services.get('cheats')"| city
```

A pack is a folder whose `index.ts` exports `CheatDef[]`. To add a cheat, add an entry to a list; nothing else has to be changed.

- `code`, `aliases`: capital letters A-Z only. No code may contain another one, a test of the module checks this. Avoid `m`, `i`, `p`, `f` as second letter: they open panels.
- `needs`: services without which the player reads that this is not in town yet.
- `toggle` + `group`: a switch; only one of a group is on. `throw sorry(tr, en)` (or any `CheatExcuse`): it cannot work right now.
- What a cheat may use besides the services of the game: `src/contracts/ext/cheats.ts`.
