// @ts-check
/* Námsleiðin — how a new pupil is led into the program.

   A new pupil used to meet the whole of it at once: sixteen categories,
   about a hundred kinds of question, a new kind nearly every question, and
   every feature on the first day. Now there is a path of twenty sessions,
   "Lota 1 af 20" to "Lota 20 af 20", and the program opens itself along it:

     - one category ("stofa" to the pupil) at a time, nafnorð first, then
       lýsingarorð, then sagnorð, then the others;
     - one or two new kinds of question per session, never more;
     - the features one at a time: Lota dagsins and Blandað once the three
       first rooms have been met (after session 6), Villurnar mínar after
       session 8, the rest of the program with Kynning 2 after session 10,
       and the words — Orðin mín, the Orðakort, björgun — with Kynning 3
       after session 20, which ends the path.

   After the path, the kinds of question it did not reach open quietly, two
   per finished session (the trickle), until everything the pupil's year
   allows is open. Owner's decisions, December 2026 (docs/adr/0009).

   ---- the path -----------------------------------------------------------

   STEPS is the order. A pupil's path is the first PATH_LEN steps that have
   something they may be asked (their year, their switches, the
   administrator's ceiling): a year-8 pupil passes over the year-10 rooms,
   a year-10 pupil meets them and some year-8 extras move to the trickle.
   The first step that has a type of a category is that category's first
   session — its room opens when that session is done.

   Only the path's own session moves the pupil along it. A path session
   asks the step's new types first (worked example first, three or four of
   each) and fills the rest from what is open (core/today.js `planPath`).
   It counts when it is played to the end. A pupil away AWAY_DAYS days or
   more gets one review session first: nothing new, and it is not a step.

   Free practice — the picker, Lota dagsins, a Lesefni page, the Færnikort —
   is only ever in what the path has opened: `introGate` is a third layer
   on the curriculum policy (core/policy.js), applied in `effectivePolicy`
   (core/state.js). Not gated: an assignment (the teacher chose it) and a
   duel (both sides build the same questions from one seed).

   ---- who gets it --------------------------------------------------------

   `S.intro` = { n, d?, k2?, k3?, all? }: `n` path sessions finished (and
   after the path, every finished session — the trickle's clock); `d` the
   day of the last one; `k2`/`k3` whether Kynning 2/3 has been shown;
   `all: 1` once the pupil chose "Opna allt efni núna" in Stillingar. The
   teacher's button comes as `S.allowed.introOpen` (the server's ceiling,
   server/server.mjs). Written when a new learner's first run begins
   (`startIntro`, ui/tour.js). Without it — a pupil with progress from
   before, a teacher, an administrator — nothing is held back.

   Pure: no DOM, no clock, no random numbers. */

import { CATALOGUE } from "./catalogue.js";
import { SKILLS, skillById } from "./skills.js";
import { add, isObj, num } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Policy} Policy */
/** @typedef {"today"|"mixed"|"mine"|"sizes"|"duel"|"writing"|"badges"|"words"|"endless"} Feature */

/** The path's length, in sessions. */
export const PATH_LEN = 20;
/** A path session's length. */
export const PATH_SIZE = 10;
/** After the path, a finished session with at least this many answers
    moves the trickle on. */
export const INTRO_MIN = 5;
/** New types per session after the path. */
export const TRICKLE_PER = 2;
/** Away this many days or more: a review session first. */
export const AWAY_DAYS = 14;

/**
 * The order of the path: one or two types per step. A step whose types the
 * pupil may not be asked is passed over (see the head).
 * @type {ReadonlyArray<readonly string[]>}
 */
export const STEPS = Object.freeze([
  ["fill", "no_val"],                 // Nafnorð 🧱
  ["tbl_no", "no_beyging"],
  ["lo_samr", "lo_beyging"],          // Lýsingarorð 🎨
  ["lo_stig", "tbl_lo"],
  ["verbslot", "verb"],               // Sagnorð ⚙️
  ["tbl_so", "revform"],              //   → Lota dagsins, Blandað
  ["fn_eyda", "fn_stad"],             // Fornöfn
  ["govern", "fs_fsno"],              // Fallstjórn → Villurnar mínar
  ["parse", "gr_smella"],             // Orðflokkagreining
  ["umritun"],                        // Málbeiting → Kynning 2
  ["syntax", "setn_hlut"],            // Setningafræði (year 10)
  ["les_adal", "les_kort"],           // Lesskilningur
  ["st_y", "st_nn"],                  // Stafsetning
  ["or_merking", "or_eyda"],          // Orðaforði
  ["to_samr", "tbl_to"],              // Töluorð
  ["clause", "gerd_finna"],           // Setningagerðir (year 10)
  ["indecl", "ob_smella"],            // Óbeygjanleg orð
  ["fr_rod", "fr_vantar"],            // Frásögn
  ["tbl_fn", "fn_flokkar"],
  ["smidja", "villur"],
  ["fs_sogn", "fs_hreyf"],
  ["meaning", "or_heiti"],            //   → Kynning 3 (year 8)
  ["les_samantekt", "les_hluti"],
  ["st_stafur_ord", "st_merki"],
  ["or_samhengi", "or_ordtak"],
  ["sameina", "to_dags"],
  ["gr_flokka", "ob_tengiord"],
]);

/** When each feature opens: after this many path sessions (no later than
    the path's end, for a path cut short by a ceiling).
    @type {Readonly<Record<Feature, number>>} */
export const FEATURES = Object.freeze({
  today: 6,      // Lota dagsins
  mixed: 6,      // Blandað in the picker
  mine: 8,       // Villurnar mínar, Þrjár í röð on an error pattern
  sizes: 10,     // 15 and 20 questions
  duel: 10,      // Einvígi
  writing: 10,   // Ritun vikunnar
  badges: 10,    // badge windows (badges are won all along)
  words: 20,     // the words in learning, the Orðakort, björgun, hard words
  endless: 20,   // Endalaus lota (and its level, core/run.js ENDLESS)
});

/** The introduction modules and where on the path they come. */
export const MODULES = Object.freeze({ k2: 10, k3: 20 });

/** The placement round asks what the path's first sessions open — the
    rooms of nouns, adjectives and verbs. */
export const PLACEMENT_REACH = 6;

/* ---------- reading the record --------------------------------------------- */

/** `S.intro`, read safely. No record: nothing is held back.
    @param {?State} S */
export function introOf(S) {
  const r = S && isObj(S.intro) ? S.intro : null;
  const teacher = !!(S && isObj(S.allowed) && /** @type {any} */ (S.allowed).introOpen === true);
  if (!r) return { n: 0, d: /** @type {?string} */ (null), k2: true, k3: true, all: true, on: false };
  return {
    n: Math.max(0, Math.floor(num(r.n))),
    d: typeof r.d === "string" ? r.d : null,
    k2: r.k2 === 1, k3: r.k3 === 1,
    all: r.all === 1 || teacher,
    on: true,
  };
}

/** Can a type be asked under P? */
const askableType = (P, t) => !!t && P.type(t.id) &&
  (t.anyOf ? t.anyOf.some((x) => P.skill(x)) : P.skill(t.skill));
const typeOf = (id) => CATALOGUE.find((t) => t.id === id);
const skillOfType = (id) => { const t = typeOf(id); return t ? t.skill : null; };

/**
 * The pupil's path: the first PATH_LEN steps with something they may be
 * asked under `P` (the full policy: ceiling AND switches), each cut to the
 * types they may be asked.
 * @param {Policy} P @returns {string[][]}
 */
export function pathOf(P) {
  const out = [];
  for (const s of STEPS) {
    const ok = s.filter((id) => askableType(P, typeOf(id)));
    if (ok.length) out.push(ok);
    if (out.length >= PATH_LEN) break;
  }
  return out;
}

/** What opens after the path, in order: the steps it did not reach, then
    every other type by weight. @param {Policy} P @param {string[][]} path */
export function trickleOf(P, path) {
  const inPath = new Set(path.flat());
  const rest = STEPS.flat().filter((id) => !inPath.has(id));
  const named = new Set([...inPath, ...rest]);
  const others = CATALOGUE.filter((t) => !named.has(t.id))
    .sort((a, b) => (b.weight || 0) - (a.weight || 0)).map((t) => t.id);
  return [...rest, ...others].filter((id) => askableType(P, typeOf(id)));
}

/** A feature's or a module's session, on this pupil's path. */
const atOf = (at, path) => Math.min(at, path.length);

/** Days from a to b ("YYYY-MM-DD"). */
function daysApart(a, b) {
  const t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(b) - t(a)) / 86400000);
}

/**
 * Where the pupil stands. `P`: the full policy. `today`: "YYYY-MM-DD".
 * @param {?State} S @param {Policy} P @param {?string} [today]
 */
export function pathState(S, P, today = null) {
  const rec = introOf(S);
  const path = pathOf(P);
  const len = path.length;
  const onPath = rec.on && !rec.all && rec.n < len;
  const away = onPath && rec.n > 0 && !!rec.d && !!today && daysApart(rec.d, today) >= AWAY_DAYS;
  return {
    rec, path, len, onPath, away,
    /** The number of the next path session (1-based), or 0. */
    next: onPath ? rec.n + 1 : 0,
    /** What it opens: nothing in a review session after a break. */
    nextTypes: onPath && !away ? path[rec.n] : /** @type {string[]} */ ([]),
  };
}

/**
 * The types open, or null when everything is.
 * `during`: for the path's own session, which asks its step's types too.
 * @param {?State} S @param {Policy} P @param {{during?: boolean, today?: ?string}} [o]
 * @returns {?Set<string>}
 */
export function openTypes(S, P, { during = false, today = null } = {}) {
  const st = pathState(S, P, today);
  const { rec, path } = st;
  if (rec.all) return null;
  const out = new Set(path.slice(0, Math.min(rec.n, path.length)).flat());
  if (during && st.onPath) st.nextTypes.forEach((t) => out.add(t));
  if (rec.n > path.length) {
    const tr = trickleOf(P, path);
    const m = (rec.n - path.length) * TRICKLE_PER;
    if (m >= tr.length) return null;
    tr.slice(0, m).forEach((t) => out.add(t));
  } else if (rec.n === path.length && !trickleOf(P, path).length) return null;
  return out;
}

/** Is everything open? @param {?State} S @param {Policy} P */
export const introDone = (S, P) => !openTypes(S, P);

/** Is feature `id` open? @param {?State} S @param {Policy} P @param {Feature} id */
export function feature(S, P, id) {
  const rec = introOf(S);
  if (rec.all) return true;
  return rec.n >= atOf(FEATURES[id], pathOf(P));
}

/**
 * The policy `P` with only what the path has opened (see the head).
 * `during`: the path's own session. `reach`: as though this many path
 * sessions were done (the placement round). If what is open leaves nothing
 * to ask (before the first path session, or a ceiling that leaves none of
 * it), the next step is opened, and the next, so that the program is never
 * empty: the Æfa page and the Færnikort show the rooms by `rooms`, not by
 * this.
 * @param {Policy} P @param {?State} S
 * `full`: the policy the path is worked out from, when `P` is another
 * (a session asked for by name opens the pupil's own switches for its
 * types; the path stays the pupil's).
 * @param {{during?: boolean, reach?: number, today?: ?string, full?: Policy}} [o]
 * @returns {Policy}
 */
export function introGate(P, S, { during = false, reach = undefined, today = null, full = P } = {}) {
  const rec = introOf(S);
  if (rec.all) return P;
  const path = pathOf(full);
  const open = reach !== undefined ? new Set(path.slice(0, reach).flat()) : openTypes(S, full, { during, today });
  if (!open) return P;
  for (let k = 0; ![...open].some((id) => askableType(P, typeOf(id))) && k < path.length; k++)
    path[k].forEach((t) => open.add(t));
  const skills = new Set(CATALOGUE.filter((t) => open.has(t.id)).map((t) => t.skill));
  return {
    ...P,
    skill: (id) => skills.has(id) && P.skill(id),
    type: (id) => open.has(id) && P.type(id),
  };
}

/**
 * Every category, and when its room opens: `at` its first path session
 * (1-based), `open` whether that session is done, `fresh` whether it opened
 * in the last path session (the "Ný stofa" mark). A category the path never
 * reaches has `at` null, and is open once its first type is.
 * @param {?State} S @param {Policy} P
 * @returns {Record<string, {at: ?number, open: boolean, fresh: boolean}>}
 */
export function rooms(S, P) {
  const rec = introOf(S);
  const path = pathOf(P);
  const open = openTypes(S, P);
  /** @type {Record<string, {at: ?number, open: boolean, fresh: boolean}>} */
  const out = {};
  for (const s of SKILLS) {
    const k = path.findIndex((step) => step.some((id) => skillOfType(id) === s.id));
    const at = k < 0 ? null : k + 1;
    const isOpen = !open || CATALOGUE.some((t) => t.skill === s.id && open.has(t.id));
    out[s.id] = { at, open: isOpen, fresh: rec.on && !rec.all && at !== null && at === rec.n };
  }
  return out;
}

/* ---------- moving along ----------------------------------------------------- */

/**
 * @typedef {{away: boolean, rooms: string[], types: string[], features: Feature[],
 *            module: ?("k2"|"k3"), all: boolean, step: number}} Opened
 */

/**
 * A session is over: move the path (or the trickle) on. `r`: the finished
 * session — `path` set on the path's own session (control/session.js),
 * `i` answered, `n` asked for, `early`. Returns what it opened, for the
 * summary, or null.
 * @param {State} S @param {Policy} P
 * @param {{i: number, n?: number, early?: boolean, placement?: any, path?: ?{away?: boolean}}} r
 * @param {string} today
 * @returns {?Opened}
 */
export function noteIntroSession(S, P, r, today) {
  const st = pathState(S, P, today);
  const { rec, path } = st;
  if (!rec.on || rec.all || !r || r.placement || !openTypes(S, P)) return null;
  const before = openTypes(S, P);
  const roomsBefore = rooms(S, P);
  if (st.onPath) {
    /* Only the path's own session, played to the end. */
    if (!r.path || r.early || !(r.i >= (r.n || PATH_SIZE))) return null;
    if (r.path.away) {
      S.intro = /** @type {any} */ ({ ...S.intro, d: today });
      return { away: true, rooms: [], types: [], features: [], module: null, all: false, step: rec.n };
    }
  } else if (!(r.i >= INTRO_MIN)) return null;
  const n = rec.n + 1;
  S.intro = /** @type {any} */ ({ ...S.intro, n, d: today });
  const after = openTypes(S, P);
  const types = after ? [...after].filter((t) => !(before && before.has(t))) : [];
  const roomsAfter = rooms(S, P);
  const newRooms = SKILLS.map((s) => s.id).filter((id) => roomsAfter[id].open && !roomsBefore[id].open);
  const features = n <= path.length
    ? /** @type {Feature[]} */ (Object.keys(FEATURES)).filter((f) => atOf(FEATURES[f], path) === n) : [];
  return { away: false, rooms: newRooms, types, features, module: moduleDue(S, P), all: !after, step: n };
}

/** Are the words paused (FEATURES.words)? For core/wordknowledge.js, which
    has no policy at hand: by the count alone, so a path a ceiling cut
    short keeps them paused to its usual end. @param {?State} S */
export function wordsPaused(S) {
  const r = introOf(S);
  return r.on && !r.all && r.n < FEATURES.words;
}

/** The module owed now: "k2" after session 10, "k3" after 20 (or the
    path's end). @param {?State} S @param {Policy} P @returns {?("k2"|"k3")} */
export function moduleDue(S, P) {
  const rec = introOf(S);
  if (!rec.on || rec.all) return null;
  const path = pathOf(P);
  if (!rec.k2 && rec.n >= atOf(MODULES.k2, path)) return "k2";
  if (!rec.k3 && rec.n >= atOf(MODULES.k3, path)) return "k3";
  return null;
}

/** Module `k` has been shown (or skipped). @param {State} S @param {"k2"|"k3"} k */
export function noteModule(S, k) {
  if (isObj(S.intro)) S.intro = /** @type {any} */ ({ ...S.intro, [k]: 1 });
}

/** "Opna allt efni núna" (Stillingar). @param {State} S */
export function openAll(S) {
  if (isObj(S.intro)) S.intro = /** @type {any} */ ({ ...S.intro, all: 1 });
}

/** A new pupil's first run has begun (ui/tour.js `begin`): the path starts.
    @param {State} S */
export function startIntro(S) {
  if (S && !isObj(S.intro)) S.intro = { n: 0 };
}

/* ---------- the words ------------------------------------------------------- */

/** "Nafnorð 🧱" */
export const skillName = (id) => { const s = skillById(id); return s ? `${s.nm} ${s.ico}` : id; };
const plural = (k, one, many) => (k % 10 === 1 && k % 100 !== 11 ? one : many);

/** What the summary says when a feature opens. */
export const FEATURE_TEXT = {
  today: "Lota dagsins er nú opin á síðunni Æfa.",
  mixed: "Nú geturðu líka valið Blandað.",
  mine: "Villurnar mínar eru opnar: þar æfir þú það sem fer oftast úrskeiðis.",
};

/** One line for what a session opened. @param {?Opened} o */
export function openedLine(o) {
  if (!o) return "";
  if (o.away) return "Upprifjuninni er lokið. Næsta lota á námsleiðinni opnar nýtt efni.";
  if (o.all) return "Nú er allt efnið opið!";
  const parts = [];
  if (o.rooms.length) parts.push(`${plural(o.rooms.length, "Ný stofa opnaðist", "Nýjar stofur opnuðust")}: ${o.rooms.map(skillName).join(", ")}. Þú finnur hana á Færnikortinu.`);
  else if (o.types.length) parts.push(`${o.types.length} ${plural(o.types.length, "ný tegund spurninga bættist", "nýjar tegundir spurninga bættust")} við.`);
  for (const f of o.features) if (FEATURE_TEXT[f]) parts.push(FEATURE_TEXT[f]);
  return parts.join(" ");
}

/** "Næst: Fallstjórn ⚖️" — what the next path session brings.
    @param {ReturnType<typeof pathState>} st */
export function nextLine(st) {
  if (!st.onPath) return "";
  if (st.away) return "Næst: upprifjun eftir hléið";
  const k = st.next - 1;
  const opened = new Set(st.path.slice(0, k).flat().map(skillOfType));
  const room = st.nextTypes.map(skillOfType).find((s) => s && !opened.has(s));
  if (room) return `Næst: ${skillName(room)}`;
  const m = st.nextTypes.length;
  return `Næst: ${m} ${plural(m, "ný tegund spurninga", "nýjar tegundir spurninga")}`;
}

/* ---------- the slice ----------------------------------------------------- */

/** @param {any} raw */
function cleanIntro(raw) {
  /** @type {{n: number, d?: string, k2?: 1, k3?: 1, all?: 1}} */
  const out = { n: Math.max(0, Math.min(1000, Math.floor(num(raw && raw.n)))) };
  if (raw && typeof raw.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.d)) out.d = raw.d;
  if (raw && raw.k2 === 1) out.k2 = 1;
  if (raw && raw.k3 === 1) out.k3 = 1;
  if (raw && raw.all === 1) out.all = 1;
  return out;
}

/** `S.intro`, or null: no path (everything open). @type {import("../types").Slice} */
export const introSlice = {
  key: "intro",
  blank: () => null,
  migrate: (raw) => (isObj(raw) ? cleanIntro(raw) : null),
  /* Sessions finished on either device all count; shown or opened on
     either is shown or open; the later day. */
  merge(base, local, remote) {
    if (!isObj(local) && !isObj(remote)) return null;
    const b = isObj(base) ? base : {}, l = isObj(local) ? local : b, r = isObj(remote) ? remote : b;
    /** @type {any} */
    const out = cleanIntro({ n: add(b.n, l.n, r.n) });
    const d = [l.d, r.d].filter((x) => typeof x === "string").sort().pop();
    if (d) out.d = d;
    for (const k of ["k2", "k3", "all"]) if (l[k] === 1 || r[k] === 1) out[k] = 1;
    return out;
  },
  clean: (value) => (isObj(value) ? cleanIntro(value) : null),
  ownText: false,
};
