// @ts-check
/* The end of a question: everything a judged answer means, worked out
   before anything is drawn.

   `settle` (core/answer.js) writes the judgement itself — XP, the records,
   þyngd, the review queue, word knowledge. What follows it is this module:
   the error patterns of the answer and whether one is mended, the question
   counted in its practice session, a step of a duel or a rescue drill, the
   accidents and the badges, and which badges may open a window now. It
   changes the state it is given and returns what the screen is to show;
   it draws nothing and saves nothing, and every date it writes is the day
   it is given, so the same function runs in the app (app.js `finish`) and
   in a test. (The badge context still reads the time of day for the badges
   of the clock, core/state.js `badgeContext`.)

   The partner of tasks/session.js `nextQuestion`, which starts a question:
   one function begins it, this one ends it.

   Left to the screen (app.js `finish` and the controllers): drawing the
   findings, the bars and the verdict lines, "Þrjár í röð" (its step and its
   offer live with the questions it holds), ending a duel (the server), the
   rescue drill's result card and the offer of one, Lesefni's pointer,
   saving, and Áfram. */

import { diagnose, noteDiagnosis, activePatterns } from "./diagnosis.js";
import { noteMending } from "./mending.js";
import { noteQuestion, grantXp } from "./state.js";
import { countAnswer, noteRescueWords, badgesWait } from "./run.js";
import { noteAccidents, celebrate } from "./badges.js";
import { collectionSummary } from "./collection.js";
import { measurable, badgeWindows } from "./rarity.js";
import { awardBadges } from "./award.js";
import { drillStep, settleDrill } from "./wordhealth.js";
import { wordRecord } from "./wordknowledge.js";
import { notePractice } from "./guide-record.js";

/**
 * Did the answer land on a word no other qualified user has met? Only the
 * server knows (`stats`), and only once rarity is measurable; otherwise
 * false and the badge never fires.
 * @param {any} stats @param {any} task
 */
export function foundRareWord(stats, task) {
  const word = task && task.word;
  if (!word || !measurable(stats)) return false;
  return ((stats.words || {})[word] ?? 0) === 0;
}

/**
 * @typedef {object} Outcome
 * @property {?boolean} correct   the verdict for the question as a whole
 * @property {any[]} findings     the error patterns found in the answer
 * @property {string[]} chances   the patterns the question gave a chance to show
 * @property {any} mended         patterns mended by this answer (core/mending.js)
 * @property {boolean} patternFirst  a wrong answer while a pattern is followed:
 *                                the moment that explains Villurnar mínar
 * @property {any} review         what the review queue did (settle's `review`)
 * @property {any[]} hard         words hard for the first time (settle's `hard`)
 * @property {boolean} counted    a question of the practice session, counted now
 * @property {boolean} runOver    …and it was the session's last
 * @property {boolean} duelStep   a question of a duel, counted now
 * @property {boolean} duelOver   …and it was the duel's last
 * @property {any} drill          the rescue drill this answer ended (settled), or null
 * @property {any[]} won          badges won, already in the cabinet
 * @property {{ show: any[], quiet: any[] }} windows  badges whose windows open now
 */

/**
 * Everything a settled answer means, before it is drawn.
 *
 * Changes `S`, `sess`, the practice session `run`, the duel `duel` and the
 * rescue drill `drill` it is given, and `task.closed` (counted once). In
 * this order, which matters: the diagnosis before the mending; both before
 * the session counts the question (it reads the chances); the drill settled
 * (its XP) before the badges, which read the XP and the drill.
 *
 * @param {any} S @param {any} sess @param {any} task  the question on the screen
 * @param {Record<string, any>} said  what `settle` returned for it
 * @param {object} at
 * @param {string} at.today            YYYY-MM-DD
 * @param {any} [at.run]               the practice session in progress, or null
 * @param {any} [at.duel]              the duel in progress, or null
 * @param {any} [at.drill]             the rescue drill in progress, or null
 * @param {boolean} [at.live]          a live round is on: no window over a question
 * @param {any} [at.lex]               the lexicon (the collection badges)
 * @param {any} [at.stats]             the server's badge statistics, or null
 * @returns {Outcome}
 */
export function questionOutcome(S, sess, task, said, { today, run = null, duel = null, drill = null, live = false, lex = null, stats = null }) {
  /* The judge has made the findings; a caller that still hands over the raw
     `resp` gets it diagnosed. Neither goes into the badge context. */
  const { resp, findings: judged, review, hard = [], ...extra } = said;
  const correct = extra.correct ?? null;
  const findings = judged || diagnose(task, resp);
  const chances = noteDiagnosis(S, task, findings, correct, today);
  /* An active pattern now right ten times in a row, on a later day than it
     went wrong, is mended (core/mending.js) — before the badge context, so
     the badge comes with this answer. */
  const mended = noteMending(S, chances, today);
  const patternFirst = correct === false && activePatterns(S, 1).length > 0;

  /* A question of the session: counted once. */
  const counted = countAnswer(run, task, correct, chances, findings);
  const runOver = counted && run.i >= run.n;
  /* #150: Endalaus lota offers no "Þrjár í röð"; a word hard for the first
     time is kept for the rescue offer after quit. */
  if (run && run.endless) noteRescueWords(run, hard);

  const comeback = noteQuestion(sess, correct);
  const accidents = noteAccidents(S, sess, task, extra);

  /* A duel: one question further. A question with no right answer does
     not count. */
  let duelStep = false, duelOver = false;
  if (duel && task && task.duel && (correct === true || correct === false)) {
    duel.marks[duel.i] = correct ? 1 : 0;
    if (correct) duel.c++;
    duel.i++;
    duelStep = true;
    duelOver = duel.i >= duel.tasks.length;
  }

  const drillDone = drillTurn(S, drill, task, correct, today);

  const won = awardBadges(S, sess, run, {
    ...accidents,
    skill: task ? task.skill : null,
    collection: collectionSummary(S, lex),
    foundRareWord: foundRareWord(stats, task),
    ...extra,
    comeback,
    drill: drillDone,
  }, today);
  S.lastSessionSkills = (sess.skillsOk || []).length;

  return { correct, findings, chances, mended, patternFirst, review, hard,
    counted, runOver, duelStep, duelOver, drill: drillDone, won,
    windows: windowsNow(sess, run, won, correct, live, stats) };
}

/**
 * The rescue drill's turn: one question further, and settled when it is
 * over — its XP granted, and the day a day with practice (Námsleiðin's
 * 14-day rule). A question with no right answer does not count.
 * Changes `drill` and, when it ends, `S`.
 * @param {any} S @param {any} drill  the drill in progress, or null
 * @param {any} task @param {?boolean} correct @param {string} today
 * @returns {any} the settled drill (core/wordhealth.js `settleDrill`) when
 *   this answer ended it, else null
 */
export function drillTurn(S, drill, task, correct, today) {
  if (!(drill && task && task.drill && (correct === true || correct === false))) return null;
  drillStep(drill, correct);
  if (!drill.done) return null;
  const settled = settleDrill(S, drill, wordRecord(S, drill.key), today);
  grantXp(S, settled.xp);
  notePractice(S, today);
  return settled;
}

/* Every badge won is already in the cabinet, dated. What is decided here is
   how many of them stop the child on the way to the next question —
   core/rarity.js `badgeWindows`, and the long note above it for why the
   award and the celebration are two different decisions.

   Celebration follows success. A badge earned on a WRONG answer (a first
   word met, the time of day, a collection threshold crossed by the word just
   missed) is already in the cabinet, but its window and its confetti wait for
   the next answer that is right. Two pop-ups on a child's first two answers,
   both wrong, read as a reward for missing.

   Inside a session NO window opens between questions. Everything won is
   already in the cabinet and in `run.badges`; the summary lists it and
   celebrates it once (`endRun`). That covers "Þrjár í röð" and the worked
   example too, which are parts of a session. The rule above still governs a
   rescue drill, which has no summary — and Endalaus lota (#147), which has
   none either (core/run.js `badgesWait`).

   A live round: no window over a question while the clock runs. They wait,
   as after a wrong answer, for the next one that is right.

   Changes `sess.heldBadges`. */
function windowsNow(sess, run, won, correct, live, stats) {
  const none = { show: [], quiet: [] };
  if (badgesWait(run)) return none;
  if (live) { sess.heldBadges = celebrate(sess.heldBadges, won, false).held; return none; }
  const c = celebrate(sess.heldBadges, won, correct);
  sess.heldBadges = c.held;
  if (!c.show.length) return none;
  /* The badges that did not get their own window are named on the last one
     that did, so nothing arrives in the cabinet unannounced. */
  return badgeWindows(c.show, stats);
}
