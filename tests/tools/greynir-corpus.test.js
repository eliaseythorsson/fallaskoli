/* #134 — the regression corpus: GreynirCorrect over Fallaskóli's own text
 * (tools/greynir-corpus.mjs). Fails when its report,
 * tests/fixtures/greynir-corpus.txt, changes: a bump of reynir-correct, a new
 * veto rule or a new sentence that GreynirCorrect flags is read there like
 * the build's parse-diff, then accepted with `node tools/greynir-corpus.mjs`.
 * Needs reynir-correct (requirements/writing.txt); skipped without it. Takes
 * a few minutes: every sentence of the bank goes through the real worker. */

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { corpus, readAll, report, caughtAtWord, mustFlagMissed, REPORT } from "../../tools/greynir-corpus.mjs";
import { WRITING_PYTHON } from "../../server/reader-greynir.mjs";
import { slow } from "../slow.js";

const HAVE_GC = (() => {
  try { execFileSync(WRITING_PYTHON, ["-I", "-c", "import reynir_correct"], { stdio: "ignore", timeout: 60000 }); return true; }
  catch { return false; }
})();

test("the corpus: every text Fallaskóli knows to be correct, and Villuveiðar both ways", async () => {
  const items = await corpus();
  const right = items.filter((x) => x.src === "hunt"), wrong = items.filter((x) => x.src === "hunt-wrong");
  assert.equal(right.length, wrong.length);
  assert.ok(items.filter((x) => x.src === "bank").length > 1000);
  assert.ok(items.some((x) => x.src === "text") && items.some((x) => x.src === "topic"));
  for (const x of items.filter((i) => i.src === "must-flag" || i.src === "not-flagged")) assert.ok(x.span[0] >= 0, x.text);
  for (const x of wrong) {
    assert.notEqual(x.text, x.right, "the error is in: " + x.right);
    assert.equal(x.text.slice(0, x.span[0]), x.right.slice(0, x.span[0]), "the wrong word is where the right one was");
  }
});

test("the corpus report is unchanged, and the veto costs no catch at the wrong word", slow({ skip: !HAVE_GC && "reynir-correct is not installed", timeout: 1_200_000 }), async () => {
  const run = await readAll(await corpus());
  const { before, after } = caughtAtWord(run.read);
  assert.equal(after, before, "a Villuveiðar error GreynirCorrect caught at the word is no longer shown");
  assert.deepEqual(mustFlagMissed(run.read), [], "an error that must stay flagged is not");
  assert.equal(report(run), await fs.readFile(REPORT, "utf8"),
    "tests/fixtures/greynir-corpus.txt changed: run `node tools/greynir-corpus.mjs --check` to see how, and accept it by running the tool without --check");
});
