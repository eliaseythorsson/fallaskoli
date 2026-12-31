/* Placement, folded into Námsleiðin (#282): there is no placement round —
   each skill's first guided sitting places it (core/placement.js; the
   staircase itself is core/difficulty.js `placeStep`, applied by `bumpDiff`
   while `sess.placing` names the skill), and the year is suggested from the
   first three skills. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { blankState, newSession } from "../../src/js/core/state.js";
import { bumpDiff, storedLevel, levelRecord, setSkillLevel, nextLevel, MIN, MAX, FAST, UP, DOWN, placeStep } from "../../src/js/core/difficulty.js";
import {
  START, START_UNKNOWN, BELOW, MIN_ANSWERS, placeStart, generalLevel, isPlaced,
  beginPlacing, endPlacing, evidenceOf, suggestYear, yearOffer, yearOfLevel, YEAR_FROM, YEAR_SHARE, isNewPupil,
} from "../../src/js/core/placement.js";

/** A pupil and a visit, with every skill free to move over [1, hi]. */
function pupil(hi = 5) {
  const S = blankState();
  const sess = newSession(S);
  sess.range = Object.fromEntries(Object.keys(sess.diff).map((id) => [id, [1, hi]]));
  return { S, sess };
}

/** One first sitting of `skill`: `answers` is a string of 1 and 0. */
function sit(S, sess, skill, answers, year = 8) {
  beginPlacing(S, sess, skill, { year, now: 1000 });
  let t = 2000;
  for (const c of answers) bumpDiff(sess, S, skill, c === "1", t++);
  endPlacing(sess);
  return storedLevel(S, skill);
}

test("the staircase: a whole step up until the first miss, then half up and a whole step down", () => {
  assert.deepEqual([FAST, UP, DOWN], [1, 0.5, 1]);
  assert.deepEqual(placeStep({ level: 2, fast: true }, true), { level: 3, fast: true });
  assert.deepEqual(placeStep({ level: 3, fast: true }, false), { level: 2, fast: false });
  assert.deepEqual(placeStep({ level: 2, fast: false }, true), { level: 2.5, fast: false });
  assert.deepEqual(placeStep({ level: 2.5, fast: false }, false), { level: 1.5, fast: false });
  /* Held inside the skill's range, both ways. */
  assert.equal(placeStep({ level: 5, fast: true, hi: 5 }, true).level, 5);
  assert.equal(placeStep({ level: 1.5, fast: false, lo: 1 }, false).level, 1);
  /* The second-language mode never climbs fast, and climbs half as far. */
  assert.deepEqual(placeStep({ level: 2, fast: true, slow: true }, true), { level: 2.25, fast: true });
});

test("the first skill starts from the year the pupil said", () => {
  const { S } = pupil();
  assert.equal(placeStart(S, "nafnord", { year: 8 }), START[8]);
  assert.equal(placeStart(S, "nafnord", { year: 9 }), START[9]);
  assert.equal(placeStart(S, "nafnord", { year: 10 }), START[10]);
  assert.equal(placeStart(S, "nafnord", {}), START_UNKNOWN);
  assert.equal(placeStart(S, "nafnord", { year: 10, range: [1, 2] }), 2, "inside the skill's own range");
  assert.equal(generalLevel(S), null);
  assert.equal(isPlaced(S, "nafnord"), false);
});

test("a strong pupil reaches a high þyngd within the first sitting of a skill", () => {
  const { S, sess } = pupil(5);
  assert.equal(sit(S, sess, "nafnord", "1111111111"), 5, "ten right: at the top of year 8's range");
  const rec = levelRecord(S, "nafnord");
  assert.equal(rec.src, "placement");
  assert.equal(rec.h, "1111111111", "the sitting's answers are the recent history the ordinary rule goes on from");
  /* …and four right in a row are enough to be well up. */
  const b = pupil(5);
  assert.equal(sit(b.S, b.sess, "nafnord", "1111"), 5);
  const c = pupil(7);
  assert.equal(sit(c.S, c.sess, "nafnord", "111", 10), 6, "year 10 starts at 3");
});

test("a weak pupil is not pushed up", () => {
  const { S, sess } = pupil(5);
  assert.equal(sit(S, sess, "nafnord", "0000000000"), MIN);
  const b = pupil(5);
  /* Every other answer right: the level never leaves the bottom. */
  assert.ok(sit(b.S, b.sess, "nafnord", "0101010101") <= 1.5);
  /* Two in three right is where it stops drifting: it stays near where it began. */
  const c = pupil(5);
  const end = sit(c.S, c.sess, "nafnord", "011011011011");
  assert.ok(end >= 1 && end <= 2.5, `two in three right ended at ${end}`);
  /* One early miss ends the fast climb for good. */
  const d = pupil(7);
  assert.equal(sit(d.S, d.sess, "nafnord", "0111"), 2.5, "2 → 1 → 1.5 → 2 → 2.5");
});

test("only the skill being placed moves by the staircase; the others by the ordinary rule", () => {
  const { S, sess } = pupil(5);
  beginPlacing(S, sess, "lysingarord", { year: 8, now: 1 });
  const before = sess.diff.nafnord;
  bumpDiff(sess, S, "nafnord", true, 2);
  assert.equal(sess.diff.nafnord, nextLevel({ live: before, lo: 1, hi: 5 }, true).live, "one right answer in another skill: no step");
  assert.equal(levelRecord(S, "nafnord").src, "play");
  bumpDiff(sess, S, "lysingarord", true, 3);
  assert.equal(storedLevel(S, "lysingarord"), START[8] + FAST);
  assert.equal(sess.placing.n, 1);
});

test("when the sitting ends the ordinary rule takes over", () => {
  const { S, sess } = pupil(5);
  sit(S, sess, "nafnord", "111");
  assert.equal(sess.placing, undefined);
  const at = storedLevel(S, "nafnord");
  bumpDiff(sess, S, "nafnord", true, 9000);
  assert.equal(storedLevel(S, "nafnord"), at, "one right answer no longer moves it a whole step");
  assert.equal(levelRecord(S, "nafnord").src, "play");
  bumpDiff(sess, S, "nafnord", false, 9001);
  assert.equal(storedLevel(S, "nafnord"), at - 0.5, "and a wrong one costs half a step");
});

test("later skills start near the pupil's general level", () => {
  const strong = pupil(5);
  sit(strong.S, strong.sess, "nafnord", "1111111111");
  assert.equal(generalLevel(strong.S), 5);
  assert.equal(placeStart(strong.S, "lysingarord", { year: 8, range: [1, 5] }), 5 - BELOW);
  const weak = pupil(5);
  sit(weak.S, weak.sess, "nafnord", "0000000000");
  assert.equal(placeStart(weak.S, "lysingarord", { year: 8, range: [1, 5] }), 1, "never below the range");
  /* The mean of what is placed, rounded down to a half step. */
  const mid = pupil(7);
  setSkillLevel(mid.S, "nafnord", 4, { source: "placement", history: "1101" });
  setSkillLevel(mid.S, "lysingarord", 2.5, { source: "play", history: "0101" });
  setSkillLevel(mid.S, "fornofn", 7, { source: "cal" });           // no answers: not evidence
  assert.equal(generalLevel(mid.S), 3);
  assert.equal(placeStart(mid.S, "sagnord", { year: 10 }), 2.5, "the year no longer decides once skills are placed");
  /* A skill with a narrow range starts inside it. */
  assert.equal(placeStart(strong.S, "lesskilningur", { range: [1, 1] }), 1);
});

test("a skill already answered in keeps its level, and a sitting played again does not climb fast", () => {
  const { S, sess } = pupil(7);
  setSkillLevel(S, "nafnord", 3.5, { source: "play", history: "110" });
  const mark = beginPlacing(S, sess, "nafnord", { year: 8 });
  assert.deepEqual([mark.from, mark.fast], [3.5, false]);
  assert.equal(storedLevel(S, "nafnord"), 3.5);
  assert.equal(levelRecord(S, "nafnord").h, "110", "its history is kept");
  bumpDiff(sess, S, "nafnord", true, 5);
  assert.equal(storedLevel(S, "nafnord"), 4, "half a step: the fast climb is for a skill nobody has answered in");
  /* A sitting left midway and played again. */
  const b = pupil(7);
  beginPlacing(b.S, b.sess, "nafnord", { year: 8, now: 1 });
  bumpDiff(b.sess, b.S, "nafnord", true, 2);
  bumpDiff(b.sess, b.S, "nafnord", true, 3);
  endPlacing(b.sess);
  const again = beginPlacing(b.S, b.sess, "nafnord", { year: 8, now: 4 });
  assert.deepEqual([again.from, again.fast], [4, false]);
  assert.equal(beginPlacing(b.S, b.sess, "no-such-skill"), null);
});

test("an answer with no right or wrong moves nothing", () => {
  const { S, sess } = pupil(5);
  beginPlacing(S, sess, "nafnord", { year: 8, now: 1 });
  bumpDiff(sess, S, "nafnord", null, 2);
  assert.equal(storedLevel(S, "nafnord"), 2);
  assert.equal(sess.placing.n, 0);
});

test("the year: read off the first skills, with the old thresholds", () => {
  assert.deepEqual([YEAR_FROM[9], YEAR_FROM[10], YEAR_SHARE], [4.5, 6, 0.75]);
  assert.deepEqual([yearOfLevel(4), yearOfLevel(4.5), yearOfLevel(6), yearOfLevel(null)], [8, 9, 10, 8]);
  const ev = (general, right, answers = 24) => ({ placed: true, answers, right, general });
  assert.equal(suggestYear(ev(5, 22), { chosen: 8 }), 9);
  assert.equal(suggestYear(ev(7, 24), { chosen: 8 }), 9, "one year above the year said at most");
  assert.equal(suggestYear(ev(5, 17), { chosen: 8 }), 8, "fewer than three in four right: no year above");
  assert.equal(suggestYear(ev(2, 24), { chosen: 9 }), 9, "never below the year said");
  assert.equal(suggestYear(ev(6.5, 24), {}), 10);
  assert.equal(suggestYear(ev(5, 24), { chosen: 8, cap: 8 }), 8, "the administrator's ceiling holds");
  assert.equal(suggestYear(null, { chosen: 9 }), 9);
  assert.equal(suggestYear(null, {}), null);
});

test("the year is offered only when the evidence supports a different one", () => {
  const first = ["nafnord", "lysingarord", "sagnord"];
  const strong = pupil(7);
  for (const id of first) sit(strong.S, strong.sess, id, "1111111111");
  const ev = evidenceOf(strong.S, first);
  assert.deepEqual([ev.placed, ev.answers, ev.right], [true, 30, 30]);
  assert.ok(ev.general >= YEAR_FROM[9]);
  assert.equal(yearOffer(strong.S, { skills: first, chosen: 8 }), 9);
  assert.equal(yearOffer(strong.S, { skills: first, chosen: 8, cap: 8 }), null, "nothing above the ceiling to offer");
  assert.equal(yearOffer(strong.S, { skills: first, chosen: 10 }), null);
  assert.ok([9, 10].includes(yearOffer(strong.S, { skills: first, chosen: null })), "no year said: the one that fits");

  const weak = pupil(7);
  for (const id of first) sit(weak.S, weak.sess, id, "0100100100");
  assert.equal(yearOffer(weak.S, { skills: first, chosen: 8 }), null);
  assert.equal(yearOffer(weak.S, { skills: first, chosen: 9 }), null, "never a lower year than the one said");

  const none = pupil(7);
  assert.equal(evidenceOf(none.S, first).placed, false);
  assert.equal(yearOffer(none.S, { skills: first, chosen: 8 }), null);
  sit(none.S, none.sess, "nafnord", "1".repeat(MIN_ANSWERS - 1));
  assert.equal(evidenceOf(none.S, first).placed, false, "too few answers say nothing");
});

test("a new pupil is one who has answered nothing", () => {
  assert.equal(isNewPupil(null), true);
  const S = blankState();
  assert.equal(isNewPupil(S), true);
  S.totalAnswers = 1;
  assert.equal(isNewPupil(S), false);
  const T = blankState();
  T.days = { "2026-12-01": { a: 2 } };
  assert.equal(isNewPupil(T), false);
  assert.ok(MAX > MIN);
});

test("the app reaches placement through four names; the rest are this module's inner steps", () => {
  const APP = new Set(["isNewPupil", "beginPlacing", "endPlacing", "yearOffer"]);
  const root = new URL("../../", import.meta.url);
  const walk = (dir) => readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}${e.name}/`) : /\.m?js$/.test(e.name) ? [`${dir}${e.name}`] : []);
  const past = [];
  for (const rel of [...walk("src/js/"), ...walk("server/").filter((f) => !f.startsWith("server/data/"))]) {
    if (rel === "src/js/core/placement.js") continue;
    const src = readFileSync(new URL(rel, root), "utf8");
    for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*placement\.js["']/g))
      for (const name of m[1].split(",").map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean))
        if (!APP.has(name)) past.push(`${rel}: ${name}`);
  }
  assert.deepEqual(past, []);
});
