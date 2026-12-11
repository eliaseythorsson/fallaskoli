// @ts-check
/* Námsleiðin: what a sitting shows, worked out — the part of the flow that
   needs no screen.

   core/guide.js computes the path, core/guide-record.js says where a pupil
   stands on it. This module turns the two into what the screens are told,
   with every sentence already written from TEXTS (core/guide-tuning.js) and
   every number and name taken from the computed path:

     sittingScript   the next sitting, beat by beat: its label and button,
                     the moment before, the Lesefni page offered, the new
                     question types, the moment after, whether it is a
                     refresher (the 14-day rule)
     momentBeats     one teaching moment as the player's beats: a spotlight
                     per feature, from the feature's own words and target
     partBeats       the pointers at the parts of a question
     partsRound      which round of them the next sitting's first question shows
     homeModel       the home screen of a pupil on the guide: the script, and
                     the flokkar that are not open yet with the sitting that
                     opens each
     mapStanding     the record in the shape the map reads (core/guide-map.js)
     firstSkillsDone the first skills of the path, once they are all done:
                     when the year is offered (core/placement.js)
     skillmapGuide   what the Færnikort says of a pupil on the guide: which
                     flokkar are locked and the sitting that opens each,
                     which have just opened, which question types are still
                     to come

   ui/sitting.js plays what this returns and decides nothing.

   Pure: no DOM, no clock, no random numbers. Must not import core/state.js
   (core/skillmap.js imports this, and has a slice). */

import { DECLARATIONS, fillText, fillCount, stepId } from "./guide.js";
import { TEXTS, QUESTION_PARTS, SKILL_FEATURE } from "./guide-tuning.js";
import { standing, guideOf, wasOffered } from "./guide-record.js";
import { listText } from "./guide-map.js";
import { catalogueEntry } from "./catalogue.js";
import { skillById } from "./skills.js";
import { LESSONS } from "./lessons.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("./guide.js").Declarations} Declarations */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {import("./guide.js").Path} Path */
/** @typedef {import("./guide-record.js").Standing} Standing */

/**
 * One beat for the player (ui/guide.js `play`).
 * @typedef {object} Beat
 * @property {"spotlight"} kind
 * @property {string} target   a key of ui/guide-targets.js
 * @property {string} title
 * @property {string} text
 * @property {string} [feature]  the feature it explains
 * @property {string} [part]     the part of a question it points at
 */

const skillName = (/** @type {?string} */ id) => { const s = id ? skillById(id) : null; return s ? s.nm : id || ""; };
const typeName = (/** @type {string} */ id) => (catalogueEntry(id) || {}).nm || id;

/**
 * The record as the map reads it (core/guide-map.js `mapModel`): every
 * sitting behind the pupil on their road done, the next one next, and the
 * numbers the pupil reads (core/guide-record.js `standing`: the road's
 * sittings carry them). `st`: `standing` of the same pupil; without it, the
 * record's ids alone.
 * @param {?State} S @param {?Standing} [st]
 * @returns {{ doneSteps: Set<string>, doneMoments: Set<string>, nextSitting: ?number, m: ?number,
 *             numbers: ?Map<number, number>, gone: number, finished: ?boolean, queue: ?number }}
 */
export function mapStanding(S, st = null) {
  const v = guideOf(S);
  const doneSteps = new Set([...v.met].map(stepId)), doneMoments = new Set(v.told);
  const sittings = st && st.path ? st.path.sittings : [];
  if (st && st.path) {
    /* Behind the pupil: what stands before the next sitting on the road. */
    const k = st.next ? sittings.indexOf(st.next.sitting) : sittings.length;
    for (const s of sittings.slice(0, Math.max(0, k))) {
      s.steps.forEach((id) => doneSteps.add(id));
      for (const m of [s.before, s.after]) if (m) doneMoments.add(m);
    }
  }
  const numbers = st && st.path ? new Map(sittings.map((s) => [s.n, s.n])) : null;
  return { doneSteps, doneMoments, nextSitting: st && st.next ? st.next.sitting.n : null, m: st && st.on ? st.m : null,
    numbers, gone: st && st.on ? st.gone : 0,
    /* The record's word: every sitting done is not the end while the tail is being explained. */
    finished: st && st.on ? st.finished : null,
    queue: st && st.on ? st.queue.length : null };
}

/**
 * One teaching moment as beats: a spotlight per feature it explains, with
 * the feature's own name, explanation and target. A feature with no words
 * is passed over (core/guide.js `guideFaults` names it).
 * @param {?Path} path @param {?string} moment  a moment id ("feature:xp")
 * @param {Declarations} [d] @returns {Beat[]}
 */
export function momentBeats(path, moment, d = DECLARATIONS) {
  if (!moment) return [];
  const m = path ? path.moments.find((x) => x.id === moment) : null;
  const ids = m ? m.features : [String(moment).replace(/^feature:/, "")];
  /** @type {Beat[]} */ const out = [];
  for (const id of ids) {
    const f = d.features.find((x) => x.id === id);
    const w = TEXTS.features[id];
    if (!f || !w) continue;
    out.push({ kind: "spotlight", target: f.target, title: w.nm, text: w.text, feature: id });
  }
  return out;
}

/**
 * The pointers at the parts of a question, before the answer or after it,
 * of one round (core/guide-tuning.js QUESTION_PARTS).
 * @param {"before"|"after"} when @param {number} [round] @returns {Beat[]}
 */
export function partBeats(when, round = 1) {
  return QUESTION_PARTS.filter((p) => p.when === when && (p.round || 1) === round && TEXTS.parts[p.id]).map((p) => ({
    kind: /** @type {const} */ ("spotlight"), target: `question.${p.id}`,
    title: TEXTS.parts[p.id].nm, text: TEXTS.parts[p.id].text, part: p.id,
  }));
}

/**
 * The paragraphs of the closing card (TEXTS.closing): that new types keep
 * arriving only when some are still to arrive (`standing().queue`), else
 * that every type of the pupil's material has come (review N6).
 * @param {Standing} st @returns {string[]}
 */
export function closingText(st) {
  const C = TEXTS.closing;
  const [done, lookup] = C.text;
  return [fillCount(st.m, C.doneOne, done, { m: st.m }), st.queue.length ? C.more : C.all, lookup];
}

/**
 * Is a flokkur of the pupil's material still to open on the guide? (What the
 * picker's explanation may promise, review N6.) No, once every skill of the
 * road is open — or without a guide.
 * @param {Standing} st
 */
export function skillsToCome(st) {
  if (!st.on || !st.path || !st.skills) return false;
  const open = st.skills;
  return st.path.sittings.some((s) => s.skill && !open.has(s.skill));
}

/** A sitting with nothing before its practice: no moment and no Lesefni
    page offered (as the path made it). @param {import("./guide.js").Sitting} s */
export const quietBefore = (s) => !s.before && !s.read;

/**
 * Which round of pointers at the parts of a question (core/guide-tuning.js
 * QUESTION_PARTS) the first question of the next sitting shows: 1, 2, or 0
 * for none. Round 1 comes in the first sitting the pupil plays; round 2 in
 * the first sitting after it that has nothing before its practice
 * (`quietBefore`) — so that no sitting carries both a before-beat and
 * pointers (review N3: in year 8 that is sitting 3, not 2, which already has
 * the tour of the tabs and a Lesefni offer). If no such sitting is left on
 * the pupil's road, the next one takes it. Worked out from the road, never
 * from a sitting number. Each round is offered once (`wasOffered`).
 * @param {?State} S @param {Standing} st
 * @returns {0|1|2}
 */
export function partsRound(S, st) {
  if (!st.on || !st.next || !st.path || st.away) return 0;
  if (!wasOffered(S, "parts")) return 1;
  /* Not in the sitting that had round 1 (played again before it was done). */
  if (wasOffered(S, "parts2") || st.n <= 1) return 0;
  const road = st.path.sittings, here = st.next.sitting;
  if (quietBefore(here)) return 2;
  return road.slice(road.indexOf(here) + 1).some(quietBefore) ? 0 : 2;
}

/** The Lesefni page a sitting offers for a skill: the skill's first page.
    @param {?string} skill @returns {?{ id: string, nm: string }} */
export function readingOf(skill) {
  const l = skill ? LESSONS.find((x) => x.skill === skill) : null;
  return l ? { id: l.id, nm: l.nm } : null;
}

/**
 * @typedef {object} SittingScript
 * @property {number} n
 * @property {number} m
 * @property {string} id          the sitting's id (a key for the screen, never stored)
 * @property {?string} skill
 * @property {string} what        the flokkur's name; for a sitting with features only, what it explains
 * @property {string} ico
 * @property {string} label       "Áfangi 3 af 19"
 * @property {string} button      "Áfangi 3 af 19: Nafnorð"
 * @property {boolean} away       a refresher: nothing new, not a step
 * @property {string} note        what the sitting brings, or the refresher's words
 * @property {{ id: string, name: string }[]} types   its new question types
 * @property {?string} before     the moment before the practice, if not explained yet
 * @property {?string} after      the moment after it
 * @property {?{ skill: string, id: string, nm: string, title: string }} read  the Lesefni page offered
 * @property {boolean} practice   it has questions to ask (false: features only)
 */

/**
 * The next sitting, beat by beat; null when the pupil has none (no guide,
 * or the guided part is over).
 * @param {?State} S
 * @param {GuidePolicy} P   the FULL policy (core/state.js `fullPolicy`)
 * @param {?string} today
 * @param {Declarations} [d]
 * @returns {?SittingScript}
 */
export function sittingScript(S, P, today, d = DECLARATIONS) {
  const st = standing(S, P, today, d);
  if (!st.on || !st.next || !st.path) return null;
  const s = st.next.sitting;
  const skill = s.skill ? skillById(s.skill) : null;
  const beats = [...momentBeats(st.path, st.next.before, d), ...momentBeats(st.path, st.next.after, d)];
  const what = s.skill ? skillName(s.skill) : listText(beats.map((b) => b.title)) || TEXTS.map.other;
  const label = fillText(TEXTS.labels.sitting, { n: st.n, m: st.m });
  const types = st.away ? [] : st.next.types.map((id) => ({ id, name: typeName(id) }));
  const page = !st.away && s.read ? readingOf(s.read) : null;
  const names = types.map((t) => `„${t.name}“`);
  return {
    n: st.n, m: st.m, id: s.id, skill: s.skill, what, ico: (skill && skill.ico) || "",
    label, button: fillText(TEXTS.home.go, { n: st.n, m: st.m, what }),
    away: st.away,
    note: st.away ? TEXTS.home.refresher
      : names.length ? fillText(names.length === 1 ? TEXTS.map.typeOne : TEXTS.map.typeMany, { list: listText(names) })
      : beats.length ? fillText(TEXTS.map.features, { list: listText(beats.map((b) => b.title)) }) : "",
    types,
    /* A refresher explains nothing either: it is not a step. */
    before: st.away ? null : st.next.before,
    after: st.away ? null : st.next.after,
    read: page && s.read ? { skill: s.read, id: page.id, nm: page.nm, title: fillText(TEXTS.sitting.readTitle, { what: page.nm }) } : null,
    practice: s.steps.length > 0,
  };
}

/**
 * The flokkar of the path that are not open yet, in the path's order, each
 * with the sitting that opens it.
 * @param {Standing} st
 * @returns {{ skill: string, name: string, ico: string, n: number, text: string }[]}
 */
export function laterSkills(st) {
  if (!st.on || !st.path) return [];
  const out = [], seen = new Set();
  for (const s of st.path.sittings) {
    if (!s.skill || seen.has(s.skill)) continue;
    seen.add(s.skill);
    if (st.skills && st.skills.has(s.skill)) continue;
    /* The flokkur of the sitting that is next is what the pupil is about
       to open: it is on the main button, and nothing waits for it. */
    if (st.next && st.next.sitting.skill === s.skill) continue;
    const sk = skillById(s.skill);
    const n = s.n;
    out.push({ skill: s.skill, name: skillName(s.skill), ico: (sk && sk.ico) || "", n,
      text: fillText(TEXTS.home.opens, { n }) });
  }
  return out;
}

/**
 * The home screen of a pupil on the guide.
 * @param {?State} S @param {GuidePolicy} P  the FULL policy
 * @param {?string} today @param {Declarations} [d]
 * @returns {{ on: boolean, finished: boolean, script: ?SittingScript, later: ReturnType<typeof laterSkills>,
 *             standing: Standing }}
 */
export function homeModel(S, P, today, d = DECLARATIONS) {
  const st = standing(S, P, today, d);
  return { on: st.on, finished: st.finished, script: st.on ? sittingScript(S, P, today, d) : null,
    later: laterSkills(st), standing: st };
}

/**
 * The first `k` skills of the pupil's path, once the guided sittings of all
 * of them are done; null before that (and for a path with fewer skills,
 * until all it has are done).
 * @param {Standing} st @param {number} [k]
 * @returns {?string[]}
 */
export function firstSkillsDone(st, k = 3) {
  if (!st.on || !st.path || !st.met) return null;
  const met = st.met;
  /** @type {string[]} */ const order = [];
  for (const s of st.path.sittings) if (s.skill && !order.includes(s.skill)) order.push(s.skill);
  const first = order.slice(0, k);
  if (!first.length) return null;
  for (const skill of first) {
    const mine = st.path.sittings.filter((s) => s.skill === skill);
    const close = mine.findIndex((s) => s.closes);
    const guided = close >= 0 ? mine.slice(0, close + 1) : mine;
    if (!guided.every((s) => s.types.every((t) => met.has(t)))) return null;
  }
  return first;
}

/** Is the year still to be offered, and are the first skills done?
    The skills, or null. @param {?State} S @param {Standing} st */
export function yearDue(S, st) {
  if (!st.on || wasOffered(S, "year")) return null;
  return firstSkillsDone(st, 3);
}

/**
 * What the Færnikort says of a pupil on the guide; null for a pupil who is
 * not on it (nothing is locked).
 *
 *   lanes[skill]  { locked, n, text }  the flokkur is on the path and not open:
 *                 "Opnast í áfanga N", N from the pupil's computed path
 *                 { fresh: true, text }  it opened today or yesterday: "Nýr flokkur"
 *                 A flokkur the pupil's year does not have is not here at
 *                 all: it is switched off, and nothing is promised of it.
 *   later(types)  are these question types (a node's) all still to come?
 *                 True when none of those the pupil may be asked is met.
 * @param {?State} S @param {GuidePolicy} P  the FULL policy
 * @param {?string} [today] @param {Declarations} [d]
 */
export function skillmapGuide(S, P, today = null, d = DECLARATIONS) {
  const st = standing(S, P, today, d);
  if (!st.on || !st.path || !st.met) return null;
  const met = st.met;
  /** @type {Record<string, { locked?: boolean, fresh?: boolean, n?: number, text: string }>} */
  const lanes = {};
  for (const l of laterSkills(st))
    lanes[l.skill] = { locked: true, n: l.n, text: fillText(TEXTS.skillmap.opens, { n: l.n }) };
  /* A flokkur that opens with a feature (Námsorð, with Orðin mín). */
  for (const [skill, feature] of Object.entries(SKILL_FEATURE)) {
    if (!P.skill(skill) || st.features.has(feature)) continue;
    const at = st.path.featureAt[feature];
    const s = at ? st.path.sittings.find((x) => x.n === at) : null;
    const n = s ? s.n : null;
    lanes[skill] = n ? { locked: true, n, text: fillText(TEXTS.skillmap.opens, { n }) }
      : { locked: true, text: TEXTS.skillmap.laterSaid.replace(/\.$/, "") };
  }
  /* A flokkur that has just opened: its first type was met today or yesterday. */
  const rec = guideOf(S).rec;
  if (today && rec) {
    const t = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) - 86400000;
    const since = new Date(t).toISOString().slice(0, 10);
    /** @type {Record<string, string>} */ const opened = {};
    for (const s of st.path.sittings) {
      if (!s.skill) continue;
      for (const id of s.steps) {
        const x = rec.done[id];
        if (x && (!opened[s.skill] || x.d < opened[s.skill])) opened[s.skill] = x.d;
      }
    }
    for (const [skill, day] of Object.entries(opened))
      if (day >= since && !lanes[skill]) lanes[skill] = { fresh: true, text: TEXTS.skillmap.fresh };
  }
  const asked = new Set(d.catalogue.filter((t) => P.type(t.id)).map((t) => t.id));
  return {
    lanes,
    /** @param {readonly string[]} types */
    later: (types) => {
      const mine = (types || []).filter((t) => asked.has(t));
      return mine.length > 0 && !mine.some((t) => met.has(t));
    },
    laterText: TEXTS.skillmap.later, laterSaid: TEXTS.skillmap.laterSaid,
  };
}

/**
 * "Æfa þetta" on a Lesefni page, for a pupil on the guide (review I4; spec
 * §5: reading is always open, practising waits). `types`: the page's
 * question types (core/lessons.js `lessonPractice`). Null when the guide
 * holds nothing back (no record, or everything opened): the page offers
 * all of them, as before. Otherwise:
 *   met   the page's types the pupil has met — the button is offered, and
 *         names only these;
 *   n     with none met: the sitting ("Áfangi N", the number the pupil reads)
 *         that brings the first of them, if one on the path ahead does;
 *   text  with none met: the one line said instead of the button
 *         (TEXTS.lessons), or null when the pupil's material never has any
 *         of them — then nothing is said.
 * @param {?State} S @param {GuidePolicy} P  the FULL policy
 * @param {?string} today @param {readonly string[]} types
 * @param {Declarations} [d]
 * @returns {?{ met: string[], n: ?number, text: ?string }}
 */
export function lessonGuide(S, P, today, types, d = DECLARATIONS) {
  const st = standing(S, P, today, d);
  if (!st.on || !st.path || !st.met) return null;
  const mine = (types || []).filter((t) => P.type(t));
  const met = mine.filter((t) => /** @type {Set<string>} */ (st.met).has(t));
  if (met.length) return { met, n: null, text: null };
  if (!mine.length) return { met, n: null, text: null };
  const path = st.path;
  /* The first sitting ahead that brings one of them, numbered as the pupil
     reads it (a teacher's reordering included: `standing().no`). */
  const ahead = path.sittings.filter((s) => s.types.some((t) => mine.includes(t)))
    .map((s) => st.no.get(s.id) || s.n)
    .filter((n) => n >= st.n);
  if (ahead.length) {
    const n = Math.min(...ahead);
    return { met, n, text: fillText(TEXTS.lessons.opens, { n }) };
  }
  /* Later: Ný tegund í dag, or a þyngd that opens it. */
  return { met, n: null, text: TEXTS.lessons.later };
}
