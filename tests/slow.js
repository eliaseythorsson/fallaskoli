/* Which tests the quick run leaves out (issue #160).

   Not a test file itself (no `.test.js`): tests import it.

     import { slow } from "./slow.js";
     test("10,000 questions, none on a stýfður boðháttur", slow(), () => { … });
     test("…", slow({ timeout: 600000 }), () => { … });   // other options pass through

   The rule. A test is marked `slow()` when it takes 2 s or more on its own:
   `node --test --test-concurrency=1 tests/x.test.js` prints each test's time.
   Whole-bank sweeps, statistics over thousands of questions, simulated
   school years and runs of the Python build are the usual ones. A new test
   file follows the same rule, test by test; a file whose every test is slow
   marks every test (the quick run then only loads it). The one exception:
   tests/tasks/purity.test.js stays in the quick run whatever it takes, because
   CONTRIBUTING.md sends every builder change to it.

   Work at the top of a file (a sample built once for all its tests) is in no
   test's time, and the quick run does it too.

   Who runs what:
     npm test            the quick run: FALLASKOLI_TESTS=fast, the slow tests
                         are reported as skipped ("slow — npm run test:all")
     npm run test:all    everything, as CI does
     CI, deploy, release `node --test` on every .test.js under tests/ — the variable is not
                         set there, so `slow()` changes nothing and every test runs.

   `npm test` lists any test that took 5 s or more without the mark, so a
   test that has grown slow is seen (tools/test-times.mjs). */

export const QUICK = process.env.FALLASKOLI_TESTS === "fast";

/** Test options that skip the test in the quick run and change nothing otherwise. */
export function slow(options = {}) {
  return QUICK ? { ...options, skip: "slow — npm run test:all" } : options;
}

