/* The map of the journey, the part with no screen (core/guide-map.js, #281):
   which stop is done, next or later, what each one says, and "Kynningaráfangi N af M".
   ui/guide.js draws exactly what is returned here; tools/guide-test.mjs looks
   at the drawing in a real browser.

   What is held here:
     - a sitting is done when its steps are, by id — never by position;
     - exactly one stop is next, the first not done unless the standing names
       another; when all are done the map says so and names Ný tegund í dag;
     - the stops are grouped by skill, in the path's order, none lost;
     - every sentence is filled from the path: no "{n}" is left in a text and
       the M of "Kynningaráfangi N af M" is the path's own. */

import test from "node:test";
import assert from "node:assert/strict";
import { createPolicy, presetPolicy } from "../../src/js/core/policy.js";
import { computePath } from "../../src/js/core/guide.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { skillName } from "../../src/js/core/skills.js";
import { catalogueEntry } from "../../src/js/core/catalogue.js";
import { mapModel, sittingDone, nextSitting, standingAfter, listText } from "../../src/js/core/guide-map.js";

const year = (y) => computePath(createPolicy(null, presetPolicy(y)));
const PATHS = [8, 9, 10].map((y) => ({ y, path: year(y) }));
const stopsOf = (model) => model.groups.flatMap((g) => g.stops);

test("a new pupil: nothing done, the first sitting is next, the rest later", () => {
  for (const { y, path } of PATHS) {
    const m = mapModel(path, null);
    const stops = stopsOf(m);
    assert.equal(stops.length, path.m, `year ${y}: every sitting is a stop`);
    assert.deepEqual(stops.map((s) => s.n), path.sittings.map((s) => s.n), `year ${y}: in the path's order`);
    assert.equal(m.done, 0);
    assert.equal(m.n, 1);
    assert.equal(m.finished, false);
    assert.equal(stops[0].state, "next");
    assert.ok(stops.slice(1).every((s) => s.state === "later"), `year ${y}: all others are later`);
    assert.equal(m.label, `Kynningaráfangi 1 af ${path.m}`);
    assert.equal(m.nextText, `Næst: ${skillName(path.sittings[0].skill)}`);
    assert.equal(m.line, `${m.label} · ${m.nextText}`);
    assert.equal(m.fraction, 0);
  }
});

test("standing after k sittings: k done, the next one next, N of M from the path", () => {
  for (const { y, path } of PATHS) {
    for (const k of [1, 2, 5, path.m - 1]) {
      const m = mapModel(path, standingAfter(path, k));
      const stops = stopsOf(m);
      assert.equal(m.done, k, `year ${y}, ${k} done`);
      assert.equal(m.n, k + 1);
      assert.deepEqual(stops.map((s) => s.state),
        path.sittings.map((s) => (s.n <= k ? "done" : s.n === k + 1 ? "next" : "later")), `year ${y}, ${k} done`);
      assert.equal(stops.filter((s) => s.state === "next").length, 1);
      assert.equal(m.label, `Kynningaráfangi ${k + 1} af ${path.m}`);
      assert.equal(m.progressText, `${k} af ${path.m} kynningaráföngum lokið`);
      assert.ok(Math.abs(m.fraction - k / path.m) < 1e-9);
    }
  }
});

test("the finished map says so, and names Ný tegund í dag when types remain", () => {
  const { path } = PATHS[0];
  const m = mapModel(path, standingAfter(path, path.m));
  assert.equal(m.finished, true);
  assert.equal(m.n, null);
  assert.equal(m.done, path.m);
  assert.equal(m.fraction, 1);
  assert.equal(m.label, TEXTS.map.finished);
  assert.ok(path.rest.length > 0, "year 8 has types left after the guided part");
  assert.equal(m.nextText, `Næst: ${TEXTS.labels.newToday}`);
  assert.equal(m.afterText, TEXTS.map.after);
  assert.ok(stopsOf(m).every((s) => s.state === "done"));
  assert.ok(m.groups.every((g) => g.state === "done"));
});

test("done is asked of the steps, by id: arrays or Sets, in any order of doing", () => {
  const { path } = PATHS[0];
  const third = path.sittings[2];
  /* Only the third sitting's steps, as a plain array. */
  const m = mapModel(path, { doneSteps: [...third.steps], doneMoments: [] });
  const stops = stopsOf(m);
  assert.equal(stops[2].state, "done");
  assert.equal(stops[0].state, "next", "the first not done is next");
  assert.equal(m.done, 1);
  assert.equal(m.label, `Kynningaráfangi 1 af ${path.m}`);
  /* One of two steps is not the sitting. */
  const two = path.sittings.find((s) => s.steps.length === 2);
  assert.equal(sittingDone(two, { doneSteps: new Set([two.steps[0]]) }), false);
  assert.equal(sittingDone(two, { doneSteps: new Set(two.steps) }), true);
  assert.equal(sittingDone(two, null), false);
});

test("a sitting with features only is done when its moments are", () => {
  const s = { n: 7, id: "sitting:feature:x", skill: null, opens: false, closes: false, types: [], steps: [],
    layouts: [], read: null, before: null, after: "feature:x" };
  assert.equal(sittingDone(/** @type {any} */ (s), { doneMoments: ["feature:x"] }), true);
  assert.equal(sittingDone(/** @type {any} */ (s), { doneMoments: [] }), false);
  assert.equal(sittingDone(/** @type {any} */ ({ ...s, after: null }), { doneMoments: ["feature:x"] }), false);
});

test("the standing may name the next sitting; a done or unknown one is ignored", () => {
  const { path } = PATHS[0];
  const st = standingAfter(path, 3);
  assert.equal(nextSitting(path, { ...st, nextSitting: 9 }).n, 9);
  const m = mapModel(path, { ...st, nextSitting: 9 });
  assert.equal(m.n, 9);
  assert.equal(m.label, `Kynningaráfangi 9 af ${path.m}`);
  assert.equal(stopsOf(m)[8].state, "next");
  assert.equal(stopsOf(m)[3].state, "later", "the one passed over waits");
  assert.equal(m.nextText, `Næst: ${skillName(path.sittings[8].skill)}`);
  assert.equal(nextSitting(path, { ...st, nextSitting: 2 }).n, 4, "a done sitting cannot be next");
  assert.equal(nextSitting(path, { ...st, nextSitting: 999 }).n, 4);
});

test("stops are grouped by skill, consecutive sittings together, and a group's state follows its stops", () => {
  for (const { y, path } of PATHS) {
    const m = mapModel(path, standingAfter(path, 4));
    /* No two neighbours share a skill, and every group is one skill. */
    m.groups.forEach((g, i) => {
      if (i) assert.notEqual(g.skill, m.groups[i - 1].skill, `year ${y}: neighbours are merged`);
      for (const s of g.stops) assert.equal(path.sittings[s.n - 1].skill, g.skill);
      if (g.skill) assert.equal(g.name, skillName(g.skill));
      assert.ok(g.stateText, "a group says its state in words");
    });
    assert.equal(new Set(m.groups.map((g) => g.key)).size, m.groups.length, "keys are unique");
    const withNext = m.groups.filter((g) => g.state === "next");
    assert.equal(withNext.length, 1);
    assert.ok(withNext[0].stops.some((s) => s.state === "next"));
    for (const g of m.groups.filter((x) => x.state === "done"))
      assert.ok(g.stops.every((s) => s.state === "done"));
  }
});

test("a stop names its question types and features from the declarations, with nothing left unfilled", () => {
  for (const { y, path } of PATHS) {
    const m = mapModel(path, standingAfter(path, 2));
    for (const stop of stopsOf(m)) {
      const s = path.sittings[stop.n - 1];
      assert.deepEqual(stop.types.map((t) => t.id), s.types);
      for (const t of stop.types) assert.equal(t.name, catalogueEntry(t.id).nm);
      const expected = [s.before, s.after].filter(Boolean)
        .flatMap((id) => path.moments.find((x) => x.id === id).features);
      assert.deepEqual(stop.features.map((f) => f.id), expected, `year ${y}, sitting ${s.n}`);
      for (const f of stop.features) assert.equal(f.name, TEXTS.features[f.id].nm);
      assert.equal(!!stop.typesText, s.types.length > 0);
      assert.equal(!!stop.featuresText, expected.length > 0);
      if (s.types.length === 1) assert.equal(stop.typesText, `Ný tegund spurninga: „${catalogueEntry(s.types[0]).nm}“`);
      if (s.types.length === 2) assert.equal(stop.typesText,
        `Nýjar tegundir spurninga: „${catalogueEntry(s.types[0]).nm}“ og „${catalogueEntry(s.types[1]).nm}“`);
      if (s.types.length === 2) assert.ok(stop.typesText.startsWith("Nýjar tegundir spurninga: "));
      assert.equal(stop.label, `Kynningaráfangi ${s.n}`);
      for (const text of [stop.label, stop.typesText, stop.featuresText, stop.stateText])
        assert.ok(!/[{}]/.test(text), `unfilled: ${text}`);
    }
    for (const text of [m.label, m.nextText, m.line, m.progressText, m.afterText, m.title])
      assert.ok(!/[{}]/.test(text), `unfilled: ${text}`);
    /* A feature explained in a sitting that is done is marked done. */
    const first = stopsOf(m)[0];
    assert.ok(first.features.length && first.features.every((f) => f.done));
    assert.ok(stopsOf(m)[4].features.every((f) => !f.done));
  }
});

test("lists read as Icelandic: A, A og B, A, B og C", () => {
  assert.equal(listText([]), "");
  assert.equal(listText(["A"]), "A");
  assert.equal(listText(["A", "B"]), "A og B");
  assert.equal(listText(["A", "B", "C"]), "A, B og C");
});

test("an empty path (nothing switched on) still gives a map, finished and empty", () => {
  const none = computePath(createPolicy(null, { skills: [], types: [] }));
  const m = mapModel(none, null);
  assert.equal(m.m, none.sittings.length);
  if (!none.sittings.length) {
    assert.equal(m.finished, true);
    assert.deepEqual(m.groups, []);
    assert.equal(m.fraction, 1);
  }
});
