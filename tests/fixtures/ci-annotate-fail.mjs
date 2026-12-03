/* For tests/tools/ci-annotate.test.js: tests that fail in the ways a CI run sees,
   run with node --test there and its TAP output read back. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

test("fixture: passes", () => {});
test("fixture: one-line error, with a comma, a colon: and 100%", () => assert.fail("meant to fail"));
test("fixture: multi-line error", () => assert.deepEqual({ a: 1 }, { a: 2 }));
describe("fixture: a suite", () => {
  test("inner test fails", () => { throw new Error("inner boom"); });
  test("inner test passes", () => {});
});
test("fixture: a # TODO, a \\ and a\nnew line in the name", () => assert.fail("escaped"));
test("fixture: a todo that fails is not a failure", { todo: true }, () => assert.fail("todo"));
