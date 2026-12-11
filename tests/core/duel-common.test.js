/* Duels and Námsleiðin (#283, spec #278 §5): a duel draws only on question
   types BOTH pupils have met, the set travels with the duel so both sides
   build the same questions from one seed, a duel without the set is built
   as it always was — and the practice duel against a simulated opponent. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { createPolicy } from "../../src/js/core/policy.js";
import { nextTask, buildTask, makeView, applyEffects } from "../../src/js/tasks/index.js";
import { DUEL, PRACTICE_DUEL, duelTypes, practiceDuel, practiceOpponent, duelTasks, signature, skillsOf, viewFor }
  from "../../src/js/core/duel.js";
import { CATALOGUE, CATALOGUE_IDS } from "../../src/js/core/catalogue.js";
import { slow } from "../slow.js";

const lex = buildLexicon(DATA, { hide: (DATA.blocked || []).length ? new Set(DATA.blocked) : null });
const DEPS = { nextTask, buildTask, makeView, applyEffects, blankState, newSession, createPolicy };
const typeOf = (t) => t.typeId || t.type;
const A = ["fill", "no_val", "tbl_no", "lo_samr", "lo_beyging", "verbslot"];
const B = ["fill", "no_val", "lo_samr", "verb", "tbl_so"];

test("the types of a duel: what both have met, in the catalogue's order, within the duel's skills", () => {
  const all = skillsOf("blandad");
  /* Neither is held back: no set at all — the duel is built as it always was. */
  assert.deepEqual(duelTypes(all, null, null), { types: null, common: Infinity, skills: all });
  /* Both on the guide: the intersection. */
  const both = duelTypes(all, A, B);
  assert.deepEqual(both.types, ["fill", "no_val", "lo_samr"].sort((x, y) => CATALOGUE_IDS.indexOf(x) - CATALOGUE_IDS.indexOf(y)));
  assert.equal(both.common, 3);
  assert.deepEqual(both.skills.sort(), ["lysingarord", "nafnord"]);
  /* The order handed in does not matter: both sides must agree on it. */
  assert.deepEqual(duelTypes(all, [...B].reverse(), new Set([...A].reverse())).types, both.types);
  /* One with no guide record has met them all: the other's set. */
  const one = duelTypes(all, null, B);
  assert.deepEqual(new Set(one.types), new Set(B));
  assert.equal(one.common, B.length);
  /* A topic of one skill: only that skill's, but `common` counts them all. */
  const lo = duelTypes(["lysingarord"], A, B);
  assert.deepEqual(lo.types, ["lo_samr"]);
  assert.equal(lo.common, 3);
  assert.deepEqual(lo.skills, ["lysingarord"]);
  /* Fewer than DUEL.minCommon in common: for the server to refuse. */
  assert.equal(DUEL.minCommon, 3);
  assert.ok(duelTypes(all, A, ["fill", "verb"]).common < DUEL.minCommon);
  assert.deepEqual(duelTypes(all, A, []).types, []);
  /* A type never asked in a session is never part of a duel's set. */
  assert.ok(!duelTypes(all, null, ["meaning", "fill"]).types.includes("meaning"));
  /* An id nobody knows changes nothing. */
  assert.deepEqual(duelTypes(all, [...A, "not_a_type"], B).types, both.types);
});

test("a duel's view carries the set to both players, and a duel without one carries nothing", () => {
  const d = { id: "d1", a: "u1", b: "u2", topic: "blandad", n: 10, level: 2, skills: ["nafnord"], types: ["fill", "no_val"],
    created: 0, deadline: 10, res: { a: null, b: null } };
  for (const u of ["u1", "u2"]) assert.deepEqual(viewFor(d, u, {}, 1).types, ["fill", "no_val"]);
  const { types: _t, ...old } = d;
  assert.equal("types" in viewFor(old, "u1", {}, 1), false);
});

test("same seed and same set: the same questions on both sides, only from the set; without a set, as before", slow(), () => {
  const base = { topic: "blandad", n: 10, level: 2.5, seed: 424242, skills: ["nafnord", "lysingarord", "sagnord"] };
  const set = ["fill", "no_val", "lo_samr", "verbslot"];
  for (const side of ["a", "b"]) {
    const duel = { ...base, types: set, side, key: side === "a" ? 111 : 222 };
    /* The server builds it, and the browser builds it: twice from the same thing. */
    const server = duelTasks(lex, duel, DEPS), browser = duelTasks(lex, JSON.parse(JSON.stringify(duel)), DEPS);
    assert.equal(server.length, 10);
    assert.equal(signature(server), signature(browser), `side ${side}`);
    assert.ok(server.every((t) => set.includes(typeOf(t))), `side ${side}: ${server.map(typeOf)}`);
  }
  /* Another set, another duel: the set is part of what both must agree on. */
  const other = duelTasks(lex, { ...base, types: ["fill", "no_val"], side: "a", key: 111 }, DEPS);
  assert.ok(other.every((t) => ["fill", "no_val"].includes(typeOf(t))));
  assert.notEqual(signature(other), signature(duelTasks(lex, { ...base, types: set, side: "a", key: 111 }, DEPS)));
  /* Backward compatible: no field, an empty one and a missing one are the duel as it always was. */
  const plain = signature(duelTasks(lex, { ...base, side: "a", key: 111 }, DEPS));
  assert.equal(signature(duelTasks(lex, { ...base, types: undefined, side: "a", key: 111 }, DEPS)), plain);
  assert.equal(signature(duelTasks(lex, { ...base, types: [], side: "a", key: 111 }, DEPS)), plain);
  const wide = duelTasks(lex, { ...base, side: "a", key: 111 }, DEPS);
  assert.ok(new Set(wide.map(typeOf)).size > 2, "an ungated duel ranges over its skills' types");
});

test("the practice duel: from the pupil's met types only, the same for the same seed, never empty-handed", () => {
  const met = ["fill", "no_val", "tbl_no", "lo_samr", "lo_beyging"];
  const d = practiceDuel(met, 20261210, 1.5);
  assert.equal(d.practice, true);
  assert.equal(d.n, PRACTICE_DUEL.n);
  assert.equal(d.side, "a");
  assert.deepEqual(new Set(d.types), new Set(met));
  assert.deepEqual(d.skills.sort(), ["lysingarord", "nafnord"]);
  assert.ok(d.id.startsWith(PRACTICE_DUEL.idPrefix));
  const one = duelTasks(lex, d, DEPS), two = duelTasks(lex, practiceDuel([...met].reverse(), 20261210, 1.5), DEPS);
  assert.equal(one.length, PRACTICE_DUEL.n);
  assert.equal(signature(one), signature(two), "deterministic from the seed");
  assert.ok(one.every((t) => met.includes(typeOf(t)) && t.duel === true), String(one.map(typeOf)));
  assert.notEqual(signature(duelTasks(lex, practiceDuel(met, 7, 1.5), DEPS)), signature(one), "another seed, other questions");
  /* A skill the pupil has switched off is not drawn on. */
  const noLo = practiceDuel(met, 5, 1, (s) => s !== "lysingarord");
  assert.deepEqual(noLo.skills, ["nafnord"]);
  assert.ok(noLo.types.every((t) => CATALOGUE.find((c) => c.id === t).skill === "nafnord"));
  /* Nothing met that a duel can ask: no practice duel. */
  assert.equal(practiceDuel([], 1, 1), null);
  assert.equal(practiceDuel(["or_eyda"], 1, 1), null, "Orðaforði is not duelled");
});

test("the simulated opponent: the same row for the same seed, plausible, beatable", () => {
  const n = PRACTICE_DUEL.n;
  assert.deepEqual(practiceOpponent(99, n), practiceOpponent(99, n));
  const scores = [];
  for (let seed = 1; seed <= 400; seed++) {
    const o = practiceOpponent(seed, n);
    assert.equal(o.n, n);
    assert.equal(o.marks.length, n);
    assert.equal(o.c, o.marks.reduce((a, b) => a + b, 0));
    assert.ok(o.c >= 0 && o.c <= n);
    scores.push(o.c);
  }
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  assert.ok(Math.abs(mean - n * PRACTICE_DUEL.right) < 0.35, `plausible: mean ${mean}`);
  /* Beatable: a pupil with four of five right wins or ties most of the time. */
  assert.ok(scores.filter((c) => c <= n - 1).length / scores.length > 0.85);
  assert.ok(scores.some((c) => c === n) && scores.some((c) => c <= 1), "and not always the same");
});
