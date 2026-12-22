// @ts-check
/* Leiðarvísir, worked out: the pupil's look-up page for how the program
   works (#284, spec section 8), as a model with no screen.

   The page is GENERATED, every time, from the same declarations the guide
   is computed from (core/guide.js `DECLARATIONS`: the catalogue's question
   types, the features, the tuning file's order and words), the pupil's
   policy and the pupil's record. Nothing about a feature or a question
   type is written down here, so the page cannot go stale: add a feature or
   a question type and it is on the page with no edit to this file or to
   ui/leidarvisir.js, which draws what this returns and decides nothing.

   ---- the model (`lookupModel`) ------------------------------------------------

     guide     how the pupil stands to Námsleiðin:
                 "none"      no record: never had a guide, nothing held back
                 "on"        on the guide, sittings still to come
                 "finished"  the guided part is over (Ný tegund í dag goes on)
                 "opened"    had a guide and everything was opened
     features  "Forritið": every declared feature exactly once, as groups —
               one group per teaching moment, the leading feature first and
               those explained `with` it after it — in the order of the
               pupil's path (the start, the sittings, then those that come
               only on their event). Each group has its state for this
               pupil; each feature its name and explanation
               (TEXTS.features), where it lives (the tab and pane of its
               spotlight target) and whether it may be shown ("Sýna mér":
               only a feature that is open for the pupil).
     skills    "Tegundir spurninga": every question type the pupil's policy
               allows exactly once, by flokkur in the guide's order, with
               its name and one-line description from the catalogue
               (`nm`, `ds`) and when it comes. Every one has an example to
               look at, met or not: reading ahead is allowed, and looking
               changes nothing (ui/guide.js `previewElement`).
     map       "Leiðin": the path and the pupil's standing on it, for the
               player's map (ui/guide.js `mapElement`), with "Kynningaráfangi N af M"
               or "Námsleiðinni er lokið"; null for a pupil who never had a
               guide, and for one who opened everything (no path leads them).

   WHERE A FEATURE LIVES is in ui/guide-targets.js (`TARGETS`: the tab and
   pane of every spotlight key). core/ does not import ui/, so the registry
   is PASSED IN (`o.targets`); without it a feature simply has no place
   written beside it.

   `filterLookup(model, query)` is the page's search: the same model with
   only what matches, in names, descriptions, places and the flokkur's name.

   Pure: no DOM, no clock, no random numbers; reads `S` and changes nothing.
   Must not import core/state.js (the caller passes the FULL policy,
   core/state.js `fullPolicy`, as everything on the guide does). */

import { DECLARATIONS, computePath, askable, fillText, fillCount } from "./guide.js";
import { TEXTS } from "./guide-tuning.js";
import { guideOf, standing, pathFor } from "./guide-record.js";
import { mapStanding } from "./guide-flow.js";
import { mapModel } from "./guide-map.js";
import { skillById } from "./skills.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("./guide.js").Declarations} Declarations */
/** @typedef {import("./guide.js").GuidePolicy} GuidePolicy */
/** @typedef {import("./guide.js").Path} Path */
/** @typedef {import("./features.js").Feature} Feature */

/**
 * Where a spotlight target is (ui/guide-targets.js `TARGETS`).
 * @typedef {Readonly<Record<string, Readonly<{ view: ?string, pane?: string, when?: string }>>>} Targets
 */

/** @typedef {"open"|"explained"|"sitting"|"soon"|"event"|"later"} FeatureState */
/** @typedef {"open"|"met"|"sitting"|"today"|"door"|"never"|"later"} TypeState */

/**
 * One feature on the page.
 * @typedef {object} LookupFeature
 * @property {string} id
 * @property {string} name
 * @property {string} text        its explanation
 * @property {string} target      its spotlight key
 * @property {?string} view       the tab it is on, or null
 * @property {?string} pane       the pane inside that tab, or null
 * @property {string} where       "Merki og framvinda › Orðasafn", or ""
 * @property {string} whereText   "Hvar: …", or ""
 * @property {boolean} show       it may be shown ("Sýna mér"): it is open for the pupil
 */

/**
 * One teaching moment: the features explained together.
 * @typedef {object} LookupGroup
 * @property {string} moment      "feature:<leading feature id>"
 * @property {FeatureState} state
 * @property {string} stateText   "" for a pupil nothing is held back for
 * @property {?number} n          the sitting that explains it, when that is what the state says
 * @property {?string} event      the event that brings it about, if it has one
 * @property {LookupFeature[]} features
 */

/**
 * One question type on the page.
 * @typedef {object} LookupType
 * @property {string} id
 * @property {string} name
 * @property {string} text        its one-line description
 * @property {TypeState} state
 * @property {string} stateText   "" for a pupil nothing is held back for
 * @property {boolean} met        the pupil has met it (true when nothing is held back)
 * @property {?number} n          the sitting it comes in, when that is what the state says
 * @property {?number} thyngd     the þyngd that opens it, for a type behind a door
 */

/**
 * @typedef {object} LookupSkill
 * @property {string} skill
 * @property {string} name
 * @property {string} ico
 * @property {number} total
 * @property {number} met
 * @property {string} countText   "4 tegundir", and for a pupil on the guide "2 af 4 komnar"
 * @property {LookupType[]} types
 */

/**
 * @typedef {object} LookupModel
 * @property {"none"|"on"|"finished"|"opened"} guide
 * @property {LookupGroup[]} features
 * @property {LookupSkill[]} skills
 * @property {?{ path: Path, standing: ReturnType<typeof mapStanding>, label: string, finished: boolean }} map
 * @property {string} note        why there is no map, for a pupil who opened everything; else ""
 * @property {{ features: number, types: number }} counts
 */

const T = TEXTS.lookup;

/** Where a target is, in words. @param {string} key @param {?Targets} targets */
function placeOf(key, targets) {
  const t = targets && Object.prototype.hasOwnProperty.call(targets, key) ? targets[key] : null;
  if (!t) return { view: null, pane: null, where: "" };
  /** @type {Record<string, string>} */ const views = T.views, panes = T.panes, whens = T.when;
  const pane = t.pane || null;
  const main = t.view ? [views[t.view] || t.view, pane ? panes[pane] || pane : ""].filter(Boolean).join(" › ")
    : t.when === "guide" ? "" : T.top;
  const when = t.when && whens[t.when] ? whens[t.when] : "";
  return { view: t.view || null, pane, where: [main, when].filter(Boolean).join(", ") };
}

/** The skills in the guide's order: the tuning file's, then any it leaves out.
    @param {Declarations} d @returns {string[]} */
function skillOrder(d) {
  /** @type {string[]} */ const out = [];
  for (const s of [...d.order.map((o) => o.skill), ...d.skills, ...d.catalogue.map((t) => t.skill)])
    if (!out.includes(s)) out.push(s);
  return out;
}

/** The skill each type is taught with on a path. @param {Path} path */
function homes(path) {
  /** @type {Map<string, string>} */ const home = new Map();
  for (const s of path.sittings) for (const t of s.types) if (s.skill) home.set(t, s.skill);
  for (const g of path.rest) for (const t of g.types) home.set(t, g.skill);
  for (const w of path.waiting) home.set(w.type, w.skill);
  return home;
}

/**
 * The page's model for one pupil. See the head.
 * @param {?State} S
 * @param {GuidePolicy} P   the FULL policy (core/state.js `fullPolicy`)
 * @param {?string} [today] "YYYY-MM-DD"
 * @param {{ targets?: ?Targets, d?: Declarations }} [o]
 * @returns {LookupModel}
 */
export function lookupModel(S, P, today = null, { targets = null, d = DECLARATIONS } = {}) {
  const v = guideOf(S);
  const st = standing(S, P, today, d);
  /* The pupil's own path while the guide leads them; otherwise the path of
     their policy, for the ORDER of things only: nothing is held back. */
  const path = st.on && st.path ? st.path : v.exists && !v.on ? pathFor(S, P, d) : computePath(P, d);
  /** @type {LookupModel["guide"]} */
  const guide = !v.exists ? "none" : !st.on ? "opened" : st.finished ? "finished" : "on";
  const held = st.on;
  const nextN = st.next ? st.next.sitting.n : Infinity;

  /* ---- Forritið ---- */
  const feats = new Map(d.features.map((f) => [f.id, f]));
  const told = new Set(v.told);
  /** @type {LookupGroup[]} */ const groups = [];
  const seen = new Set();
  /** @param {string} moment @param {string[]} ids */
  const addGroup = (moment, ids) => {
    const mine = ids.filter((id) => feats.has(id) && !seen.has(id));
    if (!mine.length) return;
    mine.forEach((id) => seen.add(id));
    const lead = /** @type {Feature} */ (feats.get(mine[0]));
    const open = !held || !!lead.start || told.has(moment);
    const at = path.featureAt[lead.id];
    /** @type {FeatureState} */ let state = "open";
    let stateText = "", /** @type {?number} */ n = null;
    if (held && open) { state = "explained"; stateText = T.feature.explained; }
    else if (held && typeof at === "number" && at > 0 && at >= nextN) {
      state = "sitting"; n = at;
      stateText = fillText(lead.event ? T.feature.sittingOrEvent : T.feature.sitting, { n });
    } else if (held && (typeof at === "number" || path.tail.includes(moment))) { state = "soon"; stateText = T.feature.soon; }
    else if (held && lead.event) {
      /** @type {Record<string, string>} */ const ev = T.events;
      state = "event"; stateText = ev[lead.event] || ev.other;
    } else if (held) { state = "later"; stateText = T.feature.later; }
    groups.push({
      moment, state, stateText, n, event: lead.event || null,
      features: mine.map((id) => {
        const f = /** @type {Feature} */ (feats.get(id));
        const w = d.texts.features[id] || { nm: id, text: "" };
        const place = placeOf(f.target, targets);
        return { id, name: w.nm || id, text: w.text || "", target: f.target, view: place.view, pane: place.pane,
          where: place.where, whereText: place.where ? fillText(T.where, { place: place.where }) : "", show: open };
      }),
    });
  };
  /* The path's order: the start, the sittings, the rest. A moment whose
     sitting is known sorts by it; the others keep the path's order after. */
  const placed = path.moments.filter((m) => typeof m.sitting === "number");
  const others = path.moments.filter((m) => typeof m.sitting !== "number");
  for (const m of [...placed].sort((a, b) => /** @type {number} */ (a.sitting) - /** @type {number} */ (b.sitting)))
    addGroup(m.id, m.features);
  for (const m of others) addGroup(m.id, m.features);
  /* Whatever the path does not name is still a feature of the program. */
  for (const f of d.features) {
    if (seen.has(f.id)) continue;
    const lead = f.with && feats.has(f.with) ? f.with : f.id;
    addGroup(`feature:${lead}`, [lead, ...d.features.filter((x) => x.with === lead).map((x) => x.id)]);
  }

  /* ---- Tegundir spurninga ---- */
  const home = homes(path);
  const met = held && st.met ? st.met : null;
  const queued = new Set(st.queue);
  const order = skillOrder(d);
  /** @type {Map<string, LookupType[]>} */ const bySkill = new Map();
  /** The rank of a type on the page: the tuning file's, then the catalogue's. */
  const rank = new Map();
  d.order.forEach((o) => o.types.forEach((id, i) => { if (!rank.has(id)) rank.set(id, i); }));
  d.catalogue.forEach((t, i) => { if (!rank.has(t.id)) rank.set(t.id, 1e6 + i); });
  for (const t of d.catalogue) {
    if (!askable(P, t)) continue;
    const listed = d.order.find((o) => o.types.includes(t.id));
    const skill = home.get(t.id) || (listed ? listed.skill : t.skill);
    const place = path.typeAt[t.id] || { where: "stuck" };
    /** @type {TypeState} */ let state = "open";
    let stateText = "", /** @type {?number} */ n = null, /** @type {?number} */ thyngd = null;
    if (met) {
      if (met.has(t.id)) { state = "met"; stateText = T.type.met; }
      else if (place.where === "never") { state = "never"; stateText = T.type.never; }
      else if (place.where === "sitting" && place.n >= nextN) {
        state = "sitting"; n = place.n; stateText = fillText(T.type.sitting, { n });
      } else if (place.where === "waiting" && !queued.has(t.id)) {
        state = "door"; thyngd = place.thyngd; stateText = fillText(T.type.door, { x: thyngd });
      } else if (place.where === "stuck") { state = "later"; stateText = T.type.later; }
      else { state = "today"; stateText = fillText(T.type.today, { what: TEXTS.labels.newToday }); }
    }
    if (!bySkill.has(skill)) bySkill.set(skill, []);
    /** @type {LookupType[]} */ (bySkill.get(skill)).push({
      id: t.id, name: t.nm || t.id, text: t.ds || "", state, stateText,
      met: !met || met.has(t.id), n, thyngd,
    });
  }
  /** @type {LookupSkill[]} */ const skills = [];
  for (const id of [...order, ...[...bySkill.keys()].filter((s) => !order.includes(s))]) {
    const types = bySkill.get(id);
    if (!types || !types.length) continue;
    types.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    const sk = skillById(id);
    const total = types.length, k = types.filter((t) => t.met).length;
    const count = total === 1 ? T.countOne : fillText(T.count, { n: total });
    skills.push({
      skill: id, name: sk ? sk.nm : id, ico: (sk && sk.ico) || "", total, met: k,
      countText: met ? `${count} · ${fillCount(k, T.countMetOne, T.countMet, { k, n: total })}` : count,
      types,
    });
  }

  /* ---- Leiðin ---- */
  /** @type {LookupModel["map"]} */ let map = null;
  if (st.on && st.path) {
    const ms = mapStanding(S, st);
    const mm = mapModel(st.path, ms);
    map = { path: st.path, standing: ms, label: mm.label, finished: mm.finished };
  }

  return {
    guide, features: groups, skills, map,
    note: guide === "opened" ? T.opened : "",
    counts: { features: groups.reduce((a, g) => a + g.features.length, 0), types: skills.reduce((a, s) => a + s.total, 0) },
  };
}

/* ---------- the search ---------------------------------------------------------- */

/** Text as the search compares it: lower case, and the Icelandic letters
    folded, so "thyngd" finds „þyngd“ and "aefa" finds „æfa“.
    @param {string} s */
export function fold(s) {
  return String(s || "").toLowerCase()
    .replace(/þ/g, "th").replace(/ð/g, "d").replace(/æ/g, "ae").replace(/ö/g, "o")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ").trim();
}

/**
 * The model with only what matches `query`: every word of the query must be
 * found in a feature's name, explanation or place (the whole group stays:
 * its features are explained together), or in a question type's name or
 * description or the name of its flokkur. An empty query is the model
 * itself. `counts` are those of what is left; the map is never filtered.
 * @param {LookupModel} model @param {string} query @returns {LookupModel}
 */
export function filterLookup(model, query) {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return model;
  const hit = (/** @type {string[]} */ ...texts) => { const all = fold(texts.join(" ")); return words.every((w) => all.includes(w)); };
  const features = model.features.filter((g) => g.features.some((f) => hit(f.name, f.text, f.where)));
  const skills = model.skills.map((s) => {
    const types = s.types.filter((t) => hit(t.name, t.text, s.name));
    return { ...s, types };
  }).filter((s) => s.types.length);
  return {
    ...model, features, skills,
    counts: { features: features.reduce((a, g) => a + g.features.length, 0), types: skills.reduce((a, s) => a + s.types.length, 0) },
  };
}

/** "1 niðurstaða", "12 niðurstöður", "21 niðurstaða", or that nothing was found.
    @param {LookupModel} filtered */
export function foundText(filtered) {
  const n = filtered.counts.features + filtered.counts.types;
  return n === 0 ? T.none : fillCount(n, T.foundOne, T.found, { n });
}
