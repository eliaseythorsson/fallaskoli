/* Everyday words are not rare finds.
 *
 * The rarity tier is read off the subtitle score, and that score is 0 or 1 for
 * *kaffi*, *mínúta*, *systkini* and many adverbs: they were shown as
 * "Goðsagnakennt orð" and counted towards the rare-word badges.
 * content/ordabok/algengi.tsv says which tier they belong to
 * (pipeline/word_rarity.py). */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DATA } from "../../data/data_bundle.js";
import { badgeById } from "../../src/js/core/badges.js";
import { WORD_TIERS, TIERS, wordTier, isRareScore } from "../../src/js/core/rarity.js";

const read = (rel) => fs.readFileSync(new URL("../../" + rel, import.meta.url), "utf8");
const lines = read("content/ordabok/algengi.tsv").split("\n")
  .filter((l) => l.trim() && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
const word = (o, c) => DATA.lex.w.find((w) => w.o === o && w.c === c);

test("every word of algengi.tsv is shown with the tier the file gives, and is no rare find", () => {
  assert.ok(lines.length > 100, `${lines.length} lines`);
  for (const [o, c, step] of lines) {
    const w = word(o, c);
    assert.ok(w, `${o} (${c}) is not in the lexicon`);
    assert.equal(wordTier(w.q).nm.toLowerCase(), step, `${o} (${c})`);
    assert.equal(isRareScore(w.q), false, `${o} (${c})`);
  }
});

test("the words that were reported are common", () => {
  for (const [o, c] of [["kaffi", "hk"], ["mínúta", "kvk"], ["systkini", "hk"], ["ofsalega", "ao"]])
    assert.equal(wordTier(word(o, c).q).id, "algengt", o);
});

test("a word that is rare stays rare", () => {
  for (const [o, c] of [["var", "hk"], ["síki", "kk"], ["hrapallega", "ao"]])
    assert.equal(isRareScore(word(o, c).q), true, o);
});

test("ten rare words win „Safn af sjaldgæfum“, nine do not", () => {
  const b = badgeById("coll_rare25");
  assert.match(b.ds, /\b10\b/);
  assert.equal(b.test({ collection: { rare: 9 } }), false);
  assert.equal(b.test({ collection: { rare: 10 } }), true);
});

test("the build and the program cut the tiers at the same scores", () => {
  const src = read("pipeline/word_rarity.py");
  const py = [...src.slice(src.indexOf("TIERS = ["), src.indexOf("# The tiers a line")).matchAll(/\("([^"]+)", ([\d.]+)\)/g)]
    .map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(py, WORD_TIERS.map((t) => [TIERS.find((x) => x.id === t.tier).nm, t.min]));
});
