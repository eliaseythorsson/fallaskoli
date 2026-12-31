/* What a spotlight of Námsleiðin can aim at: THE one list of target keys.

   A feature declares the key of its spotlight (core/features.js `target`).
   The element is whichever one on the real screen carries

       data-guide="<key>"

   written where the element is built (src/body.html, or the ui/ file named
   below), so the attribute moves with the element and a change of layout
   needs no change here. This file says, beside every key, where that
   element is: the tab to open first, the pane inside it, and WHEN it is on
   the screen at all — many targets exist only in a passing state (the offer
   of a second try, the summary of a session).

     view   the tab whose section holds it (app.js `VIEWS`), or null for an
            element outside the tabs
     pane   (optional) the pane of Merki og framvinda: "badges", "stats", "words"
     when   one of WHEN below: the state of the program in which the element
            exists. The player never forces a state: if the element is not
            there, the explanation is shown as a card, without a ring
            (ui/guide.js `spotlight`).
     built  the file that writes the attribute, for whoever goes looking

   A key is the target of a feature (core/features.js `target`), of a part
   of a question (core/guide-tuning.js QUESTION_PARTS: "question.<id>"), or
   of one beat of a feature's explanation (ui/guide-shows.js: the second or
   third thing it points at), or a place named in PLACES below.

   Three checks hold this list:
     tests/ui/guide-targets.test.js   every `target` of core/features.js and
                                      every question part is a key here and
                                      every key here is used;
                                      every key is written as an attribute in
                                      the file `built` names;
     tools/guide-test.mjs             every key resolves to a visible element
                                      in the built page, in real Chrome, in
                                      the state `when` names. A key that does
                                      not is named in the failure.

   Data only: no DOM, imports nothing, so a test in node reads it. */

/** The states a target can need. The words are for people; the browser test
    has one way of reaching each (tools/guide-test.mjs `REACH`). */
export const WHEN = Object.freeze({
  rest: "at rest: no session, drill, duel or live round is running (the tabs are hidden during a session)",
  guide: "drawn by the player itself: the map of the journey",
  summary: "the summary of a finished session is on the board",
  question: "a question of a session is on the board, not answered yet (and it has that part)",
  verdict: "a question of a session has just been answered: its verdict is under it",
  retry: "a wrong answer has just been offered a second try",
  three: "Þrjár í röð has just been offered under a verdict, on an error pattern",
  hardword: "Þrjár í röð has just been offered under a verdict, on a word that became hard",
  patterns: "at rest, and the pupil has an active error pattern (Villurnar mínar is in the picker)",
  due: "at rest, and something is due in the review queue",
  thyngd: "the pupil has a þyngd in at least one skill of the Færnikort",
  carddue: "a word card is due (there is room among the words in learning)",
  rescue: "a rescue drill has just been offered on the board",
  teamduel: "a team duel the teacher set is waiting for the pupil",
  live: "a teacher has opened a live round for the pupil's group",
  assign: "a teacher has set the pupil's group an assignment (on a server)",
  classgoal: "the pupil's group has a goal this week (on a server)",
});

/**
 * @typedef {object} GuideTarget
 * @property {?string} view
 * @property {string} [pane]
 * @property {keyof typeof WHEN} when
 * @property {string} built
 */

/** @type {Readonly<Record<string, Readonly<GuideTarget>>>} */
export const TARGETS = Object.freeze({
  /* The guide itself. */
  "guide.map": { view: null, when: "guide", built: "src/js/ui/guide.js" },

  /* The tabs. */
  "tabs": { view: null, when: "rest", built: "src/body.html" },
  "tab.map": { view: null, when: "rest", built: "src/body.html" },
  "tab.lessons": { view: null, when: "rest", built: "src/body.html" },

  /* The header: the way into Leiðarvísir (ui/leidarvisir.js). No feature
     declares it yet: see PLACES below. */
  "header.lookup": { view: null, when: "rest", built: "src/body.html" },

  /* The header and the line under it. */
  "header.xp": { view: null, when: "rest", built: "src/body.html" },
  "header.weeks": { view: null, when: "rest", built: "src/body.html" },
  "header.level": { view: null, when: "rest", built: "src/body.html" },
  "header.due": { view: null, when: "due", built: "src/body.html" },
  "header.thyngd": { view: null, when: "rest", built: "src/body.html" },

  /* Færnikort. */
  "map.thyngd": { view: "map", when: "thyngd", built: "src/js/ui/skillmap.js" },

  /* Æfa, at rest: the board's head and the picker. */
  "practice.goal": { view: "practice", when: "rest", built: "src/body.html" },
  "practice.today": { view: "practice", when: "rest", built: "src/js/ui/session.js" },
  "practice.picker": { view: "practice", when: "rest", built: "src/js/ui/session.js" },
  "practice.sizes": { view: "practice", when: "rest", built: "src/js/ui/session.js" },
  "practice.mixed": { view: "practice", when: "rest", built: "src/js/ui/session.js" },
  "practice.patterns": { view: "practice", when: "patterns", built: "src/js/ui/session.js" },
  "practice.mine": { view: "practice", when: "patterns", built: "src/js/ui/session.js" },
  "practice.endless": { view: "practice", when: "rest", built: "src/js/ui/session.js" },
  "practice.writing": { view: "practice", when: "rest", built: "src/js/ui/writing.js" },

  /* Æfa: the strips over the board. */
  "practice.rescue": { view: "practice", when: "rescue", built: "src/js/ui/drill.js" },
  "practice.teamduel": { view: "practice", when: "teamduel", built: "src/js/ui/duel.js" },
  "practice.live": { view: "practice", when: "live", built: "src/js/ui/live.js" },
  "practice.assign": { view: "practice", when: "assign", built: "src/js/ui/session.js" },

  /* Æfa: inside a session. */
  "question.retry": { view: "practice", when: "retry", built: "src/js/ui/answer-flow.js" },
  "question.three": { view: "practice", when: "three", built: "src/js/ui/session.js" },
  "question.hardword": { view: "practice", when: "hardword", built: "src/js/ui/session.js" },
  "summary.xp": { view: "practice", when: "summary", built: "src/js/ui/session.js" },

  /* The parts of a question, pointed at once on the first question of the
     first sitting (core/guide-tuning.js QUESTION_PARTS). One function
     writes all five attributes (ui/render.js `markQuestionParts`). */
  "question.example": { view: "practice", when: "question", built: "src/js/ui/render.js" },
  "question.lesson": { view: "practice", when: "question", built: "src/js/ui/render.js" },
  "question.hint": { view: "practice", when: "question", built: "src/js/ui/render.js" },
  "question.flag": { view: "practice", when: "question", built: "src/js/ui/render.js" },
  "question.explain": { view: "practice", when: "verdict", built: "src/js/ui/render.js" },

  /* Merki og framvinda. */
  "progress.badges": { view: "progress", when: "rest", built: "src/body.html" },
  "progress.wordspane": { view: "progress", when: "rest", built: "src/body.html" },
  "progress.words": { view: "progress", pane: "words", when: "rest", built: "src/body.html" },
  "progress.wordcard": { view: "progress", pane: "words", when: "carddue", built: "src/js/ui/panels.js" },

  /* Skólastofan. */
  "class.duel": { view: "class", when: "rest", built: "src/body.html" },
  "class.board": { view: "class", when: "rest", built: "src/body.html" },
  "class.goal": { view: "class", when: "classgoal", built: "src/js/ui/classgoal.js" },
  "class.roster": { view: "class", when: "rest", built: "src/body.html" },

  /* Stillingar. */
  "settings.material": { view: "settings", when: "rest", built: "src/body.html" },
  "settings.goal": { view: "settings", when: "rest", built: "src/body.html" },
  "settings.transfer": { view: "settings", when: "rest", built: "src/body.html" },
});

/** Keys that are not the target of a declared feature or of a part of a
    question: places a card may point at by name (the end of the guide
    points at Leiðarvísir, #284). Held like every other key: written as an
    attribute, and found in the built page. */
export const PLACES = Object.freeze(["header.lookup"]);

/** Every key, in the order above. */
export const TARGET_KEYS = Object.freeze(Object.keys(TARGETS));

/** Where a key's element is, or null for a key nobody declared.
    @param {string} key @returns {?Readonly<GuideTarget>} */
export const targetOf = (key) => (Object.prototype.hasOwnProperty.call(TARGETS, key) ? TARGETS[key] : null);

/** The selector of a key's element. @param {string} key */
export const targetSelector = (key) => `[data-guide="${String(key).replace(/["\\]/g, "\\$&")}"]`;
