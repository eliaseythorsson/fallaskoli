/* #160 — the quick run and the whole suite (tests/slow.js, tools/test.mjs).

   `npm test` skips the tests marked slow(); everything that decides whether
   a change may go into main must still run every test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** What slow(options) gives, in a fresh process with `env` added. */
function slowIn(env, options) {
  const code = `import { slow } from "./tests/slow.js"; console.log(JSON.stringify(slow(${JSON.stringify(options)})));`;
  const { FALLASKOLI_TESTS: _, ...base } = process.env;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", code],
    { cwd: ROOT, encoding: "utf8", env: { ...base, ...env } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

test("slow(): skipped in the quick run only, and every other option kept", () => {
  assert.deepEqual(slowIn({}, { timeout: 5 }), { timeout: 5 });
  assert.deepEqual(slowIn({}, { skip: "no Python" }), { skip: "no Python" });
  assert.deepEqual(slowIn({ FALLASKOLI_TESTS: "all" }, {}), {});
  const quick = slowIn({ FALLASKOLI_TESTS: "fast" }, { timeout: 5 });
  assert.equal(quick.timeout, 5);
  assert.match(quick.skip, /^slow\b.*npm run test:all/);
});

test("CI, deploy, release and the full build run every test file, with nothing skipped as slow", () => {
  const runners = [".github/workflows/ci.yml", ".github/workflows/deploy.yml",
    ".github/workflows/release.yml", "scripts/build.sh"];
  for (const f of runners) assert.match(read(f), /node --test tests\/\*\.test\.js/, `${f} no longer runs every test file`);
  const everywhere = [...fs.readdirSync(path.join(ROOT, ".github/workflows")).map((f) => ".github/workflows/" + f),
    ".github/actions/guards/action.yml", "scripts/build.sh", "Dockerfile"];
  for (const f of everywhere.filter((x) => fs.existsSync(path.join(ROOT, x))))
    assert.doesNotMatch(read(f), /FALLASKOLI_TESTS|npm test\b|npm run test\b/, `${f} must run the whole suite`);
});

test("npm test is the quick run and npm run test:all the whole suite", () => {
  const { scripts } = JSON.parse(read("package.json"));
  assert.equal(scripts.test, "node tools/test.mjs");
  assert.equal(scripts["test:all"], "node tools/test.mjs --all");
  const runner = read("tools/test.mjs");
  assert.match(runner, /if \(all\) delete env\.FALLASKOLI_TESTS; else env\.FALLASKOLI_TESTS = "fast";/);
});
