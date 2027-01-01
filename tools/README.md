# tools

```mermaid
flowchart TB
  geo[geo<br/>OSM + elevation → world files] --> pub[(public/worlds)]
  atlas[atlas<br/>project database: what is where?] --> agent[developer or agent]
  qa[qa<br/>pictures, type and architecture checks] --> agent
  ref[ref<br/>reference photographs to look at] --> agent
  film[film<br/>measures in a film of a place] --> agent
  trailer[trailer<br/>the film that shows the game: camera, graphics, sound, cut] --> out[(mp4)]
  lib[lib<br/>shared development server] --> qa
```

| Command | Purpose |
| --- | --- |
| `npm run -s atlas -- help` | ask about the project and the map |
| `npm run -s shot -- model/game ...` | see it |
| `npm run -s typecheck -- <path>` | type errors of your own folder only |
| `npm run -s check -- <path>` | architecture rules |
| `npm run -s report` | everything that is due for a branch, as a report for its pull request |
| `python3 tools/film/film.py`, `path.py` | from a phone film to pictures in true colours, the path of the camera and measurements on the map |
| `node tools/trailer/shoot.mjs`, `cut.mjs` | the trailer: films shots from the running game and cuts them with graphics and sound |
| `python tools/geo/...` | compile the map again |
| `python tools/music/build.py <cache>`, `bank.py <cache>` | recordings and single notes for the radio |
