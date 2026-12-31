// @ts-check
/* Námsleiðin, computed: the path a new pupil is led along.

   Nothing about the path is written down as a path. It is worked out, every
   time, from declarations:

     core/catalogue.js     the question types: skill, `renderer` (the answer
                           layout), `needs`, `door`, `weightInRun`
     core/features.js      the features: what each needs, its beat, its event
     core/guide-tuning.js  the order of skills, types and features, the
                           limits and the words — the one file the owner tunes

   and from the pupil's policy (core/policy.js `createPolicy`: the year, the
   administrator's ceiling, the pupil's own switches). Add, remove or re-rank
   a type or a feature and the path changes with no edit here.
   tools/guide-doc.mjs writes the result for years 8, 9 and 10 into
   docs/GUIDE.md, and a test fails while that document is out of date.

   ---- what is computed (`computePath`) ---------------------------------------

   SITTINGS, in order, "Kynningaráfangi n af m". Each has

     - one or two new question types (exactly one in the first sitting), all
       of one skill, in the order of the tuning file: skill by skill, and
       within a skill type by type;
     - at most one new answer layout: a second type joins a sitting only if
       its `renderer` is one the pupil has met (or the sitting's own first);
     - only types that can be built for a pupil standing there. A type whose
       `needs` are not met yet waits, and the next one takes its turn; a type
       behind a `door` (shut below a þyngd) is never placed, because nobody
       knows at which sitting a pupil's þyngd reaches it (`waiting`); a type
       with `weightInRun: 0` is never asked inside a session (`never`);
     - at most LIMITS.scheduledPerSitting features: the first in
       FEATURE_ORDER not yet explained whose needs are met there, in its own
       beat ("before" the practice, or "after" it).

   The guided part runs skill by skill until each has had its `guided` types,
   and then on — one sitting from each skill in turn — until every feature
   that has a place on the path has been explained. Every sitting has a new
   type: a sitting is a practice, never one explanation alone. If the types
   run out first (a ceiling that leaves a few of them), the guided part ends
   there, and the features left are the TAIL: explained one after another,
   each once its needs are met, at rest after the last sitting (as moments
   whose place has passed are, core/guide-queue.js), and counted in no
   "Kynningaráfangi". `m` is the number of sittings.

   REST: what remains after the guided part, in the order it arrives as
   Ný tegund í dag — groups made by the same rules as a sitting, one from
   each skill in turn.

   ---- ids ----------------------------------------------------------------------

   A pupil's record says what is done by id, never by position:

     "type:<type id>"        one new question type (a step)
     "feature:<feature id>"  one teaching moment (its leading feature)
     "sitting:<a>+<b>"       a sitting, named by its new types (by its
                             moments when it has no type). For display and
                             keys only: whether a sitting is DONE is asked of
                             its steps, so that a change of order which pairs
                             types differently re-teaches nothing.

   None of them changes when an unrelated type or feature is added.

   Pure: no DOM, no clock, no random numbers. Nothing in the program uses
   this module yet (#279); the gate, the record and the screens build on it. */

import { CATALOGUE, NEEDS } from "./catalogue.js";
import { SKILL_IDS } from "./skills.js";
import { FEATURES, GIVES } from "./features.js";
import { LIMITS, ORDER, FEATURE_ORDER, TEXTS } from "./guide-tuning.js";

/** @typedef {import("../types").CatalogueEntry} CatalogueEntry */
/** @typedef {import("./features.js").Feature} Feature */

/**
 * The part of a policy the guide reads (core/policy.js `createPolicy`).
 * @typedef {object} GuidePolicy
 * @property {(id: string) => boolean} type
 * @property {(id: string) => boolean} skill
 * @property {(grader: string) => boolean} [grader]
 */

/**
 * Everything the path is computed from. `DECLARATIONS` is the program's own;
 * a test passes others.
 * @typedef {object} Declarations
 * @property {readonly Readonly<CatalogueEntry>[]} catalogue
 * @property {readonly string[]} skills
 * @property {readonly Readonly<Feature>[]} features
 * @property {ReadonlyArray<{ skill: string, guided: number, types: readonly string[] }>} order
 * @property {readonly string[]} featureOrder
 * @property {Readonly<Record<string, number>>} limits
 * @property {{ features: Readonly<Record<string, { nm: string, text: string }>> }} texts
 */

/**
 * One guided sitting.
 * @typedef {object} Sitting
 * @property {number} n          its number, from 1 ("Kynningaráfangi n af m"). A position, not an id.
 * @property {string} id         "sitting:…", from its types (see the head)
 * @property {?string} skill     the skill of its new types; null when it has none
 * @property {boolean} opens     the skill's first sitting: the skill opens when it is done
 * @property {boolean} closes    the last of the skill's guided sittings: the skill is done
 * @property {string[]} types    the new question types, in order (0–2)
 * @property {string[]} steps    their step ids, "type:<id>"
 * @property {string[]} layouts  the answer layouts (`renderer`) new to the pupil here (0–1)
 * @property {?string} read      the skill whose Lesefni page is offered before the practice, or null
 * @property {?string} before    the moment id scheduled before the practice, or null
 * @property {?string} after     the moment id scheduled after it, or null
 */

/**
 * One teaching moment: one feature, with those explained together with it.
 * @typedef {object} Moment
 * @property {string} id            "feature:<leading feature id>"
 * @property {string} feature       the leading feature
 * @property {string[]} features    every feature it explains, the leading one first
 * @property {"before"|"after"} beat
 * @property {"start"|"sitting"|"tail"|"event"|"unplaced"} at  when it comes: before the first
 *           sitting, in a sitting, at rest after the last sitting (`tail`), only when its
 *           event happens, or never (a fault)
 * @property {?number} sitting      the sitting's number; 0 for "start"; else null
 * @property {?string} event        what triggers it earlier, if anything
 */

/**
 * One group of Ný tegund í dag.
 * @typedef {object} RestGroup
 * @property {string} id         "day:<a>+<b>"
 * @property {string} skill
 * @property {string[]} types
 * @property {string[]} steps
 * @property {string[]} layouts
 */

/**
 * @typedef {{ where: "sitting", n: number } | { where: "rest", k: number }
 *   | { where: "waiting", thyngd: number } | { where: "never" } | { where: "stuck" }} TypePlace
 */

/**
 * @typedef {object} Path
 * @property {Sitting[]} sittings   the guided part
 * @property {number} m             how many sittings it has ("Kynningaráfangi n af m")
 * @property {string[]} start       the moments shown before the first sitting
 * @property {string[]} tail        the moments still to explain when the types have run out,
 *           in order: shown at rest after the last sitting, not sittings (see the head)
 * @property {Moment[]} moments     every moment, in the order of the path
 * @property {RestGroup[]} rest     Ný tegund í dag, in order
 * @property {{ type: string, skill: string, thyngd: number }[]} waiting
 *           types behind a door: they arrive when the pupil's þyngd in `skill` reaches `thyngd`
 * @property {string[]} never       types the policy allows that are never asked inside a session
 * @property {{ id: string, sitting: ?number, done: ?number }[]} skills
 *           the pupil's skills in order: the sitting that opens each and the one
 *           that finishes its guided types (null: after the guided part)
 * @property {Record<string, TypePlace>} typeAt     where every askable type is
 * @property {Record<string, ?number>} featureAt   the sitting each feature is explained in
 *           (0: at the start; null: on its event only, or unplaced)
 * @property {{ features: string[], types: string[] }} unplaced
 *           what could not be placed at all (needs that are never met). Empty
 *           for sound declarations; tests hold it empty.
 */

/** The program's own declarations. @type {Declarations} */
export const DECLARATIONS = Object.freeze({
  catalogue: CATALOGUE, skills: SKILL_IDS, features: FEATURES,
  order: ORDER, featureOrder: FEATURE_ORDER, limits: LIMITS, texts: TEXTS,
});

/* ---------- ids -------------------------------------------------------------- */

/** The step id of a question type. @type {(typeId: string) => string} */
export const stepId = (typeId) => `type:${typeId}`;
/** The moment id of a feature (of the feature it is explained with, if any).
    @param {string} featureId @param {readonly Readonly<Feature>[]} [features] */
export function momentId(featureId, features = FEATURES) {
  const f = features.find((x) => x.id === featureId);
  return `feature:${f && f.with ? f.with : featureId}`;
}
/** @param {readonly string[]} types @param {readonly (?string)[]} [moments] */
const sittingId = (types, moments = []) =>
  `sitting:${(types.length ? types : moments.filter(Boolean)).join("+")}`;

/** `TEXTS.labels.sitting` with its numbers: fill("Lota {n} af {m}", { n: 3, m: 21 }).
    @param {string} template @param {Record<string, string|number>} values */
export const fillText = (template, values) =>
  template.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? String(values[key]) : whole));

/** Does a count take the singular in Icelandic? 1, 21, 31, 101 do ("21
    kynningaráfangi", "hjá 21 nemanda"); 11, 111 and every other count take the
    plural. Chooses between a text's `…One` form and its plural one (as
    ui/duel.js, core/calendar.js `weeksWord` do).
    @param {number} n */
export const takesSingular = (n) => n % 10 === 1 && n % 100 !== 11;

/** `fillText` of `one` when `n` takes the singular, else of `many`.
    @param {number} n @param {string} one @param {string} many
    @param {Record<string, string|number>} values */
export const fillCount = (n, one, many, values) => fillText(takesSingular(n) ? one : many, values);

/** What the daily goal's explanation is filled with: the two counts, and the
    noun and verb that agree with them ("21 svar", "er komið 1").
    @param {number} goal @param {number} done */
export const goalWords = (goal, done) => ({ goal, done,
  answers: takesSingular(goal) ? "svar" : "svör", came: takesSingular(done) ? "er komið" : "eru komin" });

/* ---------- reading the declarations ------------------------------------------- */

/** May a question of this type be asked under P? The same question
    tasks/registry.js `enabled` asks (core/ may not import tasks/); a test
    holds the two equal.
    @param {GuidePolicy} P @param {Pick<CatalogueEntry, "id"|"skill"|"anyOf"|"grader">} t */
export const askable = (P, t) =>
  (P.grader ? P.grader(t.grader) : t.grader !== "server") && P.type(t.id) &&
  (t.anyOf ? t.anyOf.some((x) => P.skill(x)) : P.skill(t.skill));

/** Is this type ever asked inside a practice session? Not one whose weight
    there is 0 (`meaning`, the ungraded free-text question).
    @param {Pick<CatalogueEntry, "weightInRun">} t */
export const askedInSession = (t) => t.weightInRun !== 0;

/** A need of a feature, read: ["feature", "flipar"] or ["skillsDone", 3];
    null when it is not one. @param {string} need
    @returns {?["feature"|"skill", string]|["skillsDone"|"skillsOpen"|"typesMet", number]} */
function readNeed(need) {
  const m = /^([A-Za-z]+):(.+)$/.exec(String(need));
  if (!m) return null;
  if (m[1] === "feature" || m[1] === "skill") return [m[1], m[2]];
  if (m[1] === "skillsDone" || m[1] === "skillsOpen" || m[1] === "typesMet") {
    const n = Number(m[2]);
    return Number.isInteger(n) && n > 0 ? [m[1], n] : null;
  }
  return null;
}

/** The skills in guide order: the tuning file's, then any it leaves out.
    @param {Declarations} d @returns {string[]} */
function skillOrderOf(d) {
  const out = [];
  for (const s of [...d.order.map((o) => o.skill), ...d.skills, ...d.catalogue.map((t) => t.skill)])
    if (!out.includes(s)) out.push(s);
  return out;
}

/** A skill's rank in the guide (1 = first), or 0 for an unknown skill.
    @param {string} skill @param {Declarations} [d] */
export const skillRank = (skill, d = DECLARATIONS) => skillOrderOf(d).indexOf(skill) + 1;

/** Where the tuning file ranks a type: the skill it is listed under and its
    rank there (1 = simplest); null when the type is not listed.
    @param {string} typeId @param {Declarations} [d] @returns {?{ skill: string, rank: number }} */
export function typeRank(typeId, d = DECLARATIONS) {
  for (const o of d.order) {
    const k = o.types.indexOf(typeId);
    if (k >= 0) return { skill: o.skill, rank: k + 1 };
  }
  return null;
}

/* ---------- validation ---------------------------------------------------------- */

/**
 * What is wrong with the declarations, as sentences that name the file and
 * the id; empty when nothing is. The path is still computed from faulty
 * declarations (an unranked type comes last in its skill), so the program
 * never stops on one: tests/core/guide.test.js is where a fault is heard.
 * @param {Declarations} [d] @returns {string[]}
 */
export function guideFaults(d = DECLARATIONS) {
  const faults = [];
  const T = "core/guide-tuning.js", F = "core/features.js";
  const types = new Map(d.catalogue.map((t) => [t.id, t]));

  /* The order of skills and types. */
  const seenSkill = new Set(), seenType = new Set();
  for (const o of d.order) {
    if (!d.skills.includes(o.skill)) faults.push(`${T} ORDER: ${o.skill} is not a skill (core/skills.js)`);
    if (seenSkill.has(o.skill)) faults.push(`${T} ORDER: the skill ${o.skill} is listed twice`);
    seenSkill.add(o.skill);
    if (!(Number.isInteger(o.guided) && o.guided >= 1))
      faults.push(`${T} ORDER ${o.skill}: guided must be a whole number, 1 or more`);
    for (const id of o.types) {
      const t = types.get(id);
      if (!t) { faults.push(`${T} ORDER ${o.skill}: ${id} is not a question type (core/catalogue.js)`); continue; }
      if (seenType.has(id)) faults.push(`${T} ORDER: the question type ${id} is listed twice`);
      seenType.add(id);
      if (!(t.anyOf || [t.skill]).includes(o.skill))
        faults.push(`${T} ORDER ${o.skill}: ${id} belongs to ${(t.anyOf || [t.skill]).join(" or ")}, not to ${o.skill}`);
    }
  }
  for (const s of d.skills)
    if (!seenSkill.has(s)) faults.push(`${T} ORDER: the skill ${s} has no rank — add { skill: "${s}", guided: 2, types: [...] }`);
  for (const t of d.catalogue)
    if (!seenType.has(t.id))
      faults.push(`${T} ORDER: the question type ${t.id} has no rank — add "${t.id}" to the types of ${t.skill}`);

  /* The limits. */
  for (const k of ["newTypesFirstSitting", "newTypesPerSitting", "newLayoutsPerSitting", "newKindsPerSession",
    "scheduledPerSitting", "momentsPerSitting", "questionsPerSitting", "daysAway",
    "askNewAlone", "askNewEach", "answersToCount"])
    if (!(Number.isInteger(d.limits[k]) && d.limits[k] >= 1)) faults.push(`${T} LIMITS.${k} must be a whole number, 1 or more`);
  if (d.limits.scheduledPerSitting > d.limits.momentsPerSitting)
    faults.push(`${T} LIMITS: scheduledPerSitting is more than momentsPerSitting`);

  /* The features. */
  const feats = new Map();
  for (const f of d.features) {
    if (!f || typeof f.id !== "string" || !f.id) { faults.push(`${F}: a feature without an id`); continue; }
    if (feats.has(f.id)) faults.push(`${F} ${f.id}: declared twice`);
    feats.set(f.id, f);
  }
  const given = new Set();
  for (const f of feats.values()) {
    const at = `${F} ${f.id}`;
    if (f.beat !== "before" && f.beat !== "after") faults.push(`${at}: beat must be "before" or "after"`);
    if (typeof f.target !== "string" || !f.target) faults.push(`${at}: no spotlight target`);
    if (!Array.isArray(f.needs)) faults.push(`${at}: no needs (write [] for none)`);
    for (const need of f.needs || []) {
      const r = readNeed(need);
      if (!r) faults.push(`${at}: "${need}" is not a need`);
      else if (r[0] === "feature" && !feats.has(r[1])) faults.push(`${at}: needs the feature ${r[1]}, which is not declared`);
      else if (r[0] === "feature" && r[1] === f.id) faults.push(`${at}: needs itself`);
      else if (r[0] === "skill" && !d.skills.includes(r[1])) faults.push(`${at}: needs the skill ${r[1]}, which is not a skill`);
    }
    for (const g of f.gives || []) {
      if (!GIVES.includes(g)) faults.push(`${at}: gives "${g}", which is not one of ${GIVES.join(", ")}`);
      given.add(g);
    }
    if (f.eventOnly && !f.event) faults.push(`${at}: eventOnly and no event`);
    if (f.eventOnly && f.start) faults.push(`${at}: both start and eventOnly`);
    if (f.with != null) {
      const lead = feats.get(f.with);
      if (!lead) faults.push(`${at}: explained with ${f.with}, which is not declared`);
      else if (lead.with != null) faults.push(`${at}: explained with ${f.with}, which is itself explained with another`);
      else if (lead.beat !== f.beat) faults.push(`${at}: explained with ${f.with} and in another beat`);
      if ((f.needs || []).length || f.event || f.eventOnly || f.start)
        faults.push(`${at}: explained with ${f.with}, so it has no needs, event or place of its own`);
    }
    const tx = d.texts.features[f.id];
    if (!tx || typeof tx.nm !== "string" || !tx.nm || typeof tx.text !== "string" || !tx.text)
      faults.push(`${T} TEXTS.features.${f.id}: the feature has no name and explanation`);
  }
  for (const id of Object.keys(d.texts.features))
    if (!feats.has(id)) faults.push(`${T} TEXTS.features.${id}: no such feature (${F})`);

  /* The order of the features: every feature with a place of its own, once. */
  const placed = (/** @type {Feature} */ f) => f.with == null && !f.start && !f.eventOnly;
  const seenFeature = new Set();
  for (const id of d.featureOrder) {
    const f = feats.get(id);
    if (!f) faults.push(`${T} FEATURE_ORDER: ${id} is not a feature (${F})`);
    else if (!placed(f)) faults.push(`${T} FEATURE_ORDER: ${id} has no place of its own (with, start or eventOnly)`);
    if (seenFeature.has(id)) faults.push(`${T} FEATURE_ORDER: ${id} is listed twice`);
    seenFeature.add(id);
  }
  for (const f of feats.values())
    if (placed(f) && !seenFeature.has(f.id))
      faults.push(`${T} FEATURE_ORDER: the feature ${f.id} has no place — add "${f.id}" to the list`);

  /* No feature waits, directly or through others, for itself. */
  const state = new Map();
  const visit = (/** @type {string} */ id, /** @type {string[]} */ trail) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) { faults.push(`${F}: the needs go round in a circle: ${[...trail, id].join(" → ")}`); return; }
    state.set(id, 1);
    const f = feats.get(id);
    for (const need of (f && f.needs) || []) {
      const r = readNeed(need);
      if (r && r[0] === "feature" && feats.has(r[1])) visit(r[1], [...trail, id]);
    }
    if (f && f.with != null && feats.has(f.with)) visit(f.with, [...trail, id]);
    state.set(id, 2);
  };
  for (const id of feats.keys()) visit(id, []);

  /* What a type needs, some feature gives. */
  for (const t of d.catalogue)
    for (const need of t.needs || []) {
      if (!NEEDS.includes(need)) faults.push(`core/catalogue.js ${t.id}: needs "${need}", which is not one of ${NEEDS.join(", ")}`);
      else if (!given.has(need)) faults.push(`core/catalogue.js ${t.id}: needs "${need}", and no feature gives it (${F} gives)`);
    }
  return faults;
}

/* ---------- the path ------------------------------------------------------------ */

/**
 * The path for a pupil whose policy is `P`. See the head.
 * @param {GuidePolicy} P  the full policy: ceiling AND switches
 * @param {Declarations} [d]
 * @returns {Path}
 */
export function computePath(P, d = DECLARATIONS) {
  const L = d.limits;
  const skillOrder = skillOrderOf(d);
  const catIndex = new Map(d.catalogue.map((t, i) => [t.id, i]));

  /* -- the types, each filed under the skill it is taught with ---------------- */
  /** @type {Map<string, { t: Readonly<CatalogueEntry>, rank: number }[]>} */
  const queue = new Map();
  /** @type {Path["waiting"]} */ const waiting = [];
  /** @type {string[]} */ const never = [];
  /** @type {Record<string, TypePlace>} */ const typeAt = {};
  for (const t of d.catalogue) {
    if (!askable(P, t)) continue;
    if (!askedInSession(t)) { never.push(t.id); typeAt[t.id] = { where: "never" }; continue; }
    const serves = t.anyOf || [t.skill];
    const listed = typeRank(t.id, d);
    const here = listed && serves.includes(listed.skill) && P.skill(listed.skill);
    const home = here ? listed.skill : (P.skill(t.skill) ? t.skill : serves.find((s) => P.skill(s)) || t.skill);
    if (t.door) {
      const thyngd = t.bands[1] || 1;
      waiting.push({ type: t.id, skill: home, thyngd });
      typeAt[t.id] = { where: "waiting", thyngd };
      continue;
    }
    if (!queue.has(home)) queue.set(home, []);
    /** @type {any[]} */ (queue.get(home)).push({ t, rank: here ? listed.rank : Infinity });
  }
  for (const q of queue.values())
    q.sort((a, b) => (a.rank === b.rank ? /** @type {number} */ (catIndex.get(a.t.id)) - /** @type {number} */ (catIndex.get(b.t.id))
      : a.rank < b.rank ? -1 : 1));
  const inPlay = skillOrder.filter((s) => queue.has(s));
  const rankOf = (/** @type {string} */ s) => skillOrder.indexOf(s);
  const listedRank = (/** @type {string} */ id) => (typeRank(id, d) || { rank: d.catalogue.length }).rank;
  waiting.sort((a, b) => rankOf(a.skill) - rankOf(b.skill) || a.thyngd - b.thyngd || listedRank(a.type) - listedRank(b.type) ||
    /** @type {number} */ (catIndex.get(a.type)) - /** @type {number} */ (catIndex.get(b.type)));
  never.sort((a, b) => listedRank(a) - listedRank(b) || /** @type {number} */ (catIndex.get(a)) - /** @type {number} */ (catIndex.get(b)));
  const guidedOf = (/** @type {string} */ s) => {
    const o = d.order.find((x) => x.skill === s);
    return o && Number.isInteger(o.guided) && o.guided >= 1 ? o.guided : L.newTypesPerSitting;
  };

  /* -- the features ------------------------------------------------------------- */
  const feats = new Map(d.features.map((f) => [f.id, f]));
  const leaders = d.features.filter((f) => f.with == null || !feats.has(f.with));
  const groupOf = (/** @type {Feature} */ lead) =>
    [lead, ...d.features.filter((f) => f !== lead && f.with === lead.id && leaders.includes(lead))];
  const hasPlace = (/** @type {Feature} */ f) => !f.start && !f.eventOnly;
  /* The order of the tuning file, then any feature it leaves out. */
  const pending = [
    ...d.featureOrder.map((id) => feats.get(id)).filter((f) => f && leaders.includes(f) && hasPlace(f)),
    ...leaders.filter((f) => hasPlace(f) && !d.featureOrder.includes(f.id)),
  ].filter((f, i, all) => all.indexOf(f) === i).map((f) => /** @type {Feature} */ (f));

  /* -- where the pupil stands ---------------------------------------------------- */
  const met = new Set();                 // type ids
  const layouts = new Set();             // renderers met
  const gains = new Set();               // what open features give ("words", "reading")
  const open = new Set();                // feature ids explained
  const opened = new Set();              // skills open
  /** @type {Map<string, number>} */ const firstAt = new Map();
  /** @type {Map<string, number>} */ const doneAt = new Map();
  let done = 0;                          // skills whose guided types are finished
  let guidedOver = false;                // every skill has had its guided types
  /** @type {Map<string, number>} */ const featureSitting = new Map();
  const readOffered = new Set();

  /* Is a type still to come, as the pupil then stands? */
  const left = () => [...queue.values()].some((q) => q.some((e) => (e.t.needs || []).every((x) => gains.has(x))));
  /** @param {string} need @param {{ open: Set<string>, opened: Set<string>, done: number, met: number }} st */
  const needMet = (need, st) => {
    const r = readNeed(need);
    if (!r) return true;
    switch (r[0]) {
      case "feature": return st.open.has(r[1]) || !feats.has(r[1]);
      case "skill": return st.opened.has(r[1]) || !inPlay.includes(r[1]) || guidedOver;
      case "skillsDone": return st.done >= r[1] || guidedOver;
      case "skillsOpen": return st.opened.size >= r[1] || guidedOver;
      default: return st.met >= r[1] || !left();
    }
  };
  const explain = (/** @type {Feature} */ lead, /** @type {number} */ n) => {
    for (const f of groupOf(lead)) {
      open.add(f.id);
      featureSitting.set(f.id, n);
      for (const g of f.gives || []) gains.add(g);
    }
  };
  /** @type {string[]} */ const start = [];
  for (const f of leaders) if (f.start) { explain(f, 0); start.push(momentId(f.id, d.features)); }

  /** The next types of a skill, by the rules of a sitting; nothing is
      taken. @param {string} skill @param {number} max */
  const take = (skill, max) => {
    const out = [];
    const fresh = new Set();
    for (const e of queue.get(skill) || []) {
      if (out.length >= max) break;
      if (!(e.t.needs || []).every((x) => gains.has(x))) continue;          // it waits
      const isNew = !layouts.has(e.t.renderer) && !fresh.has(e.t.renderer);
      if (isNew && fresh.size >= L.newLayoutsPerSitting) break;             // and nothing jumps the line
      if (isNew) fresh.add(e.t.renderer);
      out.push(e.t);
    }
    return { types: out, layouts: [...fresh] };
  };
  const commit = (/** @type {string} */ skill, /** @type {Readonly<CatalogueEntry>[]} */ types) => {
    const q = /** @type {any[]} */ (queue.get(skill));
    for (const t of types) {
      q.splice(q.findIndex((e) => e.t === t), 1);
      met.add(t.id);
      layouts.add(t.renderer);
    }
  };

  /** @type {Sitting[]} */ const sittings = [];
  const cap = () => (sittings.length ? L.newTypesPerSitting : L.newTypesFirstSitting);

  /**
   * One sitting: its types are taken, then the features it carries.
   * @param {?string} skill @param {ReturnType<typeof take>} got @param {boolean} closes
   */
  const sit = (skill, got, closes) => {
    const n = sittings.length + 1;
    const before = { open: new Set(open), opened: new Set(opened), done, met: met.size };
    const readingBefore = gains.has("reading");
    const opens = !!skill && !opened.has(skill);
    if (skill) {
      commit(skill, got.types);
      if (opens) { opened.add(skill); firstAt.set(skill, n); }
      if (closes) { done++; doneAt.set(skill, n); }
    }
    const types = got.types.map((t) => t.id);
    /** @type {Sitting} */
    const s = { n, id: "", skill, opens, closes, types, steps: types.map(stepId), layouts: got.layouts,
      read: null, before: null, after: null };
    let count = 0, readingNow = readingBefore;
    for (const f of pending.slice()) {
      if (count >= L.scheduledPerSitting) break;
      if (s[f.beat]) continue;
      const st = f.beat === "before" ? before : { open, opened, done, met: met.size };
      if (!(f.needs || []).every((need) => needMet(need, st))) continue;
      s[f.beat] = momentId(f.id, d.features);
      pending.splice(pending.indexOf(f), 1);
      explain(f, n);
      if (f.beat === "before") {
        groupOf(f).forEach((x) => before.open.add(x.id));
        if (groupOf(f).some((x) => (x.gives || []).includes("reading"))) readingNow = true;
      }
      count++;
    }
    if (skill && readingNow && !readOffered.has(skill)) { s.read = skill; readOffered.add(skill); }
    s.id = sittingId(types, [s.before, s.after]);
    sittings.push(s);
    return s;
  };

  /* -- 1. skill by skill, each its guided types ----------------------------------- */
  for (const skill of inPlay) {
    let placed = 0;
    for (;;) {
      const quota = guidedOf(skill) - placed;
      if (quota <= 0) break;
      const got = take(skill, Math.min(cap(), quota));
      if (!got.types.length) break;
      placed += got.types.length;
      /* Its last guided sitting: the quota is full, or nothing more of the
         skill can be placed as the pupil then stands. */
      const more = () => {
        const rest = (queue.get(skill) || []).filter((e) => !got.types.includes(e.t));
        return rest.some((e) => (e.t.needs || []).every((x) => gains.has(x)));
      };
      const closes = placed >= guidedOf(skill) || !more();
      sit(skill, got, closes);
      if (closes) break;
    }
  }
  guidedOver = true;

  /* -- 2. one sitting from each skill in turn, until every feature is explained ---- */
  let turn = 0;
  const nextGroup = () => {
    for (let k = 0; k < inPlay.length; k++) {
      const skill = inPlay[(turn + k) % inPlay.length];
      const got = take(skill, cap());
      if (got.types.length) { turn = (turn + k + 1) % inPlay.length; return { skill, got }; }
    }
    return null;
  };
  while (pending.length) {
    const g = nextGroup();
    if (!g) break;
    sit(g.skill, g.got, false);
  }

  /* -- 2b. the types have run out: the TAIL --------------------------------------- */
  /** @type {string[]} */ const tail = [];
  const atEnd = { open, opened, done, met: Infinity };
  for (let more = true; more;) {
    more = false;
    for (const f of pending) {
      if (!(f.needs || []).every((need) => needMet(need, atEnd))) continue;
      pending.splice(pending.indexOf(f), 1);
      for (const x of groupOf(f)) { open.add(x.id); for (const g of x.gives || []) gains.add(g); }
      tail.push(momentId(f.id, d.features));
      more = true;
      break;
    }
  }

  /* -- 3. the rest: Ný tegund í dag -------------------------------------------------- */
  /** @type {RestGroup[]} */ const rest = [];
  for (let g = nextGroup(); g; g = nextGroup()) {
    commit(g.skill, g.got.types);
    if (!opened.has(g.skill)) opened.add(g.skill);
    const types = g.got.types.map((t) => t.id);
    rest.push({ id: `day:${types.join("+")}`, skill: g.skill, types, steps: types.map(stepId), layouts: g.got.layouts });
  }

  /* -- the answer --------------------------------------------------------------------- */
  sittings.forEach((s) => s.types.forEach((id) => { typeAt[id] = { where: "sitting", n: s.n }; }));
  rest.forEach((g, k) => g.types.forEach((id) => { typeAt[id] = { where: "rest", k }; }));
  const stuck = [...queue.values()].flat().map((e) => e.t.id);
  stuck.forEach((id) => { typeAt[id] = { where: "stuck" }; });

  /** @type {Moment[]} */
  const moments = leaders.map((f) => {
    const n = featureSitting.get(f.id);
    const id = momentId(f.id, d.features);
    return {
      id, feature: f.id, features: groupOf(f).map((x) => x.id), beat: f.beat,
      at: /** @type {Moment["at"]} */ (f.start ? "start" : n !== undefined ? "sitting" : tail.includes(id) ? "tail"
        : f.eventOnly ? "event" : "unplaced"),
      sitting: n !== undefined ? n : null, event: f.event || null,
    };
  });
  const when = (/** @type {Moment} */ x) => (x.sitting !== null ? x.sitting + (x.beat === "after" ? 0.5 : 0)
    : x.at === "tail" ? sittings.length + 1 + tail.indexOf(x.id) : Infinity);
  moments.sort((a, b) => (when(a) === when(b) ? 0 : when(a) < when(b) ? -1 : 1));
  /** @type {Record<string, ?number>} */ const featureAt = {};
  for (const f of d.features) featureAt[f.id] = featureSitting.has(f.id) ? /** @type {number} */ (featureSitting.get(f.id)) : null;

  return {
    sittings, m: sittings.length, start, tail, moments, rest, waiting, never,
    skills: inPlay.map((id) => ({ id, sitting: firstAt.get(id) ?? null, done: doneAt.get(id) ?? null })),
    typeAt, featureAt,
    unplaced: { features: pending.map((f) => f.id), types: stuck },
  };
}
