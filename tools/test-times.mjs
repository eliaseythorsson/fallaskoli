/* A node:test reporter for tools/test.mjs (issue #160): after the quick run,
   the tests that took 5 s or more without the slow() mark — candidates for
   it (tests/slow.js says the rule: 2 s on its own). The bar here is higher
   than the rule because files run side by side: on a busy machine a 1-s test
   can take 3.

   It prints nothing else; the usual `spec` reporter runs beside it.
   FALLASKOLI_TEST_TIMES=<file> also writes every test's duration there as
   JSON ([{ file, name, ms, skip }], slowest first), to find the slow ones. */

import { writeFileSync } from "node:fs";
import path from "node:path";

const LIMIT_MS = 5000;

export default async function* testTimes(source) {
  const times = [];
  for await (const event of source) {
    if (event.type !== "test:pass" && event.type !== "test:fail") continue;
    const d = event.data;
    if (!d.details || d.details.type === "suite" || !d.file) continue;
    times.push({ file: path.relative(process.cwd(), d.file), name: d.name,
      ms: Math.round(d.details.duration_ms || 0), skip: d.skip !== undefined && d.skip !== false });
  }
  times.sort((a, b) => b.ms - a.ms);
  if (process.env.FALLASKOLI_TEST_TIMES) writeFileSync(process.env.FALLASKOLI_TEST_TIMES, JSON.stringify(times, null, 1) + "\n");
  const quick = process.env.FALLASKOLI_TESTS === "fast";
  const skipped = times.filter((t) => t.skip).length;
  if (quick) yield `\nQuick run: ${times.length - skipped} tests run, ${skipped} skipped ` +
    `(the slow ones, and any skipped for a missing tool). npm run test:all runs everything, as CI does.\n`;
  const long = quick ? times.filter((t) => !t.skip && t.ms >= LIMIT_MS) : [];
  if (long.length) {
    yield `\n${long.length} test${long.length > 1 ? "s" : ""} took ${LIMIT_MS / 1000} s or more in this run. ` +
      `If one takes 2 s on its own too, mark it slow() (tests/slow.js):\n`;
    for (const t of long) yield `  ${(t.ms / 1000).toFixed(1).padStart(5)} s  ${t.file}  ${t.name}\n`;
  }
}
