/* tools/pack.mjs: the source zip is a folder ./scripts/build.sh can finish in
 * (docs/HOSTING.md §5.4), and holds nothing personal. The build runs every
 * test, and they read the workflows, the linters' settings and the ignore
 * files too: a zip without them stopped at step 5. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INCLUDE, stageFiles } from "../../tools/pack.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

test("everything git tracks at the top of the repository is in the source zip", (t) => {
  const r = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) return t.skip("not a git checkout");
  const top = [...new Set(r.stdout.split("\0").filter(Boolean).map((f) => f.split("/")[0]))];
  assert.deepEqual(top.filter((f) => !INCLUDE.includes(f)), []);
});

test("what the build's tests read is named in the list, also where there is no git", () => {
  for (const f of [".github", ".gitignore", ".nvmrc", ".editorconfig", "eslint.config.mjs", "eslint-suppressions.json", "ruff.toml"])
    assert.ok(INCLUDE.includes(f), f);
});

test("accounts, progress and secrets never get into the zip, wherever they lie", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-pack-"));
  const from = path.join(dir, "from"), to = path.join(dir, "to");
  const put = (f) => { fs.mkdirSync(path.dirname(path.join(from, f)), { recursive: true }); fs.writeFileSync(path.join(from, f), "x"); };
  try {
    ["server/server.mjs", "server/data/users.json", "server/data/states/a.json", "server/.env", "server/.env.local",
      "tools/x.sqlite", "scripts/__pycache__/a.pyc", "scripts/build.sh", ".env", "_prufa/users.json", ".gitignore",
      "dist/fallaskoli-v6.16.html"].forEach(put);
    const missing = await stageFiles(from, to, ["server", "tools", "scripts", ".gitignore", "dist/fallaskoli-v6.16.html", "nowhere"]);
    assert.deepEqual(missing, ["nowhere"]);
    const got = fs.readdirSync(to, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
      .map((e) => path.relative(to, path.join(e.parentPath, e.name)).split(path.sep).join("/")).sort();
    assert.deepEqual(got, [".gitignore", "dist/fallaskoli-v6.16.html", "scripts/build.sh", "server/server.mjs"]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  for (const f of INCLUDE) assert.doesNotMatch(f, /^(\.git|\.env.*|_prufa|node_modules|server\/data.*)$/);
});
