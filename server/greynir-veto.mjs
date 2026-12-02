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
 * readings, the words before it, the lemmas of a one-word suggestion,
 * whether every word of the suggestion is in BÍN, the lemma a plain Greynir
 * parse of the pupil's own (uncorrected) sentence gives the word, and how
 * often the n-gram model has seen the word and the suggestion between the
 * same two neighbours; for P_DIR_LOC, the verb before it. The facts are
 * dropped here: nothing of them leaves the server.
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
});

/* *út* or *úti* (P_DIR_LOC): GreynirCorrect asks for *úti* before a place
   (*Við vorum út í garðinum* → *úti*), and is right after a verb of rest. It
   does not look at the verb, so it also flags motion (*fóru út í
   frímínútum*), which is the very difference Fallaskóli teaches. The remark
   is dropped after a verb of motion, and in *út um allt* ("everywhere"). A
   brake, not a rule of grammar: a verb not listed keeps the remark. */
const DIRECTION = "P_DIR_LOC";
export const MOTION_VERBS = Object.freeze(new Set([
  "fara", "koma", "ganga", "hlaupa", "labba", "rölta", "skokka", "hjóla", "keyra", "aka",
  "fljúga", "synda", "sigla", "ríða", "stökkva", "hoppa", "skríða", "flýja", "þjóta", "æða",
  "skjótast", "komast", "flytja", "flytjast", "senda", "henda", "kasta", "sparka", "draga",
  "bera", "setja", "leggja", "hella", "detta", "falla", "renna", "hrapa", "streyma", "fleygja",
  "skutla", "skreppa", "stíga", "teyma", "reka", "elta", "fylgja", "líta", "horfa", "kíkja",
]));
const DIRECTION_IDIOMS = [/^út um allt\b/i];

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
 *   "no-parse" | "style"  — the code (NOT_SHOWN)
 *   "motion"        *út* after a verb of motion, or in *út um allt*
 *   "no-change"     the suggestion is what the pupil wrote
 *   "not-a-word"    the suggestion is not a BÍN form (*leift* would be one)
 *   "infinitive"    number agreement asked of a word that can be an
 *                   infinitive and opens its sentence, alone or after *ekki*
 *                   (*Ekki gera grín að …*). Anywhere else the same form is
 *                   the 3rd person plural, and the remark stands (*Hún lesa
 *                   bókina*).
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
  if (code === DIRECTION) {
    if (typeof f.quote === "string" && DIRECTION_IDIOMS.some((re) => re.test(f.quote))) return "motion";
    return MOTION_VERBS.has(f.facts?.verb) ? "motion" : null;
  }
  const sugg = typeof f.suggest === "string" ? f.suggest.trim() : "";
  if (sugg && typeof f.quote === "string" && sugg === f.quote.trim()) return "no-change";
  const x = f.facts;
  if (!x || typeof x !== "object") return null;
  if (sugg && x.known === false) return "not-a-word";
  const forms = Array.isArray(x.forms) ? x.forms.map(String) : [];
  const before = Array.isArray(x.before) ? x.before.map(String) : null;
  if (NUMBER_AGREEMENT.has(code) && forms.some((m) => /\|GM-NH$/.test(m))
    && before && (before.length === 0 || (before.length === 1 && before[0] === "ekki"))) return "infinitive";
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
