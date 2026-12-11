// @ts-check
/* The features of the program, as the guide (Námsleiðin) knows them: every
   thing a pupil is shown how to use, declared once.

   The guide is COMPUTED from these declarations, the catalogue's question
   types and the order in core/guide-tuning.js (core/guide.js). A feature
   that is not here is never explained; a feature that is here is explained
   exactly once, either when its event first happens or at its place on the
   path. Nothing in this file is a sitting number: when a feature comes is
   worked out from what it needs and from the order.

   Every entry:

     id       the stable key. A pupil's record says which features have been
              explained by it (the moment's id is "feature:<id>"), so it is
              never renamed. The feature's words are TEXTS.features[id] in
              core/guide-tuning.js — the id is the text key.
     beat     where in a sitting its explanation belongs:
              "before"  a place to go — shown before the practice
              "after"   a consequence — shown where the result landed
     needs    what must be true before it can be explained, each one of
                "feature:<id>"   that feature is open
                "skill:<id>"     that skill is open (its first sitting done).
                                 A pupil who does not have the skill at all
                                 is not held back by it.
                "skillsDone:<n>" the first n skills of the pupil's order have
                                 finished their guided sittings
                "skillsOpen:<n>" n skills are open
                "typesMet:<n>"   the pupil has met n question types
              A count the pupil's material can never reach (a ceiling that
              leaves two skills) is met when there is nothing more to wait
              for. Conditions, never sitting numbers.
     target   the key of what its spotlight aims at: an element of the
              real screen that carries `data-guide="<key>"`. Every key is
              listed once in ui/guide-targets.js, with the tab it is on and
              when it is on the screen; tests/ui/guide-targets.test.js holds
              the two files and the source to each other, and
              tools/guide-test.mjs finds every one in the built page.
     event    (optional) the name of what triggers the explanation earlier
              than its place on the path: the first time it happens, the
              feature is explained then.
     eventOnly (optional) true: it has NO place on the path. It is explained
              when its event first happens (a teacher starts a live round)
              and the guide does not wait for it.
     start    (optional) true: open before the first sitting. The guide's own
              welcome; not one of a sitting's scheduled moments.
     with     (optional) the id of the feature it is explained together
              with: one moment, one place on the path, the other feature's
              needs and beat. It keeps its own words and its own target.
     gives    (optional) what opening it gives the pupil, from GIVES below.
              "words": the words in learning exist from here on, so a
              question type that needs them (core/catalogue.js `needs`) can
              be asked. "reading": sittings offer their skill's Lesefni page.

   The ORDER of the features on the path is not here: it is FEATURE_ORDER in
   core/guide-tuning.js, the one file the owner tunes. `guideFaults`
   (core/guide.js) holds the two files, and the catalogue, to each other.

   Data only. The gate ("is this feature open?") and the screens come with
   the features themselves, one by one. Imports nothing. */

/**
 * @typedef {object} Feature
 * @property {string} id
 * @property {"before"|"after"} beat
 * @property {readonly string[]} needs
 * @property {string} target
 * @property {string} [event]
 * @property {true} [eventOnly]
 * @property {true} [start]
 * @property {string} [with]
 * @property {readonly string[]} [gives]
 */

/** What a feature can give (`gives`). */
export const GIVES = Object.freeze(["words", "reading"]);

/** @type {Feature[]} */
const LIST = [
  /* The guide itself: the welcome, the year, the map of the journey. */
  { id: "namsleidin", beat: "before", needs: [], target: "guide.map", start: true },

  /* The screens. The tabs come with the tour of them (the Færnikort's own
     with the Færnikort). What Stillingar explains, and holds back until
     then, is the material and the goals inside it; Merki likewise: the tab
     opens as "Framvinda", and the pane of badges comes with the feature. */
  { id: "faernikort", beat: "after", needs: [], target: "tab.map" },
  { id: "flipar", beat: "before", needs: [], target: "tabs" },
  { id: "lesefni", beat: "before", needs: [], target: "tab.lessons", with: "flipar", gives: ["reading"] },
  { id: "stillingar", beat: "after", needs: ["feature:flipar"], target: "settings.material" },

  /* What an answer earns and moves. */
  { id: "xp", beat: "after", needs: ["feature:faernikort"], target: "summary.xp" },
  { id: "thyngd", beat: "after", needs: ["feature:xp"], target: "map.thyngd" },
  { id: "dagsmarkmid", beat: "after", needs: ["feature:xp"], target: "practice.goal" },
  { id: "merki", beat: "after", needs: ["feature:flipar"], target: "progress.badges", event: "badge.won" },

  /* What a wrong answer leads to. */
  { id: "annad_taekifaeri", beat: "before", needs: [], target: "question.retry", event: "retry.first" },
  { id: "upprifjun", beat: "before", needs: [], target: "header.due", with: "annad_taekifaeri" },
  { id: "villurnar_minar", beat: "after", needs: [], target: "practice.mine", event: "pattern.first" },
  { id: "thrjar_i_rod", beat: "before", needs: ["feature:villurnar_minar"], target: "question.three",
    event: "threeinrow.offered" },

  /* Ways to practise. Lota dagsins and Blandað open when the first three
     skills are done — a condition, wherever on the path that falls. */
  { id: "lota_dagsins", beat: "after", needs: ["skillsDone:3"], target: "practice.today" },
  { id: "blandad", beat: "after", needs: [], target: "practice.mixed", with: "lota_dagsins" },
  { id: "lotuval", beat: "before", needs: ["feature:lota_dagsins"], target: "practice.picker" },
  { id: "endalaus_lota", beat: "after", needs: ["feature:lotuval"], target: "practice.endless" },

  /* With others. A duel is taught with a practice duel against a simulated
     opponent; team duels and live rounds are explained when a teacher first
     starts one, so they have no place on the path. */
  { id: "einvigi", beat: "after", needs: ["feature:flipar", "typesMet:3"], target: "class.duel",
    event: "challenge.incoming" },
  { id: "lidaeinvigi", beat: "before", needs: [], target: "practice.teamduel",
    event: "teamduel.started", eventOnly: true },
  { id: "lifandi_umferd", beat: "before", needs: [], target: "practice.live",
    event: "live.started", eventOnly: true },
  { id: "ritun_vikunnar", beat: "after", needs: ["feature:flipar"], target: "practice.writing" },
  /* A teacher's assignment: explained the moment the first one arrives, as
     a live round is. The assignment itself is never held back (an
     assignment makes its own policy, core/assignment.js), and its types
     become met as it asks them (review I5). */
  { id: "verkefni", beat: "before", needs: [], target: "practice.assign",
    event: "assignment.arrived", eventOnly: true },
  /* The room of a group: the leaderboard and the group's weekly goal. Each
     is explained the first time it is really on the pupil's screen — the
     board on a server, the goal when the group has one — and not before
     (review N1): with no server there is no board, and early on most groups
     have no goal. Both after Einvígi, whose explanation points at them too
     when they are there (ui/guide-shows.js); what was pointed at there is
     explained by it, and its event then means nothing. */
  { id: "stigatafla", beat: "after", needs: ["feature:einvigi"], target: "class.board",
    event: "board.shown", eventOnly: true },
  { id: "hopmarkmid", beat: "after", needs: ["feature:einvigi"], target: "class.goal",
    event: "classgoal.shown", eventOnly: true },

  /* The word track. */
  { id: "ordin_min", beat: "before", needs: ["skill:ordaford"], target: "progress.words", gives: ["words"] },
  { id: "ordakort", beat: "before", needs: ["feature:ordin_min"], target: "progress.wordcard" },
  { id: "bjorgun", beat: "after", needs: ["feature:ordin_min"], target: "practice.rescue",
    event: "rescue.offered" },
  { id: "erfid_ord", beat: "after", needs: ["feature:ordin_min"], target: "question.hardword",
    event: "hardword.first" },
];

/** Every feature, as declared. @type {readonly Readonly<Feature>[]} */
export const FEATURES = Object.freeze(LIST.map((f) => Object.freeze(f)));

/** Every feature id, as declared. */
export const FEATURE_IDS = Object.freeze(FEATURES.map((f) => f.id));

const BY_ID = new Map(FEATURES.map((f) => [f.id, f]));

/** @type {(id: string) => ?Readonly<Feature>} */
export const featureById = (id) => BY_ID.get(id) || null;
