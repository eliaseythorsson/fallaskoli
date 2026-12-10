/* The spotlight targets of Námsleiðin (#281): core/features.js declares a
   key, ui/guide-targets.js says where its element is, and the element
   carries `data-guide="<key>"` where it is built. This test holds the three
   to each other without a browser, so a key that loses its attribute fails
   in the quick run and is named; tools/guide-test.mjs then finds every
   element in the built page. */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FEATURES } from "../../src/js/core/features.js";
import { QUESTION_PARTS, TEXTS } from "../../src/js/core/guide-tuning.js";
import { TARGETS, TARGET_KEYS, WHEN, PLACES, targetOf, targetSelector } from "../../src/js/ui/guide-targets.js";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const VIEWS = ["map", "practice", "lessons", "progress", "class", "settings"];
const PANES = ["badges", "stats", "words"];

test("every target a feature declares is in the registry", () => {
  const missing = FEATURES.filter((f) => !targetOf(f.target)).map((f) => `${f.id}: "${f.target}"`);
  assert.deepEqual(missing, [], "a feature's target has no entry in ui/guide-targets.js");
});

test("every part of a question has a key in the registry and words to say", () => {
  for (const p of QUESTION_PARTS) {
    assert.ok(targetOf(`question.${p.id}`), `question.${p.id} has no entry in ui/guide-targets.js`);
    assert.ok(TEXTS.parts[p.id] && TEXTS.parts[p.id].nm && TEXTS.parts[p.id].text, `TEXTS.parts.${p.id}`);
    assert.ok(p.when === "before" || p.when === "after", p.id);
  }
  assert.deepEqual(Object.keys(TEXTS.parts).sort(), QUESTION_PARTS.map((p) => p.id).sort(), "words for a part nobody points at");
});

test("every key of the registry is the target of a feature, of a part of a question or of a beat", () => {
  const used = new Set([...FEATURES.map((f) => f.target), ...QUESTION_PARTS.map((p) => `question.${p.id}`), ...PLACES]);
  for (const k of PLACES) assert.ok(targetOf(k), `PLACES names "${k}", which is not a key`);
  /* … or of one beat of a feature's own explanation (ui/guide-shows.js). */
  const shows = fs.readFileSync(path.join(ROOT, "src/js/ui/guide-shows.js"), "utf8");
  assert.deepEqual(TARGET_KEYS.filter((k) => !used.has(k) && !shows.includes(`"${k}"`) && !shows.includes(`'${k}'`)), [],
    "a key nobody aims at: remove it, or declare the feature");
});

test("every key says where it is: a tab that exists, a pane that exists, a known state", () => {
  for (const key of TARGET_KEYS) {
    const t = TARGETS[key];
    assert.ok(t.view === null || VIEWS.includes(t.view), `${key}: view "${t.view}"`);
    if (t.pane) {
      assert.equal(t.view, "progress", `${key}: only Merki og framvinda has panes`);
      assert.ok(PANES.includes(t.pane), `${key}: pane "${t.pane}"`);
    }
    assert.ok(Object.hasOwn(WHEN, t.when), `${key}: when "${t.when}"`);
    assert.match(key, /^[a-z]+(\.[a-z]+)*$/, `${key}: a key is lower-case words joined by dots`);
  }
});

test("every key is written as a data-guide attribute in the file that builds its element", () => {
  const missing = [];
  for (const key of TARGET_KEYS) {
    const file = path.join(ROOT, TARGETS[key].built);
    const src = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    /* As an attribute in HTML, or as the value the builder writes into one. */
    if (!src.includes(`data-guide="${key}"`) && !(src.includes("data-guide") && src.includes(`"${key}"`)))
      missing.push(`"${key}" is not written in ${TARGETS[key].built}`);
  }
  assert.deepEqual(missing, []);
});

test("no data-guide attribute in the source names a key the registry does not know", () => {
  const files = ["src/body.html", ...fs.readdirSync(path.join(ROOT, "src/js/ui")).map((f) => "src/js/ui/" + f)];
  const stray = [];
  for (const f of files) {
    for (const m of fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(/data-guide="([a-z.]+)"/g))
      if (!targetOf(m[1])) stray.push(`${f}: "${m[1]}"`);
  }
  assert.deepEqual(stray, []);
});

test("an unknown key has no place, and a selector is the attribute", () => {
  assert.equal(targetOf("no.such"), null);
  assert.equal(targetOf("constructor"), null);
  assert.equal(targetSelector("tab.map"), `[data-guide="tab.map"]`);
});
