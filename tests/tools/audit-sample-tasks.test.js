/* `node tools/audit/sample-tasks.mjs`, which docs/CONTENT.md tells a reader to
   run, crashed on the server-graded written questions, whose task has no word
   (`n: null`) (#174). Run once, as small as it goes: one question of each type. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

test("tools/audit/sample-tasks.mjs prints every type, the server-graded ones too", () => {
  const out = execFileSync(process.execPath, ["tools/audit/sample-tasks.mjs", "1", "1"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "pipe"] });
  assert.match(out, /== les_kjarni_eigin\n {2}\[les_kjarni_eigin\] /);
});
