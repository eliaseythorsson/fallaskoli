// @ts-check
/* Awarding badges: what is won at one moment, written into the cabinet.

   Every place that can win a badge — an answer, a Lesefni page read, a duel
   settled, the classmates' picture arriving, the end of Námsleiðin — asks
   the same question with its own context, and the answer is written the
   same way: dated in `S.badges`, and listed on the session's record so its
   summary celebrates it. This module is that one way; how a badge is then
   shown (a window now, held for the summary, held until a right answer) is
   each caller's, because it depends on what is on the screen. */

import { checkBadges } from "./badges.js";
import { badgeContext } from "./state.js";

/** How many dates of one badge are kept. */
const DATES_KEPT = 80;

/**
 * Write one badge into the cabinet, dated, and onto the session's record.
 * @param {any} S  the pupil's state (changed)
 * @param {?{ badges: any[] }} run  the practice session in progress, or null
 * @param {{ id: string }} b @param {string} date  YYYY-MM-DD
 */
export function writeBadge(S, run, b, date) {
  if (run && !run.badges.some((x) => x.id === b.id)) run.badges.push(b);
  const rec = S.badges[b.id];
  const dates = [...(rec?.dates || []), date].slice(-DATES_KEPT);
  S.badges[b.id] = {
    n: (rec?.n || 0) + 1,
    dates,
    first: rec?.first || date,   // the first time is always kept
    last: date,
  };
}

/**
 * The badges won at this moment, written into the cabinet. Changes `S`
 * (`S.badges`, and `S.periods`, the ledger of badges that come once a
 * period) and `sess.badgeAwards`; returns what was won, in the catalogue's
 * order, for the caller to show.
 *
 * @param {any} S @param {any} sess  the visit's session (`newSession`)
 * @param {?{ badges: any[] }} run  the practice session in progress, or null
 * @param {Record<string, any>} extra  what this moment adds to the badge
 *        context (`when`, and whatever its badges read)
 * @param {string} today  YYYY-MM-DD, the date written
 * @returns {any[]}
 */
export function awardBadges(S, sess, run, extra, today) {
  const ctx = badgeContext(S, sess, extra);
  const won = checkBadges(ctx, S.badges, sess.badgeAwards, undefined, (S.periods ||= {}));
  won.forEach((b) => writeBadge(S, run, b, today));
  return won;
}
