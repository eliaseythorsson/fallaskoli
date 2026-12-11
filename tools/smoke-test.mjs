/* The quick browser check that CI runs on every pull request.

   Every merge to main goes live, and the full browser checks
   (tools/browser-test.mjs, guide-flow-test.mjs, server-test.mjs) take most of a CI
   job, so they run only by hand. This is the part of them that catches the
   worst kind of break, a page that does not work at all, in well under a
   minute: the built file opens in real Chrome, with the same Safari-16.3 shim
   as browser-test.mjs (an iPad below 16.4 has no regular-expression
   lookbehind, and one at load time gives a white page), a practice question
   appears, every tab opens, and nothing writes an error to the console.

   Run with:  node tools/smoke-test.mjs [path/to/file.html]               */

import puppeteer from "puppeteer-core";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { htmlPath } from "../lib/version.mjs";
import { sleep } from "./lib.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FILE = process.argv[2] ? path.join(root, process.argv[2]) : htmlPath();
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const VIEWS = ["practice", "lessons", "map", "progress", "class", "settings"];

if (!existsSync(FILE)) { console.error("No built file:", FILE, "(run node tools/build.mjs first)"); process.exit(2); }
if (!existsSync(CHROME)) { console.error("Chrome not found:", CHROME, "(set CHROME_PATH)"); process.exit(2); }

const problems = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) problems.push(msg); };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files"],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 900 });
  await page.evaluateOnNewDocument(() => {
    window.FALLASKOLI_NO_GUIDE = true;
    const Real = RegExp;
    const Shim = function (p, f) {
      const src = p instanceof Real ? p.source : p;
      if (typeof src === "string" && /\(\?<[=!]/.test(src))
        throw new SyntaxError("Invalid regular expression: invalid group specifier name");
      return new Real(src, f);
    };
    Shim.prototype = Real.prototype;
    for (const k of Object.getOwnPropertyNames(Real))
      if (!["length", "name", "prototype"].includes(k)) { try { Shim[k] = Real[k]; } catch { /* read-only */ } }
    window.RegExp = Shim;
  });
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
      problems.push("console.error: " + m.text());
  });
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));

  await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" });
  let started = true;
  try {
    await page.waitForFunction("window.FALLASKOLI && window.FALLASKOLI.sess && document.querySelector('#task .card')", { timeout: 20000 });
  } catch { started = false; }
  ok(started, "the program did not start (a white page for the pupil)");

  if (started) {
    await page.evaluate(() => window.FALLASKOLI.startRun("blandad", 100000));
    let question = true;
    try { await page.waitForFunction("window.FALLASKOLI.cur", { timeout: 5000 }); } catch { question = false; }
    ok(question, "a practice session started but no question came");

    for (const v of VIEWS) {
      const before = problems.length;
      const shown = await page.evaluate((view) => {
        window.FALLASKOLI.openView(view);
        const el = document.getElementById("view-" + view);
        return !!el && !el.hidden;
      }, v);
      await sleep(150);
      ok(shown && problems.length === before, `opening the "${v}" tab failed`);
    }
  }
} finally {
  await browser.close();
}

console.log(`\nsmoke test: ${checks} check${checks === 1 ? "" : "s"}, ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
for (const p of problems) console.log("  ✗ " + p);
process.exit(problems.length ? 1 : 0);
