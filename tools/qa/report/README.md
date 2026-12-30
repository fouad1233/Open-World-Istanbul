# tools/qa/report — the rules a pull request is judged by

`../report.mjs` puts them together: `npm run -s report`. GitHub runs the same command on every pull request from outside, with its text (`.github/workflows/contribution.yml`).

```mermaid
flowchart LR
  G[git diff<br/>develop to branch] --> D[due.mjs<br/>which tests] --> T[vitest]
  G --> L[limits.mjs<br/>what never comes in,<br/>what somebody has to look at]
  B[text of the pull request] --> X[text.mjs<br/>complete enough to judge?]
  C[typecheck, check, landmark lint] --> R
  T & L & X --> R[(shots/report.md<br/>table, commit, complete or not)] --> B
```

| File | Job |
| --- | --- |
| `due.mjs` | tests by the folders that changed; `contracts`, `core`, `kit`, the map and the build need all of them |
| `limits.mjs` | refused: films, frames, ready-made models, new packages, silent tests, map files by hand, assets without author and licence, `Math.random()` in the world. To be judged: changed contracts, changed rules, several districts at once, more than 4000 lines |
| `text.mjs` | the five headings of `.github/PULL_REQUEST_TEMPLATE.md`: reason, issue, pictures before and after, report of the last commit, what was not tried; all promises ticked |

A rule that turns out too strict or too soft is changed here and in `CONTRIBUTING.md` together, with its test.
