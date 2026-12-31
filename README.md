# Fallaskóli

[![CI](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/ci.yml/badge.svg)](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/ci.yml)
[![Reproducible data](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/reproducible.yml/badge.svg)](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/reproducible.yml)
[![Deploy website](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/deploy.yml/badge.svg)](https://github.com/eliaseythorsson/fallaskoli/actions/workflows/deploy.yml)
[![Latest release](https://img.shields.io/github/v/release/eliaseythorsson/fallaskoli?label=release)](https://github.com/eliaseythorsson/fallaskoli/releases/latest)
[![Website](https://img.shields.io/badge/website-fallaskoli--elias.fly.dev-2a6f4e)](https://fallaskoli-elias.fly.dev)

**Self-paced Icelandic grammar and vocabulary practice for pupils in years 8–10.**

Fallaskóli covers inflection of nouns, adjectives, pronouns, numerals and verbs; word classes and case government;
sentence parts and clause types; finding and fixing real errors; spelling and punctuation; idioms, word parts and
register; academic vocabulary (LÍNO-2); reading comprehension; and telling stories. It is designed so that pupils with developmental language disorder benefit without anyone being
singled out. XP, levels, badges, duels and a class view sit on top.

Everything grammatical is **derived, never hand-written**. Every inflected form comes from BÍN, and every sentence
analysis comes from Greynir. A parse guard withdraws any analysis it cannot vouch for, on one rule:
*a wrong question is worse than no question.*

## Quick start

The program is a single HTML file. It needs no install and no network, and it decides where progress lives from
where it was opened:

| Opened as | Progress lives in |
|---|---|
| a file, double-clicked | this browser (`localStorage`) |
| a page on any static web host | this browser (`localStorage`) |
| a page served by `server/server.mjs` | the server, behind a login, merged across devices |

Download the built file from the [latest release](https://github.com/eliaseythorsson/fallaskoli/releases/latest), or
use the [website](https://fallaskoli-elias.fly.dev). To try it as four pupils and a teacher on your own computer, run:

```sh
./scripts/test-together.sh            # or double-click "mac/Start test server.command"
```

The server adds accounts and groups, a leaderboard of improvement, duels, a teacher's view (Skólastofan) and
homework. It can also add optional server-graded questions; see `docs/SERVER.md` and `docs/PRIVACY.md`.

## Building

You need Node 22+ (`.nvmrc`; CI and the container use 22) and Python 3.10+. The grammar libraries ship wheels for x86_64 Linux and macOS only.

```sh
npm ci
npm test                      # unit tests, the quick run (npm run test:all: every test, as CI)
npm run typecheck             # tsc over the // @ts-check modules
node tools/build.mjs          # → dist/fallaskoli-v<version>.html and dist/web/
./scripts/build.sh                    # everything: data from BÍN and Greynir, tests, bundle, browser checks
./scripts/build-in-container.sh       # the same, byte-identical to CI (needs Docker)
```

The generated data in `data/` is committed. A fingerprint (`data/manifest.json`) stops the build whenever an input
or a parser changes an analysis. CI rebuilds the data in a pinned container on every pull request that touches it and
fails on any difference. Every stage is described in `docs/BUILDING.md`.

## Built on

| | What it provides | Licence |
|---|---|---|
| [BÍN](https://bin.arnastofnun.is/), Beygingarlýsing íslensks nútímamáls (Stofnun Árna Magnússonar) | every inflected form | CC BY-SA 4.0 |
| [Greynir](https://github.com/mideind/GreynirEngine) (`reynir`), Miðeind | the analysis of every sentence | MIT |
| [BinPackage](https://github.com/mideind/BinPackage) (`islenska`), Miðeind | BÍN from Python | MIT |
| [Tokenizer](https://github.com/mideind/Tokenizer), Miðeind | tokenising Icelandic text | MIT |
| [GreynirCorrect](https://github.com/mideind/GreynirCorrect) (`reynir-correct`), Miðeind | the server's writing check (optional) | MIT |
| [Íslensk nútímamálsorðabók](https://islenskordabok.arnastofnun.is/) (Stofnun Árna Magnússonar) | definitions; the idioms and compound splits the build checks against | CC BY-SA 4.0 |
| LÍNO-2, the Icelandic academic word list, v. 1.0 (Sigríður Ólafsdóttir & Auður Pálsdóttir 2023, [CLARIN-IS](http://hdl.handle.net/20.500.12537/307), CC BY 4.0) | the academic vocabulary track | CC BY 4.0 |
| [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles) | word frequency in film dialogue | MIT / CC BY-SA 4.0 |
| [Icegrams](https://github.com/mideind/Icegrams), Miðeind, built from Risamálheild (Stofnun Árna Magnússonar) | word frequency in written Icelandic, blended with the subtitles | MIT |
| Claude (Anthropic) | reading pupils' free text, only where an administrator switches it on | service |
| Node.js, [esbuild](https://github.com/evanw/esbuild), TypeScript, puppeteer-core | build, type check, browser tests | MIT / Apache-2.0 |
| Bricolage Grotesque, Public Sans, IBM Plex Mono | the typefaces, bundled | SIL OFL 1.1 |

The full list, with versions, is in `data/licenses.js`, and the app shows it under *Stillingar*.

## Repository layout

```
src/            the app: core/ (pure rules), tasks/ (question builders), ui/, content/
server/         the optional multi-user server (Node, JSON files on disk)
lib/            run-time code the server and the build share: version, pwa
pipeline/       the Python half of the build: BÍN, Greynir, the parse guard
content/        hand-written sentences, exercises and texts (plain TSV/TXT)
sources/        inputs the build cannot make: frequency list, LÍNO-2, ÍNO
data/           generated data, committed and fingerprinted (manifest.json)
tests/          node --test suite, one folder per area (core, tasks, content, server, …)
tools/          build, review page, simulations, audits, authoring passes
scripts/        build.sh, build-in-container.sh, test-together.sh
docker/         the pinned build container
requirements/   Python packages, each with a hash-pinned lock
docs/           documentation and architecture decisions (docs/adr/)
mac/            double-click helpers for the owner's Mac
```

`Dockerfile` and `fly.toml` (the website) stay at the top, where Fly.io looks for them.

## Documentation

| | |
|---|---|
| `CONTRIBUTING.md` | the rules for changing the code: branches, checks, content, question types |
| `CLAUDE.md` | a pointer to `CONTRIBUTING.md` for AI agents, and their tool settings |
| `LICENSE` | the MIT licence of the code |
| `CONTEXT.md` | the domain glossary: pupil, skill, þyngd, word in learning … |
| `docs/BUILDING.md` | running it, testing with several people, installing it as an app, every build stage |
| `docs/ARCHITECTURE.md` | where everything lives, the data model, the parse guard, why a word has its status |
| `docs/CONTENT.md` | the hand-written content: format, editing, adding sentences, texts, the review page |
| `docs/SERVER.md`, `docs/API.md` | the optional server (its settings, data and what it does) and every route |
| `docs/PRIVACY.md` | what running it for other people's children asks of you |
| `docs/HOSTING.md` | putting it online: Fly.io (kept up to date from `main`), any static host, a machine of your own; backup, restore and monitoring |
| `docs/CURRICULUM.md`, `docs/LESEFNI.md` | the program against the national curriculum, and the lesson pages |
| `docs/GUIDE.md` | Námsleiðin as the program computes it: the sittings for years 8–10, generated |
| `docs/DLD-PLAN.md`, `docs/DLD-RESEARCH.md` | vocabulary, comprehension and stories: the plan and its evidence |
| `docs/adr/` | architecture decisions: one offline HTML file (0005), no packages on the server (0006), JSON files on one disk and their limits (0007), one server module (0008), Námsleiðin computed from the catalogue and the features (0009), and the word-knowledge, grading and privacy choices (0001–0004) |
| `CHANGES.md` | what changed in each release |

## Efnið — the hand-written content

Every sentence, exercise item, frame, Villuveiðar item and text a person wrote is a plain file in `content/`. Lists
are tab-separated, and the texts are one `.txt` file each. A teacher or a native reader can correct them without
reading code. The build checks every form against BÍN and every sentence through Greynir. The format and how to edit
and add to it are in `docs/CONTENT.md`.

## How it is made

The owner decides what is built and reviews what is made. The code is written by AI coding agents (Claude,
Anthropic) to the rules in [`CONTRIBUTING.md`](CONTRIBUTING.md): one GitHub issue, one branch, one pull request, and CI must pass
before a pull request is merged. The rest is held by mechanisms:

- **Data.** [`data/manifest.json`](data/manifest.json) stops the build when an input or a parser changes an analysis,
  and CI rebuilds the data in a pinned container and fails on any difference.
- **The parse guard.** [`pipeline/parse_guard.py`](pipeline/parse_guard.py) stops the build on a mark BÍN does not
  have or a case that contradicts the government table, and marks every feature the surface form leaves open, so it
  is never asked about. *A wrong question is worse than no question.*
- **Architecture tests.** [`tests/tasks/purity.test.js`](tests/tasks/purity.test.js) freezes the state a question builder sees and
  takes away the global random generator; [`tests/tasks/registry.test.js`](tests/tasks/registry.test.js) checks every question
  type against what it builds; [`tests/build/skills-checklist.test.js`](tests/build/skills-checklist.test.js) names each file a new
  skill still needs.
- **Refactors.** [`tools/task-snapshot.mjs`](tools/task-snapshot.mjs) builds every question type from fixed seeds
  before and after a change and compares the two.
- **Decisions.** The ones that shape the program are recorded in [`docs/adr/`](docs/adr/).
- **Privacy.** It is built into the server: a pupil's own text is shown only to the pupil
  ([ADR 0003](docs/adr/0003-pupils-own-text-only-for-the-pupil.md)), server grading is off until an administrator
  switches it on ([ADR 0004](docs/adr/0004-server-grading-off-unless-switched-on.md)), names are replaced before a
  pupil's answer is sent to Claude, and the public `/health` says nothing about who uses the server. The
  rest is in [`docs/PRIVACY.md`](docs/PRIVACY.md).

## Status

Fallaskóli is in active development. `main` is always releasable, and releases are tags whose built file is attached
on GitHub. The [website](https://fallaskoli-elias.fly.dev) has been online since 9 December 2026: every merge to
`main` is tested and deployed to it automatically. Progress and changes are tracked in
[Issues](https://github.com/eliaseythorsson/fallaskoli/issues) and `CHANGES.md`.

## Licence

The code is under the **MIT licence** (`LICENSE`). The data the build reads keeps its own licences, listed with
their attributions in `docs/SOURCES.md`. The built file contains definitions from Íslensk nútímamálsorðabók and forms
from BÍN, so CC BY-SA 4.0 (ShareAlike) applies to it as a whole. The typefaces' notice is in `src/fonts/OFL.txt`. The
program's own promise, *engin markaðssetning, engin gjaldtaka* (no marketing, no charge), is how Fallaskóli itself is
run, not a condition on reusing the code.
