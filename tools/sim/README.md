# tools/sim — simulations behind the v6.12 critique

Run from anywhere with Node 18+; nothing here writes to the project.

| script | what it prints | time |
|---|---|---|
| `node tools/sim/mixed.mjs` | Mixed sessions, 3 ability levels × 8 pupils × 40 days: level mix, repeats, XP and levels per day, how soon a missed cell returns | ~20 s |
| `node tools/sim/topics.mjs` | 30 sessions of ten per category: exact repeats, level by position in the session | ~15 s |
| `node tools/sim/pools.mjs` | Every question type at band 1, 3, 5 × 600 builds: distinct questions, sentences, levels | ~30 s |
| `node tools/sim/diagnosis.mjs` | Synthetic wrong answers of 22 kinds and the pattern each is filed under | ~10 s |
| `node tools/sim/frames.mjs` | Which sentence frames and cases dominate the cloze types | ~10 s |
| `node tools/sim/burn.mjs` | Vocabulary questions shown, and how many different words (until #10: items marked asked vs. shown) | ~10 s |
| `node tools/sim/spacing.mjs [pupils] [days]` | The spacing rule (#10): the same word in the same type twice in a row, the same word straight back in another type, vocabulary words met again the same day or within a week | ~40 s |
| `node tools/sim/production.mjs` | Samples of Villuveiðar, Umritun, Setningasmiðja at three bands | ~2 s |
| `node tools/sim/levels.mjs [daysPerWeek] [sessionsPerDay]` | XP per active day and the day each overall level is reached, with every reward the app pays (`rewards: true`: day multiplier, retries, a perfect table's bonus). Default one session on four days a week (critique item 60) | ~2 min |
| `node tools/sim/placement.mjs [pupils]` | The placement round of the guided first run (item 84): where a weak, a middle and a strong pupil are placed, and the year suggested, for a pupil who says 8. bekkur, 10. bekkur or nothing | ~25 s |
| `node tools/sim/vocab.mjs` | The block list and the frequency rank of a list of coarse words | ~1 s |
| `node tools/sim/progress-fixture.mjs inputs\|expected [root]` | Writes the saved-progress fixture of tests/core/saved-progress.test.js (#50): one simulated pupil on two devices, and what the code under `root` makes of it (loaded, merged, checked by the server) | ~5 s |

`sim.mjs` is the shared engine: `simulate({ ability, learn, days, perDay, size, topic, allSkills, seed })`
(and `setup(S)`, called once on the blank state: the pupil's own choices, such as question types switched off).
The pupil answers right with probability `ability − 0.04·(level−1) − a penalty for tables and
production + learn·(times this cell was met)`. It is a model: read the output as sizes, not decimals.
It replaces `Date` with a fake clock to move through days. The next question is chosen by the
program's own `nextQuestion` (`src/js/tasks/session.js`, #124), so the choice cannot drift from the
app's; what happens after an answer still mirrors `app.finish` by hand — if that changes, update
`sim.mjs` with it.

v6.13, the review queue (`core/review.js`): the simulated session opens with up to three due entries
and brings a missed cloze noun back three to five questions on (`tasks/session.js` calls
`tasks/review.js`), and every judged answer is written to the queue. `simulate({ review: false })`
runs with no queue at all (no opening reviews, no noun brought back, nothing written to the queue)
for a before/after comparison.
`mixed.mjs` prints how soon a miss returns in questions, and — the figure the queue is for — on which
DAY: the share of missed cells, and of missed word-and-cell pairs, that are asked again the next day.
Measured when the queue went in (8 pupils × 40 days × 20 questions, three abilities — weak / mid / strong):

| | before | after |
|---|---|---|
| questions until the missed cell is asked again (median) | 37 / 41 / 50 | 18 / 15 / 12 |
| the missed cell is asked again the next day | 29% / 26% / 23% | 70% / 85% / 96% |
| the same word in the same cell is asked again the next day | 2% / 2% / 1% | 34% / 67% / 85% |
| exact repeat questions (a review IS a repeat) | 7% / 7% / 7% | 13% / 15% / 15% |

(The builders draw from `Math.random` here, so a rerun moves these by a point or two.)

The weak pupil misses about ten questions a day and a session opens with three reviews, so not every
miss can come back the next day; the queue asks the freshest first (see the top of `core/review.js`).

v6.13: the builders are pure (`build(lex, view, rng)` → `{ task, effects }`), and `sim.mjs` applies the
effects of the one question it shows, as `tasks/session.js` `nextQuestion` does. Until #10 `burn.mjs` checked that as many
vocabulary items were marked asked as were shown; #10 removed the mark (`S.vocab`) with the wait of days
it served, and `burn.mjs` now counts the vocabulary questions and their words. `spacing.mjs` measures the
rule that replaced the wait: never the same word in the same type twice in a row.

Since item 72 a small version of these is a test: `tests/core/simulation.test.js` (about ten seconds of CPU).
It grades through `core/answer.js` `judge` and `settle`: `simulate({ respond, builderRng })` — the pupil
decides with probability p whether to know the answer, `respond(task, knows)` turns that into a right or a
wrong response, `judge` says which it was, and the builders draw from the seeded `builderRng`. Without
those two options the scripts behave as before (the answer is a modelled coin; the builders use `Math.random`).
The test asserts ranges (strong pupils get higher levels, a miss comes back the next day, exact repeats
per category under a ceiling, level 5 in the window `progress.js` promises), not the figures printed here.

v6.13, the placement round (`core/placement.js`, item 84): `placement.mjs` does not use `sim.mjs` — it keeps the real
clock and draws every random number from one seed, so its `simulatePlacement` is also what `tests/core/placement.test.js`
holds the round to. The pupil answers by the same model as above. Measured when it went in (200 pupils each; general
level, weak / mid / strong): 1.4 / 2.7 / 3.9 when the pupil says 8. bekkur (levels stop at 5), 1.5 / 3.1 / 5.0 for
10. bekkur, 1.5 / 2.9 / 4.6 with no year said. Of the strong pupils who said 8. bekkur about four in ten are offered
year 9; of the weak ones under one in a hundred.
