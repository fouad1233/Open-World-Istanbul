# tools/lib

```mermaid
flowchart LR
  A[shot.mjs] & B[other tools] --> D["devServer()<br/>find the one on port 5173 or start it"] --> V[Vite]
  A --> S["browserSlot()<br/>at most 3 browsers on this machine"]
  A --> P["patiently()<br/>the work in its own process, a command waits 4 minutes at most"]
  A --> L["launchBrowser()<br/>Chromium with WebGPU, faster software driver if there is one"]
```

Dozens of tools running at the same time share one server. Its state is in `owi-5173` in the system's temporary folder; log: `vite.log`.
Without a graphics card, drawing costs processor time. `browser.mjs` therefore looks for a faster build of the software driver and, where it finds one, starts a hard-linked copy of the browser with it (`owi-browser-…` in the temporary folder). `OWI_CHROMIUM=<program>` names another browser.
