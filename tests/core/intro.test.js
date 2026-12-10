/* Námsleiðin, core/intro.js: how a new pupil is led into the program.

   Twenty path sessions, "Lota 1 af 20" to "Lota 20 af 20": one category
   ("stofa") at a time — nafnorð, lýsingarorð, sagnorð, then the others —
   one or two new kinds of question per session, the features one at a
   time, Kynning 2 after session 10 and Kynning 3 (the words) after 20;
   then the rest of the types two per session. Only the path's own session
   moves it on; free practice is only in what it has opened. */

import test from "node:test";
import assert from "node:assert/strict";
import { blankState, migrate, effectivePolicy, fullPolicy } from "../../src/js/core/state.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { createPolicy, presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import {
  STEPS, PATH_LEN, PATH_SIZE, FEATURES, MODULES, AWAY_DAYS, PLACEMENT_REACH, TRICKLE_PER,
  startIntro, introOf, introDone, pathOf, trickleOf, pathState, openTypes, feature, introGate, rooms,
  noteIntroSession, moduleDue, noteModule, openAll, openedLine, nextLine, wordsPaused, introSlice,
} from "../../src/js/core/intro.js";
import { planPath } from "../../src/js/core/today.js";
import { runPolicy, typesPolicy } from "../../src/js/core/run.js";
import { placementTypes } from "../../src/js/core/placement.js";
import { TASKS } from "../../src/js/tasks/index.js";

const IDS = new Set(CATALOGUE.map((t) => t.id));
const skillOf = (id) => CATALOGUE.find((t) => t.id === id).skill;
const DAY = "2026-12-10";
const dayPlus = (k) => new Date(Date.UTC(2026, 11, 10 + k)).toISOString().slice(0, 10);

/** A new pupil of year `y` whose first run has begun. */
function pupil(y = 8) {
  const S = blankState();
  const p = presetPolicy(y);
  S.enabled = { ...S.enabled, ...p.skills };
  S.policy = { ...S.policy, types: p.types };
  startIntro(S);
  return S;
}
/** `k` path sessions played to the end, a day apart. */
function walk(S, k, from = 0) {
  let o = null;
  for (let i = 0; i < k; i++) {
    const st = pathState(S, fullPolicy(S), dayPlus(from + i));
    o = noteIntroSession(S, fullPolicy(S), { i: PATH_SIZE, n: PATH_SIZE, path: { step: st.next, away: st.away } }, dayPlus(from + i));
  }
  return o;
}
const openSkills = (S) => Object.entries(rooms(S, fullPolicy(S))).filter(([, r]) => r.open).map(([id]) => id);

test("STEPS: real types, none twice, one or two per step", () => {
  const seen = new Set();
  for (const step of STEPS) {
    assert.ok(step.length >= 1 && step.length <= 2, `${step} has ${step.length} types`);
    for (const t of step) {
      assert.ok(IDS.has(t), `${t} is not a question type`);
      assert.ok(!seen.has(t), `${t} is named twice`);
      seen.add(t);
    }
  }
});

test("the rooms come in order: nafnorð, lýsingarorð, sagnorð, then the others", () => {
  for (const y of [8, 9, 10]) {
    const path = pathOf(fullPolicy(pupil(y)));
    const firstAt = (skill) => path.findIndex((st) => st.some((t) => skillOf(t) === skill));
    assert.equal(firstAt("nafnord"), 0);
    assert.ok(firstAt("nafnord") < firstAt("lysingarord") && firstAt("lysingarord") < firstAt("sagnord"));
    for (const id of ["fornofn", "fallstjorn", "greining", "malbeiting", "lesskilningur", "stafsetning",
      "ordaford", "toluord", "obeygjanleg", "frasogn"]) {
      assert.ok(firstAt(id) > firstAt("sagnord"), `year ${y}: ${id} after sagnorð`);
    }
  }
});

test("every year's path is twenty sessions, opens every room the year has, one at a time", () => {
  for (const y of [8, 9, 10]) {
    const S = pupil(y), P = fullPolicy(S);
    const path = pathOf(P);
    assert.equal(path.length, PATH_LEN, `year ${y}`);
    const reached = new Set(path.flat().map(skillOf));
    const yearRooms = new Set(CATALOGUE.filter((t) => P.type(t.id) && P.skill(t.skill)).map((t) => t.skill));
    for (const r of yearRooms) assert.ok(reached.has(r), `year ${y}: ${r} never opens on the path`);
    const had = new Set();
    for (const step of path) {
      const fresh = new Set(step.map(skillOf).filter((x) => !had.has(x)));
      assert.ok(fresh.size <= 1, `year ${y}: ${step} opens ${[...fresh]}`);
      step.forEach((t) => had.add(skillOf(t)));
    }
  }
});

test("a new pupil: nothing open before Lota 1, the path is the way in", () => {
  const S = pupil();
  const st = pathState(S, fullPolicy(S), DAY);
  assert.ok(st.onPath);
  assert.equal(st.next, 1);
  assert.deepEqual(st.nextTypes, ["fill", "no_val"]);
  assert.deepEqual(openSkills(S), []);
  assert.equal(openTypes(S, fullPolicy(S)).size, 0);
  for (const f of Object.keys(FEATURES)) assert.equal(feature(S, fullPolicy(S), f), false, f);
  /* The path session itself asks its step's types. */
  const P = runPolicy(S, /** @type {any} */ ({ path: { step: 1 } }));
  assert.deepEqual(CATALOGUE.filter((t) => P.type(t.id)).map((t) => t.id).sort(), ["fill", "no_val"]);
  /* The policy is never empty (the picker shows rooms by `rooms`). */
  assert.ok(CATALOGUE.some((t) => effectivePolicy(S).type(t.id)));
  assert.match(nextLine(st), /Nafnorð/);
});

test("Lota 1 asks its new types first and fills the session with them", () => {
  const S = pupil();
  const P = runPolicy(S, /** @type {any} */ ({ path: { step: 1 } }));
  const plan = planPath(S, P, DAY, ["fill", "no_val"]);
  assert.equal(plan.n, 10);
  assert.deepEqual(plan.slots[0], { kind: "type", t: "fill" });
  assert.equal(plan.slots.filter((x) => x.kind === "type").length, 6);
  assert.equal(planPath(S, P, DAY, ["fill"]).slots.filter((x) => x.kind === "type").length, 4);
});

test("each path session opens its step; a room opens when its first session is done", () => {
  const S = pupil();
  let o = walk(S, 1);
  assert.deepEqual(o.rooms, ["nafnord"]);
  assert.match(openedLine(o), /Ný stofa opnaðist: Nafnorð/);
  assert.deepEqual(openSkills(S), ["nafnord"]);
  assert.ok(rooms(S, fullPolicy(S)).nafnord.fresh, "the 'Ný stofa' mark");
  o = walk(S, 1, 1);
  assert.deepEqual(o.rooms, []);
  assert.deepEqual(o.types.sort(), ["no_beyging", "tbl_no"]);
  assert.ok(!rooms(S, fullPolicy(S)).nafnord.fresh);
  walk(S, 4, 2);
  assert.deepEqual(openSkills(S).sort(), ["lysingarord", "nafnord", "sagnord"]);
  assert.equal(rooms(S, fullPolicy(S)).fornofn.at, 7);
  assert.equal(rooms(S, fullPolicy(S)).fornofn.open, false);
});

test("only the path session, played to the end, moves the path", () => {
  const S = pupil();
  const P = fullPolicy(S);
  assert.equal(noteIntroSession(S, P, { i: 10, n: 10 }, DAY), null, "free practice");
  assert.equal(noteIntroSession(S, P, { i: 6, n: 10, path: { step: 1 } }, DAY), null, "left early");
  assert.equal(noteIntroSession(S, P, { i: 10, n: 10, early: true, path: { step: 1 } }, DAY), null);
  assert.equal(noteIntroSession(S, P, { i: 15, placement: {} }, DAY), null);
  assert.equal(introOf(S).n, 0);
});

test("features open along the path: Lota dagsins and Blandað after 6, Villurnar mínar after 8, the rest after 10, the words after 20", () => {
  const S = pupil();
  const P = () => fullPolicy(S);
  walk(S, 5);
  assert.ok(!feature(S, P(), "today") && !feature(S, P(), "mixed"));
  const o6 = walk(S, 1, 5);
  assert.ok(feature(S, P(), "today") && feature(S, P(), "mixed"));
  assert.deepEqual(o6.features, ["today", "mixed"]);
  assert.match(openedLine(o6), /Lota dagsins er nú opin/);
  walk(S, 2, 6);
  assert.ok(feature(S, P(), "mine") && !feature(S, P(), "sizes"));
  const o10 = walk(S, 2, 8);
  for (const f of ["sizes", "duel", "writing", "badges"]) assert.ok(feature(S, P(), f), f);
  assert.ok(!feature(S, P(), "words") && wordsPaused(S));
  assert.equal(o10.module, "k2");
  noteModule(S, "k2");
  assert.equal(moduleDue(S, P()), null);
  const o20 = walk(S, 10, 10);
  assert.equal(o20.module, "k3");
  assert.ok(feature(S, P(), "words") && feature(S, P(), "endless") && !wordsPaused(S));
  assert.equal(pathState(S, P(), dayPlus(21)).onPath, false);
  noteModule(S, "k3");
  assert.equal(moduleDue(S, P()), null);
  assert.equal(MODULES.k2, 10);
});

test("after the path, the rest opens two per finished session, then everything", () => {
  const S = pupil();
  walk(S, PATH_LEN);
  const P = fullPolicy(S);
  const rest = trickleOf(P, pathOf(P));
  assert.ok(rest.length > 10);
  const o = noteIntroSession(S, P, { i: 7, n: 10 }, dayPlus(30));
  assert.deepEqual(o.types, rest.slice(0, TRICKLE_PER));
  assert.equal(noteIntroSession(S, P, { i: 3, n: 10 }, dayPlus(31)), null, "a short session");
  for (let k = 0; k < 60 && !introDone(S, P); k++) noteIntroSession(S, P, { i: 10, n: 10 }, dayPlus(32 + k));
  assert.ok(introDone(S, P));
  for (const t of CATALOGUE) assert.equal(effectivePolicy(S).type(t.id), P.type(t.id), t.id);
});

test("fourteen days away: one review session with nothing new, which is not a step", () => {
  const S = pupil();
  walk(S, 3);
  const later = dayPlus(2 + AWAY_DAYS);
  const st = pathState(S, fullPolicy(S), later);
  assert.ok(st.away);
  assert.deepEqual(st.nextTypes, []);
  assert.match(nextLine(st), /upprifjun/);
  assert.ok(!pathState(S, fullPolicy(S), dayPlus(2 + AWAY_DAYS - 1)).away, "thirteen days is not away");
  const o = noteIntroSession(S, fullPolicy(S), { i: 10, n: 10, path: { step: 4, away: true } }, later);
  assert.ok(o.away);
  assert.equal(introOf(S).n, 3);
  assert.ok(!pathState(S, fullPolicy(S), later).away, "the next session opens the step");
});

test("free practice only in what is open: a session by name too", () => {
  const S = pupil();
  walk(S, 2);
  const P = typesPolicy(S, { skills: null, types: ["fill", "verb", "parse"], attrs: null });
  assert.ok(P.type("fill"));
  assert.ok(!P.type("verb") && !P.type("parse"));
});

test("only a pupil whose first run began is on the path; anybody else keeps everything", () => {
  const plain = blankState();
  assert.equal(plain.intro, null);
  assert.ok(introOf(plain).all);
  for (const t of CATALOGUE) assert.equal(effectivePolicy(plain).type(t.id), fullPolicy(plain).type(t.id), t.id);
  assert.ok(feature(plain, fullPolicy(plain), "words"));
  const old = blankState();
  delete old.intro;
  old.totalAnswers = 40;
  assert.equal(migrate(JSON.parse(JSON.stringify(old))).intro, null);
  const fresh = pupil();
  walk(fresh, 3);
  startIntro(fresh);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(fresh))).intro, { n: 3, d: dayPlus(2) });
});

test("'Opna allt efni núna' and the teacher's button open everything", () => {
  const S = pupil();
  openAll(S);
  assert.ok(introOf(S).all);
  assert.equal(moduleDue(S, fullPolicy(S)), null);
  const T = pupil();
  T.allowed = sanitisePolicy({ introOpen: true });
  assert.ok(introOf(T).all);
  assert.ok(feature(T, fullPolicy(T), "words"));
  assert.equal(sanitisePolicy({ introOpen: "yes" }).introOpen, undefined);
});

test("a ceiling that leaves one category: its own short path, and the program is never empty", () => {
  const S = pupil();
  S.allowed = { skills: Object.fromEntries(CATALOGUE.map((t) => [t.skill, t.skill === "stafsetning"])) };
  const P = fullPolicy(S);
  const path = pathOf(P);
  assert.ok(path.length >= 1 && path.every((st) => st.every((t) => skillOf(t) === "stafsetning")));
  assert.ok(CATALOGUE.some((t) => introGate(P, S).type(t.id)));
  walk(S, path.length);
  assert.ok(feature(S, fullPolicy(S), "words"));
  assert.ok(introGate(createPolicy(S.allowed, null), S).skill("stafsetning"));
});

test("merge: sessions on two devices both count; shown or opened on either stays", () => {
  assert.deepEqual(introSlice.merge({ n: 2 }, { n: 4, d: "2026-12-11" }, { n: 3, d: "2026-12-12" }), { n: 5, d: "2026-12-12" });
  assert.deepEqual(introSlice.merge({ n: 2 }, { n: 2, k2: 1 }, { n: 3, all: 1 }), { n: 3, k2: 1, all: 1 });
  assert.equal(introSlice.merge(null, null, null), null);
  assert.deepEqual(introSlice.merge(null, { n: 2 }, null), { n: 2 });
  assert.deepEqual(introSlice.clean({ n: -4, all: true, d: "nope" }), { n: 0 });
});

test("the placement round asks the first three rooms only", () => {
  const S = pupil();
  const P = introGate(fullPolicy(S), S, { reach: PLACEMENT_REACH });
  assert.deepEqual(Object.keys(placementTypes(TASKS, P)).sort(), ["lysingarord", "nafnord", "sagnord"]);
});
