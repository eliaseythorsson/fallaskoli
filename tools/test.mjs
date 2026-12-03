/* The unit tests, quick or whole (issue #160).

     npm test                      the quick run, before every PR: every test
                                   file, the tests marked slow() skipped
     npm run test:all              every test, as CI runs them
     node tools/test.mjs [--all] tests/core/duel.test.js …   only these files

   Which tests are slow, and the rule for marking one, is in tests/slow.js.
   CI, deploy.yml and release.yml run `node --test` directly, on a quoted
   recursive glob that Node expands into every folder under tests/ (the
   workflows show it; tests/tools/quick-run.test.js pins it): without
   FALLASKOLI_TESTS=fast nothing is skipped there.

   Test files run side by side (--test-concurrency, default: the number of
   cores, at least 2 — node's own default is one fewer than the cores, which
   on a two-core machine is one file at a time, while many files spend part
   of their time waiting on a server, a child process or the disk). After
   a quick run, tools/test-times.mjs lists any test that took 5 s or more
   without the slow() mark (the rule is 2 s on its own; files side by side
   on a busy machine take longer). */

import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const all = args.includes("--all");
const ci = args.indexOf("--concurrency");
const concurrency = ci >= 0 ? Number(args[ci + 1]) : Math.max(2, os.availableParallelism());
const named = args.filter((a, i) => !a.startsWith("--") && !(ci >= 0 && i === ci + 1));
const files = named.length ? named.map((f) => path.resolve(f))
  : readdirSync(path.join(ROOT, "tests"), { recursive: true }).filter((f) => f.endsWith(".test.js")).sort().map((f) => path.join("tests", f));

const env = { ...process.env };
if (all) delete env.FALLASKOLI_TESTS; else env.FALLASKOLI_TESTS = "fast";

const child = spawn(process.execPath, ["--test", `--test-concurrency=${concurrency}`,
  "--test-reporter=spec", "--test-reporter-destination=stdout",
  `--test-reporter=${path.join(ROOT, "tools/test-times.mjs")}`, "--test-reporter-destination=stdout",
  ...files], { cwd: ROOT, env, stdio: "inherit" });
child.on("exit", (code, signal) => process.exit(signal ? 1 : code ?? 1));
