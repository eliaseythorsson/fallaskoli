/* The texts of Námsleiðin that count something with a noun: a count ending
   in 1 (1, 21, 31, but not 11) takes the singular in Icelandic, so each such
   text has a `…One` form, chosen by core/guide.js `takesSingular`. The
   counts are real: a narrow ceiling gives a path of one áfangi, sittings
   gone from the path can make it 21, a search in Leiðarvísir can find 21
   things, a teacher's change for the group can reach one pupil. */

import test from "node:test";
import assert from "node:assert/strict";
import { createPolicy, presetPolicy } from "../../src/js/core/policy.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { computePath, takesSingular, fillCount } from "../../src/js/core/guide.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { mapModel, standingAfter } from "../../src/js/core/guide-map.js";
import { closingText } from "../../src/js/core/guide-flow.js";
import { foundText } from "../../src/js/core/guide-lookup.js";

test("takesSingular: 1, 21, 31, 101 and 121 take the singular; 0, 2–20, 11, 111 do not", () => {
  for (const n of [1, 21, 31, 41, 91, 101, 121, 1001]) assert.equal(takesSingular(n), true, String(n));
  for (const n of [0, 2, 3, 4, 5, 10, 11, 12, 19, 20, 22, 25, 100, 111, 211]) assert.equal(takesSingular(n), false, String(n));
});

test("fillCount picks the singular form for 1 and 21, the plural for 2, 11 and 19", () => {
  const T = TEXTS.control.teacher;
  const say = (n) => fillCount(n, T.changedAllOne, T.changedAll, { n });
  assert.equal(say(1), "Breytingin er vistuð hjá 1 nemanda.");
  assert.equal(say(21), "Breytingin er vistuð hjá 21 nemanda.");
  assert.equal(say(2), "Breytingin er vistuð hjá 2 nemendum.");
  assert.equal(say(11), "Breytingin er vistuð hjá 11 nemendum.");
  assert.equal(say(19), "Breytingin er vistuð hjá 19 nemendum.");
});

/** A path of exactly one áfangi: a ceiling of one question type. */
function onePath() {
  for (const t of CATALOGUE) {
    const types = Object.fromEntries(CATALOGUE.map((x) => [x.id, x.id === t.id]));
    const path = computePath(createPolicy({ types }, null));
    if (path.sittings.length === 1) return path;
  }
  return null;
}

test("the map counts its áfangar in the right number: 19, 21 (sittings gone), 1 (a narrow ceiling)", () => {
  const path = computePath(createPolicy(null, presetPolicy(8)));
  assert.equal(path.m, 19);
  assert.equal(mapModel(path, standingAfter(path, 4)).progressText, "4 af 19 áföngum lokið");
  /* Two sittings the path no longer has: M is 21. */
  const gone = mapModel(path, { ...standingAfter(path, 4), gone: 2 });
  assert.equal(gone.m, 21);
  assert.equal(gone.progressText, "6 af 21 áfanga lokið");
  const one = onePath();
  assert.ok(one, "no ceiling of one question type gives a path of one áfangi");
  assert.equal(mapModel(one, standingAfter(one, 0)).progressText, "0 af 1 áfanga lokið");
});

test("„Öllum {m} áföngum lokið“ and the closing card's first paragraph take the singular for 1 and 21", () => {
  const M = TEXTS.map, C = TEXTS.closing;
  assert.equal(fillCount(19, M.allDoneOne, M.allDone, { m: 19 }), "Öllum 19 áföngum lokið");
  assert.equal(fillCount(21, M.allDoneOne, M.allDone, { m: 21 }), "Öllum 21 áfanga lokið");
  assert.equal(closingText({ m: 19, queue: [] })[0], "Þú hefur lokið öllum 19 áföngunum. Vel gert!");
  assert.equal(closingText({ m: 21, queue: [] })[0], "Þú hefur lokið öllum 21 áfanganum. Vel gert!");
  assert.equal(closingText({ m: 1, queue: ["x"] })[0], "Þú hefur lokið öllum 1 áfanganum. Vel gert!");
});

test("Leiðarvísir's search: 1 and 21 niðurstaða, 2, 11 and 22 niðurstöður", () => {
  const found = (n) => foundText(/** @type {any} */ ({ counts: { features: 0, types: n } }));
  assert.equal(found(0), TEXTS.lookup.none);
  assert.equal(found(1), "1 niðurstaða");
  assert.equal(found(21), "21 niðurstaða");
  assert.equal(found(2), "2 niðurstöður");
  assert.equal(found(11), "11 niðurstöður");
  assert.equal(found(22), "22 niðurstöður");
});

test("a flokkur's line in Leiðarvísir: „1 af 5 komin“, „2 af 5 komnar“", () => {
  const L = TEXTS.lookup;
  const met = (k, n) => fillCount(k, L.countMetOne, L.countMet, { k, n });
  assert.equal(met(1, 5), "1 af 5 komin");
  assert.equal(met(0, 5), "0 af 5 komnar");
  assert.equal(met(2, 5), "2 af 5 komnar");
  assert.equal(met(11, 19), "11 af 19 komnar");
});

test("the texts that count with a placeholder hold for every count: no „{m} áfangar“, no „eru komin {done}“", () => {
  assert.doesNotMatch(TEXTS.welcome.mapText, /\{m\} áfangar/);
  assert.match(TEXTS.welcome.mapText, /\{m\} áfanga\b/);
  assert.doesNotMatch(TEXTS.shows.dagsmarkmid.goal.text, /\{goal\} svör|komin \{done\}/);
});
