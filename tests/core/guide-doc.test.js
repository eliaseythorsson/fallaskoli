/* docs/GUIDE.md is the computed path of Námsleiðin, written out
   (tools/guide-doc.mjs, #279). It is generated, and this test fails while
   it is out of date — so a change to a question type, a feature or
   core/guide-tuning.js always shows as a diff of that document. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fill, MARKERS, yearSection, featureTable, yearPolicy } from "../../tools/guide-doc.mjs";
import { computePath } from "../../src/js/core/guide.js";
import { FEATURES } from "../../src/js/core/features.js";

const doc = readFileSync(new URL("../../docs/GUIDE.md", import.meta.url), "utf8");

test("docs/GUIDE.md shows the path the code computes", () => {
  /* Regenerate with `node tools/guide-doc.mjs` after changing the guide. */
  assert.equal(fill(doc), doc, "run: node tools/guide-doc.mjs");
  for (const m of Object.values(MARKERS)) assert.ok(doc.includes(m.start) && doc.includes(m.end));
});

test("the document has every sitting and every type of years 8, 9 and 10, and every feature", () => {
  for (const y of [8, 9, 10]) {
    const path = computePath(yearPolicy(y));
    const section = yearSection(y);
    assert.ok(doc.includes(section));
    assert.ok(section.includes(`${path.m} of ${path.m}`), `year ${y}: the last sitting`);
    for (const id of Object.keys(path.typeAt)) assert.ok(section.includes("`" + id + "`"), `year ${y}: ${id}`);
  }
  for (const f of FEATURES) assert.ok(featureTable().includes("`" + f.id + "`"), f.id);
});

test("a stale document is noticed", () => {
  const stale = doc.replace(/\| 1 of \d+ \|/, "| 1 of 99 |");
  assert.notEqual(stale, doc);
  assert.notEqual(fill(stale), stale);
});
