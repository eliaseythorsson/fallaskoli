/* The rest of the program reaches Námsleiðin through a small interface
   (docs/adr/0009): what may be asked, whether a feature is open, a
   session's part in the guide and its end, practice done, the types met.
   Everything else in core/guide-record.js — where the pupil stands, the
   path, the marks — belongs to the guide's own modules. This test names
   any other module that reaches past the interface. `tools/` is not
   walked: its one user, tools/guide-flow-test.mjs, is a harness of the
   guide itself. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ROOT = decodeURIComponent(new URL("../..", import.meta.url).pathname);

/** What the rest of the program may import from core/guide-record.js. */
const INTERFACE = new Set([
  /* "May this type be asked?": a layer of the curriculum policy. */
  "guideGate",
  /* "Is this feature open?" (the screens ask ui/feature-gate.js `featureOn`). */
  "featureOpen",
  /* A session and the guide: its part (Ný tegund í dag, a sitting), what it
     may show that is new, what its line names, and its end. */
  "todayGuide", "sittingGuide", "freshRule", "newTodayLeft", "noteSession",
  /* Practice outside a session (a drill, a duel, a live round). */
  "notePractice",
  /* A duel is asked in the types both pupils have met. */
  "metTypes",
  /* The saved record, among the state's slices. */
  "guideSlice",
]);

/** The guide's own modules: they may use all of the record. */
const GUIDE = (rel) =>
  /^src\/js\/core\/guide[\w-]*\.js$/.test(rel) || /^src\/js\/ui\/guide[\w-]*\.js$/.test(rel) ||
  rel === "src/js/ui/sitting.js";

function walk(dir, out = []) {
  for (const e of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (rel !== "server/data") walk(rel, out); } else if (/\.m?js$/.test(e.name)) out.push(rel);
  }
  return out;
}

test("outside the guide, only the guide's interface is imported from core/guide-record.js", () => {
  const past = [];
  let users = 0;
  for (const rel of [...walk("src/js"), ...walk("server")]) {
    if (GUIDE(rel)) continue;
    const src = readFileSync(path.join(ROOT, rel), "utf8");
    for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*guide-record\.js["']/g)) {
      users++;
      for (const name of m[1].split(",").map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean))
        if (!INTERFACE.has(name)) past.push(`${rel}: ${name}`);
    }
    if (/import\s*\*\s*as\s+\w+\s+from\s*["'][^"']*guide-record\.js["']/.test(src)) past.push(`${rel}: import *`);
    if (/\bimport\(\s*["'][^"']*guide-record\.js["']\s*\)(?!\.\w)/.test(src)) past.push(`${rel}: import()`);
    if (/export\s*(\*|\{[^}]*\})\s*from\s*["'][^"']*guide-record\.js["']/.test(src)) past.push(`${rel}: export … from`);
  }
  assert.ok(users >= 10, "the walk found the modules that use the guide");
  assert.deepEqual(past, [], "reach the guide through its interface (docs/adr/0009), or move the code into the guide");
});

test("every name of the interface exists in core/guide-record.js", async () => {
  const rec = await import("../../src/js/core/guide-record.js");
  for (const name of INTERFACE) assert.ok(name in rec, name);
});
