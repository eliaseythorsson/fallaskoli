// @ts-check
/* Word knowledge: one history per word (issue #8, docs/DLD-PLAN.md §1).
 *
 * Everything the program knows about how one pupil stands with each word
 * (CONTEXT.md "Word knowledge") is worked out from one list per word: its
 * WORD ENTRIES. One entry says that the pupil answered one question about the
 * word on one day: which question type, and right, wrong or seen-not-judged.
 *
 * This module is the one place that writes them and the place every reader
 * of a word's state goes through (#42). After an answer, core/answer.js
 * `settle` makes ONE call, `afterAnswer` (#132): the entries, the learned
 * rule (and the review queue for a learned word), the hard rule. Besides the
 * entries it owns:
 *
 *   the word records   per word, right and wrong answers and the last dozen
 *                      outcomes `h` — what word health, the collection, the
 *                      ease and word choice read. Since #132 they are WORKED
 *                      OUT FROM THE ENTRIES (`wordRecord`): one history per
 *                      word, not two. Until then they were a second history,
 *                      `S.words`, counted box by box.
 *   the rescue ledger  per word, the rescue drills run on it, and the rescues
 *                      per day
 *
 * Every other module reads them through the functions under "the word
 * records" below (`wordRecord`, `wordRecords`, `wordKeysMet`, `drillRecord`,
 * `drillRecords`, `rescuesOn`) and writes the ledger through `noteRescue`;
 * core/merge.js and server/guard.mjs merge and check them through this
 * module's slices. Word choice behind the view is #45;
 * the rules built on the entries are #10 (learned words), #12 (hard words),
 * #17 and through them #13 and #16; the size warning is #44.
 *
 * Pure: no DOM, no clock — the day is handed in. Nothing the pupil typed is
 * kept, only the type id, the day and the outcome (decision 10).
 *
 * ---- the saved shape -----------------------------------------------------
 *
 *   S.wordKnowledge = {
 *     "hestur|kk": {                   a word: `wordKey(lemma, class)`
 *       c: 12,                         right answers, all time
 *       w: 3,                          wrong answers, all time
 *       e: [ entry, … ],               oldest first; ENTRIES_MAX of them
 *     }, …
 *   }
 *
 *   entry  [day, type, outcome]        a tuple, to keep the file small
 *          day      "2026-11-24", the pupil's local day (core/state.js todayKey)
 *          type     the question type id from the catalogue ("fill", "meaning" …)
 *          outcome  "r" right · "w" wrong · "s" seen, not judged
 *
 * `c` and `w` equal the "r" and "w" entries while every entry is kept; they
 * are stored apart so that the totals survive if ENTRIES_MAX ever drops the
 * oldest entries. A "seen" entry counts in neither.
 *
 * ---- how big it gets, and the one limit (#44, docs/adr/0001) ------------
 *
 *   ENTRIES_MAX   the most entries one word keeps. It is Infinity: every
 *                 entry is kept. A limit is a one-line change here (the oldest
 *                 entries of a word go first, `c` and `w` keep the totals).
 *
 * An entry is about 29 bytes in the saved file (`["2026-11-24","fill","r"]`
 * with its comma). A typical pupil: ≈220 KB of word knowledge per school
 * year (docs/adr/0001), ≈7 MB a year for 30 pupils. The server refuses any one pupil's progress over
 * MAX_STATE_BYTES, 2 MB (server/guard.mjs), so saving would fail for a pupil
 * whose whole file reaches it.
 *
 * A heavy year — 150 questions a day for 180 days, 27 000 answers — measured
 * with tests/core/progress-size.test.js (tools/sim, the real answer path): the
 * whole progress file is 943 KB, 45% of the limit, of which word knowledge
 * is 670 KB; it grows about 5 KB a day. Such a pupil reaches the limit in
 * roughly two years, a typical pupil in many more. The test fails when a
 * heavy year comes within 50% of the limit, and /admin/health reports the
 * largest progress file and its share of the limit (`progress`), so the
 * whoever runs the site sees it coming long before saving fails.
 *
 * What to do when the share nears 0.5: lower ENTRIES_MAX, which changes
 * nothing else in the file's shape — but first check what the rules built on
 * the entries need (#10, #12, #17) and that tests/wordknowledge*.test.js
 * still agree.
 *
 * ---- the decisions, and how they are kept --------------------------------
 *
 *  1. ONE HISTORY PER WORD, keyed by `wordKey` ("lemma|class"): the same
 *     lemma in another class is another word (CONTEXT.md). Since #132 it is
 *     the only one: word health and the rest read it too.
 *
 *  2. ONE ENTRY PER QUESTION PER WORD, by the verdict the pupil sees. A
 *     10-box inflection table is one entry, right only if the table was.
 *
 *  3. SEVERAL WORDS IN ONE QUESTION (Villuveiðar, Setningasmiðja, Umritun):
 *     every word the pupil answered about on its own gets its own entry,
 *     read from the `record` effects core/answer.js already produces —
 *     still once per word per question. A word's outcome is then its own
 *     records: right if every record about it was right (an error put
 *     right in a hunt), wrong otherwise. A question whose records name ONE
 *     word takes the question's verdict (a table with a wrong box is a
 *     wrong entry even though nine boxes were right). See `entriesFor`.
 *
 *  4. RECALL is not stored: the entry keeps the type id, and whether that
 *     type is recall is looked up in the catalogue (core/catalogue.js
 *     `recall`, CONTEXT.md "Recall") when a rule needs it: `isRecallEntry`.
 *     A type that changes its mind changes every entry with it.
 *
 *  5. EVERY ENTRY IS KEPT (docs/adr/0001). The cap is one constant,
 *     ENTRIES_MAX, and it is Infinity. If it is ever lowered, the oldest
 *     entries of a word go first and the totals stay.
 *
 *  6. RESET ON UPGRADE. Saved progress older than RESET_BEFORE (the
 *     STATE_VERSION this module arrived in, core/slices.js) starts word
 *     knowledge empty. XP, badges, levels and everything else are kept.
 *     (#132: the old `S.words` is dropped, not converted — it never
 *     said which question an answer came from; only test accounts had it.)
 *
 *  7. WHAT COUNTS. Duels and live rounds count: an answer is an answer.
 *     Only a FIRST try is an entry; a second try (core/answer.js
 *     `judgeRetry`) is not a new one, and neither is the bonus sentence
 *     under a meaning question (both settle with `finish: null`). The
 *     meaning question (ok: null) is "seen, not judged", and so is any
 *     answer judged neither right nor wrong: it never counts toward learned
 *     or hard, nor in `c`/`w`.
 *
 *  8. ONE PLACE RECORDS: core/answer.js `settle` calls `afterAnswer` (which
 *     calls `noteWords`) once per answered question, after the effects are
 *     written. Builders stay pure;
 *     a new question type is recorded without remembering to.
 *
 *  9. THE SLICE (core/slices.js, issue #49): `wordKnowledgeSlice` below —
 *     blank, migrate, merge, clean, `ownText: false`. tests/core/slices.test.js
 *     holds it with the rest.
 *
 * 10. PRIVACY: no text the pupil typed. The history goes out with the
 *     pupil's own export and is erased with the account (it is part of the
 *     progress file); docs/PRIVACY.md names it. Teachers and guardians saw
 *     nothing of it until #17: the guardian's view of one pupil now lists
 *     the words that are hard, each with its reason and no date
 *     (`hardWords`, docs/PRIVACY.md §1a).
 *
 * 11. PURE MOVE: a pupil sees no difference (tools/task-snapshot.mjs).
 *
 * ---- two devices ---------------------------------------------------------
 *
 * An entry is never changed once written, so a word's list only grows. The
 * merge adds what this device wrote since `base` to what the server has:
 * entries are compared as a multiset (the same day, type and outcome twice
 * is two answers). This device's new entries go after the server's entries
 * of the same day and before any later day; within one device the order is
 * the order of answering. With no common past (`base` missing) the two
 * lists are put together without counting twice what both hold.
 */

import { CATALOGUE_IDS, isRecall, catalogueEntry } from "./catalogue.js";
import { queueWord } from "./review.js";
import { add, num, obj, n, DAY, keys, later, counters, dayStr, isObj, pairs } from "./slicerules.js";
import { hardReach, levelRecord } from "./difficulty.js";
import { featureOpen } from "./guide-record.js";

/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Task} Task */
/** @typedef {import("../types").Judgement} Judgement */
/** @typedef {import("../types").DayKey} DayKey */
/** @typedef {import("../types").WordEntry} WordEntry */
/** @typedef {import("../types").WordHistory} WordHistory */
/** @typedef {import("../types").WordKnowledge} WordKnowledge */
/** @typedef {import("../types").WordStat} WordStat */
/** @typedef {import("../types").DrillRecord} DrillRecord */
/** @typedef {import("../types").Slice} Slice */

/* ---------- the constants ---------------------------------------------------- */

/** The outcome of an entry. */
export const RIGHT = "r";
export const WRONG = "w";
/** Seen, not judged: the meaning question, or an answer nobody could judge. */
export const SEEN = "s";
const OUTCOMES = new Set([RIGHT, WRONG, SEEN]);

/** The most entries a word keeps (decision 5, docs/adr/0001): every one.
    The numbers behind that, and the size warning, are in the header (#44). */
export const ENTRIES_MAX = Infinity;

/** Saved progress older than this STATE_VERSION starts word knowledge empty
    (decision 6). core/slices.js
    STATE_VERSION is at least this; tests/core/wordknowledge.test.js holds it. */
export const RESET_BEFORE = 12;

/** The most words the server keeps. */
export const WORDS_MAX = 30000;

/** How many outcomes a word record remembers (`h`), for word health
    (core/wordhealth.js `HEALTH.keep`). */
export const RECENT_KEEP = 12;

/* The learned rule (#16, docs/DLD-PLAN.md §1 "Learned", `learnedRule`
   below): a word in learning is learned when, since it entered the six, it
   has been answered right in LEARNED_TYPES question types, LEARNED_RECALL
   of them recall, on LEARNED_DAYS days, and its last LEARNED_LAST answers
   were right. */

/** Right in this many different question types (catalogue ids). A word met
    in one shape only (a cloze, say) may be a word whose form the pupil
    knows and whose meaning they do not; four shapes ask about its meaning,
    its forms and its use. */
export const LEARNED_TYPES = 4;
/** … of which at least this many are recall (catalogue `recall: true`):
    producing the word, not only recognising it, is what retrieval practice
    builds and what a pupil with DLD most lacks (docs/DLD-RESEARCH.md,
    Leonard 2019/2021: the advantage is largest for word forms). */
export const LEARNED_RECALL = 1;
/** On this many different days: an answer the same afternoon is short-term
    memory (core/review.js). One night between is the smallest
    sign that the word was kept (McGregor 2020: a 1-day review helps). */
export const LEARNED_DAYS = 2;
/** The last this many judged answers about the word, of any type, all
    right: a word just missed is not known, however many types it was once
    right in. */
export const LEARNED_LAST = 3;

/* Hard words (#17, docs/DLD-PLAN.md §1 "Hard words", `hardRule` below): a
   word is hard after HARD_WRONG wrong answers about it, in any question
   types, within HARD_DAYS days. It stops being hard when its last
   HARD_CLEAR judged answers since then were right, on a later day. */

/** This many wrong answers … (docs/DLD-PLAN.md §1). One miss is a
    slip and two can be one bad afternoon; the third, across whatever
    question types asked about the word, says the word itself is the trouble
    — and three answers are also the fewest word health judges a word on
    (core/wordhealth.js `shakyMinSeen`). */
export const HARD_WRONG = 3;
/** … within this many days, counted back from the day of the last of them,
    that day included. Two weeks is two school weeks: misses further
    apart than that are forgetting between meetings, which the review queue
    (1 → 3 → 7 → 21 days) is already there for. */
export const HARD_DAYS = 14;
/** A hard word stops being hard when this many of its judged answers since
    it became hard, the last ones, were right — the learned rule's own line
    (LEARNED_LAST), because "the last three right" is what the program
    already takes as a word that is held — and at least one of them on a
    later day than the day it became hard: the three questions of "Þrjár í
    röð" the same afternoon are short-term memory (see LEARNED_DAYS). */
export const HARD_CLEAR = LEARNED_LAST;

/* ---------- writing ------------------------------------------------------- */

/**
 * The entries one judged answer makes: one per word, with its outcome.
 * Pure; reads the task and the judgement only. Empty for a result that is
 * not an answer to a question (pending, a second try, the bonus sentence).
 *
 * @param {Task} task
 * @param {Pick<Judgement, "ok"|"effects"|"finish"> & {retry?: boolean, pending?: Judgement["pending"]}} j
 * @returns {{word: string, type: string, outcome: string}[]}
 */
export function entriesFor(task, j) {
  if (!task || !j || j.pending || j.retry || !j.finish) return [];
  const type = task.typeId || task.type;
  if (!type) return [];
  /* The words the answer was recorded about, each with its records' verdicts. */
  /** @type {Map<string, boolean[]>} */
  const words = new Map();
  for (const e of j.effects || []) {
    /* `seen`: a server-graded question nobody could judge (core/answer.js,
       #48) — its word is named, and the outcome is SEEN (ok is null). */
    if (!e || (e.do !== "record" && e.do !== "seen") || !e.word) continue;
    const list = words.get(e.word) || [];
    list.push(e.do === "record" && e.ok !== false);
    words.set(e.word, list);
  }
  const out = [];
  for (const [word, oks] of words) {
    const outcome = j.ok === null || j.ok === undefined ? SEEN
      /* One word: the verdict the pupil sees (a table is right only whole). */
      : words.size === 1 ? (j.ok ? RIGHT : WRONG)
      /* Several: each word by its own records. */
      : oks.every(Boolean) ? RIGHT : WRONG;
    out.push({ word, type, outcome });
  }
  return out;
}

/**
 * The words a question will be filed under once it is answered, read from
 * the question alone — before anybody has answered it. The same words
 * `entriesFor` will find in the answer's `record` effects (core/answer.js):
 * the task's `word`, every error of a Villuveiðar text, every card of a
 * Setningasmiðja that is inflected, every mark of an Umritun. Used by the
 * spacing rule (#10, tasks/view.js `repeatsLast`): the same word is never
 * asked in the same question type twice in a row.
 *
 * @param {any} task @returns {string[]} `wordKey`s, each once
 */
export function wordsOf(task) {
  if (!task) return [];
  const out = new Set();
  if (typeof task.word === "string" && task.word) out.add(task.word);
  if (task.hunt && Array.isArray(task.hunt.lines))
    for (const ln of task.hunt.lines) for (const tk of ln.toks || []) if (tk.err && tk.err.word) out.add(tk.err.word);
  if (Array.isArray(task.cards))
    for (const c of task.cards) if (!c.fixed && c.e && c.e.o) out.add(c.e.c ? `${c.e.o}|${c.e.c}` : String(c.e.o));
  if (Array.isArray(task.marks)) for (const m of task.marks) if (m && m.word) out.add(m.word);
  return [...out];
}

/** The word's history, made if it is not there. */
function historyIn(S, word) {
  if (!S.wordKnowledge || typeof S.wordKnowledge !== "object" || Array.isArray(S.wordKnowledge))
    S.wordKnowledge = {};
  const h = S.wordKnowledge[word];
  if (h && Array.isArray(h.e)) return h;
  return (S.wordKnowledge[word] = { c: 0, w: 0, e: [] });
}

/**
 * Write one answered question into word knowledge: an entry per word it was
 * about (decisions 2, 3 and 7). Called by core/answer.js `settle` and nowhere
 * else (decision 8). Changes `S.wordKnowledge`.
 *
 * @param {State} S
 * @param {Task} task
 * @param {Pick<Judgement, "ok"|"effects"|"finish"> & {retry?: boolean, pending?: Judgement["pending"]}} j
 * @param {DayKey} today  the pupil's day (core/state.js `todayKey`)
 * @returns {{word: string, type: string, outcome: string}[]} the entries written
 */
export function noteWords(S, task, j, today) {
  const made = entriesFor(task, j);
  if (!made.length || !DAY.test(String(today))) return [];
  for (const { word, type, outcome } of made) {
    const h = historyIn(S, word);
    h.e.push([today, type, outcome]);
    if (outcome === RIGHT) h.c = num(h.c) + 1;
    else if (outcome === WRONG) h.w = num(h.w) + 1;
    if (h.e.length > ENTRIES_MAX) h.e.splice(0, h.e.length - ENTRIES_MAX);
  }
  return made;
}

/* ---------- reading ------------------------------------------------------- */

/** @type {(S: any) => Record<string, any>} */
const bookOf = (S) => obj(S && S.wordKnowledge);

/**
 * One word's entries, oldest first, as objects. A fresh array every call:
 * changing it changes nothing saved.
 * @param {State} S @param {string} word  a `wordKey`
 * @returns {WordEntry[]}
 */
export function entriesOf(S, word) {
  const h = bookOf(S)[word];
  return h && Array.isArray(h.e) ? h.e.map(([day, type, outcome]) => ({ day, type, outcome })) : [];
}

/** A word's all-time right and wrong answers ({c: 0, w: 0} for a word never
    answered). @param {State} S @param {string} word @returns {{c: number, w: number}} */
export function totalsOf(S, word) {
  const h = bookOf(S)[word];
  return { c: num(h && h.c), w: num(h && h.w) };
}

/** Every word with a history. @param {State} S @returns {string[]} */
export const wordsWithHistory = (S) => Object.keys(bookOf(S));

/** Was this entry an answer to a recall question (decision 4)? Read from the
    catalogue, never stored. @param {WordEntry} entry */
export const isRecallEntry = (entry) => !!entry && isRecall(entry.type);

/** Does this entry count toward learned or hard? "Seen" never does (decision 7). */
export const isJudged = (entry) => !!entry && (entry.outcome === RIGHT || entry.outcome === WRONG);

/* ---------- statuses, each with its reason (#43) --------------------------
 *
 * Every status the program gives a word comes with the reason for it, in
 * plain Icelandic that a teacher or a parent can read, as the vocabulary
 * gate's `eligible` gave its yes or no (core/spacing.js, deleted in #10):
 *
 *   { status: "shaky", why: "3 af síðustu 7 rétt, undir 50%" }
 *
 * A reason names the numbers the rule looked at and, where they decided it,
 * the line they were held to — taken from the rule's own constants, so the
 * reason cannot drift from the rule.
 *
 *   word health   new · weak · shaky · ok · strong: core/wordhealth.js
 *                 `statusOf`, from the word record (`wordRecord`), which is
 *                 read off the entries (#132)
 *   in learning   learning · learned · put-back: `learningStatus` below,
 *                 from `S.learning` (#12)
 *   learned       learning · learned: `learnedRule` below (#16), from the
 *                 entries since the word entered the six, e.g.
 *                 `because("learned", "rétt í 4 gerðum spurninga, þar af 1
 *                 upprifjun, á 2 dögum; síðustu 3 svör rétt")`
 *   hard          hard · not-hard: `hardRule` below (#17), from all the
 *                 word's entries, e.g. `because("hard", "3 röng svör innan
 *                 14 daga, í 2 gerðum spurninga; ekkert svar síðan")`
 *
 * `node tools/word-history.mjs <progress.json> <word>` prints a word's
 * entries with its status and reason (README, "Why does the app think that
 * about a word?").                                                        */

/** @typedef {import("../types").WordStatus} WordStatus */

/** A status with its reason. @param {string} status @param {string} why
    @returns {WordStatus} */
export const because = (status, why) => ({ status, why });

/** A share as a whole percent, rounded DOWN, so that a reason never shows a
    share on the other side of the line it was held to (19.9% is "19%", not
    "20%" beside "undir 20%"). @param {number} x */
export const percent = (x) => Math.floor(x * 100 + 1e-9);

/** "1 svar", "2 svör", "21 svar". @param {number} k */
export const answersText = (k) => `${k} ${k % 10 === 1 && k % 100 !== 11 ? "svar" : "svör"}`;
/** "Þú hefur svarað 34 spurningum" — the number of questions in the dative. */
export const questionsDat = (k) => `${k} ${k % 10 === 1 && k % 100 !== 11 ? "spurningu" : "spurningum"}`;

/** "3 af síðustu 7 rétt". @param {number} right @param {number} of */
export const lastRightText = (right, of) => `${right} af síðustu ${of} rétt`;

/** "27.11.2026" from a day key. @param {string} day */
const dayText = (day) => {
  const [y, m, d] = String(day).split("-").map(Number);
  return y && m && d ? `${d}.${m}.${y}` : String(day);
};

/* ---------- the words in learning (#12, docs/DLD-PLAN.md §1) ----------------
 *
 * A pupil always has LEARNING_SIZE (six) LÍNO-2 words in an intensive phase,
 * fewer only when the list runs out. The pupil sees them as "Orðin mín",
 * beside the words they have learned, and nothing else: no label, no mode
 * (CONTEXT.md "Word in learning"). The set is saved as `S.learning`, a slice
 * of its own that this module owns (`learningSlice` at the end of the file):
 *
 *   S.learning = {
 *     "hluti|kk": { s: "l", d: "2026-11-27", n: 1 },   a word: `wordKey`
 *     …
 *   }
 *   s  "l" in learning
 *      "k" learned: the pupil knows it ("kann"); #16 moves a word here
 *      "o" out without being learned: put back because two devices had
 *          filled the six with different words (see `fillLearning`); it may
 *          enter again later
 *   d  the day the word got that status
 *   n  how many times its status has changed (1 when it first enters). Two
 *      devices: the record with more changes wins (`mergeLearning`).
 *   c  only on a word in learning that came back because it was hard (#17,
 *      `comeBack`): how many times its Orðakort must have been done; the
 *      card is due again until it has (`owesCard`)
 *
 * CHOOSING (`learningCandidates`): the LÍNO-2 words (`w.lino`, issue #9) of
 * the classes in LEARNING_CLASSES that the lexicon has — the vocabulary
 * filter has already taken out what the administrator hid — and that are
 * neither in learning nor learned, whose hardness `w.irr` is within reach
 * of the pupil's level by the rule word choice already uses
 * (core/difficulty.js `hardReach`: 1 at þyngd 1, everything from 5), in
 * LÍNO rank order, commonest first. The level is the saved þyngd of
 * LEARNING_SKILL (`learningLevel`); the caller reads it (control/session.js `fillLearning`).
 *
 * THE SEAMS the next issues plug into:
 *   #13  word choice prefers `wordsInLearning(S)`.
 *   #15  the Orðakort comes before a word enters: `fillLearning`'s `ready`
 *        says whether a candidate may enter now (its card is done); the
 *        first that may not stops the filling, and `nextToLearn` names it.
 *   #16  the learned rule calls `leaveLearning`; the next `fillLearning`
 *        puts a new word in its place.
 *   #17  a hard word comes back with `comeBack` (through `enterLearning`;
 *        a learned word may), and owes its Orðakort again (`owesCard`).
 *   #19  LEARNING_SKILL is the Námsorð skill; `learningLevel` reads its þyngd.
 * `enterLearning` and `leaveLearning` are the only writes; both are pure
 * apart from changing `S.learning`, with the day handed in.            */

/** How many words are in learning at once (docs/DLD-PLAN.md §1). */
export const LEARNING_SIZE = 6;

/** The word classes a word in learning may have: the open classes LÍNO-2
    lists. Its nine conjunctions (`st`: *heldur*, *hvorki* …) are left out:
    they are grammar, practised in Óbeygjanleg orð, not vocabulary. */
export const LEARNING_CLASSES = new Set(["kk", "kvk", "hk", "lo", "so", "ao"]);

/** The skill whose saved þyngd chooses the words (core/difficulty.js):
    Námsorð, the word track's own skill (#19). */
export const LEARNING_SKILL = "namsord";
/** Whose þyngd stands in while Námsorð has none of its own: a pupil who has
    not been placed since Námsorð came, nor answered a question of it
    (#19). Without it, every such pupil would get þyngd 1's words. */
const LEARNING_STAND_IN = "ordaford";

/**
 * The þyngd the words in learning are chosen at: Námsorð's saved level, or
 * Orðaforði's while Námsorð has no saved level yet. The caller passes it to
 * `fillLearning` (control/session.js, tools/sim/sim.mjs).
 * @param {State} S @returns {number}
 */
export function learningLevel(S) {
  const own = S && isObj(S.difficulty) && isObj(S.difficulty[LEARNING_SKILL]);
  return levelRecord(S, own ? LEARNING_SKILL : LEARNING_STAND_IN).d;
}

/** The most records `S.learning` keeps: more than LÍNO-2 has words. */
export const LEARNING_MAX = 3000;

const IN_LEARNING = "l", LEARNED = "k", PUT_BACK = "o";
const LEARNING_STATES = new Set([IN_LEARNING, LEARNED, PUT_BACK]);

/** @type {(S: any) => Record<string, import("../types").LearningRecord>} */
const learningOf = (S) => obj(S && S.learning);

/** The words with status `s`, by the day they got it, then by key. */
const learningWith = (S, s) => Object.entries(learningOf(S))
  .filter(([, r]) => r && r.s === s)
  .sort(([a, x], [b, y]) => (x.d < y.d ? -1 : x.d > y.d ? 1 : a < b ? -1 : a > b ? 1 : 0))
  .map(([k]) => k);

/** The words in learning, the first to enter first. A fresh array.
    @param {State} S @returns {string[]} `wordKey`s */
export const wordsInLearning = (S) => learningWith(S, IN_LEARNING);

/** The words learned in the intensive phase, the first learned first.
    @param {State} S @returns {string[]} `wordKey`s */
export const wordsLearned = (S) => learningWith(S, LEARNED);

/** Is this word in learning now? @param {State} S @param {string} word */
export const isInLearning = (S, word) => obj(learningOf(S)[word]).s === IN_LEARNING;

/**
 * The word's place in the intensive phase with its reason (#43), or null
 * for a word that has never been in it.
 * @param {State} S @param {string} word @returns {WordStatus | null}
 */
export function learningStatus(S, word) {
  const r = learningOf(S)[word];
  if (!r) return null;
  if (r.s === IN_LEARNING)
    return because("learning", `eitt af ${LEARNING_SIZE} orðum sem verið er að læra, frá ${dayText(r.d)}`
      + (num(r.c) > 0 ? "; kom aftur af því að það var erfitt" : ""));
  if (r.s === LEARNED) return because("learned", `lært ${dayText(r.d)}`);
  return because("put-back", `tekið úr hópnum ${dayText(r.d)} án þess að vera lært; getur komið aftur`);
}

/** Write a status. @param {State} S @param {string} word @param {string} s @param {DayKey} today */
function setLearning(S, word, s, today) {
  if (!isObj(S.learning)) S.learning = {};
  const was = S.learning[word];
  S.learning[word] = { s, d: today, n: num(was && was.n) + 1 };
}

/**
 * A word enters the intensive phase today. The one way in: the filling
 * below, and later a hard word coming back (#17). Changes `S.learning`;
 * nothing for a word already in learning.
 * @param {State} S @param {string} word  a `wordKey` @param {DayKey} today
 * @returns {boolean} whether it entered
 */
export function enterLearning(S, word, today) {
  if (!isWordKey(word) || !DAY.test(String(today)) || isInLearning(S, word)) return false;
  setLearning(S, word, IN_LEARNING, today);
  return true;
}

/**
 * A word in learning is learned today and leaves the six (#16 calls it when
 * its rule says so). Changes `S.learning`; nothing for a word not in learning.
 * @param {State} S @param {string} word @param {DayKey} today
 * @returns {boolean} whether it left
 */
export function leaveLearning(S, word, today) {
  if (!DAY.test(String(today)) || !isInLearning(S, word)) return false;
  setLearning(S, word, LEARNED, today);
  return true;
}

/* ---------- the learned rule (#16, docs/DLD-PLAN.md §1 "Learned") ----------
 *
 * A word leaves the six when, counting only the entries written since it
 * entered (the day of its `S.learning` record, that day included):
 *
 *   - it was answered right in LEARNED_TYPES different question types,
 *     told apart by catalogue id (two answers in `or_eyda` are one type; an
 *     id the catalogue no longer has counts for nothing);
 *   - at least LEARNED_RECALL of those types are recall, by the catalogue's
 *     `recall` flag read now (decision 4);
 *   - its right answers fall on at least LEARNED_DAYS different days;
 *   - its last LEARNED_LAST judged answers, of any type, were all right.
 *
 * "Seen, not judged" entries count for nothing (decision 7). The thresholds
 * and their reasons are at the top of the file.
 *
 * WHEN IT IS ASKED: on every answer, in core/answer.js `settle`, right after
 * the answer's entries are written (`noteLearned`). That is the one moment
 * the rule's answer can change — it reads nothing but the entries — and the
 * one path every answer takes, so a word moves the moment it has earned it
 * and "Ég kann" is right at once. All six words are checked, not only the
 * one just answered, so a word that earned it on another device moves on
 * the first answer after the merge. The new word does NOT enter there:
 * `settle` has no lexicon, and a word may enter only after its Orðakort
 * (#15), which is shown before a session. The next `fillLearning` (when a
 * session starts, or the app loads) brings it in, card first.            */

/** "1 gerð", "2 gerðum" (dative, after "í" / "af N"). */
const typesText = (k) => (k % 10 === 1 && k % 100 !== 11 ? "gerð" : "gerðum");
/** "1 degi", "2 dögum" (dative). */
const daysText = (k) => (k % 10 === 1 && k % 100 !== 11 ? "degi" : "dögum");

/**
 * The learned rule over a word's entries (those since it entered the six),
 * oldest first: `learned` with what earned it, or `learning` with how far
 * it has come against each line. Pure.
 * @param {WordEntry[]} entries
 * @returns {WordStatus & {recallType: string | null}}
 *   `recallType`: the recall type the word was last answered right in, or
 *   null — the question its review is asked in (core/answer.js).
 */
export function learnedRule(entries) {
  const judged = (entries || []).filter(isJudged);
  const right = judged.filter((e) => e.outcome === RIGHT && KNOWN_TYPES.has(e.type));
  const types = new Set(right.map((e) => e.type));
  const recall = [...types].filter((t) => isRecall(t));
  const days = new Set(right.map((e) => e.day)).size;
  const last = judged.slice(-LEARNED_LAST);
  const lastRight = last.filter((e) => e.outcome === RIGHT).length;
  const lastOk = last.length === LEARNED_LAST && lastRight === LEARNED_LAST;
  const recallRight = right.filter((e) => isRecall(e.type));
  const recallType = recallRight.length ? recallRight[recallRight.length - 1].type : null;

  const learned = types.size >= LEARNED_TYPES && recall.length >= LEARNED_RECALL
    && days >= LEARNED_DAYS && lastOk;
  const t = types.size, r = recall.length;
  /* A line that is met names the number; one that is not, the number
     against the line ("2 af 4"). */
  const typePart = t >= LEARNED_TYPES
    ? `rétt í ${t} ${typesText(t)} spurninga`
    : `rétt í ${t} af ${LEARNED_TYPES} ${typesText(LEARNED_TYPES)} spurninga`;
  const recallPart = r ? `þar af ${r} án þess að sjá orðið` : "engin þeirra án þess að sjá orðið";
  const dayPart = days >= LEARNED_DAYS ? `á ${days} ${daysText(days)}`
    : `á ${days} af ${LEARNED_DAYS} ${daysText(LEARNED_DAYS)}`;
  const lastPart = lastOk ? `síðustu ${LEARNED_LAST} svör rétt`
    : !judged.length ? "ekkert svar enn"
    : last.length < LEARNED_LAST ? `aðeins ${answersText(last.length)}`
    : lastRightText(lastRight, LEARNED_LAST);
  return { ...because(learned ? "learned" : "learning",
    `${typePart}, ${recallPart}, ${dayPart}; ${lastPart}`), recallType };
}

/**
 * The learned rule for a word in learning, over its entries since the day
 * it entered; null for a word not in learning. Pure.
 * @param {State} S @param {string} word
 * @returns {(WordStatus & {recallType: string | null}) | null}
 */
export function checkLearned(S, word) {
  if (!isInLearning(S, word)) return null;
  const since = learningOf(S)[word].d;
  return learnedRule(entriesOf(S, word).filter((e) => e.day >= since));
}

/**
 * Every word in learning that the rule says is learned leaves the six today
 * (`leaveLearning`). Called by core/answer.js `settle` after `noteWords`
 * (see "When it is asked" above). Changes `S.learning`.
 * @param {State} S @param {DayKey} today
 * @returns {{word: string, recallType: string | null, why: string}[]} the words that left
 */
export function noteLearned(S, today) {
  const out = [];
  if (!DAY.test(String(today))) return out;
  for (const word of wordsInLearning(S)) {
    const r = checkLearned(S, word);
    if (r && r.status === "learned" && leaveLearning(S, word, today))
      out.push({ word, recallType: r.recallType, why: r.why });
  }
  return out;
}

/* ---------- hard words (#17, docs/DLD-PLAN.md §1 "Hard words") --------------
 *
 * ANY word — not only the LÍNO-2 words of the intensive phase — is hard for a
 * pupil after HARD_WRONG wrong answers about it, in whatever question types,
 * within HARD_DAYS days (CONTEXT.md "Hard word"). The rule reads the word's
 * entries: the same history, through the same readers, as everything else
 * in this module (#42). "Seen, not judged" entries count for nothing
 * (decision 7). The constants and their reasons are at the top of the file.
 *
 * A DETECTION is the wrong answer that makes the HARD_WRONG-th within the
 * window. Only wrong answers AFTER the last detection count toward the next
 * one, so the fourth miss the same week is not a second detection on its
 * own: it takes HARD_WRONG new ones. `hardDetections` replays the entries
 * from the start, so the detections are worked out from the history alone
 * and nothing about them is saved. What the program does about one:
 *
 *   first detection    "Þrjár í röð" on the word, offered at once under the
 *                      verdict (control/drill.js `offerWordStreak`); outside
 *                      a session, the rescue drill offer on it; in Endalaus
 *                      lota, that offer when the pupil quits (`offerRescue`)
 *   second and later   back to the intensive phase (`comeBack`): the word
 *                      enters the words in learning today, its learned rule
 *                      counts from today, and its Orðakort is due again
 *                      before the next session (`owesCard`). A word that is
 *                      in learning already, or of a class that is never in
 *                      learning (LEARNING_CLASSES: pronouns, prepositions,
 *                      conjunctions …), gets "Þrjár í röð" again instead
 *
 * A word STOPS being hard when, since its last detection, its last
 * HARD_CLEAR judged answers were right and at least one of them came on a
 * later day (HARD_CLEAR at the top). It stays hard however long it is not
 * asked: nothing has shown that it is held. Its detections are never
 * forgotten, so a word that was hard once and is hard again goes back to the
 * intensive phase: "Þrjár í röð" was tried and did not hold.
 *
 * WHEN: on every answer, in core/answer.js `settle`, right after the
 * learned rule (`noteHard`); only a word that was answered wrong just now
 * can have a new detection. The guardian's view of one pupil lists the
 * words that are hard (`hardWords`, server/server.mjs /teacher/skillmap);
 * the pupil is shown no label, no list, no mode.                          */

/** "1 rangt svar", "3 röng svör". @param {number} k */
const wrongText = (k) => `${k} ${k % 10 === 1 && k % 100 !== 11 ? "rangt svar" : "röng svör"}`;

/**
 * Every detection in a word's entries, oldest first: the index of the entry
 * that made it, its day, and the question types of the HARD_WRONG wrong
 * answers. Pure.
 * @param {WordEntry[]} entries  oldest first
 * @returns {{at: number, day: string, types: string[]}[]}
 */
export function hardDetections(entries) {
  const list = entries || [];
  const out = [];
  /** @type {number[]} the wrong answers since the last detection */
  let wrongs = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || e.outcome !== WRONG || !DAY.test(String(e.day))) continue;
    const start = daysBefore(e.day, HARD_DAYS - 1);
    wrongs = [...wrongs.filter((k) => list[k].day >= start), i];
    if (wrongs.length < HARD_WRONG) continue;
    out.push({ at: i, day: e.day, types: [...new Set(wrongs.map((k) => list[k].type))] });
    wrongs = [];
  }
  return out;
}

/**
 * The hard-word rule over a word's entries, oldest first: `hard` or
 * `not-hard`, with its reason (#43). The reason never names a day: the
 * guardian reads it, and the notice promises that a teacher does not see
 * when a pupil practises (docs/PRIVACY.md §1a). Pure.
 * @param {WordEntry[]} entries
 * @param {DayKey} [today]  for a word never hard: the window its misses are
 *   counted in ends today (default: the day of its last entry)
 * @returns {WordStatus & {times: number, fresh: boolean}}
 *   `times`: how many detections; `fresh`: the last entry made the last one
 */
export function hardRule(entries, today) {
  const list = entries || [];
  const det = hardDetections(list);
  if (!det.length) {
    const end = today && DAY.test(String(today)) ? today : (list.length ? list[list.length - 1].day : "");
    const start = end ? daysBefore(end, HARD_DAYS - 1) : "";
    const k = list.filter((e) => e.outcome === WRONG && e.day >= start && e.day <= end).length;
    return { ...because("not-hard", `${k ? wrongText(k) : "ekkert rangt svar"} síðustu ${HARD_DAYS} daga; `
      + `orð er erfitt eftir ${HARD_WRONG} röng svör`), times: 0, fresh: false };
  }
  const last = det[det.length - 1];
  const after = list.slice(last.at + 1).filter(isJudged);
  const tail = after.slice(-HARD_CLEAR);
  const right = tail.filter((e) => e.outcome === RIGHT).length;
  const cleared = tail.length === HARD_CLEAR && right === HARD_CLEAR && tail.some((e) => e.day > last.day);
  const t = last.types.length;
  const what = `${wrongText(HARD_WRONG)} innan ${HARD_DAYS} daga, í ${t} ${typesText(t)} spurninga`
    + (det.length > 1 ? ` (${det.length}. skiptið)` : "");
  const since = cleared ? `síðan síðustu ${HARD_CLEAR} svör rétt`
    : !after.length ? "ekkert svar síðan"
    : tail.length < HARD_CLEAR ? `síðan ${right} af ${answersText(tail.length)} rétt`
    : right === HARD_CLEAR ? `síðan síðustu ${HARD_CLEAR} svör rétt, en öll sama dag`
    : `síðan ${lastRightText(right, HARD_CLEAR)}`;
  return { ...because(cleared ? "not-hard" : "hard", `${cleared ? "var erfitt: " : ""}${what}; ${since}`),
    times: det.length, fresh: last.at === list.length - 1 };
}

/** Is the word hard now? Its status with the reason (#43). Pure.
    @param {State} S @param {string} word @param {DayKey} [today] */
export const hardStatus = (S, word, today) => hardRule(entriesOf(S, word), today);

/**
 * Every word that is hard for this pupil now, the one hard most often
 * first, then by word: what the guardian's view of the pupil lists. Pure.
 * @param {State} S
 * @returns {{word: string, lemma: string, times: number, why: string}[]}
 */
export function hardWords(S) {
  const out = [];
  for (const word of wordsWithHistory(S)) {
    const r = hardStatus(S, word);
    if (r.status === "hard") out.push({ word, lemma: word.split("|")[0], times: r.times, why: r.why });
  }
  return out.sort((a, b) => b.times - a.times || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
}

/** May a hard word go back to the intensive phase now? Of a class the
    words in learning have (LEARNING_CLASSES), and not in learning already. */
const canComeBack = (S, word) => LEARNING_CLASSES.has(String(word).split("|")[1]) && !isInLearning(S, word);

/**
 * A word detected hard a second time goes back to the intensive phase today
 * (`enterLearning`, the seam #12 left for this): its learned rule counts
 * from today, and its Orðakort is owed again — `c` on its record is the
 * number of times the card must have been done (`owesCard`). The six stay
 * six: if they were full, the word that entered last (not one that came
 * back hard itself) is put back and enters again when there is room — its
 * card is done, so it does not wait for one. Changes `S.learning`.
 * @param {State} S @param {string} word @param {DayKey} today
 * @param {number} cardsDone  how many times the word's card has been done
 * @returns {boolean} whether it came back
 */
export function comeBack(S, word, today, cardsDone) {
  if (!canComeBack(S, word) || !enterLearning(S, word, today)) return false;
  S.learning[word].c = Math.min(1000, Math.max(0, Math.floor(num(cardsDone))) + 1);
  const now = wordsInLearning(S);
  if (now.length > LEARNING_SIZE) {
    const book = learningOf(S);
    const out = now.filter((k) => k !== word)
      .sort((a, b) => (num(book[a].c) > 0 ? 1 : 0) - (num(book[b].c) > 0 ? 1 : 0)
        || (book[a].d > book[b].d ? -1 : book[a].d < book[b].d ? 1 : a > b ? -1 : 1))
      .slice(0, now.length - LEARNING_SIZE);
    for (const k of out) setLearning(S, k, PUT_BACK, today);
  }
  return true;
}

/**
 * Does this word, in learning after coming back hard, still owe its
 * Orðakort? @param {State} S @param {string} word
 * @param {number} cardsDone  how many times its card has been done
 */
export function owesCard(S, word, cardsDone) {
  const r = learningOf(S)[word];
  return !!r && r.s === IN_LEARNING && num(r.c) > num(cardsDone);
}

/**
 * The hard-word rule after an answer (see WHEN above): for every word the
 * answer's entries were wrong about, a detection made by this very answer
 * is acted on — the second and later send the word back to the intensive
 * phase (`comeBack`) here; the first is handed back for the screen to offer
 * "Þrjár í röð". Changes `S.learning` only.
 * @param {State} S
 * @param {{word: string, outcome: string}[]} made  the entries just written (`noteWords`)
 * @param {DayKey} today
 * @param {(word: string) => number} [cardsDone]  how many times a word's card has been done
 * @returns {{word: string, times: number, action: "streak"|"learning", why: string}[]}
 */
export function noteHard(S, made, today, cardsDone = () => 0) {
  const out = [];
  if (!DAY.test(String(today))) return out;
  const seen = new Set();
  for (const { word, outcome } of made || []) {
    if (outcome !== WRONG || seen.has(word)) continue;
    seen.add(word);
    const r = hardStatus(S, word, today);
    if (!r.fresh) continue;
    /* Námsleiðin: no word enters learning before Orðin mín is open — the
       feature's own openness, never a count (review of #277, I3). */
    const back = r.times > 1 && featureOpen(S, "ordin_min") && comeBack(S, word, today, cardsDone(word));
    out.push({ word, times: r.times, action: back ? "learning" : "streak", why: r.why });
  }
  return out;
}

/* ---------- after an answer: the one call (#132) ---------------------------- */

/**
 * Everything word knowledge does with one answered question, in its order:
 * the entries (`noteWords`), the learned rule (`noteLearned`, #16: a word
 * that has earned it leaves the six and joins the review queue, asked in the
 * recall type it was last right in), and the hard rule (`noteHard`, #17).
 * core/answer.js `settle` calls this once per answered question and nothing
 * else of this module's writing, so the order cannot be got wrong by a caller.
 *
 * What the screen needs is handed back: the words met for the first time
 * (`met`, the day's and the session's new words), the words just learned,
 * and the words that just became hard — what to offer for them ("Þrjár í
 * röð") is the screen's to decide (control/drill.js).
 *
 * @param {State} S
 * @param {Task} task
 * @param {Pick<Judgement, "ok"|"effects"|"finish"> & {retry?: boolean, pending?: Judgement["pending"]}} j
 * @param {DayKey} today
 * @param {{ cardsDone?: (word: string) => number }} [opts]  how many times a word's Orðakort has been done
 * @returns {{ made: {word: string, type: string, outcome: string}[], met: number,
 *             learned: {word: string, recallType: ?string}[],
 *             hard: {word: string, times: number, action: "streak"|"learning", why: string}[] }}
 */
export function afterAnswer(S, task, j, today, { cardsDone = () => 0 } = {}) {
  const had = new Set(wordKeysMet(S));
  const made = noteWords(S, task, j, today);
  const met = new Set(made.map((m) => m.word).filter((w) => !had.has(w))).size;
  const learned = noteLearned(S, today);
  for (const { word, recallType } of learned) {
    if (!recallType) continue;
    queueWord(S, { w: word, t: recallType, sk: (catalogueEntry(recallType) || {}).skill || null }, today);
  }
  const hard = noteHard(S, made, today, cardsDone);
  return { made, met, learned, hard };
}

/**
 * The words that would enter next, in the order they would: see CHOOSING
 * above. Pure. `lex` is the pupil's lexicon (core/lexicon.js).
 * @param {State} S @param {{all: any[]}} lex @param {number} level  þyngd, 1–7
 * @returns {any[]} lexicon entries
 */
export function learningCandidates(S, lex, level) {
  const reach = hardReach(level);
  const book = learningOf(S);
  return (lex && Array.isArray(lex.all) ? lex.all : [])
    .filter((w) => typeof w.lino === "number" && LEARNING_CLASSES.has(w.c)
      && (typeof w.irr !== "number" || w.irr <= reach))
    .filter((w) => { const r = book[`${w.o}|${w.c}`]; return !r || r.s === PUT_BACK; })
    .sort((a, b) => a.lino - b.lino || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
}

/** The word that would enter next, or null when the list has run out.
    @param {State} S @param {{all: any[]}} lex @param {number} level @returns {string | null} */
export function nextToLearn(S, lex, level) {
  const w = learningCandidates(S, lex, level)[0];
  return w ? `${w.o}|${w.c}` : null;
}

/**
 * Keep the six full: words enter in LÍNO rank order until LEARNING_SIZE
 * are in learning or the list runs out. More than six — two devices filled
 * the set with different words before they merged — puts the newest back,
 * the rarer first, until six are left. Changes `S.learning`; safe to call
 * as often as wanted (nothing changes when the six are full).
 *
 * @param {State} S @param {{all: any[]}} lex
 * @param {{level: number, today: DayKey, ready?: (word: string) => boolean}} o
 *   `ready`: may this word enter now? (#15: has its Orðakort been done).
 *   The filling stops at the first that may not.
 * @returns {{entered: string[], putBack: string[]}}
 */
export function fillLearning(S, lex, { level, today, ready = () => true }) {
  const entered = [], putBack = [];
  if (!DAY.test(String(today))) return { entered, putBack };
  const rank = new Map((lex && Array.isArray(lex.all) ? lex.all : [])
    .filter((w) => typeof w.lino === "number").map((w) => [`${w.o}|${w.c}`, w.lino]));
  const now = wordsInLearning(S);
  if (now.length > LEARNING_SIZE) {
    /* Keep a word that came back hard (#17, `comeBack`), then the first to
       enter; on the same day the commoner word. */
    const book = learningOf(S), back = (k) => (num(book[k].c) > 0 ? 0 : 1);
    const keep = [...now].sort((a, b) => {
      const da = book[a].d, db = book[b].d;
      return back(a) - back(b) || (da < db ? -1 : da > db ? 1 : (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity) || (a < b ? -1 : 1));
    });
    for (const k of keep.slice(LEARNING_SIZE)) { setLearning(S, k, PUT_BACK, today); putBack.push(k); }
    return { entered, putBack };
  }
  let room = LEARNING_SIZE - now.length;
  if (room <= 0) return { entered, putBack };
  for (const w of learningCandidates(S, lex, level)) {
    if (room <= 0) break;
    const k = `${w.o}|${w.c}`;
    if (!ready(k)) break;
    if (enterLearning(S, k, today)) { entered.push(k); room--; }
  }
  return { entered, putBack };
}

/* ---------- the word records and the rescue ledger (#42) ------------------
 *
 * Saved as `words`, `drills` and `drillDays` (their slices are at the end of
 * the file), in the shapes they have had since v6.6. The readers hand back
 * the saved record itself, as the modules that read them always had it: a
 * reader must not change it. */

/** @type {(S: any) => Record<string, DrillRecord>} */
const ledgerOf = (S) => (S && S.drills) || {};

/* ---------- the word records, worked out from the entries (#132) ----------
 *
 * Word health, the collection, the ease of a question and word choice read a
 * word as a record {c, w, h}: right and wrong answers, and the last dozen
 * outcomes, oldest first ("1" right, "0" wrong). Until #132 that was a second
 * history, `S.words`, counted record by record (a table counted every box).
 * Now it is read off the word's entries: one per question (decision 2), "seen"
 * in neither count nor `h`. A word with a history is a word the pupil has met. */

/** The record of one history. @param {WordHistory} hist @returns {WordStat} */
function recordOf(hist) {
  let h = "";
  for (let k = hist.e.length - 1; k >= 0 && h.length < RECENT_KEEP; k--) {
    const o = hist.e[k][2];
    if (o === RIGHT) h = "1" + h; else if (o === WRONG) h = "0" + h;
  }
  return h ? { c: num(hist.c), w: num(hist.w), h } : { c: num(hist.c), w: num(hist.w) };
}

/** A word's record {c, w, h}, or undefined for a word never met.
    @param {State} S @param {string} word  a `wordKey` @returns {WordStat | undefined} */
export const wordRecord = (S, word) => {
  const hist = bookOf(S)[word];
  return hist && Array.isArray(hist.e) ? recordOf(hist) : undefined;
};

/** Every word record, as [word, record] pairs in the saved order.
    @param {State} S @returns {[string, WordStat][]} */
export const wordRecords = (S) => Object.entries(bookOf(S))
  .filter(([, hist]) => hist && Array.isArray(hist.e)).map(([k, hist]) => [k, recordOf(hist)]);

/** Every word with a history: the words this pupil has met.
    @param {State} S @returns {string[]} */
export const wordKeysMet = (S) => Object.keys(bookOf(S));

/** Append one outcome to a record's short history (for a record built by
    hand, as a test builds one). Changes `rec`.
    @param {Partial<WordStat>} rec @param {boolean} ok */
export function pushHistory(rec, ok) {
  rec.h = ((rec.h || "") + (ok ? "1" : "0")).slice(-RECENT_KEEP);
  return rec;
}

/** A word's rescue record {p, t, f, last, at}, or undefined for a word
    never drilled. @param {State} S @param {string} word @returns {DrillRecord | undefined} */
export const drillRecord = (S, word) => ledgerOf(S)[word];

/** Every rescue record, as [word, record] pairs.
    @param {State} S @returns {[string, DrillRecord][]} */
export const drillRecords = (S) => Object.entries(ledgerOf(S));

/** Words rescued on one day (only the last fortnight is kept).
    @param {State} S @param {DayKey} day @returns {number} */
export const rescuesOn = (S, day) => ((S && S.drillDays) || {})[day] || 0;

/**
 * Write a finished rescue drill into the ledger (core/wordhealth.js
 * `settleDrill`): one more drill on the word, passed or endured, the day, and
 * the word's answer count at its end; a pass also counts on the day.
 * @param {State} S @param {string} word
 * @param {{passed: boolean, at: number, today: DayKey}} drill
 */
export function noteRescue(S, word, { passed, at, today }) {
  const drills = (S.drills ||= {});
  const rec = (drills[word] ||= { p: 0, t: 0, f: 0, last: null, at: 0 });
  rec.t++;
  if (passed) rec.p++; else rec.f++;
  rec.last = today;
  rec.at = at;
  if (passed) {
    const day = (S.drillDays ||= {});
    day[today] = (day[today] || 0) + 1;
    /* Only the last fortnight is kept; the badge asks about one day. */
    for (const k of Object.keys(day)) if (k < daysBefore(today, 14)) delete day[k];
  }
}

/** @param {string} key @param {number} n */
function daysBefore(key, n) {
  const [y, m, d] = String(key).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - n));
  return t.toISOString().slice(0, 10);
}

/* ---------- what may be saved -------------------------------------------- */

const TYPE_RE = /^[a-z][a-z0-9_]{0,23}$/;
const isEntry = (x) => Array.isArray(x) && x.length === 3 && typeof x[0] === "string" && DAY.test(x[0]) &&
  typeof x[1] === "string" && TYPE_RE.test(x[1]) && OUTCOMES.has(x[2]);

/** A word key as the program makes it: 1–80 characters. */
const isWordKey = (k) => typeof k === "string" && k.length > 0 && k.length <= 80;

/**
 * Word knowledge rebuilt entry by entry out of whatever was saved: an old
 * copy, a hand-edited file or a hostile upload ends as the right shape.
 * What is not an entry is dropped; the totals are never below what the kept
 * entries show. Never throws.
 * @param {any} raw @returns {WordKnowledge}
 */
export function sanitiseWordKnowledge(raw) {
  /** @type {WordKnowledge} */
  const out = {};
  for (const [k, v] of Object.entries(obj(raw))) {
    if (!isWordKey(k) || !v || typeof v !== "object" || Array.isArray(v)) continue;
    const e = (Array.isArray(v.e) ? v.e : []).filter(isEntry).map((x) => [x[0], x[1], x[2]]);
    if (e.length > ENTRIES_MAX) e.splice(0, e.length - ENTRIES_MAX);
    const rights = e.filter((x) => x[2] === RIGHT).length;
    const wrongs = e.filter((x) => x[2] === WRONG).length;
    out[k] = { c: Math.max(n(v.c), rights), w: Math.max(n(v.w), wrongs), e };
  }
  return out;
}

/* ---------- two devices (see the top of the file) ------------------------- */

const tag = (x) => `${x[0]}\t${x[1]}\t${x[2]}`;

/** The entries of `l` that are not in `b`, as a multiset, in `l`'s order. */
function since(b, l) {
  const left = new Map();
  for (const x of b) left.set(tag(x), (left.get(tag(x)) || 0) + 1);
  const out = [];
  for (const x of l) {
    const t = tag(x), k = left.get(t) || 0;
    if (k > 0) left.set(t, k - 1); else out.push(x);
  }
  return out;
}

/** `r` with `extra` put in: each after the last entry of its day or before. */
function insertByDay(r, extra) {
  const out = r.map((x) => [...x]);
  for (const x of extra) {
    let at = out.length;
    while (at > 0 && out[at - 1][0] > x[0]) at--;
    out.splice(at, 0, [...x]);
  }
  return out;
}

/** One word, three ways. `b` undefined: no common past. */
function mergeWord(b, l, r) {
  if (!l) return r;
  if (!r) return l;
  if (!b) {
    /* No common past: what both hold is one history, not two. */
    const extra = since(r.e, l.e);
    const e = insertByDay(r.e, extra);
    const count = (o) => e.filter((x) => x[2] === o).length;
    return { c: Math.max(l.c, r.c, count(RIGHT)), w: Math.max(l.w, r.w, count(WRONG)), e };
  }
  const e = insertByDay(r.e, since(b.e, l.e));
  if (e.length > ENTRIES_MAX) e.splice(0, e.length - ENTRIES_MAX);
  return { c: add(b.c, l.c, r.c), w: add(b.w, l.w, r.w), e };
}

/**
 * The three-way merge of core/merge.js for word knowledge: `base` what this
 * device and the server last agreed on (or undefined), `local` this device,
 * `remote` the server. Nothing written on either side since `base` is lost;
 * nothing is counted twice. Pure.
 * @returns {WordKnowledge}
 */
export function mergeWordKnowledge(base, local, remote) {
  const hasBase = !!base && typeof base === "object";
  const B = sanitiseWordKnowledge(base), L = sanitiseWordKnowledge(local), R = sanitiseWordKnowledge(remote);
  /** @type {WordKnowledge} */
  const out = {};
  for (const k of new Set([...Object.keys(R), ...Object.keys(L)])) {
    /* A word the base had not yet: everything on this device is new since. */
    const b = hasBase ? (B[k] || { c: 0, w: 0, e: [] }) : undefined;
    out[k] = mergeWord(b, L[k], R[k]);
  }
  return out;
}

/* ---------- the slice ------------------------------------------------------ */

const KNOWN_TYPES = new Set(CATALOGUE_IDS);

/**
 * The server's check (server/guard.mjs `cleanState`): rebuilt by the same
 * function the browser loads with, then held to the program and the
 * calendar — no entry after tomorrow (`ctx.limit`), no question type the
 * catalogue does not have, at most WORDS_MAX words. Drops, never rejects.
 * The size of the whole file is bounded by the server's ceiling on a
 * pupil's progress (docs/adr/0001; the early warning is #44).
 * @param {any} value @param {import("../types").CleanContext} ctx
 * @returns {WordKnowledge}
 */
export function cleanWordKnowledge(value, { limit }) {
  const all = sanitiseWordKnowledge(value);
  /** @type {WordKnowledge} */
  const out = {};
  for (const [k, h] of Object.entries(all).slice(0, WORDS_MAX)) {
    const e = h.e.filter((x) => x[0] <= limit && KNOWN_TYPES.has(x[1]));
    out[k] = { c: h.c, w: h.w, e };
  }
  return out;
}

/** `S.wordKnowledge`. Nothing the pupil typed (decision 10).
    @type {import("../types").Slice<WordKnowledge>} */
export const wordKnowledgeSlice = {
  key: "wordKnowledge",
  blank: () => ({}),
  /* Older than RESET_BEFORE: empty (decision 6). Otherwise rebuilt entry by
     entry: nothing of the wrong shape survives a load. */
  migrate: (raw, whole) =>
    (num(obj(whole).v) < RESET_BEFORE ? {} : sanitiseWordKnowledge(raw)),
  merge: (base, local, remote) => mergeWordKnowledge(base, local, remote),
  clean: cleanWordKnowledge,
  ownText: false,
};

/* ---------- the slice of the words in learning (#12) ----------------------- */

/**
 * `S.learning` rebuilt record by record out of whatever was saved: what is
 * not a word key with a known status, a day and a change count is dropped.
 * Never throws. @param {any} raw @returns {import("../types").Learning}
 */
export function sanitiseLearning(raw) {
  /** @type {import("../types").Learning} */
  const out = {};
  for (const [k, v] of Object.entries(obj(raw))) {
    if (Object.keys(out).length >= LEARNING_MAX) break;
    if (!isWordKey(k) || !isObj(v) || !LEARNING_STATES.has(v.s) || !DAY.test(String(v.d))) continue;
    out[k] = { s: v.s, d: v.d, n: Math.max(1, n(v.n, 1000)) };
    /* `c`: a word that came back hard owes its card this many times (#17). */
    if (v.s === IN_LEARNING && n(v.c, 1000) > 0) out[k].c = n(v.c, 1000);
  }
  return out;
}

/* Which of two records of one word stands: more changes, then the further
   status (learned over in learning over put back), then the later day. */
const STATUS_ORDER = { [PUT_BACK]: 0, [IN_LEARNING]: 1, [LEARNED]: 2 };
const laterRecord = (l, r) => (l.n !== r.n ? (l.n > r.n ? l : r)
  : l.s !== r.s ? (STATUS_ORDER[l.s] > STATUS_ORDER[r.s] ? l : r)
  : l.d >= r.d ? l : r);

/**
 * Two devices: per word, the record with more status changes (a status only
 * moves on, and every move counts one). The base is not needed. More than
 * six in learning afterwards is put right by the next `fillLearning`. Pure.
 * @returns {import("../types").Learning}
 */
export function mergeLearning(base, local, remote) {
  const L = sanitiseLearning(local), R = sanitiseLearning(remote);
  /** @type {import("../types").Learning} */
  const out = {};
  for (const k of keys(R, L)) {
    const l = L[k], r = R[k];
    out[k] = { ...(!l ? r : !r ? l : laterRecord(l, r)) };
  }
  return out;
}

/** `S.learning`: which LÍNO-2 words the pupil is learning and has learned,
    with the day each moved. Nothing the pupil typed.
    @type {import("../types").Slice<import("../types").Learning>} */
export const learningSlice = {
  key: "learning",
  blank: () => ({}),
  migrate: (raw) => sanitiseLearning(raw),
  merge: (base, local, remote) => mergeLearning(base, local, remote),
  /* The server: the same rebuilding, and no day after tomorrow. */
  clean: (value, { limit }) => Object.fromEntries(Object.entries(sanitiseLearning(value))
    .filter(([, r]) => r.d <= limit)),
  ownText: false,
};

/* ---------- the slices of the rescue ledger (issues #50, #42) ---------------
 * The rescue ledger as slices of the saved state (core/slices.js), so
 * core/merge.js and server/guard.mjs merge and check it through this module.
 * (The word records' own slice, `words`, went in #132: they are read off the
 * entries now.) */

/** The rescue ledger, saved as `drills`: per word {p: rescues, t: drills started and finished, f: drills
    endured without passing, last: date, at: the word's answer count when the
    last one ended}. @type {Slice} */
export const drillsSlice = {
  key: "drills",
  blank: () => ({}),
  migrate: (raw) => (raw && typeof raw === "object" ? { ...raw } : {}),
  /* Counts are added like any counter; the date and the answer count at the
     last rescue are the later of the two. */
  merge(B, L, R) {
    const out = {};
    for (const k of keys(L, R)) {
      const b = obj(B)[k], l = obj(L)[k], r = obj(R)[k];
      const m = !l ? { ...r } : !r && !b ? { ...l } : counters(b, l, r, ["p", "t", "f"]);
      m.last = later(obj(l).last, obj(r).last);
      m.at = Math.max(num(obj(l).at), num(obj(r).at));
      out[k] = m;
    }
    return out;
  },
  /* Per word, numbers and one date. */
  clean(value) {
    const drills = {};
    for (const [k, v] of pairs(value, 30000)) {
      if (!isObj(v)) continue;
      drills[k] = { p: n(v.p, 10000), t: n(v.t, 10000), f: n(v.f, 10000),
        last: dayStr(v.last), at: n(v.at) };
    }
    return drills;
  },
  ownText: false,
};

/** Saved as `drillDays`: rescues per day, for one badge, a fortnight deep. @type {Slice} */
export const drillDaysSlice = {
  key: "drillDays",
  blank: () => ({}),
  migrate: (raw) => (raw && typeof raw === "object" ? { ...raw } : {}),
  merge: (B, L, R) => counters(B, L, R, keys(L, R)),
  clean: (value) => Object.fromEntries(pairs(value, 40, 10)
    .filter(([k]) => DAY.test(k)).map(([k, v]) => [k, n(v, 1000)])),
  ownText: false,
};
