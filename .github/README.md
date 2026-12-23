# .github — what GitHub does with this repository

```mermaid
flowchart LR
  W[working branch<br/>many small commits] -->|pull request| C[check.yml<br/>types, borders, tests]
  C --> M[main]
  M --> C2[check.yml] & P[pages.yml<br/>vite build] --> S[(GitHub Pages<br/>the playable game)]
```

`pages.yml` needs two decisions of the owner: *Settings → Pages → Source: GitHub Actions*, and either a public repository or a paid
plan, because GitHub publishes private repositories only on paid plans. The build uses relative URLs, so the same `dist` folder
also runs on itch.io or on any web server.
