/* Every server-graded type can be read on the server (issue #130).

   A server-graded type with no rubric used to be found out by a pupil: the
   server answered "off", the question ended "not judged", and every
   server-graded type was switched off for the rest of the visit. Now this
   test holds the server's one list of rubrics (server/rubrics.mjs) to the
   catalogue, and if a server ever has fewer readers than the app knows, the
   types it cannot read stay hidden on their own. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { CATALOGUE, readsAs } from "../../src/js/core/catalogue.js";
import { blankState, effectivePolicy } from "../../src/js/core/state.js";
import { setServerGrader, resetServerGrader } from "../../src/js/core/servergrader.js";
import { allRubrics } from "../../server/rubrics.mjs";

const lex = buildLexicon(DATA);
const SERVER_TYPES = CATALOGUE.filter((t) => t.grader === "server");
const KINDS = allRubrics(lex).map((r) => r.kind);

test("the server has a rubric for the reader of every server-graded type", () => {
  assert.ok(SERVER_TYPES.length >= 9);
  for (const t of SERVER_TYPES)
    assert.ok(KINDS.includes(readsAs(t.id)),
      `${t.id} is read as ${readsAs(t.id)}, and server/rubrics.mjs has no rubric for it`);
});

test("and no rubric reads for a type the catalogue does not have", () => {
  const readers = new Set(SERVER_TYPES.map((t) => readsAs(t.id)));
  for (const k of KINDS) assert.ok(readers.has(k), `server/rubrics.mjs reads ${k}, which no server-graded type is read as`);
  assert.equal(new Set(KINDS).size, KINDS.length, "a reader twice");
  assert.equal(readsAs("or_skyring"), "or_eigin");
  assert.equal(readsAs("fill"), "fill", "an app-graded type is its own id");
});

test("a server that cannot read a type hides that type only", () => {
  const S = blankState();
  S.allowed = { serverGrading: true };
  try {
    setServerGrader(true, KINDS.filter((k) => k !== "or_tengsl"));
    const P = effectivePolicy(S);
    assert.equal(P.type("or_tengsl"), false, "the type it cannot read");
    assert.equal(P.type("or_eigin"), true, "the others stay");
    assert.equal(P.type("or_skyring"), true, "read as or_eigin, which it has");
    assert.equal(P.serverGrading, true, "server grading itself is still on");
    setServerGrader(true, KINDS.filter((k) => k !== "or_eigin"));
    assert.equal(effectivePolicy(S).type("or_skyring"), false, "or_skyring goes with its reader");
    setServerGrader(true);
    assert.ok(SERVER_TYPES.every((t) => effectivePolicy(S).type(t.id)), "a server that does not say: all of them");
  } finally { resetServerGrader(); }
});
