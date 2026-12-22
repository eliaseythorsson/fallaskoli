/* Námsleiðin: the record, where the pupil stands, and the gate
   (core/guide-record.js; spec #278 sections 5 and 7, ticket #280).

   These are the pure parts, without a question being built: the slice and
   its merge, standing worked out from ids when the year, the switches, the
   catalogue or the order change in mid-guide, the 14-day rule, "open
   everything", and the two questions the rest of the program asks. The gate
   over the real chooser is tests/core/guide-gate.test.js. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { blankState, migrate, fullPolicy, effectivePolicy } from "../../src/js/core/state.js";
import { mergeStates } from "../../src/js/core/merge.js";
import { cleanState } from "../../server/guard.mjs";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { setSkillLevel } from "../../src/js/core/difficulty.js";
import { DECLARATIONS, askable, stepId } from "../../src/js/core/guide.js";
import { LIMITS } from "../../src/js/core/guide-tuning.js";
import { guideSlice, cleanRecord, mergeRecords, guideOf, metTypes, featureOpen, startGuide, markSitting, markMet,
  markAssigned, markExplained, openEverything, notePractice, standing, guideGate, firstQuestions, freshRule,
  noteSession, lastPractice, declarationsFor, pathFor, newTodayLeft } from "../../src/js/core/guide-record.js";
import { planSitting } from "../../src/js/core/today.js";
import { TOPIC, newRun, runPolicy, withGuide, typesPolicy } from "../../src/js/core/run.js";
import { assignmentPolicy } from "../../src/js/core/assignment.js";
import { needsMet } from "../../src/js/core/guide-queue.js";
import { maxOf } from "../../src/js/core/mix.js";
import { dayPlus } from "../guide-sim.js";

const D0 = "2027-01-04";

/** A new pupil of a year, with or without a guide record. */
function pupil(year = 8, guide = true) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  if (guide) startGuide(S, D0);
  return S;
}
const at = (S, day = D0, d = DECLARATIONS) => standing(S, fullPolicy(S), day, d);

/** `k` guided sittings done, as the screens will do them: the moments shown,
    the practice played to the end. Returns the types met on the way. */
function walk(S, k, day = D0, d = DECLARATIONS) {
  const met = [];
  for (let i = 0; i < k; i++) {
    const st = at(S, day, d);
    if (!st.next) break;
    for (const m of [...st.owed, st.next.before, st.next.after]) if (m) markExplained(S, m, day, d);
    met.push(...markSitting(S, st.next.types, day));
  }
  return met;
}
const sorted = (x) => [...x].sort();
const answers = (P) => CATALOGUE.map((t) => (askable(P, t) ? 1 : 0)).join("") + SKILL_IDS.map((s) => (P.skill(s) ? 1 : 0)).join("");

/* ---------- no record ------------------------------------------------------------ */

test("no record: no guide, and nothing anywhere is held back", () => {
  const S = pupil(9, false);
  assert.equal(blankState().guide, null);
  assert.equal(migrate({}).guide, null);
  const P = fullPolicy(S);
  assert.equal(guideGate(P, S), P, "the very same policy object");
  assert.equal(answers(effectivePolicy(S)), answers(P));
  assert.equal(metTypes(S), null);
  for (const f of DECLARATIONS.features) assert.equal(featureOpen(S, f.id), true, f.id);
  const st = at(S);
  assert.deepEqual([st.exists, st.on, st.finished, st.next, st.today, st.away], [false, false, true, null, null, false]);
  /* A session is what it was: nothing put into it, nothing limited, nothing noted. */
  const opts = {};
  assert.equal(withGuide(S, TOPIC.MIXED, 10, opts, D0), opts);
  const run = newRun(S, TOPIC.MIXED, 10, null, { review: false }, null, () => [], 0);
  assert.equal(run.guide, null);
  assert.equal(freshRule(S, run), null);
  assert.equal(noteSession(S, { ...run, i: 10 }, D0), null);
  assert.equal(planSitting(S, P, D0), null);
  /* None of the writers makes a record. */
  markSitting(S, ["fill"], D0); markExplained(S, "xp", D0); openEverything(S, D0); notePractice(S, D0);
  assert.equal(S.guide, null);
});

/* ---------- the slice --------------------------------------------------------------- */

test("the record is cleaned: well-formed ids and days only, and an id this build does not know is kept", () => {
  assert.equal(cleanRecord(null), null);
  assert.equal(cleanRecord("on"), null);
  const r = cleanRecord({ on: true, from: "2027-01-04", last: "bull", open: 7, extra: 1,
    done: { "type:fill": { d: "2027-01-04", by: "sitting" }, "type:from_a_newer_build": { d: "2027-01-05", by: "today" },
      "sitting:3": { d: "2027-01-04", by: "sitting" }, "type:no_val": { d: "soon", by: "sitting" },
      "type:tbl_no": { d: "2027-01-04", by: "magic" }, "type:x y": { d: "2027-01-04", by: "sitting" } },
    told: { "feature:xp": "2027-01-04", "feature:": "2027-01-04", "xp": "2027-01-04", "feature:merki": 3 } });
  assert.deepEqual(r, { on: true, from: "2027-01-04", last: null, open: null,
    done: { "type:fill": { d: "2027-01-04", by: "sitting" }, "type:from_a_newer_build": { d: "2027-01-05", by: "today" } },
    told: { "feature:xp": "2027-01-04" } });
  /* The server holds days to its calendar. */
  const far = cleanRecord({ on: true, last: "2031-01-01", done: { "type:fill": { d: "2031-01-01", by: "sitting" } } }, "2027-01-05");
  assert.equal(far.last, "2027-01-05");
  assert.equal(far.done["type:fill"].d, "2027-01-05");
  /* …and through the server's whole check and a reload it is the same record. */
  const S = pupil(8);
  walk(S, 3);
  const kept = JSON.parse(JSON.stringify(S.guide));
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(S))).guide, kept);
  assert.deepEqual(cleanState(JSON.parse(JSON.stringify(S)), { today: new Date("2027-01-04T12:00:00Z") }).guide, kept);
});

test("merge is a union: met on either device is met, on the earlier day, by the stronger route", () => {
  const a = { on: true, from: "2027-01-05", last: "2027-01-06", open: null,
    done: { "type:fill": { d: "2027-01-05", by: "sitting" }, "type:st_y": { d: "2027-01-06", by: "assignment" } },
    told: { "feature:xp": "2027-01-06" } };
  const b = { on: true, from: "2027-01-04", last: "2027-01-08", open: "2027-01-08",
    done: { "type:fill": { d: "2027-01-04", by: "assignment" }, "type:no_val": { d: "2027-01-08", by: "today" } },
    told: { "feature:xp": "2027-01-05", "feature:merki": "2027-01-08" } };
  const want = { on: true, from: "2027-01-04", last: "2027-01-08", open: "2027-01-08",
    done: { "type:fill": { d: "2027-01-04", by: "sitting" }, "type:st_y": { d: "2027-01-06", by: "assignment" },
      "type:no_val": { d: "2027-01-08", by: "today" } },
    told: { "feature:xp": "2027-01-05", "feature:merki": "2027-01-08" } };
  assert.deepEqual(mergeRecords(a, b), want);
  assert.deepEqual(mergeRecords(b, a), want, "either way round");
  assert.deepEqual(guideSlice.merge({ on: true, done: {}, told: {} }, a, b), want, "whatever the base says");
  /* A device with no record does not take the other's away. */
  assert.deepEqual(mergeRecords(null, a), cleanRecord(a));
  assert.deepEqual(mergeRecords(a, null), cleanRecord(a));
  assert.equal(mergeRecords(null, null), null);
  assert.equal(mergeRecords(undefined, "x"), null);
});

test("two devices that play the same sitting have played it once (review M7)", () => {
  const base = pupil(8);
  walk(base, 4);
  const phone = JSON.parse(JSON.stringify(base)), laptop = JSON.parse(JSON.stringify(base));
  /* Neither has synced; both play sitting 5, and the laptop sitting 6 as well. */
  walk(phone, 1, dayPlus(D0, 1));
  walk(laptop, 2, dayPlus(D0, 2));
  const one = mergeStates(base, phone, laptop), other = mergeStates(base, laptop, phone);
  assert.deepEqual(one.guide, other.guide);
  assert.deepEqual(one.guide.done, { ...laptop.guide.done, ...phone.guide.done }, "the union, the phone's earlier day kept");
  assert.equal(at(one).n, 7, "four, the fifth once, the sixth");
  assert.equal(at(one).n, at(laptop).n);
  /* …and merging again changes nothing. */
  assert.deepEqual(mergeStates(base, one, laptop).guide, one.guide);
});

/* ---------- standing ------------------------------------------------------------------ */

test("a new pupil stands before sitting 1; every sitting done moves them one on, to the end", () => {
  const S = pupil(8);
  assert.deepEqual(S.guide, { on: true, from: D0, done: {}, told: {}, last: null, open: null });
  assert.equal(startGuide(S, D0), false, "a second start changes nothing");
  let st = at(S);
  const path = st.path;
  assert.deepEqual([st.on, st.n, st.m, st.finished], [true, 1, path.m, false]);
  assert.deepEqual(st.next.types, path.sittings[0].types);
  assert.deepEqual(st.owed, path.start, "the welcome is owed first");
  assert.equal(st.today, null, "no Ný tegund í dag before the guided part is over");
  for (let k = 1; k <= path.m; k++) {
    st = at(S);
    assert.equal(st.n, k);
    assert.equal(st.next.sitting, path.sittings[k - 1]);
    walk(S, 1);
  }
  st = at(S);
  assert.deepEqual([st.finished, st.next, st.n, st.m], [true, null, path.m, path.m]);
  assert.deepEqual(sorted(st.met), sorted(path.sittings.flatMap((s) => s.types)));
  assert.deepEqual(st.owed, []);
  /* Nothing is ever late (docs/adr/0009, review N7): no such list, and a
     day's group comes from behind a door or from the path's rest. */
  assert.ok(!("late" in st), "the standing has no list of late types");
  assert.ok(["door", "rest"].includes(st.today.from), st.today.from);
  assert.deepEqual(st.today.types, path.rest[0].types, "then the rest, a group at a time");
  assert.deepEqual(st.queue, path.rest.flatMap((g) => g.types));
  /* The skills open are those with a met type. */
  assert.deepEqual(sorted(st.skills), sorted(new Set([...path.sittings.map((s) => s.skill).filter(Boolean), "namsord"])));
});

test("the features: closed until their moment is explained, the welcome always open", () => {
  const S = pupil(8);
  assert.equal(featureOpen(S, "namsleidin"), true);
  for (const id of ["xp", "flipar", "lesefni", "merki", "lota_dagsins", "blandad", "lifandi_umferd"])
    assert.equal(featureOpen(S, id), false, id);
  assert.equal(featureOpen(S, "not-a-feature"), true, "what is not declared is nobody's to hold back");
  assert.equal(markExplained(S, "xp", D0), true);
  assert.equal(markExplained(S, "feature:xp", D0), false, "once");
  assert.equal(featureOpen(S, "xp"), true);
  /* Lesefni is explained with the tabs: one moment opens both. */
  markExplained(S, "feature:flipar", D0);
  assert.equal(featureOpen(S, "flipar") && featureOpen(S, "lesefni"), true);
  markExplained(S, "blandad", D0);
  assert.equal(featureOpen(S, "lota_dagsins"), true, "named by either feature of the moment");
  assert.deepEqual(sorted(at(S).features), sorted(["namsleidin", "xp", "flipar", "lesefni", "lota_dagsins", "blandad"]));
  /* A moment that was explained early (its event) is not owed at its place. */
  const st = at(S);
  assert.ok(!st.owed.includes("feature:xp"));
});

test("a moment whose sitting is behind the pupil and was never shown is owed, oldest first — once its needs are met", () => {
  const S = pupil(8);
  const path = at(S).path;
  /* Three sittings played, no moment ever shown. */
  for (let k = 0; k < 3; k++) markSitting(S, at(S).next.types, D0);
  let st = at(S);
  assert.equal(st.n, 4);
  const passed = [...path.start, ...path.sittings.slice(0, 3).flatMap((s) => [s.before, s.after]).filter(Boolean)];
  /* Owed: those passed, in their order — each only while its needs are met
     (core/guide-queue.js `needsMet`); the rest wait until they are. */
  assert.deepEqual(st.owed, passed.filter((m) => needsMet(st, m)));
  assert.ok(st.owed.length >= 1 && st.owed[0] === path.start[0]);
  const held = passed.filter((m) => !needsMet(st, m));
  assert.ok(held.length > 0, "some moment of the first sittings needs another explained first");
  /* Shown in order, each opens the way for what needed it, and all are owed in the end. */
  for (let k = 0; k < 10 && at(S).owed.length; k++) markExplained(S, at(S).owed[0], D0);
  st = at(S);
  assert.deepEqual(st.owed, []);
  for (const m of passed) assert.ok(S.guide.told[m], m);
});

/* ---------- done stays done ------------------------------------------------------------ */

test("a change of year in mid-guide: done stays done, and what year 10 puts behind the pupil is still taught in a sitting", () => {
  const S = pupil(8);
  const met = walk(S, 12);
  const before = at(S);
  S.allowed = sanitisePolicy(presetPolicy(10));
  const st = at(S);
  assert.notEqual(st.path, before.path);
  assert.deepEqual(sorted(st.met), sorted(met), "nothing forgotten");
  assert.ok(st.next, "year 10 has more to guide");
  assert.equal(st.next.types.filter((t) => met.includes(t)).length, 0, "nothing re-taught");
  assert.ok(st.next.types.length > 0);
  /* Everything of year 10 is still reached: next, later sittings, or the queue. */
  const ahead = st.path.sittings.filter((s) => s.n >= st.n).flatMap((s) => s.types);
  const reach = new Set([...st.met, ...ahead, ...st.queue, ...st.path.waiting.map((w) => w.type)]);
  for (const t of CATALOGUE) if (askable(fullPolicy(S), t) && t.weightInRun !== 0) assert.ok(reach.has(t.id), t.id);
  /* Nothing is late: every sitting before the next on the road is done,
     and every type of year 10's sittings comes in one of them. */
  const k = st.path.sittings.indexOf(st.next.sitting);
  assert.deepEqual(st.path.sittings.slice(0, k).flatMap((s) => s.types).filter((t) => !met.includes(t)), []);
  assert.equal(st.n, before.n, "and the pupil reads the number they did");
  /* And back to year 8: where they were. */
  S.allowed = sanitisePolicy(presetPolicy(8));
  assert.equal(at(S).n, before.n);
  assert.deepEqual(at(S).next.types, before.next.types);
});

test("a switch turned off and on in mid-guide (review I5): the pupil stays where they are", () => {
  const S = pupil(9);
  const met = walk(S, 6);
  const before = at(S);
  /* Lýsingarorð off: its sittings leave the path, the others close up. */
  S.enabled.lysingarord = false;
  let st = at(S);
  assert.notEqual(st.path, before.path);
  assert.equal(st.path.sittings.some((s) => s.skill === "lysingarord"), false);
  assert.deepEqual(st.next.types, before.next.types, "the same sitting is next");
  assert.deepEqual(sorted(st.met), sorted(met));
  /* One more sitting with the switch off, then on again. */
  const more = walk(S, 1);
  S.enabled.lysingarord = true;
  st = at(S);
  assert.equal(st.n, before.n + 1);
  assert.equal(st.next.types.some((t) => [...met, ...more].includes(t)), false);
  /* A single type switched off: it is simply not in the path. */
  S.policy.types[st.next.types[0]] = false;
  const without = at(S);
  assert.equal(without.path.typeAt[st.next.types[0]], undefined);
  assert.equal(without.next.types.some((t) => [...met, ...more].includes(t)), false);
});

test("a skill the pupil has not reached, switched off: never taught, never missed", () => {
  const S = pupil(8);
  walk(S, 3);
  S.enabled.fornofn = false;
  let n = 0;
  for (let st = at(S); st.next; st = at(S), n++) {
    assert.notEqual(st.next.sitting.skill, "fornofn");
    walk(S, 1);
  }
  assert.ok(n > 5);
  assert.equal([...at(S).met].some((t) => CATALOGUE.find((x) => x.id === t).skill === "fornofn"), false);
});

test("the catalogue and the order change in mid-guide: nothing is re-taught, nothing passed over, N goes on", () => {
  const S = pupil(8);
  const met = walk(S, 9);
  const before = at(S);
  /** Walk to the end of the guided part: every sitting a step, N one more each time, none skipped. */
  const lead = (S0, d) => {
    const taught = [];
    for (let k = 0, st = at(S0, D0, d); st.next && k < 60; k++, st = at(S0, D0, d)) {
      const ahead = st.path.sittings.filter((x) => x.types.some((t) => !st.met.has(t)));
      assert.equal(st.next.sitting, ahead[0], "the next sitting is the first with a type not met");
      assert.equal(st.n, st.m - ahead.length + 1, "N is the sittings done and one");
      taught.push(...walk(S0, 1, D0, d));
      assert.equal(at(S0, D0, d).n, Math.min(st.n + 1, st.m), "one sitting, one step");
      assert.equal(at(S0, D0, d).m, st.m, "M stays");
    }
    assert.equal(at(S0, D0, d).finished, true);
    assert.equal(new Set(taught).size, taught.length, "nothing twice");
    assert.equal(taught.some((t) => met.includes(t)), false, "nothing re-taught");
    return taught;
  };

  /* 1. A new question type, ranked first in Nafnorð — long behind the pupil.
        It has a guided sitting, so it is taught in one, next: nothing is late. */
  const fill = CATALOGUE.find((t) => t.id === "fill");
  const d1 = { ...DECLARATIONS, catalogue: [...CATALOGUE, { ...fill, id: "ny_tegund" }],
    order: DECLARATIONS.order.map((o) => (o.skill === "nafnord" ? { ...o, types: ["ny_tegund", ...o.types] } : o)) };
  let st = at(S, D0, d1);
  assert.equal(st.path.typeAt.ny_tegund.where, "sitting");
  assert.deepEqual(st.next.types, ["ny_tegund"], "its sitting comes next");
  assert.equal(st.queue.includes("ny_tegund"), false);
  assert.deepEqual(sorted(st.met), sorted(met));
  const S1 = JSON.parse(JSON.stringify(S));
  assert.equal(lead(S1, d1)[0], "ny_tegund");
  assert.equal(S1.guide.done["type:ny_tegund"].by, "sitting");

  /* 2. The order of the skills turned round behind the pupil, and two types of
        a skill swapped: sittings pair differently, the ids are the same. */
  const order = DECLARATIONS.order.slice();
  [order[1], order[2]] = [order[2], order[1]];
  order[0] = { ...order[0], types: [...order[0].types].reverse() };
  const d2 = { ...DECLARATIONS, order };
  st = at(S, D0, d2);
  assert.deepEqual(sorted(st.met), sorted(met));
  assert.equal(st.next.types.some((t) => met.includes(t)), false, "nothing re-taught");
  const S2 = JSON.parse(JSON.stringify(S));
  const taught = lead(S2, d2);
  /* Every type of every sitting is met in a sitting or was met before. */
  for (const t of st.path.sittings.flatMap((x) => x.types)) assert.ok(met.includes(t) || taught.includes(t), t);

  /* 3. A type the pupil has met leaves the catalogue: the record keeps its id,
        the path goes on without it. */
  const d3 = { ...DECLARATIONS, catalogue: CATALOGUE.filter((t) => t.id !== "no_val"),
    order: DECLARATIONS.order.map((o) => ({ ...o, types: o.types.filter((t) => t !== "no_val") })) };
  st = at(S, D0, d3);
  assert.ok(st.met.has("no_val"));
  /* Nafnorð's guided types are now others: the one that has come into them
     is taught next, in a sitting, rather than after the whole guide. */
  assert.deepEqual(st.next.types, ["no_beyging"]);

  /* 4. A flokkur the pupil did moves far down the order: it does not carry
        them past anything between. */
  const d4 = { ...DECLARATIONS, order: [...DECLARATIONS.order.filter((o) => o.skill !== "lysingarord"),
    DECLARATIONS.order.find((o) => o.skill === "lysingarord")] };
  st = at(S, D0, d4);
  assert.equal(st.next.types.some((t) => met.includes(t)), false);
  const k = st.path.sittings.indexOf(st.next.sitting);
  assert.deepEqual(st.path.sittings.slice(0, k).filter((x) => x.types.some((t) => !met.includes(t))), [], "nothing passed over");
  assert.equal(st.n, before.n, "and the pupil reads the same number");
  lead(JSON.parse(JSON.stringify(S)), d4);
});

/* ---------- the ways a type is met ------------------------------------------------------ */

test("an assignment: asked under its own policy, and what it asked is met — a sitting it meets whole is done", () => {
  const S = pupil(8);
  walk(S, 3);
  const before = at(S);
  /* The assignment's policy is not the gate's: a skill the pupil has not reached can be asked. */
  const A = assignmentPolicy(S, { kind: "skill", id: "stafsetning" });
  assert.equal(A.type("st_y") && A.skill("stafsetning"), true);
  assert.equal(effectivePolicy(S).type("st_y"), false);
  const run = { ...newRun(S, TOPIC.ASSIGNED, 10, null, { review: false, assignment: { id: "a1", target: { kind: "skill", id: "stafsetning" }, scope: {} } },
    null, () => [], 0), i: 3, items: [{ type: "st_y" }, { type: "st_nn" }, { type: "st_y" }] };
  assert.equal(runPolicy(S, run).type("st_y"), true);
  assert.equal(freshRule(S, run), null, "and nothing in it is limited");
  /* Left after three questions: what was asked is met all the same. */
  const noted = noteSession(S, run, D0, { early: true });
  assert.deepEqual(noted, { kind: "assignment", away: false, met: ["st_y", "st_nn"], missed: [] });
  assert.deepEqual(S.guide.done["type:st_y"], { d: D0, by: "assignment" });
  /* The sitting that would have taught them has nothing new left: it is
     done, behind the pupil. N counts it; M stays; the next sitting is the same. */
  const st = at(S);
  const home = st.path.sittings.find((s) => s.types.includes("st_y"));
  assert.deepEqual(home.types, ["st_y", "st_nn"]);
  assert.ok(home.n < st.n, "it stands among those done");
  assert.deepEqual([st.n, st.m], [before.n + 1, before.m]);
  assert.deepEqual(st.next.types, before.next.types);
  assert.equal(effectivePolicy(S).type("st_y") && effectivePolicy(S).skill("stafsetning"), true, "free practice has them now");
  /* On to the end: the sitting never comes, each sitting played is one step, the last is M of M. */
  for (let k = 0; k < 40 && at(S).next; k++) {
    const a = at(S);
    assert.notEqual(a.next.sitting.id, home.id);
    walk(S, 1);
    if (at(S).next) assert.equal(at(S).n, a.n + 1);
    else assert.equal(a.n, a.m, "the last sitting is M of M");
  }
  /* A type met both ways was met in a sitting. */
  markSitting(S, ["st_y"], dayPlus(D0, 3));
  assert.deepEqual(S.guide.done["type:st_y"], { d: D0, by: "sitting" });
});

test("a sitting half met through an assignment teaches only the other half", () => {
  const S = pupil(8);
  /* On to the first sitting with more than one new type. */
  for (let k = 0; k < 20 && at(S).next.types.length < 2; k++) walk(S, 1);
  const st0 = at(S);
  assert.ok(st0.next.types.length >= 2);
  markAssigned(S, [st0.next.types[0]], D0);
  const st = at(S);
  assert.deepEqual([st.n, st.m], [st0.n, st0.m]);
  assert.deepEqual(st.next.types, st0.next.types.slice(1));
  const plan = planSitting(S, fullPolicy(S), D0);
  assert.deepEqual(plan.guide.types, st0.next.types.slice(1));
});

test("Ný tegund í dag: a door type whose þyngd is reached comes first; one group a session, none a day (owner's D4)", () => {
  const S = pupil(8);
  walk(S, 40);
  let st = at(S);
  assert.equal(st.finished, true);
  assert.deepEqual(st.path.waiting.map((w) => [w.type, w.skill, w.thyngd]), [["fr_tengiord", "frasogn", 3], ["fr_innra", "frasogn", 3]]);
  assert.equal(st.today.from, "rest");
  assert.equal(st.queue.includes("fr_tengiord"), false, "shut: the pupil's þyngd in Frásögn is below 3");
  setSkillLevel(S, "frasogn", 3, { now: 0 });
  st = at(S);
  assert.deepEqual(st.today, { types: ["fr_tengiord", "fr_innra"], steps: ["type:fr_tengiord", "type:fr_innra"], skill: "frasogn", from: "door" });
  assert.deepEqual(st.queue.slice(0, 2), ["fr_tengiord", "fr_innra"]);
  /* One group a SESSION, with no limit a day (the owner, 11 Dec): once a
     type has been met as Ný tegund í dag, the next session — the same day —
     brings what remains of the group, never topped up from the next one. */
  markMet(S, ["fr_tengiord"], "today", D0);
  st = at(S);
  assert.deepEqual([st.today.types, st.today.from], [["fr_innra"], "door"], "what remains of the group, the same day");
  markMet(S, ["fr_innra"], "today", D0);
  st = at(S);
  assert.ok(st.today, "the same day, the next group is due");
  assert.equal(st.today.from, "rest");
  assert.ok(st.today.types.length <= LIMITS.newTypesPerSitting);
  assert.deepEqual(at(S, null).today, st.today, "the group does not depend on the day");
  markMet(S, st.today.types, "today", D0);
  assert.notDeepEqual(at(S).today && at(S).today.types, st.today.types, "and the one after it, still the same day");
  /* A session that can carry the day's types gets them; one that cannot does not. */
  const day = dayPlus(D0, 2), due = at(S, day).today;
  const mixed = withGuide(S, TOPIC.MIXED, 10, {}, day);
  assert.deepEqual(mixed.guide, { kind: "today", types: due.types, first: firstQuestions(due.types, 10), skill: due.skill });
  assert.ok(withGuide(S, TOPIC.TODAY, 10, {}, day).guide);
  assert.ok(withGuide(S, due.skill, 10, {}, day).guide);
  const other = SKILL_IDS.find((s) => s !== due.skill);
  assert.equal(withGuide(S, other, 10, {}, day).guide, undefined);
  assert.equal(withGuide(S, TOPIC.MINE, 10, {}, day).guide, undefined);
  assert.equal(withGuide(S, TOPIC.MIXED, 10, { types: ["fill"] }, day).guide, undefined, "not a Lesefni page's five");
  assert.equal(withGuide(S, TOPIC.ASSIGNED, 10, { assignment: {} }, day).guide, undefined);
  /* Played far enough, they are met; left before that, they are not. */
  const run = (i) => ({ ...newRun(S, TOPIC.MIXED, 10, null, { review: false, ...mixed }, null, () => [], 0), i,
    items: due.types.map((type) => ({ type })) });
  assert.deepEqual(noteSession(S, run(LIMITS.answersToCount - 1), day, { early: true }).met, []);
  assert.deepEqual(noteSession(S, run(LIMITS.answersToCount), day, { early: true }).met, due.types);
  assert.equal(S.guide.done[stepId(due.types[0])].by, "today");
  /* To the end of the queue, all on one day: everything the year allows is met, and the gate has nothing left to hold. */
  for (let k = 0; k < 200 && at(S, day).today; k++) markMet(S, at(S, day).today.types, "today", day);
  assert.deepEqual(at(S, dayPlus(D0, 300)).queue, []);
  assert.equal(answers(effectivePolicy(S)), answers(fullPolicy(S)));
});

/* ---------- the 14-day rule -------------------------------------------------------------- */

test("the 14-day rule counts from ANY practice, not from the last sitting (review I8)", () => {
  const S = pupil(8);
  walk(S, 5);
  notePractice(S, D0);
  const day = (k) => dayPlus(D0, k);
  assert.equal(at(S, day(LIMITS.daysAway - 1)).away, false);
  assert.equal(at(S, day(LIMITS.daysAway)).away, true);
  assert.equal(at(S, day(40)).away, true);
  assert.equal(at(S, null).away, false, "nobody is away without a day");

  /* Lota dagsins every few days, never a sitting: not away. */
  const busy = JSON.parse(JSON.stringify(S));
  for (const k of [4, 8, 12, 16, 20]) busy.days[day(k)] = { a: 10, c: 8, xp: 80, ms: 0, nw: 0, sk: {}, g: 10, lg: 1, wg: 4 };
  assert.equal(lastPractice(busy, day(22)), day(20));
  assert.equal(at(busy, day(22)).away, false);
  assert.equal(at(busy, day(20 + LIMITS.daysAway)).away, true, "LIMITS.daysAway after the last of them");
  /* `S.lastActive` is written at the one place every answer passes
     (core/state.js `record`): the day of a duel, a drill, a live round, anything. */
  const duel = JSON.parse(JSON.stringify(S));
  duel.lastActive = day(15);
  assert.equal(at(duel, day(20)).away, false);
  assert.equal(at(duel, day(15 + LIMITS.daysAway)).away, true);

  /* One answer on an earlier day is practice of a kind (review M14: the
     comment on LIMITS.answersToCount says so now). */
  const one = JSON.parse(JSON.stringify(S));
  one.days[day(10)] = { a: 1, c: 0, xp: 0, ms: 0, nw: 0, sk: {}, g: 10, lg: 1, wg: 4 };
  assert.ok(LIMITS.answersToCount > 1);
  assert.equal(at(one, day(10 + LIMITS.daysAway - 1)).away, false);
  assert.equal(at(one, day(10 + LIMITS.daysAway)).away, true);
  /* A day the program was only opened on is not practice. */
  const idle = JSON.parse(JSON.stringify(S));
  idle.days[day(10)] = { a: 0, c: 0, xp: 0, ms: 0, nw: 0, sk: {}, g: 10, lg: 1, wg: 4 };
  assert.equal(at(idle, day(20)).away, true);

  /* Back after three weeks: a question or two today does not end it … */
  const back = JSON.parse(JSON.stringify(S));
  const today = day(21);
  back.days[today] = { a: 2, c: 2, xp: 10, ms: 0, nw: 0, sk: {}, g: 10, lg: 1, wg: 4 };
  back.lastActive = today;
  assert.equal(at(back, today).away, true);
  /* … the sitting has nothing new, and playing it to the end is not a step … */
  const before = at(back, today);
  const plan = planSitting(back, fullPolicy(back), today);
  assert.deepEqual([plan.guide.away, plan.guide.types, plan.guide.first], [true, [], []]);
  assert.equal(plan.n, LIMITS.questionsPerSitting);
  const run = { ...newRun(back, TOPIC.GUIDE, plan.n, null, { guide: plan.guide }, plan, () => [], 0), i: plan.n, items: [{ type: "fill" }] };
  assert.equal(runPolicy(back, run).type(before.next.types[0]), false, "the gate lets nothing new into it");
  assert.deepEqual(noteSession(back, run, today), { kind: "sitting", away: true, met: [], missed: [] });
  assert.equal(at(back, today).n, before.n);
  /* … but it was practice: the next sitting, the same day, is a real one. */
  assert.equal(at(back, today).away, false);
  const real = planSitting(back, fullPolicy(back), today);
  assert.deepEqual(real.guide.types, before.next.types);
  assert.equal(real.guide.away, false);
});

/* ---------- open everything ---------------------------------------------------------------- */

test("open everything: types, features and limits at once — and a teacher can put the pupil back", () => {
  const S = pupil(9);
  const met = walk(S, 4);
  assert.equal(effectivePolicy(S).type("st_y"), false);
  assert.equal(openEverything(S, dayPlus(D0, 2)), true);
  assert.equal(S.guide.open, dayPlus(D0, 2));
  const v = guideOf(S);
  assert.deepEqual([v.exists, v.on, v.opened], [true, false, true]);
  assert.equal(answers(effectivePolicy(S)), answers(fullPolicy(S)), "every type the year allows");
  assert.equal(metTypes(S), null);
  for (const f of DECLARATIONS.features) assert.equal(featureOpen(S, f.id), true, f.id);
  const st = at(S);
  assert.deepEqual([st.on, st.opened, st.finished, st.next, st.today], [false, true, true, null, null]);
  const run = newRun(S, TOPIC.MIXED, 10, null, { review: false }, null, () => [], 0);
  assert.equal(freshRule(S, run), null, "no limit on what is new");
  assert.equal(withGuide(S, TOPIC.MIXED, 10, {}, D0).guide, undefined);
  assert.equal(planSitting(S, fullPolicy(S), D0), null);
  assert.deepEqual(sorted(guideOf(S).met), sorted(met), "the record is kept");

  /* The ceiling carries what a teacher or guardian decided. */
  assert.deepEqual(sanitisePolicy({ guide: { back: "2027-01-07", front: ["fornofn", "bull", "fornofn"], more: 1 } }).guide,
    { back: "2027-01-07", front: ["fornofn"] });
  assert.equal("guide" in sanitisePolicy({ guide: { back: "soon", front: [] } }), false);
  assert.equal("guide" in sanitisePolicy({ skills: {} }), false);
  /* Put back — whatever the day of the pupil's own opening, even one after
     the way back: it holds until an adult lifts it (the owner's D6). */
  S.allowed = sanitisePolicy({ ...S.allowed, guide: { back: dayPlus(D0, 1) } });
  assert.equal(guideOf(S).on, true);
  /* On the guide again, where they were. */
  S.allowed = sanitisePolicy({ ...S.allowed, guide: { back: dayPlus(D0, 2) } });
  assert.equal(guideOf(S).on, true);
  assert.equal(at(S).n, 5);
  assert.deepEqual(sorted(at(S).met), sorted(met), "done steps stay done");
  assert.equal(effectivePolicy(S).type("st_y"), false);
  /* And the ceiling survives a reload. */
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(S))).allowed.guide, { back: dayPlus(D0, 2) });
});

test("a skill a teacher moved to the front is the next sitting, and the rest closes up", () => {
  const S = pupil(8);
  const met = walk(S, 5);
  const before = at(S);
  S.allowed = sanitisePolicy({ ...S.allowed, guide: { front: ["stafsetning"] } });
  assert.deepEqual(declarationsFor(["stafsetning"]).order[0].skill, "stafsetning");
  assert.equal(declarationsFor([]), DECLARATIONS);
  let st = at(S);
  assert.equal(st.next.sitting.skill, "stafsetning");
  assert.equal(st.next.types.some((t) => met.includes(t)), false);
  /* Its sittings, then on from where the pupil was; nothing twice. */
  const taught = [];
  for (let k = 0; k < 60 && (st = at(S)).next; k++) {
    if (st.next.sitting.skill !== "stafsetning" && !taught.some((x) => x.skill !== "stafsetning"))
      assert.deepEqual(st.next.types, before.next.types.filter((t) => !at(S).met.has(t)));
    taught.push({ skill: st.next.sitting.skill, types: st.next.types });
    walk(S, 1);
  }
  const all = taught.flatMap((x) => x.types);
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.some((t) => met.includes(t)), false);
  assert.equal(taught[0].skill, "stafsetning");
  assert.equal(at(S).finished, true);
});

/* ---------- the gate ------------------------------------------------------------------------ */

test("the gate: met types only, the skills they belong to, and a session's own new types", () => {
  const S = pupil(8);
  const full = fullPolicy(S);
  const met = walk(S, 4);
  const st = at(S);
  const P = effectivePolicy(S);
  for (const t of CATALOGUE)
    assert.equal(askable(P, t), met.includes(t.id) && askable(full, t), t.id);
  assert.deepEqual(SKILL_IDS.filter((s) => P.skill(s)), SKILL_IDS.filter((s) => st.skills.has(s)));
  assert.deepEqual(SKILL_IDS.filter((s) => P.skill(s)), ["nafnord", "lysingarord", "namsord"],
    "the skills with a met type — and Námsorð, which has no type to wait for");
  assert.equal(P.level(1), full.level(1), "nothing else of the policy is touched");
  /* The sitting's own session asks its new types too — and theirs is the only skill it adds. */
  const plan = planSitting(S, full, D0);
  const run = newRun(S, TOPIC.GUIDE, plan.n, null, { guide: plan.guide }, plan, () => [], 0);
  const during = runPolicy(S, run);
  for (const t of CATALOGUE) assert.equal(askable(during, t), [...met, ...st.next.types].includes(t.id), t.id);
  assert.equal(during.skill(st.next.sitting.skill), true);
  /* Asked for by name ("Æfa þetta", a node of the Færnikort): still only what is met. */
  const byName = typesPolicy(S, { skills: ["nafnord", "stafsetning"], types: ["fill", "st_y"] });
  assert.deepEqual([byName.type("fill"), byName.type("st_y")], [true, false]);
  /* The pupil's own switches narrow it as before. */
  S.policy.types.fill = false;
  assert.equal(effectivePolicy(S).type("fill"), false);
  /* The path is the same object while the policy answers the same. */
  assert.equal(pathFor(S, fullPolicy(S)), pathFor(S, fullPolicy(S)));
});

test("the gate is never empty: before the first sitting its types, after that the next flokkur but no unmet type (review M8)", () => {
  const S = pupil(8);
  let P = effectivePolicy(S);
  assert.deepEqual(CATALOGUE.filter((t) => askable(P, t)).map((t) => t.id), ["fill"], "before the first sitting: its type");
  walk(S, 3);
  const before = at(S);
  /* Every skill met so far switched off. */
  S.enabled.nafnord = false;
  const st = at(S);
  /* The label goes on from where it was: the sittings done are done. */
  assert.equal(st.n, before.n, `Kynningaráfangi ${st.n} af ${st.m}, not Kynningaráfangi 1`);
  assert.equal(st.gone, 3);
  assert.ok(st.m >= st.n);
  /* Free practice has the next sitting's flokkur — so the home screen keeps
     its sitting — and nothing in it to ask: no type the pupil has not met. */
  P = effectivePolicy(S);
  assert.deepEqual(CATALOGUE.filter((t) => askable(P, t)).map((t) => t.id), []);
  assert.equal(P.skill(st.next.sitting.skill), true);
  /* The sitting itself asks its types. */
  const plan = planSitting(S, fullPolicy(S), D0);
  assert.deepEqual(plan.guide.types, st.next.types);
  assert.equal(guideGate(fullPolicy(S), S, { also: plan.guide.types }).type(st.next.types[0]), true);
  /* Played: on by one. */
  const played = walk(S, 1);
  assert.equal(at(S).n, before.n + 1);
  /* Nafnorð back on: counted again on the path as it now is. The sitting
     just played was the first of Lýsingarorð's on the path without Nafnorð
     (one type); on the whole path it is half of one, which comes next with
     its other half: N is recounted, never below where the pupil stood. */
  S.enabled.nafnord = true;
  const back = at(S);
  assert.equal(back.gone, 0);
  assert.ok(back.n >= before.n);
  assert.ok(back.next.sitting.types.includes(played[0]) || back.next.types.every((t) => !played.includes(t)));
  assert.equal(back.next.types.some((t) => played.includes(t)), false, "nothing re-taught");
});

test("the free-text meaning question is never met: it follows its skill", () => {
  const S = pupil(8);
  walk(S, 3);
  assert.equal(effectivePolicy(S).type("meaning"), false);
  const st = at(S);
  const home = st.path.sittings.find((s) => s.skill === "ordaford");
  walk(S, home.n - st.n + 1);
  assert.equal(effectivePolicy(S).type("meaning"), true);
  assert.equal(at(S).met.has("meaning"), false);
});

/* ---------- the sitting, planned --------------------------------------------------------------- */

test("a sitting is planned: its new types first and in a row, the rest from what is met", () => {
  const S = pupil(8);
  const N = LIMITS.questionsPerSitting, alone = Math.min(LIMITS.askNewAlone, maxOf("fill", N)),
    each = Math.min(LIMITS.askNewEach, maxOf("fill", N));
  assert.deepEqual(firstQuestions(["fill"], N), Array(alone).fill("fill"));
  assert.deepEqual(firstQuestions(["fill", "verb"], N), [...Array(each).fill("fill"), ...Array(each).fill("verb")]);
  assert.deepEqual(firstQuestions(["tbl_no"], N), Array(Math.min(LIMITS.askNewAlone, maxOf("tbl_no", N))).fill("tbl_no"),
    "a table, no more than the mix rule lets it have");
  assert.deepEqual(firstQuestions([], N), []);
  /* Sitting 1. */
  let plan = planSitting(S, fullPolicy(S), D0);
  const one = at(S).next;
  assert.deepEqual(plan.guide, { kind: "sitting", types: one.types, first: firstQuestions(one.types, N), away: false,
    id: one.sitting.id, n: 1, m: at(S).m, skill: "nafnord",
    /* #282: the flokkur's first sitting places it; no Lesefni page is offered before Lesefni is explained;
       the moment after is the path's. */
    place: "nafnord", read: null, after: one.after });
  assert.equal(plan.n, N);
  assert.equal(plan.slots.length, plan.n - plan.guide.first.length);
  /* A later one, with two types or more and reviews due: the reviews are in the plan, after the new types. */
  for (let k = 0; k < 20 && at(S).next.types.length < 2; k++) walk(S, 1);
  S.review.items.push({ k: "f:mynd|ÞGFETgr|hestur|kk", t: "fill", sk: "nafnord", p: null, c: "ÞGFETgr", w: "hestur|kk",
    i: null, s: 1, due: D0, add: "2027-01-02", last: "2027-01-03", l: 1, ok: 0 });
  S.review.items.push({ k: "c:st_y|x", t: "st_y", sk: "stafsetning", p: null, c: "x", w: null,
    i: null, s: 1, due: D0, add: "2027-01-02", last: "2027-01-03", l: 1, ok: 0 });
  plan = planSitting(S, fullPolicy(S), D0);
  const st = at(S);
  assert.deepEqual(plan.guide.types, st.next.types);
  assert.deepEqual(plan.guide.first, firstQuestions(st.next.types, N));
  assert.ok(!plan.reviews.includes("c:st_y|x"), "a review of a type not met is not in it");
  /* (With the questions the new types leave over: LIMITS decide how many.) */
  if (plan.slots.length >= 2) assert.deepEqual(plan.reviews, ["f:mynd|ÞGFETgr|hestur|kk"], "the review that is due is");
  assert.equal(plan.guide.first.length + plan.slots.length, plan.n);
  const run = newRun(S, TOPIC.GUIDE, plan.n, null, { guide: plan.guide }, plan, () => { throw new Error("no opening"); }, 0);
  assert.deepEqual([run.n, run.topic, run.endless, run.review], [N, "leid", false, plan.reviews]);
  assert.notEqual(run.guide.first, plan.guide.first, "the record has its own copy");
  /* Only played to the end does it count; a poor result counts all the same. */
  const played = (i, o) => noteSession(S, { ...run, i, c: 0, items: st.next.types.map((type) => ({ type })) }, D0, o);
  assert.deepEqual(played(N - 1, { early: true }).met, []);
  assert.equal(at(S).n, st.n);
  assert.deepEqual(played(N), { kind: "sitting", away: false, met: st.next.types, missed: [] });
  assert.equal(at(S).n, st.n + 1);
  assert.equal(S.guide.last, D0);
  /* No sitting once the guided part is over. */
  walk(S, 40);
  assert.equal(planSitting(S, fullPolicy(S), D0), null);
});

test("the line over a session of Ný tegund í dag names the type its question is introducing, also when it is the only one", () => {
  const S = pupil(10);
  walk(S, 40);
  const today = (types) => ({ ...newRun(S, TOPIC.MIXED, 10, null, { review: false }, null, () => [], 0),
    guide: { kind: "today", types, first: types.slice(), skill: "nafnord" } });
  /* As tasks/session.js does: each question noted on a copy of the record. */
  const show = (run, typeId) => {
    const r = { ...run };
    freshRule(S, r).note({ typeId }, r);
    S.seenTypes = { ...(S.seenTypes || {}), [typeId]: D0 };        // ui/render.js marks it as it draws it
    return r;
  };
  /* ONE new type (year 10's first, no_beyging): said over its first question;
     not over a question of a met type after it. */
  let r = show(today(["no_beyging"]), "no_beyging");
  assert.deepEqual(newTodayLeft(r), ["no_beyging"], "the only new type is named over its own first question");
  r = show(r, "fill");
  assert.deepEqual(newTodayLeft(r), [], "…and not after it has been introduced");
  /* Two: both over the first's question, then only the second over its own. */
  delete S.seenTypes.tbl_fn; delete S.seenTypes.fn_flokkar;
  r = show(today(["tbl_fn", "fn_flokkar"]), "tbl_fn");
  assert.deepEqual(newTodayLeft(r), ["tbl_fn", "fn_flokkar"], "never only the type that is NOT on the screen");
  r = show(r, "fn_flokkar");
  assert.deepEqual(newTodayLeft(r), ["fn_flokkar"]);
  r = show(r, "tbl_fn");
  assert.deepEqual(newTodayLeft(r), [], "a type asked again is not new again");
  /* Only a session carrying Ný tegund í dag has the line. */
  assert.deepEqual(newTodayLeft({ ...r, guide: { ...r.guide, kind: "sitting" } }), []);
  assert.deepEqual(newTodayLeft(null), []);
});
