// @ts-check
/* Námsleiðin: the controls (spec #278 section 6, ticket #285).

   Who may change how the guide runs for a pupil, and what each of them can
   do. The parts that need no screen and no server are here, so the server
   (server/guidecontrol.mjs) and the browser read one set of rules.

   ---- the pupil: "Opna allt efni núna" --------------------------------------

   The pupil's own way out is core/guide-record.js `openEverything`: it
   writes the day into the record (`S.guide.open`). `bypassOffered` says
   whether Stillingar should offer it: only to a pupil the guide is holding
   things back for — and not on the day a teacher or guardian put them back,
   because an opening of that same day would not stand (`guideOf`: a `back`
   overrides an `open` of its day or earlier), and a control that seems to
   do nothing is worse than none. From the next day it is theirs again: the
   pupil was warned twice, and a teacher or guardian can always put them
   back once more.

   ---- the teacher and the guardian -------------------------------------------

   What they decide is not the pupil's to save. It is kept on the pupil's
   ACCOUNT on the server (the user record's `guide`), and reaches the
   pupil's device with the ceiling, as `S.allowed.guide` (core/policy.js
   `sanitisePolicy`, core/guide-record.js `guideOf`):

     { back, front, open }
     back   the day the pupil was put back on the guide
     front  the ONE skill (flokkur) moved to the front, as a list of one
     open   the day a teacher opened everything for the pupil

   `cleanControl` is that record as it may be trusted; `applyControl` is one
   decision applied to it:

     "back"   back on the guide from today. Takes a teacher's `open` away.
              Done steps stay done (the record is not touched).
     "front"  this skill becomes the next guided sitting; it replaces the
              one chosen before. No skill (null, ""): the usual order again.
     "open"   everything open from today. Takes a `back` away.

   `back` and `open` are never both kept: the later decision replaces the
   earlier. `applyControl` also says whether anything CHANGED, so that
   pressing a button twice is written, and audited, once.

   "Teacher opens everything" is its own field rather than a write to the
   pupil's record: the server never edits a pupil's progress (a device that
   had not synced would merge it away or back), and a `back` must be able to
   take it away again.

   ---- the teacher's line -----------------------------------------------------

   `pupilLine` is what a teacher or guardian is shown of one pupil: "Lota 7
   af 19 · Næst: Fornöfn", the line of the pupil's own map
   (core/guide-map.js `mapModel`), worked out from the pupil's progress and
   their FULL policy. Null for a pupil with no record: nothing is shown.
   No day leaves the pupil's progress with it — not when they practised, not
   when anything was opened.

   `mapStandingOf` is the step between the two halves of the guide: where
   the pupil stands by the record (core/guide-record.js `standing`), in the
   shape the map is drawn from (core/guide-map.js).

   ---- the administrator's throwaway pupil ------------------------------------

   `throwawayPupil(year, n, today)` is a whole new state for a pupil of that
   year who has done the first `n` sittings — or, past the last sitting, so
   many days of Ný tegund í dag — made with the record's own writers, as
   the screens will make it: each sitting's moments explained, its practice
   played to the end. `previewPoints(year)` says how far `n` can go.
   ui/guide-preview.js puts such a pupil in the program's hands without
   saving anything.

   Pure: no DOM, no clock, no random numbers. */

import { SKILLS, skillById } from "./skills.js";
import { skillHasTypes } from "./catalogue.js";
import { presetPolicy, sanitisePolicy } from "./policy.js";
import { blankState, fullPolicy } from "./state.js";
import { markTypeSeen } from "./examples.js";
import { TEXTS } from "./guide-tuning.js";
import { mapModel } from "./guide-map.js";
import { fillText } from "./guide.js";
import { guideOf, standing, startGuide, markSitting, markMet, markExplained } from "./guide-record.js";
import { dayStr, isObj } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {{ back?: string, front?: string[], open?: string }} Control */
/** @typedef {"back"|"front"|"open"} Action */

/** What a teacher or guardian can decide. */
export const ACTIONS = Object.freeze(["back", "front", "open"]);

/** The skills that can be moved to the front: those with a question type. */
export const FRONT_SKILLS = Object.freeze(SKILLS.filter((s) => skillHasTypes(s.id)).map((s) => s.id));

/* ---------- the pupil ---------------------------------------------------------- */

/**
 * Should Stillingar offer "Opna allt efni núna"? See the head.
 * @param {?State} S @param {?string} today "YYYY-MM-DD"
 */
export function bypassOffered(S, today) {
  const v = guideOf(S), d = dayStr(today);
  if (!v.exists || !v.on || !d) return false;
  return !(v.back && v.back >= d);
}

/* ---------- the teacher's and the guardian's decisions ----------------------- */

/**
 * The record of the decisions as it may be trusted; null when it is empty.
 * @param {any} raw @returns {?Control}
 */
export function cleanControl(raw) {
  if (!isObj(raw)) return null;
  /** @type {Control} */ const out = {};
  const back = dayStr(raw.back), open = dayStr(raw.open);
  /* Never both: the later decision stands, and on one day the way back. */
  if (back && (!open || back >= open)) out.back = back;
  else if (open) out.open = open;
  const front = (Array.isArray(raw.front) ? raw.front : []).find((x) => FRONT_SKILLS.includes(x));
  if (front) out.front = [front];
  return Object.keys(out).length ? out : null;
}

/**
 * One decision applied. Returns the record to keep (null: nothing left in
 * it) and whether it differs from what was there; or `error` when the
 * decision cannot be made: "action" (not one of ACTIONS), "skill" (not a
 * flokkur that can be moved), "day" (no day).
 * @param {any} was  the record kept now
 * @param {string} action
 * @param {{ today: string, skill?: ?string }} o
 * @returns {{ next: ?Control, changed: boolean, error?: undefined } | { error: "action"|"skill"|"day" }}
 */
export function applyControl(was, action, { today, skill = null }) {
  const cur = cleanControl(was) || {};
  const d = dayStr(today);
  /** @type {Control} */ const next = { ...cur };
  if (action === "front") {
    if (skill == null || skill === "") delete next.front;
    else if (typeof skill === "string" && FRONT_SKILLS.includes(skill)) next.front = [skill];
    else return { error: "skill" };
  } else if (action === "back") {
    if (!d) return { error: "day" };
    delete next.open;
    next.back = d;
  } else if (action === "open") {
    if (!d) return { error: "day" };
    delete next.back;
    /* Already opened and not put back since: the day it was done stays. */
    if (!next.open) next.open = d;
  } else return { error: "action" };
  const same = (/** @type {Control} */ a, /** @type {Control} */ b) =>
    (a.back || null) === (b.back || null) && (a.open || null) === (b.open || null) &&
    ((a.front || [])[0] || null) === ((b.front || [])[0] || null);
  return { next: Object.keys(next).length ? next : null, changed: !same(cur, next) };
}

/* ---------- the teacher's line -------------------------------------------------- */

/**
 * Where the pupil stands by the record, in the shape the map is drawn from
 * (core/guide-map.js): every sitting behind the pupil done, the next one
 * next. `st`: core/guide-record.js `standing` of the same pupil.
 * @param {?State} S @param {import("./guide-record.js").Standing} st
 * @returns {{ doneSteps: Set<string>, doneMoments: Set<string>, nextSitting: ?number }}
 */
export function mapStandingOf(S, st) {
  const rec = S && isObj(S.guide) ? S.guide : null;
  const doneSteps = new Set(Object.keys((rec && rec.done) || {}));
  const doneMoments = new Set(Object.keys((rec && rec.told) || {}));
  const sittings = st.path ? st.path.sittings : [];
  const at = st.next ? sittings.indexOf(st.next.sitting) : sittings.length;
  /* What lies before the next sitting is behind the pupil, whether every
     type of it was met there or has since joined Ný tegund í dag. */
  for (const s of sittings.slice(0, Math.max(0, at))) {
    s.steps.forEach((id) => doneSteps.add(id));
    for (const m of [s.before, s.after]) if (m) doneMoments.add(m);
  }
  return { doneSteps, doneMoments, nextSitting: st.next ? st.next.sitting.n : null };
}

/**
 * What a teacher or guardian is shown of one pupil; null without a record.
 * @param {?State} S  the pupil's progress, `S.allowed` being their ceiling
 *   with the decisions in it
 * @param {GuidePolicy} P  the pupil's FULL policy (core/state.js `fullPolicy`)
 * @returns {?{ on: boolean, opened: boolean, openedBy: ?("pupil"|"teacher"), line: string,
 *              n: number, m: number, finished: boolean, front: ?string }}
 *   on        the guide holds things back for the pupil now
 *   opened    everything is open (`openedBy` says who did it)
 *   line      "Lota 7 af 19 · Næst: Fornöfn"; for an opened pupil, that it is
 *   front     the skill moved to the front, if one is and it is still ahead
 */
export function pupilLine(S, P) {
  const v = guideOf(S);
  if (!v.exists) return null;
  const T = TEXTS.control.teacher;
  if (!v.on) {
    return { on: false, opened: v.opened, openedBy: v.openedBy,
      line: v.openedBy === "teacher" ? T.openedTeacher : T.openedPupil, n: 0, m: 0, finished: true, front: null };
  }
  const st = standing(S, P, null);
  const path = /** @type {import("./guide.js").Path} */ (st.path);
  const model = mapModel(path, mapStandingOf(S, st));
  /* A skill moved to the front is worth naming only while it is ahead. */
  const ahead = v.front.find((s) => path.sittings.some((x) => x.skill === s && x.types.some((t) => !v.met.has(t))));
  /* "Lota n": the next sitting's number on the path — but when a skill was
     moved to the front its sittings are the path's first, and a pupil six
     sittings in would read as "Lota 1". So the number is where the pupil
     stands on the path WITHOUT the move: it does not jump when a teacher
     reorders, and it goes up by one with each sitting done. */
  let n = st.n;
  if (v.front.length && !st.finished) {
    const plain = standing(/** @type {any} */ ({ ...S, allowed: { .../** @type {any} */ (S).allowed, guide: { back: v.back || undefined } } }), P, null);
    n = Math.min(st.m, plain.finished ? st.m : plain.n);
  }
  const line = st.finished ? model.line
    : [fillText(TEXTS.labels.sitting, { n, m: st.m }), model.nextText].filter(Boolean).join(" · ");
  return { on: true, opened: false, openedBy: null, line, n, m: st.m, finished: st.finished, front: ahead || null };
}

/** A skill's name, for a sentence. @param {?string} id */
export const skillName = (id) => (id ? (skillById(id) || { nm: id }).nm : "");

/* ---------- the administrator's throwaway pupil ------------------------------- */

/** "YYYY-MM-DD" − k days. @param {string} day @param {number} k */
function daysBefore(day, k) {
  const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - k * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The most days of Ný tegund í dag a preview walks through. */
const MAX_DAYS = 80;

/**
 * A new pupil of a year who has done `n` steps of Námsleiðin: the first `n`
 * guided sittings, and past the last of them one day of Ný tegund í dag for
 * each step more. Every skill is switched on and the year is the ceiling,
 * as docs/GUIDE.md computes the path. The steps are dated on the days
 * before `today`, one a day, so that today has had no share of anything.
 *
 * The types met are also marked as shown (core/examples.js), as playing
 * them would: only what is new at this point opens with its worked example.
 *
 * @param {number} year 8, 9 or 10
 * @param {number} n    0 … `previewPoints(year).max`; more is the last point
 * @param {string} today "YYYY-MM-DD"
 * @returns {?{ S: State, n: number, m: number, extra: number, max: number }}
 *   S      the state
 *   n      the steps done (as asked, held to 0 … max)
 *   m      the guided sittings on this pupil's path
 *   extra  the days of Ný tegund í dag done (n − m, or 0)
 *   max    the last point there is: m and every day of Ný tegund í dag
 *   — or null for an unknown year or no day
 */
export function throwawayPupil(year, n, today) {
  const ceiling = presetPolicy(year);
  const day0 = dayStr(today);
  if (!ceiling || !day0) return null;
  const want = Math.max(0, Math.floor(Number(n) || 0));
  /* Walked twice at most: once to learn how far the path goes, so that the
     steps can be dated backwards from today, then for the pupil asked for. */
  const walk = (/** @type {number} */ upTo, /** @type {number} */ span) => {
    const S = blankState();
    for (const s of SKILLS) S.enabled[s.id] = true;
    S.allowed = sanitisePolicy(ceiling);
    const dayOf = (/** @type {number} */ k) => daysBefore(day0, Math.max(1, span - k));
    startGuide(S, dayOf(0));
    const P = fullPolicy(S);
    let done = 0, m = 0, extra = 0;
    for (; done < upTo; done++) {
      const d = dayOf(done);
      const st = standing(S, P, d);
      m = st.m;
      /** @type {string[]} */ let met;
      if (st.next) {
        for (const id of [...st.owed, st.next.before, st.next.after]) if (id) markExplained(S, id, d);
        met = markSitting(S, st.next.types, d);
      } else if (st.today && st.today.types.length && extra < MAX_DAYS) {
        met = markMet(S, st.today.types, "today", d);
        extra++;
      } else break;
      for (const t of met) markTypeSeen(S, t, d);
    }
    if (!m) m = standing(S, P, null).m;
    return { S, done, m, extra };
  };
  const all = walk(Infinity, 1000);
  const max = all.done;
  const k = Math.min(want, max);
  const got = walk(k, k);
  return { S: got.S, n: got.done, m: got.m || all.m, extra: got.extra, max };
}

/**
 * How far a preview of a year can go: `m` guided sittings, then `extra`
 * days of Ný tegund í dag; `max` is their sum. Null for an unknown year.
 * @param {number} year @returns {?{ m: number, extra: number, max: number }}
 */
export function previewPoints(year) {
  const t = throwawayPupil(year, Infinity, "2000-01-01");
  return t ? { m: t.m, extra: t.max - t.m, max: t.max } : null;
}
