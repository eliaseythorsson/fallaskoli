// @ts-check
/* Is a word in a text, in any of its BÍN forms (issue #135)? The lexicon has
 * every form of every word, so this needs no parser, no model and no server.
 *
 * Two callers, with two different needs, and so two degrees of "there":
 *
 *   server/rubric-setning.mjs   asks the model about every sentence with a
 *                               trace of the word, "whole" or "part"
 *   core/answer.js              tells a pupil that the word is in their
 *     `judgeOwnSentence`        sentence, and says so only of "whole"
 *
 * Pure. */

/**
 * "whole": a word of the text is a form of `w`. "part": a word of the text
 * only CONTAINS a form of four letters or more — a compound
 * (*umhverfisvernd* for *vernd*), or by chance (*blanda* for *land*). Null:
 * no trace of the word.
 * @param {{ o: string, forms?: Record<string, string[]> }} w  the lexicon entry
 * @param {string} text
 * @returns {"whole" | "part" | null}
 */
export function wordInText(w, text) {
  const forms = new Set([String(w.o).toLowerCase()]);
  for (const list of Object.values(w.forms || {})) for (const f of list) forms.add(String(f).toLowerCase());
  const words = String(text || "").normalize("NFC").toLowerCase().match(/\p{L}+/gu) || [];
  if (words.some((t) => forms.has(t))) return "whole";
  const long = [...forms].filter((f) => f.length >= 4);
  return words.some((t) => long.some((f) => t.includes(f))) ? "part" : null;
}
