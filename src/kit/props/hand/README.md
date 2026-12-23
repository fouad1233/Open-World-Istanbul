# kit/props/hand

Things a person holds: simit, tea glass, phone, fishing rod, broom, bags, tools, weapons. The origin is the grip.

```mermaid
flowchart LR
  hand[hand/*.ts] --> index[props/index.ts] --> user["characters.hold(prop)"]
```
