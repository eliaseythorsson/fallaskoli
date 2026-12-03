/* #178 — the linters: ESLint (eslint.config.mjs) and Ruff (ruff.toml).
 *
 *   - Both run in CI's guards, Ruff installed by hash from
 *     requirements/dev.lock.txt at requirements/dev.txt's version.
 *   - They are dev-only: devDependencies, never dependencies, and never in
 *     requirements/build.txt (which the data manifest fingerprints).
 *   - Every eslint-disable comment says why, after " -- ".
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const pins = (text) => Object.fromEntries([...text.matchAll(/^([A-Za-z0-9_.-]+)==([^\s\\]+)/gm)].map((m) => [m[1], m[2]]));

test("CI's guards run ESLint and Ruff, Ruff installed by hash", () => {
  const g = read(".github/actions/guards/action.yml");
  assert.match(g, /npx eslint \. /);
  assert.match(g, /pip" install[^\n]*--require-hashes --only-binary=:all: -r requirements\/dev\.lock\.txt/);
  assert.match(g, /ruff" check\b/);
  /* Python is set up (pinned), not assumed, before the venv is made. */
  assert.ok(g.indexOf("uses: actions/setup-python@") >= 0 && g.indexOf("uses: actions/setup-python@") < g.indexOf("-m venv"));
  assert.equal(JSON.parse(read("package.json")).scripts.lint, "eslint .");
});

test("requirements/dev.lock.txt pins requirements/dev.txt's versions, each with hashes", () => {
  const want = pins(read("requirements/dev.txt"));
  const lock = read("requirements/dev.lock.txt");
  assert.deepEqual(pins(lock), want);
  for (const name of Object.keys(want)) {
    const block = lock.slice(lock.search(new RegExp(`^${name}==`, "m"))).split(/\n(?!\s)/)[0];
    assert.match(block, /--hash=sha256:[0-9a-f]{64}/, `${name} has no hash`);
  }
});

test("the linters are dev-only", () => {
  const pkg = JSON.parse(read("package.json"));
  for (const name of ["eslint", "@eslint/js", "eslint-plugin-no-unsanitized", "globals"]) {
    assert.ok(pkg.devDependencies[name], `${name} is not a devDependency`);
    assert.ok(!(pkg.dependencies || {})[name], `${name} must not be a dependency`);
  }
  assert.doesNotMatch(read("requirements/build.txt"), /^ruff\b/m);
});

test("every eslint-disable comment gives its reason", () => {
  const bare = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "fixtures") walk(rel); continue; }
      if (!/\.(m?js)$/.test(e.name)) continue;
      read(rel).split("\n").forEach((line, i) => {
        /* A comment that disables a rule, not a line that mentions one. */
        if (/(\/\/|\/\*)\s*eslint-disable/.test(line) && !/eslint-disable[\w-]*\s+[^\n]*\s--\s+\S/.test(line)) {
          bare.push(`${rel}:${i + 1}`);
        }
      });
    }
  };
  for (const dir of ["src", "server", "tools", "lib", "tests"]) walk(dir);
  assert.deepEqual(bare, []);
});
