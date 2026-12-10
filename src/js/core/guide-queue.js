// @ts-check
/* Námsleiðin: the ONE queue of teaching moments, and the rules of when one
   may be shown (spec #278 §4).

   A feature is explained when its event first happens, or at its place on
   the path if it has not happened by then (core/features.js `event`). The
   places are the path's (core/guide.js); this module is the other half: what
   an event means for a pupil standing where they stand.

   ---- the rules -------------------------------------------------------------

     - An event for a feature that is explained already means nothing.
     - An event for a feature whose needs are NOT met (a badge won before the
       tabs have been shown) is SILENT: the thing works underneath — the
       badge is won and kept — and the feature waits for its place on the
       path, or for the event to happen again once its needs are met.
     - Otherwise the moment is ASKED FOR. How it is then shown is the
       feature's own (`HOW` below):
         "rest"   it joins the queue (`S.guide.pend`, saved, merged across
                  devices) and is shown when the app is at rest;
         "place"  it is explained right where its element is, after the
                  answer and under the verdict — never during a question —
                  if this sitting still has room for one; if not, it stays
                  silent this time (its offer is not made) and comes again;
         "now"    a teacher started it and the class is waiting: it is
                  explained as soon as no question is open, and counts
                  against no limit.
     - Nothing is shown during a question or while another moment shows (the
       player, ui/guide.js, shows one thing at a time; `restful` below says
       when the app is at rest).
     - At most LIMITS.momentsPerSitting moments in one sitting: the one the
       path scheduled there, and LIMITS.momentsPerSitting −
       LIMITS.scheduledPerSitting that waited or were asked for. The rest
       wait for the next sitting, oldest first.

   A SITTING, for the count, is the stretch in which one guided sitting is
   next: from the end of the one before to the end of this one. After the
   guided part it is a day. The count is `S.guide.trig` = { k, n }: the key
   of the stretch and how many have been shown in it. The key is made of the
   next sitting's id, which may change when the path does; then the count
   starts again, and that is all that happens.

   WHAT WAITS (`waiting`): the moments whose place on the path has passed
   unshown (core/guide-record.js `standing().owed`), then the moments asked
   for by an event, by the day of the event, oldest first. Both are worked
   out from the record, so the queue survives a reload and another device.

   Pure: no DOM, no clock, no random numbers. Mutates only the `S` handed to
   `fire` and `noteShown`. */

import { DECLARATIONS, momentId } from "./guide.js";
import { standing, guideOf, markExplained } from "./guide-record.js";
import { isObj, dayStr } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").GuideRecord} GuideRecord */
/** @typedef {import("./guide.js").Declarations} Declarations */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {import("./guide-record.js").Standing} Standing */

/**
 * How a moment that an event asked for is shown, by feature. A feature with
 * an event that is not here is shown at rest.
 *   rest   in the queue, at rest
 *   place  where its element is, under the verdict that brought it
 *   now    at once (a teacher started it), outside the count
 * @type {Readonly<Record<string, "rest"|"place"|"now">>}
 */
export const HOW = Object.freeze({
  merki: "rest",
  villurnar_minar: "rest",
  einvigi: "rest",
  lidaeinvigi: "rest",
  bjorgun: "rest",
  annad_taekifaeri: "place",
  thrjar_i_rod: "place",
  erfid_ord: "place",
  lifandi_umferd: "now",
});

/** The feature an event belongs to, or null.
    @param {string} event @param {Declarations} [d] */
export function featureOfEvent(event, d = DECLARATIONS) {
  const f = d.features.find((x) => x.event === event);
  return f ? f.id : null;
}

/** Every event a feature declares. @param {Declarations} [d] @returns {string[]} */
export const EVENTS = (d = DECLARATIONS) => d.features.filter((f) => f.event).map((f) => /** @type {string} */ (f.event));

/**
 * Are the needs of this feature met for the pupil as they stand? The needs
 * are those of the feature its moment is led by (a feature explained `with`
 * another has that one's). Always, when the guide is not on.
 * @param {Standing} st @param {string} featureId @param {Declarations} [d]
 */
export function needsMet(st, featureId, d = DECLARATIONS) {
  if (!st.on || !st.path || !st.met || !st.skills) return true;
  const lead = d.features.find((f) => `feature:${f.id}` === momentId(featureId, d.features));
  if (!lead) return true;
  const path = st.path, met = st.met, skills = st.skills;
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
    if (kind === "feature") { if (declared.has(what) && !st.features.has(what)) return false; }
    else if (st.finished) continue;
    else if (kind === "skill") { if (inPlay.has(what) && !skills.has(what)) return false; }
    else if (kind === "skillsDone") { if (doneSkills() < n) return false; }
    else if (kind === "skillsOpen") { if (skills.size < n) return false; }
    else if (kind === "typesMet") { if (met.size < n) return false; }
  }
  return true;
}

/** The key of the stretch the count belongs to. @param {Standing} st @param {?string} today */
export const sittingKey = (st, today) => (st.next ? `s:${st.next.sitting.id}` : `d:${today || ""}`);

/**
 * How many waiting moments this sitting may still show.
 * @param {?State} S @param {Standing} st @param {?string} today @param {Declarations} [d]
 */
export function budget(S, st, today, d = DECLARATIONS) {
  if (!st.on) return 0;
  const room = Math.max(0, d.limits.momentsPerSitting - d.limits.scheduledPerSitting);
  const rec = S && isObj(S.guide) ? /** @type {GuideRecord} */ (S.guide) : null;
  const t = rec && rec.trig;
  return t && t.k === sittingKey(st, today) ? Math.max(0, room - t.n) : room;
}

/**
 * The moments that wait to be shown at rest, oldest first: those whose
 * place on the path has passed, then those an event asked for whose needs
 * are met. Not the welcome's (`start`): the first run shows them.
 * @param {?State} S @param {Standing} st @param {Declarations} [d] @returns {string[]}
 */
export function waiting(S, st, d = DECLARATIONS) {
  if (!st.on || !st.path) return [];
  const v = guideOf(S);
  const start = new Set(st.path.start);
  const out = st.owed.filter((m) => !start.has(m));
  const pend = (v.rec && v.rec.pend) || {};
  const asked = Object.entries(pend)
    .filter(([id]) => !v.told.has(id) && !out.includes(id) && needsMet(st, id.replace(/^feature:/, ""), d))
    .sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)).map(([id]) => id);
  return [...out, ...asked];
}

/**
 * The moment to show now that the app is at rest, or null: the oldest that
 * waits, if this sitting has room for it.
 * @param {?State} S @param {GuidePolicy} P  the FULL policy
 * @param {?string} today @param {Declarations} [d] @returns {?string}
 */
export function dueAtRest(S, P, today, d = DECLARATIONS) {
  const st = standing(S, P, today, d);
  if (!st.on || budget(S, st, today, d) < 1) return null;
  return waiting(S, st, d)[0] || null;
}

/**
 * An event has happened. Says what it means, and writes the moment into the
 * queue when it is one that waits for rest.
 *
 *   state  "open"    the feature is explained already (or there is no guide,
 *                    or no feature has this event): go on as ever
 *          "silent"  not now: its needs are not met, or (a "place" feature)
 *                    this sitting has no room. The surface stays off screen.
 *          "queued"  it waits in the queue for the app to be at rest. The
 *                    surface stays off screen until it is explained.
 *          "show"    explain it now, where its element is (a "place" or a
 *                    "now" feature). The caller shows the surface and calls
 *                    the player; `noteShown` writes it down.
 * @param {State} S @param {GuidePolicy} P  the FULL policy
 * @param {string} event @param {string} today @param {Declarations} [d]
 * @returns {{ state: "open"|"silent"|"queued"|"show", moment: ?string, feature: ?string }}
 */
export function fire(S, P, event, today, d = DECLARATIONS) {
  const feature = featureOfEvent(event, d);
  const v = guideOf(S);
  if (!feature || !v.on || !v.rec) return { state: "open", moment: null, feature };
  const moment = momentId(feature, d.features);
  if (v.told.has(moment)) return { state: "open", moment, feature };
  const st = standing(S, P, today, d);
  if (!needsMet(st, feature, d)) return { state: "silent", moment, feature };
  const how = HOW[feature] || "rest";
  if (how === "now") return { state: "show", moment, feature };
  if (how === "place") return { state: budget(S, st, today, d) > 0 ? "show" : "silent", moment, feature };
  const day = dayStr(today);
  if (day) {
    const pend = (v.rec.pend ||= {});
    if (!pend[moment]) pend[moment] = day;
  }
  return { state: "queued", moment, feature };
}

/**
 * A moment has been shown: it is explained, it waits no longer, and — when
 * it was not the one the path scheduled in this sitting — it is counted.
 * Call BEFORE the sitting it belongs to is finished (the key is the next
 * sitting's). True if it was new.
 * @param {State} S @param {GuidePolicy} P  the FULL policy
 * @param {string} moment @param {string} today
 * @param {{ scheduled?: boolean, free?: boolean, d?: Declarations }} [o]
 *   scheduled  the path's own moment of the sitting, shown in its beat
 *   free       outside the count (a "now" feature)
 */
export function noteShown(S, P, moment, today, { scheduled = false, free = false, d = DECLARATIONS } = {}) {
  const rec = S && isObj(S.guide) ? /** @type {GuideRecord} */ (S.guide) : null;
  if (!rec) return false;
  if (!scheduled && !free && !guideOf(S).told.has(moment)) {
    const k = sittingKey(standing(S, P, today, d), today);
    rec.trig = rec.trig && rec.trig.k === k ? { k, n: rec.trig.n + 1 } : { k, n: 1 };
  }
  const fresh = markExplained(S, moment, today, d);
  if (rec.pend) {
    delete rec.pend[moment];
    if (!Object.keys(rec.pend).length) delete rec.pend;
  }
  return fresh;
}

/**
 * Is the app at rest — may a waiting moment be shown? `m` is collected by
 * the screen (ui/sitting.js):
 *   busy     a session, a drill, a duel, a live round or a word card is on
 *   question a question is on the board, answered or not
 *   playing  the player is showing something, or the first run is on
 *   modal    a window (a badge, a sheet) is open
 *   board    what the Æfa tab holds: "picker" (the home screen) or else
 * @param {{ busy: boolean, question: boolean, playing: boolean, modal: boolean, board: string }} m
 */
export function restful(m) {
  return !!m && !m.busy && !m.question && !m.playing && !m.modal && m.board === "picker";
}
