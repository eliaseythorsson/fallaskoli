/* A pupil with words in learning — for the tests that build EVERY question
   type against a made-up pupil.

   Not a test file itself (no `.test.js`): any test imports it.

   Most types build for anybody. A type that asks about the pupil's own
   words in learning (tasks/recall.js, issue #14) builds nothing for a pupil
   who has none — in the app every pupil has six (`fillLearning` at load),
   but a blank test pupil does not. `giveWords(S, typeId)` puts six words in
   learning when the type is one of those, and does nothing otherwise: the
   other types keep meeting the pupil they always met, so nothing measured
   about them moves.

   The six are words the sentence bank can show, of every class a word in
   learning may have: two nouns of different genders, two verbs, an
   adjective and an adverb. */

import { enterLearning } from "../src/js/core/wordknowledge.js";

/** The types built only for a pupil who has words in learning. */
export const OWN_WORD_TYPES = new Set(["or_eyda"]);

export const LEARNER_WORDS = ["hugmynd|kvk", "völlur|kk", "útskýra|so", "lofa|so", "frægur|lo", "snemma|ao"];

/** Put the six in learning if `typeId` needs them (or is left out). Returns `S`. */
export function giveWords(S, typeId = null, today = "2026-01-05") {
  if (typeId === null || OWN_WORD_TYPES.has(typeId))
    for (const w of LEARNER_WORDS) enterLearning(S, w, today);
  return S;
}

/**
 * Give a word the record {c, w, h} a test wants (#132: a word's record is
 * worked out from its word entries, core/wordknowledge.js `wordRecord`): the
 * entries are written so that the record comes out as asked — the answers
 * before the short history first, then `h` itself, oldest first. Returns `S`.
 * @param {any} S @param {string} key  a `wordKey`
 * @param {{c?: number, w?: number, h?: string}} rec
 */
export function setWord(S, key, { c = 0, w = 0, h = "" } = {}, day = "2026-01-05", type = "fill") {
  const ones = [...h].filter((x) => x === "1").length, zeros = h.length - ones;
  const e = [];
  for (let k = 0; k < c - ones; k++) e.push([day, type, "r"]);
  for (let k = 0; k < w - zeros; k++) e.push([day, type, "w"]);
  for (const x of h) e.push([day, type, x === "1" ? "r" : "w"]);
  (S.wordKnowledge ||= {})[key] = { c: Math.max(c, ones), w: Math.max(w, zeros), e };
  return S;
}

/** The records of several words at once: `setWord` for each. Returns `S`. */
export function setWords(S, map) {
  S.wordKnowledge = {};
  for (const [key, rec] of Object.entries(map)) setWord(S, key, rec || {});
  return S;
}
