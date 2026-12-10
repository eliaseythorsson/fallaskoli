// @ts-check
/* Námsleiðin: the pupil's record of it, where the pupil stands, and the gate.

   core/guide.js computes the PATH from the declarations and a policy. This
   module is the other half: what one pupil has done of it (`S.guide`), where
   that puts them on the path as it is computed TODAY, and what the rest of
   the program is told because of it. The rest of the program asks two
   questions only:

     may this question type be asked?   `guideGate`, a layer on the policy
                                        (core/state.js `effectivePolicy`)
     is this feature open?              `featureOpen`

   ---- the record (`S.guide`) ---------------------------------------------------

   null: no record. No guide, nothing held back — every pupil with progress
   from before the guide existed, every teacher and administrator. Otherwise

     { on, from, done, told, last, open }

     on     true: the guide is on. Written by `startGuide` when a new pupil's
            first run begins.
     from   the day it began, or null
     done   the question types MET, by step id (core/guide.js `stepId`):
              { "type:fill": { d: "2026-12-10", by: "sitting" } }
            `by` is how: "sitting" (a guided sitting played to the end),
            "today" (Ný tegund í dag) or "assignment" (a teacher's assignment
            asked it). There is no other way in.
     told   the teaching moments explained, by moment id (`momentId`):
              { "feature:xp": "2026-12-11" }
     last   the day of the last finished practice of any kind (see `away`)
     open   the day the pupil chose "Opna allt efni núna", or null
     pend   (optional) moments an event has asked for that wait to be shown
            (core/guide-queue.js), by moment id: the day of the event.
            A moment that has been explained is not pending, whatever
            stands here.
     trig   (optional) { k, n }: how many waiting moments have been shown
            in the sitting with the key `k` (core/guide-queue.js `budget`)

   Ids, never positions or counts: a sitting is never stored. Two devices
   that play the same sitting write the same ids, and the merge is a union
   (done stays done, on the earlier day), so nothing is counted twice.

   What a teacher or guardian decides is not the pupil's to save: it arrives
   with the server's ceiling, as `S.allowed.guide` (core/policy.js
   `sanitisePolicy` carries it):

     { back, front, open }
     back   the day the pupil was put back on the guide. It overrides an
            `open` of that day or earlier — the pupil's own or a teacher's;
            done steps stay done. The pupil's own option stays theirs: an
            `open` of a LATER day stands, until somebody puts them back again.
     front  skills moved to the front: each becomes the next guided sitting
            (`declarationsFor`).
     open   the day a teacher opened everything for the pupil (#285). It
            does what the pupil's own `open` does, and needs a record as
            that does: without one nothing is held back anyway.

   ---- where the pupil stands (`standing`) -----------------------------------------

   Worked out from the ids and the path as it is today, so a change of year,
   of switches, of the catalogue or of the order re-teaches nothing:

     - A sitting is BEHIND the pupil when all its types are met, when one of
       them was met in a sitting, or when it stands among the first c
       sittings, c being the number of sittings the pupil has taken part in.
       (So a sitting the app has since put in early is behind, and one the
       pupil did that has since moved late does not carry them past what
       lies between.) A sitting of a skill a teacher moved to the front is
       behind only once it is done.
     - The NEXT sitting is the first that is not behind. Its new types are
       those not met yet.
     - A type not met in a sitting that is behind would now have come
       earlier: it joins Ný tegund í dag (`late`).
     - A sitting with no types is done when its moments are explained.
     - The guided part is FINISHED when no sitting is next.

   Ný tegund í dag, after the guided part: types behind a door whose þyngd
   the pupil has reached, then the late ones, then the path's `rest`, one
   group of at most LIMITS.newTypesPerSitting a day.

   AWAY (the 14-day rule): LIMITS.daysAway days or more since the last day
   with practice of any kind — an answer anywhere in the program
   (`S.lastActive`, `S.days`), not only a sitting. Then the next sitting has
   nothing new and is not a step. A session finished today ends it; a
   question or two answered today does not.

   ---- the gate (`guideGate`) -------------------------------------------------------

   While the guide is on, a policy passed through the gate allows only met
   types, and of the skills that have types on the path only those with a
   met one. What starts a session
   for the guide passes the session's own new types as `also`. Not gated: an
   assignment and a live round (core/assignment.js and core/live.js make
   their own policies), and a duel.

   If nothing met can be asked (before the first sitting, or after a switch
   that turned every met type off), the next sitting's types are let
   through: the program is never empty.

   With everything opened (`open`, not overridden) the gate, the limits and
   `featureOpen` all step aside at once.

   Pure: no DOM, no clock, no random numbers. Mutates only the `S` handed to
   the functions that say so. Must not import core/state.js or core/merge.js
   (it has a slice: core/slices.js). */

import { DECLARATIONS, computePath, askable, stepId, momentId } from "./guide.js";
import { storedLevel } from "./difficulty.js";
import { firstMeeting } from "./examples.js";
import { maxOf } from "./mix.js";
import { isObj, dayStr, later, earlier } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Run} Run */
/** @typedef {import("../types").GuideRecord} GuideRecord */
/** @typedef {import("../types").GuideRun} GuideRun */
/** @typedef {import("./guide.js").Declarations} Declarations */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {import("./guide.js").Path} Path */
/** @typedef {import("./guide.js").Sitting} Sitting */
/** @typedef {"sitting"|"today"|"assignment"} Route */

/** How a type can be met, strongest first: a type met in a sitting on one
    device and through an assignment on another was met in a sitting. */
export const ROUTES = Object.freeze(["sitting", "today", "assignment"]);

const STEP = /^type:[A-Za-z0-9_]{1,40}$/;
const MOMENT = /^feature:[A-Za-z0-9_]{1,40}$/;
/** The most entries a record keeps: far above what the catalogue has. */
const MAX_DONE = 600, MAX_TOLD = 300, MAX_FRONT = 16, MAX_PEND = 40;

/** "type:fill" → "fill". @param {string} step */
export const typeOfStep = (step) => String(step).slice(5);

/** Whole days from a to b ("YYYY-MM-DD"). @param {string} a @param {string} b */
function daysApart(a, b) {
  const t = (/** @type {string} */ s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86400000);
}

/* ---------- the record: its shape ------------------------------------------------ */

/**
 * A saved record as it may be trusted, or null. Keeps every well-formed id,
 * also one this build does not know (another device may run a newer one:
 * done stays done). `limit`: no day after it (the server's tomorrow).
 * @param {any} raw @param {?string} [limit] @returns {?GuideRecord}
 */
export function cleanRecord(raw, limit = null) {
  if (!isObj(raw)) return null;
  const day = (/** @type {any} */ x) => {
    const d = dayStr(x);
    return d && limit && d > limit ? limit : d;
  };
  /** @type {GuideRecord} */
  const out = { on: raw.on === true, from: day(raw.from), done: {}, told: {}, last: day(raw.last), open: day(raw.open) };
  if (isObj(raw.pend)) {
    /** @type {Record<string, string>} */ const pend = {};
    let j = 0;
    for (const [id, v] of Object.entries(raw.pend)) {
      const d = day(v);
      if (!MOMENT.test(id) || !d || ++j > MAX_PEND) continue;
      pend[id] = d;
    }
    if (j) out.pend = pend;
  }
  if (isObj(raw.trig) && typeof raw.trig.k === "string" && raw.trig.k.length <= 120 && Number.isInteger(raw.trig.n)
    && raw.trig.n >= 0 && raw.trig.n < 100) out.trig = { k: raw.trig.k, n: raw.trig.n };
  let k = 0;
  for (const [id, v] of Object.entries(isObj(raw.done) ? raw.done : {})) {
    const d = isObj(v) ? day(v.d) : null;
    if (!STEP.test(id) || !d || !ROUTES.includes(v.by)) continue;
    if (++k > MAX_DONE) break;
    out.done[id] = { d, by: v.by };
  }
  k = 0;
  for (const [id, v] of Object.entries(isObj(raw.told) ? raw.told : {})) {
    const d = day(v);
    if (!MOMENT.test(id) || !d) continue;
    if (++k > MAX_TOLD) break;
    out.told[id] = d;
  }
  return out;
}

/**
 * Two devices' records as one: the union. Met on either is met — on the
 * earlier day, by the stronger route; explained on either is explained;
 * opened on either is opened; the later day of practice.
 * @param {any} local @param {any} remote @returns {?GuideRecord}
 */
export function mergeRecords(local, remote) {
  const L = cleanRecord(local), R = cleanRecord(remote);
  if (!L || !R) return L || R;
  /** @type {GuideRecord} */
  const out = { on: L.on || R.on, from: earlier(L.from, R.from), done: { ...R.done }, told: { ...R.told },
    last: later(L.last, R.last), open: later(L.open, R.open) };
  for (const [id, l] of Object.entries(L.done)) {
    const r = out.done[id];
    out.done[id] = !r ? l : { d: l.d < r.d ? l.d : r.d,
      by: ROUTES.indexOf(l.by) <= ROUTES.indexOf(r.by) ? l.by : r.by };
  }
  for (const [id, d] of Object.entries(L.told)) out.told[id] = !out.told[id] || d < out.told[id] ? d : out.told[id];
  /* Asked for on either device is asked for, on the earlier day; what has
     been explained is no longer waiting. */
  /** @type {Record<string, string>} */ const pend = {};
  for (const side of [R.pend || {}, L.pend || {}])
    for (const [id, d] of Object.entries(side)) if (!out.told[id]) pend[id] = !pend[id] || d < pend[id] ? d : pend[id];
  if (Object.keys(pend).length) out.pend = pend;
  /* The count of one sitting: the higher when both count the same one,
     else this device's own. */
  const lt = L.trig, rt = R.trig;
  const trig = lt && rt && lt.k === rt.k ? { k: lt.k, n: Math.max(lt.n, rt.n) } : lt || rt;
  if (trig) out.trig = { ...trig };
  return out;
}

/** `S.guide`, or null: no guide. @type {import("../types").Slice<?GuideRecord>} */
export const guideSlice = {
  key: "guide",
  blank: () => null,
  migrate: (raw) => cleanRecord(raw),
  /* A union needs no base: nothing is ever taken out of a record. */
  merge: (base, local, remote) => mergeRecords(local, remote),
  clean: (value, { limit }) => cleanRecord(value, limit),
  ownText: false,
};

/* ---------- the record: reading it ------------------------------------------------- */

/**
 * The record as the program reads it, with what the ceiling carries.
 * @param {?State} S
 * @returns {{ exists: boolean, on: boolean, opened: boolean, rec: ?GuideRecord,
 *             met: Set<string>, told: Set<string>, back: ?string, front: string[],
 *             openedBy: ?("pupil"|"teacher") }}
 *   exists  there is a record
 *   on      the guide holds things back now
 *   opened  everything was opened — by the pupil or by a teacher — and
 *           nobody has put the pupil back since
 *   openedBy  who did (the teacher, when both did); null when not opened
 *   met     the question types met (type ids)
 *   told    the moments explained (moment ids)
 */
export function guideOf(S) {
  const rec = S && isObj(S.guide) ? /** @type {GuideRecord} */ (S.guide) : null;
  const c = S && isObj(S.allowed) && isObj(/** @type {any} */ (S.allowed).guide) ? /** @type {any} */ (S.allowed).guide : {};
  const back = dayStr(c.back);
  const front = Array.isArray(c.front) ? c.front.filter((/** @type {any} */ x) => typeof x === "string").slice(0, MAX_FRONT) : [];
  if (!rec) return { exists: false, on: false, opened: false, rec: null, met: new Set(), told: new Set(), back, front, openedBy: null };
  /* An opening stands unless the pupil was put back on its day or later. */
  const stands = (/** @type {?string} */ d) => !!d && !(back && back >= d);
  const openedBy = stands(dayStr(c.open)) ? "teacher" : stands(dayStr(rec.open)) ? "pupil" : null;
  const opened = !!openedBy;
  return {
    exists: true, on: (rec.on === true || !!back) && !opened, opened, rec,
    met: new Set(Object.keys(isObj(rec.done) ? rec.done : {}).map(typeOfStep)),
    told: new Set(Object.keys(isObj(rec.told) ? rec.told : {})),
    back, front, openedBy,
  };
}

/** The question types met, or null when nothing is held back.
    @param {?State} S @returns {?Set<string>} */
export function metTypes(S) {
  const v = guideOf(S);
  return v.on ? v.met : null;
}

/**
 * Is this feature open? Yes without a record, with everything opened, and
 * once its moment has been explained. The guide's own welcome (`start`) is
 * always open; a feature that is not declared is nobody's to hold back.
 * @param {?State} S @param {string} featureId @param {Declarations} [d]
 */
export function featureOpen(S, featureId, d = DECLARATIONS) {
  const v = guideOf(S);
  if (!v.on) return true;
  const f = d.features.find((x) => x.id === featureId);
  if (!f || f.start) return true;
  return v.told.has(momentId(featureId, d.features));
}

/* ---------- the record: writing it ---------------------------------------------------
   Each changes `S.guide` and nothing else, and does nothing without a
   record (but `startGuide`, which makes one). */

/** @param {?State} S @returns {?GuideRecord} */
function recordOf(S) {
  if (!S || !isObj(S.guide)) return null;
  const r = /** @type {GuideRecord} */ (S.guide);
  if (!isObj(r.done)) r.done = {};
  if (!isObj(r.told)) r.told = {};
  return r;
}

/**
 * A new pupil's first run begins: the guide is on from here. True if this
 * made the record or switched it on.
 * @param {State} S @param {?string} [today]
 */
export function startGuide(S, today = null) {
  if (!S) return false;
  const r = recordOf(S);
  if (r) {
    if (r.on) return false;
    r.on = true;
    return true;
  }
  S.guide = { on: true, from: dayStr(today), done: {}, told: {}, last: null, open: null };
  return true;
}

/**
 * These question types are met. A type already met keeps its day; it takes
 * the stronger route. Returns the type ids that were new.
 * @param {State} S @param {readonly string[]} types @param {Route} by @param {string} today
 * @returns {string[]}
 */
export function markMet(S, types, by, today) {
  const r = recordOf(S), d = dayStr(today);
  if (!r || !d || !ROUTES.includes(by)) return [];
  const fresh = [];
  for (const t of types || []) {
    const id = stepId(t);
    if (!STEP.test(id)) continue;
    const was = r.done[id];
    if (!was) { r.done[id] = { d, by }; fresh.push(t); }
    else if (ROUTES.indexOf(by) < ROUTES.indexOf(was.by)) was.by = by;
  }
  return fresh;
}

/** A guided sitting was played to the end: its new types are met.
    @param {State} S @param {readonly string[]} types @param {string} today */
export const markSitting = (S, types, today) => markMet(S, types, "sitting", today);

/** A teacher's assignment asked these types: they are met.
    @param {State} S @param {readonly string[]} types @param {string} today */
export const markAssigned = (S, types, today) => markMet(S, types, "assignment", today);

/**
 * A teaching moment has been shown. `id`: a moment id ("feature:xp") or a
 * feature id ("xp", "lesefni" — the moment it is explained in). True if it
 * was new.
 * @param {State} S @param {string} id @param {string} today @param {Declarations} [d]
 */
export function markExplained(S, id, today, d = DECLARATIONS) {
  const r = recordOf(S), day = dayStr(today);
  if (!r || !day || typeof id !== "string") return false;
  const m = id.startsWith("feature:") ? id : momentId(id, d.features);
  if (!MOMENT.test(m) || r.told[m]) return false;
  r.told[m] = day;
  return true;
}

/* What the guide offers ONCE and is not a feature (the year after the first
   three skills, the pointers at the parts of a question): kept among the
   moments explained, under ids no feature can have ("feature:_year"), so
   that they merge across devices as everything else here does. */

/** The id an offer is kept under. @param {string} what  "year", "parts" */
export const offerId = (what) => `feature:_${what}`;

/** Has this been offered (on any device)? Always, without a record: a pupil
    with no guide is offered nothing of it.
    @param {?State} S @param {string} what */
export function wasOffered(S, what) {
  const v = guideOf(S);
  return !v.exists || v.told.has(offerId(what));
}

/** It has been offered: never again. True if that was new.
    @param {State} S @param {string} what @param {string} today */
export const noteOffered = (S, what, today) => markExplained(S, offerId(what), today);

/** "Opna allt efni núna": everything open at once, question types included.
    @param {State} S @param {string} today */
export function openEverything(S, today) {
  const r = recordOf(S), d = dayStr(today);
  if (!r || !d) return false;
  r.open = later(r.open, d);
  return true;
}

/** A practice of any kind was finished today (a duel, a drill, a live
    round: whatever does not end in `noteSession`).
    @param {State} S @param {string} today */
export function notePractice(S, today) {
  const r = recordOf(S), d = dayStr(today);
  if (r && d) r.last = later(r.last, d);
}

/* ---------- the path of one pupil ------------------------------------------------------ */

/**
 * The declarations with the skills a teacher moved to the front first.
 * @param {readonly string[]} front @param {Declarations} [d] @returns {Declarations}
 */
export function declarationsFor(front, d = DECLARATIONS) {
  const first = [...new Set(front || [])].map((s) => d.order.find((o) => o.skill === s)).filter(Boolean);
  if (!first.length) return d;
  return { ...d, order: [.../** @type {Declarations["order"]} */ (first), ...d.order.filter((o) => !first.includes(o))] };
}

/** @type {WeakMap<object, Map<string, Path>>} */
const PATHS = new WeakMap();
/** @type {WeakMap<object, { home: Map<string, string>, never: Set<string>, taught: Set<string> }>} */
const HOMES = new WeakMap();
/** @type {WeakMap<object, Map<string, import("../types").CatalogueEntry>>} */
const TYPES = new WeakMap();

/** @param {Declarations} d */
function typesOf(d) {
  let m = TYPES.get(d.catalogue);
  if (!m) TYPES.set(d.catalogue, (m = new Map(d.catalogue.map((t) => [t.id, t]))));
  return m;
}

/**
 * The pupil's path: core/guide.js `computePath` under `P` — the FULL policy,
 * ceiling and switches, never a gated one — with the skills moved to the
 * front. Kept from one call to the next while the policy answers the same;
 * the object is shared, so it is read and never changed.
 * @param {?State} S @param {GuidePolicy} P @param {Declarations} [d] @returns {Path}
 */
export function pathFor(S, P, d = DECLARATIONS) {
  const front = guideOf(S).front.filter((s) => d.skills.includes(s));
  const key = d.catalogue.map((t) => (askable(P, t) ? 1 : 0)).join("") + "|" +
    d.skills.map((s) => (P.skill(s) ? 1 : 0)).join("") + "|" + front.join(",");
  let kept = PATHS.get(d);
  if (!kept) PATHS.set(d, (kept = new Map()));
  let path = kept.get(key);
  if (!path) {
    if (kept.size >= 12) kept.clear();
    path = computePath(P, declarationsFor(front, d));
    kept.set(key, path);
  }
  return path;
}

/** The skill each type is taught with on this path (`home`), the skills
    that have a type on it (`taught`), and the types never asked in a
    session. @param {Path} path */
function homesOf(path) {
  let h = HOMES.get(path);
  if (h) return h;
  const home = new Map();
  for (const s of path.sittings) for (const t of s.types) home.set(t, s.skill);
  for (const g of path.rest) for (const t of g.types) home.set(t, g.skill);
  for (const w of path.waiting) home.set(w.type, w.skill);
  HOMES.set(path, (h = { home, never: new Set(path.never), taught: new Set(home.values()) }));
  return h;
}

/* ---------- where the pupil stands -------------------------------------------------------- */

/**
 * The last day with practice, as the 14-day rule counts it: today when a
 * session was finished today (the record's `last`); else the last day
 * BEFORE today on which anything was answered. Null: never.
 * @param {?State} S @param {?string} today
 */
export function lastPractice(S, today) {
  const rec = S && isObj(S.guide) ? /** @type {GuideRecord} */ (S.guide) : null;
  const last = rec ? dayStr(rec.last) : null;
  if (!today) return later(last, dayStr(S && S.lastActive));
  if (last && last >= today) return today;
  let best = last;
  const take = (/** @type {any} */ x) => { const d = dayStr(x); if (d && d < today && (!best || d > best)) best = d; };
  take(S && S.lastActive);
  for (const [k, v] of Object.entries(S && isObj(S.days) ? S.days : {})) if (isObj(v) && v.a > 0) take(k);
  return best;
}

/**
 * @typedef {object} Standing
 * @property {boolean} exists    there is a record
 * @property {boolean} on        the guide holds things back now
 * @property {boolean} opened    everything was opened
 * @property {?Path} path        the pupil's path today (null when the guide is not on)
 * @property {number} n          "Lota n af m": the next sitting's number; with a flokkur moved to
 *           the front, where the pupil stands on the path WITHOUT the move — never the next
 *           sitting's place on the reordered path; m when finished
 * @property {number} m          the sittings of the pupil's path; with a flokkur moved to the
 *           front, of the path without the move if that is longer (m never shrinks)
 * @property {Map<string, number>} no  the number the pupil reads on each sitting, by sitting
 *           id: those behind first, in the path's order, then the rest
 * @property {?{ sitting: Sitting, types: string[], steps: string[], before: ?string, after: ?string }} next
 *           the next guided sitting: its types NOT met yet (what is new in
 *           it) and its moments not explained yet; null when finished
 * @property {boolean} finished  the guided part is over (always, without a guide)
 * @property {boolean} away      the 14-day rule applies to the next sitting
 * @property {?string} last      the last day with practice (`lastPractice`)
 * @property {?Set<string>} met  the types met; null: nothing is held back
 * @property {?Set<string>} skills  the skills open; null: all
 * @property {Set<string>} features  the features open (ids)
 * @property {string[]} owed     moments whose place on the path has passed
 *           and that are not explained, oldest first
 * @property {string[]} late     types that would now have come earlier
 * @property {string[]} queue    everything still to arrive as Ný tegund í dag, in order
 * @property {?{ types: string[], steps: string[], skill: string, from: "door"|"late"|"rest" }} today
 *           the group of Ný tegund í dag due now, or null: the guided part
 *           is not over, nothing is left, or the day has had its share
 */

/**
 * Where the pupil stands on the path as it is today. See the head.
 * @param {?State} S
 * @param {GuidePolicy} P   the FULL policy (core/state.js `fullPolicy`)
 * @param {?string} [today] "YYYY-MM-DD"; without it nobody is away and the day has had no share
 * @param {Declarations} [d]
 * @returns {Standing}
 */
export function standing(S, P, today = null, d = DECLARATIONS) {
  const v = guideOf(S);
  const all = new Set(d.features.map((f) => f.id));
  if (!v.on) {
    return { exists: v.exists, on: false, opened: v.opened, path: null, n: 0, m: 0, next: null, finished: true,
      no: new Map(), away: false, last: lastPractice(S, today), met: null, skills: null, features: all, owed: [], late: [],
      queue: [], today: null };
  }
  const rec = /** @type {GuideRecord} */ (v.rec);
  const path = pathFor(S, P, d);
  const { home, taught } = homesOf(path);
  const L = d.limits;
  const isMet = (/** @type {string} */ t) => v.met.has(t);
  const inSitting = (/** @type {string} */ step) => !!rec.done[step] && rec.done[step].by === "sitting";
  const told = (/** @type {?string} */ m) => !m || v.told.has(m);
  const front = new Set(v.front);

  /* Which sittings are behind the pupil. */
  const touched = path.sittings.map((s) => s.steps.some(inSitting));
  const c = touched.filter(Boolean).length;
  /** @type {boolean[]} */ const behind = [];
  let ord = 0, reach = -1;
  path.sittings.forEach((s, i) => {
    if (!s.steps.length) { behind.push(false); return; }
    const complete = s.types.every(isMet);
    /* A skill moved to the front is not passed over: it is what comes next. */
    const moved = !!s.skill && front.has(s.skill) && !touched[i] && !complete;
    if (!moved) ord++;
    const b = complete || touched[i] || (!moved && ord <= c);
    behind.push(b);
    if (b) reach = i;
  });
  /* A sitting with no types: done when its moments are explained, and
     passed over when the pupil is already beyond it. */
  path.sittings.forEach((s, i) => {
    if (!s.steps.length) behind[i] = i < reach || (told(s.before) && told(s.after));
  });
  const at = behind.indexOf(false);
  const sitting = at >= 0 ? path.sittings[at] : null;
  const fresh = sitting ? sitting.types.filter((t) => !isMet(t)) : [];
  const next = sitting ? { sitting, types: fresh, steps: fresh.map(stepId),
    before: told(sitting.before) ? null : sitting.before, after: told(sitting.after) ? null : sitting.after } : null;

  /* What the pupil is owed from behind them. */
  const owed = path.start.filter((m) => !told(m));
  /** @type {string[]} */ const late = [];
  path.sittings.forEach((s, i) => {
    if (!behind[i]) return;
    for (const m of [s.before, s.after]) if (m && !told(m) && !owed.includes(m)) owed.push(m);
    for (const t of s.types) if (!isMet(t)) late.push(t);
  });

  /* Ný tegund í dag. */
  const doors = path.waiting.filter((w) => !isMet(w.type) && storedLevel(/** @type {State} */ (S), w.skill) >= w.thyngd)
    .map((w) => w.type);
  const rest = path.rest.map((g) => g.types.filter((t) => !isMet(t))).filter((g) => g.length);
  const queue = [...doors, ...late, ...rest.flat()];
  /** @type {Standing["today"]} */ let due = null;
  if (!next && queue.length) {
    const had = today ? Object.values(rec.done).filter((x) => x.by === "today" && x.d === today).length : L.newTypesPerSitting;
    const room = L.newTypesPerSitting - had;
    const from = doors.length ? "door" : late.length ? "late" : "rest";
    const pool = doors.length ? doors : late.length ? late : rest[0];
    if (room > 0) {
      /* One skill, and no more new answer layouts than a sitting may have. */
      const cat = typesOf(d);
      const layouts = new Set([...v.met].map((t) => cat.get(t)).filter(Boolean).map((t) => /** @type {any} */ (t).renderer));
      const skill = /** @type {string} */ (home.get(pool[0]));
      const types = [], novel = new Set();
      for (const t of pool) {
        if (types.length >= room) break;
        if (home.get(t) !== skill) break;
        const r = (cat.get(t) || { renderer: "" }).renderer;
        const isNew = !layouts.has(r) && !novel.has(r);
        if (isNew && novel.size >= L.newLayoutsPerSitting) break;
        if (isNew) novel.add(r);
        types.push(t);
      }
      due = { types, steps: types.map(stepId), skill, from };
    }
  }

  const last = lastPractice(S, today);
  /* A skill with no question type on the path (Námsorð) waits for nothing. */
  const skills = new Set(d.skills.filter((s) => !taught.has(s) && P.skill(s)));
  for (const t of v.met) { const h = home.get(t); if (h) skills.add(h); }
  /* The numbers the pupil reads. On the path as computed: the sitting's own.
     When a teacher has moved a flokkur to the front, its sittings are the
     path's first — and the types the pupil has met pack into other sittings
     than those they were played in. "Lota N" is then where the pupil stands
     on the path WITHOUT the move (the sittings done and one more: it does
     not jump when a teacher reorders, and goes up by one with each sitting),
     the sittings behind them count down from it, and the rest count up. */
  /** @type {Map<string, number>} */ const no = new Map();
  let n = sitting ? sitting.n : path.m, m = path.m;
  if (front.size) {
    const c0 = /** @type {any} */ (S && S.allowed && /** @type {any} */ (S.allowed).guide) || {};
    const plain = standing(/** @type {any} */ ({ ...S, allowed: { .../** @type {any} */ (S).allowed, guide: { ...c0, front: [] } } }), P, today, d);
    n = plain.finished || !sitting ? plain.m : plain.n;
    /* A sitting ahead whose types were all met some other way (an
       assignment asked them) is not a step taken: it keeps its place. */
    const taken = path.sittings.filter((s, i) => behind[i] && (touched[i] || !s.steps.length || i < at));
    const rest = path.sittings.filter((s) => !taken.includes(s));
    taken.forEach((s, i) => no.set(s.id, Math.max(1, n - taken.length + i)));
    rest.forEach((s, i) => no.set(s.id, n + i));
    /* M does not shrink because a teacher reordered the path. */
    m = Math.max(path.m, plain.m, n + rest.length - 1);
    if (!sitting) n = m;
  } else path.sittings.forEach((s) => no.set(s.id, s.n));
  return {
    exists: true, on: true, opened: false, path,
    n, m, no, next, finished: !next,
    away: !!next && !!today && !!last && v.met.size > 0 && daysApart(last, today) >= L.daysAway,
    last, met: v.met, skills,
    features: new Set(d.features.filter((f) => f.start || v.told.has(momentId(f.id, d.features))).map((f) => f.id)),
    owed, late, queue, today: due,
  };
}

/* ---------- the gate --------------------------------------------------------------------- */

/**
 * `P` with only what the pupil has met — the layer the guide adds to the
 * policy. `P` unchanged when the guide is not on.
 * @template {GuidePolicy} T
 * @param {T} P
 * @param {?State} S
 * @param {{ also?: readonly string[], full?: GuidePolicy, d?: Declarations }} [o]
 *   also  types let through besides: the new types of the session being
 *         asked (a sitting's, the day's)
 *   full  the policy the PATH is computed from, when `P` is another one
 *         (a session asked for by name opens the pupil's own switches for
 *         its types; the path stays the pupil's)
 * @returns {T}
 */
export function guideGate(P, S, { also = [], full = P, d = DECLARATIONS } = {}) {
  const v = guideOf(S);
  if (!v.on) return P;
  const path = pathFor(S, full, d);
  const { home, never, taught } = homesOf(path);
  const cat = typesOf(d);
  const open = new Set([...v.met, ...also]);
  const can = (/** @type {string} */ id) => { const t = cat.get(id); return !!t && askable(P, t); };
  /* Never empty: with nothing met that can be asked, what comes next. */
  if (![...open].some(can))
    for (const s of path.sittings) {
      s.types.forEach((t) => open.add(t));
      if (s.types.some(can)) break;
    }
  const skills = new Set();
  for (const t of open) { const h = home.get(t); if (h) skills.add(h); }
  /* A type never asked inside a session (the free-text meaning question)
     is never met either: it follows its skill. */
  for (const t of never) { const e = cat.get(t); if (e && skills.has(e.skill)) open.add(t); }
  /* A skill with no question type on the path (Námsorð) waits for nothing.
     `ungated`: the policy the gate was laid on, for whoever must say what
     is switched on at all and what only waits (core/skillmap.js `mapOf`). */
  return { ...P, ungated: full,
    skill: (/** @type {string} */ id) => (skills.has(id) || !taught.has(id)) && P.skill(id),
    type: (/** @type {string} */ id) => open.has(id) && P.type(id) };
}

/* ---------- a session and the guide --------------------------------------------------------- */

/**
 * The questions a session opens with for its new types: each asked
 * LIMITS.askNewEach times (askNewAlone when it is the only one), never more
 * than the mix rule lets one kind have, one type after the other.
 * @param {readonly string[]} types @param {number} n  the session's size
 * @param {Declarations["limits"]} [L] @returns {string[]}
 */
export function firstQuestions(types, n, L = DECLARATIONS.limits) {
  const each = types.length > 1 ? L.askNewEach : L.askNewAlone;
  return types.flatMap((t) => Array(Math.max(1, Math.min(each, maxOf(t, Number.isFinite(n) ? n : L.questionsPerSitting)))).fill(t));
}

/**
 * What a session may show that is new to the pupil, or null when there is
 * no limit: no guide, everything opened, an assignment (the teacher chose
 * it).
 *
 * "New" is what opens with a worked example (core/examples.js
 * `firstMeeting`): a type the pupil has not been shown, or a kind of it
 * with an example of its own (the kinds of or_myndun).
 *
 *   kindOf(task)  "type": the introduction of one of the session's own new
 *                 types; "kind": any other first meeting; null: nothing new
 *   admit(task)   may it be asked now? A "kind" only in a session with no
 *                 new type, and only LIMITS.newKindsPerSession of them.
 *   note(task, r) it is being shown: counted on the session record `r`
 *                 (`introduced`, `newKinds`)
 * @param {?State} S @param {?Run} r @param {Declarations["limits"]} [L]
 */
export function freshRule(S, r, L = DECLARATIONS.limits) {
  if (!r || r.assignment || !guideOf(S).on) return null;
  const types = (r.guide && !r.guide.away && r.guide.types) || [];
  /** @param {any} task @param {?Run} [now] @returns {?("type"|"kind")} */
  const kindOf = (task, now = r) => {
    if (!task || !firstMeeting(S, task)) return null;
    return types.includes(task.typeId) && !((now && now.introduced) || []).includes(task.typeId) ? "type" : "kind";
  };
  return {
    kindOf,
    /** @param {any} task */
    admit: (task) => kindOf(task) !== "kind" || (!types.length && (r.newKinds || 0) < L.newKindsPerSession),
    /** @param {any} task @param {Run} run  the record after this question */
    note(task, run) {
      const k = kindOf(task, run);
      if (k === "type") run.introduced = [...(run.introduced || []), task.typeId];
      else if (k === "kind") run.newKinds = (run.newKinds || 0) + 1;
    },
  };
}

/**
 * A session is over: what it means for the guide. Changes `S.guide`.
 *
 *   - an assignment: every type it asked is met (also when it was left early);
 *   - a guided sitting (`r.guide.kind` "sitting") played to the end: its new
 *     types are met — all of them, whatever the result. After a long break
 *     (`away`) it had nothing new and is not a step;
 *   - a session carrying Ný tegund í dag ("today") with at least
 *     LIMITS.answersToCount answers: those types are met;
 *   - any session with that many answers: today is a day with practice.
 *
 * Returns what happened, for the summary, or null without a record.
 * `missed`: new types the session never managed to ask (they are met all
 * the same, so that nobody is stuck on a type that cannot be built).
 * @param {State} S @param {?Run} r @param {string} today
 * @param {{ early?: boolean, limits?: Declarations["limits"] }} [o]
 * @returns {?{ kind: ?("sitting"|"today"|"assignment"), away: boolean, met: string[], missed: string[] }}
 */
export function noteSession(S, r, today, { early = false, limits = DECLARATIONS.limits } = {}) {
  const rec = recordOf(S);
  if (!rec || !r || !dayStr(today)) return null;
  const asked = [...new Set((r.items || []).map((it) => it.type).filter((t) => typeof t === "string"))];
  if (r.i >= limits.answersToCount) notePractice(S, today);
  if (r.assignment) return { kind: "assignment", away: false, met: markAssigned(S, asked, today), missed: [] };
  const g = r.guide;
  if (!g || !guideOf(S).on) return { kind: null, away: false, met: [], missed: [] };
  const missed = g.types.filter((t) => !asked.includes(t));
  if (g.kind === "sitting") {
    if (early || !(r.i >= r.n)) return { kind: null, away: false, met: [], missed: [] };
    /* Played to the end, so the day has practice however short it was. */
    notePractice(S, today);
    if (g.away) return { kind: "sitting", away: true, met: [], missed: [] };
    return { kind: "sitting", away: false, met: markSitting(S, g.types, today), missed };
  }
  if (!(r.i >= limits.answersToCount)) return { kind: null, away: false, met: [], missed: [] };
  return { kind: "today", away: false, met: markMet(S, g.types, "today", today), missed };
}
