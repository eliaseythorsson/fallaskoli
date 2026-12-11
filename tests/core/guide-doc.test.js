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

/** A test that plays whole sessions: a generous timeout. */
const slowEnough = { timeout: 300000 };

const doc = readFileSync(new URL("../../docs/GUIDE.md", import.meta.url), "utf8");

test("docs/GUIDE.md shows the path the code computes", () => {
  /* Regenerate with `node tools/guide-doc.mjs` after changing the guide. */
  assert.equal(fill(doc), doc, "run: node tools/guide-doc.mjs");
  for (const m of Object.values(MARKERS)) assert.ok(doc.includes(m.start) && doc.includes(m.end));
});

/* The tests below read what the document is MADE of (tools/guide-doc.mjs),
   not the file: a stale file is the first test's business alone, so that
   tuning the guide fails nothing but that one until the file is rewritten. */
test("the document has every sitting and every type of years 8, 9 and 10, and every feature", () => {
  for (const y of [8, 9, 10]) {
    const path = computePath(yearPolicy(y));
    const section = yearSection(y);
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

/** The groups of Ný tegund í dag of a year, as the document lists them, one
    a session after the guide: the type ids of each row, in order. */
function groupsInDoc(year) {
  const text = yearSection(year);
  const at = text.indexOf(`#### ${year}. bekkur: Ný tegund í dag`);
  assert.ok(at >= 0, `year ${year}: no table of Ný tegund í dag`);
  const rows = text.slice(at).split("\n").slice(1);
  const out = [];
  for (const line of rows) {
    if (line.startsWith("#") || line.startsWith("<!--")) break;
    const m = /^\| (\d+) \|/.exec(line);
    /* | session | flokkur | new question types | new answer layout |: the third cell. */
    if (m) out.push([...line.split(" | ")[2].matchAll(/`([A-Za-z0-9_]+)`/g)].map((x) => x[1]));
  }
  return out;
}

test("the groups of Ný tegund í dag a pupil gets are the document's rows, one a session (review M3, the owner's D4)", slowEnough, async () => {
  const { guidePupil, nextDay, session } = await import("../guide-sim.js");
  const { standing, markSitting, markExplained } = await import("../../src/js/core/guide-record.js");
  const { fullPolicy } = await import("../../src/js/core/state.js");
  const { TOPIC } = await import("../../src/js/core/run.js");
  const { CATALOGUE } = await import("../../src/js/core/catalogue.js");
  const layoutOf = new Map(CATALOGUE.map((t) => [t.id, t.renderer]));
  for (const year of [8, 9, 10]) {
    const want = groupsInDoc(year);
    for (const id of want.flat()) assert.ok(layoutOf.has(id), `year ${year}: ${id} in the document is no question type`);
    assert.equal(want.length, computePath(yearPolicy(year)).rest.length, `year ${year}: the heading's count`);
    const p = guidePupil(year, "2027-01-04", 300 + year);
    /* The guided part. */
    for (let st = standing(p.S, fullPolicy(p.S), p.day); st.next; st = standing(p.S, fullPolicy(p.S), p.day)) {
      for (const m of [...st.owed, st.next.before, st.next.after]) if (m) markExplained(p.S, m, p.day);
      markSitting(p.S, st.next.types, p.day);
    }
    /* Then through the real chooser: Lota dagsins and Blandað, three
       sessions a day — each session one row, however many in a day. */
    const got = [];
    for (let k = 0; k < 80 && standing(p.S, fullPolicy(p.S), p.day).queue.length; k++) {
      nextDay(p);
      for (const topic of [TOPIC.TODAY, TOPIC.MIXED, TOPIC.MIXED]) {
        const out = session(p, topic);
        if (out.noted && out.noted.kind === "today") got.push(out.noted.met);
      }
    }
    assert.deepEqual(got, want, `year ${year}: the groups the pupil got`);
  }
});
