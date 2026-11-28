// @ts-check
/* The texts and the story map: one reader for both (issue #128).

   The texts are hand-written, one plain-text file each in content/textar/,
   and the story map's six parts are one plain file, content/sogukort/sogukort.tsv.
   The build (pipeline/content_io.py, pipeline/build_exercises.py) checks
   them — a text whose marks do not follow the map does not build — and
   hands them over as `EX.textar` and `EX.sogukort` (data/exercises.js).
   Nothing is checked again here: what the build let through is a good text.

   Everything that reads a text reads it through here, in the words of
   CONTEXT.md: Lesskilningur's and Frásögn's builders (tasks/lesskilningur.js,
   tasks/frasogn.js), the server's rubrics (server/rubric-*.mjs), the icons
   (ui/storyicons.js) and the review page (tools/review.mjs).

   ---- the story map (CONTEXT.md "Story map") ----------------------------------

     STORY_PARTS     the six parts in story order, each
                       id    the part, as a text's sentences carry it (`p`)
                       nm    its name, as the pupil reads it beside the icon
                       also  the other name a writer may use (kveikja,
                             tilfinning), or null
                       acc   the name with the article, in the accusative
                             ("passar ekki við útkomuna")
                       ask   the question the part answers
     STORY_PART_IDS  their ids
     storyPart(id)   one part, or null
     ORDER_BREAK     what a wrong summary may break besides a part: "röð"
     breakNote(brot) why a wrong summary does not follow the map

   ---- a text (types.d.ts `Text`) --------------------------------------------------

     { id, lvl, k, s: [sentence], q: [question] }
       k     "saga" (a story) or "fræðitexti" (a subject text)
       lvl   its þyngd
       s     its sentences, in order: { t, p, e?, ref?, g?, tok? }
               t    the sentence
               p    its mark: a story-map part, aðalatriði, smáatriði or annað
               e    a story's episode (1, 2, 3), from þyngd 3
               ref  the pronouns in it and what each points at (#33)
               g    the gaps Frásögn step 3 may make in it (#36)
               tok  its words, for a question that taps one
       q     its questions: { k, … } — aðalatriði, samantekt, kjarni (#30–#32)

   ---- the reader ------------------------------------------------------------------

     TEXTS = textLibrary(EX.textar), and textLibrary(list) for a test or a
     server handed other data:
       all, stories, subjectTexts    every text, in the build's order
       byId(id)                      one text, or null
       fromContext(context, kind)    the text a server-graded question is
                                     about, by the id it carries
                                     (`context.texti`), if it is of `kind`
     and for one text:
       isStory, isSubject, sentencesOf, episodesOf, questionOf, mainIdeaAt,
       namesIn                                                              */

import { EX } from "../../../data/exercises.js";

/** @typedef {import("../types").StoryPart} StoryPart */
/** @typedef {import("../types").Text} Text */
/** @typedef {import("../types").TextSentence} TextSentence */

/* ---------- the story map ------------------------------------------------- */

/** @type {readonly StoryPart[]} */
export const STORY_PARTS = Object.freeze((EX.sogukort || []).map((p) => Object.freeze({ ...p })));

/** The six ids, in story order. */
export const STORY_PART_IDS = Object.freeze(STORY_PARTS.map((p) => p.id));

/** What a wrong summary may break besides a part: the order of events. */
export const ORDER_BREAK = "röð";

/** @type {(id: string) => ?StoryPart} */
export const storyPart = (id) => STORY_PARTS.find((p) => p.id === id) || null;

/** Why a wrong summary does not follow the map, from what the text file
    says it breaks (a part, or röð).
    @type {(brot: string) => string} */
export const breakNote = (brot) => (brot === ORDER_BREAK
  ? "Í þessari samantekt gerast hlutirnir í annarri röð en í sögunni."
  : `Þessi samantekt passar ekki við **${(storyPart(brot) || { acc: brot }).acc}** í sögunni.`);

/* ---------- one text ------------------------------------------------------ */

/** @type {(tx: Text) => boolean} */
export const isStory = (tx) => tx.k === "saga";

/** @type {(tx: Text) => boolean} */
export const isSubject = (tx) => tx.k === "fræðitexti";

/** The text's sentences, as the pupil reads them. @type {(tx: Text) => string[]} */
export const sentencesOf = (tx) => tx.s.map((s) => s.t);

/**
 * A story's episodes in order (CONTEXT.md "Episode"): each with its number
 * (0 for a story of one) and its sentences with their place in the text.
 * @param {Text} tx
 * @returns {{ ep: number, s: { s: TextSentence, k: number }[] }[]}
 */
export function episodesOf(tx) {
  const eps = [...new Set(tx.s.map((s) => s.e || 0))];
  return eps.map((ep) => ({ ep, s: tx.s.map((s, k) => ({ s, k })).filter((x) => (x.s.e || 0) === ep) }));
}

/** The text's question of kind `k` (aðalatriði, samantekt, kjarni), or null.
    @type {(tx: Text, k: string) => any} */
export const questionOf = (tx, k) => tx.q.find((q) => q.k === k) || null;

/** Where the main-idea sentence of a subject text stands, or -1.
    @type {(tx: Text) => number} */
export const mainIdeaAt = (tx) => tx.s.findIndex((s) => s.p === "aðalatriði");

/** Words with a capital letter in the text: its names, and the first word of
    each sentence (common words, harmless to keep). @type {(tx: Text) => string[]} */
export const namesIn = (tx) => [...new Set(tx.s.flatMap((s) => s.t.match(/\p{Lu}\p{L}*/gu) || []))];

/* ---------- the reader ---------------------------------------------------- */

/**
 * A reader over a list of built texts.
 * @param {readonly Text[]} [list]
 */
export function textLibrary(list = EX.textar || []) {
  const all = Object.freeze([...list]);
  return Object.freeze({
    all,
    stories: Object.freeze(all.filter(isStory)),
    subjectTexts: Object.freeze(all.filter(isSubject)),
    /** @type {(id: string) => ?Text} */
    byId: (id) => all.find((t) => t.id === id) || null,
    /** The text a request is about, by its id alone, if it is of `kind`.
        @type {(context: any, kind: string) => ?Text} */
    fromContext(context, kind) {
      const id = context && typeof context.texti === "string" ? context.texti : "";
      const tx = id ? all.find((t) => t.id === id) : null;
      return tx && tx.k === kind ? tx : null;
    },
  });
}

/** The texts of this build. */
export const TEXTS = textLibrary();
