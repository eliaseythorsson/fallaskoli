// @ts-check
/* User state and session state.

   Everything that is persisted goes through here. The functions take the state
   as an argument (no global), so tests can build their own.

   What is saved is a list of slices (core/slices.js); each slice's shape —
   what a new pupil has, how an old copy is loaded, how two devices' copies
   are merged, what the server keeps — is in the module that owns it.
   `blankState` and `migrate` only walk that list. */

import { SKILL_IDS } from "./skills.js";
import { skillHasTypes } from "./catalogue.js";
import { createPolicy } from "./policy.js";
import { guideGate } from "./guide-record.js";
import { serverGraderUp, serverReads } from "./servergrader.js";
import { overallLevel, skillLevel, easeOf } from "./progress.js";
import { visitLevels } from "./difficulty.js";
import { timeContext, mondayOf, weekKeys, isBreakWeek, prevKey } from "./calendar.js";
import { checkDayEnd } from "./badges.js";
import { wordRecord } from "./wordknowledge.js";
import { blankSlices, migrateSlices, STATE_VERSION } from "./slices.js";
import { cleanWeekGoal, WEEK_GOAL_DEFAULT, WEEK_GOAL_MIN, WEEK_GOAL_MAX } from "./days.js";
import { masteryOf } from "./mastery.js";
import { patternsMended, reviewsOnTime } from "./mending.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Session} Session */
/** @typedef {import("../types").DayKey} DayKey */

/* The version of the saved file is the `v` slice, core/slices.js. */
export { STATE_VERSION };

/** @param {Date} d @returns {DayKey} */
export const dkey = (d) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
  String(d.getDate()).padStart(2, "0");

export const todayKey = () => dkey(new Date());

/* `prevKey`, the day before a day key, is core/calendar.js. */
export { prevKey };

/** A new pupil's state: every slice's blank, in the order of
    core/slices.js. @returns {State} */
export function blankState() {
  return /** @type {State} */ (blankSlices());
}

/* The frame tally, `frames`, is core/frametally.js. */
export { FRAME_KEY, FRAMES_MAX, cleanFrames } from "./frametally.js";

/** Bring any older saved blob up to the current shape without losing data.
    @param {any} raw  whatever was saved, of any age, or nothing
    @returns {State} */
export function migrate(raw) {
  const S = blankState();
  if (!raw || typeof raw !== "object") return S;

  /* Every slice (core/slices.js) rebuilds itself from what was saved. */
  migrateSlices(S, raw);
  return S;
}

/** @param {State} S @param {DayKey} [today] @returns {Session} */
export function newSession(S, today = todayKey()) {
  const skillRun = {};
  SKILL_IDS.forEach((id) => { skillRun[id] = 0; });
  return {
    /* `diff`: each skill's live level, half a step below the saved one, and
       `warm`, `seenAt`, `visitDay` beside it (core/difficulty.js visitLevels).
       `range`: where each level may go, set by the app from the policy. */
    ...visitLevels(S, today), range: null,
    skillRun, wrongRun: 0, sinceTable: 0, sinceMeaning: 0,
    seen: [], badgeAwards: {}, correct: 0, answers: 0, hintFreeRun: 0,
    newWords: 0, worstRun: 0,
    /* "Three wrong IN A ROW" counted per QUESTION: `wrongRun` counts record()
       calls and a table writes one per cell. `missRun` is bumped once per
       question in app.finish(); `worstMiss` is the longest run this session. */
    missRun: 0, worstMiss: 0,
    startedAt: Date.now(),
    /* ---- multi-skill and oddity badges ----
       Everything here is the *shape* of the answers, not their content: which
       skill, how long, how fast. Nothing the child wrote is kept. */
    skillsOk: [],        // skills that have had a correct answer this session
    recentSkills: [],    // the last skills, for counting switches
    recentGenders: [],
    recentCases: [],
    sameWordRun: 0, lastWord: null,
    /* The question just shown, { type, words } (tasks/effects.js "last"):
       the next is never the same word in the same type (#10). */
    lastAsked: null,
    tableRun: 0, fastRun: 0, accentFreeRun: 0,
    idleDays: idleDaysOf(S),
    /* accidents: accepted-with-a-slip answers in a row, and which of
       the four cases each word has been answered in this session */
    slipRun: 0, wordCases: {}, wordCasesBest: 0,
  };
}

/** How many days passed since the last answer — computed when the session
    starts, because `record` updates `lastActive` and destroys the evidence. */
export function idleDaysOf(S, today = todayKey()) {
  if (!S.lastActive) return 0;
  const d = (k) => {
    const [y, m, x] = String(k).split("-").map(Number);
    return Math.floor(Date.UTC(y, (m || 1) - 1, x || 1) / 86400000);
  };
  return Math.max(0, d(today) - d(S.lastActive));
}

/* The day record now also holds `ms` (time at the screen, see core/timing.js)
   and `nw` (new words met that day). Older records have neither and get 0 — the
   charts then simply show nothing for those days rather than lying. */
export const dayRec = (S, key = todayKey()) => {
  const d = (S.days[key] ||= { a: 0, c: 0, xp: 0, ms: 0, nw: 0, sk: {}, g: null, lg: 0, wg: null });
  /* The goal in force on this day, stamped on first use and kept up to date
     while the day is still running. See the note in `migrate`. */
  if (key === todayKey()) { d.g = S.goal || 10; d.wg = weekGoalOf(S); }
  return d;
};

/**
 * A finished day, as the day-end badges see it. A different shape from
 * `badgeContext` on purpose: those badges are about a day, not an answer.
 */
export function daySummary(S, key) {
  const d = S.days[key];
  if (!d) return null;
  return {
    key,
    a: d.a || 0,
    c: d.c || 0,
    xp: d.xp || 0,
    ms: d.ms || 0,
    nw: d.nw || 0,
    sk: d.sk || {},
    goal: d.g ?? (S.goal || 10),
  };
}

/**
 * Judge every day that ended while nobody was looking. Called once at
 * start-up. Returns `[{badge, date}]` — the caller writes them into `S.badges`
 * and shows the windows, dated to the day the condition held. `S.settled`
 * moves to yesterday whether or not anything was won, so a day is never judged
 * twice. There is no process running at midnight; midnight is when a day
 * becomes judgeable, and the judging happens when the child comes back.
 */
export function settleDays(S, today = todayKey(), catalogue = undefined) {
  const yesterday = prevKey(today);
  const from = S.settled;
  const due = Object.keys(S.days || {})
    .filter((k) => k < today && (!from || k > from))
    .sort();
  const won = [];
  for (const key of due) {
    const day = daySummary(S, key);
    const list = catalogue ? checkDayEnd(day, S.badges, catalogue) : checkDayEnd(day, S.badges);
    list.forEach((b) => won.push({ badge: b, date: key }));
  }
  /* Not `due[due.length-1]`: a day with no record at all is also settled, and
     leaving it unsettled would make the scan grow without bound. */
  S.settled = !from || yesterday > from ? yesterday : from;
  return won;
}

/* Three streaks, counted the same way: walk back from today, and let today
 * be skipped if it does not qualify yet — a streak is not broken at breakfast.
 *   dayStreak     consecutive days at the goal
 *   answerStreak  consecutive days with at least one answer
 *   loginStreak   consecutive days the program was opened
 * The last two are deliberately easier than the first (core/badges.js §3). */
function streakBack(S, from, qualifies) {
  const d = new Date(from);
  let n = 0;
  if (!qualifies(S.days[dkey(d)])) d.setDate(d.getDate() - 1);
  while (qualifies(S.days[dkey(d)])) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---- the weekly goal and the week streak ------------
 *
 * Calendar days in a row punish a school child for weekends, holidays and a
 * cold. The main streak is now counted in WEEKS: a week (Monday to Sunday) is
 * met when at least `weekGoal` of its days met the daily goal (default four
 * of seven). Days off inside a week break nothing.
 *
 * Three counters, as the day streaks were three: weeks met, weeks in which
 * the program was opened often enough, weeks in which questions were answered
 * often enough — the two easier ones judged by the same weekly goal.
 *
 * Counted like the day streaks: back from this week, and a week that is not
 * yet met is skipped rather than counted as a miss — a streak is not broken
 * on Tuesday. Two more kindnesses: a week lying wholly in a school break or
 * on holidays (calendar.js `isBreakWeek`) is passed over, neither counted nor
 * breaking; and a week is judged against the weekly goal in force during it
 * (the lowest stamped on its days), so raising the goal cannot undo a week.
 */
/* The weekly goal as saved, and `cleanWeekGoal`, are core/days.js. */
export { cleanWeekGoal, WEEK_GOAL_DEFAULT, WEEK_GOAL_MIN, WEEK_GOAL_MAX };
export const weekGoalOf = (S) => cleanWeekGoal(S && S.weekGoal);

/* The three things a day can be, for the three week counters. */
const dayAtGoal = (S) => (d) => !!d && (d.a || 0) >= (d.g ?? (S.goal || 10));
const dayAnswered = () => (d) => !!d && (d.a || 0) >= 1;
const dayOpened = () => (d) => !!d && !!(d.lg || d.a > 0);

/** The weekly goal that applies to the week starting `monday`. */
function weekGoalFor(S, monday) {
  let g = null;
  for (const k of weekKeys(monday)) {
    const w = S.days[k] && S.days[k].wg;
    if (w) g = g == null ? w : Math.min(g, w);
  }
  return g == null ? weekGoalOf(S) : cleanWeekGoal(g);
}

/** How many days of the week starting `monday` satisfy `qualifies`. */
const daysIn = (S, monday, qualifies) =>
  weekKeys(monday).reduce((n, k) => n + (qualifies(S.days[k]) ? 1 : 0), 0);

function weeksBack(S, from, qualifies) {
  const keys = Object.keys(S.days || {}).sort();
  if (!keys.length) return 0;
  const first = mondayOf(new Date(keys[0] + "T00:00:00"));
  const met = (m) => daysIn(S, m, qualifies) >= weekGoalFor(S, m);
  let m = mondayOf(from), n = 0;
  if (!met(m)) m.setDate(m.getDate() - 7);          // this week is not over yet
  while (m >= first) {
    if (met(m)) n++;
    else if (!isBreakWeek(m)) break;
    m.setDate(m.getDate() - 7);
  }
  return n;
}

/** Consecutive weeks in which the weekly goal was met (days at the daily goal). */
export const weekStreak = (S, from = new Date()) => weeksBack(S, from, dayAtGoal(S));
/** Consecutive weeks with enough days on which something was answered. */
export const weekAnswerStreak = (S, from = new Date()) => weeksBack(S, from, dayAnswered());
/** Consecutive weeks with enough days on which the program was opened. */
export const weekLoginStreak = (S, from = new Date()) => weeksBack(S, from, dayOpened());

/** This week so far, for the interface: { done, goal, met }. */
export function weekProgress(S, from = new Date()) {
  const m = mondayOf(from);
  const done = daysIn(S, m, dayAtGoal(S));
  const goal = weekGoalFor(S, m);
  return { done, goal, met: done >= goal };
}

/** Consecutive days on which the daily goal was reached. */
export function dayStreak(S, from = new Date()) {
  const goal = S.goal || 10;
  return streakBack(S, from, (d) => d?.a >= goal);
}

/** Consecutive days on which at least one question was answered. */
export function answerStreak(S, from = new Date()) {
  return streakBack(S, from, (d) => (d?.a || 0) >= 1);
}

/**
 * Consecutive days on which the program was opened at all. A day with
 * answers counts as opened, for progress recorded before `lg` existed.
 */
export function loginStreak(S, from = new Date()) {
  return streakBack(S, from, (d) => !!(d && (d.lg || d.a > 0)));
}

/**
 * Record that the program was opened today. Called once at start-up.
 * Returns the day record, so the caller can see whether this was the first
 * visit of the day.
 */
export function noteLogin(S, today = todayKey()) {
  const d = dayRec(S, today);
  const first = !d.lg;
  d.lg = 1;
  return { day: d, first };
}

/* ---------- the two halves of the policy --------------------------------- */

/** What this child has chosen, in the shape core/policy.js expects. */
export const chosenPolicy = (S) => ({
  skills: S.enabled || {},
  types: (S.policy && S.policy.types) || {},
  levels: (S.policy && S.policy.levels) || {},
  attrs: (S.policy && S.policy.attrs) || {},
  safeVocab: null,
});

/** Ceiling AND choice, ready to be asked questions — without the guide's
    gate: what the pupil's year and switches allow. Námsleiðin is computed
    from this one (core/guide-record.js). Server-graded types also need the
    server's grader up for this visit (core/servergrader.js). */
export const fullPolicy = (S) =>
  createPolicy(S.allowed || null, chosenPolicy(S), { serverGrader: serverGraderUp(), serverReads });

/** Ceiling AND choice AND, for a pupil on Námsleiðin, only the question
    types met (core/guide-record.js `guideGate`): what everything that
    chooses questions by itself asks. The same as `fullPolicy` for a pupil
    with no guide record. */
export const effectivePolicy = (S) => guideGate(fullPolicy(S), S);

/** Can this pupil be asked a question the server reads, now? The
    administrator's switch for them AND a grader that is up and has not
    failed this visit (core/policy.js `serverGradingOn`, docs/adr/0004). The
    one answer for every screen: the policy's server-graded types, and the
    Orðakort's free-text steps (its structured steps otherwise). Not for the
    switches in Stillingar, which show the types to whoever may change them. */
export const serverGradingNow = (S) => effectivePolicy(S).serverGrading === true;

/** Key for per-word stats. Homographs are tracked separately by class. */
export const wordKey = (lemma, cls) => (cls ? `${lemma}|${cls}` : String(lemma));

/**
 * How easy this particular question should be for this particular child.
 * Blends the inflection cell, the word itself and the skill as a whole.
 */
export function easeFor(S, { cell, word, skill }) {
  const buckets = [];
  if (cell && S.cells[cell]) buckets.push(S.cells[cell]);
  const known = word ? wordRecord(S, word) : null;
  if (known) buckets.push(known);
  if (skill && S.skills[skill]) buckets.push(S.skills[skill]);
  return easeOf(buckets);
}

/** Words met for the first time by one answered question (core/answer.js
    `settle`, from core/wordknowledge.js `afterAnswer`): the session's and the
    day's new words. @param {State} S @param {Session} sess @param {number} met */
export function noteNewWords(S, sess, met) {
  if (!(met > 0)) return;
  if (sess) sess.newWords = (sess.newWords || 0) + met;
  const day = dayRec(S);
  day.nw = (day.nw || 0) + met;
}

/**
 * Write one answer into the state. Single entry point, so every exercise
 * type updates the same counters in the same way.
 *
 * @param {State} S
 * @param {Session} sess
 * @param {{skill?: ?string, cell?: ?string, word?: ?string, ok: boolean, xp?: number,
 *          hinted?: boolean, counts?: boolean, ms?: number, answer?: any,
 *          tally?: boolean}} answer
 * @returns {State}
 */
export function record(S, sess, {
  skill, cell, word, ok, xp = 0, hinted = false, counts = true, ms = 0, answer = null,
  tally = counts,
}) {
  /* `counts`: the answer is right or wrong for its skill, cell and word.
     `tally`: it is one ANSWER — the day's count, the run, the session. A table
     records each cell with tally:false and is tallied once (`tallyAnswer`),
     so a 10-cell table is one answer, not ten. */
  const day = dayRec(S);
  day.sk ||= {};
  if (ms > 0) day.ms = (day.ms || 0) + ms;
  if (tally) { day.a++; if (ok) day.c++; }
  day.xp += xp;
  S.xp += xp;
  S.lastActive = todayKey();

  if (tally) { S.totalAnswers++; if (ok) S.totalCorrect++; }

  if (cell) { const c = (S.cells[cell] ||= { c: 0, w: 0 }); ok ? c.c++ : c.w++; }
  /* The word is not counted here: its record is its word entries, one per
     question, written once the question is settled (core/wordknowledge.js
     `afterAnswer`, #132), and the words met for the first time are counted
     then (`noteNewWords`). */

  /* The multi-skill badges need to know which skills have had a *correct*
     answer, in the session and on the day record. Counted here, at the one place
     every answer passes through, so a new task type does not have to
     remember. */
  if (skill && ok) {
    day.sk[skill] = (day.sk[skill] || 0) + 1;
    if (!sess.skillsOk.includes(skill)) sess.skillsOk.push(skill);
    /* Rotation run: how far back one can go without the same skill appearing
       twice. This is the figure the `rotate*` badges read. */
    sess.recentSkills = [...(sess.recentSkills || []), skill].slice(-24);
    if (word) {
      const g = String(word).split("|")[1];
      if (["kk", "kvk", "hk"].includes(g))
        sess.recentGenders = [...(sess.recentGenders || []), g].slice(-6);
    }
    const cs = /^(NF|ÞGF|ÞF|EF)/.exec(String(cell || ""));
    if (cs) sess.recentCases = [...(sess.recentCases || []), cs[1]].slice(-8);
    sess.sameWordRun = word && word === sess.lastWord ? (sess.sameWordRun || 0) + 1 : 1;
    sess.lastWord = word || null;
    sess.fastRun = ms > 0 && ms < 5000 ? (sess.fastRun || 0) + 1 : 0;
    sess.accentFreeRun = answer && answer.plain
      ? (sess.accentFreeRun || 0) + 1 : 0;
  } else if (skill && !ok) {
    sess.sameWordRun = 0; sess.fastRun = 0; sess.accentFreeRun = 0;
    sess.recentSkills = []; sess.recentGenders = []; sess.recentCases = [];
    sess.tableRun = 0;
  }

  if (skill) {
    const s = (S.skills[skill] ||= { xp: 0, c: 0, w: 0, bestRun: 0 });
    s.xp += xp;
    if (counts) { ok ? s.c++ : s.w++; }
    if (!counts || !tally) { /* vocabulary does not count right or wrong */ }
    else if (ok) {
      sess.skillRun[skill] = (sess.skillRun[skill] || 0) + 1;
      s.bestRun = Math.max(s.bestRun || 0, sess.skillRun[skill]);
    } else sess.skillRun[skill] = 0;
  }

  if (tally) {
    sess.answers++;
    if (ok) {
      S.run++; sess.correct++; sess.wrongRun = 0;
      S.bestRun = Math.max(S.bestRun, S.run);
      sess.hintFreeRun = hinted ? 0 : sess.hintFreeRun + 1;
    } else {
      S.run = 0; sess.wrongRun++; sess.hintFreeRun = 0;
      sess.worstRun = Math.max(sess.worstRun || 0, sess.wrongRun);
    }
  }

  S.bestLevel = Math.max(S.bestLevel || 1, overallLevel(S.xp).level);
  return S;
}

/**
 * One answer made of several recorded parts (a table): the day's count, the
 * total, the run and the per-skill run, once. Nothing else — the parts were
 * recorded with `tally: false`.
 */
export function tallyAnswer(S, sess, { skill, ok, hinted = false }) {
  const day = dayRec(S);
  day.a++; if (ok) day.c++;
  S.totalAnswers++; if (ok) S.totalCorrect++;
  if (skill) {
    const s = (S.skills[skill] ||= { xp: 0, c: 0, w: 0, bestRun: 0 });
    if (ok) {
      sess.skillRun[skill] = (sess.skillRun[skill] || 0) + 1;
      s.bestRun = Math.max(s.bestRun || 0, sess.skillRun[skill]);
    } else sess.skillRun[skill] = 0;
  }
  sess.answers++;
  if (ok) {
    S.run++; sess.correct++; sess.wrongRun = 0;
    S.bestRun = Math.max(S.bestRun, S.run);
    sess.hintFreeRun = hinted ? 0 : sess.hintFreeRun + 1;
  } else {
    S.run = 0; sess.wrongRun++; sess.hintFreeRun = 0;
    sess.worstRun = Math.max(sess.worstRun || 0, sess.wrongRun);
  }
  return S;
}

/**
 * XP that is not an answer's: the reward for a rescue drill. Goes on today's
 * record like any other XP, so the week, the level and the server's
 * plausibility limits all see it.
 */
export function grantXp(S, xp) {
  const n = Math.max(0, Math.round(xp || 0));
  if (!n) return 0;
  const day = dayRec(S);
  day.xp += n;
  S.xp += n;
  S.bestLevel = Math.max(S.bestLevel || 1, overallLevel(S.xp).level);
  return n;
}

/**
 * One QUESTION has ended. Returns whether it was a comeback (a correct answer
 * after three or more wrong questions in a row). Called exactly once per
 * question from app.finish(); `verdict` is true, false, or null for a question
 * with no right answer (the meaning question), which neither breaks nor
 * lengthens a run of misses.
 */
export function noteQuestion(sess, verdict) {
  if (verdict === true) {
    const comeback = (sess.missRun || 0) >= 3;
    sess.missRun = 0;
    return comeback;
  }
  if (verdict === false) {
    sess.missRun = (sess.missRun || 0) + 1;
    sess.worstMiss = Math.max(sess.worstMiss || 0, sess.missRun);
  }
  return false;
}

/** The shape of an answer — its length and letters, not its text. The oddity
    badges read this. Nothing the child wrote is ever kept or sent. */
export function answerShape(text) {
  const t = String(text || "").trim().toLowerCase();
  const letters = t.replace(/[^\p{L}]/gu, "");
  const vowels = new Set(letters.match(/[aáeéiíoóuúyýæö]/g) || []);
  return {
    len: letters.length,
    words: t.split(/\s+/).filter(Boolean).length,
    vowels: vowels.size,
    thorns: (letters.match(/[þð]/g) || []).length,
    plain: !/[áéíóúýö]/.test(letters),
    palindrome: letters.length >= 4 &&
      letters === [...letters].reverse().join(""),
  };
}

/** The longest tail of the list in which no item appears twice. */
export function distinctTail(list) {
  const seen = new Set();
  let n = 0;
  for (let i = (list || []).length - 1; i >= 0; i--) {
    if (seen.has(list[i])) break;
    seen.add(list[i]);
    n++;
  }
  return n;
}

/** The enabled skills a pupil can answer a question of: not one that has
    no question type yet (Námsorð before its first, #19), which would make
    every badge that asks for "every skill" impossible. */
const practisable = (S) => SKILL_IDS.filter((id) => S.enabled[id] !== false && skillHasTypes(id));

/** Consecutive days back from today on which *every* enabled skill was
    answered. */
export function allSkillsStreak(S, from = new Date()) {
  const want = practisable(S);
  if (!want.length) return 0;
  const full = (key) => {
    const sk = (S.days[key] || {}).sk || {};
    return want.every((id) => sk[id] > 0);
  };
  const d = new Date(from);
  let n = 0;
  if (!full(dkey(d))) d.setDate(d.getDate() - 1);
  while (full(dkey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/**
 * Context object handed to the badge tests after every answer.
 * `now` exists so the tests can fix the date; the program never passes it.
 */
export function badgeContext(S, sess, extra = {}, now = new Date()) {
  const day = S.days[dkey(now)] || { a: 0, c: 0, sk: {} };
  const skillCorrect = {}, skillLevels = {};
  SKILL_IDS.forEach((id) => {
    skillCorrect[id] = (S.skills[id] || {}).c || 0;
    skillLevels[id] = skillLevel((S.skills[id] || {}).xp || 0).level;
  });
  return {
    /* Which skill just answered — badges tied to a skill look at this, so a
       noun badge does not fire when a verb is conjugated. */
    skill: null,
    run: S.run,
    skillRun: sess.skillRun,
    dayStreak: dayStreak(S, now),
    weekStreak: weekStreak(S, now),
    weekAnswerStreak: weekAnswerStreak(S, now),
    weekLoginStreak: weekLoginStreak(S, now),
    answerStreak: answerStreak(S, now),
    loginStreak: loginStreak(S, now),
    dayAnswers: day.a,
    dayCorrect: day.c,
    newGoalDay: day.a === S.goal,
    totalCorrect: S.totalCorrect,
    skillCorrect,
    skillLevel: skillLevels,
    level: overallLevel(S.xp).level,
    sessionCorrect: sess.correct,
    sessionNewWords: sess.newWords || 0,
    hintFreeRun: sess.hintFreeRun,
    /* Five wrong ANSWERS in a row, not five wrong cells and not five wrong
       answers scattered through the session — the same correction as
       `comeback`. See the note on `missRun` in `newSession`. */
    wasStruggling: (sess.worstMiss || 0) >= 5,
    time: timeContext(now),
    collection: { total: 0, rare: 0, mastered: 0, byClass: {}, coverage: {},
                  fl: 0, classesTouched: 0, everyWord: false },
    perfectTable: false, perfectParse: false, hardWin: false,
    comeback: false, usedHelpers: false,

    /* ---- multi-skill ---- */
    goal: S.goal || 10,
    enabledSkills: practisable(S),
    sessionSkills: (sess.skillsOk || []).length,
    daySkills: Object.keys(day.sk || {}).length,
    allSkillsDay: (() => {
      const want = practisable(S);
      return want.length > 0 && want.every((id) => (day.sk || {})[id] > 0);
    })(),
    allSkillsSession: (() => {
      const want = practisable(S);
      return want.length > 0 && want.every((id) => (sess.skillsOk || []).includes(id));
    })(),
    allSkillsStreak: allSkillsStreak(S, now),
    rotation: distinctTail(sess.recentSkills),
    multiSessionRun: S.multiSessionRun || 0,

    /* ---- oddity badges ---- */
    answer: null,
    answerMs: 0,
    accentFreeRun: sess.accentFreeRun || 0,
    sameWordRun: sess.sameWordRun || 0,
    genderRun: distinctTail(sess.recentGenders),
    caseRun: distinctTail(sess.recentCases),
    tableRun: sess.tableRun || 0,
    fastRun: sess.fastRun || 0,
    idleDays: sess.idleDays || 0,
    foundRareWord: false,
    /* ---- accidents; the last four are filled in by app.finish() ----------- */
    xp: S.xp || 0,
    slipRun: sess.slipRun || 0,
    wordCases: sess.wordCasesBest || 0,
    correct: null, pickChanges: 0, goldfish: false,
    social: null,
    allOtherBadges: false,
    /* ---- getting better (core/mending.js) ----
       Different error patterns ever mended, reviews ever passed on time,
       and a skill's mastery mark (core/mastery.js, 0–4). The mark is read
       only for the skill a badge asks about, and once per context. */
    mended: patternsMended(S),
    reviewsOnTime: reviewsOnTime(S),
    mastery: (() => {
      const seen = {};
      return (skill) => (seen[skill] ??= masteryOf(S, skill, now).level);
    })(),
    ...extra,
  };
}
