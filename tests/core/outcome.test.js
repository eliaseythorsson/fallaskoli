/* The end of a question (core/outcome.js), driven as app.js `finish` drives
   it: a real question, judged and settled, then `questionOutcome`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { TASKS } from "../../src/js/tasks/index.js";
import { judge, settle } from "../../src/js/core/answer.js";
import { newRun, TOPIC, ENDLESS } from "../../src/js/core/run.js";
import { startDrill } from "../../src/js/core/wordhealth.js";
import { questionOutcome, foundRareWord } from "../../src/js/core/outcome.js";
import { startGuide } from "../../src/js/core/guide-record.js";
import { MIN_USERS } from "../../src/js/core/rarity.js";
import { show, rightResponse, wrongResponse, seededRng } from "../helpers.js";

const lex = buildLexicon(DATA);
const DAY = "2026-12-11";
const FILL = TASKS.find((t) => t.id === "fill");

function pupil() {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  return { lex, S, sess: newSession(S, DAY) };
}

const NO_REVIEWS = () => [];

/** Fifty right answers behind the pupil: the next answer, right or wrong,
    wins "50 rétt" (`tot50`), which is won once. */
function fiftyRight(p) { p.S.totalCorrect = 50; }

/** A fill question, answered right or wrong, settled on DAY. */
function answered(p, ok, { inRun = false, mark = {} } = {}) {
  const t = show(p, FILL.build, seededRng(7));
  assert.ok(t, "a fill question can be built");
  Object.assign(t, { inRun, typeId: "fill" }, mark);
  const j = judge(t, ok ? rightResponse(t) : wrongResponse(t), p);
  return { t, said: settle(p.S, p.sess, t, j, { ms: 1000, today: DAY }) };
}

test("a wrong answer in a session: counted once, its patterns noted, no window between questions", () => {
  const p = pupil();
  const run = newRun(p.S, TOPIC.MIXED, 10, null, {}, null, NO_REVIEWS, 0);
  const { t, said } = answered(p, false, { inRun: true });
  const o = questionOutcome(p.S, p.sess, t, said, { today: DAY, run, lex });
  assert.equal(o.correct, false);
  assert.equal(o.counted, true);
  assert.equal(run.i, 1);
  assert.equal(run.j, 1);
  assert.equal(run.c, 0);
  assert.equal(t.closed, true, "closed, so it is never counted twice");
  assert.equal(o.runOver, false);
  assert.deepEqual(o.windows, { show: [], quiet: [] }, "inside a session the summary celebrates");
  /* Counted once: the same question ending again adds nothing. */
  const again = questionOutcome(p.S, p.sess, t, said, { today: DAY, run, lex });
  assert.equal(again.counted, false);
  assert.equal(run.i, 1);
});

test("the last question of a session says so", () => {
  const p = pupil();
  const run = newRun(p.S, TOPIC.MIXED, 1, null, {}, null, NO_REVIEWS, 0);
  const { t, said } = answered(p, true, { inRun: true });
  const o = questionOutcome(p.S, p.sess, t, said, { today: DAY, run, lex });
  assert.equal(o.runOver, true);
});

test("outside a session a badge won on a wrong answer waits for a right one", () => {
  const p = pupil();
  fiftyRight(p);
  const first = answered(p, false);
  const o1 = questionOutcome(p.S, p.sess, first.t, first.said, { today: DAY, lex });
  assert.ok(o1.won.some((b) => b.id === "tot50"), "won on a wrong answer");
  assert.ok(o1.won.every((b) => p.S.badges[b.id] && p.S.badges[b.id].last === DAY), "in the cabinet, dated");
  assert.deepEqual(o1.windows.show, [], "no window on a wrong answer");
  assert.ok(p.sess.heldBadges.length > 0, "held");
  const second = answered(p, true);
  const o2 = questionOutcome(p.S, p.sess, second.t, second.said, { today: DAY, lex });
  const opened = [...o2.windows.show, ...o2.windows.quiet].map((b) => b.id);
  for (const b of o1.won) assert.ok(opened.includes(b.id), `${b.id} opens with the right answer`);
});

test("a live round holds every badge while the clock runs", () => {
  const p = pupil();
  fiftyRight(p);
  const { t, said } = answered(p, true);
  const o = questionOutcome(p.S, p.sess, t, said, { today: DAY, lex, live: true });
  assert.ok(o.won.length > 0);
  assert.deepEqual(o.windows.show, []);
  assert.deepEqual(p.sess.heldBadges.map((b) => b.id), o.won.map((b) => b.id));
});

test("Endalaus lota: no window, and a word hard for the first time is kept for the rescue offer", () => {
  const p = pupil();
  const run = newRun(p.S, TOPIC.MIXED, Infinity, null, { endless: true }, null, NO_REVIEWS, 0);
  assert.ok(run.endless, "an endless session");
  const { t, said } = answered(p, false, { inRun: true });
  const o = questionOutcome(p.S, p.sess, t, { ...said, hard: [{ word: "hestur|kk", action: "streak" }] },
    { today: DAY, run, lex });
  assert.deepEqual(o.windows, { show: [], quiet: [] });
  assert.deepEqual(run.rescue, ["hestur|kk"]);
  assert.equal(ENDLESS.block, 10);
});

test("a duel: one question further, and the last one says so", () => {
  const p = pupil();
  const duel = { i: 0, c: 0, marks: [], tasks: [{}, {}] };
  const a = answered(p, true, { mark: { duel: true } });
  const o1 = questionOutcome(p.S, p.sess, a.t, a.said, { today: DAY, lex, duel });
  assert.deepEqual([o1.duelStep, o1.duelOver, duel.i, duel.c, duel.marks], [true, false, 1, 1, [1]]);
  const b = answered(p, false, { mark: { duel: true } });
  const o2 = questionOutcome(p.S, p.sess, b.t, b.said, { today: DAY, lex, duel });
  assert.deepEqual([o2.duelStep, o2.duelOver, duel.i, duel.c, duel.marks], [true, true, 2, 1, [1, 0]]);
});

test("a rescue drill passed: settled with its XP, and a day with practice for Námsleiðin", () => {
  const p = pupil();
  startGuide(p.S, "2026-12-01");
  const drill = startDrill("hestur|kk", null);
  let o = null;
  for (let k = 0; k < 10 && !drill.done; k++) {
    const { t, said } = answered(p, true, { mark: { drill: true } });
    const xp0 = p.S.xp;
    o = questionOutcome(p.S, p.sess, t, said, { today: DAY, lex, drill });
    if (o.drill) assert.equal(p.S.xp, xp0 + o.drill.xp, "the drill's XP is granted");
  }
  assert.ok(drill.done && drill.passed, "five right in a row pass a drill");
  assert.ok(o && o.drill && o.drill.passed, "the answer that ended it carries the settled drill");
  assert.equal(p.S.guide.last, DAY, "the drill made the day a day with practice");
});

test("the day given is the day written", () => {
  const p = pupil();
  fiftyRight(p);
  const { t, said } = answered(p, true);
  const o = questionOutcome(p.S, p.sess, t, said, { today: "2031-02-03", lex });
  assert.ok(o.won.length > 0);
  assert.ok(o.won.every((b) => p.S.badges[b.id].last === "2031-02-03"));
});

test("a rare word is found only when rarity is measurable", () => {
  const many = { qualified: MIN_USERS, words: { "kona|kvk": 3 } };
  assert.equal(foundRareWord(null, { word: "hestur|kk" }), false);
  assert.equal(foundRareWord({ qualified: MIN_USERS - 1, words: {} }, { word: "hestur|kk" }), false);
  assert.equal(foundRareWord(many, null), false);
  assert.equal(foundRareWord(many, { word: "hestur|kk" }), true, "nobody else has met it");
  assert.equal(foundRareWord(many, { word: "kona|kvk" }), false);
});
