# Shared parts

`stretch.ts` draws one stretch from `lines.json`; the data were measured from the map (roads and rails cut the gaps).

```mermaid
flowchart LR
  j[lines.json] --> s[stretch.ts] --> fortress[@kit/fortress]
```
