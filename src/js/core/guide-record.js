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

     { back, front, open, free }
     back   the day the pupil was put back on the guide. It HOLDS until a
            teacher or guardian lifts it (the owner's D6): while it is set,
            an `open` in the pupil's own record opens nothing, whatever its
            day (a forged future one included); a teacher's `open` stands
            only when it is later (the server never keeps both). Done steps
            stay done.
     free   the day a teacher or guardian let the pupil choose again: the
            pupil's own `open` stands only from that day on, so that lifting
            a way back does not quietly reopen what the pupil had opened
            before it.
     front  skills moved to the front: their guided sittings still ahead
            come next, at the pupil's position (the road, below).
     open   the day a teacher opened everything for the pupil (#285). It
            does what the pupil's own `open` does, and needs a record as
            that does: without one nothing is held back anyway.

   ---- where the pupil stands (`standing`) -----------------------------------------

   Worked out from the ids and the path as it is today (core/guide.js, under
   the pupil's FULL policy), so that a change of year, of switches, of the
   catalogue, of the order or a teacher's move re-teaches nothing AND passes
   nothing over. There is no count anywhere: only what is met.

     - BEHIND. A sitting is behind the pupil exactly when every one of its
       types is met — in a sitting, through an assignment or as Ný tegund í
       dag. Nothing else puts a sitting behind: not its position, not a
       count of sittings played. (A sitting with no type, which only old
       declarations can make: when its moments are explained.) So whatever
       the order of the path, a sitting with a type not met is still AHEAD.
     - THE ROAD: the pupil's own order of the path's sittings. The sittings
       behind, in the path's order; then those ahead, in the path's order —
       except the flokkar a teacher moved to the front (`front`): their
       GUIDED sittings still ahead (those up to the one that `closes` the
       flokkur) stand first among those ahead, at the pupil's position, each
       as the path made it (its types, its pairing, its moments) — or, if
       it would bring the pupil more new answer layouts there than
       LIMITS.newLayoutsPerSitting (the path paired its types for where it
       stood), as soon after as it brings no more, at the latest at its own
       place. The rest keeps its order; nothing is recomputed. Moving another flokkur, or
       clearing the move, changes only which sittings stand first, so
       nothing is ever passed over. A flokkur whose guided sittings are all
       behind is not moved, and the path's first sitting (it has one type)
       is never displaced: a move takes effect once it is done.
     - NEXT: the first sitting of the road that is ahead. Its new types are
       those of it not met yet (half met through an assignment: the other
       half).
     - NUMBERS. The road is numbered in order, so "Kynningaráfangi N af M" is
         N = done + 1        done: the sittings behind on the road, plus the
                             sittings the pupil did that the path no longer
                             has (`gone`: their flokkur or their types were
                             switched off, or the year changed — counted on
                             the path widened by what the pupil has met);
         M = done + ahead.
       Finishing a sitting adds one to N and leaves M as it was. M depends on
       the policy (year, ceiling, switches) and the declarations only: a
       teacher's move, an assignment or the order of playing never changes
       it; a change of year or switches may (and N is then recounted on the
       new path, the sittings gone included). An assignment that meets every
       type of a sitting ahead finishes that sitting: N moves on by one. The
       last sitting reads "Kynningaráfangi M af M"; after it n = m. `no`, `path` (whose
       sittings carry these numbers as `n`) and core/guide-map.js all read
       the same numbers.
     - LATE: none. A type on a guided sitting is taught in it, wherever that
       sitting now stands: a type ranked into the guided part behind the
       pupil, a flokkur switched back on, a year changed — the sitting comes
       next, as a normal sitting with its worked examples, its Lesefni offer
       and its placement. A type that has left the guided part altogether
       (its flokkur's `guided` count shrank) is in the path's `rest` and
       comes as Ný tegund í dag in its place there, like any other. Nothing
       is "late", and the standing has no such list. (This departs on purpose
       from spec #278 §7, "what would have come earlier joins Ný tegund í
       dag": the review of 10 Dec found that it skipped core types. Recorded
       in docs/adr/0009.)
     - OWED: the moments not explained of the start, of the sittings behind,
       and — once every sitting is behind — of the path's `tail`, in the
       road's order; but only those whose needs are met as the pupil stands
       now (`needsMetFor`, the same rules as core/guide-queue.js). The next
       sitting's own moments are held to the same: `next.before` as the
       pupil stands now, `next.after` as they will stand after it. A moment
       that fails waits, owed, until its needs are met. So "Lota dagsins only
       when three flokkar are done" holds in any order of the road.
     - The guided part is FINISHED when no sitting is ahead and the tail is
       explained.

   Ný tegund í dag, after the guided part: ONE GROUP A SESSION. Each
   finished session that can carry it (core/run.js `withGuide`: Lota
   dagsins, Blandað, or a session on the group's own flokkur, played to
   LIMITS.answersToCount answers) brings the group due when it began, and
   the next session may bring the next one — the same day or any other:
   there is no share a day (the owner, 11 Dec 2026; it was one group a
   day). The types behind a door whose þyngd the pupil has reached come
   first (as many as a sitting may bring: one skill,
   LIMITS.newTypesPerSitting, one new answer layout); otherwise what remains
   of the path's next `rest` group — so a session is exactly a row of
   docs/GUIDE.md. A group is never topped up from the next (that split the
   pairs the path keeps together, and could bring two new answer layouts
   in one session).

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

   Never empty. If nothing met can be asked:
     - before the first sitting (nothing met at all), the first sitting's
       types are let through, so that the home screen has something;
     - after that (a switch turned every met type off), only the next
       sitting's flokkur is open, so that the home screen and its sitting
       stay — but none of its types: free practice (the flokkur, Blandað,
       Lota dagsins) has nothing to ask and ends at once, and never meets a
       type outside a sitting. The sitting itself asks them (`also`).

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
/** @typedef {import("../types").Policy} Policy */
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
  const back = dayStr(c.back), free = dayStr(c.free);
  const front = Array.isArray(c.front) ? c.front.filter((/** @type {any} */ x) => typeof x === "string").slice(0, MAX_FRONT) : [];
  if (!rec) return { exists: false, on: false, opened: false, rec: null, met: new Set(), told: new Set(), back, front, openedBy: null };
  /* A teacher's opening stands unless the pupil was put back on its day or
     later; the pupil's own never while they are put back, and only from the
     day they were let choose again. */
  const teacherOpen = dayStr(c.open), pupilOpen = dayStr(rec.open);
  const openedBy = teacherOpen && !(back && back >= teacherOpen) ? "teacher"
    : pupilOpen && !back && !(free && pupilOpen < free) ? "pupil" : null;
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
 * The declarations with these skills first in the order. NOT how a teacher's
 * move is applied any more (`standing` moves the flokkur's sittings onto the
 * pupil's road and recomputes nothing: see the head); kept for whoever wants
 * to see a path computed with a flokkur first.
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
 * The path of the pupil's policy: core/guide.js `computePath` under `P` —
 * the FULL policy, ceiling and switches, never a gated one. A teacher's move
 * is not in it (it is in the pupil's road, `standing().path`). Kept from one
 * call to the next while the policy answers the same; the object is shared,
 * so it is read and never changed. (`S` is not read; it stays in the
 * signature for the callers.)
 * @param {?State} _S @param {GuidePolicy} P @param {Declarations} [d] @returns {Path}
 */
export function pathFor(_S, P, d = DECLARATIONS) {
  const key = d.catalogue.map((t) => (askable(P, t) ? 1 : 0)).join("") + "|" +
    d.skills.map((s) => (P.skill(s) ? 1 : 0)).join("");
  let kept = PATHS.get(d);
  if (!kept) PATHS.set(d, (kept = new Map()));
  let path = kept.get(key);
  if (!path) {
    if (kept.size >= 12) kept.clear();
    path = computePath(P, d);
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

/**
 * Are the needs of a feature met for a pupil standing so? The needs are
 * those of the feature its moment is led by (a feature explained `with`
 * another has that one's). One rule for every moment, wherever it comes
 * from: a sitting's own, one owed, one an event asked for
 * (core/guide-queue.js `needsMet` reads it from a standing).
 *
 *   path      the pupil's road (its sittings, `skills`, `closes`)
 *   met       the types met
 *   skills    the skills open
 *   features  the features explained (ids)
 *   over      no sitting is ahead: what the guided part waits for (skills,
 *             skills done, types met) is no longer waited for
 * @param {{ path: Path, met: Set<string>, skills: Set<string>, features: Set<string>, over: boolean }} ctx
 * @param {string} featureId  a feature id, or a moment id ("feature:xp")
 * @param {Declarations} [d]
 */
export function needsMetFor(ctx, featureId, d = DECLARATIONS) {
  const id = String(featureId).replace(/^feature:/, "");
  const lead = d.features.find((f) => `feature:${f.id}` === momentId(id, d.features));
  if (!lead) return true;
  const { path, met, skills, features } = ctx;
  const declared = new Set(d.features.map((f) => f.id));
  const inPlay = new Set(path.sittings.map((s) => s.skill).filter(Boolean));
  /* The skills whose guided sittings are all behind the pupil. */
  const doneSkills = () => {
    let k = 0;
    for (const sk of path.skills) {
      const mine = path.sittings.filter((s) => s.skill === sk.id);
      if (!mine.length) continue;
      const close = mine.findIndex((s) => s.closes);
      const guided = close >= 0 ? mine.slice(0, close + 1) : mine;
      if (guided.every((s) => s.types.every((t) => met.has(t)))) k++;
    }
    return k;
  };
  for (const need of lead.needs || []) {
    const m = /^([A-Za-z]+):(.+)$/.exec(String(need));
    if (!m) continue;
    const [, kind, what] = m;
    const n = Number(what);
    if (kind === "feature") { if (declared.has(what) && !features.has(what)) return false; }
    else if (ctx.over) continue;
    else if (kind === "skill") { if (inPlay.has(what) && !skills.has(what)) return false; }
    else if (kind === "skillsDone") { if (doneSkills() < n) return false; }
    else if (kind === "skillsOpen") { if (skills.size < n) return false; }
    else if (kind === "typesMet") { if (met.size < n) return false; }
  }
  return true;
}

/**
 * The pupil's road: the path's sittings in the pupil's order (see the head).
 * @param {ReturnType<typeof guideOf>} v
 * @param {Path} base  the path of the pupil's policy (`pathFor`)
 * @param {Declarations} d
 * @returns {{ behind: Sitting[], ahead: Sitting[] }}
 */
function roadOf(v, base, d) {
  const told = (/** @type {?string} */ m) => !m || v.told.has(m);
  const isBehind = (/** @type {Sitting} */ s) =>
    s.types.length ? s.types.every((t) => v.met.has(t)) : told(s.before) && told(s.after);
  const behind = base.sittings.filter(isBehind);
  let ahead = base.sittings.filter((s) => !isBehind(s));
  const front = v.front.filter((s) => d.skills.includes(s));
  if (front.length && ahead.length) {
    /* The path's first sitting is never displaced. */
    const keep = ahead[0] === base.sittings[0] ? [ahead[0]] : [];
    const rest = ahead.slice(keep.length);
    /** @type {Sitting[]} */ const moved = [];
    for (const f of front) {
      const close = base.sittings.findIndex((s) => s.skill === f && s.closes);
      const upTo = close >= 0 ? close : base.sittings.length - 1;
      for (const s of rest) if (s.skill === f && base.sittings.indexOf(s) <= upTo && !moved.includes(s)) moved.push(s);
    }
    if (moved.length) {
      /* Each at the pupil's position — unless it would bring more new answer
         layouts there than a sitting may (the path paired its types for where
         it stood): then as soon after as it brings no more, and at the latest
         at its own place. */
      const cat = typesOf(d);
      const layout = (/** @type {string} */ t) => (cat.get(t) || { renderer: "" }).renderer;
      const known = new Set([...v.met].map(layout));
      const idx = (/** @type {Sitting} */ s) => base.sittings.indexOf(s);
      const road = [...keep, ...rest.filter((s) => !moved.includes(s))];
      let from = keep.length;
      for (const s of moved) {
        let at = from;
        for (; at < road.length && idx(road[at]) < idx(s); at++) {
          const seen = new Set([...known, ...road.slice(0, at).flatMap((x) => x.types.map(layout))]);
          const fresh = new Set(s.types.filter((t) => !v.met.has(t)).map(layout).filter((r) => !seen.has(r)));
          if (fresh.size <= d.limits.newLayoutsPerSitting) break;
        }
        road.splice(at, 0, s);
        from = at + 1;
      }
      ahead = road;
    }
  }
  return { behind, ahead };
}

/**
 * The sittings the pupil did that the path no longer has: their flokkur or
 * their types were switched off, or the year changed. Counted on the path
 * widened by what the pupil has met (every met type and its skill allowed):
 * a sitting of it all of whose types are met and none of which is on a
 * sitting of `base`. 0 when every met type can still be asked.
 * @param {?State} S @param {GuidePolicy} P @param {Set<string>} met @param {Path} base @param {Declarations} d
 */
function goneOf(S, P, met, base, d) {
  const cat = typesOf(d);
  const off = [...met].map((t) => cat.get(t)).filter((t) => t && t.weightInRun !== 0 && !askable(P, t));
  if (!off.length) return 0;
  const skills = new Set(off.flatMap((t) => /** @type {any} */ (t).anyOf || [/** @type {any} */ (t).skill]));
  /** @type {GuidePolicy} */
  const W = { ...P, grader: () => true,
    skill: (s) => P.skill(s) || skills.has(s),
    type: (id) => met.has(id) || (!!cat.get(id) && askable(P, /** @type {any} */ (cat.get(id)))) };
  const wide = pathFor(S, W, d);
  const onBase = new Set(base.sittings.flatMap((s) => s.types));
  return wide.sittings.filter((s) => s.types.length && s.types.every((t) => met.has(t)) && !s.types.some((t) => onBase.has(t))).length;
}

/**
 * The road as a Path: the sittings in the pupil's order, numbered as the
 * pupil reads them (from `gone` + 1), and every number in the path
 * (moments, `typeAt`, `featureAt`, `skills`) to match. The path itself when
 * nothing has changed place.
 * @param {Path} base @param {Sitting[]} list @param {number} gone @returns {Path}
 */
function asPath(base, list, gone) {
  if (!gone && list.every((s, i) => s === base.sittings[i])) return base;
  /** @type {Map<number, number>} */ const nOf = new Map(list.map((s, i) => [s.n, gone + i + 1]));
  const re = (/** @type {?number} */ n) => (typeof n === "number" && n > 0 && nOf.has(n) ? /** @type {number} */ (nOf.get(n)) : n);
  const sittings = list.map((s, i) => ({ ...s, n: gone + i + 1 }));
  const moments = base.moments.map((x) => (typeof x.sitting === "number" && x.sitting > 0 ? { ...x, sitting: re(x.sitting) } : x));
  const when = (/** @type {import("./guide.js").Moment} */ x) => (x.sitting === null ? Infinity : x.sitting + (x.beat === "after" ? 0.5 : 0));
  moments.sort((a, b) => (when(a) === when(b) ? 0 : when(a) < when(b) ? -1 : 1));
  /** @type {Path["typeAt"]} */ const typeAt = {};
  for (const [id, at] of Object.entries(base.typeAt))
    typeAt[id] = at.where === "sitting" ? { where: "sitting", n: /** @type {number} */ (re(at.n)) } : at;
  /** @type {Path["featureAt"]} */ const featureAt = {};
  for (const [id, n] of Object.entries(base.featureAt)) featureAt[id] = re(n);
  return { ...base, sittings, m: sittings.length, moments, typeAt, featureAt,
    skills: base.skills.map((x) => ({ id: x.id, sitting: re(x.sitting), done: re(x.done) })) };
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
 * @property {?Path} path        the pupil's ROAD (see the head): the path of their policy with
 *           its sittings in the pupil's order and numbered as the pupil reads them — the very
 *           object `pathFor` returns when nothing has changed place; null when the guide is not on
 * @property {number} n          "Kynningaráfangi n af m": done + 1 for the next sitting; m when none is ahead
 * @property {number} m          done + ahead
 * @property {number} gone       sittings the pupil did that the path no longer has (in `n` and `m`)
 * @property {Map<string, number>} no  the number the pupil reads on each sitting, by sitting
 *           id (the same as each sitting's `n` on `path`)
 * @property {?{ sitting: Sitting, types: string[], steps: string[], before: ?string, after: ?string }} next
 *           the next guided sitting: its types NOT met yet (what is new in
 *           it) and its moments not explained yet whose needs are met; null when none is ahead
 * @property {boolean} finished  the guided part is over (always, without a guide)
 * @property {boolean} away      the 14-day rule applies to the next sitting
 * @property {?string} last      the last day with practice (`lastPractice`)
 * @property {?Set<string>} met  the types met; null: nothing is held back
 * @property {?Set<string>} skills  the skills open; null: all
 * @property {Set<string>} features  the features open (ids)
 * @property {string[]} owed     moments whose place on the road has passed, not explained,
 *           whose needs are met now; oldest first
 * @property {string[]} queue    everything still to arrive as Ný tegund í dag, in order
 * @property {?{ types: string[], steps: string[], skill: string, from: "door"|"rest" }} today
 *           the group of Ný tegund í dag the next session that can carry it
 *           brings, or null: the guided part is not over, or nothing is left
 */

/**
 * Where the pupil stands on the path as it is today. See the head.
 * @param {?State} S
 * @param {GuidePolicy} P   the FULL policy (core/state.js `fullPolicy`)
 * @param {?string} [today] "YYYY-MM-DD"; without it nobody is away
 * @param {Declarations} [d]
 * @returns {Standing}
 */
export function standing(S, P, today = null, d = DECLARATIONS) {
  const v = guideOf(S);
  const all = new Set(d.features.map((f) => f.id));
  if (!v.on) {
    return { exists: v.exists, on: false, opened: v.opened, path: null, n: 0, m: 0, gone: 0, next: null, finished: true,
      no: new Map(), away: false, last: lastPractice(S, today), met: null, skills: null, features: all, owed: [],
      queue: [], today: null };
  }
  const base = pathFor(S, P, d);
  const { home, taught } = homesOf(base);
  const L = d.limits;
  const isMet = (/** @type {string} */ t) => v.met.has(t);
  const told = (/** @type {?string} */ m) => !m || v.told.has(m);

  /* The road, and the numbers on it. */
  const { behind, ahead } = roadOf(v, base, d);
  const gone = goneOf(S, P, v.met, base, d);
  const path = asPath(base, [...behind, ...ahead], gone);
  const done = gone + behind.length, m = done + ahead.length;
  const sitting = ahead.length ? path.sittings[behind.length] : null;

  /* What is open, and the needs of a moment read against it. */
  const skills = new Set(d.skills.filter((s) => !taught.has(s) && P.skill(s)));
  for (const t of v.met) { const h = home.get(t); if (h) skills.add(h); }
  const features = new Set(d.features.filter((f) => f.start || v.told.has(momentId(f.id, d.features))).map((f) => f.id));
  const now = { path, met: v.met, skills, features, over: !sitting };
  const fits = (/** @type {?string} */ m, ctx = now) => !!m && !told(m) && needsMetFor(ctx, m, d);
  const featuresOf = (/** @type {?string} */ m) => {
    const x = m ? path.moments.find((y) => y.id === m) : null;
    return x ? x.features : m ? [m.replace(/^feature:/, "")] : [];
  };

  /* The next sitting: its new types, and its moments if their needs are met —
     the one after it as the pupil will stand once it is played. */
  /** @type {Standing["next"]} */ let next = null;
  if (sitting) {
    const fresh = sitting.types.filter((t) => !isMet(t));
    /* (A sitting with no type is nothing but its moments: they are shown.) */
    const plain = !sitting.types.length;
    const before = !told(sitting.before) && (plain || fits(sitting.before)) ? sitting.before : null;
    const then = { path, met: new Set([...v.met, ...sitting.types]),
      skills: new Set([...skills, .../** @type {string[]} */ (sitting.types.map((t) => home.get(t)).filter(Boolean))]),
      features: new Set([...features, ...featuresOf(before)]), over: ahead.length === 1 };
    const after = !told(sitting.after) && (plain || fits(sitting.after, then)) ? sitting.after : null;
    next = { sitting, types: fresh, steps: fresh.map(stepId), before, after };
  }

  /* What the pupil is owed from behind them, oldest first. */
  /** @type {string[]} */ const owed = [];
  const owe = (/** @type {?string} */ m) => { if (m && !owed.includes(m) && fits(m)) owed.push(m); };
  base.start.forEach(owe);
  for (const s of path.sittings.slice(0, behind.length)) { owe(s.before); owe(s.after); }
  const tail = base.tail || [];
  if (!sitting) tail.forEach(owe);
  const finished = !sitting && tail.every(told);

  /* Ný tegund í dag. */
  const doors = path.waiting.filter((w) => !isMet(w.type) && storedLevel(/** @type {State} */ (S), w.skill) >= w.thyngd)
    .map((w) => w.type);
  const rest = path.rest.map((g) => g.types.filter((t) => !isMet(t))).filter((g) => g.length);
  const queue = [...doors, ...rest.flat()];
  /** @type {Standing["today"]} */ let due = null;
  if (finished && queue.length) {
    const from = doors.length ? "door" : "rest";
    const pool = doors.length ? doors : rest[0];
    /* One skill, no more types and no more new answer layouts than a sitting may have. */
    const cat = typesOf(d);
    const layouts = new Set([...v.met].map((t) => cat.get(t)).filter(Boolean).map((t) => /** @type {any} */ (t).renderer));
    const skill = /** @type {string} */ (home.get(pool[0]));
    const types = [], novel = new Set();
    for (const t of pool) {
      if (types.length >= L.newTypesPerSitting) break;
      if (home.get(t) !== skill) break;
      const r = (cat.get(t) || { renderer: "" }).renderer;
      const isNew = !layouts.has(r) && !novel.has(r);
      if (isNew && novel.size >= L.newLayoutsPerSitting) break;
      if (isNew) novel.add(r);
      types.push(t);
    }
    due = { types, steps: types.map(stepId), skill, from };
  }

  const last = lastPractice(S, today);
  return {
    exists: true, on: true, opened: false, path,
    n: sitting ? done + 1 : m, m, gone, no: new Map(path.sittings.map((s) => [s.id, s.n])), next, finished,
    away: !!next && !!today && !!last && v.met.size > 0 && daysApart(last, today) >= L.daysAway,
    last, met: v.met, skills, features, owed, queue, today: due,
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
  /* Never empty: with nothing met that can be asked, what comes next — its
     types before the first sitting, its flokkur alone after that. */
  const skills = new Set();
  if (![...open].some(can)) {
    const next = roadOf(v, path, d).ahead.find((s) => s.types.some(can));
    if (next && !v.met.size) next.types.forEach((t) => open.add(t));
    else if (next && next.skill) skills.add(next.skill);
  }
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
 * Ný tegund í dag: the guide's part of a session that can carry the next
 * group of new question types, or null when there is none — no guide, the
 * guided part not over yet, or nothing left to bring. `skill`: the group's
 * own skill, for the caller to tell whether this session is about it
 * (core/run.js `withGuide`). The new types are asked first
 * (`firstQuestions`).
 * @param {State} S @param {Policy} P  the pupil's FULL policy (core/state.js `fullPolicy`)
 * @param {number} n  the session's size @param {string} today
 * @param {Declarations} [d] @returns {?GuideRun}
 */
export function todayGuide(S, P, n, today, d = DECLARATIONS) {
  const due = standing(S, P, today, d).today;
  if (!due) return null;
  return /** @type {GuideRun} */ ({ kind: "today", types: due.types.slice(), first: firstQuestions(due.types, n, d.limits), skill: due.skill });
}

/**
 * The next guided sitting's part of its session ("Kynningaráfangi n af m"), or null
 * when there is no sitting to do: its new types and the questions that open
 * with them, its place on the path, the skill it places, the page it offers
 * and the moment after it. After a long break (`away`) it brings nothing new.
 * `size`: the sitting's length, of which `guide.first` are the opening
 * questions (core/today.js `planSitting` plans the rest).
 * @param {State} S @param {Policy} P  the pupil's FULL policy
 * @param {string} today @param {{ n?: number, d?: Declarations }} [o]
 * @returns {?{ size: number, guide: GuideRun }}
 */
export function sittingGuide(S, P, today, { n = undefined, d = DECLARATIONS } = {}) {
  const st = standing(S, P, today, d);
  if (!st.on || !st.next) return null;
  const size = Math.max(1, Math.floor(n || d.limits.questionsPerSitting));
  const types = st.away ? [] : st.next.types.slice();
  const first = firstQuestions(types, size, d.limits).slice(0, size);
  const s = st.next.sitting;
  return { size, guide: /** @type {GuideRun} */ ({ kind: "sitting", types, first, away: st.away, id: s.id, n: st.n, m: st.m,
    skill: s.skill,
    /* The skill's first sitting places it (core/placement.js): only when
       the sitting is a step, and it still has something of the skill to ask. */
    place: !st.away && s.opens && s.skill && types.length ? s.skill : null,
    read: s.read || null,
    /* The moment shown after the summary, where the result landed. */
    after: st.away ? null : st.next.after }) };
}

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
 *                 (`introduced`, `newKinds`); `introducing` is the type
 *                 this very question introduces, or null (see `newTodayLeft`)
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
      run.introducing = k === "type" ? task.typeId : null;
      if (k === "type") run.introduced = [...(run.introduced || []), task.typeId];
      else if (k === "kind") run.newKinds = (run.newKinds || 0) + 1;
    },
  };
}

/**
 * The new types a session carrying Ný tegund í dag still names in its line
 * over the question (ui/session.js): those not introduced yet, AND the one
 * the question on the screen is introducing. A type is counted as introduced
 * when its first question is built, before it is drawn; without the second
 * half the line named only the types still to come — never the one whose
 * worked example was right under it — and a session with ONE new type (year
 * 10's first, "Sterkt eða veikt nafnorð") never said it at all.
 * @param {?Run} run @returns {string[]}
 */
export function newTodayLeft(run) {
  const g = run && run.guide;
  if (!g || g.kind !== "today") return [];
  const had = run.introduced || [];
  return g.types.filter((t) => !had.includes(t) || t === run.introducing);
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
