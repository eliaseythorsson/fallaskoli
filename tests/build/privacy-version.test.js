/* The privacy notice's version.
 *
 * A notice version is a promise to families, so a branch must not move it
 * once per feature or set it to a day in the future. One date per published
 * change: these tests hold the rules
 * that keep it so: one date, not in the future, newer than the last one
 * published, the same date wherever the code, the notice and the docs name
 * it, and CALIBRATION_NOTICE never later than the notice that is live. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PRIVACY_VERSION, CALIBRATION_NOTICE, privacyPage, privacyConfig } from "../../server/privacy.mjs";

const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
/* The notices that were live before this one: v6.12's, and v6.14's, the first
   that described the counting. */
const V612 = "2026-11-11", LAST_PUBLISHED = "2026-11-16";
const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));

test("one version: a real day, newer than the last one published, and not in the future", () => {
  assert.ok(isDay(PRIVACY_VERSION), PRIVACY_VERSION);
  assert.ok(PRIVACY_VERSION > LAST_PUBLISHED);
  const today = new Date().toISOString().slice(0, 10);
  assert.ok(PRIVACY_VERSION <= today, `the notice is dated ${PRIVACY_VERSION}, after today (${today})`);
});

test("CALIBRATION_NOTICE: a real day, after v6.12's notice (which did not describe the counting), never later than the live notice", () => {
  assert.ok(isDay(CALIBRATION_NOTICE), CALIBRATION_NOTICE);
  assert.ok(CALIBRATION_NOTICE > V612, "v6.12's notice did not describe the counting");
  assert.ok(CALIBRATION_NOTICE <= PRIVACY_VERSION);
});

test("server/privacy.mjs names one date for the notice, and the page prints it", () => {
  const src = read("server/privacy.mjs");
  const days = new Set(src.match(/20\d\d-\d\d-\d\d/g));
  days.delete(LAST_PUBLISHED);                // CALIBRATION_NOTICE, and what the comments say it covered
  assert.deepEqual([...days], [PRIVACY_VERSION], "no other notice date in the file");
  const html = privacyPage(privacyConfig({ FALLASKOLI_CONTROLLER: "X", FALLASKOLI_CONTACT: "x@x.is" }));
  assert.ok(html.includes(`Síðast breytt ${PRIVACY_VERSION}`));
  assert.equal((html.match(/20\d\d-\d\d-\d\d/g) || []).length, 1, "the page names one date");
});

test("the docs name the same version, and only it and those published before", () => {
  for (const f of ["docs/PRIVACY.md", "docs/API.md", "docs/SERVER.md"]) {
    /* Only where the text speaks of the notice: an example due date is not one. */
    const lines = read(f).split("\n").filter((l) => /notice|PRIVACY_VERSION|version/i.test(l));
    const days = new Set(lines.join("\n").match(/20\d\d-\d\d-\d\d/g) || []);
    for (const d of days) assert.ok([PRIVACY_VERSION, LAST_PUBLISHED, V612].includes(d), `${f} names the notice of ${d}`);
  }
  const doc = read("docs/PRIVACY.md");
  assert.ok(doc.includes(`v6.12 and earlier published \`${V612}\``));
  assert.ok(doc.includes(`one\nnew version, \`${LAST_PUBLISHED}\``), "§3 has one entry for v6.14");
  assert.ok(doc.includes(`\n\`${PRIVACY_VERSION}\` follows it.`), "§3 says what this version adds");
  assert.doesNotMatch(doc, /`PRIVACY_VERSION`\s+moved/, "no history of unpublished versions");
});
