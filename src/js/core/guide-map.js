// @ts-check
/* The map of the journey, worked out: what ui/guide.js draws.

   The map is Námsleiðin's home: the sittings as stops along a road, grouped
   by skill (flokkur), each one done, next or later, with what it brings —
   its new question types and the features explained there — and the line
   that replaces a status bar: "Kynningaráfangi 3 af 19 · Næst: Lýsingarorð".

   This file is the part of it that needs no screen. It takes

     path      what core/guide.js `computePath` returned for the pupil, and
     standing  where the pupil stands on it (below),

   and returns plain data with every sentence already written, so the drawing
   code decides nothing and a test can read the map without a browser. Every
   number and name comes from the path and the declarations; the sentences'
   words are TEXTS.map in core/guide-tuning.js.

   ---- the standing ---------------------------------------------------------

     { doneSteps, doneMoments, nextSitting }

     doneSteps    the step ids the pupil has done ("type:<id>"): a Set, an
                  array, or nothing
     doneMoments  the moment ids explained ("feature:<id>"), the same
     nextSitting  (optional) the number `n` of the sitting that is next, when
                  whoever keeps the record knows better than "the first one
                  not done" (a teacher moved a skill to the front). Ignored
                  when that sitting is done or is not on the path.
     finished     (optional) the record's word on whether the guided part is
                  over (core/guide-record.js `standing().finished`). Every
                  sitting done is not yet the end while the path's `tail` (what
                  a narrow ceiling leaves to explain at rest) is not
                  explained: the map then says "Öllum M kynningaráföngum lokið · Næst: …",
                  and "Námsleiðinni er lokið" only once it is. Without it, the
                  tail's moments among `doneMoments` decide.

   A sitting is DONE when all its steps are done; a sitting with no step
   (features only) when its moments are. The record (core/guide-record.js
   `standing`, through core/guide-flow.js `mapStanding`) supplies the real
   standing: its path is the pupil's ROAD, the sittings already in the
   pupil's order and numbered as the pupil reads them, so the map draws them
   as they come and "Kynningaráfangi N af M" here is the record's N and M. Anything of
   this shape will do.

   Pure: no DOM, no clock, no random numbers. */

import { catalogueEntry } from "./catalogue.js";
import { skillById } from "./skills.js";
import { TEXTS } from "./guide-tuning.js";
import { fillText, fillCount } from "./guide.js";

/** @typedef {import("./guide.js").Path} Path */
/** @typedef {import("./guide.js").Sitting} Sitting */

/**
 * Where a pupil stands on the path, as handed in.
 * @typedef {object} Standing
 * @property {Iterable<string>|null} [doneSteps]
 * @property {Iterable<string>|null} [doneMoments]
 * @property {?number} [nextSitting]
 * @property {?Map<number, number>} [numbers]  the number the pupil reads on each sitting, by its
 *           number on the path (core/guide-record.js `standing().no`); without it: the done ones first
 * @property {?number} [m]   the M of "Kynningaráfangi N af M", when it is more than the path's own
 * @property {?number} [gone]  sittings the pupil did that are not on this path (a flokkur switched
 *           off, the year changed): counted as done, before the path's own
 * @property {?boolean} [finished]  the guided part is over, tail and all (see the head)
 * @property {?number} [queue]  how many question types are still to arrive as Ný tegund í dag
 *           (core/guide-record.js `standing().queue`); unknown: the path's rest counts
 */

/** @typedef {"done"|"next"|"later"} StopState */

/**
 * One stop of the road: one sitting.
 * @typedef {object} MapStop
 * @property {number} n            the number the pupil reads on it: its place on the road
 *                                 as drawn, the sittings done first
 * @property {number} at           the sitting's own number on the computed path
 * @property {string} id           the sitting's id (a key for the drawing, never stored)
 * @property {StopState} state
 * @property {string} stateText    "Lokið", "Næst" or "Seinna"
 * @property {string} label        "Kynningaráfangi 4"
 * @property {{ id: string, name: string }[]} types      its new question types
 * @property {string} typesText    "Nýjar tegundir spurninga: „A“ og „B“", or ""
 * @property {{ id: string, name: string, beat: "before"|"after", done: boolean }[]} features
 *           the features explained there
 * @property {string} featuresText "Nýtt í forritinu: Færnikort", or ""
 * @property {boolean} opens       the skill's first sitting
 * @property {boolean} closes      the last of the skill's guided sittings
 */

/**
 * A stretch of the road: consecutive sittings of one skill.
 * @typedef {object} MapGroup
 * @property {string} key          unique on this map
 * @property {?string} skill       the skill's id; null for sittings with features only
 * @property {string} name         the flokkur's name
 * @property {string} ico          its icon, or ""
 * @property {StopState} state     done: every stop done; next: it holds the next stop
 * @property {string} stateText
 * @property {MapStop[]} stops
 */

/**
 * @typedef {object} MapModel
 * @property {string} title        "Námsleiðin"
 * @property {number} m            sittings on the path
 * @property {number} done         sittings done
 * @property {?number} n           the next sitting's number; null when all are done
 * @property {boolean} finished     every sitting done and the tail explained
 * @property {string} label        "Kynningaráfangi 3 af 19", "Öllum 19 kynningaráföngum lokið" (the tail is still
 *                                 being explained), or "Námsleiðinni er lokið"
 * @property {string} nextText     "Næst: Lýsingarorð", or ""
 * @property {string} line         label and nextText as one line
 * @property {string} progressText "2 af 19 kynningaráföngum lokið"
 * @property {number} fraction     done / m, 0–1
 * @property {MapGroup[]} groups
 * @property {string} afterText    what happens after the last stop, or ""
 */

const T = TEXTS.map;

/** @param {Iterable<string>|null|undefined} x @returns {Set<string>} */
const asSet = (x) => (x instanceof Set ? x : new Set(x || []));

/** "A", "A og B", "A, B og C". @param {string[]} names */
export function listText(names) {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} ${T.and} ${names[names.length - 1]}`;
}

/** Is this sitting done for a pupil standing there? See the head.
    @param {Sitting} sitting @param {Standing|null} [standing] */
export function sittingDone(sitting, standing) {
  const s = standing || {};
  if (sitting.steps.length) {
    const steps = asSet(s.doneSteps);
    return sitting.steps.every((id) => steps.has(id));
  }
  const moments = [sitting.before, sitting.after].filter((id) => id != null);
  if (!moments.length) return false;
  const done = asSet(s.doneMoments);
  return moments.every((id) => done.has(/** @type {string} */ (id)));
}

/** The sitting that is next: `standing.nextSitting` if it is on the path and
    not done, else the first that is not done; null when all are.
    @param {Path} path @param {Standing|null} [standing] @returns {?Sitting} */
export function nextSitting(path, standing) {
  const asked = standing && standing.nextSitting;
  const hit = asked == null ? null : path.sittings.find((s) => s.n === asked);
  if (hit && !sittingDone(hit, standing)) return hit;
  return path.sittings.find((s) => !sittingDone(s, standing)) || null;
}

/** A question type's name inside a sentence: many are sentences themselves
    ("i eða y", "Í hvaða orðflokki er orðið?"), so each stands in quotation marks. */
const quoted = (/** @type {string} */ name) => `„${name}“`;
const typeName = (/** @type {string} */ id) => (catalogueEntry(id) || {}).nm || id;
const featureName = (/** @type {string} */ id) => (TEXTS.features[id] || {}).nm || id;
const STATE_TEXT = { done: T.done, next: T.now, later: T.later };

/**
 * The map for a pupil: see the head.
 * @param {Path} path
 * @param {Standing|null} [standing]
 * @returns {MapModel}
 */
export function mapModel(path, standing) {
  const st = standing || {};
  const moments = asSet(st.doneMoments);
  const next = nextSitting(path, st);
  const momentOf = new Map(path.moments.map((m) => [m.id, m]));

  /** @type {MapGroup[]} */ const groups = [];
  let done = 0;
  /* The road in the pupil's own order, each stop with the number the pupil
     reads on it: the sittings' own (`n`) — the record's road already has
     them in order and numbered (core/guide-record.js `standing`). A standing
     may still hand other numbers (`numbers`); the stops are then drawn in
     their order. */
  let road = path.sittings;
  /** @type {Map<number, number>} */ let numberOf = new Map(road.map((s) => [s.n, s.n]));
  if (st.numbers && path.sittings.every((s) => /** @type {Map<number, number>} */ (st.numbers).has(s.n))) {
    numberOf = st.numbers;
    road = [...path.sittings].sort((a, b) => /** @type {number} */ (numberOf.get(a.n)) - /** @type {number} */ (numberOf.get(b.n)));
  }
  for (const s of road) {
    const no = /** @type {number} */ (numberOf.get(s.n));
    const isDone = sittingDone(s, st);
    if (isDone) done++;
    /** @type {StopState} */
    const state = isDone ? "done" : next && s.n === next.n ? "next" : "later";
    /** @type {MapStop["features"]} */ const features = [];
    for (const beat of /** @type {const} */ (["before", "after"])) {
      const id = s[beat];
      const m = id ? momentOf.get(id) : null;
      if (!id) continue;
      for (const f of m ? m.features : [id.replace(/^feature:/, "")])
        features.push({ id: f, name: featureName(f), beat, done: moments.has(id) });
    }
    const types = s.types.map((id) => ({ id, name: typeName(id) }));
    /** @type {MapStop} */
    const stop = {
      n: no, at: s.n, id: s.id, state, stateText: STATE_TEXT[state],
      label: fillText(T.stop, { n: no }),
      types,
      typesText: types.length
        ? fillText(types.length === 1 ? T.typeOne : T.typeMany, { list: listText(types.map((t) => quoted(t.name))) }) : "",
      features,
      featuresText: features.length ? fillText(T.features, { list: listText(features.map((f) => f.name)) }) : "",
      opens: s.opens, closes: s.closes,
    };
    const last = groups[groups.length - 1];
    if (last && last.skill === s.skill) { last.stops.push(stop); continue; }
    const skill = s.skill ? skillById(s.skill) : null;
    groups.push({
      key: `${s.skill || "other"}@${no}`, skill: s.skill,
      name: s.skill ? (skill ? skill.nm : s.skill) : T.other,
      ico: (skill && skill.ico) || "",
      state: "later", stateText: "", stops: [stop],
    });
  }
  for (const g of groups) {
    g.state = g.stops.every((x) => x.state === "done") ? "done"
      : g.stops.some((x) => x.state === "next") ? "next" : "later";
    g.stateText = STATE_TEXT[g.state];
  }

  /* M: the record's (core/guide-record.js `standing().m`), which counts the
     sittings gone from the path too. */
  const gone = Number.isInteger(st.gone) ? /** @type {number} */ (st.gone) : 0;
  done += gone;
  const m = Math.max(path.sittings.length + gone, Number.isInteger(st.m) ? /** @type {number} */ (st.m) : 0);
  /* After the last sitting, what of the tail is still to be explained. */
  const left = next ? [] : (path.tail || []).filter((id) => !moments.has(id));
  const finished = !next && (typeof st.finished === "boolean" ? st.finished : !left.length);
  const nextNo = next ? /** @type {number} */ (numberOf.get(next.n)) : null;
  const label = finished ? T.finished : next ? fillText(TEXTS.labels.sitting, { n: nextNo || 0, m })
    : fillCount(m, T.allDoneOne, T.allDone, { m });
  /* Is anything still to arrive as Ný tegund í dag? The record knows
     (`queue`: what is not met yet); without it, the path's rest. Said only
     when it is so (review N6). */
  const more = typeof st.queue === "number" ? st.queue > 0 : path.rest.length > 0;
  /* What is next, by name: the flokkur; for a sitting with features only,
     what it explains; after the last one, the next of what the tail still
     explains, then Ný tegund í dag if anything remains. */
  let what = "";
  if (!next && !finished && left.length) {
    const x = momentOf.get(left[0]);
    what = listText((x ? x.features : [left[0].replace(/^feature:/, "")]).map(featureName));
  } else if (next) {
    const stop = groups.flatMap((g) => g.stops).find((x) => x.at === next.n);
    what = next.skill ? (skillById(next.skill) || { nm: next.skill }).nm
      : stop && stop.features.length ? listText(stop.features.map((f) => f.name)) : "";
  } else if (more) what = TEXTS.labels.newToday;
  const nextText = what ? fillText(T.next, { what }) : "";
  return {
    title: TEXTS.labels.guide, m, done, n: nextNo, finished,
    label, nextText, line: [label, nextText].filter(Boolean).join(" · "),
    progressText: fillCount(m, T.progressOne, T.progress, { done, m }),
    fraction: m ? done / m : 1,
    groups,
    afterText: more ? T.after : "",
  };
}

/**
 * A standing for a pupil who has done the first `k` sittings of a path, for
 * previews and tests: their steps, their moments and the start's.
 * @param {Path} path @param {number} k
 * @returns {{ doneSteps: Set<string>, doneMoments: Set<string>, nextSitting: ?number }}
 */
export function standingAfter(path, k) {
  const doneSteps = new Set(), doneMoments = new Set(k > 0 ? path.start : []);
  for (const s of path.sittings.slice(0, Math.max(0, k))) {
    s.steps.forEach((id) => doneSteps.add(id));
    for (const id of [s.before, s.after]) if (id) doneMoments.add(id);
  }
  const next = path.sittings[Math.max(0, k)];
  return { doneSteps, doneMoments, nextSitting: next ? next.n : null };
}
