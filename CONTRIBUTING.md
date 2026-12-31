# Contributing to Fallaskóli

Read `README.md` first: what the program is, how it is built, where things are.
This file is the rules for changing it — for people and for agents alike.

## One change, one branch

`main` is always releasable: it builds, its tests pass, and a tag on it could be
deployed. Nobody commits to `main` directly; everything arrives by pull request.

1. Start from the newest main: `git switch main && git pull`.
2. Make a branch for exactly one item: `git switch -c fix/78-git-setup`
   (`fix/…` for bugs, `feat/…` for new things, `data/…` for sentence/lexicon work,
   `docs/…`, `chore/…`). Put the issue number in the name.
3. Commit small, with messages that say why.
4. Before opening the PR: `git fetch && git rebase origin/main`, then run the checks below.
5. Open a pull request. CI must be green before it is merged, and it is merged with
   *Squash and merge*: one pull request, one commit on `main`.

**GitHub Actions minutes are paid for by the owner.** CI runs once per pull
request (not on plain pushes), so: run the checks below on your own computer
first, open the PR when the branch is finished, and push to it again only to fix
what CI found. Batch small fixes into one PR. CI runs only a quick browser smoke test
(`tools/smoke-test.mjs`: the page opens, a question comes, every tab opens);
run the full browser checks, `tools/browser-test.mjs` (and `guide-test.mjs`,
`guide-flow-test.mjs`, `server-test.mjs` when you touch what they cover), locally.
An element that carries `data-guide="…"` is what a spotlight of Námsleiðin aims
at (`src/js/ui/guide-targets.js`): when you move or rebuild one, keep the
attribute on it; `npm test` and `tools/guide-test.mjs` name a key that is lost.

Several agents on one computer: give each its own worktree, so they never share
a working folder — `git worktree add ../fallaskoli-78 -b fix/78-git-setup`.

## Checks before every PR

```
npm ci                         # once per clone/worktree
npm test                       # the quick run, about 4 min on two cores
npm run typecheck              # tsc over the // @ts-check modules (docs/TYPES.md)
npm run lint                   # ESLint; CI stops on it
node tools/build.mjs           # → dist/fallaskoli-v<version>.html
```

When you touch a `*.py` file, run Ruff as well, which CI also stops on:
`docs/BUILDING.md`, "Lint", has the commands.

`npm test` skips the few dozen tests marked `slow()` — sweeps and statistics over
thousands of questions, each 2 s or more on its own (`tests/slow.js` has the
rule; mark a new test that takes that long). `npm run test:all` runs all of the
about two thousand tests (about 7 min), as CI does on every pull request: run it too
when you change what a slow test covers — the question builders, the
lexicon, the data, the duel or the level curve. While working,
`node tools/test.mjs tests/core/x.test.js` runs one file; `tests/` is grouped by
what a test checks (`docs/BUILDING.md` lists the folders).
(Measured 2 December 2026 on two cores shared with other work, load 4–5. There
the plain `node --test tests/*.test.js` of the time ran one file at a time and took 14 min.)

The full `./scripts/build.sh` also regenerates all data with Python (Greynir/BÍN; needs
Python 3.10+, and the grammar libraries only ship x86_64 Linux and macOS wheels).
Run it whenever you touch a `*.py` file, anything under `content/` or anything
under `data/`. `python3 pipeline/content_io.py` is the one-second check of `content/`
on its own (every file read, or the file and line that is wrong). On a Mac, or
anywhere the result must match CI byte for byte, run `./scripts/build-in-container.sh`
instead (same arguments; needs Docker): CI's `reproducible` workflow rebuilds the
data in that container and fails on any difference.

## Do not

- **Do not commit personal data.** `server/data/` and `_prufa/` hold accounts,
  password hashes and children's progress. They are git-ignored; keep it that way.
  Secrets on the hosted server are set with `fly secrets set`, never in a file.
- **Do not commit built files.** `dist/` is ignored. Releases are tags.
- **Do not change `version` in package.json or create tags.** The owner does that
  at release time (the HTML file name and the GitHub release come from it).
  Write your change under `## Unreleased` at the top of `CHANGES.md` instead.
- **Do not run `./scripts/build.sh --accept` to make a failing manifest pass.** The
  manifest stopping is the point: a data change must be explained in the PR,
  with the parse-diff it printed. `--accept` is for a change to the data that was
  the purpose of the work, after its parse-diff has been read. An agent runs it only
  when its task says it may; otherwise it stops there and gives the owner the diff.
- **Do not resolve conflicts in generated files by hand** (`data/*.js`,
  `data/manifest.json`, `data/lexicon.json`, `data/sentences.json`, `data/freq_lemmas.json`).
  Take main's version and re-run `./scripts/build.sh`.

## Question types: one category, one file

A question type is **one entry in `src/js/core/catalogue.js` plus one builder**
in its category's file, `src/js/tasks/<skill>.js` (exported as `BUILDERS.<id>`),
plus a renderer in `ui/` only if no existing one draws its shape. The catalogue
entry says what the type is — `skill`, `nm`/`ds`, `renderer`, `tags`, `bands`,
`weight`, `recall`, `grader` — and its header explains every field.
`tasks/registry.js` joins the two and refuses to start if a declaration has no
builder or a builder has no declaration.

- A new type also gets its rank in the guide: add its id to its skill's list in
  `core/guide-tuning.js` (`ORDER`, simplest first), declare `needs` in its catalogue entry if it
  builds nothing for a pupil without words in learning, and run `node tools/guide-doc.mjs`
  (`docs/GUIDE.md` is the computed path; `tests/core/guide.test.js` names what is missing).
- New types go at the END of `core/catalogue.js`: its order is the duel order,
  part of what a duel's seed means. `tests/tasks/registry.test.js` pins it.
- A builder is `build(lex, view, rng)` → `{ task, effects }` or `null`. It does
  not write to the state (it returns an effect, `tasks/effects.js`), does not
  read the clock (`view.today`) and never calls `Math.random` (it draws from
  `rng`). `tests/tasks/purity.test.js` holds all three.
- What a type declares — `renderer`, `tags`, `bands` — is checked against what
  it builds by `tests/tasks/registry.test.js`. When you change a builder on purpose,
  the failing test names the catalogue line to update.
- `grader: "server"` types exist only for a pupil whose administrator switched
  server grading on, on a server whose grader is up (`core/policy.js`,
  `docs/adr/0004`); they need no other code to stay hidden.
- A new skill is an entry in `core/skills.js`; `tests/build/skills-checklist.test.js`
  then names each file still to fill in (lesson page, curriculum nodes, error
  patterns, skill-map nodes, builders file).
- To see exactly what a change moved, type by type:
  `node tools/task-snapshot.mjs take` before and after, then `compare`.

## Content: plain files, not code

Every hand-written sentence, exercise item, frame and Villuveiðar item is in
`content/<category>/*.tsv`, one item per line, so that a
teacher or a native reader can read and correct it. `docs/CONTENT.md`
describes the format; each file's header describes its columns in Icelandic.

- Add or change content in the `.tsv` file, never as a literal in Python.
  `pipeline/sentences.py` and `pipeline/exercises.py` only read the files (through
  `pipeline/content_io.py`) and give the build the lists it has always had, under the
  same names; a new column or a new list means a line there too.
- Keep a file's comments: they hold the rules its items were written by.
  Write Icelandic for anything a teacher reads in a header.
- Moving content must not change the build: the lists and `data/*.js` stay
  byte-identical, and the manifest's only difference is the input files.
- Lesefni and the worked examples stay in `src/js/content/` (the app imports
  them); edit them there.
- When you are unsure whether an item is natural Icelandic, leave it out; when
  you keep one that a native reader should still look at, add a note to
  `content/REVIEW-NOTES.md` with `Leita:` phrases from the item. The review page
  (`node tools/review.mjs` → `dist/review.html`) shows the note beside the item,
  and `tests/tools/review-page.test.js` fails if a phrase stops finding one.
- A content PR can change the GreynirCorrect corpus report
  (`tests/fixtures/greynir-corpus.txt`): a new sentence GreynirCorrect flags shows
  up there. `tests/tools/greynir-corpus.test.js` runs only where reynir-correct is
  installed (not in CI), so run `node tools/greynir-corpus.mjs --check` locally
  before such a PR. reynir-correct lives in a Python of its own, named by
  `FALLASKOLI_WRITING_PYTHON` (`requirements/writing.txt` says how): it is on
  the build's Greynir, but needs packages the build does not.

## Files many branches touch

`server/server.mjs`, `src/head.html`, `CHANGES.md` and `data/manifest.json` are
where parallel branches collide. Keep edits there small, rebase often, and say in
the PR if you had to restructure one of them.

## Releasing (owner)

A release is a pull request like any other, then a tag. `main` is protected
(below), so the version change goes in by pull request too; only the tag is
pushed by hand.

1. **The release PR**, when everything for the release is merged: a branch
   from the newest main that sets `"version"` in `package.json` to `X.Y.Z` and
   renames `## Unreleased` at the top of `CHANGES.md` to `## vX.Y.Z`
   (and nothing else):

   ```
   git switch main && git pull
   git switch -c chore/release-vX.Y.Z
   # edit package.json and CHANGES.md
   git commit -am "Release vX.Y.Z"
   git push -u origin chore/release-vX.Y.Z      # then open the PR
   ```

2. **Merge it** with *Squash and merge* once CI is green. Like every merge, it
   puts that version on the website (`deploy.yml`, below).
3. **Tag the merged commit on main and push only the tag:**

   ```
   git fetch && git checkout main && git pull && git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z
   ```

The tag starts `.github/workflows/release.yml` (the tag push does not deploy
anything). It refuses the release if the tag is not `v` + the `version` in
`package.json` of the tagged commit, then runs every test (the `slow()` ones
too), builds, and creates the GitHub release named after the tag, with the
notes "See CHANGES.md.", and attaches three files: `dist/fallaskoli-vX.Y.html`, the
source zip from `tools/pack.mjs` (`fallaskoli-vX.Y-src.zip`) and the web folder
(`fallaskoli-vX.Y-vefur.zip`); the file names carry only the first two parts of
the version. If it fails, nothing is released: fix it on main by PR, delete the
tag (`git tag -d vX.Y.Z && git push origin :refs/tags/vX.Y.Z`) and tag again.
The repository's rules (11 December 2026) cover the branch `main`, not tags.

The website deploys itself: every change to `main` is tested and, if the tests
pass, sent to Fly.io by `.github/workflows/deploy.yml` (`docs/HOSTING.md` §2.3). So
merging a PR into `main` puts it online — another reason `main` must always be
releasable. What runs online is always a commit that exists in git.

The owner works from `~/Projects/fallaskoli` and syncs it with GitHub by
double-clicking `mac/Update website.command`: it brings GitHub's changes down,
and sends the owner's up as a pull request like anyone else's (`docs/HOSTING.md` §7).
`main` is protected: only a pull request with green CI reaches it. The owner can
bypass that in an emergency, and nobody else can; a release does not need the
bypass (the steps above).

## Licence

By contributing you agree that your contribution is licensed under the MIT licence
(`LICENSE`). Data from the sources in `docs/SOURCES.md` keeps its own licence.
