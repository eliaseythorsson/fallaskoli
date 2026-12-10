/* The next question of a practice session (issue #124).

   ONE function decides what a session asks next, and it is this one: the
   session controller (control/session.js) calls it and draws what it says,
   the tests call it, and the simulator (tools/sim) calls it. Before #124 the
   decision lived inside the controller and every test that needed a session
   re-created it by hand; the copies had drifted from the real thing.

   It looks and does not touch. It reads the pupil's progress (`S`), the
   visit (`sess`) and the session record (`run`), draws only from `rng`, and
   returns

     { task, effects, run, policy }

     task     the question to show, or null: nothing can be built
     effects  what showing it does (tasks/effects.js) — the caller applies
              them (`applyEffects`) when, and only when, it shows the task
     run      the session record AFTER this question: a copy, with the
              review it opened with or the noun it brought back taken off,
              the slot of Lota dagsins used and the question remembered as
              the last one. The record handed in is not changed.
     policy   the policy the question was asked under (core/run.js
              `runPolicy`)

   The order of what it tries, first that applies:

     0. Námsleiðin: the new question types the session brings (`run.guide`,
        core/guide-record.js), each a few times, before anything else.
     1. The review queue (core/review.js): the due entries a session opens
        with, then a missed cloze's noun whose turn has come — both ordinary
        questions built by the ordinary builders (tasks/review.js), outside
        the mix rule.
     2. Lota dagsins: the next slot of the plan. A pattern slot is
        drawn from the pattern's own types and must test it; a slot of new
        material comes from one of the least-practised skills. Either falls
        back to the plain mix.
     3. Otherwise the mix of what is switched on, preferring a question that
        tests one of the pupil's error patterns (core/diagnosis.js
        `pickTargeted`) — most of the time in a session aimed at them, now
        and then in any other.

   Never the same question twice in a row: a candidate
   equal to the last question shown is built again, a few times.

   Like every builder it is pure: building a candidate uses nothing up, and
   only the effects of the one that is shown are returned. */

import { runPolicy, reviewPolicy, mixWindow, questionSig } from "../core/run.js";
import { activePatterns, huntPreferFor, focusTypes, pickTargeted } from "../core/diagnosis.js";
import { narrowPolicy } from "../core/policy.js";
import { maxOf } from "../core/mix.js";
import { wordsInLearning } from "../core/wordknowledge.js";
import { freshRule, featureOpen } from "../core/guide-record.js";
import { makeView, withView } from "./view.js";
import { nextTask } from "./next.js";
import { nextOpening, nextReask } from "./review.js";

const copyList = (x) => (Array.isArray(x) ? x.slice() : x);

/** How many times a candidate equal to the last question is built again. */
const REBUILDS = 5;

/**
 * The next question of a session. See the top of this file.
 * @param {{ lex: any, S: any, sess: any, run: any, rng: () => number,
 *           today?: string|null, cal?: any }} input
 * @returns {{ task: any, effects: any[], run: any, policy: any }}
 */
export function nextQuestion({ lex, S, sess, run, rng, today = null, cal = null }) {
  /* The record after this question: a copy, with copies of the three lists
     this takes from (the opening reviews, the nouns to bring back, the
     plan's slots), so the record handed in is left as it was. */
  const r = { ...run, review: copyList(run.review), reask: copyList(run.reask), plan: copyList(run.plan) };
  if (r.guide) r.guide = { ...r.guide, first: copyList(r.guide.first) };
  const policy = runPolicy(S, r);
  /* Námsleiðin (core/guide-record.js `freshRule`): what this session may
     still show that is new. Null — and nothing below does anything — for a
     pupil with no guide, with everything opened, and in an assignment. */
  const fresh = freshRule(S, r);
  const ids = r.focus || activePatterns(S, 3).map((p) => p.id);
  /* The mix rule (core/mix.js) sees what the session has had —
     Endalaus lota (#147) what its block of ten has had (core/run.js). */
  const mix = mixWindow(r);
  const counts = mix.counts;
  const view = makeView({
    S, sess, policy, today,
    mix, inRun: true, huntPrefer: huntPreferFor(ids), cal,
    /* #13: ordinary practice — and only it — prefers the words in learning
       (tasks/view.js). The review queue below clears it. */
    /* Námsleiðin: no word in learning is preferred before Orðin mín. */
    learning: featureOpen(S, "ordin_min") ? wordsInLearning(S) : [],
    admit: fresh ? fresh.admit : null,
  });

  const last = r.lastSig || null;
  /** @type {Map<any, any[]>} */
  const effects = new Map();
  const buildIn = (v) => () => {
    for (let k = 0; k <= REBUILDS; k++) {
      const b = nextTask(lex, v, rng);
      if (!b) return null;
      if (last && questionSig(b.task) === last && k < REBUILDS) continue;
      effects.set(b.task, b.effects);
      return b.task;
    }
    return null;
  };
  const answer = (task, fx) => {
    if (task) r.lastSig = questionSig(task);
    if (task && fresh) fresh.note(task, r);
    return { task: task || null, effects: task ? fx || [] : [], run: r, policy };
  };
  const build = buildIn(view);

  /* 0. Námsleiðin: the session's new question types come first, before any
     review (a guided sitting, or a session carrying Ný tegund í dag). A
     type that builds nothing gives its turn to what follows. */
  while (r.guide && r.guide.first && r.guide.first.length) {
    const id = r.guide.first.shift();
    const t = buildIn(withView(view, { policy: narrowPolicy(policy, { types: [id] }) }))();
    if (t) {
      if (r.plan) t.today = "new";
      return answer(t, effects.get(t));
    }
    /* Nothing more of this type can be asked now (its next question would
       be a second new kind): on to the next new type. */
    while (r.guide.first[0] === id) r.guide.first.shift();
  }
  /* The limit on what is new gives way before the session does: if nothing
     it admits can be built, a question it would have held back is asked. */
  const loose = fresh ? buildIn(withView(view, { admit: null })) : () => null;

  /* 1. The review queue. */
  const rv = withView(view, { policy: reviewPolicy(S, r), mix: null, learning: null });
  let due = nextOpening(lex, rv, rng, r)
    || nextReask(lex, rv, rng, r, (counts.fill || 0) + 1 <= maxOf("fill", mix.n));
  if (due && last && questionSig(due.task) === last) due = null;
  if (due && fresh && !fresh.admit(due.task)) due = null;
  if (due) {
    if (r.plan) due.task.today = "review";
    return answer(due.task, due.effects);
  }

  /* 2. Lota dagsins: the next slot of the plan. A missed cloze's noun coming
     back (above) takes a turn without using a slot; the plan's last slot is
     then the one not reached. */
  if (r.plan) {
    const slot = r.plan.shift() || { kind: "new", skill: null };
    let t = null;
    if (slot.kind === "pattern") {
      const pv = withView(view, {
        policy: narrowPolicy(policy, { types: [...focusTypes([slot.p])] }),
        huntPrefer: huntPreferFor([slot.p]),
      });
      t = pickTargeted(buildIn(pv), [slot.p], { p: 1, tries: 8, rnd: rng });
      if (t && !t.targeted) t = null;
    } else if (slot.skill) {
      t = buildIn(withView(view, { policy: narrowPolicy(policy, { skills: [slot.skill] }) }))();
    }
    t ||= build() || loose();
    if (t) t.today = t.targeted && slot.kind === "pattern" ? "pattern" : "new";
    return answer(t, effects.get(t));
  }

  /* 3. The mix, aimed at the pupil's error patterns now and then. */
  const t = pickTargeted(build, ids, { p: r.focus ? 0.85 : 0.4, tries: r.focus ? 8 : 5, rnd: rng }) || loose();
  return answer(t, effects.get(t));
}
