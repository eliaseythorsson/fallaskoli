// @ts-check
/* Kynning efnis — the gradual introduction of a new pupil.

   A new pupil used to meet the whole of the program at once: sixteen
   categories and about a hundred kinds of question, a new kind nearly every
   question, for weeks. Now the program opens itself one room at a time:
   nafnorð first, then lýsingarorð, then sagnorð, then the others, and inside
   each room a few kinds of question first and the rest later. By the
   nineteenth session (eighteen finished) everything the pupil's year allows is open.

   ---- what opens when ---------------------------------------------------------

   INTRO_STEPS: each step opens some question types once `at` sessions are
   finished. Cumulative: at five finished sessions every step with `at` ≤ 5 is
   open. A step's types are filed under their categories (core/catalogue.js
   `skill`), so a category — a "stofa" to the pupil — opens with its first
   type. Every type no step names (the year-9 and year-10 types, the
   server-graded ones, the rarer kinds) opens with the last step, INTRO_END.

   The order is the owner's (December 2026): the three core rooms first —
   Nafnorð (sessions 1–2), Lýsingarorð (from 3), Sagnorð (from 5) — then
   Fornöfn, Fallstjórn, Orðflokkagreining, Orðaforði, Lesskilningur,
   Stafsetning, Töluorð, Óbeygjanleg orð, Málbeiting, Frásögn and the year-10
   rooms. Never more than one new room in a step, and seldom more than three
   new kinds of question: a new kind comes with its worked example
   (core/examples.js), and one or two of those a session is enough.

   ---- how it limits ----------------------------------------------------------

   `introGate` is a third layer on top of the policy (core/policy.js): the
   ceiling AND the pupil's own switches AND what the introduction has opened.
   Like the ceiling, it only ever takes away. Everything that asks
   `effectivePolicy` (core/state.js) — Lota dagsins, the picker, mixed
   sessions, reviews, the error patterns, duels' topic list — sees the gated
   policy. What it does NOT gate, on purpose:

     - a session asked for by name: "Æfa þetta" on a Lesefni page and a node
       of the Færnikort (core/run.js `typesPolicy`). The pupil chose it.
     - an assignment: the teacher chose it (core/assignment.js).
     - a duel's questions (core/duel.js): both sides must build the same
       questions from one seed.
     - the switches in Stillingar, which show what may be switched.

   If the gate would leave nothing to ask (a ceiling that allows only
   Setningafræði, say), the next steps open until something can be asked:
   the introduction never empties the program.

   ---- who gets it ------------------------------------------------------------

   `S.intro` = { n, all? }: `n` sessions finished with at least INTRO_MIN
   answers (the placement round is not one), `all: 1` once everything is open
   — by reaching INTRO_END, or by "Opna allt efni núna" in Stillingar.
   It is written when a new pupil's first run begins (`startIntro`,
   ui/tour.js): a learner with no progress at all. Without it — a pupil with
   progress from before, a teacher, an administrator — nothing is held back.

   The placement round asks the first three rooms only (`PLACEMENT_REACH`,
   ui/tour.js): twelve questions on nouns, adjectives and verbs instead of
   one or two on every category. The other categories get their level from
   it as before (core/placement.js `placementResult`, `others`).

   Pure: no DOM, no clock, no random numbers. */

import { CATALOGUE } from "./catalogue.js";
import { SKILLS, skillById } from "./skills.js";
import { add, isObj, num } from "./slicerules.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Policy} Policy */

/** A finished session counts when it has at least this many answers. */
export const INTRO_MIN = 5;

/**
 * The steps, in order. `at`: finished sessions before it opens. `types`:
 * the question types it opens.
 * @type {ReadonlyArray<{at: number, types: readonly string[]}>}
 */
export const INTRO_STEPS = Object.freeze([
  /* Nafnorð: a noun into its slot, then the case chosen. */
  { at: 0, types: ["fill", "no_val"] },
  { at: 1, types: ["tbl_no"] },
  /* Lýsingarorð */
  { at: 2, types: ["lo_samr", "lo_stig"] },
  { at: 3, types: ["tbl_lo", "lo_beyging"] },
  /* Sagnorð */
  { at: 4, types: ["verbslot", "verb"] },
  { at: 5, types: ["tbl_so", "no_beyging"] },
  /* Fornöfn */
  { at: 6, types: ["fn_eyda", "fn_stad", "tbl_fn"] },
  /* Fallstjórn, and the reverse analysis of the three first rooms */
  { at: 7, types: ["govern", "fs_fsno", "revform"] },
  /* Orðflokkagreining */
  { at: 8, types: ["gr_smella", "parse"] },
  /* Orðaforði */
  { at: 9, types: ["or_merking", "meaning", "or_eyda"] },
  /* Lesskilningur */
  { at: 10, types: ["les_adal", "les_kort", "les_samantekt"] },
  /* Stafsetning, and more of Fallstjórn */
  { at: 11, types: ["st_nn", "st_y", "st_stafur_ord", "fs_sogn", "fs_hreyf"] },
  /* Töluorð, and the kinds of pronoun */
  { at: 12, types: ["to_samr", "to_val", "tbl_to", "fn_flokkar"] },
  /* Óbeygjanleg orð, and sorting words into classes */
  { at: 13, types: ["indecl", "ob_smella", "ob_tengiord", "gr_flokka"] },
  /* Málbeiting */
  { at: 14, types: ["villur", "smidja"] },
  /* Frásögn, idioms; Setningafræði (year 10) */
  { at: 15, types: ["fr_rod", "fr_vantar", "or_heiti", "or_ordtak", "syntax", "setn_hlut"] },
  /* More of Orðaforði, Stafsetning and Lesskilningur */
  { at: 16, types: ["or_samhengi", "st_nn_greinir", "st_merki", "les_hluti", "les_setning"] },
  /* More of Málbeiting, Töluorð, Frásögn; Setningagerðir (year 10) */
  { at: 17, types: ["umritun", "sameina", "to_dags", "to_flt", "fr_setning", "clause", "gerd_finna"] },
]);

/** From this many finished sessions everything is open. */
export const INTRO_END = 18;

/** The placement round asks what the introduction opens in its first
    sessions — the rooms of nouns, adjectives and verbs. */
export const PLACEMENT_REACH = 5;

/** `S.intro`, read safely. @param {?State} S @returns {{n: number, all: boolean}} */
export function introOf(S) {
  const r = S && isObj(S.intro) ? S.intro : null;
  if (!r) return { n: 0, all: true };       // no record: nothing is held back
  return { n: Math.max(0, Math.floor(num(r.n))), all: r.all === 1 };
}

/** Is everything open for this pupil? @param {?State} S */
export const introDone = (S) => { const r = introOf(S); return r.all || r.n >= INTRO_END; };

/** The types open after `n` finished sessions, or null when everything is.
    @param {number} n @returns {?Set<string>} */
export function typesOpenAt(n) {
  if (n >= INTRO_END) return null;
  const out = new Set();
  for (const s of INTRO_STEPS) if (s.at <= n) s.types.forEach((t) => out.add(t));
  return out;
}

/** The skills of a set of types (an `anyOf` type counts for its own skill).
    @param {Set<string>} types @returns {Set<string>} */
function skillsOf(types) {
  return new Set(CATALOGUE.filter((t) => types.has(t.id)).map((t) => t.skill));
}

/** Can anything be asked under `P` among these types? */
function anyAskable(P, /** @type {Set<string>} */ types) {
  return CATALOGUE.some((t) => types.has(t.id) && P.type(t.id) &&
    (t.anyOf ? t.anyOf.some((x) => P.skill(x)) : P.skill(t.skill)));
}

/**
 * The policy `P` with only what the introduction has opened. `reach`: count
 * as though this many sessions were finished (the placement round). Opens
 * further steps when what is open leaves nothing to ask (see the head).
 * @param {Policy} P @param {?State} S @param {{reach?: number}} [o]
 * @returns {Policy}
 */
export function introGate(P, S, { reach = undefined } = {}) {
  const rec = introOf(S);
  if (rec.all) return P;
  let n = reach === undefined ? rec.n : reach;
  let open = typesOpenAt(n);
  while (open && !anyAskable(P, open)) open = typesOpenAt(++n);
  if (!open) return P;
  const types = open, skills = skillsOf(open);
  return {
    ...P,
    skill: (id) => skills.has(id) && P.skill(id),
    type: (id) => types.has(id) && P.type(id),
  };
}

/**
 * A session is over: count it. Returns what it opened — the rooms
 * (categories) that are new and the question types that are new — for the
 * summary to say, or null when nothing new opened.
 * @param {State} S
 * @param {{i: number, placement?: any}} r  the finished session
 * @returns {?{rooms: string[], types: string[], all: boolean}}
 */
export function noteIntroSession(S, r) {
  const rec = introOf(S);
  if (rec.all || !r || r.placement || !(r.i >= INTRO_MIN)) return null;
  const before = typesOpenAt(rec.n);
  const n = rec.n + 1;
  const all = n >= INTRO_END;
  S.intro = all ? { n, all: 1 } : { n };
  const after = typesOpenAt(n);
  const newTypes = after ? [...after].filter((t) => !(before && before.has(t))) : [];
  if (!all && !newTypes.length) return null;
  const had = before ? skillsOf(before) : new Set();
  const rooms = all
    ? SKILLS.map((s) => s.id).filter((id) => !had.has(id) && CATALOGUE.some((t) => t.skill === id))
    : [...skillsOf(new Set(newTypes))].filter((id) => !had.has(id));
  return { rooms, types: newTypes, all };
}

/** One line for what a session opened: "Ný stofa opnaðist: Lýsingarorð 🎨".
    @param {?{rooms: string[], types: string[], all: boolean}} o */
export function openedLine(o) {
  if (!o) return "";
  if (o.all) return "Nú er allt efnið opið!";
  const names = o.rooms.map((id) => { const s = skillById(id); return s ? `${s.nm} ${s.ico}` : id; });
  if (names.length) return `${names.length === 1 ? "Ný stofa opnaðist" : "Nýjar stofur opnuðust"}: ${names.join(", ")}.`;
  const k = o.types.length;
  return `${k} ${k % 10 === 1 && k % 100 !== 11 ? "ný tegund spurninga opnaðist" : "nýjar tegundir spurninga opnuðust"}.`;
}

/** "Opna allt efni núna" (Stillingar). @param {State} S */
export function openAll(S) {
  const rec = introOf(S);
  S.intro = { n: rec.n, all: 1 };
}

/**
 * What opens next, for the line in Æfa: the next room the pupil has not got,
 * and in how many sessions; or, when every room of the year is open, just
 * the next new kinds of question. null when nothing more opens.
 * `P`: the policy without the gate, so that a room the year leaves out is
 * not promised.
 * @param {?State} S @param {Policy} P
 * @returns {?{room: ?string, sessions: number, step: number}}
 */
export function introNext(S, P) {
  const rec = introOf(S);
  if (rec.all || rec.n >= INTRO_END) return null;
  const now = /** @type {Set<string>} */ (typesOpenAt(rec.n));
  const had = skillsOf(now);
  const later = [...INTRO_STEPS.filter((s) => s.at > rec.n), { at: INTRO_END, types: null }];
  for (const s of later) {
    const ids = s.types ? s.types : CATALOGUE.map((t) => t.id).filter((t) => !now.has(t));
    const room = ids.map((id) => CATALOGUE.find((t) => t.id === id))
      .find((t) => t && !had.has(t.skill) && P.skill(t.skill) && P.type(t.id));
    if (room) return { room: room.skill, sessions: s.at - rec.n, step: s.at };
  }
  const s = later.find((x) => (x.types || []).some((id) => P.type(id))) || later[later.length - 1];
  return { room: null, sessions: s.at - rec.n, step: s.at };
}

/** The pupil's sentence for `introNext`: "Næsta stofa, Lýsingarorð 🎨, opnast
    eftir 2 lotur." @param {?{room: ?string, sessions: number}} nx */
export function introNextLine(nx) {
  if (!nx) return "";
  const k = nx.sessions;
  const when = k <= 1 ? "eftir næstu lotu" : `eftir ${k} lotur`;
  if (!nx.room) return `Nýjar tegundir spurninga opnast ${when}.`;
  const s = skillById(nx.room);
  return `Næsta stofa, ${s ? `${s.nm} ${s.ico}` : nx.room}, opnast ${when}.`;
}

/* ---------- the slice ----------------------------------------------------- */

/** A new pupil's first run has begun (ui/tour.js `begin`, for a learner with
    no progress at all): the introduction starts. Nobody else is ever gated
    — not a teacher or an administrator, not a pupil from before, not a
    saved copy from another program. @param {State} S */
export function startIntro(S) {
  if (S && !isObj(S.intro)) S.intro = { n: 0 };
}

/** @param {any} raw @returns {{n: number, all?: 1}} */
function cleanIntro(raw) {
  const n = Math.max(0, Math.min(1000, Math.floor(num(raw && raw.n))));
  return raw && raw.all === 1 ? { n, all: 1 } : { n };
}

/** `S.intro`, or null: no introduction (everything open). @type {import("../types").Slice} */
export const introSlice = {
  key: "intro",
  blank: () => null,
  migrate: (raw) => (isObj(raw) ? cleanIntro(raw) : null),
  /* Sessions finished on either device all count; opened on either is open. */
  merge(base, local, remote) {
    if (!isObj(local) && !isObj(remote)) return null;
    const b = isObj(base) ? base : {}, l = isObj(local) ? local : b, r = isObj(remote) ? remote : b;
    const n = add(b.n, l.n, r.n);
    return l.all === 1 || r.all === 1 || n >= INTRO_END ? { n, all: 1 } : { n };
  },
  clean: (value) => (isObj(value) ? cleanIntro(value) : null),
  ownText: false,
};
