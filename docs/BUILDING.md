# Running and building Fallaskóli

The detail behind the README's *Quick start* and *Building*: the three ways the program runs, testing with several pupils, installing it as an app, and every stage of the build.

## Running it

The app is one HTML file, `dist/fallaskoli-v<version>.html` (built by `./scripts/build.sh`; not
committed — every release is a git tag and its file is attached to the release).
The version is in `package.json` and nowhere else: `lib/version.mjs` reads it
for every tool that needs the file name, and the documents deliberately name no
version or test count, which would only go stale. It works three ways, with
nothing configured — the program looks at where it was loaded from:

| how it is opened | where progress lives |
|---|---|
| double-clicked from a folder (`file:`) | this browser, `localStorage` |
| served by any plain web host — a hosted page, GitHub Pages, Netlify, a folder on a school server | this browser, `localStorage` |
| served by `server/server.mjs` | on the server, behind a login (see `docs/SERVER.md`) |

**Trying it as four pupils on your own computer:** `./scripts/test-together.sh` (or
double-click `mac/Start test server.command`) starts the server with four test pupils
and a teacher, and opens one page with all four side by side, each already logged
in (`tools/quad.mjs`): answer in each, watch the leaderboard, challenge one another
to duels. `--reset` starts again with four fresh pupils.

**Testing with several people:** `./scripts/test-together.sh --lan`
runs the server for everyone on the same Wi-Fi; `./scripts/test-together.sh --internet`
gives a temporary https address that works from anywhere (needs
`brew install cloudflared`, no account). Test accounts, passwords and progress live
in a temporary folder outside the project (made with `mktemp -d`; the script prints
where, and reuses it next time), never in the repository, the image or the zip.
`./scripts/test-together.sh demo 3` makes demo1–demo3 for trying several accounts yourself; open each on its own
address (`http://demo1.localhost:8080`, `http://demo2.localhost:8080` …) to stay
logged in as all of them at once.

**Installing it (v6.14).** Served over http(s), the program can sit on the
home screen of a phone or a Chromebook and opens without a network. The build
writes `dist/web/` for this: the same program as `index.html`, with a manifest,
icons (the board's tally mark in chalk, drawn by `lib/pwa.mjs`) and a service
worker (`src/sw.js`). Put that folder's contents on any web host (`docs/HOSTING.md` §1);
`server/server.mjs` serves the same files by itself. The worker caches the
program and nothing else — never an answer from the server — and when a new
version is published the page takes it by itself at a safe moment — the
picker, never mid-question (`src/js/core/safemoment.js`) — and shows
*Ný útgáfa er tilbúin — endurhlaða* only if no safe moment has come for half
an hour. On a server the progress lives on the server, so
offline the program says it has no connection rather than starting a second
progress in the browser. Opened from a file, none of this happens: no worker,
no manifest, the same single file.

**What the server adds.** Accounts and groups, a leaderboard inside a group (its
default metric counts what got *better* this week, not how long the child sat
there), duels that the server grades, and a teacher's part of Skólastofan for
the guardian of a group: the class's error patterns, one pupil's skill map,
homework (*Verkefni*), a weekly class goal, a live round on the projector and
team duels. The server also counts answers anonymously and, once enough have
come in, adjusts the difficulty of question types and cells by itself
(`docs/SERVER.md` §4.3). Every route is in `docs/API.md`, and what each of
these lets a teacher see is in `docs/PRIVACY.md` §1a–1d.

The server route adds accounts, a leaderboard within a group and progress
that follows the child automatically and merges between devices. Putting the
program online — the file on any web host, or the server on Fly.io for a few
dollars a month, kept updated from `main` by itself — is `docs/HOSTING.md`;
`docs/PRIVACY.md` is what running it for other people's children asks of you.

## Building

```
./scripts/build.sh              # everything: data, tests, bundle, browser checks
./scripts/build.sh --accept     # after a deliberate change to the data
```

Needs Python 3.10+ with `pip`, Node 22+ (`.nvmrc`; CI and the container use 22), and for the browser checks a Chromium
(`CHROME_PATH=/path/to/chrome`; they are skipped otherwise). Debian/Ubuntu:
`apt install -y python3 python3-pip`, and Node 22 from nodejs.org or NodeSource
(the distributions' own `nodejs` package is older). The grammar libraries ship
Linux wheels for x86_64 only.

**The same bytes on any computer (v6.14).** `./scripts/build.sh` on your own machine
uses whatever Python and processor it finds — and with the very same library
versions, an ARM Linux VM (which compiles the parser from source) parsed one
token differently from an x86_64 one. The committed data is the x86_64 build.
To build exactly that anywhere, Mac included, with Docker:

```
./scripts/build-in-container.sh             # = ./scripts/build.sh, in the build container
./scripts/build-in-container.sh --accept    # = ./scripts/build.sh --accept
```

`docker/build.Dockerfile` pins the platform (linux/amd64; emulated on an
Apple-silicon Mac, so slower), Python 3.13.18, Node 22.23.4, and every Python
package by its hash (`requirements/build.lock.txt` — change it together with
`requirements/build.txt`). Your source folder is mounted, so the results land where
`./scripts/build.sh` puts them; your own `node_modules` is not touched. The licence
list keeps its date while it is unchanged, so a rebuild changes no byte. CI
(`.github/workflows/reproducible.yml`) runs this on every pull request that
touches the data or what makes it, and fails if the rebuilt data differs from
what is committed. The Python and Node images are pinned by digest as well as
by tag, in `docker/build.Dockerfile` and in `Dockerfile` alike (a tag can be
re-pushed; a digest cannot). To move to a newer image, change both files
together; `docker buildx imagetools inspect node:22.23.4-bookworm-slim` prints
a tag's digest.

What the build does, in order:

0. `python3 -m unittest discover -s pipeline/tests` — the Python unit tests (see
   *The Python unit tests* below), before anything is parsed.
1. `pipeline/build_freq.py` — the committed frequency list (`sources/freq_raw.txt`, OpenSubtitles)
   and the Icegrams counts of the same lemmas' forms in written Icelandic
   (`sources/igc_forms.tsv`, made by `tools/igc-forms.py`, issue #137), each scored by
   the same rule for forms several lemmas share, blended by the geometric mean of the
   two ranks → `data/freq_lemmas.json`, ranked towards school reading: words the hand-written
   sentences, exercises and definitions use ×3, words on LÍNO-2, the academic word
   list (`sources/lino2.csv`, read by `pipeline/lino.py`), ×3 (not both), film register
   (pipeline/vocab_filter.py `SUBTITLE_REGISTER`, and ÍNO's *niðrandi*/*gróft*) ×0.1.
   It lists the LÍNO-2 lemmas BÍN does not have. Until `sources/lino2.csv` is added the
   build warns and goes on as if the list were empty (the data is then what it was before).
   Before any of it is read, every file in `sources/` — the frequency list, the Icegrams counts, ÍNO
   (`sources/islensk_nutimamalsordabok_2026-02.xml`, whose register labels this step reads)
   and LÍNO-2 — is checked against the checksum beside it (`<name>.sha256`).
2. `pipeline/build_lexicon.py` — every attested lemma's paradigm out of BÍN → `data/lexicon.json`
   (and, by `pipeline/irregularity.py`, how irregular each paradigm is, `irr` 1–5, and
   how hard each cell is, `cellh` — the second axis of difficulty)
   (minus the comparison forms of the adjectives `pipeline/adj_classes.py` lists as not compared).
   LÍNO-2 words the subtitles never saw come in out of BÍN; every LÍNO-2 word carries
   its LÍNO rank, `lino` (1 = commonest), and the build lists the entries that did not get in.
3. `pipeline/build_sentences.py` — every sentence of the bank
   (`content/setningar/setningar.tsv`, read by `pipeline/sentences.py`) parsed by
   Greynir and checked by `pipeline/parse_guard.py` → `data/sentences.json`
4. `pipeline/build_bundle.py` — lexicon + sentences + semantic classes + definitions
   → `data/data_bundle.js`; `pipeline/build_exercises.py` — the hand-written items in
   `content/*/*.tsv` (read by `pipeline/exercises.py`), every answer, option and cue
   looked up in BÍN → `data/exercises.js`. The sentences of „Hver gerði hvað?“
   (`content/setningafraedi/hver-gerdi-hvad.tsv`) are parsed and guarded here as
   bank sentences are, and `pipeline/who_did.py` refuses any whose parse does not
   give the gerandi and the þolandi the file gives. The texts of
   `content/textar/*.txt` are read by the one reader for texts
   (`pipeline/content_io.py` `texts`, where every check on the format is) and
   every sentence of them is parsed and guarded here in the same way;
   `pipeline/build_word_parts.py` — the two parts of each LÍNO-2 compound
   (*umhverfis-vernd*), written only where ÍNO and islenska's compound splitter
   split it the same way and both parts are BÍN lemmas of the lexicon (the rules
   are in its header) → `data/word_parts.js`, which step 5 of the Orðakort reads
5. `tools/manifest.mjs` — a fingerprint of all of the above. If anything
   changed since the last accepted build the build stops and lists the change;
   `--accept` records it. This is what stops a parser upgrade from quietly
   changing a grammatical analysis.
6. `node --test "tests/**/*.test.js"` (every test, the slow ones too) and `npm run typecheck` (tsc over the modules
   that start with `// @ts-check`; see `docs/TYPES.md`), then `tools/build.mjs` bundles `src/` into
   the HTML file (and `dist/web/`, the same program as a folder for a web
   host — see *Installing it* above) and `tools/review.mjs` writes the review
   page (`dist/review.html`, see docs/CONTENT.md), then `tools/browser-test.mjs`,
   `tools/guide-test.mjs` (Námsleiðin's player: every spotlight target is in
   the built page; the pupil's two-step "Opna allt efni núna" and the
   administrator's preview), `tools/guide-flow-test.mjs` (a new pupil's first
   run and first sittings, and the whole path for years 8, 9 and 10), `tools/leidarvisir-test.mjs` (Leiðarvísir: every
   feature and question type is listed for every kind of pupil, and looking
   something up changes nothing) and
   `tools/server-test.mjs` drive it in a real Chromium.

**Why `data/` holds both the bundle and what it is made of.** The app imports
one generated file, `data/data_bundle.js` (with `data/exercises.js`,
`data/word_parts.js` and `data/licenses.js`). It is committed so that everything after stage 4 —
`npm test`, `npm run typecheck`, `node tools/build.mjs`, CI's unit tests, a
release — needs Node and nothing else: no Python, no BÍN, no Greynir, whose
wheels exist only for x86_64 Linux and macOS. The stages it is built from,
`data/freq_lemmas.json`, `data/lexicon.json` and `data/sentences.json`, are
committed as well, for two reasons:

- **Where a change happened.** `tools/manifest.mjs` hashes each of the five
  files on its own and fingerprints every sentence's analysis out of
  `data/sentences.json`, and CI's `reproducible.yml` rebuilds them all and
  names each file that differs from the committed one. With only the bundle
  committed, every difference — a parse, a paradigm, a frequency rank — would
  be one changed 5 MB file; with its stages committed, it is the stage that
  made it, and for a parse the sentence and its tokens.
- **Their readers.** `pipeline/build_bundle.py` and `pipeline/build_exercises.py`
  read them, so the last two steps run again without parsing again, and tools
  and tests read them directly: `tools/ino.mjs` joins ÍNO to `data/lexicon.json`,
  `tools/coverage.mjs`, `tools/lino-frames/`, `tools/greynir-corpus.mjs` and the
  frame and definition tests read the lexicon or the sentences.

They are generated all the same: never edit one, and never resolve a merge
conflict in one by hand — take main's version and run `./scripts/build.sh`
again (`CONTRIBUTING.md`).

**Why the program is not minified.** `tools/build.mjs` leaves esbuild's
output readable: stack traces, the browser's debugger and the browser tests
see the source as written. Minifying was measured (#189, 8 December 2026) and
does not pay. On the wire, Brotli (quality 11) of the script is 1.18 MB as
built, 1.12 MB with whitespace removed (`minifyWhitespace`, −5 %) and 1.09 MB
fully minified (−7 %); emitting `data/data_bundle.js` and `data/exercises.js`
as `JSON.parse('…')` instead of object literals gives 1.17 MB. Parse time was
measured in headless Chrome with the CPU throttled 4× (CDP
`Emulation.setCPUThrottlingRate`), a fresh browser for each load so that no
compiled code was reused, the five variants interleaved, 11 loads each, on two
cores shared with other work; the main thread's CPU time (trace `tdur`) of
compiling and of running the script, median (quartiles):

| variant | script | compile, ms | compile + run, ms |
|---|---|---|---|
| as built | 8.94 MB | 481 (358–575) | 1533 (1441–1745) |
| whitespace removed | 7.91 MB | 531 (456–636) | 1549 (1521–1752) |
| fully minified | 7.21 MB | 491 (443–613) | 1563 (1483–1854) |
| data as `JSON.parse` | 8.36 MB | 597 (480–720) | 1596 (1500–1778) |
| `JSON.parse` + whitespace | 7.91 MB | 543 (477–628) | 1585 (1478–1732) |

No variant is faster than the build as it is; the differences are inside the
noise. The data alone, compiled and run in Node's V8 (CPU time, median of 25),
takes 76 ms as esbuild prints it, 78 ms without the spaces and 51 ms as
`JSON.parse`: the 25 ms that `JSON.parse` saves there do not show in the
whole page, where the app's own start-up dominates. `FALLASKOLI_MINIFY=1 node
tools/build.mjs` still builds a fully minified file for anyone who wants one.
Measure again if the data grows several times over.

**The page carries the paradigms written short.** `tools/build.mjs`
(`packLexicon`) does not copy `data/data_bundle.js` into the page as it is:
each word's forms (`f`) are written relative to its lemma (`pf`,
`src/js/core/paradigm.js`), so the endings repeat from word to word and
compress well, and `buildLexicon` reads them back when a word's forms are
first asked for. The data file, its manifest and the server are untouched.
Measured on v6.16 (#188): the page went from 9.31 to 7.84 MB, and from 1.55 to
1.23 MB with Brotli (q9, as the server sends it); the paradigms alone from
0.36 to 0.04 MB. Sending the paradigms later, in a second request, was
measured and not done: written short they are too small for that to pay.

`node tools/pack.mjs` writes `dist/fallaskoli-v<version>-src.zip` with everything
the build needs. CI (`.github/workflows/ci.yml`) also runs the unit tests, the
type check, the bundle and the data manifest on every pull request into main,
and refuses a commit that contains personal data or a built file
(`tools/guard-commit.mjs`). The guards — personal data, manifest, type check,
lint — are one composite action, `.github/actions/guards/action.yml`, which
`deploy.yml` also runs on every push to main before anything is deployed.
When a unit test fails there (or in `release.yml`), `tools/ci-annotate.mjs` names it in the run's
summary (an annotation with the test, its file and the first line of its
error), as `reproducible.yml` does for the tests in the container;
`.github/workflows/release.yml` builds a tag and
attaches the HTML, the zip and the web folder to a release.

### A second opinion on the parse-diff (optional)

When the manifest stops the build, `tools/icebert-pos.mjs` tags every sentence
of the bank and of the texts with IceBERT-PoS (Miðeind's part-of-speech
tagger, a Hugging Face model) and compares word class, case, number and gender
with Greynir's reading, token by token (#140). It writes
dist/icebert-pos/report.txt, to read beside the parse-diff:

1. each token whose analysis differs from the data at `--base` (HEAD by
   default), with "IceBERT agrees with the new reading", "… with the old
   reading", "… with neither", or why it has no view;
2. the words where the two always disagree: candidates for
   `pipeline/parse_overrides.py`;
3. the words where they disagree some of the time.

```
# once: PyTorch and transformers in a Python of their own (requirements/icebert.txt
# has the commands for macOS and for Linux), then
export FALLASKOLI_ICEBERT_PYTHON=~/.venvs/fallaskoli-icebert/bin/python
./scripts/build.sh                     # stops at the manifest, with its parse-diff
node tools/icebert-pos.mjs             # tags (the first time a few minutes on the CPU), writes the report
node tools/icebert-pos.mjs --base origin/main   # a branch's data against main's
```

It decides nothing: it never writes `data/` and never accepts the manifest,
and it is not part of the build or of CI. IceBERT tags each word without a
parse tree, so where Greynir's reading rests on a verb's or a preposition's
government, it is often IceBERT that is wrong. The model (about 500 MB) is
fetched from Hugging Face on the first run, at the revision the tool pins; the
tags are kept in dist/icebert-pos/, so a second run tags only new sentences.
`tests/tools/icebert-pos.test.js` tests everything but the model, on recorded,
hand-built tags.

### Lint

```
npm run lint                      # ESLint over the JavaScript (eslint.config.mjs)

# Ruff, as CI installs it: by hash, in a venv of its own (.venv/, git-ignored),
# since a system or Homebrew Python refuses a plain pip install (PEP 668).
python3 -m venv .venv
.venv/bin/pip install --require-hashes --only-binary=:all: -r requirements/dev.lock.txt
.venv/bin/ruff check         # Ruff over pipeline/, server/*.py, tools/**/*.py (ruff.toml)
```

Both are dev-only and run in CI's guards (ESLint's problems as annotations,
through `tools/eslint-github.mjs`). Ruff checks for mistakes (pyflakes,
bugbear), not style. ESLint adds `eslint-plugin-no-unsanitized`: what goes into
`innerHTML` or `insertAdjacentHTML` must be a literal or pass through `esc()`
(`src/js/core/html.js`). The sinks it could not see were safe when it went in
are counted, per file, in `eslint-suppressions.json`; a file may not gain one,
and when one is removed ESLint asks for `npx eslint --prune-suppressions` so the
count comes down with it. A rule that is wrong for this code is switched off in
the config with its reason; an `eslint-disable` comment must say why after
` -- ` (`tests/build/lint.test.js`). `.editorconfig` states the whitespace.
There is no formatter.

### The unit tests

```
npm test                          # the quick run, before every pull request
npm run test:all                  # every test, as CI, deploy and release run them
node tools/test.mjs tests/core/x.test.js   # one file (--all: its slow tests too)
```

The test files are grouped by what they check, one folder each, and named
for the behaviour they hold (not for the issue that added them):

| folder | what its tests hold |
|---|---|
| `tests/core/` | the rules in `src/js/core/`: the saved state, answers and grading, reviews, badges, streaks, word knowledge, difficulty, policy, duels |
| `tests/tasks/` | question types and their builders (`src/js/tasks/`): the catalogue, purity, pools, every type's questions |
| `tests/content/` | the hand-written content and the generated data: sentences, frames, exercises, texts, the lexicon, lessons |
| `tests/server/` | the server through real HTTP: accounts, teachers, grading routes, the readers, deploys, the store |
| `tests/ui/` | what can be held of the screen without a browser |
| `tests/build/` | the repository itself: CI, the container, packaging, the type check, the documents |
| `tests/tools/` | the scripts under `tools/` and the test runner |

The helpers the tests share (`tests/helpers.js`, `tests/learner.js`,
`tests/pools.js`, `tests/property.js`, `tests/slow.js`) stay at the top of
`tests/`, and every fixture in `tests/fixtures/`. A new test file goes into the
folder of what it checks; the glob is quoted (`"tests/**/*.test.js"`) so that
Node, not the shell, expands it into every folder.

About two thirds of the suite's time is a few dozen tests
that sweep a whole bank or count over thousands of built questions: every
question type at every band, a simulated school year, the Python build fed a
bad item. They are marked `slow()` (`tests/slow.js`, which also says the rule:
2 s or more on its own), and `npm test` skips them and says how many it
skipped. CI and `./scripts/build.sh` run `node --test "tests/**/*.test.js"`, where
nothing is skipped as slow, so a pull request is always checked against every test;
run `npm run test:all` yourself before a data PR or when you change what a
slow test covers. `tools/test.mjs` runs at least two files side by side (Node's
own default is one fewer than the cores) and, after a quick run, lists any
unmarked test that took 5 s or more.

Measured on 2 December 2026, one after the other on the same two-core Linux
machine, which other work kept busy (load 4–5), so an idle one is faster:

| command | time |
|---|---|
| `node --test tests/*.test.js` on main before #160 (one file at a time) | 14 min 20 s |
| `npm test` | 4 min 11 s |
| `npm run test:all` | 6 min 45 s |

`tests/tools/quick-run.test.js` fails if a workflow stops running every test.

### The Python unit tests

```
python3 -m unittest discover -s pipeline/tests      # about a second, standard library only
```

`pipeline/tests/` holds the unit tests of the Python half: the parse guard
(`pipeline/parse_guard.py`: every check, against a small stand-in for BÍN, so no
grammar library is needed), the reader of `content/` (`pipeline/content_io.py`: every
column type, the errors that name the file and line, a text of `content/textar/`), and
the scripts themselves (`pipeline/tests/test_scripts.py`). They use the standard library's
`unittest`, so `requirements/build.txt` and its hash-locked twin stay as they are.
`./scripts/build.sh` runs them first in stage 3, and so CI's reproducible-data job
(`.github/workflows/reproducible.yml`) runs them on every pull request that touches
`pipeline/`, `content/` or the data.

Every script in `pipeline/` finds `data/`, `content/` and `sources/` from its own
place (`Path(__file__)`), not from the working folder: `python3 pipeline/build_bundle.py`
and `python3 ~/fallaskoli/pipeline/build_bundle.py` from any folder do the same.
Importing one does no work; it runs under `if __name__ == "__main__": main()`.
`pipeline/tests/test_scripts.py` holds all of this, and that every file is opened with `with`.
