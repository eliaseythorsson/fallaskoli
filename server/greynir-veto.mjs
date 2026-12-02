/* The veto on GreynirCorrect's remarks (#134): what the Greynir plug
 * (server/reader-greynir.mjs) drops before a pupil sees it.
 *
 * GreynirCorrect marks correct Icelandic as wrong now and then: *hestana*
 * after *sá* ("hestanna"), *yrði leyft að* ("leift"), every *svo að* result
 * clause ("komst" → "kæmist"), and any sentence it cannot parse, *hvor öðrum*
 * included. A wrong remark on a child's correct sentence teaches the wrong
 * thing, so a remark is shown only when nothing below speaks against it. The
 * veto can only DROP a remark, never add or change one: where it is unsure,
 * the remark stays as GreynirCorrect made it.
 *
 * What it knows about a remark comes from the worker (server/greynir_worker.py,
 * `word_facts`), for a remark on one word: the word as written, its BÍN
 * readings, the lemmas of a one-word suggestion, whether every word of the
 * suggestion is in BÍN, the lemma a plain Greynir parse of the pupil's own
 * (uncorrected) sentence gives the word, and how often the n-gram model has
 * seen the word and the suggestion between the same two neighbours. The
 * facts are dropped here: nothing of them leaves the server.
 *
 * Measured on Fallaskóli's own text by tools/greynir-corpus.mjs; its report,
 * tests/fixtures/greynir-corpus.txt, lists every remark on known-correct text
 * and which rule below dropped it. Pure: no I/O, no clock. */

/** Codes that are never shown, and why. */
export const NOT_SHOWN = Object.freeze({
  /* "Could not parse the sentence": not an error, and it falls on correct
     sentences the parser does not know (*hvor öðrum*, *Viltu rétta mér
     höndina?*). */
  E001: "no-parse",
  /* Style, not errors: *er að leita* is correct Icelandic. */
  "P_VeraAð": "style",
  /* The subjunctive after *svo að* is right for a purpose and wrong for a
     result (*svo að ég komst ekki inn*); GreynirCorrect cannot tell the two
     apart and flags every result clause in the bank. */
  P_MOOD_PURP: "style",
  /* *út* or *úti*: GreynirCorrect flags *fóru út í frímínútum* and *út um allt*;
     it cannot tell motion from rest, which is the very thing Fallaskóli
     teaches. */
  P_DIR_LOC: "unsure",
});

/** Codes whose remark is about number agreement of a finite verb. */
const NUMBER_AGREEMENT = new Set(["P_NT_ÍTölu"]);

/** A pattern code (P_…) judges the sentence's grammar, not the spelling of a
    word, so the word-level rules below never drop one. */
const isPattern = (code) => /^P_/.test(code);

/** How much more often the corpus must have the pupil's word than the
    suggestion, in the same place, before the pupil's word is believed. */
const CORPUS_MIN = 10, CORPUS_RATIO = 10;

const lemmaOf = (form) => String(form).split("|")[0];

/**
 * Why a remark is not shown, or null when it is.
 *   "no-parse" | "style" | "unsure"  — the code (NOT_SHOWN)
 *   "no-change"     the suggestion is what the pupil wrote
 *   "not-a-word"    the suggestion is not a BÍN form (*leift* would be one)
 *   "infinitive"    number agreement asked of a word that can be an
 *                   infinitive (*Ekki gera grín að …*)
 *   "same-word"     the pupil's word is a BÍN form of the suggestion's own
 *                   lemma, and a plain parse of the pupil's sentence reads it
 *                   as that lemma (*Ég sá hestana*, *Mamma vill*, *grasið sprytti*)
 *   "corpus"        the pupil's word is a BÍN form the parse reads as itself,
 *                   and the n-gram model has it in this place far more often
 *                   than the suggestion (*yrði leyft að*, not *yrði leift að*)
 * @param {any} f a finding from the worker
 * @returns {string|null}
 */
export function vetoReason(f) {
  const code = typeof f?.code === "string" ? f.code : "";
  if (Object.hasOwn(NOT_SHOWN, code)) return NOT_SHOWN[code];
  const sugg = typeof f.suggest === "string" ? f.suggest.trim() : "";
  if (sugg && typeof f.quote === "string" && sugg === f.quote.trim()) return "no-change";
  const x = f.facts;
  if (!x || typeof x !== "object") return null;
  if (sugg && x.known === false) return "not-a-word";
  const forms = Array.isArray(x.forms) ? x.forms.map(String) : [];
  if (NUMBER_AGREEMENT.has(code) && forms.some((m) => /\|GM-NH$/.test(m))) return "infinitive";
  if (isPattern(code) || !forms.length || typeof x.parsed !== "string") return null;
  /* The parse reads the pupil's word as one of the word's own lemmas. */
  if (!forms.some((m) => lemmaOf(m) === x.parsed)) return null;
  if (Array.isArray(x.suggest) && x.suggest.includes(x.parsed)) return "same-word";
  const [mine, theirs] = Array.isArray(x.ngram) ? x.ngram : [];
  if (Number.isInteger(mine) && Number.isInteger(theirs)
    && mine >= CORPUS_MIN && mine >= CORPUS_RATIO * theirs) return "corpus";
  return null;
}

/** A finding as the reader passes it on: without the worker's facts. */
export const withoutFacts = ({ facts, ...rest }) => rest;

/** The remarks that may be shown, in order, without their facts. */
export function veto(findings) {
  return (Array.isArray(findings) ? findings : [])
    .filter((f) => f && typeof f === "object" && vetoReason(f) === null)
    .map(withoutFacts);
}
