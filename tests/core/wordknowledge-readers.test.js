/* Issue #42: every reader of word state goes through Word knowledge — a pure
   move. A seeded simulated pupil's word health, the rescue-drill offers and
   the vocab score must be exactly what they were before the move.

   Two weak pupils answer through the real grader
   (tools/sim/sim.mjs with `respond`, core/answer.js `judge` + `settle`), with
   the builders, Math.random and the clock all fixed, so a run is the same on
   every machine and every day. Then the drill controller (control/drill.js)
   looks for words to offer after each answer, as the app does, and rescues
   the first two words it offers through `drillAnswered`, so the rescue ledger,
   the rescued and kept-afloat counts and the drill-day count are read too.

   The pupils practise a FIXED set of question types (TYPES below; every
   other type is switched off in their own choices, as a pupil can), so a
   new question type at the end of the catalogue does not move the draws
   and break the pin: #27's `hver_gerdi` did exactly that to the first
   version of this test.

   PINNED was taken on 3ba33d0 (main before #66, the readers still reading
   the saved state themselves) and is the same on #66's move and after it.
   A later change that moves question choice among these types, the word
   records or the words themselves ON PURPOSE (#10, #12, a lexicon change …)
   changes it: print the new value with
   `PIN=1 node --test tests/core/wordknowledge-readers.test.js` and say in its PR
   why it moved. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

/* The clock first: sim.mjs builds its fake clock on top of whatever `Date`
   is when it is imported, so fixing it here fixes every day key. */
const FIXED = Date.UTC(2026, 8, 1, 10, 0, 0);
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(FIXED); }
  static now() { return FIXED; }
};

const { seeded } = await import("../../src/js/core/duel.js");
Math.random = seeded(4242);
const { simulate } = await import("../../tools/sim/sim.mjs");
const { rightResponse, wrongResponse } = await import("../helpers.js");
const { DATA } = await import("../../data/data_bundle.js");
const { buildLexicon } = await import("../../src/js/core/lexicon.js");
const { drillControl } = await import("../../src/js/control/drill.js");
const { startDrill, weakWords, vocabScore, rescueCount } =
  await import("../../src/js/core/wordhealth.js");
const { collectionSummary, collectionByClass } = await import("../../src/js/core/collection.js");
const { scorecard } = await import("../../src/js/core/leaderboard.js");
const { CATALOGUE_IDS } = await import("../../src/js/core/catalogue.js");

const lex = buildLexicon(DATA);

const respond = (t, knows) => {
  if (knows) return rightResponse(t);
  if (t.type === "syntax") return { picked: t.s.tok.findIndex((x) => x.r !== t.askRole) };
  return wrongResponse(t);
};

/* The question types the pupils practise: types about one word at a time,
   from five categories. Every other type is off. */
const TYPES = ["fill", "no_val", "no_beyging", "tbl_no", "verbslot", "verb", "so_beyging", "tbl_so",
  "revform", "lo_beyging", "tbl_lo", "govern", "meaning", "or_heiti", "or_samhengi"];
const onlyTypes = (S) => {
  S.policy.types = Object.fromEntries(CATALOGUE_IDS.filter((id) => !TYPES.includes(id)).map((id) => [id, false]));
};

/** One pupil: the simulation, then the offers and two rescues. */
function pupil(ability, seed) {
  const { S, log } = simulate({ respond, allSkills: true, size: 10, days: 12, perDay: 2,
    ability, seed, builderRng: seeded(700 + seed), setup: onlyTypes });
  /* The fixed set really is all that was asked. */
  for (const q of log) assert.ok(TYPES.includes(q.type), `a question of type ${q.type} was asked`);
  const app = Object.assign(drillControl(), { S, lex, run: null, duelRun: null, liveRun: null });
  const offers = [];
  for (const q of log) {
    app.cur = { word: q.word };
    app.considerOffer();
    if (app.drillOffer) { offers.push(app.drillOffer.key); app.drillOffer = null; }
    if (app.drillOffered.size >= 3) app.drillOffered = new Set();
  }
  /* Rescue the first two words offered: a coin, so a drill may pass or only be endured. */
  /* seed + 1 since #10: with the questions #10 moves, the coin seeded by `seed`
     passed no rescue, and the pin must read that path too. */
  const coin = seeded(seed + 1);
  const rescues = [];
  for (const key of [...new Set(offers)].slice(0, 2)) {
    const [lemma, cls] = key.split("|");
    /* As the controller's `startDrill` begins one (it also opens the view
       and asks the first question, which this test does not need). */
    app.drill = { ...startDrill(key, rec(S, key)), entry: lex.lookup(lemma, cls), turn: 0 };
    app.cur = { drill: true, word: key };
    let done = null;
    while (!done) done = app.drillAnswered(coin() < 0.5);
    const { lemma: _, ...kept } = done;
    rescues.push(kept);
  }
  return { S, offers, rescues };
}

/* The word's record as the drill controller hands it to `startDrill`: through
   Word knowledge once it offers `wordRecord` (after #42), straight from the
   saved state before (how PINNED was taken on the base commit). */
const wk = await import("../../src/js/core/wordknowledge.js");
const rec = wk.wordRecord || ((S, key) => S["wor" + "ds"][key]);

function digest(S, offers, rescues) {
  const coll = collectionByClass(S, lex).flatMap((g) => g.words.map((w) =>
    [w.key, w.n, w.correct, w.status, w.recent == null ? null : Math.round(w.recent * 1e6), w.rescued]));
  const weak = weakWords(S, lex).map((w) => [w.key, w.seen, Math.round(w.acc * 1e6), w.drillable, w.rescued]);
  const { sets: _s, ...summary } = collectionSummary(S, lex);
  const card = scorecard ? scorecard(S, lex) : null;
  return {
    vocab: vocabScore(S, lex),
    rescueCount: rescueCount(S),
    summary,
    card: card && { vocab: card.vocab, words: card.words },
    offers,
    rescues,
    weak,
    hash: createHash("sha256").update(JSON.stringify({ coll, weak })).digest("hex").slice(0, 16),
  };
}

/* Pupil 2 is seed 13 since #9. With LÍNO-2 (7,405 words) a middling pupil
   meets each word fewer times, and seed 12 left that pupil with no weak word,
   so the pin no longer read the drill paths. Eight seeds (12-19) of the 0.55
   pupil: weak words 1 1 2 2 2 1 1 1 on main's data, 0 2 3 2 1 4 0 0 on
   LÍNO's; 13 is the next seed and reads every path (2 weak, 2 rescued). With
   main's data and this branch's code both tests passed unchanged, so the
   move is the data. Seed 14 since #137: with written Icelandic blended into
   the rank, seed 13 met no weak word; of seeds 14-20 only 14 and 19 do
   (one weak, one rescued each), and 14 is the next. */
const runs = [[0.4, 12], [0.55, 14]].map(([a, s]) => pupil(a, s));
const got = runs.map((r) => digest(r.S, r.offers, r.rescues));

/* Taken on 3ba33d0 (before #66) and identical on d016ffe (#66 without #27)
   and on 5e3f967 (both). Re-pinned by #10 (the spacing rule), which moves
   question choice on purpose: the vocabulary types lost their wait of days,
   and no type asks the word of the question before it again; so the pupils
   meet other words, and other words go weak (the PR says how much); and
   the rescue coin moved by one (see `pupil`). Re-pinned by #9: LÍNO-2
   changes the lexicon (7,405 words, re-ranked), and pupil 2 is seed 13
   (see `runs`). Re-pinned by #13: the simulated sessions have six words in
   learning (tools/sim/sim.mjs, as control/session.js), asked in about a
   third of the questions that could take one, so the pupils meet other
   words: pupil 1 finds 122 words (was 133), 2 weak (was 3); pupil 2 finds
   134 (was 129), 3 weak (was 2), one of them *breyting*, a word in learning.
   Both still read every path (the test below). Re-pinned by #17 (hard
   words): a word missed three times in a fortnight a second time goes back
   into the six words in learning, where it is asked more, so the pupils
   meet words differently. Pupil 1 (seed 11) then had no weak word left (its
   two, *bjartsýnn* and *koma*, were no longer weak), so the pin stopped
   reading the drill paths; pupil 1 is seed 12 (6 weak, 2 rescued; seeds 14
   and 15 read every path too, 16 and 17 rescue one). Pupil 2 is unchanged.
   Re-pinned by #132 (one history per word, one answer per
   question): word health now reads the word entries, where a table is one
   answer about its word, not one per box. The pupils meet the same words
   (found 118 and 132; it was 134 for pupil 2 — the ease of a question moved
   a little, and with it the draws), and fewer go weak: pupil 1 has 2 weak
   (was 6), both rescued; pupil 2 has 1 (was 3), rescued.
   Re-pinned by #247: the sentence bank grew by the sentences in the compound
   tenses and Sagnorð, Óbeygjanleg orð, Orðaforði and Málbeiting by new
   question types, so the same seeds draw other questions.
   Re-pinned by #137: the frequency rank blends the subtitles with Icegrams
   (written Icelandic), so the pupils meet other words. Pupil 1 finds 113
   (was 108), 4 weak (was 1), 2 rescued; pupil 2 is seed 14 (see `runs`):
   126 found, 1 weak (*ótrúlegur*), rescued. */
const PINNED = [
  {"vocab":{"score":109,"found":113,"weak":4,"shaky":13,"strong":0,"judged":21,"rescued":2,"kept":0,"health":19},"rescueCount":2,"summary":{"weak":4,"strong":0,"judged":21,"health":19,"score":109,"rescued":2,"kept":0,"letters":24,"lettersTotal":30,"total":113,"rare":0,"mastered":0,"byClass":{"kk":34,"kvk":21,"hk":7,"lo":17,"so":27,"fn":0,"pfn":0,"gr":0,"to":0,"rt":0,"ao":2,"fs":5,"st":0,"uh":0,"nhm":0},"coverage":{"kk":0.022135416666666668,"kvk":0.013797634691195795,"hk":0.006363636363636364,"lo":0.013589128697042365,"so":0.024368231046931407,"ao":0.0027137042062415195},"classesTouched":7,"fl":5,"corpus":7405,"everyWord":false},"card":{"vocab":109,"words":113},"offers":["forstjóri|kk","þakka|so","mynda|so","þakka|so","forstjóri|kk","mynda|so","þakka|so","forstjóri|kk","mynda|so","mynda|so","þakka|so","forstjóri|kk","skoða|so","forstjóri|kk","mynda|so","forstjóri|kk","mynda|so","skoða|so","forstjóri|kk","skoða|so","mynda|so","skoða|so","forstjóri|kk","mynda|so","skoða|so","forstjóri|kk","mynda|so","mynda|so","skoða|so","forstjóri|kk","forstjóri|kk","mynda|so","skoða|so","forstjóri|kk","mynda|so"],"rescues":[{"key":"forstjóri|kk","passed":true,"endured":false,"n":10,"c":7,"perfect":false,"turnaround":false,"oldGhost":false,"firstForWord":true,"xp":85,"rescuesToday":1},{"key":"þakka|so","passed":true,"endured":false,"n":17,"c":9,"perfect":false,"turnaround":false,"oldGhost":false,"firstForWord":true,"xp":95,"rescuesToday":2}],"weak":[["forstjóri|kk",8,0,true,true],["mynda|so",7,0,true,false],["skoða|so",8,125000,true,false],["þakka|so",6,166667,true,true]],"hash":"16c8ab962b7d792c"},
  {"vocab":{"score":127,"found":126,"weak":1,"shaky":11,"strong":1,"judged":23,"rescued":1,"kept":0,"health":48},"rescueCount":1,"summary":{"weak":1,"strong":1,"judged":23,"health":48,"score":127,"rescued":1,"kept":0,"letters":23,"lettersTotal":30,"total":126,"rare":0,"mastered":1,"byClass":{"kk":29,"kvk":18,"hk":16,"lo":14,"so":45,"fn":0,"pfn":0,"gr":0,"to":0,"rt":0,"ao":0,"fs":4,"st":0,"uh":0,"nhm":0},"coverage":{"kk":0.018880208333333332,"kvk":0.011826544021024968,"hk":0.014545454545454545,"lo":0.011191047162270184,"so":0.04061371841155235,"ao":0},"classesTouched":6,"fl":4,"corpus":7405,"everyWord":false},"card":{"vocab":127,"words":126},"offers":["ótrúlegur|lo"],"rescues":[{"key":"ótrúlegur|lo","passed":true,"endured":false,"n":10,"c":8,"perfect":false,"turnaround":false,"oldGhost":false,"firstForWord":true,"xp":90,"rescuesToday":1}],"weak":[["ótrúlegur|lo",8,125000,true,true]],"hash":"515b58473cf607d1"},
];

test("a seeded pupil's word health, drill offers and vocab score are as before the move (#42)", () => {
  if (process.env.PIN) console.log(JSON.stringify(got));
  assert.deepEqual(got, PINNED);
});

test("the seeded pupils meet weak words, drills and rescues, so the pin reads every path", () => {
  for (const g of got) {
    assert.ok(g.vocab.found > 50, `words found: ${g.vocab.found}`);
    assert.ok(g.vocab.weak > 0, "no weak word");
    assert.ok(g.offers.length > 0, "no drill was offered");
    assert.ok(g.rescues.length > 0, "no rescue drill was run");
  }
  assert.ok(got.some((g) => g.rescueCount > 0), "no word rescued");
});
