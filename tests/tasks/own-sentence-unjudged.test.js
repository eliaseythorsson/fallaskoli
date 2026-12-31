/* The Orðakort's own sentence for a pupil WITHOUT server grading (issue
   #135, the owner's decision of 31 December 2026, docs/adr/0004): the page
   says that the word is in the sentence, gives XP for finishing, and judges
   nothing.

   1. which cards have the step, and that nothing else on them changed;
   2. "the word is there" is said only of a whole word that is a form of it;
   3. what the pupil is told never claims that the sentence is right;
   4. the state: XP and nothing else — no right answer, no text, no entry;
   5. the type or_setning itself stays behind server grading. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { judgeOwnSentence, settle } from "../../src/js/core/answer.js";
import { createPolicy } from "../../src/js/core/policy.js";
import { wordInText } from "../../src/js/core/wordform.js";
import { learningCandidates } from "../../src/js/core/wordknowledge.js";
import { buildCard, setningTask, UNJUDGED } from "../../src/js/tasks/wordcard.js";
import { UNJUDGED_SAYS } from "../../src/js/ui/wordcard.js";

const lex = buildLexicon(DATA);
const key = (w) => `${w.o}|${w.c}`;
const ALL = learningCandidates({}, lex, 7);
const BREYTING = lex.lookup("breyting", "kvk");
const stepOf = (word) => buildCard(lex, word).steps.find((s) => s.id === UNJUDGED);
const WITH = "Það varð mikil breyting þegar ég byrjaði í nýjum skóla.";
const WITHOUT = "Ég fór í sund í gær með vinum mínum.";
/** Words that would say the sentence was judged. "rétt né röng" is the denial. */
const CLAIM = /rétt|röng|rangt|vel gert|flott|merking|málfræð/i;

test("every card without server grading asks for the pupil's own sentence, beside the structured steps", () => {
  for (const w of ALL) {
    const card = buildCard(lex, key(w)), ids = card.steps.map((s) => s.id);
    const s = card.steps.find((x) => x.id === UNJUDGED);
    assert.ok(s, key(w));
    assert.equal(s.kind, "unjudged");
    assert.ok(s.question.includes(`*${w.o}*`), key(w));
    assert.ok(!ids.includes("min") && !ids.includes("eigin") && !ids.includes("tengsl"), key(w));
    /* After the sentence to choose, which stays: it is the step that teaches the use. */
    if (ids.includes("setning")) assert.equal(ids.indexOf(UNJUDGED), ids.indexOf("setning") + 1, key(w));
  }
  /* The same words as the graded step, and the same care with a grave word. */
  assert.equal(stepOf("breyting|kvk").question, setningTask(BREYTING).prompt.question);
  assert.ok(!/eigið líf/.test(stepOf("andlát|hk").question));
});

test("with server grading on, the card has the graded sentence and not this one", () => {
  for (const w of ALL.slice(0, 400))
    assert.ok(!buildCard(lex, key(w), { free: true }).steps.some((s) => s.id === UNJUDGED), key(w));
});

test("a whole word that is a form of the word is there; a compound or a chance match is only a trace", () => {
  for (const [text, want] of [[WITH, "whole"], ["Ég tók eftir BREYTINGUNNI strax.", "whole"],
    ["Ég tók eftir breytingunni strax.".normalize("NFD"), "whole"],
    ["Loftslagsbreytingar hafa áhrif á mig.", "part"], [WITHOUT, null], ["", null]])
    assert.equal(wordInText(BREYTING, text), want, text);
  assert.equal(wordInText(lex.lookup("land", "hk"), "Ég drakk blandaðan safa."), "part");
});

test("the judgement: the word is there → not judged; no word → asked for it, and nothing is used up", () => {
  const { task } = stepOf("breyting|kvk");
  assert.equal(judgeOwnSentence(task, "  ").verdict, "empty");
  for (const text of [WITHOUT, "Loftslagsbreytingar hafa áhrif á mig."]) {
    const no = judgeOwnSentence(task, text);
    assert.equal(no.pending, true, text);
    assert.equal(no.verdict, "absent");
    assert.equal(no.detail.ask, "Notaðu orðið *breyting* í setningunni. Það má vera í hvaða beygingarmynd sem er.");
    assert.equal(no.xp, 0);
    assert.deepEqual(no.effects, []);
  }
  const j = judgeOwnSentence(task, WITH);
  assert.equal(j.ok, null, "neither right nor wrong");
  assert.equal(j.verdict, "notjudged");
  assert.equal(j.xp, setningTask(BREYTING).base, "what finishing a server-graded sentence earns");
  /* The same for a sentence that uses the word nonsensically: nobody looked. */
  assert.deepEqual(judgeOwnSentence(task, "Breyting borðaði bláan stól."), j);
});

test("what the pupil reads never says that the sentence is right", () => {
  const said = `${UNJUDGED_SAYS.head} ${UNJUDGED_SAYS.note}`;
  assert.match(said, /^Orðið er í setningunni\./);
  assert.match(said, /telst hvorki rétt né röng/);
  assert.ok(!CLAIM.test(said.replace("hvorki rétt né röng", "")), said);
  /* The colours of right and wrong are looked for in tools/browser-test.mjs. */
  assert.ok(!CLAIM.test(stepOf("breyting|kvk").note));
});

test("the state gets XP and nothing else: no right answer, no entry, no text", () => {
  const S = blankState(), sess = newSession(S);
  const { task } = stepOf("breyting|kvk");
  const before = structuredClone(S), sessBefore = structuredClone(sess);
  const j = judgeOwnSentence(task, WITH, { S, sess });
  assert.deepEqual(S, before, "judging writes nothing");
  assert.equal(settle(S, sess, task, j, { ms: 9000 }), null, "no question ended: no outcome, no badge, no run");
  assert.equal(S.xp, j.xp);
  const day = Object.values(S.days)[0];
  assert.equal(day.a || 0, 0, "the day's count, which the streak reads");
  assert.equal(day.c || 0, 0);
  assert.deepEqual([S.skills.ordaford.c, S.skills.ordaford.w], [0, 0]);
  assert.ok(!JSON.stringify([S, sess]).includes("nýjum skóla"), "the pupil's text is in the progress");
  /* Everything but the XP and the day it was earned on is as it was. */
  const rest = ({ xp: _x, days: _d, skills: _s, lastActive: _l, ...r }) => r;
  assert.deepEqual(rest(S), rest(before));
  const others = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "ordaford"));
  assert.deepEqual(others(S.skills), others(before.skills));
  assert.deepEqual(sess, sessBefore);
});

test("the step has nothing to send: no reader, no rubric; and or_setning stays behind the switch", () => {
  const { task } = stepOf("breyting|kvk");
  for (const k of ["read", "rubric", "grader", "typeId"]) assert.ok(!(k in task), k);
  assert.equal(createPolicy(null, {}).type("or_setning"), false);
  /* The page's own step is drawn without the server's loop, and keeps nothing. */
  const ui = readFileSync(new URL("../../src/js/ui/wordcard.js", import.meta.url), "utf8");
  const drawn = ui.slice(ui.indexOf("  unjudged(el"), ui.indexOf("  server(el"));
  assert.ok(drawn.length > 200 && !/\bask\(|serverAnswer/.test(drawn));
  assert.ok(!/done\((?!null\))/.test(drawn), "an answer is handed on to be kept");
});
