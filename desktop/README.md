# desktop

The game as a program for Windows and Mac. A small Electron shell shows the finished web build from inside the program: no browser, no server, no internet.

```mermaid
flowchart LR
  web[vite build<br/>dist/] --> pack
  subgraph shell["the shell, runs on the computer of the player"]
    main[main.cjs<br/>one window] --> serve["serve.cjs<br/>owi://game/..."]
    main --> memory[window-memory.cjs<br/>size, place, full screen]
    main --> menu[menu.cjs<br/>Mac only]
    main --> card[card.cjs<br/>WebGPU, WebGL2 or neither]
    main -. "--smoke=folder" .-> smoke[smoke.cjs<br/>plays the first minute]
    pre[preload.cjs<br/>full screen of the window] <--> main
    serve --> page[the game, unchanged]
    pre --> page
  end
  shell --> pack["pack.mjs<br/>@electron/packager"]
  icons["icons.mjs<br/>.ico, .icns"] --> pack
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
| `smoke.cjs` | the test, see *The test* |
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

`.github/workflows/desktop.yml` starts with a push to a branch `release/desktop-*`, or by hand from the Actions page once the file is on the default branch:

1. builds the web game once, on Linux;
2. packs it for Windows and for both kinds of Mac, each in a job of its own, signs the Mac programs for free and uploads each zip as it is;
3. unpacks that same zip, starts the program with `--smoke=smoke` and lets it play, then opens it by a double click;
4. uploads pictures and `log.json`, also when a test fails.

```bash
git push origin <commit>:refs/heads/release/desktop-v0.8
gh api "repos/<owner>/<repo>/actions/runs?branch=release/desktop-v0.8" --jq '.workflow_runs[0].html_url'
```

The zips lie at the bottom of the page of the run, for 90 days and only for people who are signed in to GitHub. For everybody else they belong into a release: *Actions → release → Run workflow* puts the zips of the last good runs of `desktop` and `native` there.

## The test

`"Open World Istanbul" --smoke=<folder>` begins with an empty player's folder, waits for the start screen, presses *Yeni oyun*, waits until the street stands, catches the mouse with a click, counts pictures for ten seconds, fills the screen and closes the window as a player does. It leaves four pictures and `log.json`: system, card, WebGPU or WebGL2, seconds until the start screen and the city, pictures per second, errors of the page. It ends with 0 or 1; 1 means no card, no city after 25 minutes, a dead page, a module that does not run, a middle of the picture in one colour, or a window that does not close.

After that the workflow opens the program once more as a player does, by a double click and without any switch, takes a picture of the whole screen, and closes the window.

The machines of GitHub have no real graphics card, so the seconds and pictures per second say nothing about a player's computer:

| Machine | Draws with | Switches |
| --- | --- | --- |
| Windows Server 2025 | the processor (WARP): WebGPU over Direct3D 12, the same way as with a card | `--enable-unsafe-webgpu --ignore-gpu-blocklist` |
| macOS 26, Apple chip | a virtual Metal card | none |
| macOS 26, Intel | nothing: neither the machine nor SwiftShader can draw there. Only the double click is tried, and shows the message of the shell. Through Rosetta on an Apple chip the program had not reached the start screen after twenty minutes | |

The switches stand in the workflow, not in the program: a player never gets them.

## The first start of a program without a paid signature

| | What the player sees | What to do |
| --- | --- | --- |
| Windows 10, 11 | "Windows protected your PC. Microsoft Defender SmartScreen prevented an unrecognized app from starting." | extract the zip first; then *More info → Run anyway*, in Turkish *Ek bilgi → Yine de çalıştır* |
| Windows 11 with Smart App Control on | the program is blocked, and there is [no way around it for a single program](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003) | switch Smart App Control off, or play in the browser |
| macOS 15 to 27 | "“Open World Istanbul” Not Opened. Apple could not verify “Open World Istanbul” is free of malware ..." with *Move to Trash* and *Done* | *Done*; then System Settings → Privacy & Security → Security → [*Open Anyway*](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac) and the password. The button stays for about an hour. In Turkish: *Sistem Ayarları → Gizlilik ve Güvenlik → Güvenlik → Yine de Aç* |

Both ask once. What ends the question: on a Mac the Apple Developer Program (99 dollars a year) and notarisation; on Windows a certificate and some time, or the Microsoft Store.

## Traps

- On Windows, Chromium gives WebGPU the card it runs on itself and ignores what the page asks for. The switch `force_high_performance_gpu` in `main.cjs` is what brings the strong card of a laptop into play.
- The game saves when it is no longer seen. A window that simply closes takes the page with it before the save is on the disk, so `main.cjs` hides it, waits until the page has heard of it, and closes it half a second later.
- The radio jumps into the middle of songs. Chromium only does that when the answer carries its length (`Content-Length`).
- `caches.put` takes only http and https addresses as keys. A cache of the game that uses its own address as the key stays empty in here, without an error message.
- Electron without a signature does not start on Apple silicon at all; the free one of `codesign --sign -` is enough.

## Missing for Steam

- An account, [100 dollars per game](https://partner.steamgames.com/doc/gettingstarted/appfee), [21 days between the payment and the release, and a public "coming soon" page for at least two weeks](https://partner.steamgames.com/doc/gettingstarted/onboarding).
- The [content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey): it also asks what was made with AI.
- Upload with `steamcmd`: the unpacked folders, not the zips. Steam starts programs without the questions above.
- Steam's own window over the game (Shift+Tab), achievements and saves in the cloud need the Steamworks library in the shell. For the saves alone the name of the player's folder in the settings of Steam Cloud is enough: `%APPDATA%/Open World Istanbul`, `~/Library/Application Support/Open World Istanbul`.
- Pictures of the pad's buttons, and a try on a Steam Deck. `pack.mjs --platform linux` makes a Linux program; it has only run in a container.
