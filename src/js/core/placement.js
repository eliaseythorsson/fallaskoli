// @ts-check
/* Placement: where a pupil begins in each skill (flokkur), and which year's
   material suits them.

   There is no placement round. A new pupil starts learning at once, and the
   first guided sitting of each skill on Námsleiðin doubles as that skill's
   placement (spec #278 §3). Three parts, all pure:

   ---- where a skill starts (`placeStart`) -------------------------------------

     * the first skill of all: from the year the pupil said (START) —
       year 8 at þyngd 2, year 9 at 2.5, year 10 at 3; 2 when they did not say;
     * every later skill: from the pupil's GENERAL level — the mean of the
       skills already placed, rounded down to a half step — less half a step
       (BELOW). What a pupil can do in grammar hangs together well enough for
       the skills behind them to say where the next one begins, and a start
       that is a little too easy costs three questions, while one that is too
       hard costs the pupil's wish to come back;
     * always inside the skill's own range (core/difficulty.js `levelRanges`).
   A skill the pupil has already answered in (a teacher's assignment asked
   it before its sitting came) keeps its level: answers outrank a guess.

   ---- how it moves in that sitting (`beginPlacing`) ----------------------------

   `beginPlacing` writes the start through `setSkillLevel(…, {source:
   "placement"})` and marks the live session (`sess.placing`); from then on
   core/difficulty.js `bumpDiff` moves the skill by the placement staircase
   (`placeStep`: FAST, UP, DOWN — the long note there says why the steps are
   unequal) on every answer in that skill, and by the ordinary rule on every
   other skill's. `endPlacing` takes the mark off when the sitting ends,
   however it ends: the ordinary rule takes over, with the sitting's answers
   as its recent history. A sitting that was left and is played again goes on
   from where the level stands, and no longer climbs fast.

   ---- the year (`suggestYear`, `yearOffer`) -------------------------------------

   The app's levels 1–5 are year 8, 6 is year 9 and 7 is year 10
   (core/curriculum.js). When the first three skills are done, the levels
   they reached and the share of their recent answers that were right are
   the evidence (`evidenceOf`), read exactly as the old round's result was:
   a pupil whose general level reaches the top of a year's range is offered
   the next year's material — if at least three in four of the answers were
   right as well. A pupil who SAID which year they are in is never offered a
   lower one, and at most one year higher. It is offered once, as a card,
   and the pupil chooses (ui/sitting.js).

   Pure: no DOM, no clock (the caller passes `now`), no random numbers.

   ---- the interface ----------------------------------------------------------

   The app uses four names, all from ui/sitting.js: `isNewPupil`,
   `beginPlacing`, `endPlacing` and `yearOffer`. The other exports (the
   starting levels, `placeStart`, `generalLevel`, `evidenceOf`,
   `suggestYear` …) are this module's inner steps, exported for its own
   tests (tests/core/placement.test.js), which pin each rule more exactly
   than the four could. tests/core/placement.test.js holds the app to the
   four. The staircase itself (FAST, UP, DOWN, `placeStep`) is
   core/difficulty.js's, where `bumpDiff` uses it.                          */

import { SKILL_IDS } from "./skills.js";
import { MIN, MAX, clamp, setSkillLevel, levelRecord } from "./difficulty.js";
import { YEARS } from "./curriculum.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Session} Session */

/** Where the first skill begins, by the year the pupil said (null: did not say). */
export const START = /** @type {Readonly<Record<number, number>>} */ (Object.freeze({ 8: 2, 9: 2.5, 10: 3 }));
export const START_UNKNOWN = 2;
/** A later skill starts this far under the pupil's general level. */
export const BELOW = 0.5;
/** Below this many answers the evidence says nothing about the year. */
export const MIN_ANSWERS = 6;

const half = (/** @type {number} */ x) => Math.round(x * 2) / 2;
const floorHalf = (/** @type {number} */ x) => Math.floor(x * 2 + 1e-9) / 2;

/* ---------- where a skill starts ------------------------------------------------ */

/** Has this skill been answered in? (Its saved level then rests on answers.)
    @param {?State} S @param {string} skill */
export const isPlaced = (S, skill) => !!S && String(levelRecord(S, skill).h || "").length > 0;

/**
 * The pupil's general level: the mean of the saved levels of the skills
 * answered in, rounded DOWN to a half step. Null when none has been.
 * @param {?State} S @param {readonly string[]} [skills]  the skills to read (default: all)
 * @returns {?number}
 */
export function generalLevel(S, skills = SKILL_IDS) {
  const placed = (skills || []).filter((id) => isPlaced(S, id));
  if (!S || !placed.length) return null;
  return floorHalf(placed.reduce((a, id) => a + levelRecord(S, id).d, 0) / placed.length);
}

/**
 * The þyngd a skill's first sitting starts at. See the head.
 * @param {?State} S
 * @param {string} skill
 * @param {{ year?: ?number, range?: ?[number, number] }} [o]
 *   year   the year the pupil's material is set to (8, 9, 10), or null
 *   range  the skill's [lo, hi] (core/difficulty.js `levelRanges`)
 * @returns {number}
 */
export function placeStart(S, skill, { year = null, range = null } = {}) {
  const [lo, hi] = Array.isArray(range) ? [clamp(range[0]), clamp(Math.max(range[0], range[1]))] : [MIN, MAX];
  if (S && isPlaced(S, skill)) return clamp(levelRecord(S, skill).d, lo, hi);
  const general = generalLevel(S, SKILL_IDS.filter((id) => id !== skill));
  const start = general == null ? (START[/** @type {number} */ (year)] ?? START_UNKNOWN) : general - BELOW;
  return half(clamp(start, lo, hi));
}

/**
 * A skill's first sitting begins: write where it starts and mark the live
 * session, so that core/difficulty.js `bumpDiff` moves the skill by the
 * placement staircase until `endPlacing`.
 * @param {State} S       changed: `S.difficulty[skill]`, unless the skill has answers already
 * @param {Session} sess  changed: `sess.placing`, and the skill's live level
 * @param {string} skill
 * @param {{ year?: ?number, now?: number }} [o]
 * @returns {?{ skill: string, fast: boolean, n: number, from: number }} the mark, or null for an unknown skill
 */
export function beginPlacing(S, sess, skill, { year = null, now = Date.now() } = {}) {
  if (!S || !sess || !SKILL_IDS.includes(skill)) return null;
  const fresh = !isPlaced(S, skill);
  const range = (sess.range && sess.range[skill]) || null;
  const from = placeStart(S, skill, { year, range });
  if (fresh) setSkillLevel(S, skill, from, { source: "placement", sess, now });
  else {
    /* Played before (the sitting was left): on from where it stands, with
       no warm-up, and without the fast climb. */
    (sess.diff ||= {})[skill] = from;
    if (sess.warm) delete sess.warm[skill];
  }
  sess.placing = { skill, fast: fresh, n: 0, from };
  return sess.placing;
}

/** The sitting is over, however it ended: the ordinary rule takes over.
    @param {?Session} sess */
export function endPlacing(sess) {
  if (sess && sess.placing) delete sess.placing;
}

/* ---------- the year -------------------------------------------------------------- */

/** The general level from which the next year's material is offered: the
    top of year 8's range is 5 and of year 9's is 6 (core/curriculum.js). */
export const YEAR_FROM = /** @type {Readonly<Record<number, number>>} */ (Object.freeze({ 9: 4.5, 10: 6 }));

/** The share of the answers that must be right before a year above the
    eighth is suggested. */
export const YEAR_SHARE = 0.75;

/** The year whose range a general level sits in. @param {?number} general */
export function yearOfLevel(general) {
  if (typeof general !== "number" || !Number.isFinite(general)) return 8;
  return general >= YEAR_FROM[10] ? 10 : general >= YEAR_FROM[9] ? 9 : 8;
}

/**
 * What the pupil's first skills say about the year: their general level,
 * and how many of their recent answers (the last dozen of each, core/difficulty.js
 * WINDOW) were right.
 * @param {?State} S @param {readonly string[]} skills
 * @returns {{ placed: boolean, answers: number, right: number, general: ?number }}
 */
export function evidenceOf(S, skills) {
  let answers = 0, right = 0;
  for (const id of skills || []) {
    const h = S ? String(levelRecord(S, id).h || "") : "";
    answers += h.length;
    right += [...h].filter((c) => c === "1").length;
  }
  const general = generalLevel(S, skills);
  return { placed: general != null && answers >= MIN_ANSWERS, answers, right, general };
}

/**
 * The year preset to suggest.
 *
 * @param {{ placed: boolean, answers: number, right: number, general: ?number }|null} result  `evidenceOf`
 * @param {{ chosen?: ?number, cap?: ?number }} [o]
 *   chosen  the year the pupil said, or null
 *   cap     the highest year the administrator allows, or null
 * @returns {?number} 8, 9 or 10 — or null when there is nothing to go on
 *                    (no evidence and no year said)
 */
export function suggestYear(result, { chosen = null, cap = null } = {}) {
  const said = chosen != null && YEARS.includes(chosen) ? chosen : null;
  const top = cap != null && YEARS.includes(cap) ? cap : YEARS[YEARS.length - 1];
  if (!result || !result.placed) return said ? Math.min(said, top) : null;
  const sure = result.answers > 0 && result.right / result.answers >= YEAR_SHARE;
  const fit = sure ? yearOfLevel(result.general) : YEARS[0];
  /* Never below the year the pupil is in, and one year above it at most. */
  const year = said ? Math.max(said, Math.min(fit, said + 1)) : fit;
  return Math.min(year, top);
}

/**
 * The year to OFFER after the first skills, or null when there is nothing to
 * offer: no evidence, or the evidence fits the year the pupil's material is
 * already set to.
 * @param {?State} S
 * @param {{ skills: readonly string[], chosen?: ?number, cap?: ?number }} o
 *   skills  the skills that are done (the first three of the pupil's path)
 *   chosen  the year the pupil's own switches are set to (core/policy.js `presetOf`), or null
 * @returns {?number}
 */
export function yearOffer(S, { skills, chosen = null, cap = null }) {
  const ev = evidenceOf(S, skills);
  if (!ev.placed) return null;
  const year = suggestYear(ev, { chosen, cap });
  return year != null && year !== chosen ? year : null;
}

/* ---------- who is new ---------------------------------------------------------------- */

/** Has this pupil never answered anything? @param {?State} S */
export function isNewPupil(S) {
  if (!S) return true;
  return !(S.totalAnswers > 0) && !(S.xp > 0) && !((S.runs || []).length) &&
    !Object.values(S.days || {}).some((d) => d && d.a > 0);
}
