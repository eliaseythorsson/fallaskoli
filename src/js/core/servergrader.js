// @ts-check
/* Is the server's grader up, for this visit? (issue #48, docs/adr/0004)
 *
 * A server-graded question type exists for a pupil only when the
 * administrator has switched server grading on for them (`allowed`, saved in
 * their progress) AND the program runs against a server whose grader is up.
 * The second half is not progress: it is what the server said when the
 * program opened (GET /grader, app.js), and it lasts as long as the page.
 * core/state.js `effectivePolicy` reads it here, so every place that asks the
 * policy which types are on — sessions, Lota dagsins, drills — leaves the
 * server-graded types out without knowing why.
 *
 * When the grader does not answer a question (twice, control/serverask.js),
 * the question ends as "not judged" and server-graded types are left out for
 * the rest of the visit, so a grader that is down costs the pupil one
 * wait and not one per question: `serverGraderLost`. Nothing
 * turns them back on until the page is opened again.
 *
 * Default: down. A program opened from a file, or a server that never said
 * otherwise, has no server-graded questions at all. */

let up = false;
let lost = false;
/** The readers the server said it has (#130), or null: it did not say. */
/** @type {?Set<string>} */
let kinds = null;

/** Is a server grader available to this visit? */
export const serverGraderUp = () => up && !lost;

/** What the server said: is its grader up for this pupil (`true` only), and
    which readers does it have? A server-graded type whose reader
    (core/catalogue.js `readsAs`) is not among them stays hidden, so a type
    the server cannot read is left out on its own instead of ending "not
    judged" and taking every other one with it. Not said: all of them. */
export function setServerGrader(/** @type {unknown} */ said, /** @type {unknown} */ readers = null) {
  up = said === true;
  kinds = Array.isArray(readers) ? new Set(readers.filter((k) => typeof k === "string")) : null;
}

/** Can the server read this reader kind? (Only asked when it is up.) */
export const serverReads = (/** @type {string} */ kind) => !kinds || kinds.has(kind);

/** The grader failed a question: no more server-graded questions this visit. */
export function serverGraderLost() {
  lost = true;
}

/** For tests: back to a page just opened. */
export function resetServerGrader() {
  up = false;
  lost = false;
  kinds = null;
}
