/* The words of Námsleiðin that name a number or a tab (review M10).

   The texts in core/guide-tuning.js are sentences a person polishes, so a
   few numbers are written into them as words ("þremur", "sex orð", "10, 15
   eða 20") rather than filled in. Each is pinned here to the constant it
   speaks of: change the constant and this test names the sentence to
   rewrite. The tabs are named as src/body.html names them (as
   TEXTS.lookup.views is in tests/core/guide-lookup.test.js). */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { RUN_SIZES } from "../../src/js/ui/session.js";
import { LEARNING_SIZE } from "../../src/js/core/wordknowledge.js";
import { STREAK_N } from "../../src/js/core/streak.js";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const BODY = fs.readFileSync(path.join(ROOT, "src/body.html"), "utf8");
const W = TEXTS.shows, F = TEXTS.features;

/* The words the texts use for the numbers they name, by case. */
const WORD = { 3: { dat: "þremur", nomF: "Þrjár" }, 6: { nom: "sex" } };

test("„10, 15 eða 20“ is RUN_SIZES (ui/session.js)", () => {
  const said = `${RUN_SIZES.slice(0, -1).join(", ")} eða ${RUN_SIZES[RUN_SIZES.length - 1]}`;
  assert.ok(W.lotuval.sizes.text.includes(said),
    `TEXTS.shows.lotuval.sizes says the sizes of a session, but RUN_SIZES in ui/session.js is now [${RUN_SIZES}]: write „${said}“`);
});

test("„sex orð“ is LEARNING_SIZE (core/wordknowledge.js)", () => {
  const w = WORD[LEARNING_SIZE];
  assert.ok(w, `LEARNING_SIZE in core/wordknowledge.js is now ${LEARNING_SIZE}: add its word here and rewrite TEXTS.shows.ordin_min.words`);
  assert.ok(W.ordin_min.words.text.includes(`${w.nom} orð`),
    `TEXTS.shows.ordin_min.words counts the words in learning, which LEARNING_SIZE (core/wordknowledge.js) says is ${LEARNING_SIZE}`);
});

test("„þremur“ and „Þrjár í röð“ are STREAK_N (core/streak.js)", () => {
  const w = WORD[STREAK_N];
  assert.ok(w, `STREAK_N in core/streak.js is now ${STREAK_N}: add its words here and rewrite the texts of Þrjár í röð and Erfið orð`);
  const where = {
    "TEXTS.shows.thrjar_i_rod.here": W.thrjar_i_rod.here.text,
    "TEXTS.shows.thrjar_i_rod.later": W.thrjar_i_rod.later.text,
    "TEXTS.shows.erfid_ord.here": W.erfid_ord.here.text,
    "TEXTS.shows.erfid_ord.later": W.erfid_ord.later.text,
    "TEXTS.features.thrjar_i_rod": F.thrjar_i_rod.text,
  };
  for (const [k, t] of Object.entries(where))
    assert.ok(t.includes(w.dat), `${k} counts the questions of a streak, which STREAK_N (core/streak.js) says is ${STREAK_N}: „${w.dat}“`);
  assert.ok(F.thrjar_i_rod.nm.startsWith(w.nomF), `TEXTS.features.thrjar_i_rod.nm is named for STREAK_N (core/streak.js) = ${STREAK_N}`);
});

test("the tabs are named as src/body.html names them", () => {
  const tabs = {};
  for (const m of BODY.matchAll(/<button role="tab"[^>]*data-view="(\w+)"[^>]*>(.*?)<\/button>/g)) {
    const inner = m[2];
    const plain = /<span class="tabplain">(.*?)<\/span>/.exec(inner);
    const full = inner.replace(/<span class="tabplain">.*?<\/span>/g, "").replace(/<[^>]+>/g, "");
    tabs[m[1]] = { full, plain: plain ? plain[1] : full };
  }
  assert.ok(Object.keys(tabs).length >= 6, "the tabs of src/body.html were not found");
  /* The tour of the tabs (ui/guide-shows.js `flipar`) comes before Merki, so
     the fourth tab is still called by its plain name. */
  for (const v of ["practice", "lessons", "progress", "class", "settings"]) {
    assert.ok(tabs[v], `src/body.html has no tab "${v}"`);
    assert.equal(W.flipar[v].nm, tabs[v].plain, `TEXTS.shows.flipar.${v}.nm names the tab "${v}", which src/body.html calls „${tabs[v].plain}“`);
  }
  assert.equal(W.flipar.classAlone.nm, tabs.class.plain, `TEXTS.shows.flipar.classAlone.nm names the tab "class", which src/body.html calls „${tabs.class.plain}“`);
  for (const [v, t] of Object.entries(tabs))
    assert.ok(F.flipar.text.includes(t.full), `TEXTS.features.flipar names the tabs; src/body.html calls the tab "${v}" „${t.full}“`);
});

/* The welcome comes before anything is explained: it says in plain words
   what the program does, not the names of features explained later (the
   review's nit: "finnur rétta þyngd" before Þyngd is explained). */
test("the welcome does not use the name of a feature explained later", () => {
  const said = JSON.stringify(TEXTS.welcome).toLowerCase();
  for (const word of ["þyngd", "xp", "merki", "upprifjun"]) assert.ok(!said.includes(word), `TEXTS.welcome says „${word}“`);
});

/** Every string in TEXTS, with where it is ("control.teacher.frontAt"). */
function* strings(x, at = "") {
  if (typeof x === "string") yield [at, x];
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) yield* strings(v, at ? `${at}.${k}` : k);
}

test("a guided sitting is a „kynningaráfangi“, a practice session a „lota“: never „Lota {n} af {m}“ or „í lotu {n}“ (the owner's D8)", () => {
  assert.equal(TEXTS.labels.sitting, "Kynningaráfangi {n} af {m}");
  for (const [at, s] of strings(TEXTS))
    assert.doesNotMatch(s, /Lot[au] \{n\} af \{m\}|í lotu \{n\}/i, `TEXTS.${at} speaks of a guided sitting as a „lota“: ${s}`);
  /* … and no guided sitting is numbered as a session anywhere else either. */
  for (const [at, s] of strings(TEXTS))
    assert.doesNotMatch(s, /\b[Ll]ot(a|u|ur|um|na) \{[nmk]\}|\{m\} lot/, `TEXTS.${at}: ${s}`);
});

test("the closing card says „Til hamingju!“; the map below it keeps its own heading (the owner's D10)", () => {
  assert.equal(TEXTS.closing.title, "Til hamingju!");
  assert.equal(TEXTS.map.finished, "Námsleiðinni er lokið");
  assert.notEqual(TEXTS.closing.title.replace(/!$/, ""), TEXTS.map.finished, "the card and the map would say the same twice");
});
