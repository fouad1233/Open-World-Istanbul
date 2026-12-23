# atlas/ask — tables to answers

```mermaid
flowchart LR
  CLI[cli.mjs] --> F[find.mjs<br/>names] & C[city.mjs<br/>near, building, footprint, ground, road] & P[plan.mjs<br/>piece, district, stats] & K[code.mjs<br/>module, service, event, kit, prop, who]
  F & C & P & K --> O[out.mjs: text or JSON]
  C --> W[where.mjs<br/>position, tile, outline]
```

A command is `(db, out, args, options)`. It writes with `out.line`, `out.fact` and `out.rows`; rows are cut at `-n` and say how many are left, the JSON gets the values behind them. Keep a row on one line and leave out what is empty: readers pay for every word.
