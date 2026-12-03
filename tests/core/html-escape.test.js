/* One escape and one percentage for the app and the server (#180):
   src/js/core/html.js. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { esc, pct } from "../../src/js/core/html.js";
import { esc as domEsc } from "../../src/js/ui/dom.js";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

test("esc escapes the same five characters, and only those", () => {
  assert.equal(esc(`<a href="x" title='y'>&</a>`),
    "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
  assert.equal(esc("Þórður á ævintýri — 100% / ok"), "Þórður á ævintýri — 100% / ok");
  assert.equal(esc("&amp;"), "&amp;amp;", "escaping twice is visible, not undone");
});

test("esc takes anything: null and undefined are empty, numbers are text", () => {
  assert.equal(esc(null), "");
  assert.equal(esc(undefined), "");
  assert.equal(esc(0), "0");
  assert.equal(esc(false), "false");
});

test("the app's esc (ui/dom.js) is the shared one", () => {
  assert.equal(domEsc, esc);
});

test("no other escape is defined in src/ or server/", () => {
  const files = [...fs.readdirSync(path.join(ROOT, "src/js"), { recursive: true }).map((f) => "src/js/" + f),
    ...fs.readdirSync(path.join(ROOT, "server")).map((f) => "server/" + f)]
    .filter((f) => /\.m?js$/.test(f) && f !== path.join("src/js/core/html.js"));
  const own = files.filter((f) => /["']&quot;["']|&#39;/.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  assert.deepEqual(own, [], "escape through core/html.js `esc`");
});

test("pct: a share as a whole percent, rounded", () => {
  assert.equal(pct(0.25), 25);
  assert.equal(pct(0.125), 13);
  assert.equal(pct(1), 100);
  assert.equal(pct(0), 0);
});

test("pct: part of a whole", () => {
  assert.equal(pct(3, 8), 38);
  assert.equal(pct(1, 3), 33);
  assert.equal(pct(2, 3), 67);
  assert.equal(pct(5, 5), 100);
});

test("pct: decimals when asked for", () => {
  assert.equal(pct(1, 3, 1), 33.3);
  assert.equal(pct(0.0456, 1, 1), 4.6);
  assert.equal(pct(0.5, 1, 1), 50);
});

test("pct: nothing to count is 0, never NaN or Infinity", () => {
  assert.equal(pct(3, 0), 0);
  assert.equal(pct(undefined), 0);
  assert.equal(pct(null, 4), 0);
  assert.equal(pct(NaN), 0);
  assert.equal(pct(1, NaN), 0);
  assert.equal(pct(1, Infinity), 0);
});

test("pct gives what each screen's own helper gave", () => {
  /* drill.js and teacher.js: Math.round(100 * x); session.js:
     Math.round(100 * a / b); account.js: Math.round(x * 1000) / 10. */
  for (let a = 0; a <= 40; a++) for (let b = 1; b <= 40; b++) {
    assert.equal(pct(a / b), Math.round(100 * (a / b)));
    assert.equal(pct(a, b), Math.round((100 * a) / b));
    assert.equal(pct(a / b, 1, 1), Math.round((a / b) * 1000) / 10);
  }
});
