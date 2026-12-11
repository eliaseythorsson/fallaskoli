import { test } from "node:test";
import assert from "node:assert/strict";
import { awardBadges, writeBadge } from "../../src/js/core/award.js";
import { checkBadges } from "../../src/js/core/badges.js";
import { blankState, newSession, badgeContext } from "../../src/js/core/state.js";

const clone = (x) => structuredClone(x);

test("a badge won is written into the cabinet, dated, and onto the session's record", () => {
  const S = blankState(), sess = newSession(S), run = { badges: [] };
  const won = awardBadges(S, sess, run, { when: "guide", guideDone: true }, "2026-12-11");
  const ids = won.map((b) => b.id);
  assert.ok(ids.length > 0, "finishing Námsleiðin wins its badge");
  for (const id of ids) {
    assert.deepEqual(S.badges[id], { n: 1, dates: ["2026-12-11"], first: "2026-12-11", last: "2026-12-11" });
  }
  assert.deepEqual(run.badges.map((b) => b.id), ids);
  assert.ok(S.periods && typeof S.periods === "object", "the period ledger is made when missing");
});

test("without a session in progress nothing is listed for a summary", () => {
  const S = blankState(), sess = newSession(S);
  const won = awardBadges(S, sess, null, { when: "guide", guideDone: true }, "2026-12-11");
  assert.ok(won.length > 0);
  assert.ok(won.every((b) => S.badges[b.id]));
});

test("the same as checking and writing by hand, for every moment that awards", () => {
  /* What the five callers did before there was one function: the context
     with `when` laid over it, checkBadges with the period ledger, a dated
     write each. Same state in, same badges and same state out. */
  for (const extra of [
    { when: "read", read: 1, readTotal: 40 },
    { when: "guide", guideDone: true },
    { when: "login" },
    { when: "duel", duel: { played: 1, won: 1, perfect: true, tie: false } },
    { when: "answer", correct: true, skill: "nafnord" },
  ]) {
    const S0 = blankState(), sess0 = newSession(S0);
    const S1 = clone(S0), sess1 = clone(sess0), run1 = { badges: [] };
    const S2 = clone(S0), sess2 = clone(sess0), run2 = { badges: [] };
    const won1 = awardBadges(S1, sess1, run1, extra, "2026-12-11");
    const by = checkBadges({ ...badgeContext(S2, sess2), ...extra }, S2.badges, sess2.badgeAwards, undefined, (S2.periods ||= {}));
    by.forEach((b) => writeBadge(S2, run2, b, "2026-12-11"));
    assert.deepEqual(won1.map((b) => b.id), by.map((b) => b.id), extra.when);
    assert.deepEqual(S1, S2, extra.when);
    assert.deepEqual(sess1.badgeAwards, sess2.badgeAwards, extra.when);
  }
});

test("a badge won again counts up, keeps its first date and the last eighty", () => {
  const S = blankState(), run = { badges: [{ id: "x" }] };
  for (let d = 1; d <= 90; d++) writeBadge(S, run, { id: "x" }, `2026-01-${String(d).padStart(2, "0")}`);
  assert.equal(S.badges.x.n, 90);
  assert.equal(S.badges.x.first, "2026-01-01");
  assert.equal(S.badges.x.dates.length, 80);
  assert.equal(run.badges.length, 1, "listed once on the session's record");
});
