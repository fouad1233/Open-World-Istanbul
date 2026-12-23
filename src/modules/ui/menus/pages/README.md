# pages — what the menus show on their stage

Every page is a function that returns a `MenuPage` (`@contracts/ext/menus.ts`): it fills the empty host element when it opens and may return a clean-up function.

```mermaid
flowchart LR
  M[screen.ts] -->|"open(host)"| P["settings · controls · cheats · credits · status"]
  P -->|rows.ts, dom.ts| H[host element]
  P -.->|clean-up| M
```
