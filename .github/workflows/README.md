# workflows — what GitHub does with this repository

```mermaid
flowchart LR
  D[develop<br/>many small commits] -->|pull request| C[check.yml<br/>types, borders, tests] --> M[main]
  M --> C2[check.yml]
  M -->|started by hand| P[pages.yml<br/>vite build] --> S[(GitHub Pages<br/>the playable game)]
  R[release/desktop-*] -->|push| K[desktop.yml<br/>packs the program, starts it<br/>on real Windows and Mac machines] --> Z[(zips, kept for 90 days)]
```

- `pages.yml` publishes exactly the commit it is given, but it can only be started from the branch that *Settings → Environments → github-pages* allows.
- The build uses relative URLs, so the same `dist` folder also runs on itch.io, on any web server and in the [desktop program](../../desktop/README.md).
- This page must not move up to `.github/README.md`: GitHub would show it on the front page of the repository instead of the main README.
