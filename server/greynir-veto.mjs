// @ts-check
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
 * One remark is Fallaskóli's own (F_DIR_LOC, #249): *út* before a place in
 * the dative after a verb of motion (*Við fórum út í garðinum*), which
 * GreynirCorrect 4.4.0 leaves alone. The worker proposes it wherever *út í*
 * or *út á* stands before a noun that can be a dative with the article, and here the rule is
 * the other way round: it is dropped unless everything below speaks FOR it.
 *
 * What it knows about a remark comes from the worker (server/greynir_worker.py,
 * `word_facts`), for a remark on one word: the word as written, its BÍN
 * readings, the words before it, the lemmas of a one-word suggestion,
 * whether every word of the suggestion is in BÍN, the lemma a plain Greynir
 * parse of the pupil's own (uncorrected) sentence gives the word, and how
 * often the n-gram model has seen the word and the suggestion between the
 * same two neighbours. The facts are dropped here: nothing of them leaves the server.
 *
 * One remark is not dropped but passed on changed: "could not parse the
 * sentence" (E001) is never shown as a remark, yet silence would read as
 * "correct", so it goes on as a finding of its own kind, `kind: "unread"`
 * (#195): the sentence's range and quote, and nothing else — no message, no
 * suggestion. The app shows it as a neutral note that is not an error.
 *
 * Measured on Fallaskóli's own text by tools/greynir-corpus.mjs; its report,
 * tests/fixtures/greynir-corpus.txt, lists every remark on known-correct text
 * and which rule below dropped it. Pure: no I/O, no clock. */

/** Codes that are never shown, and why. */
export const NOT_SHOWN = Object.freeze({
  /* "Could not parse the sentence": not an error, and it falls on correct
     sentences the parser does not know (*hvor öðrum*, *Viltu rétta mér
     höndina?*). Never a remark; `veto` passes it on as a neutral note (#195). */
  E001: "no-parse",
  /* Style, not errors: *er að leita* is correct Icelandic. */
  "P_VeraAð": "style",
  /* The subjunctive after *svo að* is right for a purpose and wrong for a
     result (*svo að ég komst ekki inn*); GreynirCorrect cannot tell the two
     apart and flags every result clause in the bank. */
  P_MOOD_PURP: "style",
});

/* *út* or *úti* (P_DIR_LOC): GreynirCorrect asks for *úti* before a place
   in the dative (*Við vorum út í garðinum*, *Hann hljóp út á túninu*), and
   is right, whatever the verb. It is wrong when what follows is a time, not
   a place (*fóru út í frímínútum*: out, at break time), and in *út um allt*
   ("everywhere"). Only those are dropped: a short list of time nouns after
   *út í* / *út á*, not a rule of grammar, so a noun not listed keeps the
   remark. */
const DIRECTION = "P_DIR_LOC";
export const TIME_NOUNS = Object.freeze([
  "frímínútum", "frímínútunum", "hádeginu", "hádegishléinu", "hádegismatnum", "hléinu",
  "matarhléinu", "matartímanum", "kaffitímanum", "nestistímanum",
]);
const EVERYWHERE = /^út um allt(?!\p{L})/iu;
const AT_A_TIME = new RegExp(`^út [íá] (?:${TIME_NOUNS.join("|")})(?!\\p{L})`, "iu");

/* Fallaskóli's own *út* remark (F_DIR_LOC, proposed by the worker's
   `own_remarks`). GreynirCorrect 4.4.0 leaves *út* alone after a verb of
   motion, because the phrase after it may say when, how or in what and not
   where: *fóru út í frímínútunum*, *hljóp út í rigningunni*, *fór út á
   náttfötunum*, *fór út á endanum*. The owner's ear (#249): before a place
   it is still wrong, *Við fórum út í garðinum* for *út í garðinn* or *úti í
   garðinum*. What may follow *út* rightly is an open class (times, weather,
   clothes, events, *í alvörunni*), so the rule lists the places and not the
   exceptions. The remark is shown only when all of this holds, and dropped
   at the first that does not:
     - one of the two words before *út* is a verb of motion on the list
       (not *koma*: *bókin kom út á árinu*; not a particle verb: *gefa út*);
     - the noun is a dative with the article and can be nothing else
       (*garðinum*; not *skóla*, which is also an accusative);
     - the noun is an outdoor place on the list (PLACES), or a compound that
       ends in one (*skólalóð*, *fótboltavöllur*).
   A place not on the list gets no remark: the rule misses rather than
   scolds. tests/fixtures/greynir-corpus.txt shows every remark it proposes
   on Fallaskóli's own text. */
export const OWN_DIRECTION = "F_DIR_LOC";
export const MOTION_VERBS = Object.freeze(["fara", "hlaupa", "ganga", "labba", "rölta", "skokka", "hjóla",
  "skríða", "stökkva", "hoppa", "þjóta", "læðast", "arka", "skjótast"]);
export const PLACES = Object.freeze(["garður", "tún", "lóð", "völlur", "snjór", "gata", "stétt", "pallur",
  "svalir", "hlað", "stæði", "plan", "port", "leiksvæði", "sandkassi", "brekka", "fjara", "skógur", "torg",
  "stígur", "tröppur", "verönd", "engi", "mói", "hagi", "ís"]);
/** A listed place, or a compound that ends in one of four letters or more
    (*skólalóð* no: *lóð* is short, so it is listed by its compounds below). */
const COMPOUND_OF = PLACES.filter((n) => n.length >= 4);
const SHORT_COMPOUNDS = Object.freeze(["skólalóð", "baklóð", "leikskólalóð"]);
const isPlace = (lemma) => PLACES.includes(lemma) || SHORT_COMPOUNDS.includes(lemma)
  || COMPOUND_OF.some((n) => lemma.length > n.length + 1 && lemma.endsWith(n));
const DEFINITE_DATIVE = /\|ÞGF(?:ET|FT)gr$/;

/** Why Fallaskóli's own *út* remark is not shown, or null when it is. */
function ownDirectionReason(f) {
  const x = f.facts && typeof f.facts === "object" ? f.facts : {};
  const verbs = Array.isArray(x.verbs) ? x.verbs.map(String) : [];
  if (!verbs.some((v) => MOTION_VERBS.includes(v))) return "not-motion";
  const forms = Array.isArray(x.forms) ? x.forms.map(String) : [];
  if (!forms.length || !forms.every((m) => DEFINITE_DATIVE.test(m))) return "not-dative";
  if (!forms.every((m) => isPlace(lemmaOf(m)))) return "not-a-place";
  return null;
}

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
 *   "time"          *út í* / *út á* before a time (*út í frímínútum*)
 *   "idiom"         *út um allt*
 *   "not-motion" | "not-dative" | "not-a-place"
 *                   Fallaskóli's own *út* remark (F_DIR_LOC) where it does
 *                   not hold: no verb of motion before *út*; the noun is not
 *                   a dative with the article and nothing else; the noun is
 *                   not one of the listed outdoor places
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
  if (code === OWN_DIRECTION) return ownDirectionReason(f);
  if (code === DIRECTION) {
    const q = typeof f.quote === "string" ? f.quote : "";
    return AT_A_TIME.test(q) ? "time" : EVERYWHERE.test(q) ? "idiom" : null;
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

/** The kind of finding that says "the checker could not read this sentence"
    (#195): not a remark, and nothing to fix. */
export const UNREAD = "unread";

/** Codes passed on as that note rather than dropped. */
const AS_UNREAD = new Set(["E001"]);

/** The note for a sentence GreynirCorrect could not read: its range and
    quote (held to the text by the reader's quote check like any other), and
    nothing of what GreynirCorrect said, which reads as an error. */
function unread(f) {
  const out = { kind: UNREAD, code: f.code, start: f.start ?? null, end: f.end ?? null };
  if (typeof f.quote === "string") out.quote = f.quote;
  return out;
}

/** The remarks that may be shown, in order, without their facts, and a
    neutral note for each sentence that could not be read. */
export function veto(findings) {
  const out = [];
  for (const f of Array.isArray(findings) ? findings : []) {
    if (!f || typeof f !== "object") continue;
    if (vetoReason(f) === null) out.push(withoutFacts(f));
    else if (AS_UNREAD.has(f.code)) out.push(unread(f));
  }
  return out;
}
