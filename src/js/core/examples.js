/* Worked examples, and which question types a pupil has met.

   The first time a pupil meets a type of question, its card opens with one
   example done for them (content/examples.js). `S.seenTypes` is
   { key: day } — the day the type was first shown. It only ever grows: a
   type met on either device is met (core/merge.js), on the earlier day.

   A type whose examples come per kind (`byKind`: umritun, Orðmyndun …) is
   met per kind, under "typeId:kind" (issue #146): a pupil who has met the
   andheiti questions of Orðmyndun still gets the doer example the first
   time "Sá sem *kaupir* er ___" comes. Every other type is met once, under
   its id. `seenKey` says which.

   The kind is the question's `kind`, unless it carries `exampleKind`: a
   type whose `kind` already says something else (les_hluti: the text is a
   saga) names the kind of its example there (issue #149: vandi, markmið).
   `exampleKind` says which.

   Who sees one: anybody meeting a type for the first time, including a pupil
   with progress from before this existed (they meet each example once).
   Not in a duel — a duel is timed and the same for both sides.

   Pure. No DOM. */

import { EXAMPLES } from "../content/examples.js";
import { TYPE_IDS } from "./policy.js";

export { EXAMPLES };

const KNOWN = new Set(TYPE_IDS);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

/** The worked example of a question type, or null. A type whose questions
    come in kinds (umritun: past, passive, indirect speech …) has one example
    per kind, `byKind`, and the question's `kind` chooses it (an example of
    another kind confuses more than it helps); a kind not listed gets the type's own. */
export function exampleFor(typeId, kind = null) {
  const ex = (KNOWN.has(typeId) && EXAMPLES[typeId]) || null;
  if (!ex) return null;
  return (kind && ex.byKind && ex.byKind[kind]) || ex;
}

/** The key a question is met under: "typeId:kind" when the type has an
    example of that kind of its own, else the type's id. */
export function seenKey(typeId, kind = null) {
  const ex = (KNOWN.has(typeId) && EXAMPLES[typeId]) || null;
  return kind && ex && ex.byKind && ex.byKind[kind] ? `${typeId}:${kind}` : typeId;
}

/** The kind a question's worked example is chosen by: `exampleKind` where
    the task's `kind` means something else, else its `kind`. */
export const exampleKind = (task) => (task && (task.exampleKind || task.kind)) || null;

/** The kind whose example is the type's own (the one a pupil met under the
    bare type id before the type had examples per kind), or null. */
function ownKind(typeId) {
  const ex = (KNOWN.has(typeId) && EXAMPLES[typeId]) || null;
  const hit = ex && ex.byKind && Object.entries(ex.byKind).find(([, k]) => k.q === ex.q);
  return hit ? hit[0] : null;
}

/** Has this pupil met this type (this kind of it) before? A type met under
    its bare id has had its own example shown: that counts as its kind met,
    so a pupil who met a type before it had examples per kind is not shown
    the same example again. */
export function hasSeenType(S, typeId, kind = null) {
  if (!S || !isObj(S.seenTypes)) return false;
  const key = seenKey(typeId, kind);
  if (S.seenTypes[key]) return true;
  return key !== typeId && !!S.seenTypes[typeId] && ownKind(typeId) === kind;
}

/**
 * Should this question open with its worked example? Only for a type with an
 * example that this pupil has not met — of this kind, for a type whose
 * examples come per kind — and never in a duel.
 */
export function firstMeeting(S, task) {
  if (!task || task.duel) return null;
  const id = task.typeId;
  const kind = exampleKind(task);
  if (!id || hasSeenType(S, id, kind)) return null;
  return exampleFor(id, kind);
}

/** Write down that the pupil has met this type, or this kind of it (today).
    True if it is new. */
export function markTypeSeen(S, typeId, day, kind = null) {
  if (!S || !KNOWN.has(typeId) || !DAY.test(String(day))) return false;
  const seen = isObj(S.seenTypes) ? S.seenTypes : (S.seenTypes = {});
  const key = seenKey(typeId, kind);
  if (seen[key]) return false;
  seen[key] = day;
  return true;
}

/* Every key a pupil can have met: each type, and each kind with an example
   of its own. Bounded by the examples. */
const SEEN_KEYS = TYPE_IDS.flatMap((id) => [id,
  ...Object.keys((EXAMPLES[id] && EXAMPLES[id].byKind) || {}).map((k) => `${id}:${k}`)]);

/** `S.seenTypes` as it may be trusted: known types and kinds, one day each.
    Used by `migrate` and the server's guard. */
export function cleanSeenTypes(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const key of SEEN_KEYS) if (typeof raw[key] === "string" && DAY.test(raw[key])) out[key] = raw[key];
  return out;
}

/** Two devices: the union, each type (or kind) on the earlier day. */
export function mergeSeenTypes(local, remote) {
  const L = cleanSeenTypes(local), R = cleanSeenTypes(remote);
  const out = { ...R };
  for (const [k, d] of Object.entries(L)) out[k] = !out[k] || d < out[k] ? d : out[k];
  return out;
}

/* ---------- the slice (issue #50) -------------------------------------------
 * `S.seenTypes`, the question types (and kinds, #146) met, { key: day }, as a slice of the saved state (core/slices.js): moved here from
 * core/state.js `migrate`, core/merge.js `mergeStates` and server/guard.mjs
 * `cleanState`, unchanged. */

/** @type {import("../types").Slice} */
export const seenTypesSlice = {
  key: "seenTypes",
  blank: () => ({}),
  migrate: (raw) => cleanSeenTypes(raw),
  /* Met on either device is met, on the earlier day. */
  merge: (base, local, remote) => mergeSeenTypes(local, remote),
  /* Known types and kinds only, one day each, not after tomorrow. */
  clean: (value, { limit }) => Object.fromEntries(Object.entries(cleanSeenTypes(value))
    .filter(([, d]) => d <= limit)),
  ownText: false,
};
