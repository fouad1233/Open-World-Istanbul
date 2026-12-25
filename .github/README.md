# .github — what GitHub does with this repository

```mermaid
flowchart LR
  W[working branch<br/>many small commits] -->|pull request| C[check.yml<br/>types, borders, tests]
  C --> M[main]
  M --> C2[check.yml]
  W -->|started by hand after a check| P[pages.yml<br/>vite build] --> S[(GitHub Pages<br/>the playable game)]
```

`pages.yml` runs on the default branch only, because GitHub allows no other branch to deploy (*Settings → Environments → github-pages*).
The build uses relative URLs, so the same `dist` folder
also runs on itch.io or on any web server.
