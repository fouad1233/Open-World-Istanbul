# cheats/city

The cheat book of the city, one file per chapter.

```mermaid
flowchart LR
  T["tools.ts<br/>whileOn, power, help, sorry, ahead"] --> C["player · vehicles · driving · world<br/>people · police · weapons · fun"] --> I["index.ts<br/>collects all chapters"] --> M[cheats module]
```

`whileOn(start)` is a switch whose `start` returns the way back; `power({...}, {...})` only sets `cheats.powers`. Vehicles are asked for by class and tag, so new ones appear by themselves. Weapons are chosen by kind and price for the same reason.
