/* #206 — a red CI run names its failing tests in annotations, not only in the
   log (tools/ci-annotate.mjs).

   A fixture with failing tests is run the way CI runs the suite (node --test,
   no terminal, so TAP), and the script must name each failing test, its file
   and line, and the first line of its error; at most 20, then one line for the
   rest. The workflows that run the tests must run them exactly as before and
   hand the output to the script when they fail. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { failures, annotations, summary } from "../../tools/ci-annotate.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const FIXTURE = "tests/fixtures/ci-annotate-fail.mjs";

/** The fixture's TAP, as node --test writes it in CI (stdout not a terminal). */
function fixtureTap() {
  /* Without NODE_TEST_CONTEXT, which this run sets: with it, the inner
     node --test reports to this one instead of printing. */
  const { NODE_TEST_CONTEXT: _, ...env } = process.env;
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", FIXTURE],
    { cwd: ROOT, encoding: "utf8", env, timeout: 60000 });
  assert.notEqual(r.status, 0, "the fixture must fail");
  return r.stdout;
}

test("a failing run: one annotation per failing test, with its file, line and first error line", () => {
  const list = failures(fixtureTap(), ROOT);
  assert.deepEqual(list.map((f) => [f.name, f.file, f.error]), [
    ["fixture: one-line error, with a comma, a colon: and 100%", FIXTURE, "meant to fail"],
    ["fixture: multi-line error", FIXTURE, "Expected values to be strictly deep-equal:"],
    ["fixture: a suite › inner test fails", FIXTURE, "inner boom"],
    /* Node 22 writes a new line in a name as \\n (it escapes the line break,
       then doubles the backslash), so the title shows it as "\n". */
    ["fixture: a # TODO, a \\ and a\\nnew line in the name", FIXTURE, "escaped"],
  ], "the suite itself, failing only through its test, is not named again; the todo is not a failure; node's TAP escaping of a name undone");
  const src = read(FIXTURE).split("\n");
  for (const f of list) assert.match(src[f.line - 1], /test\(/, `${f.name}: line ${f.line} is where the test is`);

  const lines = annotations(list);
  assert.equal(lines.length, 4);
  assert.equal(lines[0], `::error file=${FIXTURE},line=${list[0].line},`
    + "title=fixture%3A one-line error%2C with a comma%2C a colon%3A and 100%25::meant to fail");
  for (const l of lines) assert.match(l, /^::error file=tests\/fixtures\/ci-annotate-fail\.mjs,line=\d+,title=[^:]+::\S/);
});

test("the command line: the same annotations, exit 0, and every failure in the run's summary", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fallaskoli-annotate-"));
  try {
    const tap = path.join(dir, "tests.tap");
    fs.writeFileSync(tap, fixtureTap());
    const sum = path.join(dir, "summary.md");
    const r = spawnSync(process.execPath, ["tools/ci-annotate.mjs", tap],
      { cwd: ROOT, encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: sum } });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split("\n"), annotations(failures(fs.readFileSync(tap, "utf8"), ROOT)));
    assert.match(fs.readFileSync(sum, "utf8"), /### 4 failing tests[\s\S]*a suite › inner test fails/);

    /* A crash before any test: still one annotation that says so. */
    fs.writeFileSync(tap, "TAP version 13\n# SyntaxError: nothing ran\n");
    const empty = spawnSync(process.execPath, ["tools/ci-annotate.mjs", tap], { cwd: ROOT, encoding: "utf8" });
    assert.equal(empty.status, 0);
    assert.match(empty.stdout, /^::error title=Tests failed::no failing test found/);
    const quiet = spawnSync(process.execPath, ["tools/ci-annotate.mjs", tap, "--if-any"], { cwd: ROOT, encoding: "utf8" });
    assert.equal(quiet.status, 0);
    assert.equal(quiet.stdout, "", "--if-any: nothing when no test failed (the rebuild failed elsewhere)");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("at most 20 annotations, then one line for the rest; files outside the root kept as given", () => {
  let tap = "TAP version 13\n";
  for (let i = 1; i <= 25; i++)
    tap += `# Subtest: t${i}\nnot ok ${i} - t${i}\n  ---\n  location: '/src/tests/x.test.js:${i}:1'\n`
      + `  failureType: 'testCodeFailure'\n  error: 'e${i}'\n  ...\n`;
  const list = failures(tap, "/src");
  assert.equal(list.length, 25);
  assert.deepEqual(list[24], { name: "t25", file: "tests/x.test.js", line: 25, error: "e25" });
  const lines = annotations(list);
  assert.equal(lines.length, 21);
  assert.match(lines[20], /^::error title=5 more failing tests::25 tests failed in all/);
  assert.equal(annotations(list, 25).length, 25);
  assert.match(summary(list), /\| t25 \| `tests\/x\.test\.js:25` \| e25 \|/);
});

test("ci.yml, deploy.yml, release.yml and reproducible.yml hand a failed run's output to the script, the tests run as before", () => {
  for (const wf of ["ci.yml", "deploy.yml", "release.yml"]) {
    const text = read(".github/workflows/" + wf);
    const step = text.split(/\n(?=\s*- (?:name|uses):)/).find((b) => /node --test .*"tests\/\*\*\/\*\.test\.js"/.test(b));
    assert.ok(step, `${wf}: the step that runs the tests`);
    /* The same command, its console output kept, its exit code kept. */
    assert.match(step, /set -o pipefail/, `${wf}: without pipefail, tee hides a failure`);
    /* TAP named, so a change of node's default reporter cannot break the parsing;
       no other reporter or option. */
    assert.match(step, /node --test --test-reporter=tap "tests\/\*\*\/\*\.test\.js" 2>&1 \| tee "\$RUNNER_TEMP\/tests\.tap"/, wf);
    assert.equal(step.match(/--test-reporter/g).length, 1, `${wf}: one reporter, TAP`);
    assert.doesNotMatch(step, /continue-on-error|--test-reporter-destination/, `${wf}: the run itself unchanged`);
    assert.match(step, /node tools\/ci-annotate\.mjs "\$RUNNER_TEMP\/tests\.tap"/, wf);
    assert.match(step, /exit 1/, `${wf}: the step still fails`);
  }
  const rep = read(".github/workflows/reproducible.yml");
  assert.match(rep, /node tools\/ci-annotate\.mjs "\$RUNNER_TEMP\/build\.log" --root \/src --if-any/);
});
