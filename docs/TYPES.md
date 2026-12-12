# Type checking

The app is still plain ES modules. Nothing is compiled,
there are no `.ts` files, and the build (`tools/build.mjs`) is unchanged.
TypeScript reads the JSDoc comments in some of the modules and checks the code
against them. That is all it does.

```
npm run typecheck        # tsc -p tsconfig.json && tsc -p server/tsconfig.json  (writes nothing)
```

It runs in `./scripts/build.sh` (step 5, after the unit tests) and in CI as one
of the guards in `.github/actions/guards/action.yml`, which `ci.yml` runs on
every pull request and `deploy.yml` on every push to main. `typescript` is a
pinned devDependency, and so is `@types/node` (Node 22's types, for the
server project). Neither is in the built file or in the server image.

## How it works

- **Two projects.** `tsconfig.json` is the app, which runs in a browser: it
  lists the checked modules under `files`, with `allowJs`, `noEmit`,
  **`checkJs: false`**, `lib` `es2022` and `dom`, and **`types: []`**, so no
  Node global (`process`, `Buffer`) is in scope for browser code.
  `server/tsconfig.json` extends it for the server: `lib` `es2022` without
  `dom`, `types: ["node"]`, and its own `files`. One program for both would
  let browser code use Node's globals and pass.
- **`// @ts-check`** on the first line of a module is what switches checking
  on for it. With `checkJs: true`, every file the listed modules import would
  be checked too, the renderers included, and the per-file switch would mean
  nothing. With it off, an imported module that is not checked is still
  *read*: its exports get types inferred from its code, so a checked module
  that calls it is checked against the real signature.
- **`src/js/types.d.ts`** describes the shapes everything shares: `State`
  (the saved state, in the order of `blankState`), `Session`, `Task`,
  `CatalogueEntry`/`TaskType`/`Builder`, `View`, `Built`/`BuildEffect`, `Judgement`/`Effect`/`Finding`,
  `ReviewEntry`/`ReviewState`, `WordKnowledge`/`WordHistory`/`WordEntry`, `LevelRecord`, `AnswerRecord`, `DiagRecord`,
  `Node`, `PolicyChoice` and `Policy`. `Policy` and `Lexicon` are taken from
  the code itself (`ReturnType<typeof createPolicy>`, `… buildLexicon`), so
  they cannot drift. Nothing imports the file at run time. A module names the
  types in comments:

  ```js
  /** @typedef {import("../types").State} State */
  /** @param {State} S @param {import("../types").When} now */
  ```

- **`tests/build/typecheck.test.js`** fails if a listed module loses its
  `// @ts-check`, if a module first put under the check (its
  `REQUIRED` list) leaves the list, if a
  module carries the pragma without being listed, if a checked module uses
  `@ts-nocheck` or `@ts-ignore`, if a type tag sits in a plain `/* */`
  comment (where tsc ignores it), if any code imports `types` at run time,
  or if this page stops naming a checked module.
- **`tests/build/packaging.test.js`** follows the server's imports to check the
  Dockerfile. It skips `/** */` blocks, so `import("../types")` in a type
  comment is not taken for a file the image needs.

The check is not `strict`, but `strictNullChecks`, `noImplicitReturns` and
`noFallthroughCasesInSwitch` are on in both projects (since #242 for
`strictNullChecks`). A parameter without a type is still `any`. With
`strictNullChecks` a value that may be null must be guarded before it is
used, and a variable written `= null` or `= []` needs its type where it is
made (`/** @type {Foo|null} */ let x = null;`). One trap: a variable set
inside a callback, such as a store update's, stays narrowed to `null` after
the call unless its type is in the initialiser's cast:
`let problem = /** @type {string|null} */ (null);`. See "Stricter, later" below.

## What is checked

The pure modules, where the shared shapes matter most:

| module | what it holds |
|---|---|
| `core/state.js` | the saved state and the session: `blankState`, `migrate`, `newSession`, `record` |
| `core/slices.js` | the list of the saved state's slices (`Slice`, `CleanContext`) and the walks over it |
| `core/safemoment.js` | when a new version may be taken (`Moment`, `safeMoment`; #157) |
| `core/slicerules.js` | the merge and server-check rules the slices share (`add`, `choice`, `pairs`, `dayStr` …) |
| `core/days.js` | the slices `days`, `goal`, `weekGoal`, `lastActive`; `cleanWeekGoal` |
| `core/settings.js` | the `settings` slice |
| `core/runlog.js` | the `runs` slice, the log of practice sessions |
| `core/award.js` | awarding badges: `awardBadges`, `writeBadge` |
| `core/outcome.js` | the end of a question: `questionOutcome` (`Outcome`) |
| `core/frametally.js` | the `frames` slice, `cleanFrames` |
| `core/answer.js` | `judge`, `judgeRetry`, `judgeBonus`, `settle`, and the effects |
| `core/review.js` | the review queue: `ReviewEntry`, `noteReview`, `dueEntries`, `dayOf` |
| `core/wordknowledge.js` | one history per word (`WordKnowledge`, `WordEntry`): `noteWords`, `entriesOf`, `totalsOf`, the slice; a status with its reason (`WordStatus`, `because`) — `tools/word-history.mjs` prints both for one word (README) |
| `core/wordcard.js` | the pupil's word cards (`WordCards`, `WordCardRecord`, `WordCardAnswer`): `saveCard`, `cardDone`, sanitise, merge, the slice (`ownText: true`, #15) |
| `core/syllables.js` | syllables from hand-written joints: `syllabify`, `syllablesOf`, `syllableCount` (#15) |
| `core/servergrader.js` | is the server's grader up for this visit (#48): `serverGraderUp`, `serverGraderLost` |
| `control/serverask.js` | a server-graded question from first answer to its one settle (#48): `serverQuestion`, `readWithRetry` |
| `core/difficulty.js` | saved levels (`LevelRecord`), `bumpDiff`, `levelRanges` (JSDoc only) |
| `core/mastery.js` | `S.byType`, the mark (`Mark`), `markFrom` |
| `core/skillmap.js` | the curriculum nodes' standing (`Standing`), `S.byNode`, the teacher's copy |
| `core/curriculum.js` | `NODES` as `Node[]`, the presets |
| `core/today.js` | today's session plan |
| `core/run.js` | a practice session without its screen: the record (`Run`), its policy, counting an answer, the summary |
| `core/structure.js` | what of a sentence is marked: `Structure`, `Part`, `Clause` (JSDoc only) |
| `core/hint.js` | the structure hint on Setningafræði questions and its fading by þyngd: `Coding` (JSDoc only) |
| `core/html.js` | `esc` and `pct`, shared by the app and the server (#180) |
| `core/features.js`, `core/guide-tuning.js`, `core/guide.js` | Námsleiðin computed (#279): `Feature`, `Declarations`, `Sitting`, `Moment`, `Path` (JSDoc only) |
| `core/guide-record.js` | Námsleiðin's record, standing and gate (#280): `GuideRecord`, `GuideRun` (types.d.ts), `Standing` (JSDoc) |
| `core/guide-flow.js` | what a sitting shows, worked out (#282): `Beat`, `SittingScript` (JSDoc only) |
| `core/placement.js` | a skill's first sitting places it; the year offered (#282): `Session.placing`, `GuideRun.place` (types.d.ts) |
| `core/guide-map.js` | the map of the journey, worked out (#281): `Standing`, `MapStop`, `MapGroup`, `MapModel` (JSDoc only) |
| `core/guide-control.js` | Námsleiðin's controls (#285): a teacher's decision (`Control`, `Action`), the teacher's line, the throwaway pupil (JSDoc only) |
| `core/guide-lookup.js` | Leiðarvísir, worked out (#284): `LookupModel`, `LookupGroup`, `LookupFeature`, `LookupSkill`, `LookupType`, `Targets` (JSDoc only) |
| `core/guide-queue.js` | the one queue of teaching moments (#283): what a feature's event means for a pupil (`Fired`), what waits, the count per sitting (JSDoc only) |
| `core/diagnosis.js` | findings, `S.diag`, the pattern standings |
| `core/merge.js` | the three-way merge, typed at its edges (`State` in and out) |
| `core/catalogue.js` | every question type, declared once (`CatalogueEntry`), in duel order |
| `tasks/texts.js` | the texts (`Text`, `TextSentence`) and the story map's six parts (`StoryPart`, from content/sogukort/sogukort.tsv): the one reader for Lesskilningur, Frásögn and the server's rubrics |
| `tasks/namsord.js` | Námsorð's builders (#19): none yet, typed as `Builder` for the first to come |
| `tasks/registry.js` | the catalogue joined with each category's `BUILDERS` (`Builder`): every type must fit `TaskType` |
| `tasks/shared.js` | the builders' helpers: `View`, `Rng`, `Lexicon` |

### The server

The modules that hold accounts, password hashes, sessions, pupils' progress
and the texts they write (#179):

| module | what it holds |
|---|---|
| `server/auth.mjs` | passwords (`hashPassword`, `verifyPassword`), tokens, cookies, the client address (`clientIp`), the login throttle, Google sign-in |
| `server/store.mjs` | the files on disk: `writeAtomic`, accounts (`Account`), sessions (`Sessions`), a pupil's stored record (`StateRecord`: revision, write log `w`, `reset`) and the reset record (`ResetRecord`), `putState` (`PutResult`), erasure, backup |
| `server/guard.mjs` | what is stored of a sent state (`cleanState`, `formatOf`) and what is believed (`suspicion`), `progressSizeWatch` |
| `server/privacy.mjs` | the privacy notice and its settings (`PrivacyConfig`, `RETENTION`, `CONSENT_AGE`) |
| `server/reader.mjs` | the text reader's socket (`Plug`, `ReadResult`, `ReaderFault`) and the quote check (`checkQuotes` → `ReaderFinding[]`) |
| `server/reader-greynir.mjs` | the GreynirCorrect plug: remarks (`RemarkFinding`) and the `unread` note (`UnreadFinding`, #195) |
| `server/reader-claude.mjs` | the Claude plug: a rubric (`Rubric`) and its points (`RubricFinding`), name stripping, cost |
| `server/reader-fake.mjs` | the plug the tests use |
| `server/shutdown.mjs` | stopping on SIGINT/SIGTERM (`stopOnSignal`): the saves in hand finish, within a hard limit (#220) |

Since #235 the rest of `server/` is checked too, so every `server/*.mjs` is
in the list (the test fails for one that is not):

| module | what it holds |
|---|---|
| `server/server.mjs` | the HTTP server: every route and who may use it, sessions and cookies, the request handler (`Request`: the route pattern it matched, for the log), `settle` |
| `server/live.mjs` | a live class round: rounds, the clock, the event streams |
| `server/teamduel.mjs` | team duels |
| `server/duels.mjs` | duels between two pupils: the routes, the questions remembered between `/start` and `/result` (#318) |
| `server/teacher.mjs` | the teacher: the class's error patterns, one pupil's skill map, assignments (#320) |
| `server/administration.mjs` | the administration of the school: invitations, groups, the audit trail, error-report review, the backup (#322) |
| `server/classgoal.mjs` | the class goal |
| `server/guidecontrol.mjs` | Námsleiðin: a teacher's or guardian's decisions for a pupil (#285) |
| `server/secondlang.mjs` | the second-language mode, set by the teacher |
| `server/writing.mjs` | Ritun: the GreynirCorrect checker (`createChecker`) and its routes |
| `server/grading.mjs` | the server's grader (`createGrading`): reads, limits, faults |
| `server/calibrate.mjs` | calibration from real answers, and the sample of wrong answers |
| `server/csp.mjs` | the Content-Security-Policy and the app's script hash (#232) |
| `server/static.mjs` | files the same for every visitor, compressed once |
| `server/log.mjs` | one JSON line per event (`Log`), what an error line may carry |
| `server/privs.mjs` | giving up root |
| `server/backup.mjs` | backups that can leave the machine |
| `server/admin.mjs` | administration from the command line |
| `server/rubrics.mjs` | every rubric the server reads with |
| `server/rubric-eigin.mjs`, `server/rubric-frasogn.mjs`, `server/rubric-kjarni.mjs`, `server/rubric-saga.mjs`, `server/rubric-setning.mjs`, `server/rubric-tengsl.mjs` | the rubrics, one per kind |
| `server/greynir-veto.mjs` | the veto on GreynirCorrect's remarks |

They are checked by **`server/tsconfig.json`**, with Node 22's own types
(`@types/node`, pinned like `typescript`). A server module is added to that
file's `files` (paths from `server/`), not to the root one.

**`server/types.d.ts`** (read by tsc only) holds the shapes above, and what
`server.mjs` lends its feature modules (`Store`, `Audit`, `Log`). The saved
progress itself is still `State` from `src/js/types.d.ts`; this file names
what the server keeps around it. A module names them as
`import("./types").Account`.

## What is not checked (yet)

- **`app.js`** and everything under **`ui/`** (the renderers, panels,
  session, duel, account, teacher, skill-map screens). These are held back
  until the UI work in progress (Námsleiðin, L2 mode, the layout items)
  has merged, so that type annotations do not become merge conflicts.
- **The category files** under `tasks/` (`nafnord.js` … `setningagerd.js`,
  `cloze.js`, `tap.js`, `frames.js`, `recall.js`, `drill.js`, `review.js`, `next.js`,
  `view.js`, `effects.js`, `explain.js`, `index.js`). The registry already
  holds their `BUILDERS` to `Builder`. Their `build` functions are the
  next step: each returns a `Built`.
- **The other `core/` modules**: `badges.js`, `calendar.js`, `definitions.js`,
  `duel.js`, `grading.js`, `leniency.js`, `lexicon.js`, `policy.js`,
  `progress.js`, `marks.js`, `mending.js`, `examples.js` and the
  rest. They are read for inferred types, not checked.
- **`tools/`**, **`tests/`**, and the generated `data/`.

A one-off run with `--checkJs` over everything (left out of the gate) found
about 450 complaints in these files. Almost all of them are inferred types
(`{}` for an object built up field by field, `() => true` defaults read as
taking no arguments) and JSDoc written as prose (`@param {{ class: weight }}`,
`{ [nodeId]: object }`). None of the ones I followed up was a run-time bug.
They are the work list for each file as it is brought under the check.

## Adding a module

1. Put `// @ts-check` as its **first** line.
2. Add its path to `files` in `tsconfig.json` (a server module: in
   `server/tsconfig.json`) and a row to the table above.
   The test will tell you if you forget either.
3. `npm run typecheck`, and fix what it reports **in comments**:
   - name the shared shapes with `@typedef {import("../types").X} X` and
     `@param`/`@returns`;
   - give a value whose type tsc infers too narrowly a type where it is made:
     `/** @type {Effect[]} */ const effects = [];`,
     `/** @type {Record<string, any>} */ let resp = …`;
   - narrow a `filter` with a type guard:
     ``.filter(/** @returns {e is RecordEffect} */ (e) => e.do === "record")``;
   - cast in place only where a module that is not checked yet returns a
     looser type: `/** @type {BuildEffect} */ (FX.asked(…))`. The brackets
     are part of the cast.
4. Change behaviour only for a real bug, and say so in the commit.
5. A field added to the saved state is a new slice: see "Adding a slice"
   below.

## Adding a slice

A slice is one top-level key of the saved state (`S.review`, `S.days` …).
`src/js/core/slices.js` explains the description and the trap it guards
against; in short:

1. In the module that owns the slice, export a `Slice`
   (`/** @type {import("../types").Slice<T>} */`): `key`, `blank()`,
   `migrate(raw, whole)`, `merge(base, local, remote)`, `clean(value, ctx)`
   (the server's check) and `ownText` (true only for text the pupil wrote
   in their own words). `core/review.js` `reviewSlice` is the example. That
   module must not import `core/state.js` or `core/merge.js`.
2. Add it to `SLICES` in `core/slices.js`, and its shape to `State` in
   `types.d.ts`.
3. Give it realistic data in `tests/fixtures/full-progress.js`.
   `tests/core/slices.test.js` fails until you do, and fails if migrate, merge or
   the server's check would lose it.

`blankState`, `migrate`, `mergeStates` and `cleanState` need no change: they
walk the list (since #50 every slice is in it; the rules most of them share
are `core/slicerules.js`).

A few things that trip up TypeScript 7 in JSDoc:

- A nullable function type must be written `((x: T) => U)|null`.
  `?(x: T) => U` is a syntax error.
- `0..4`, `{ [key]: T }` with an undeclared `key`, and bare field lists such
  as `{added, passed}` are prose, not types. Use `number`,
  `Record<string, T>` and `{added: number, passed: number}`.
- `@param opts.x` needs an `@param {object} opts` line before it.
- A `@type` tag inside a plain `/* … */` comment is ignored. It must be in a
  `/** … */` block directly above the declaration. The test catches this.

## Stricter, later

Each of these flags, run once over the checked modules, gives:

| flag | errors | |
|---|---|---|
| `--noImplicitReturns`, `--noFallthroughCasesInSwitch` | 0 | **on** in tsconfig.json |
| `--noUnusedLocals` | 0 | could be switched on; left off so that work in progress on these files is not failed for a leftover variable |
| `--noUnusedParameters` | 4 | unused callback and API parameters, kept on purpose |
| `--strictNullChecks` | 0 | **on** in tsconfig.json since #242, for the app and (inherited) the server: see below |
| `--noImplicitAny` | about 700 | the untyped inner helpers |

**The server project and `strictNullChecks` (#235).** The flag is one
setting for a whole program, and a program includes every checked module it
imports, so switching it on in `server/tsconfig.json` also checks the app
modules the server imports (`core/answer.js`, `core/review.js`,
`core/skillmap.js`, `core/diagnosis.js`, `core/mastery.js`, `core/run.js`,
`core/wordcard.js`, `core/difficulty.js`). Measured on 3 December 2026 it
gives 354 errors: 223 in `server/` (`server.mjs` 134, `calibrate.mjs` 23,
`teamduel.mjs` 22, `store.mjs` 15, `reader-claude.mjs` 7, `rubric-kjarni.mjs` 5,
`static.mjs` 4, `live.mjs` 3, two each in `reader.mjs`, `reader-greynir.mjs`,
`privs.mjs` and `rubric-frasogn.mjs`, one each in `guard.mjs` and `admin.mjs`)
and 131 in those app modules. The kinds: a value that may be null or
undefined used without a guard tsc can follow (`TS18047`/`TS18048`/`TS2531`,
about 125); a variable, default or array written `= null` or `= []` and so
typed `null` or `never[]` (`TS2322`/`TS2345`, about 120); and what follows
from those (`TS2339` "does not exist on type 'never'", about 70).
All of them are cleared (#242, December 2026): the flag is on in
`tsconfig.json`, and `server/tsconfig.json` inherits it and must not set it
(`tests/build/typecheck.test.js`). The steps, in order, as they were
measured with
`npx tsc -p server/tsconfig.json --strictNullChecks | grep -c "error TS"`, and
per file by piping the output through
`grep -o '^[a-z/]*[a-z-]*\.m\?js' | sort | uniq -c`:

1. **The app's step** clears the 131 errors in `core/*`. **Done**: no
   `src/js/` file is listed, and the flag is on for the app. How they were
   cleared, for the steps below: a `let x = null` or `[]` gets its type where
   it is made; `isObj` is a type guard (`@returns {x is Record<string, any>}`);
   a value the code has already guarded is cast in place with a comment
   saying why it is there; no statement changed what it does.
2. **The small server modules**: `store`, `reader*`, `rubric-*`, `static`,
   `live`, `privs`, `guard`, `admin` (45). **Done.** `store.mjs` loads its two
   maps together (`loadAll`), and its list files are typed
   `Record<string, any>[]` instead of `never[]`.
3. **`calibrate.mjs` and `teamduel.mjs`** (45). **Done.** Variables set in a
   store update's callback get their type in the initialiser's cast.
4. **`server.mjs`** (134). **Done.** As step 3, and what an update always
   sets when it reports no problem is read through `setInUpdate`, which
   throws a named error if it is missing.
5. **The flag is on** for the server. **Done.** Two places in the server were
   written so that tsc narrows without it and still read that way:
   `out.ok === false` on `putState`'s answer, and `writing.mjs` casting the
   reader's answer to `PlugAnswer` after its fault check.

Linting is a separate check: `npm run lint` (ESLint, `eslint.config.mjs`).
