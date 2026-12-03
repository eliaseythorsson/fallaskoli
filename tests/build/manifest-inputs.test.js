/* #240 — the manifest names every file the Python build reads.
 *
 * tools/manifest.mjs hashes INPUTS ("what the build reads") and ARTIFACTS
 * ("what it writes"). A file the build reads but the manifest does not name
 * can change the data while the manifest names no input that changed: ÍNO
 * (sources/islensk_nutimamalsordabok_2026-02.xml, read by pipeline/build_freq.py) and
 * data/ino.json (read by pipeline/build_bundle.py and pipeline/build_exercises.py)
 * were missing that way, and so was pipeline/phrases.py (imported by
 * pipeline/build_sentences.py).
 *
 * Two rules, read from the source text (tools/manifest.mjs runs its command
 * line when imported, so it is read, not imported):
 *   - every module in pipeline/ is an input: the build imports them by name,
 *     some of them inside functions;
 *   - every file in sources/ or data/ that pipeline/*.py names is an input,
 *     an artefact, or a file the build itself writes (opened with "w").
 *     Checksums (*.sha256) are not data: build.sh checks them, and the hash
 *     of the file they describe is in the manifest already.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** The quoted paths of one `const NAME = [ … ];` list in tools/manifest.mjs. */
function listed(name) {
  const src = read("tools/manifest.mjs");
  const m = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\n\\];`).exec(src);
  assert.ok(m, `tools/manifest.mjs has no const ${name} = [ … ];`);
  const body = m[1].replace(/\/\*[\s\S]*?\*\//g, "");
  return new Set([...body.matchAll(/"([^"]+)"/g)].map((x) => x[1]));
}

const INPUTS = listed("INPUTS");
const ARTIFACTS = listed("ARTIFACTS");

const MODULES = fs.readdirSync(path.join(ROOT, "pipeline"))
  .filter((f) => f.endsWith(".py")).map((f) => "pipeline/" + f);
const CODE = MODULES.map((f) => [f, read(f)]);

test("every module in pipeline/ is one of the manifest's inputs", () => {
  const missing = MODULES.filter((f) => !INPUTS.has(f));
  assert.deepEqual(missing, [], `add to INPUTS in tools/manifest.mjs: ${missing.join(", ")}`);
});

test("every file in sources/ or data/ that pipeline/*.py names is an input, an artefact or written by the build", () => {
  /* Written by the build itself: named on a line that opens it for writing. */
  const written = new Set(["data/manifest.json"]);
  for (const [, text] of CODE)
    for (const line of text.split("\n"))
      if (/open\(.*['"]w['"]/.test(line))
        for (const m of line.matchAll(/['"]([\w.-]+\.(?:json|js))['"]/g)) written.add("data/" + m[1]);

  const named = [];
  for (const dir of ["sources", "data"]) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      if (name.endsWith(".sha256")) continue;
      const rel = dir + "/" + name;
      const by = CODE.filter(([, text]) => text.includes(name)).map(([f]) => f);
      if (by.length) named.push([rel, by]);
    }
  }
  /* The test sees what it is meant to see. */
  const names = named.map(([rel]) => rel);
  for (const f of ["sources/freq_raw.txt", "sources/islensk_nutimamalsordabok_2026-02.xml",
    "data/ino.json", "data/lexicon.json"])
    assert.ok(names.includes(f), `pipeline/*.py no longer names ${f}: update this test`);

  const missing = named.filter(([rel]) => !INPUTS.has(rel) && !ARTIFACTS.has(rel) && !written.has(rel))
    .map(([rel, by]) => `${rel} (read by ${by.join(", ")})`);
  assert.deepEqual(missing, [], "add to INPUTS in tools/manifest.mjs:\n  " + missing.join("\n  "));
});

test("the ÍNO files are inputs, not artefacts: the build reads them and never writes them", () => {
  for (const f of ["sources/islensk_nutimamalsordabok_2026-02.xml", "data/ino.json"]) {
    assert.ok(INPUTS.has(f), `${f} is in INPUTS`);
    assert.ok(!ARTIFACTS.has(f), `${f} is not in ARTIFACTS`);
  }
});
