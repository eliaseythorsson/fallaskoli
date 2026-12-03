// @ts-check
/* Every rubric the server reads with (issue #130): one list, for the server
 * (server.mjs, with the Claude plug when ANTHROPIC_API_KEY is set) and for
 * the test that holds it to the catalogue (tests/server/grading-rubrics.test.js):
 * every server-graded type of core/catalogue.js must have a rubric here for
 * its reader (`readsAs`). A new server-graded type is its catalogue entry,
 * its builder, and one line here. */

import { eiginRubric } from "./rubric-eigin.mjs";
import { setningRubric } from "./rubric-setning.mjs";
import { tengslRubric } from "./rubric-tengsl.mjs";
import { kjarniRubric } from "./rubric-kjarni.mjs";
import { sagaRubric } from "./rubric-saga.mjs";
import { frasognRubrics } from "./rubric-frasogn.mjs";

/** @param {any} lex  the server's lexicon (core/lexicon.js) */
export function allRubrics(lex) {
  return [eiginRubric(lex), setningRubric(lex), tengslRubric(lex), kjarniRubric(), sagaRubric(), ...frasognRubrics()];
}
