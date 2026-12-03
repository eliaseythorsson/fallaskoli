/* The next question of a session (issue #124): tasks/session.js `nextQuestion`.

   The one chooser the app, the tests and the simulator share. It looks and
   does not touch: the pupil's progress, the visit and the session record
   handed in come out as they went in, and the same dice give the same
   question. What the session does with it is in the other files (review,
   today, namsord, more, lessons-practice), which all run through
   tests/helpers.js `practise`. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { seeded } from "../../src/js/core/duel.js";
import { newRun, reviewPolicy, questionSig, TOPIC } from "../../src/js/core/run.js";
import { nextQuestion, planOpening } from "../../src/js/tasks/index.js";
import { practise } from "../helpers.js";

const lex = buildLexicon(DATA);
const D0 = "2026-11-20";

function pupil() {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  return { S, sess: newSession(S, D0) };
}

function deepFreeze(x) {
  if (x && typeof x === "object" && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(deepFreeze);
  }
  return x;
}

const plain = (x) => JSON.parse(JSON.stringify(x));

test("nextQuestion changes nothing it is handed, and the same dice give the same question", () => {
  for (const topic of [TOPIC.MIXED, "nafnord", "lesskilningur"]) {
    const { S, sess } = pupil();
    const run = newRun(S, topic, 10, null, {}, null,
      (r) => planOpening(S, D0, r.n, reviewPolicy(S, r), r.focus), 0);
    const before = plain({ S, sess, run });
    deepFreeze(S); deepFreeze(sess); deepFreeze(run);
    for (let seed = 1; seed <= 20; seed++) {
      const a = nextQuestion({ lex, S, sess, run, rng: seeded(seed), today: D0 });
      const b = nextQuestion({ lex, S, sess, run, rng: seeded(seed), today: D0 });
      assert.ok(a.task, `${topic}: no question`);
      assert.deepEqual(plain(a), plain(b), `${topic}, seed ${seed}`);
      assert.notEqual(a.run, run, "the record after the question is a new one");
      assert.equal(a.run.lastSig, questionSig(a.task));
    }
    assert.deepEqual(plain({ S, sess, run }), before, `${topic}: something handed in was changed`);
  }
});

test("the effects returned are those of the question shown, and only of it", () => {
  const { S, sess } = pupil();
  /* Aimed at patterns, so that candidates are built and thrown away. */
  const run = newRun(S, TOPIC.MINE, 10, ["thf_thgf", "ef", "kyn"], { review: false }, null, () => [], 0);
  for (let seed = 1; seed <= 30; seed++) {
    const q = nextQuestion({ lex, S, sess, run, rng: seeded(seed), today: D0 });
    const last = q.effects.filter((e) => e.op === "last");
    assert.equal(last.length, 1, `seed ${seed}: ${last.length} questions remembered as the last`);
    assert.equal(last[0].type, q.task.typeId);
  }
});

test("never the same question twice in a row, over seeded sessions on one skill", () => {
  for (const topic of ["nafnord", "lysingarord", "fornofn", "ordaford", "frasogn"]) {
    for (let seed = 1; seed <= 4; seed++) {
      const { S, sess } = pupil();
      const { tasks } = practise({ lex, S, sess, topic, n: 15, today: D0, random: seeded(seed),
        answer: (t, i) => i % 3 !== 1 });
      for (let k = 1; k < tasks.length; k++)
        assert.notEqual(questionSig(tasks[k]), questionSig(tasks[k - 1]), `${topic} seed ${seed}, question ${k}`);
    }
  }
});

test("a session that cannot build anything ends: no question, and the record still comes back", () => {
  const { S, sess } = pupil();
  const run = newRun(S, TOPIC.MIXED, 10, null, { review: false, types: ["no_such_type"] }, null, () => [], 0);
  const q = nextQuestion({ lex, S, sess, run, rng: seeded(1), today: D0 });
  assert.equal(q.task, null);
  assert.deepEqual(q.effects, []);
  assert.ok(q.run && q.run.n === 10);
});
