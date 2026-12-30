# Contributing

Türkçesi: [`CONTRIBUTING.tr.md`](CONTRIBUTING.tr.md). Issues may be written in Turkish or English; code, documents and pull requests are English.

```mermaid
flowchart LR
  P[You know a place] -->|film and location| I[Issue]
  F[You found a fault] -->|picture| I
  I -->|"I take this"| B[Branch in your fork<br/>you, or your agent]
  B -->|npm run report| R[Pull request into develop]
  R --> G[GitHub runs the same checks] --> L[A maintainer looks<br/>at pictures, then at code] --> M[Merged<br/>in the game with the next version]
```

| You want to | Do this | You need |
| --- | --- | --- |
| show a place that is missing or wrong | [1. Show a place](#1-show-a-place) | a phone |
| tell us what is broken | [2. Report a fault](#2-report-a-fault) | a picture |
| build something | [3. Build](#3-build) | Node 22, or an agent that writes code |

**You work with an agent?** Open this repository in it and say what you want in your own words, for example: *"Read AGENTS.md. I want my school in the game. What do I have to do?"* or *"Take issue 123 and build it."*
Its part of the rules is section 10 of [`AGENTS.md`](AGENTS.md): it has to explain every step to you, and it publishes nothing in your name before you have seen it.

## 1. Show a place

You film, somebody else can build. The campus of Gebze Technical University came into the game this way: a walk of 14 minutes with a phone, most places right to half a metre.

1. **Film it.**
   - Walk slowly, phone upright in front of your chest, no zoom. Turn slowly too. Several films of one to three minutes are better than one of fifteen.
   - Begin at a spot that is easy to find on a map: a gate, a crossing, the corner of a building. Show the whole height of the buildings once.
   - Go all the way round if you may. At the end film what makes the place: signs, colours, the ground, the trees. Inside only where you are allowed to.
   - Daylight, no rain. The original file, not one that went through a messenger: those are too small to measure in.
   - **Leave out** faces from nearby, number plates, homes and gardens, children, and every military or security area.
   - **A school:** ask the school first and film when no pupils are there. A film with pupils in it is not shared; film again.
2. **Put it on a drive** (Google Drive, OneDrive, ...) and share it: *anyone with the link can view*. **The issue is public, so everybody can open this link.** Share only a film that you would show to everybody. Otherwise write *link on request* in the form and give it only to the person who builds.
3. **Note the location.** On [openstreetmap.org](https://www.openstreetmap.org) right-click the spot where the film begins, *Show address*: two numbers like `40.80908, 29.36520`. The same for the end.
4. **Open an issue** (you need a free GitHub account) with the form [*A place*](https://github.com/fouad1233/Open-World-Istanbul/issues/new?template=place.yml). It asks for the location, the link, the route and who shall build it:
   - *I do it, or my agent*: go on with [3. Build](#3-build).
   - *Somebody else may*: the issue gets the label `help wanted` and waits for somebody who takes it. When that will be nobody can promise.
5. **Say what is wrong.** When the pull request shows its pictures, compare them with your memory. Nobody else can do that as well as you. Turkish is fine.

The film stays yours. It is only looked at and measured; no picture from it enters the game, the repository or a pull request. When the place is in the game, stop sharing it.

## 2. Report a fault

Form [*A fault*](https://github.com/fouad1233/Open-World-Istanbul/issues/new?template=fault.yml): what you saw, where (`F3` in the game shows the location and what the graphics card does), what you expected, a picture with the fault marked, device and browser. One fault, one issue. Search first: somebody may have seen it already.

## 3. Build

### Before the first line

1. **No work without an issue.** Take one with the label [`help wanted`](https://github.com/fouad1233/Open-World-Istanbul/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) or open one.
2. **Claim it:** write the comment `I take this`; the issue is then assigned to you. One issue at a time; a claim without a branch or a word for 14 days is free again.
3. **Read** [`AGENTS.md`](AGENTS.md) (the rules of the code, ten minutes) and the README of the folder you will change. For a place also [`docs/district-guide.md`](docs/district-guide.md) and, with a film, [`docs/from-film-to-model.md`](docs/from-film-to-model.md).

```bash
# fork the repository on GitHub, then
git clone https://github.com/<you>/Open-World-Istanbul.git && cd Open-World-Istanbul
git remote add upstream https://github.com/fouad1233/Open-World-Istanbul.git
git fetch upstream develop
git switch -c feature/123-short-name upstream/develop      # fix/123-short-name for a fault
npm install && npm run dev                                 # http://localhost:5173
npm install -g playwright && npx playwright install chromium      # once, for the pictures; it is a tool of your computer, not a package of the project
```

### What is refused, always

| | Because |
| --- | --- |
| films, frames of films, photographs, screenshots of other maps in the repository | privacy and other people's rights |
| ready-made models (`.glb`, `.fbx`, ...) | everything is modelled in code: [`src/kit/model`](src/kit/model/README.md) |
| anything NC, ND or SA, anything without author, licence and source in [`docs/LICENSES.md`](docs/LICENSES.md) | the game may be sold one day |
| real brands, logos, emblems, private persons | invented names, as everywhere in the game |
| measurements or models from Google Maps or Street View | their terms forbid it. Films of your own, OpenStreetMap, municipal and encyclopaedic sources are fine |
| new npm packages | the three that are there are enough |
| tests that are skipped, deleted or made softer | a red test is a finding |
| map files changed by hand | only [`tools/geo`](tools/geo/README.md) writes them, from `worlds/` |
| modules or content folders that import each other | they talk through services and events |

Changing an existing line of `src/contracts` needs the word of a maintainer in the issue **first**.

### The checks

One command knows what your change needs, runs it and writes the report:

```bash
git commit ...                                             # it judges commits, not open files
npm run -s report -- --base upstream/develop               # result: shots/report.md
```

| You changed | It runs |
| --- | --- |
| anything | limits (the table above), type check, rules of the architecture |
| a district | its tests, the tests of landmarks, streets and passages, `landmark lint` |
| a module | the tests of its folder |
| `contracts`, `core`, `kit`, the map, the build | all tests, five to ten minutes |
| documents only | no tests |

Something says `FAIL`: repair it, commit, run it again. A failure that was there before you is worth an issue of its own; say so in the pull request.

**What no command can see, you have to look at.** Pictures belong in the text of the pull request, not into the repository. A person has to drop them into the editor on github.com; no command can do that:

| You changed | Show |
| --- | --- |
| a place | before and after from the same spot at eye height, two spots or more; one at night if it has lamps |
| a vehicle | the model from four sides, and in a street |
| sky, water, light, streets, plants | before and after at three places that differ, and numbers from `npm run -s profile` |
| the interface | Turkish and English, computer and phone |
| behaviour: driving, people, police | what `npm run -s play` said, or a short film of the game as a link |
| sounds | where to hear it; source and licence |

```bash
npm run -s shot -- game --at 40.80908,29.36520 --heading 272 --height 1.6 --draft       # the same line on develop and on your branch: before and after
npm run -s shot -- model src/content/districts/<id>/landmarks/<name>.ts --views front-right,back-left,eye-front
```

### The pull request

- Into **`develop`**, never into `main`. One issue, one pull request. If it can stand in parts, send parts.

  ```bash
  git push -u origin feature/123-short-name
  gh pr create --repo fouad1233/Open-World-Istanbul --base develop --title "..." --body-file pr.md       # or the button on github.com
  ```
- The title says what changes for the player: *The underpass of the campus is where it belongs*, not *update district.json*.
- Fill in the form completely: reason, issue, pictures, report, what you did not try. The report is pasted as it was written. GitHub checks the text as well as the code.
- **Not tried** is the honest part: *nobody drove past it at night*, *the back is a guess, the film does not show it*. A gap that is named is fine, a gap that is found later is not.
- After the first review push new commits, do not rewrite old ones, and run the report again.

What happens then: for your first pull request a maintainer has to start the checks once. When they are green, somebody looks at the pictures, then at the code, and answers in the pull request. Maintainers merge; the issue closes with the next version, which names it.

### For maintainers: five minutes

1. Are the checks green? If not, stop: the log says what is missing.
2. Pictures: same spot before and after, would somebody who lives there recognise it, does anything float, flicker or stand in the road?
3. *Not tried*: is one of the gaps a reason to wait?
4. Files: only the folder of the issue? `to be judged` in the report?
5. Squash and merge into `develop`, thank by name, `Fixes #n` closes the issue with the release.

## Your work and its licence

What you send in is your own work, or comes from a source named in `docs/LICENSES.md`. You keep your rights to it. With the pull request you allow the owner of this project to use it, to change it and to pass it on as part of Open World Istanbul, free of charge and without an end date, also in a version that is sold. If you cannot agree to that, please do not send it.

## How we talk

Friendly, short, about the thing. Whoever opens an issue has given us time; whoever reviews has too.
