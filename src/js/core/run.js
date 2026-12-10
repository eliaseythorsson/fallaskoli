// @ts-check
/* A practice session, the parts with no screen.

   app.js used to hold all of a session in one object with the drills, the
   duels and the wiring. What a session IS — the record it keeps, the policy
   its questions are asked under, what an answer adds to it and what its
   summary says — is pure and lives here, where a test can reach it. Starting
   one, drawing its questions and showing its screens is the session
   controller's (control/session.js), which calls these.

   The record (`Run`, types.d.ts) is not saved: a session abandoned by closing
   the tab is simply not written down. A finished one goes into `S.runs`
   (`writeRun`), and its summary is kept until the pupil picks something else.

   Nothing here reads the clock or draws a random number: the day and the time
   are handed in. */

import { effectivePolicy, fullPolicy, chosenPolicy } from "./state.js";
import { guideGate, standing, firstQuestions } from "./guide-record.js";
import { createPolicy, narrowPolicy, openFor } from "./policy.js";
import { serverGraderUp, serverReads } from "./servergrader.js";
import { assignmentPolicy } from "./assignment.js";
import { activePatterns, focusTypes, runReport } from "./diagnosis.js";
import { SKILL_IDS } from "./skills.js";
import { nodeSession } from "./skillmap.js";
import { nodeById } from "./curriculum.js";
import { practiceSkills } from "./lessons.js";
import { overallLevel } from "./progress.js";
import { answersText } from "./wordknowledge.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Policy} Policy */
/** @typedef {import("../types").Run} Run */
/** @typedef {import("../types").Task} Task */
/** @typedef {import("../types").TaskType} TaskType */

/**
 * The session topics that are not a skill. Their names and icons are the
 * picker's (ui/session.js MIXED, MINE, TODAY, ASSIGNED); the ids are here
 * because what a session does depends on them.
 */
export const TOPIC = Object.freeze({
  MIXED: "blandad",       // everything switched on
  MINE: "villur",         // "Villurnar mínar": the pupil's own error patterns
  TODAY: "dagsins",       // "Lota dagsins" (core/today.js)
  ASSIGNED: "verkefni",   // an assignment the teacher set
  GUIDE: "leid",          // a guided sitting of Námsleiðin, "Lota n af m" (core/today.js `planSitting`)
});

/**
 * Endalaus lota ♾️ (#147): a session with no end, which the pupil stops when
 * they want. A fourth size in the picker beside 10 · 15 · 20, for any topic
 * the picker offers (not Lota dagsins, not an assignment), open from overall
 * level `level` (Sveinn, roughly a hundred right answers).
 *
 * Its record is an ordinary one with `endless: true` and `n: Infinity`, so
 * every "is it over?" (`i >= n`) is simply never true. What needs a size —
 * the mix rule (core/mix.js), the room for a missed cloze's noun to come
 * back, the opening reviews — sees it as a session of `block` questions,
 * counted again from every tenth answer (`mixWindow`, `blockSize`).
 *
 * It ends when the pupil quits: no summary, a line saying how it went, the
 * session written into `S.runs` (with `e: 1`) like any other.
 */
export const ENDLESS = Object.freeze({ id: "endless", level: 4, block: 10 });

/** Is Endalaus lota open to this pupil? By the best level reached, as the
    leaderboard's frame is: a break that lets XP fade does not lock it again.
    @param {State} S */
export const endlessOpen = (S) =>
  Math.max((S && S.bestLevel) || 1, overallLevel((S && S.xp) || 0).level) >= ENDLESS.level;

/** How long a session is to the rules that need a size: its own `n`, or
    for Endalaus lota one block. @param {Run} r */
export const blockSize = (r) => (r.endless ? ENDLESS.block : r.n);

/**
 * The line Endalaus lota ends with, in place of a summary (#147):
 * "34 svör · 28 rétt · +240 XP". A session with nothing graded (Orðaforði's
 * own words) has no "rétt".
 * @param {{i: number, c: number, j: number}} r @param {number} xp
 */
export const endlessLine = (r, xp) =>
  [answersText(r.i), r.j ? `${r.c} rétt` : null, `+${xp} XP`].filter(Boolean).join(" · ");

/** Are the badges won in this session kept for its summary? Not
    in Endalaus lota (#147), which has none: there a badge's window opens
    after the question, by the rule outside sessions (app.js `finish`).
    @param {Run|null} r */
export const badgesWait = (r) => !!r && !r.endless;

/**
 * May "Þrjár í röð" (#17) be offered in this session? Not in the
 * placement round, and not in Endalaus lota (#150): there a diagnosed miss
 * shows the pattern's name under the verdict (ui/verdict.js `showFindings`)
 * and the session goes on, with nothing to step aside into.
 * @param {Run|null} r
 */
export const streaksOffered = (r) => !!r && !r.endless && !r.placement;

/**
 * #150: in Endalaus lota a word that is hard (#17, core/wordknowledge.js
 * `noteHard`, action "streak") is not offered "Þrjár í röð" under the
 * verdict. It is noted in `r.rescue`, once, and after the pupil quits the
 * rescue drill on it is offered — the offer a pupil gets on such a word
 * outside a session (control/drill.js `offerRescue`). Pure but for `r`.
 * @param {Run|null} r
 * @param {{word: string, action: string}[]} [hard]  what `settle` reported
 * @returns {string[]} the words noted now
 */
export function noteRescueWords(r, hard) {
  if (!r || !r.endless) return [];
  const fresh = (hard || []).filter((h) => h && h.word && h.action === "streak").map((h) => h.word);
  const list = (r.rescue ||= []);
  const added = [];
  for (const w of fresh) if (!list.includes(w)) { list.push(w); added.push(w); }
  return added;
}

/** The question types of one skill, including those that may ask about it
    among others (`anyOf`). */
export function typesOfSkill(id, TASKS) {
  return new Set(TASKS.filter((t) => t.skill === id || (t.anyOf || []).includes(id)).map((t) => t.id));
}

/**
 * The record of a session about to begin.
 *
 * `focus`: pattern ids, for a session aimed at them ("Villurnar mínar" with
 * none given aims at the three most active). `today`: the plan of today's
 * session (core/today.js `planToday`) when this is one — its reviews are the
 * opening and its slots what each question after them is about.
 * `opening(run)`: the due reviews an ordinary session opens with
 * (tasks/review.js `planOpening`), asked only when neither the plan nor
 * `opts.review` says otherwise.
 *
 * `opts`: `review: false` (no opening reviews), or a list of review keys to
 * open with exactly; `types` (with `skills`, `attrs`) narrows the session to
 * exactly those question types and `label` names it in the bar; `lesson` the
 * Lesefni page it came from; `assignment` the homework it answers;
 * `placement` the first run's placement round; `endless`
 * Endalaus lota (#147), which `n` is then ignored for; `guide` what the
 * session carries for Námsleiðin (core/guide-record.js): a guided sitting
 * (with its plan as `today`), or the day's new types (`withGuide`).
 *
 * @param {State} S
 * @param {string} topic @param {number} n @param {string[]|null} focus
 * @param {{review?: boolean|string[], types?: string[], skills?: string[], attrs?: any,
 *          label?: string, lesson?: string, assignment?: any, placement?: any, endless?: boolean,
 *          guide?: import("../types").GuideRun|null, plan?: any}} opts
 * @param {{ n: number, reviews: string[], slots: any[] }|null} today
 * @param {(run: Run) => string[]} opening
 * @param {number} now
 * @returns {Run}
 */
export function newRun(S, topic, n, focus, opts, today, opening, now) {
  if (topic === TOPIC.MINE && !(focus && focus.length))
    focus = activePatterns(S, 3).map((p) => p.id);
  if (today) { n = today.n; focus = null; }
  /* #147: never Lota dagsins or an assignment, which keep their length. */
  const sitting = !!opts.guide && opts.guide.kind === "sitting";
  const endless = !!opts.endless && !today && !opts.assignment && !opts.placement && !sitting;
  if (endless) n = Infinity;
  /** @type {Run} */
  const run = {
    topic, n, focus: focus && focus.length ? focus : null,
    /* The assignment this session answers, with its scope. */
    assignment: opts.assignment || null,
    i: 0, c: 0, j: 0, xp0: S.xp, badges: [], items: [],
    chances: {}, misses: {}, found: [],
    before: activePatterns(S, 6).map((p) => p.id),
    startedAt: now,
    /* The review queue (core/review.js, tasks/review.js): `review` is the
       keys of the due entries this session opens with, `reask` the nouns of
       missed clozes waiting for their turn three to five questions on. */
    review: [], reask: [],
    /* The slots after the opening ({kind: "pattern", p} or
       {kind: "new", skill}), taken one per question; null outside today's
       session. `streaked`, `streaks`: the patterns offered "Þrjár í röð"
       in this session
       (once each), and how each run of three went. */
    plan: today ? today.slots.filter((x) => x.kind !== "review") : null,
    streaked: [], streaks: [],
    /* A session on given question types, and its name. */
    types: opts.types || null, skills: opts.skills || null, attrs: opts.attrs || null,
    label: opts.label || null, lesson: opts.lesson || null,
    /* The placement round of the first run (ui/tour.js). */
    placement: opts.placement || null,
    /* #147: Endalaus lota. */
    endless,
    /* Námsleiðin: the new types this session brings, asked first. */
    guide: opts.guide ? { ...opts.guide, types: opts.guide.types.slice(), first: opts.guide.first.slice() } : null,
  };
  if (today) run.review = today.reviews.slice();
  else if (Array.isArray(opts.review)) run.review = opts.review.slice();
  else if (opts.review !== false) run.review = opening(run);
  return run;
}

/**
 * The picker remembers the CATEGORY last chosen there, and its size; neither
 * today's session, an assignment, "Villurnar mínar" nor a Lesefni page's five
 * (`opts.types`) is one. Writes into `S.settings`.
 * @param {State} S @param {string} topic @param {number} n
 * @param {{types?: any, placement?: any, endless?: boolean}} opts
 */
export function notePick(S, topic, n, opts) {
  const picked = !opts.types && !opts.placement && topic !== TOPIC.TODAY && topic !== TOPIC.ASSIGNED
    && topic !== TOPIC.GUIDE;
  if (picked && topic !== TOPIC.MINE) S.settings.runTopic = topic;
  if (picked) S.settings.runSize = opts.endless ? ENDLESS.id : n;
}

/** The policy a session on these types runs under — the pupil's own
    switches give way, the administrator's ceiling does not (`runPolicy`).
    @param {State} S
    @param {{skills?: string[]|null, types: string[], attrs?: any}} on
    @returns {Policy} */
export function typesPolicy(S, { skills, types, attrs }) {
  /* #38: the grader as `effectivePolicy` sees it — without it a session
     asked for by type ("Æfa þetta", a skill-map node) never had a
     server-graded type, even for a pupil switched on. */
  const open = createPolicy(S.allowed || null,
    openFor(chosenPolicy(S), { skills: skills || [], types }), { serverGrader: serverGraderUp(), serverReads });
  /* Námsleiðin: by name, too, only what the pupil has met. */
  return narrowPolicy(guideGate(open, S, { full: fullPolicy(S) }), { skills, types, attrs });
}

/**
 * Ný tegund í dag: the options of a session about to begin, with the day's
 * new question types put into it (`opts.guide`) when it is one that can
 * carry them — Lota dagsins, Blandað, or a session on their own skill; the
 * pupil is past the guided part; and the day has not had its share
 * (core/guide-record.js `standing`). Otherwise `opts` as it came. Not a
 * session on given types (a Lesefni page, a node of the Færnikort), not
 * Villurnar mínar, not an assignment.
 * @template {{types?: any, assignment?: any, placement?: any, guide?: any}} T
 * @param {State} S @param {string} topic @param {number} n @param {T} opts @param {string} today
 * @returns {T}
 */
export function withGuide(S, topic, n, opts, today) {
  if (opts.guide || opts.types || opts.assignment || opts.placement || topic === TOPIC.MINE
    || topic === TOPIC.ASSIGNED || topic === TOPIC.GUIDE) return opts;
  const due = standing(S, fullPolicy(S), today).today;
  if (!due || !(topic === TOPIC.MIXED || topic === TOPIC.TODAY || topic === due.skill)) return opts;
  return { ...opts, guide: { kind: "today", types: due.types.slice(), first: firstQuestions(due.types, n), skill: due.skill } };
}

/** The curriculum policy, narrowed to what this session is about.
    @param {State} S @param {Run|null} r @returns {Policy} */
export function runPolicy(S, r) {
  /* An assignment's material, whatever the pupil has switched off
     (the teacher chose it), within the ceiling (core/assignment.js). */
  if (r && r.assignment) return narrowPolicy(assignmentPolicy(S, r.assignment.target),
    { types: r.focus ? [...focusTypes(r.focus)] : null });
  /* Námsleiðin: a session that brings new types asks them too (a sitting
     after a long break brings none). */
  const P = r && r.guide
    ? guideGate(fullPolicy(S), S, { also: r.guide.away ? [] : r.guide.types }) : effectivePolicy(S);
  if (!r) return P;
  /* Asked for by name, so the child's own switches give way for
     these types (core/policy.js openFor); the administrator's do not. */
  if (r.types) return typesPolicy(S, /** @type {{skills?: string[]|null, types: string[], attrs?: any}} */ (r));
  return narrowPolicy(P, {
    skills: SKILL_IDS.includes(r.topic) ? [r.topic] : null,
    types: r.focus ? [...focusTypes(r.focus)] : null,
  });
}

/**
 * The policy a review is asked under: the session's topic, but not the
 * narrowing to the question types of the patterns it is aimed at — a review
 * is asked in the type it was missed in.
 * @param {State} S @param {Run|null} r @returns {Policy}
 */
export function reviewPolicy(S, r) {
  return narrowPolicy(effectivePolicy(S), {
    skills: r && SKILL_IDS.includes(r.topic) ? [r.topic] : null, types: null,
  });
}

/** Can a session on this node of the skill map ask anything at all? No for a
    locked node, and for one the administrator's ceiling leaves nothing of.
    @param {State} S @param {string} id @param {TaskType[]} TASKS */
export function canPractiseNode(S, id, TASKS) {
  const s = nodeSession(nodeById(id), S);
  if (!s) return false;
  const skills = practiceSkills(s, TASKS);
  const P = typesPolicy(S, { skills, types: s.types, attrs: s.attrs });
  return TASKS.some((t) => s.types.includes(t.id) && P.type(t.id) &&
      (t.anyOf ? t.anyOf.some((x) => P.skill(x)) : P.skill(t.skill))) &&
    Object.entries(s.attrs || {}).every(([g, keys]) => keys.some((k) => P.attr(g, k)));
}

/** What the session has had so far, per question type — the mix rule
    (core/mix.js) reads it. @param {Run} r @returns {Record<string, number>} */
export function mixCounts(r) {
  const counts = {};
  r.items.forEach((it) => { counts[it.type] = (counts[it.type] || 0) + 1; });
  return counts;
}

/**
 * What the mix rule judges the next question by: the session's size and
 * what it has had. Endalaus lota (#147) is judged block by block, as if it
 * were always a session of ENDLESS.block: the counts start again at every
 * tenth answer. The blocks are fixed — answers 1–10, 11–20, … — not a
 * sliding window over the last ten. So each block on its own keeps the rule
 * (three kinds, no kind over its share), but two blocks side by side may
 * not: a kind can close one block with its full share and open the next
 * with it again, up to twice its share in ten questions in a row.
 * @param {Run} r @returns {{ n: number, counts: Record<string, number> }}
 */
export function mixWindow(r) {
  if (!r.endless) return { n: r.n, counts: mixCounts(r) };
  const counts = {};
  r.items.slice(r.items.length - (r.items.length % ENDLESS.block))
    .forEach((it) => { counts[it.type] = (counts[it.type] || 0) + 1; });
  return { n: ENDLESS.block, counts };
}

/**
 * One question of the session answered: counted, once. `correct` is the
 * verdict on the question as a whole (true, false, or null for one with no
 * right answer); `chances` the error patterns it tested and `findings` those
 * it found (core/diagnosis.js). A question outside the session's count — a
 * drill's, one of "Þrjár í röð", one already counted — changes nothing.
 * @param {Run|null} r @param {Task|null} cur @param {boolean|null} correct
 * @param {string[]} chances @param {{p: string, ex?: any}[]} findings
 * @returns {boolean} was it counted
 */
export function countAnswer(r, cur, correct, chances, findings) {
  if (!(r && cur && cur.inRun && !cur.closed)) return false;
  cur.closed = true;
  r.i++;
  if (correct === true) { r.c++; r.j++; }
  else if (correct === false) r.j++;
  chances.forEach((id) => { r.chances[id] = (r.chances[id] || 0) + 1; });
  findings.forEach((f) => {
    r.misses[f.p] = (r.misses[f.p] || 0) + 1;
    r.found.push({ p: f.p, ex: f.ex || null });
  });
  r.items.push({ type: cur.typeId || cur.type, skill: cur.skill, ok: correct ?? null,
    /* #35: a Frásögn question's whole story, for the summary (lastStory) */
    ...(Array.isArray(cur.story) ? { story: cur.story } : {}) });
  return true;
}

/**
 * Which question types this session could ask: a pattern none of them tests
 * is not "the one thing to remember". Null: any.
 * @param {Run} r @param {TaskType[]} TASKS @returns {Set<string>|null}
 */
export function topicTypesOf(r, TASKS) {
  return r.assignment
    ? (r.assignment.scope.types ? new Set(r.assignment.scope.types)
      : r.assignment.scope.skills ? new Set(r.assignment.scope.skills.flatMap((x) => [...typesOfSkill(x, TASKS)])) : null)
    : r.types ? new Set(r.types)
    : SKILL_IDS.includes(r.topic) ? typesOfSkill(r.topic, TASKS) : null;
}

/** The error-pattern report on a finished session (core/diagnosis.js
    `runReport`), held to what its topic could test.
    @param {Run} r @param {State} S @param {TaskType[]} TASKS */
export function reportOf(r, S, TASKS) {
  const topicTypes = topicTypesOf(r, TASKS);
  return runReport(r, S, topicTypes ? (p) => p.types.some((x) => topicTypes.has(x)) : null);
}

/**
 * Write a finished session into `S.runs` (the last forty are kept).
 * @param {State} S @param {Run} r @param {{found: {id: string}[]}} report
 * @param {string} day @param {number} now
 * @returns {number} the XP the session earned
 */
export function writeRun(S, r, report, day, now) {
  const xp = Math.max(0, S.xp - r.xp0);
  (S.runs ||= []).push({
    at: now, d: day, topic: r.topic, n: r.i, c: r.c, j: r.j, xp,
    top: report.found.slice(0, 3).map((f) => f.id),
    /* #147: Endalaus lota, so the list of recent sessions can say so. */
    ...(r.endless ? { e: 1 } : {}),
  });
  S.runs = S.runs.slice(-40);
  return xp;
}

/**
 * The summary of a finished session (`app.runDone`), what ui/session.js
 * `renderSummary` draws. `early`: stopped before its last question.
 * @param {Run} r @param {any} report @param {number} xp
 * @param {boolean} early @param {number} now
 */
export function summaryOf(r, report, xp, early, now) {
  return {
    assignment: r.assignment ? { id: r.assignment.id, target: r.assignment.target, sent: null } : null,
    topic: r.topic, n: r.n, i: r.i, c: r.c, j: r.j, xp, focus: r.focus,
    badges: r.badges, items: r.items, report, early,
    ms: now - r.startedAt, streaks: r.streaks || [],
    /* "Önnur lota" repeats a page's session as it was. */
    label: r.label, again: r.types
      ? { review: false, types: r.types, skills: r.skills, attrs: r.attrs, label: r.label, lesson: r.lesson }
      : null,
  };
}

/**
 * The story a session with Frásögn in it ends with (issue #35, CONTEXT.md
 * "Frásögn session"): the whole story of its last Frásögn question, or null
 * when it had none.
 * @param {{ items?: { story?: { t: string, p: string }[] }[] }} d  a run or its summary
 * @returns {?{ t: string, p: string }[]}
 */
export function lastStory(d) {
  const it = [...((d && d.items) || [])].reverse().find((x) => Array.isArray(x.story));
  return (it && it.story) || null;
}

/**
 * What makes two questions "the same question" to a pupil:
 * the type, the word, the cell asked and the sentence it stands in.
 * A session never shows the same one twice in a row (control/session.js).
 * @param {any} t @returns {string}
 */
export function questionSig(t) {
  if (!t) return "";
  const word = t.word || (t.w && t.w.o) || (t.n && t.n.o) || "";
  /* A question without a sentence is told apart by the hand-written item it
     asks (`item`, #247: four words, a proverb, a compound) — its title alone
     would make every proverb the same question. */
  const sent = t.s && Array.isArray(t.s.tok) ? t.s.tok.map((x) => x.w).join(" ") : (t.item || t.title || "");
  return [t.typeId || t.type || "", word, t.cell || t.m || "", sent].join("|");
}
