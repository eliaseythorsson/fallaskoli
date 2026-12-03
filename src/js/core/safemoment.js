// @ts-check
/* When may the page swap itself for a new version? (#157, owner's decision Q11b)
 *
 * A new build is taken without the pupil pressing anything, but only at a
 * moment when a reload costs them nothing: the home screen (the picker on the
 * Æfa tab), or a moment between sessions on that tab when the page is out of
 * sight. Never on another tab, where a form may be half filled.
 * Never during a question, a session, a rescue drill, a duel, a live round,
 * the first run, with a badge window open, or with text being typed.
 *
 * Pure: the page collects the moment (ui/pwa.js `momentOf`) and this judges it.
 */

/**
 * @typedef {object} Moment
 * @property {boolean} busy    a question, a session, a drill, a duel, a live
 *                             round, the first run or the writing box is open
 * @property {boolean} typing  a text field has the focus or holds typed text
 * @property {boolean} modal   a window (a badge, a question to confirm) is open
 * @property {boolean} hidden  the page is out of sight
 * @property {string}  view    the tab on the screen ("practice", "lessons", …)
 * @property {string}  board   what the Æfa tab shows: "picker", "summary",
 *                             "question" or "other"
 */

/** @param {Moment} m @returns {boolean} */
export function safeMoment(m) {
  if (!m || m.busy || m.typing || m.modal) return false;
  /* Only on the Æfa tab: a Lesefni page, the settings or a teacher's form
     half filled in Skólastofan would be lost, in sight or not. */
  if (m.view !== "practice") return false;
  /* Out of sight, between sessions: the summary is not being read. */
  if (m.hidden) return true;
  /* In sight: only the home screen, not the summary being read. */
  return m.board === "picker";
}
