// @ts-check
/* Two small helpers that the app and the server both need, in one place
   (#180). There used to be four escapes, which disagreed about the
   apostrophe, and a percentage helper in each screen that drew one, which
   disagreed about what they returned.

   No DOM here: the server imports this file too. */

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/**
 * Text made safe to put in HTML: between tags, and inside an attribute in
 * either kind of quotes. The same five characters everywhere. null and
 * undefined become "".
 * @param {unknown} s
 * @returns {string}
 */
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ENTITIES[/** @type {keyof typeof ENTITIES} */ (c)]);

/**
 * `part` of `whole` as a percentage, rounded to `digits` decimals (a number,
 * without the % sign: where the sign goes, and with what space before it,
 * is the caller's). `pct(0.25)` is 25; `pct(3, 8)` is 38; `pct(1, 3, 1)` is
 * 33.3. A missing part counts as 0, and so does any share of nothing.
 * @param {number | null | undefined} part
 * @param {number} [whole]
 * @param {number} [digits]
 * @returns {number}
 */
export function pct(part, whole = 1, digits = 0) {
  if (!whole || !Number.isFinite(whole)) return 0;
  const f = 10 ** digits;
  const v = Math.round((100 * f * (part || 0)) / whole) / f;
  return Number.isFinite(v) ? v : 0;
}
