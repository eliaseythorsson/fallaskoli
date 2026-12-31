/* Samheiti og andheiti (or_heiti, tasks/ordaford.js `ordSynAnt`): what stands
   beside the right answer, and what the box "í orðabók" says afterwards.

   Near-synonyms in no group together (glaður, ánægður) used to meet as options,
   so a wrong option could be defended; content/ordafordi/aldrei-saman.tsv
   keeps them apart. And the box prints the word's usual explanation (ÍNO's first
   sense, or the one content/ordabok/merkingar.tsv chooses), which for *léttur*
   beside *auðveldur* is the wrong sense; the column `merkingar` of samheiti.tsv
   and andheiti.tsv names the sense meant there, or none. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { EX } from "../../data/exercises.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { createPolicy } from "../../src/js/core/policy.js";
import { ordSynAnt, synAntPool, neverWith } from "../../src/js/tasks/ordaford.js";
import { show } from "../helpers.js";

const lex = buildLexicon(DATA);

/** Every question there is: the asked word, the right answer, the word class. */
const questions = [];
for (const [pos, prs] of Object.entries(EX.antonyms))
  for (const [a, b] of prs) questions.push({ pos, x: a, right: b }, { pos, x: b, right: a });
for (const [pos, gs] of Object.entries(EX.synonyms))
  for (const g of gs) for (const x of g) for (const right of g) if (x !== right) questions.push({ pos, x, right });

test("near-synonyms are kept apart, both ways and within their word class", () => {
  assert.ok(neverWith("glaður", "lo").includes("ánægður"));
  assert.ok(neverWith("ánægður", "lo").includes("glaður"));
  /* *ljós* is a noun and an adjective: each has its own line */
  assert.deepEqual(neverWith("ljós", "no"), ["dagur"]);
  assert.deepEqual(neverWith("ljós", "lo"), ["bjartur"]);
});

test("no wrong option is a near-synonym of the asked word or the answer, and enough are left", () => {
  assert.ok(questions.length > 500);
  for (const { pos, x, right } of questions) {
    const pool = synAntPool(pos, x, right).map((w) => w.o);
    const q = `${x.o} → ${right.o} (${pos})`;
    /* the builder draws three of the eight nearest in rarity */
    assert.ok(pool.length >= 8, `${q}: only ${pool.length} words can be a wrong option`);
    for (const near of [x.o, right.o, ...neverWith(x.o, pos), ...neverWith(right.o, pos)])
      assert.ok(!pool.includes(near), `${q}: ${near} may be a wrong option`);
  }
});

const inSyn = (pos, o) => EX.synonyms[pos].flat().find((w) => w.o === o);
const inAnt = (pos, o) => EX.antonyms[pos].flat().find((w) => w.o === o);

test("the lists name the sense where the pair means another than the usual one", () => {
  assert.match(inSyn("lo", "léttur").d, /auðveldur/, "auðveldur, léttur");
  assert.equal("d" in inAnt("lo", "léttur"), false, "þungur – léttur: the first sense, of weight");
  assert.match(inAnt("so", "vinna").d, /sigra/, "vinna – tapa");
  assert.equal(inSyn("ao", "fljótt").d, null, "ÍNO has only „innan skamms tíma“");
  /* These need no note: merkingar.tsv gives the word itself the right sense. */
  for (const [w, c, re] of [[inSyn("no", "kisa"), "kvk", /köttur/], [inSyn("no", "villa"), "kvk", /mistök/],
    [inSyn("so", "særa"), "so", /meiða/], [inAnt("no", "galli"), "kk", /annmarki/]]) {
    assert.equal("d" in w, false, w.o);
    assert.match(lex.lookup(w.o, c).d, re);
  }
});

test("the box after the answer prints that sense, or nothing", () => {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  const sess = newSession(S);
  const all = Object.fromEntries(SKILL_IDS.map((id) => [id, true]));
  const ctx = { lex, S, sess, run: {}, policy: createPolicy(null, { skills: all, types: {}, levels: {}, attrs: {}, safeVocab: null }) };
  let named = 0, none = 0;
  /* Enough draws to meet a word whose sense is "none": few have it, and in the
     order of #137 the first 900 met none. */
  for (let k = 0; k < 4000; k++) {
    Object.keys(sess.diff).forEach((s) => { sess.diff[s] = 1 + (k % 5); });
    const t = show(ctx, ordSynAnt);
    if (!t) continue;
    const asked = t.question.match(/\*([^*]+)\*\?$/)[1];
    const g = Object.values(t.title === "Andheiti" ? EX.antonyms : EX.synonyms).flat()
      .find((l) => l.some((w) => w.o === asked) && l.some((w) => w.o === t.answer));
    for (const w of g.filter((y) => y.o === asked || y.o === t.answer)) {
      const said = t.defs.find((e) => e.o === w.o);
      if (w.d === null) { none++; assert.equal(said, undefined, `${w.o}: ${said && said.d}`); }
      else if (w.d) { named++; assert.equal(said.d, w.d); }
      else assert.equal(said && said.d, (lex.lookup(w.o, w.c) || {}).d || undefined);
    }
  }
  assert.ok(named > 10 && none > 0, `${named} named senses, ${none} without one`);
});
