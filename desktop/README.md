# desktop

The game as a program for Windows and Mac. A small Electron shell shows the finished web build from inside the program: no browser, no server, no internet.

```mermaid
flowchart LR
  web[vite build<br/>dist/] --> pack
  subgraph shell[the shell, runs on the player's computer]
    main[main.cjs<br/>one window] --> serve[serve.cjs<br/>owi://game/...]
    main --> memory[window-memory.cjs<br/>size, place, full screen]
    main --> menu[menu.cjs<br/>Mac only]
    main --> card[card.cjs<br/>WebGPU, WebGL2 or neither]
    main -. "--smoke=folder" .-> smoke[smoke.cjs<br/>plays the first minute]
    pre[preload.cjs<br/>full screen of the window] <--> main
    serve --> page[the game, unchanged]
    pre --> page
  end
  shell --> pack[pack.mjs<br/>@electron/packager]
  icons[icons.mjs<br/>.ico, .icns] --> pack
  pack --> zip[(one zip per system)]
  zip --> smoke
  smoke --> pictures[(pictures, log.json)]
```

| File | Job |
| --- | --- |
| `main.cjs` | window, one instance, F11, strong graphics card, links to the outside, saving at closing, messages |
| `serve.cjs` | address of the game and the files behind it. **Never change the address or the name of the player's folder in `main.cjs`: saves belong to both** |
| `preload.cjs` | the only code beside the page. The page asks for full screen as in a browser, the window does it, so Escape stays the pause key |
| `card.cjs` | asks the page which card draws, as the game itself does |
| `window-memory.cjs` | `window.json` in the player's folder; a window whose screen is gone comes back to the middle |
| `menu.cjs` | no menu on Windows, three short ones on a Mac |
| `words.cjs` | what the shell itself says, in both languages |
| `smoke.cjs` | the test, see below |
| `pack.mjs` | web build + shell + icons → program → zip; removes 50 languages of Chromium, signs on a Mac |
| `icons.mjs` | icon files from `public/icons/icon-512.png` |
| `Beni oku - Read me.txt` | lies beside the program: how to open it the first time |

## Build it here

```bash
npm run build                      # in the main folder: dist/
cd desktop && npm ci
npm start                          # the shell with ../dist, without packing
npm test                           # paths, music, window, icons
node pack.mjs                      # a program for this machine in desktop/dist
node pack.mjs --platform darwin --arch arm64 --zip     # needs a Mac; --platform win32 --arch x64 --zip needs 7-Zip
```

`desktop/dist` and `node_modules` stay out of git. Versions are exact; a new version of the game changes `version` in `package.json` (0.9.0 becomes "0.9" in the names).

## The workflow

`.github/workflows/desktop.yml`, started by a push to a branch `release/desktop-*` or by hand:

1. builds the web game once, on Linux;
2. packs it on Windows and on two Macs (Apple chip, Intel), each in its own job, and uploads the zip as it is;
3. unpacks that same zip, starts the program with `--smoke=smoke` and lets it play;
4. uploads pictures and `log.json`, also when the test fails.

```bash
git push origin <commit>:refs/heads/release/desktop-v0.8
gh api "repos/<owner>/<repo>/actions/runs?branch=release/desktop-v0.8" --jq '.workflow_runs[0].html_url'
```

The zips lie at the bottom of the page of the run (90 days, only for people who are signed in to GitHub).

## The test

`"Open World Istanbul" --smoke=<folder>` opens the game with an empty player's folder, waits for the start screen, presses *Yeni oyun*, waits until the street stands, counts pictures for ten seconds, writes three pictures and `log.json` (system, card, WebGPU or WebGL2, seconds, pictures per second, errors of the page) and ends with 0 or 1. 1 means: no city after 25 minutes, the page died, a module does not run, or the middle of the picture has only one colour.

The switches for machines without a graphics card stand in the workflow, not in the program: a player never gets them.

## The first start of a program without a paid signature

| | What the player sees | What to do |
| --- | --- | --- |
| Windows 10, 11 | "Windows protected your PC" / "Windows kişisel bilgisayarınızı korudu" | extract the zip first, then *More info → Run anyway* / *Ek bilgi → Yine de çalıştır* |
| Windows 11 with Smart App Control on | the program is blocked and there is [no way around it for a single program](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003) | switch Smart App Control off, or play in the browser |
| macOS 15 to 27 | "Open World Istanbul" Not Opened / Açılmadı | *Done*, then System Settings → Privacy & Security → Security → [*Open Anyway*](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac) and the password. In Turkish: *Bitti*, Sistem Ayarları → Gizlilik ve Güvenlik → *Yine de Aç* |

It is asked once. What ends the question: on a Mac membership of the Apple Developer Program (99 dollars a year) and notarisation, on Windows a certificate and some time, or the Microsoft Store.

## Traps

- On Windows, Chromium gives WebGPU the card it runs on itself and ignores what the page asks for. The switch `force_high_performance_gpu` in `main.cjs` is what brings the strong card of a laptop into play.
- The game saves when it is no longer seen. A window that simply closes takes the page with it before the save is written, so `main.cjs` hides it first and closes it a second later.
- The radio jumps into the middle of songs. Chromium only does that when the answer carries its length (`Content-Length`).
- `caches.put` takes only http and https addresses as keys. A cache of the game that uses its own address as the key stays empty in here, without an error message.
- Electron without a signature does not start on Apple silicon at all; the free one of `codesign --sign -` is enough.

## Missing for Steam

- An account (100 dollars per game), 21 days of waiting after the payment, a page with pictures and texts in both languages, an age rating form.
- Upload with `steamcmd`: the folders in `desktop/dist`, not the zips. Steam starts programs without the questions above.
- Steam's own window over the game (Shift+Tab), achievements and saves in the cloud need the Steamworks library in the shell. For the saves alone it is enough to name the player's folder in the settings of Steam Cloud.
- Glyphs and defaults for a controller, and a test on the Steam Deck (a Linux build comes out of `pack.mjs --platform linux`, untested).
