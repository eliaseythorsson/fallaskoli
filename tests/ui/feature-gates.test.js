/* Every feature of Námsleiðin has a gate and an explanation (#283, spec #278
   §4): nothing unexplained is on the screen, and a feature cannot be added
   to core/features.js without both.

   Read from the source, without a browser (tools/guide-flow-test.mjs then
   walks a pupil through the whole path in real Chrome and looks):

     a GATE   is one of
                data-feature="<id>"            on an element (ui/feature-gate.js hides it)
                featureOn(app, "<id>")         where code decides
                featureOpen(S, "<id>")         in a module with no screen
                eventOK(app, "<its event>")    where the thing happens
     an EXPLANATION is its words (TEXTS.features), an entry of its own in
              ui/guide-shows.js, and words for it in TEXTS.shows. */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FEATURES } from "../../src/js/core/features.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { HOW } from "../../src/js/core/guide-queue.js";
import { SHOWN } from "../../src/js/ui/guide-shows.js";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const dir = (d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`);
/* Where a gate can stand: the page, the screens, the controllers, the
   session's view — not the guide's own modules, which define the question. */
const OWN = new Set(["src/js/ui/feature-gate.js", "src/js/ui/guide-shows.js", "src/js/ui/sitting.js", "src/js/ui/guide.js",
  "src/js/ui/guide-preview.js", "src/js/ui/guide-targets.js"]);
const FILES = ["src/body.html", "src/js/app.js", ...dir("src/js/ui"), ...dir("src/js/control"), "src/js/tasks/session.js",
  "src/js/core/wordknowledge.js"].filter((f) => !OWN.has(f));
const SRC = FILES.map((f) => ({ f, text: read(f) }));
const SITTING = read("src/js/ui/sitting.js");
const SHOWS_SRC = read("src/js/ui/guide-shows.js");

/** The call sites of a feature's gate: [file, form]. */
function gatesOf(f) {
  const forms = [`data-feature="${f.id}"`, `featureOn(app, "${f.id}")`, `featureOn(this, "${f.id}")`,
    `featureOpen(this.S, "${f.id}")`, `featureOpen(S, "${f.id}")`];
  if (f.event) forms.push(`eventOK(app, "${f.event}"`, `eventOK(this, "${f.event}"`);
  const out = [];
  for (const { f: file, text } of SRC) for (const form of forms) if (text.includes(form)) out.push([file, form]);
  /* A team duel and a duel share a start (control/duel.js `startDuel`). */
  if (SRC.some(({ text }) => text.includes(`? "${f.id}" :`) || text.includes(`: "${f.id}")`))) out.push(["control", "conditional"]);
  return out;
}

test("every feature has at least one gate call site", () => {
  const none = FEATURES.filter((f) => !f.start && !gatesOf(f).length).map((f) => f.id);
  assert.deepEqual(none, [], "a feature with no gate: mark its element data-feature=\"<id>\" or ask featureOn(app, \"<id>\")");
});

test("every event a feature declares is reported from where it happens", () => {
  const silent = FEATURES.filter((f) => f.event).filter((f) => {
    const forms = [`eventOK(app, "${f.event}"`, `eventOK(this, "${f.event}"`];
    return !SRC.some(({ text }) => forms.some((x) => text.includes(x))) && !SITTING.includes(`event("${f.event}"`);
  }).map((f) => `${f.id}: ${f.event}`);
  assert.deepEqual(silent, [], "an event nobody fires: report it with eventOK(app, \"<event>\") (ui/feature-gate.js)");
  for (const f of FEATURES.filter((x) => x.event)) assert.ok(HOW[f.id], `${f.id}: how its event's moment is shown (core/guide-queue.js HOW)`);
});

test("every feature has an explanation: its words, a show of its own, and words for the show", () => {
  for (const f of FEATURES) {
    const w = TEXTS.features[f.id];
    assert.ok(w && w.nm && w.text, `TEXTS.features.${f.id}`);
    assert.ok(SHOWN.includes(f.id), `${f.id}: no entry in SHOWN (ui/guide-shows.js)`);
    assert.match(SHOWS_SRC, new RegExp(`\\n    ${f.id}(\\(|:)`), `${f.id}: no entry in SHOWS (ui/guide-shows.js)`);
    /* The welcome is the first run's own; Lesefni is a beat of the tabs' tour. */
    if (f.start || f.id === "lesefni") continue;
    const s = TEXTS.shows[f.id];
    assert.ok(s && Object.keys(s).length, `TEXTS.shows.${f.id}`);
    for (const [k, b] of Object.entries(s)) {
      assert.ok(b.text && b.text.length > 20, `TEXTS.shows.${f.id}.${k}`);
      assert.ok(SHOWS_SRC.includes(`"${k}"`) || SHOWS_SRC.includes(`.${f.id}.${k}.`), `TEXTS.shows.${f.id}.${k}: no beat uses it`);
    }
    /* A form said only without a server ("…Alone", review M6) is the other
       form of its pair, not another way of saying it. */
    const ways = Object.keys(s).filter((k) => !/Alone$/.test(k));
    for (const k of Object.keys(s).filter((x) => /Alone$/.test(x)))
      assert.ok(ways.includes(k.replace(/Alone$/, "")), `TEXTS.shows.${f.id}.${k}: said without a server instead of what? (no "${k.replace(/Alone$/, "")}")`);
    assert.ok(ways.length <= 3 || f.id === "flipar", `${f.id}: at most three ways of saying it (the tabs have one a tab)`);
  }
  assert.deepEqual([...SHOWN].sort(), FEATURES.map((f) => f.id).sort(), "SHOWN names a feature that is not declared");
  assert.deepEqual(Object.keys(TEXTS.shows).filter((id) => !FEATURES.some((f) => f.id === id)), [], "words for a feature that is not declared");
});

test("no explanation leaves a blank unfilled or says „stofa“", () => {
  const known = /\{(xp|total|level|next|left|band|goal|done|answers|came|days|n|pattern|badge|m|i|c|o|list|skill)\}/g;
  const all = JSON.stringify([TEXTS.shows, TEXTS.practiceDuel, TEXTS.closing, TEXTS.newToday]);
  assert.deepEqual(all.replace(known, "").match(/\{[a-z]+\}/g) || [], []);
  assert.doesNotMatch(all, /stof[au]\b/i);
});

test("a gate names only features that exist", () => {
  const ids = new Set(FEATURES.map((f) => f.id));
  const stray = [];
  for (const { f, text } of [...SRC, { f: "src/js/ui/sitting.js", text: SITTING }])
    for (const m of text.matchAll(/data-feature="([a-z_]+)"|featureOn\((?:app|this), "([a-z_]+)"\)|featureOpen\((?:this\.S|S|app\.S), "([a-z_]+)"\)/g)) {
      const id = m[1] || m[2] || m[3];
      if (!ids.has(id)) stray.push(`${f}: "${id}"`);
    }
  assert.deepEqual(stray, []);
});

/* Þyngd is explained at its place on the path (review M2, N2): until then
   no question says "þyngd N". Every renderer prints it the same way, as
   `þyngd ${…lvl…}` inside a template; each such element must carry the
   gate on the same line, so a new renderer cannot forget it. The one
   exception is the review panel of reported errors (ui/reports.js), which
   only an administrator or the keeper of the browser reads. */
test("every question that prints its þyngd carries the gate of Þyngd", () => {
  const NOT_A_PUPIL = new Set(["src/js/ui/reports.js"]);
  const missing = [];
  for (const f of [...dir("src/js/ui"), "src/body.html"]) {
    if (NOT_A_PUPIL.has(f)) continue;
    read(f).split("\n").forEach((line, i) => {
      if (/þyngd \$\{[^}]*\blvl\b/.test(line) && !line.includes('data-feature="thyngd"')) missing.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(missing, [], "a question's þyngd printed without data-feature=\"thyngd\" on its element");
});

/* The way onto the leaderboard is Stigatafla's surface (review N9): not
   offered in Stillingar until the board has been explained. The way off it
   is a privacy right and is never held back. */
test("Stillingar offers to put a pupil on the leaderboard only once Stigatafla is explained, and always lets one off", async () => {
  const { shareChoicesHTML } = await import("../../src/js/ui/account.js");
  const off = shareChoicesHTML({ board: false, minutes: false });
  assert.match(off, /^<div class="filters" data-feature="stigatafla">/, "the choice to join the board is gated by stigatafla");
  assert.match(off, /id="ac-board"/);
  const on = shareChoicesHTML({ board: true, minutes: false });
  assert.ok(!on.includes("data-feature"), "a pupil already on the board always sees the way off it");
  assert.match(on, /id="ac-board" checked/);
});

/* Review N1: a feature is written down as explained only when its
   explanation was really on the screen. The leaderboard (only on a server)
   and the group's goal (only when the group has one) cannot ride along
   with Einvígi: each has its own event, fired where it is drawn, and its own
   show, so Leiðarvísir's "Sýna mér" can play it alone. */
test("the leaderboard and the group's goal are explained only when they are drawn", async () => {
  const { featureById } = await import("../../src/js/core/features.js");
  for (const [id, event] of [["stigatafla", "board.shown"], ["hopmarkmid", "classgoal.shown"]]) {
    const f = featureById(id);
    assert.equal(f.with, undefined, `${id} is not explained with another feature`);
    assert.equal(f.event, event);
    assert.equal(f.eventOnly, true);
    assert.deepEqual([...f.needs], ["feature:einvigi"], `${id} comes after Einvígi`);
    assert.equal(HOW[id], "now", `${id} is explained where it is drawn`);
    assert.ok(read("src/js/ui/panels.js").includes(`eventOK(app, "${event}")`), `${event} is reported where Skólastofan is drawn`);
    assert.ok(new RegExp(`\\n    ${id}: \\(ctx\\) => \\[\\s*spot\\("${id}"`).test(SHOWS_SRC), `${id} has a show of its own`);
  }
  /* What another feature's beat inside a moment showed is explained by it,
     and only what was reached (ui/sitting.js showMoment). */
  assert.match(SITTING, /for \(const f of othersIn\(beats\.slice\(0, reached\), ids\)\) markExplained/);
});
