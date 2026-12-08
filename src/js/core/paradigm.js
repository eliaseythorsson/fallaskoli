/* A word's forms, written short for the page (issue #188).

   `w.f` in data/data_bundle.js is a word's whole paradigm, its cells in the
   order of `DATA.lex.orders` split by ";", a cell's variants by "|":

     maður;mann;manni;manns;maðurinn;…;mönnunum;mannanna

   Most of every form is the lemma again. The built page (tools/build.mjs
   `packLexicon`) writes each form instead as what is left of the lemma and
   what follows: the number of letters taken off the lemma's end, then the
   letters added. A form that is the lemma itself is "0"; an empty cell
   stays empty:

     maður  →  0;3nn;3nni;3nns;inn;…;4önnunum;3nnanna

   Such a word carries `pf` in place of `f`, and `buildLexicon` turns it back.
   The point is that the endings are the same text from word to word (every
   adjective like *góður* has the same 120), so the page compresses far better:
   measured on v6.16, the paradigms went from 0.36 MB to 0.04 MB with Brotli,
   and the page has 1.3 MB less script to read on start-up.

   The data files and the server keep `f` as it is; only the page is written
   short, and only a word whose forms come back exactly. */

import { ordKey } from "./marks.js";

/** True if no form of `f` could be read as the short form's number. */
const PLAIN = /^[^0-9]*$/;

/**
 * A paradigm written relative to its lemma, or null if it cannot be: a form
 * with a digit in it would be read back wrong, so such a word keeps `f`.
 * @param {string} lemma
 * @param {string} f  cells split by ";", variants by "|"
 * @returns {string | null}
 */
export function packForms(lemma, f) {
  if (typeof lemma !== "string" || !lemma || typeof f !== "string" || !PLAIN.test(f)) return null;
  const pf = f.split(";").map((cell) => (cell
    ? cell.split("|").map((form) => {
      let k = 0;
      const n = Math.min(lemma.length, form.length);
      while (k < n && lemma[k] === form[k]) k++;
      const cut = lemma.length - k;
      return (cut ? String(cut) : "") + form.slice(k) || "0";
    }).join("|")
    : "")).join(";");
  return unpackForms(lemma, pf) === f ? pf : null;
}

/**
 * The paradigm back, exactly as `f` was.
 * @param {string} lemma
 * @param {string} pf  what `packForms` wrote
 * @returns {string}
 */
export function unpackForms(lemma, pf) {
  return pf.split(";").map((cell) => (cell
    ? cell.split("|").map((x) => {
      let k = 0;
      while (k < x.length && x.charCodeAt(k) >= 48 && x.charCodeAt(k) <= 57) k++;
      const cut = k ? Number(x.slice(0, k)) : 0;
      return lemma.slice(0, lemma.length - cut) + x.slice(k);
    }).join("|")
    : "")).join(";");
}

/**
 * The words of `DATA.lex` as the page carries them: `pf` in place of `f`
 * wherever the forms come back exactly (tools/build.mjs `packLexicon`).
 * Words of a class without a slot order, and any other word, are unchanged.
 * @param {{ orders: Record<string, string[]>, w: Array<Record<string, any>> }} lex
 * @returns {Array<Record<string, any>>}
 */
export function packWords(lex) {
  return lex.w.map((w) => {
    const pf = lex.orders[ordKey(w.c)] ? packForms(w.o, w.f) : null;
    if (pf == null) return w;
    const out = { ...w, pf };
    delete out.f;
    return out;
  });
}
