/* For tests/tools/quick-run.test.js: a test that fails, so the runner must too. */
import { test } from "node:test";
import assert from "node:assert/strict";

test("fixture: a failing test", () => assert.fail("meant to fail"));
