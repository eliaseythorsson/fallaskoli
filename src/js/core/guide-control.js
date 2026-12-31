// @ts-check
/* Námsleiðin: the controls (spec #278 section 6, ticket #285).

   Who may change how the guide runs for a pupil, and what each of them can
   do. The parts that need no screen and no server are here, so the server
   (server/guidecontrol.mjs) and the browser read one set of rules.

   ---- the pupil: "Opna allt efni núna" --------------------------------------

   The pupil's own way out is core/guide-record.js `openEverything`: it
   writes the day into the record (`S.guide.open`). `bypassOffered` says
   whether Stillingar should offer it: only to a pupil the guide is holding
   things back for — and never while a teacher or guardian has put them
   back (the owner's D6, 11 Dec 2026): that decision HOLDS until an adult
   lifts it, and an `open` in the pupil's own record, whatever its day,
   opens nothing meanwhile (`guideOf`). Instead Stillingar says, in one
   calm line, that they were put back (ui/guide-controls.js).

   ---- the teacher and the guardian -------------------------------------------

   What they decide is not the pupil's to save. It is kept on the pupil's
   ACCOUNT on the server (the user record's `guide`), and reaches the
   pupil's device with the ceiling, as `S.allowed.guide` (core/policy.js
   `sanitisePolicy`, core/guide-record.js `guideOf`):

     { back, front, open, free }
     back   the day the pupil was put back on the guide. It holds until a
            teacher or guardian lifts it ("open" or "free")
     front  the ONE skill (flokkur) moved to the front, as a list of one
     open   the day a teacher opened everything for the pupil
     free   the day a teacher let the pupil choose again ("Leyfa
            nemandanum að velja sjálfur aftur"): the way back is gone, and
            the pupil's own "Opna allt efni núna" is offered again — but an
            opening of theirs from BEFORE that day does not stand again by
            itself: they choose anew

   `cleanControl` is that record as it may be trusted; `applyControl` is one
   decision applied to it:

     "back"   back on the guide from today, until an adult lifts it. Takes
              a teacher's `open` (and a `free`) away. Done steps stay done
              (the record is not touched).
     "front"  this skill becomes the next guided sitting; it replaces the
              one chosen before. No skill (null, ""): the usual order again.
     "open"   everything open from today. Takes a `back` away.
     "free"   the pupil may choose for themselves again: takes a `back`
              away and keeps the day. Nothing without a `back`.

   Of `back`, `open` and `free` only one is ever kept: the later decision
   replaces the earlier. `applyControl` also says whether anything CHANGED, so that
   pressing a button twice is written, and audited, once.

   "Teacher opens everything" is its own field rather than a write to the
   pupil's record: the server never edits a pupil's progress (a device that
   had not synced would merge it away or back), and a `back` must be able to
   take it away again.

   ---- the teacher's line -----------------------------------------------------

   `pupilLine` is what a teacher or guardian is shown of one pupil: "Kynningaráfangi 7
   af 19 · Næst: Fornöfn", the line of the pupil's own map
   (core/guide-map.js `mapModel`), worked out from the pupil's progress and
   their FULL policy. Null for a pupil with no record: nothing is shown.
   No day leaves the pupil's progress with it — not when they practised, not
   when anything was opened.

   core/guide-flow.js `mapStanding` is the step between the two halves of the guide: where
   the pupil stands by the record (core/guide-record.js `standing`), in the
   shape the map is drawn from (core/guide-map.js).

   ---- the administrator's throwaway pupil ------------------------------------

   `throwawayPupil(year, n, today)` is a whole new state for a pupil of that
   year who has done the first `n` sittings — or, past the last sitting, so
   many sessions of Ný tegund í dag — made with the record's own writers, as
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
import { mapStanding, yearDue, partsRound } from "./guide-flow.js";
import { fillText } from "./guide.js";
import { guideOf, standing, startGuide, markSitting, markMet, markExplained, noteOffered } from "./guide-record.js";
import { dayStr, isObj } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {{ back?: string, front?: string[], open?: string, free?: string }} Control */
/** @typedef {"back"|"front"|"open"|"free"} Action */

/** What a teacher or guardian can decide. */
export const ACTIONS = Object.freeze(["back", "front", "open", "free"]);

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
  /* Put back by a teacher or guardian: theirs to lift, not the pupil's. */
  return !v.back;
}

/* ---------- the teacher's and the guardian's decisions ----------------------- */

/**
 * The record of the decisions as it may be trusted; null when it is empty.
 * @param {any} raw @returns {?Control}
 */
export function cleanControl(raw) {
  if (!isObj(raw)) return null;
  /** @type {Control} */ const out = {};
  const back = dayStr(raw.back), open = dayStr(raw.open), free = dayStr(raw.free);
  /* Never two: the later decision stands, and on one day the way back. */
  if (back && (!open || back >= open)) out.back = back;
  else if (open) out.open = open;
  /* The pupil let choose again: only after the way back it lifts. */
  if (free && (!out.back || free >= out.back) && (!out.open || free > out.open)) {
    delete out.back; delete out.open;
    out.free = free;
  }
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
    delete next.open; delete next.free;
    /* Already put back: it holds as it is, so nothing changes (D6). */
    if (!next.back) next.back = d;
  } else if (action === "open") {
    if (!d) return { error: "day" };
    delete next.back; delete next.free;
    /* Already opened and not put back since: the day it was done stays. */
    if (!next.open) next.open = d;
  } else if (action === "free") {
    if (!d) return { error: "day" };
    /* Only a way back is lifted; with none there is nothing to do. */
    if (next.back) { delete next.back; next.free = d; }
  } else return { error: "action" };
  const same = (/** @type {Control} */ a, /** @type {Control} */ b) =>
    (a.back || null) === (b.back || null) && (a.open || null) === (b.open || null) &&
    (a.free || null) === (b.free || null) &&
    ((a.front || [])[0] || null) === ((b.front || [])[0] || null);
  return { next: Object.keys(next).length ? next : null, changed: !same(cur, next) };
}

/* ---------- the teacher's line -------------------------------------------------- */

/**
 * What a teacher or guardian is shown of one pupil; null without a record.
 * @param {?State} S  the pupil's progress, `S.allowed` being their ceiling
 *   with the decisions in it
 * @param {GuidePolicy} P  the pupil's FULL policy (core/state.js `fullPolicy`)
 * @returns {?{ on: boolean, opened: boolean, openedBy: ?("pupil"|"teacher"), line: string,
 *              n: number, m: number, finished: boolean, front: ?string, held: boolean }}
 *   on        the guide holds things back for the pupil now
 *   held      a teacher or guardian has put the pupil back, and it holds
 *             (the pupil cannot open everything until an adult lifts it)
 *   opened    everything is open (`openedBy` says who did it)
 *   line      "Kynningaráfangi 7 af 19 · Næst: Fornöfn"; for an opened pupil, that it is
 *   front     the skill moved to the front, if one is and it is still ahead
 */
export function pupilLine(S, P) {
  const v = guideOf(S);
  if (!v.exists) return null;
  const T = TEXTS.control.teacher;
  if (!v.on) {
    return { on: false, opened: v.opened, openedBy: v.openedBy,
      line: v.openedBy === "teacher" ? T.openedTeacher : T.openedPupil, n: 0, m: 0, finished: true, front: null, held: false };
  }
  const st = standing(S, P, null);
  const path = /** @type {import("./guide.js").Path} */ (st.path);
  const model = mapModel(path, mapStanding(S, st));
  /* A skill moved to the front is worth naming only while it is ahead. */
  const ahead = v.front.find((s) => path.sittings.some((x) => x.skill === s && x.types.some((t) => !v.met.has(t))));
  const n = st.n;
  /* The flokkur in front, when it is not what comes next: where it does come
     (review N4) — a move waits a sitting rather than bring two new answer
     layouts at once, and never displaces the first sitting. */
  const lands = ahead ? landsAt(st, ahead) : null;
  const at = ahead && lands && st.next && st.next.sitting.skill !== ahead
    ? fillText(T.frontAt, { skill: skillName(ahead), n: lands }) : "";
  /* After the last sitting (the tail of a narrow ceiling may still be explained): the map's line. */
  const line = !st.next ? model.line
    : [fillText(TEXTS.labels.sitting, { n, m: st.m }), model.nextText, at].filter(Boolean).join(" · ");
  return { on: true, opened: false, openedBy: null, line, n, m: st.m, finished: st.finished, front: ahead || null, held: !!v.back };
}

/** The number ("Kynningaráfangi N") of the first sitting of `skill` still ahead on the
    road of this standing, or null. @param {any} st @param {string} skill */
function landsAt(st, skill) {
  const s = st.path ? st.path.sittings.find((/** @type {any} */ x) => x.skill === skill && x.types.some((/** @type {string} */ t) => !st.met.has(t))) : null;
  return s ? s.n : null;
}

/**
 * Where a flokkur would come for this pupil if a teacher moved it to the
 * front now (in place of any flokkur there): the number of the sitting —
 * "Kynningaráfangi N", as the pupil reads it — of its first sitting still ahead. The
 * record's own road works it out (core/guide-record.js `standing`), so
 * this is exactly what the move does: usually the next sitting, but a
 * sitting later when coming next would bring two new answer layouts, and
 * never before the pupil's very first sitting. Null: the guide is not on
 * for the pupil, or the flokkur's guided sittings are all behind them (a
 * move changes nothing).
 * @param {?State} S @param {GuidePolicy} P  the pupil's FULL policy
 * @param {string} skill
 * @returns {?number}
 */
export function frontLands(S, P, skill) {
  const v = guideOf(S);
  if (!S || !v.on || !FRONT_SKILLS.includes(skill)) return null;
  const allowed = { ...(S.allowed || {}), guide: { .../** @type {any} */ ((S.allowed && S.allowed.guide) || {}), front: [skill] } };
  const st = standing(/** @type {State} */ ({ ...S, allowed }), P, null);
  if (!st.next || !st.path || !st.met) return null;
  /* A flokkur whose guided sittings are all behind is not moved
     (core/guide-record.js, the road): nothing would change. */
  const mine = st.path.sittings.filter((x) => x.skill === skill);
  const close = mine.findIndex((x) => x.closes);
  const met = st.met;
  if ((close >= 0 ? mine.slice(0, close + 1) : mine).every((x) => x.types.every((t) => met.has(t)))) return null;
  return landsAt(st, skill);
}

/**
 * What a teacher is told, under the question "Færa flokk fremst", of where
 * the chosen flokkur will come (review N4): for one pupil "í kynningaráfanga N"; for the
 * whole group, how far off it is at the most. `pupils`: each pupil's `n`
 * (the next sitting) and `lands` (core/guide-control.js `frontLands` for
 * each flokkur, as the server sends it when asked: GET /teacher/guide?lands=).
 * "" when there is nothing to say, or `lands` has not arrived yet.
 * @param {?string} skill  the flokkur chosen; none: the usual order
 * @param {Array<{ name?: string, guide: ?{ on: boolean, n: number, lands?: Record<string, number> } }>} pupils
 * @param {{ all?: boolean }} [o]
 */
export function frontSays(skill, pupils, { all = false } = {}) {
  const T = TEXTS.control.teacher;
  if (!skill) return T.frontNone;
  const on = pupils.filter((p) => p.guide && p.guide.on);
  if (!on.length) return "";
  /* Not worked out yet (it is asked for when the picker opens, D14): nothing to say until it is. */
  if (on.some((p) => !(p.guide && p.guide.lands))) return "";
  const what = skillName(skill);
  const at = on.map((p) => ({ p, k: p.guide && p.guide.lands && p.guide.lands[skill] ? p.guide.lands[skill] : null }));
  if (!all) {
    const { p, k } = at[0];
    const name = p.name || "";
    if (!k) return fillText(T.frontDone, { skill: what, name });
    return fillText(k === /** @type {any} */ (p.guide).n ? T.frontNext : T.frontLater, { skill: what, name, n: k });
  }
  const ahead = at.filter((x) => x.k);
  const done = at.length - ahead.length;
  const most = ahead.reduce((m, x) => Math.max(m, /** @type {number} */ (x.k) - /** @type {any} */ (x.p.guide).n), 0);
  const head = !ahead.length ? "" : fillText(most === 0 ? T.frontAllNext : most === 1 ? T.frontAllSoon : T.frontAllWithin,
    { skill: what, k: most + 1 });
  return [head, done ? fillText(T.frontAllDone, { skill: what, d: done, all: at.length }) : ""].filter(Boolean).join(" ");
}

/** A skill's name, for a sentence. @param {?string} id */
export const skillName = (id) => (id ? (skillById(id) || { nm: id }).nm : "");

/* ---------- the administrator's throwaway pupil ------------------------------- */

/** "YYYY-MM-DD" − k days. @param {string} day @param {number} k */
function daysBefore(day, k) {
  const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - k * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The most sessions of Ný tegund í dag a preview walks through. */
const MAX_DAYS = 80;

/**
 * A new pupil of a year who has done `n` steps of Námsleiðin: the first `n`
 * guided sittings, and past the last of them one session of Ný tegund í dag
 * (one group) for each step more. Every skill is switched on and the year
 * is the ceiling, as docs/GUIDE.md computes the path. The steps are dated on
 * the days before `today`, one a day (a day is no limit any more: it only
 * keeps the record looking like a pupil's).
 *
 * The types met are also marked as shown (core/examples.js), as playing
 * them would: only what is new at this point opens with its worked example.
 * What the screens offer once is marked as offered at the points the pupil
 * has passed, as a pupil's own screens would have: the pointers at the
 * parts of a question (two rounds: sitting 1, and the first later sitting
 * with nothing before its practice), the year (at rest
 * once the first three flokkar are done) and the closing card (at rest
 * after the guided part). So the point the preview stands on shows exactly
 * what a pupil standing there sees, and nothing they saw before.
 *
 * @param {number} year 8, 9 or 10
 * @param {number} n    0 … `previewPoints(year).max`; more is the last point
 * @param {string} today "YYYY-MM-DD"
 * @returns {?{ S: State, n: number, m: number, extra: number, max: number }}
 *   S      the state
 *   n      the steps done (as asked, held to 0 … max)
 *   m      the guided sittings on this pupil's path
 *   extra  the sessions of Ný tegund í dag done (n − m, or 0)
 *   max    the last point there is: m and every session of Ný tegund í dag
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
      /* At rest before this step, as the home screen shows it (ui/sitting.js
         `rest`): what waits, the year, the closing. */
      for (const id of st.owed) markExplained(S, id, d);
      if (yearDue(S, st)) noteOffered(S, "year", d);
      if (st.finished) noteOffered(S, "closing", d);
      /** @type {string[]} */ let met;
      if (st.next) {
        for (const id of [st.next.before, st.next.after]) if (id) markExplained(S, id, d);
        /* The pointers at the parts of a question, in the sittings that
           show them (core/guide-flow.js `partsRound`, ui/sitting.js `runStarted`). */
        const round = partsRound(S, st);
        if (round) noteOffered(S, round === 1 ? "parts" : "parts2", d);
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
 * sessions of Ný tegund í dag; `max` is their sum. Null for an unknown year.
 * @param {number} year @returns {?{ m: number, extra: number, max: number }}
 */
export function previewPoints(year) {
  const t = throwawayPupil(year, Infinity, "2000-01-01");
  return t ? { m: t.m, extra: t.max - t.m, max: t.max } : null;
}
