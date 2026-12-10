/* The gradual introduction of a new pupil, core/intro.js.

   A new pupil meets one room at a time — nafnorð, then lýsingarorð, then
   sagnorð, then the rest — and a few kinds of question at a time; by
   INTRO_END finished sessions everything their year allows is open. A pupil
   with progress from before keeps everything. */

import test from "node:test";
import assert from "node:assert/strict";
import { blankState, migrate, effectivePolicy, fullPolicy } from "../../src/js/core/state.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { createPolicy, presetPolicy } from "../../src/js/core/policy.js";
import { startIntro, INTRO_STEPS, INTRO_END, INTRO_MIN, PLACEMENT_REACH, introGate, noteIntroSession, openAll,
  introNext, introNextLine, openedLine, typesOpenAt, introDone, introSlice } from "../../src/js/core/intro.js";
import { planToday } from "../../src/js/core/today.js";
import { placementTypes } from "../../src/js/core/placement.js";
import { TASKS } from "../../src/js/tasks/index.js";

const IDS = new Set(CATALOGUE.map((t) => t.id));
const skillOf = (id) => CATALOGUE.find((t) => t.id === id).skill;
const openSkills = (P) => [...new Set(CATALOGUE.filter((t) => P.type(t.id) && P.skill(t.skill)).map((t) => t.skill))];
/** A new pupil whose first run has begun. */
const pupil = () => { const S = blankState(); startIntro(S); return S; };
const finish = (S, k = 1) => { let o = null; for (let i = 0; i < k; i++) o = noteIntroSession(S, { i: 10 }); return o; };

test("every type a step names exists, no type is named twice, and the steps climb", () => {
  const seen = new Set();
  let at = -1;
  for (const s of INTRO_STEPS) {
    assert.ok(s.at > at, `step at ${s.at} after ${at}`);
    at = s.at;
    for (const t of s.types) {
      assert.ok(IDS.has(t), `${t} is not a question type`);
      assert.ok(!seen.has(t), `${t} is opened twice`);
      seen.add(t);
    }
  }
  assert.ok(at < INTRO_END);
  assert.ok(INTRO_END >= 15 && INTRO_END <= 20, "everything open within the first 15–20 sessions");
});

test("the rooms open in order: nafnorð, then lýsingarorð, then sagnorð", () => {
  const firstAt = (skill) => INTRO_STEPS.find((s) => s.types.some((t) => skillOf(t) === skill)).at;
  assert.equal(firstAt("nafnord"), 0);
  assert.ok(firstAt("nafnord") < firstAt("lysingarord"));
  assert.ok(firstAt("lysingarord") < firstAt("sagnord"));
  for (const id of ["fornofn", "fallstjorn", "greining", "ordaford", "lesskilningur", "stafsetning",
    "toluord", "obeygjanleg", "malbeiting", "frasogn"]) {
    assert.ok(firstAt(id) > firstAt("sagnord"), `${id} opens after sagnorð`);
  }
});

test("never more than one new room in a step, and never more than five new kinds", () => {
  let had = new Set();
  for (const s of INTRO_STEPS) {
    const rooms = new Set(s.types.map(skillOf).filter((k) => !had.has(k)));
    /* The year-10 rooms come with the last steps; a year-8 pupil never sees them. */
    const y8 = [...rooms].filter((k) => !["setningafraedi", "setningagerd"].includes(k));
    assert.ok(y8.length <= 1, `step ${s.at} opens ${[...rooms]}`);
    s.types.forEach((t) => had.add(skillOf(t)));
    const y8types = s.types.filter((t) => presetPolicy(8).types[t]);
    assert.ok(y8types.length <= 5, `step ${s.at} opens ${y8types.length} year-8 kinds`);
  }
});

test("a new pupil starts in Nafnorð with two kinds of question", () => {
  const S = pupil();
  assert.deepEqual(S.intro, { n: 0 });
  const P = effectivePolicy(S);
  assert.deepEqual(openSkills(P), ["nafnord"]);
  assert.deepEqual(CATALOGUE.filter((t) => P.type(t.id)).map((t) => t.id).sort(), ["fill", "no_val"]);
  assert.ok(!P.skill("sagnord"));
  /* The pupil's year and switches are untouched: the full policy still has them. */
  assert.ok(fullPolicy(S).skill("sagnord"));
});

test("each finished session counts; a short one and the placement round do not", () => {
  const S = pupil();
  assert.equal(noteIntroSession(S, { i: INTRO_MIN - 1 }), null);
  assert.equal(noteIntroSession(S, { i: 15, placement: {} }), null);
  assert.equal(S.intro.n, 0);
  assert.equal(noteIntroSession(S, { i: INTRO_MIN }).types[0], "tbl_no");
  assert.equal(S.intro.n, 1);
  const o = finish(S);                         // the second session: Lýsingarorð
  assert.deepEqual(o.rooms, ["lysingarord"]);
  assert.match(openedLine(o), /Ný stofa opnaðist: Lýsingarorð/);
  assert.deepEqual(openSkills(effectivePolicy(S)).sort(), ["lysingarord", "nafnord"]);
  finish(S, 2);
  assert.ok(openSkills(effectivePolicy(S)).includes("sagnord"), "sagnorð from the fifth session");
});

test("by INTRO_END everything the year allows is open, and stays open", () => {
  const S = pupil();
  const o = finish(S, INTRO_END);
  assert.ok(o.all);
  assert.equal(openedLine(o), "Nú er allt efnið opið!");
  assert.ok(introDone(S));
  const P = effectivePolicy(S), F = fullPolicy(S);
  for (const t of CATALOGUE) assert.equal(P.type(t.id), F.type(t.id), t.id);
  assert.equal(finish(S), null, "nothing more to open");
});

test("every year-8 kind is reachable, and the intro never opens what the year switches off", () => {
  const S = pupil();
  const year8 = presetPolicy(8);
  S.enabled = year8.skills; S.policy.types = year8.types;
  const seen = new Set();
  for (let n = 0; n < INTRO_END + 1; n++) {
    const P = effectivePolicy(S);
    for (const t of CATALOGUE) if (P.type(t.id)) {
      assert.notEqual(year8.types[t.id], false, `${t.id} is off in year 8`);
      seen.add(t.id);
    }
    finish(S);
  }
  for (const [t, on] of Object.entries(year8.types)) if (on && fullPolicy(S).type(t)) assert.ok(seen.has(t), `${t} never opens`);
});

test("a ceiling that leaves nothing open opens further steps instead of emptying the program", () => {
  const S = pupil();
  const only = { skills: Object.fromEntries(CATALOGUE.map((t) => [t.skill, t.skill === "stafsetning"])) };
  const P = introGate(createPolicy(only, null), S);
  assert.deepEqual(openSkills(P), ["stafsetning"]);
  assert.ok(!P.type("st_merki"), "only the step that opens Stafsetning, not the rest of it");
});

test("only a pupil whose first run began is gated; anybody else keeps everything", () => {
  const plain = blankState();
  assert.equal(plain.intro, null);
  assert.ok(introDone(plain));
  for (const t of CATALOGUE) assert.equal(effectivePolicy(plain).type(t.id), fullPolicy(plain).type(t.id), t.id);
  /* A saved copy from before this existed has no record, and gets none. */
  const old = blankState();
  delete old.intro;
  old.totalAnswers = 40;
  assert.equal(migrate(JSON.parse(JSON.stringify(old))).intro, null);
  /* A new pupil's saved copy keeps its count, and starting again changes nothing. */
  const fresh = pupil();
  finish(fresh, 3);
  startIntro(fresh);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(fresh))).intro, { n: 3 });
});

test("openAll opens everything at once", () => {
  const S = pupil();
  openAll(S);
  assert.ok(introDone(S));
  assert.equal(introNext(S, fullPolicy(S)), null);
});

test("merge: sessions on two devices both count; open on either is open", () => {
  assert.deepEqual(introSlice.merge({ n: 2 }, { n: 4 }, { n: 3 }), { n: 5 });
  assert.deepEqual(introSlice.merge({ n: 2 }, { n: 2, all: 1 }, { n: 3 }), { n: 3, all: 1 });
  assert.deepEqual(introSlice.merge(undefined, { n: 17 }, { n: 1 }), { n: 18, all: 1 });
  assert.deepEqual(introSlice.clean({ n: -4, all: true }), { n: 0 });
  assert.equal(introSlice.merge(null, null, null), null);
  assert.deepEqual(introSlice.merge(null, { n: 2 }, null), { n: 2 });
});

test("the picker's line names the next room and when it opens", () => {
  const S = pupil();
  assert.equal(introNextLine(introNext(S, fullPolicy(S))), "Næsta stofa, Lýsingarorð 🎨, opnast eftir 2 lotur.");
  finish(S);
  assert.equal(introNextLine(introNext(S, fullPolicy(S))), "Næsta stofa, Lýsingarorð 🎨, opnast eftir næstu lotu.");
  /* A room the year leaves out is not promised. */
  const T = pupil();
  T.enabled = { ...T.enabled, lysingarord: false };
  assert.match(introNextLine(introNext(T, fullPolicy(T))), /Sagnorð/);
});

test("Lota dagsins for a new pupil is all Nafnorð; three sessions later it has Lýsingarorð too", () => {
  const S = pupil();
  const plan = planToday(S, effectivePolicy(S), "2026-12-10");
  assert.equal(plan.n, 10);
  assert.ok(plan.slots.every((s) => s.kind !== "new" || s.skill === "nafnord"));
  finish(S, 3);
  const later = planToday(S, effectivePolicy(S), "2026-12-12");
  const skills = new Set(later.slots.filter((s) => s.kind === "new").map((s) => s.skill));
  assert.deepEqual([...skills].sort(), ["lysingarord", "nafnord"]);
});

test("the placement round asks the first three rooms only", () => {
  const S = pupil();
  const P = introGate(fullPolicy(S), S, { reach: PLACEMENT_REACH });
  assert.deepEqual(Object.keys(placementTypes(TASKS, P)).sort(), ["lysingarord", "nafnord", "sagnord"]);
  assert.ok(typesOpenAt(PLACEMENT_REACH).has("verbslot"));
});
