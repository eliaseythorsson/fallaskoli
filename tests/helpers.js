/* How the tests ask for a question.

   A builder is pure: build(lex, view, rng) → { task, effects } (tasks/view.js).
   The tests mostly want what the app wants — the question, shown — so these
   helpers do what a builder's caller does: make the view, build, and apply the
   effects of the task to the test's own little context
   ({ lex, S, sess, policy?, run?, mix?, huntPrefer? }).

   Tests of purity itself (tests/tasks/purity.test.js) call the builders directly. */

import { beforeEach } from "node:test";
import { seeded } from "../src/js/core/duel.js";
import { effectivePolicy, todayKey } from "../src/js/core/state.js";
import { newRun, reviewPolicy, countAnswer, blockSize, TOPIC } from "../src/js/core/run.js";
import { nextTask, drillTask, makeView, applyEffects, nextQuestion, planOpening, scheduleReask }
  from "../src/js/tasks/index.js";

/** The test suite's random source: seeded, so a run is the same every time.
    A statistical assertion ("this type shows up more than 40 times in 2,500
    questions") over Math.random fails now and then by chance, and a red CI that
    is only chance costs a pull request an hour. The stream starts again from
    the same seed before EVERY test (the hook below is registered in each test
    file that imports this one), so a test does not depend on which tests ran
    before it or on how many were added. A test that wants a different stream
    passes its own `seeded(n)` (src/js/core/duel.js) as the `random` argument. */
/** SUITE_SEED=n in the environment tries another stream (to see whether a threshold holds across seeds). */
export const SUITE_SEED = Number(process.env.SUITE_SEED) || 20261124;
let stream = seeded(SUITE_SEED);
beforeEach(() => { stream = seeded(SUITE_SEED); });
export const rng = () => stream();
/** A fresh seeded source for tests that must not share the suite's stream. */
export const seededRng = (n = SUITE_SEED) => seeded(n);

/** The view of a test context. The policy is worked out once and kept on the
    context, as the app keeps it. */
export const viewOf = (ctx, extra = {}) => makeView({
  S: ctx.S, sess: ctx.sess, policy: (ctx.policy ||= effectivePolicy(ctx.S)),
  mix: ctx.mix, inRun: !!ctx.run, huntPrefer: ctx.huntPrefer,
  ...extra,
});

/** Build with one builder and show the result: the task, or null. */
export function show(ctx, build, random = rng, ...more) {
  const b = build(ctx.lex, viewOf(ctx), random, ...more);
  if (!b) return null;
  applyEffects(ctx, b.effects);
  return b.task;
}

/** The next question of a session, shown. */
export const ask = (ctx, random = rng) => show(ctx, nextTask, random);

/**
 * A practice session through the real chooser (tasks/session.js
 * `nextQuestion`, issue #124), started as the session controller starts one
 * (core/run.js `newRun`, the opening reviews from tasks/review.js
 * `planOpening`). The tests call THIS instead of re-creating the session.
 *
 *   topic    a skill id or a core/run.js TOPIC (default: mixed)
 *   n        questions
 *   focus    pattern ids, for a session aimed at them
 *   opts     newRun's options ({ review, types, skills, attrs, assignment … })
 *   plan     a Lota dagsins plan (core/today.js `planToday`), or null
 *   today    the day ("YYYY-MM-DD"); default the clock's
 *   answer   (task, i) → true | false | null: how the pupil answers. A wrong
 *            cloze's noun is planned to come back, as its renderer does.
 *   after    (task, ok, run, i) → void, called after each answer is counted
 *   limit    stop after this many answers — for Endalaus lota (#147), whose
 *            `n` is Infinity
 *
 * Returns { tasks, run }: the questions asked, and the record at the end.
 */
export function practise({ lex, S, sess, topic = TOPIC.MIXED, n = 10, focus = null, opts = {}, plan = null,
  today = null, random = rng, answer = () => true, after = null, limit = Infinity }) {
  const day = today || todayKey();
  let run = newRun(S, topic, n, focus, opts, plan,
    (r) => planOpening(S, day, blockSize(r), reviewPolicy(S, r), r.focus), 0);
  const host = { S, sess };
  const tasks = [];
  while (run.i < run.n && run.i < limit) {
    const q = nextQuestion({ lex, S, sess, run, rng: random, today: day });
    run = q.run;
    if (!q.task) break;
    applyEffects(host, q.effects);
    const t = q.task;
    t.inRun = true;
    const i = run.i;
    const ok = answer(t, i);
    if (ok === false) scheduleReask(run, t, random);
    countAnswer(run, t, ok, [], []);
    tasks.push(t);
    if (after) after(t, ok, run, i);
  }
  return { tasks, run };
}

/** One question of a rescue drill, shown. */
export const drill = (ctx, entry, turn, random = rng) => show(ctx, drillTask, random, entry, turn);

/* ---------- answering a question ------------------------------------------
 *
 * The response that is RIGHT for any task, in the shape core/answer.js
 * `judge` reads — what a pupil who knew everything would give. The duel
 * tests answer whole duels with it, in Node (tests/core/duel.test.js) and through
 * a real browser (tools/server-test.mjs). tests/core/answer.test.js keeps its own
 * copy beside the wrong responses it is paired with; if a response changes
 * shape, both say so.
 */
import { askedCells, parseRows } from "../src/js/core/answer.js";

export function rightResponse(t) {
  switch (t.type) {
    case "fill": case "verb": case "verbslot": case "gap": case "umritun": case "smidja":
      return { text: t.answers[0] };
    case "table": return { cells: askedCells(t).map((c) => t.w.forms[c.m][0]) };
    case "parse": return { picks: Object.fromEntries(parseRows(t.a, t.t).map((r) => [r.key, r.answer])) };
    case "syntax": return { picked: t.s.tok.findIndex((x) => x.r === t.askRole) };
    case "govern": return { picked: t.fall };
    case "indecl": case "clause": return { picked: t.answer };
    case "choice": return t.second ? { picked: t.answer, picked2: t.second.answer } : { picked: t.answer };
    case "hver": return { picked: t.answer };
    case "kenni": return t.askGen ? { picked: t.answer, text: t.gen[0] } : { picked: t.answer };
    case "slots": return { ...(t.options ? { picked: t.answer } : {}), texts: t.slots.map((sl) => sl.accepted[0]) };
    case "tap": return { sel: t.targets.slice() };
    case "sort": return { picks: Object.fromEntries(t.items.map((it, k) => [k, it.cls])) };
    case "villur": {
      const edits = {};
      t.hunt.lines.forEach((ln, li) => ln.toks.forEach((tk, ti) => { if (tk.err) edits[`${li}:${ti}`] = tk.err.answers[0]; }));
      return { edits };
    }
    default: throw new Error("no right response for " + t.type);
  }
}

/** A response that is wrong for any task: an answer nobody would accept. */
export function wrongResponse(t) {
  switch (t.type) {
    case "table": return { cells: askedCells(t).map(() => "xq") };
    case "parse": return { picks: { fl: "xq" } };
    case "syntax": case "govern": case "indecl": case "clause": case "choice": case "hver": return { picked: "xq" };
    case "kenni": return { picked: "xq", text: "xq" };
    case "slots": return { picked: "xq", texts: t.slots.map(() => "xq") };
    case "tap": return { sel: [] };
    case "sort": return { picks: {} };
    case "villur": return { edits: {} };
    /* One word: several would read as "choose one form", which is not an
       answer at all. */
    default: return { text: "xq" };
  }
}
