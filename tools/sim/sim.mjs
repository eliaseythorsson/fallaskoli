const R = decodeURIComponent(new URL("../..", import.meta.url).pathname).replace(/\/$/, "");
// --- fake clock
const RealDate = Date; let offset = 0;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset); }
  static now() { return RealDate.now() + offset; }
};
const { DATA } = await import(R + "/data/data_bundle.js");
const { buildLexicon } = await import(R + "/src/js/core/lexicon.js");
const ST = await import(R + "/src/js/core/state.js");
const { SKILL_IDS, SKILLS } = await import(R + "/src/js/core/skills.js");
const { TASKS, applyEffects, planOpening, scheduleReask, nextQuestion } = await import(R + "/src/js/tasks/index.js");
const RUN = await import(R + "/src/js/core/run.js");
const RV = await import(R + "/src/js/core/review.js");
const WK = await import(R + "/src/js/core/wordknowledge.js");
const DG = await import(R + "/src/js/core/diagnosis.js");
const PR = await import(R + "/src/js/core/progress.js");
const AN = await import(R + "/src/js/core/answer.js");
const { RETRY_XP } = await import(R + "/src/js/core/leniency.js");
const DF = await import(R + "/src/js/core/difficulty.js");
const lex = buildLexicon(DATA);

// seeded rng for the learner; the builders are handed Math.random, as in app.js
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const sig = (t) => t.type === "villur" ? "villur|" + t.hunt.lines.map((l) => l.toks.map((x) => x.w).join(" ")).join("/") : t.type === "sort" ? t.typeId + "|" + (t.s ? t.s.t : "") + t.items.map((x) => x.w).join(",") : t.type === "tap" ? t.typeId + "|" + (t.s ? t.s.t : JSON.stringify(t.toks || "")) + "|" + t.cls : t.type === "parse" ? t.typeId + "|" + (t.s ? t.s.t : "") + "|" + t.t.w + "|" + t.i : t.type === "syntax" ? "syntax|" + t.s.t + "|" + t.askRole : t.type === "clause" ? "clause|" + t.s.t + "|" + t.span.from : t.type==="meaning" ? "meaning|"+t.word : [t.typeId, t.s ? t.s.t : (t.title || ""), t.prompt || t.question || "", (t.answers || [t.answer || ""])[0], t.cue || "", t.pron || "", t.askRole || ""].join("|");
const sentOf = (t) => (t.s ? t.s.t : null);

/* `respond(task, wantRight)` (v6.13, item 72) switches the pupil's answer from a
   modelled coin to the real grader: the pupil decides with probability p whether
   to know the answer, `respond` turns that into a response in the shape
   core/answer.js reads, `judge` says whether it was right and what it earns, and
   `settle` writes it exactly as the app does (record, difficulty, review queue).
   `builderRng` replaces Math.random for the builders (a seeded rng makes a run
   repeatable). Without them nothing changes from before. `setup(S)` is called
   once on the blank state, before the first day; `onDay(day, S)` after each day. */
export function simulate({ ability = 0.75, learn = 0.004, days = 30, perDay = 2, size = 10, topic = "blandad", allSkills = false, seed = 1, review = true, rewards = false, activeDays = null, respond = null, builderRng = null, setup = null, onDay = null }) {
  const rnd = rng(seed);
  const appRng = builderRng || (() => Math.random());
  const S = ST.blankState();
  if (allSkills) SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  /* `setup(S)`: the pupil's own choices before the first day, e.g. question
     types switched off (tests/core/wordknowledge-readers.test.js). */
  if (setup) setup(S);
  const app = { lex, S, sess: null, policy: null };
  const log = []; const dayXp = []; const lvlByDay = [];
  const cellN = {}; // exposures per cell -> learning
  let nulls = 0, ms = 0;
  for (let d = 0; d < days; d++) {
    offset = d * 86400000;
    app.sess = ST.newSession(S);
    const xp0 = S.xp;
    /* `activeDays(d)` false: the pupil does not turn up (a weekend, a cold). */
    const sessions = !activeDays || activeDays(d) ? perDay : 0;
    for (let r = 0; r < sessions; r++) {
      // as app.startRun: six words in learning (#12), preferred in ordinary practice (#13)
      WK.fillLearning(S, lex, { level: WK.learningLevel(S), today: ST.todayKey() });
      // as app.startRun: the record, opening with up to three due reviews (core/review.js)
      // `review: false`: no review queue at all, for a before/after comparison (tests/core/simulation.test.js)
      let run = RUN.newRun(S, topic, size, null, review ? {} : { review: false }, null,
        (x) => planOpening(S, ST.todayKey(), x.n, RUN.reviewPolicy(S, x), x.focus), Date.now());
      for (let i = 0; i < size; i++) {
        // as app.next: the ranges each skill's level may move in (v6.13), from the whole policy
        if (DF.applyRanges) DF.applyRanges(app.sess, DF.levelRanges(ST.effectivePolicy(S), TASKS, lex.sentences));
        const t0 = performance.now();
        // the session's real chooser (tasks/session.js, #124), as control/session.js calls it
        const q = nextQuestion({ lex, S, sess: app.sess, run, rng: appRng });
        run = q.run; app.policy = q.policy;
        const t = q.task;
        if (t) applyEffects(app, q.effects);
        ms += performance.now() - t0;
        if (!t) { nulls++; break; }
        // answer model
        const key = t.cell || t.typeId;
        const n = (cellN[key] = (cellN[key] || 0) + 1);
        const lvl = t.lvl || 1;
        const typePenalty = { table: 0.12, smidja: 0.15, umritun: 0.12, villur: 0.15, verb: 0.08, parse: 0.08 }[t.type] || 0;
        let p = ability - 0.04 * (lvl - 1) - typePenalty + learn * Math.min(n, 40);
        p = Math.max(0.05, Math.min(0.98, p));
        const judged = !(t.type === "meaning");
        let ok, findings;
        if (respond) {
          /* The real grader. A question that is not judged (meaning) is answered
             as the app answers it: no wrong answer exists. */
          const knows = judged ? rnd() < p : true;
          const j = AN.judge(t, respond(t, knows), { S, sess: app.sess });
          ok = j.ok === true || !judged;
          AN.settle(S, app.sess, t, j);
          findings = j.findings || [];
          const ch0 = DG.chancesIn(t);
          if (!ok && judged && !findings.length && ch0.length) findings = [{ p: ch0[Math.floor(rnd() * ch0.length)] }];
          if (!ok && review) scheduleReask(run, t, appRng);
        } else {
        ok = judged ? rnd() < p : true;
        const ease = ST.easeFor ? ST.easeFor(S, { cell: t.cell, word: t.word, skill: t.skill }) : 0.5;
        /* `rewards` (item 60): what the app really pays, not only the base XP of
           a right answer — the day-streak multiplier (core/state.js dayStreak,
           as core/answer.js reads it), a perfect table's bonus, and half XP for
           a second try that mends a miss (RETRY_TYPES; the pupil tries again
           7 times in 10 and mends it a quarter more often than a first try). */
        const streak = rewards ? ST.dayStreak(S) : 0;
        const full = PR.computeXp({ base: t.base || 8, lvl, ease, run: S.run, streak });
        let xp = ok ? full : 0;
        if (rewards && ok && t.type === "table") xp += Math.round(30 * PR.dayMult(streak));
        ST.record(S, app.sess, { skill: t.skill, cell: t.cell, word: t.word, ok, xp, counts: judged });
        if (rewards && !ok && judged && AN.RETRY_TYPES[t.type] && AN.RETRY_TYPES[t.type](t) && rnd() < 0.7 && rnd() < Math.min(0.9, p + 0.25))
          ST.grantXp(S, Math.max(1, Math.round(full * RETRY_XP)));
        DF.bumpDiff(app.sess, S, t.skill, ok);
        // v6.13: the noun comes back 3–5 questions on (tasks/review.js)
        if (!ok && review) scheduleReask(run, t, appRng);
        // as core/answer.js `settle`: the answer goes to the review queue. A table that
        // went wrong is given its first cell as the one missed.
        if (review && judged) {
          const recs = t.type === "table" ? (t.cells || []).map((c, k) => ({ do: "record", cell: c.m, word: t.word, ok: ok || k > 0 })) : [];
          RV.noteReview(S, t, { ok, findings: [], effects: recs }, ST.todayKey());
        }
        // as `settle`: one word entry for the question's word (core/wordknowledge.js, #8);
        // the meaning question is seen, not judged. A question with several words
        // (Villuveiðar) has no per-word answers in this model, so it makes none.
        WK.noteWords(S, t, { ok: judged ? ok : null, finish: {}, effects: [{ do: "record", word: t.word, ok }] }, ST.todayKey());
        }
        run.i++;
        // diagnosis: pick one tested pattern as the miss
        if (!respond) {
          const ch = DG.chancesIn(t);
          findings = !ok && ch.length ? [{ p: ch[Math.floor(rnd() * ch.length)] }] : [];
        }
        if (judged) DG.noteDiagnosis(S, t, findings, ok, ST.todayKey());
        if (review && judged && findings.length) { const e = RV.entryByKey(S, RV.keyFor({ t: t.typeId || t.type, c: t.type === "table" ? (t.cells[0] || {}).m : t.cell, w: t.word, i: t.item, p: findings[0].p })); if (e && !e.p) e.p = findings[0].p; }
        run.items.push({ type: t.typeId || t.type });
        log.push({ d, r, i, type: t.typeId || t.type, skill: t.skill, lvl, ok, sig: sig(t), sent: sentOf(t), cell: t.cell || (t.type === "table" && t.cells[0] ? t.cells[0].m : null), word: t.word || null, words: WK.wordsOf(t), targeted: !!t.targeted, diff: DF.diffOf(app.sess, t.skill), p,
          review: t.review ? t.reviewHit : null, reask: !!t.reask });
      }
    }
    dayXp.push(S.xp - xp0);
    lvlByDay.push(PR.overallLevel(S.xp).level);
    if (onDay) onDay(d, S); // after each day, with the state: #44 measures the size of the progress file along the way
  }
  return { log, S, dayXp, lvlByDay, nulls, msPerQ: ms / Math.max(1, log.length) };
}
export { SKILLS, SKILL_IDS, TASKS };
