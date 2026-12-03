/* For tests/tools/quick-run.test.js: one fast test and one slow() test, both pass. */
import { test } from "node:test";
import { slow } from "../slow.js";

test("fixture: a fast test", () => {});
test("fixture: a slow test", slow(), () => {});
