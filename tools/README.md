# tools

```mermaid
flowchart TB
  geo[geo<br/>OSM + elevation → world files] --> pub[(public/worlds)]
  atlas[atlas<br/>project database: what is where?] --> agent[developer or agent]
  qa[qa<br/>pictures, type and architecture checks] --> agent
  ref[ref<br/>reference photographs to look at] --> agent
  lib[lib<br/>shared development server] --> qa
```

| Command | Purpose |
| --- | --- |
| `npm run -s atlas -- help` | ask about the project and the map |
| `npm run -s shot -- model/game ...` | see it |
| `npm run -s typecheck -- <path>` | type errors of your own folder only |
| `npm run -s check -- <path>` | architecture rules |
| `python tools/geo/...` | compile the map again |
| `python tools/music/build.py <cache>`, `bank.py <cache>` | recordings and single notes for the radio |
