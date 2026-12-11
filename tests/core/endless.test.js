/* Endalaus lota ♾️ (#147): a session with no end, which the pupil stops.

   The rules are core/run.js (ENDLESS, `endlessOpen`, `mixWindow`,
   `endlessLine`, `badgesWait`, `writeRun`), the log is core/runlog.js and
   the class goal core/classgoal.js; the questions come from the one chooser,
   tasks/session.js `nextQuestion`, through tests/helpers.js `practise`. The
   screens are checked in a real browser by tools/browser-test.mjs. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { seeded } from "../../src/js/core/duel.js";
import { overallNeed } from "../../src/js/core/progress.js";
import { TASKS } from "../../src/js/tasks/index.js";
import { mixReport, maxOf } from "../../src/js/core/mix.js";
import { runsSlice } from "../../src/js/core/runlog.js";
import { weekSessions, CLASS_GOAL } from "../../src/js/core/classgoal.js";
import {
  ENDLESS, endlessOpen, newRun, notePick, mixWindow, mixCounts, blockSize, endlessLine,
  badgesWait, writeRun, reportOf, countAnswer, TOPIC, streaksOffered, noteRescueWords,
} from "../../src/js/core/run.js";
import { drillControl } from "../../src/js/control/drill.js";
import { sessionControl } from "../../src/js/control/session.js";
import { rescueListHTML, RESCUE_SHOWN } from "../../src/js/ui/drill.js";
import { settle } from "../../src/js/core/answer.js";
import { questionOutcome } from "../../src/js/core/outcome.js";
import { practise } from "../helpers.js";

const lex = buildLexicon(DATA);
const D0 = "2026-11-23";            // a Monday

function pupil() {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  return { S, sess: newSession(S, D0) };
}

const start = (S, topic, opts = {}, today = null) =>
  newRun(S, topic, ENDLESS.block, null, { endless: true, ...opts }, today, () => [], 0);

test("#147: ∞ opens at overall level 4, and a break does not lock it again", () => {
  assert.equal(ENDLESS.level, 4);
  const S = blankState();
  assert.equal(endlessOpen(S), false);
  S.xp = overallNeed(4) - 1;
  assert.equal(endlessOpen(S), false, "one XP short of level 4");
  S.xp = overallNeed(4);
  assert.equal(endlessOpen(S), true);
  /* XP faded (core/progress.js applyDecay), the best level stays. */
  S.xp = 10; S.bestLevel = 4;
  assert.equal(endlessOpen(S), true);
});

test("#147: the record has no end; Lota dagsins and assignments keep theirs", () => {
  const { S } = pupil();
  const r = start(S, TOPIC.MIXED);
  assert.equal(r.endless, true);
  assert.equal(r.n, Infinity);
  assert.equal(blockSize(r), ENDLESS.block);
  assert.ok(!(r.i >= r.n), "never over by its count");
  const today = { n: 10, reviews: [], slots: [] };
  for (const [what, x] of [
    ["Lota dagsins", newRun(S, TOPIC.TODAY, 10, null, { endless: true }, today, () => [], 0)],
    ["an assignment", start(S, TOPIC.ASSIGNED, { assignment: { id: "a", target: {}, scope: {} } })],
  ]) {
    assert.equal(x.endless, false, what);
    assert.equal(x.n, 10, what);
  }
  /* An ordinary session is not endless, and its block is its size. */
  const plain = newRun(S, "nafnord", 15, null, {}, null, () => [], 0);
  assert.equal(plain.endless, false);
  assert.equal(blockSize(plain), 15);
});

test("#147: the picker remembers ∞ as the size last chosen", () => {
  const S = blankState();
  notePick(S, "nafnord", ENDLESS.block, { endless: true });
  assert.deepEqual([S.settings.runTopic, S.settings.runSize], ["nafnord", "endless"]);
  notePick(S, "nafnord", 15, {});
  assert.equal(S.settings.runSize, 15);
});

test("#147: the mix rule sees a block of ten, counted again from every tenth answer", () => {
  const { S } = pupil();
  const r = start(S, TOPIC.MIXED);
  const add = (type) => countAnswer(r, { inRun: true, typeId: type }, true, [], []);
  for (let k = 0; k < 9; k++) add(k < 4 ? "fill" : "choice");
  assert.deepEqual(mixWindow(r), { n: 10, counts: { fill: 4, choice: 5 } });
  add("table");
  assert.deepEqual(mixWindow(r), { n: 10, counts: {} }, "the eleventh question starts a new block");
  add("fill");
  assert.deepEqual(mixWindow(r), { n: 10, counts: { fill: 1 } });
  /* The whole session is still counted for everything else. */
  assert.deepEqual(mixCounts(r), { fill: 5, choice: 5, table: 1 });
  /* An ordinary session: the whole of it, against its size. */
  const plain = newRun(S, TOPIC.MIXED, 15, null, {}, null, () => [], 0);
  countAnswer(plain, { inRun: true, typeId: "fill" }, true, [], []);
  assert.deepEqual(mixWindow(plain), { n: 15, counts: { fill: 1 } });
});

/** An endless session of `n` answers on `topic`, answered by `answer`. */
const endless = (topic, n, seed, answer = () => true) => {
  const { S, sess } = pupil();
  return { S, ...practise({ lex, S, sess, topic, today: D0, random: seeded(seed), opts: { endless: true },
    answer, limit: n }) };
};

test("#147: sixty questions keep the mix rule in every block of ten, on a skill and mixed", () => {
  for (const topic of ["nafnord", "fornofn", "lysingarord", TOPIC.MIXED]) {
    const available = topic === TOPIC.MIXED ? null
      : TASKS.filter((t) => (t.skill === topic || (t.anyOf || []).includes(topic)) && t.id !== "meaning").map((t) => t.id);
    for (const seed of [1, 2]) {
      const { tasks, run } = endless(topic, 60, 40 + seed, (t, i) => i % 4 !== 2);
      assert.equal(tasks.length, 60, `${topic}: stopped at ${tasks.length}`);
      assert.equal(run.i, 60);
      assert.equal(run.endless, true);
      const types = tasks.map((t) => t.typeId);
      for (let b = 0; b < 60; b += 10) {
        const block = types.slice(b, b + 10);
        /* Re-asks and reviews are outside the rule, as in any session. */
        const ruled = block.filter((_, k) => !tasks[b + k].reask && !tasks[b + k].review);
        const rep = mixReport(ruled, available);
        /* Against the block's ten, not the questions left once those are out. */
        const over = Object.entries(rep.counts).filter(([id, c]) => c > maxOf(id, ENDLESS.block));
        assert.deepEqual(over, [], `${topic} seed ${seed}, block ${b / 10 + 1}: over the cap — ${JSON.stringify(rep.counts)}`);
        if (ruled.length === 10) assert.ok(rep.kinds >= 3, `${topic} seed ${seed}, block ${b / 10 + 1}: ${JSON.stringify(rep.counts)}`);
      }
    }
  }
});

test("#147: a missed cloze's noun comes back 3–5 questions on, late in a long session too", () => {
  let checked = 0, late = 0;
  for (let seed = 0; seed < 30; seed++) {
    const missed = [];
    const { tasks } = endless("nafnord", 55, 700 + seed, (t, i) => {
      if (t.type === "fill" && !t.noRepeat && !t.reask && !t.review && i % 9 === 3 && i < 50) { missed.push(i); return false; }
      return true;
    });
    for (const i of missed) {
      const w = tasks[i].word;
      /* Up to the next miss of the same noun, if it is missed again. */
      const until = missed.find((k) => k > i && tasks[k].word === w) ?? tasks.length;
      const back = tasks.findIndex((t, k) => k > i && k <= until && t.reask && t.word === w);
      if (back < 0) continue;               // the block's share of clozes was used up, or the noun came anyway
      checked++;
      if (i >= 30) late++;
      assert.ok(back - i >= 3 && back - i <= 5, `seed ${seed}: missed at ${i}, back at ${back}`);
    }
  }
  assert.ok(checked >= 10, `only ${checked} re-asks seen`);
  assert.ok(late >= 3, `only ${late} re-asks after the third block`);
});

test("#147: quitting writes the session down — counts past a hundred kept, marked endless", () => {
  const { S, tasks, run } = endless(TOPIC.MIXED, 120, 9, (t, i) => i % 5 !== 0);
  assert.equal(tasks.length, 120);
  S.xp += 240;
  const xp = writeRun(S, run, reportOf(run, S, TASKS), D0, 1000);
  assert.equal(xp, 240);
  const last = S.runs[S.runs.length - 1];
  assert.deepEqual({ n: last.n, c: last.c, j: last.j, e: last.e, topic: last.topic },
    { n: 120, c: run.c, j: run.j, e: 1, topic: TOPIC.MIXED });
  /* The server and every merge clean the log with this: nothing is cut. */
  const clean = runsSlice.clean(S.runs);
  assert.deepEqual(clean[clean.length - 1], last);
  /* An ordinary session carries no mark; a forged one is dropped. */
  assert.equal("e" in runsSlice.clean([{ at: 1, d: D0, topic: "x", n: 10, c: 1, j: 1, xp: 0, top: [] }])[0], false);
  assert.equal("e" in runsSlice.clean([{ at: 1, d: D0, topic: "x", n: 10, c: 1, j: 1, xp: 0, top: [], e: "yes" }])[0], false);
});

test("#147: the class goal counts an endless session when it reached the goal's minimum", () => {
  const S = blankState();
  S.runs = [
    { at: 1, d: D0, topic: "blandad", n: CLASS_GOAL.lotaMin - 1, c: 5, j: 9, xp: 30, top: [], e: 1 },
    { at: 2, d: D0, topic: "blandad", n: CLASS_GOAL.lotaMin, c: 8, j: 10, xp: 40, top: [], e: 1 },
    { at: 3, d: D0, topic: "nafnord", n: 64, c: 50, j: 64, xp: 300, top: [], e: 1 },
  ];
  assert.equal(weekSessions(S, D0), 2);
});

test("#147: the line it ends with — answers, right answers, XP", () => {
  assert.equal(endlessLine({ i: 34, c: 28, j: 34 }, 240), "34 svör · 28 rétt · +240 XP");
  assert.equal(endlessLine({ i: 21, c: 20, j: 21 }, 90), "21 svar · 20 rétt · +90 XP");
  assert.equal(endlessLine({ i: 11, c: 0, j: 11 }, 0), "11 svör · 0 rétt · +0 XP");
  /* Nothing graded (the pupil's own words): no "rétt". */
  assert.equal(endlessLine({ i: 5, c: 0, j: 0 }, 20), "5 svör · +20 XP");
});

test("#147: badges wait for the summary in a session that has one, not in Endalaus lota", () => {
  const { S } = pupil();
  assert.equal(badgesWait(null), false);
  assert.equal(badgesWait(newRun(S, TOPIC.MIXED, 10, null, {}, null, () => [], 0)), true);
  assert.equal(badgesWait(start(S, TOPIC.MIXED)), false);
});

test("#147: the line it ends with holds off a new version until it is gone (ui/pwa.js momentOf)", async () => {
  const { momentOf } = await import("../../src/js/ui/pwa.js");
  const { safeMoment } = await import("../../src/js/core/safemoment.js");
  /* The picker after quitting, as the page has it: a stand-in document. */
  const on = new Set(["#task #runstart", "section.view"]);
  const doc = (toast) => ({
    activeElement: null, visibilityState: "visible",
    querySelector: (sel) => (sel.split(",").map((x) => x.trim()).some((x) => on.has(x) || (toast && x === "#toast")) ? {} : null),
    querySelectorAll: (sel) => (sel === "section.view" ? [{ id: "view-practice", hidden: false }] : []),
    getElementById: () => null,
  });
  const app = { run: null, cur: null, runDone: null, sitting: { active: () => false } };
  const was = globalThis.document;
  try {
    globalThis.document = doc(true);
    assert.equal(safeMoment(momentOf(app)), false, "with the line on the screen");
    globalThis.document = doc(false);
    assert.equal(safeMoment(momentOf(app)), true, "once it has gone");
  } finally {
    if (was === undefined) delete globalThis.document; else globalThis.document = was;
  }
});

/* ---------- #150: errors and hard words ------------------------------------ */

test("#150: Þrjár í röð is offered in an ordinary session, never in Endalaus lota", () => {
  const { S } = pupil();
  assert.equal(streaksOffered(null), false);
  assert.equal(streaksOffered(newRun(S, TOPIC.MIXED, 10, null, {}, null, () => [], 0)), true);
  assert.equal(streaksOffered(start(S, TOPIC.MIXED)), false);
});

test("#150: a word hard in Endalaus lota is noted once; an ordinary session notes nothing", () => {
  const { S } = pupil();
  const r = start(S, TOPIC.MIXED);
  const h = (word, action = "streak") => ({ word, action, times: 1, why: "" });
  assert.deepEqual(noteRescueWords(r, [h("hestur|kk")]), ["hestur|kk"]);
  assert.deepEqual(noteRescueWords(r, [h("hestur|kk"), h("kona|kvk")]), ["kona|kvk"], "once per word");
  assert.deepEqual(noteRescueWords(r, [h("borð|hk", "learning")]), [],
    "a word sent back to the words in learning is not one Þrjár í röð would have had");
  assert.deepEqual(noteRescueWords(r, undefined), []);
  assert.deepEqual(r.rescue, ["hestur|kk", "kona|kvk"]);
  const plain = newRun(S, TOPIC.MIXED, 10, null, {}, null, () => [], 0);
  assert.deepEqual(noteRescueWords(plain, [h("hestur|kk")]), []);
  assert.equal(plain.rescue, undefined);
});

/** The drill controller on a stand-in app: no page, no other controller. */
function host(run) {
  const { S, sess } = pupil();
  const app = { ...drillControl(), S, sess, lex, run, cur: { typeId: "fill", skill: "nafnord" } };
  const calls = [];
  app.offerWordStreak = (w) => { calls.push(["word", w]); return true; };
  app.offerStreak = (f) => { calls.push(["pattern", f]); };
  return { app, calls };
}

/** A question of the stand-in app ends, as app.js `finish` ends one: what it
    means (core/outcome.js), then the controllers' turn. */
function ended(app, correct, findings = [], hard = []) {
  const o = questionOutcome(app.S, app.sess, app.cur, { correct, findings, hard },
    { today: D0, run: app.run, drill: app.drill, lex });
  app.streakAnswered(o.correct, o.findings, true, o.hard);
  app.drillAnswered(o);
  return o;
}

test("#150: a diagnosed miss in Endalaus lota offers no Þrjár í röð; its hard word waits for the quit", () => {
  const { S } = pupil();
  const { app, calls } = host(start(S, TOPIC.MIXED));
  const hard = [{ word: "hestur|kk", action: "streak", times: 1, why: "" }];
  ended(app, false, [{ p: "thf_thgf" }], hard);
  ended(app, false, [{ p: "thf_thgf" }], hard);
  assert.deepEqual(calls, [], "neither on the word nor on the pattern");
  assert.equal(app.streakOffer, null);
  assert.deepEqual(app.run.rescue, ["hestur|kk"]);
  /* The quit (control/session.js endRun): one offer listing the words. */
  app.run.rescue.push("kona|kvk");
  app.offerRescue(app.run.rescue);
  assert.deepEqual(app.drillOffer.words.map((w) => w.key), ["hestur|kk", "kona|kvk"]);
  assert.equal(app.drillOffer.key, "hestur|kk");
  /* Offered once: the same words after the next session are not offered again. */
  app.drillOffer = null;
  app.offerRescue(["hestur|kk", "kona|kvk"]);
  assert.equal(app.drillOffer, null);
});

test("#150: an ordinary session still offers Þrjár í röð — the word first, else the pattern", () => {
  const { S } = pupil();
  const { app, calls } = host(newRun(S, TOPIC.MIXED, 10, null, {}, null, () => [], 0));
  app.streakAnswered(false, [{ p: "thf_thgf" }], true, [{ word: "hestur|kk", action: "streak", times: 1, why: "" }]);
  assert.deepEqual(calls, [["word", "hestur|kk"]]);
  app.offerWordStreak = (w) => { calls.push(["word", w]); return false; };
  app.streakAnswered(false, [{ p: "thf_thgf" }], true, []);
  assert.deepEqual(calls.at(-1), ["pattern", [{ p: "thf_thgf" }]]);
  assert.equal(app.run.rescue, undefined);
});

test("#150: the words not drilled come back when a drill on one of them ends; only Ekki núna drops them", () => {
  const { S } = pupil();
  const { app } = host(start(S, TOPIC.MIXED));
  app.openView = () => {};
  app.next = () => {};
  /* stopDrill draws the strip (ui/drill.js): a page with no #drillbar. */
  const was = globalThis.document;
  globalThis.document = /** @type {any} */ ({ getElementById: () => null });
  try {
    const words = ["hestur|kk", "kona|kvk", "borð|hk", "hús|hk"];
    app.offerRescue(words);
    assert.equal(app.drillOffer.words.length, 4);
    /* A word picked: the drill begins, the other three wait. */
    app.startDrill("kona|kvk");
    assert.equal(app.drill.key, "kona|kvk");
    assert.equal(app.drillOffer, null);
    /* Stopped half-way: the three are offered again, in their order. */
    app.stopDrill();
    assert.deepEqual(app.drillOffer.words.map((w) => w.key), ["hestur|kk", "borð|hk", "hús|hk"]);
    /* Done to the end: the two left come back under the result. */
    app.startDrill("borð|hk");
    app.cur = { drill: true };
    for (let k = 0; k < 40 && app.drill; k++) ended(app, true);
    assert.equal(app.drill, null);
    assert.ok(app.drillDone, "the result is shown");
    assert.deepEqual(app.drillOffer.words.map((w) => w.key), ["hestur|kk", "hús|hk"]);
    /* The last two: one drilled, then the one left is the plain one-word offer. */
    app.drillDone = null;
    app.startDrill("hús|hk");
    app.stopDrill();
    assert.deepEqual(app.drillOffer.words.map((w) => w.key), ["hestur|kk"]);
    /* "Ekki núna" (ui/drill.js) sets the offer aside, and nothing brings it back. */
    app.drillOffer = null;
    app.startDrill("kona|kvk");
    app.stopDrill();
    assert.equal(app.drillOffer, null);
  } finally {
    if (was === undefined) delete globalThis.document; else globalThis.document = was;
  }
});

test("#150: the offer after Endalaus lota does not use up the visit's own rescue offers", () => {
  const { S } = pupil();
  const { app } = host(start(S, TOPIC.MIXED));
  app.offerRescue(["hestur|kk", "kona|kvk", "borð|hk", "hús|hk"]);
  assert.equal(app.drillOffered.size, 0, "considerOffer's budget of three is untouched");
  assert.equal(app.rescueOffered.size, 4);
  /* … and a word in it is not offered again outside a session the same visit. */
  app.run = null; app.drillOffer = null;
  app.offerHardDrill([{ word: "hestur|kk", action: "streak", times: 1, why: "" }]);
  assert.equal(app.drillOffer, null);
});

test("#150: the strip names at most three words, each with its button, and says how many more", () => {
  const w = (lemma, cls = "kk") => ({ key: `${lemma}|${cls}`, lemma });
  const two = rescueListHTML([w("hestur"), w("kona", "kvk")]);
  assert.equal(RESCUE_SHOWN, 3);
  assert.equal((two.match(/data-rescue=/g) || []).length, 2);
  assert.match(two, /Bjarga orðinu <em>hestur<\/em>/);
  assert.doesNotMatch(two, /til viðbótar/);
  const five = rescueListHTML([w("hestur"), w("kona", "kvk"), w("borð", "hk"), w("hús", "hk"), w("bíll")]);
  assert.equal((five.match(/data-rescue=/g) || []).length, 3);
  assert.match(five, /<em>borð<\/em> og 2 til viðbótar/);
  assert.doesNotMatch(five, /hús|bíll/);
  assert.equal((five.match(/id="drillno"/g) || []).length, 1, "one Ekki núna for them all");
});

test("#150: real misses through settle make a word hard; Endalaus lota notes it once", () => {
  const S = blankState();
  const sess = newSession(S);
  const run = start(S, TOPIC.MIXED);
  const app = { ...drillControl(), S, sess, lex: { lookup: () => null }, run, cur: { typeId: "fill" } };
  const word = "hestur|kk";
  for (let i = 0; i < 5; i++) {
    const task = { type: "gap", typeId: ["fill", "parse", "fill", "parse", "fill"][i], skill: "nafnord", word };
    const j = { ok: false, findings: [], xp: 0, finish: { correct: false },
      effects: [{ do: "record", skill: "nafnord", word, ok: false }] };
    const out = settle(S, sess, task, j);
    app.cur = task;
    questionOutcome(S, sess, task, out, { today: D0, run, lex });
    app.streakAnswered(false, [], true, out.hard || []);
  }
  assert.deepEqual(run.rescue, [word]);
});

test("#150: a new session sets aside the words left from the offer; a drill after it does not bring them back", () => {
  const { S, sess } = pupil();
  const { app } = host(start(S, TOPIC.MIXED));
  const session = sessionControl();
  Object.assign(app, {
    startRun: session.startRun, openView: () => {}, next: () => {}, save: () => {},
    fillLearning: () => {}, sitting: { runStarted: () => {} }, sess: { ...sess, visitDay: null },
  });
  const was = globalThis.document;
  globalThis.document = /** @type {any} */ ({ getElementById: () => null });
  try {
    app.run = null;
    app.offerRescue(["hestur|kk", "kona|kvk"]);
    app.startDrill("kona|kvk");
    assert.equal(app.rescueLeft.length, 1, "hestur waits for the drill to end");
    app.startRun(TOPIC.MIXED, 10, null, { review: false });
    assert.deepEqual(app.rescueLeft, []);
    app.run = null;
    app.startDrill("borð|hk");
    app.stopDrill();
    assert.equal(app.drillOffer, null, "an unrelated drill brings nothing back");
  } finally {
    if (was === undefined) delete globalThis.document; else globalThis.document = was;
  }
});
