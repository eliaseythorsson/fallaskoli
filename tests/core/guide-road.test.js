/* Námsleiðin: the pupil's road when the path changes under them (review of
   10 Dec 2026, finding I2; core/guide-record.js, "where the pupil stands").

   One test for each case the review found broken — a teacher moves a
   flokkur to the front (after sitting 1, after 3, in year 10 after 12,
   after 5 with Lota dagsins near), moves another and clears the move, the
   order is re-ranked, a switch goes off and on, the year changes. Each
   pupil is led to the end of the guided part, the screens' way: what waits
   shown at rest (core/guide-queue.js `dueAtRest`), the sitting's moment
   before, the practice, the moment after. Every time it is held to the same:

     - no type on a guided sitting ever becomes late, and none is passed over;
     - nothing is taught twice, or re-taught;
     - "Kynningaráfangi N af M": N one more with every sitting; M the same while the
       policy is (a move changes nothing of it); the last sitting is M of M;
     - no moment is shown whose needs are not met — Lota dagsins in
       particular only once three flokkar are done (the owner's rule). */

import { test } from "node:test";
import assert from "node:assert/strict";
import { blankState, fullPolicy } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { DECLARATIONS } from "../../src/js/core/guide.js";
import { startGuide, standing, markSitting, markExplained } from "../../src/js/core/guide-record.js";
import { dueAtRest, noteShown, needsMet } from "../../src/js/core/guide-queue.js";
import { mapStanding } from "../../src/js/core/guide-flow.js";
import { mapModel } from "../../src/js/core/guide-map.js";
import { pupilLine } from "../../src/js/core/guide-control.js";

const D0 = "2027-01-04";

/** A new pupil of a year: every skill switched on, the year as the ceiling. */
function pupil(year) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  startGuide(S, D0);
  return { S, day: D0, d: DECLARATIONS, year };
}
const at = (p) => standing(p.S, fullPolicy(p.S), p.day, p.d);
const move = (p, front) => { p.S.allowed = sanitisePolicy({ ...p.S.allowed, guide: front ? { front } : undefined }); };

/** The flokkar whose guided sittings are all met — counted here, not by the
    code under test. */
function flokkarDone(st) {
  let k = 0;
  for (const skill of new Set(st.path.sittings.map((s) => s.skill).filter(Boolean))) {
    const mine = st.path.sittings.filter((s) => s.skill === skill);
    const close = mine.findIndex((s) => s.closes);
    if ((close >= 0 ? mine.slice(0, close + 1) : mine).every((s) => s.types.every((t) => st.met.has(t)))) k++;
  }
  return k;
}

/** A moment is about to be shown: its needs must be met as the pupil stands. */
function showing(p, moment, where) {
  const st = at(p);
  assert.ok(needsMet(st, moment, p.d), `${where}: ${moment} shown with its needs not met`);
  /* (A pupil with fewer flokkar than three: once all of them are done.) */
  const flokkar = new Set(st.path.sittings.map((s) => s.skill).filter(Boolean)).size;
  if (moment === "feature:lota_dagsins")
    assert.ok(flokkarDone(st) >= Math.min(3, flokkar), `${where}: Lota dagsins shown with ${flokkarDone(st)} flokkar done (the owner's rule: three)`);
}

/**
 * Leads the pupil to the end of the guided part. `change(p, k)` runs before
 * the k-th sitting of this walk; it returns true when it changed the policy
 * or the declarations (M may then change). Returns what each sitting was.
 */
function lead(p, label, change = () => false) {
  const taught = new Set(p.S.guide ? Object.keys(p.S.guide.done).map((x) => x.slice(5)) : []);
  const seen = [];
  let prev = null;
  for (let k = 0; k < 80; k++) {
    const changed = change(p, k);
    const P = fullPolicy(p.S);
    /* At rest: what waits, as many as the sitting has room for. */
    for (let j = 0; j < 4; j++) {
      const m = dueAtRest(p.S, P, p.day, p.d);
      if (!m) break;
      showing(p, m, `${label}, at rest before sitting ${k + 1}`);
      noteShown(p.S, P, m, p.day, { d: p.d });
    }
    const st = at(p);
    const where = `${label}, Kynningaráfangi ${st.n} af ${st.m}`;
    /* Nothing late: no type of a guided sitting is left to Ný tegund í dag. */
    const guided = new Set(st.path.sittings.flatMap((x) => x.types));
    assert.deepEqual(st.queue.filter((t) => guided.has(t)), [], `${where}: a guided type left to Ný tegund í dag`);
    if (prev && !changed) assert.equal(st.m, prev.m, `${where}: M changed (was ${prev.m}) with the policy unchanged`);
    if (!st.next) { assert.equal(st.n, st.m, `${where}: after the last sitting`); break; }
    if (prev) assert.equal(st.n, prev.n + 1, `${where}: N did not go up by one (was ${prev.n})`);
    /* N, the map, the teacher's line: the same numbers. */
    const map = mapModel(st.path, mapStanding(p.S, st));
    assert.deepEqual([map.n, map.m, map.done], [st.n, st.m, st.n - 1], `${where}: the map reads ${map.label}`);
    assert.deepEqual([pupilLine(p.S, P).n, pupilLine(p.S, P).m], [st.n, st.m], `${where}: the teacher's line`);
    assert.equal(st.next.sitting.n, st.n, `${where}: the sitting's own number`);
    /* Nothing before the next sitting on the road has a type not met. */
    const k0 = st.path.sittings.indexOf(st.next.sitting);
    for (const s of st.path.sittings.slice(0, k0))
      assert.ok(s.types.every((t) => st.met.has(t)), `${where}: ${s.id} passed over`);
    for (const t of st.next.types) {
      assert.ok(!taught.has(t), `${where}: ${t} taught twice`);
      taught.add(t);
    }
    if (st.next.before) { showing(p, st.next.before, `${where}, before`); noteShown(p.S, P, st.next.before, p.day, { scheduled: true, d: p.d }); }
    markSitting(p.S, st.next.types, p.day);
    if (st.next.after) { showing(p, st.next.after, `${where}, after`); markExplained(p.S, st.next.after, p.day, p.d); }
    seen.push({ n: st.n, m: st.m, skill: st.next.sitting.skill, types: st.next.types });
    prev = st;
  }
  /* The end: every type of every guided sitting met, none of them waiting as Ný tegund í dag. */
  const end = at(p);
  assert.equal(end.next, null, `${label}: never finished`);
  const guided = end.path.sittings.flatMap((s) => s.types);
  for (const t of guided) assert.ok(end.met.has(t), `${label}: ${t} never met`);
  assert.deepEqual(end.queue.filter((t) => guided.includes(t)), [], `${label}: a guided type in Ný tegund í dag`);
  assert.equal(seen[seen.length - 1].n, seen[seen.length - 1].m, `${label}: the last sitting is not M of M`);
  return seen;
}

/** The first `k` sittings, played the same way. */
const first = (p, k, label) => lead(p, label, (q, i) => { if (i === k) throw new StopAt(); return false; });
class StopAt extends Error {}
function walk(p, k, label) {
  try { first(p, k, label); } catch (e) { if (!(e instanceof StopAt)) throw e; }
}

for (const [year, after, skill] of [[8, 1, "frasogn"], [8, 3, "sagnord"], [10, 12, "setningagerd"], [8, 5, "stafsetning"]]) {
  test(`a teacher moves ${skill} to the front after sitting ${after} (year ${year}): next, nothing skipped, Lota goes on`, () => {
    const p = pupil(year);
    walk(p, after, `year ${year}`);
    const before = at(p);
    move(p, [skill]);
    const st = at(p);
    assert.deepEqual([st.n, st.m], [before.n, before.m], "a move changes neither N nor M");
    /* Its first sitting is next — or, if that would bring two new answer
       layouts, one sitting later. */
    const k = st.path.sittings.findIndex((s) => s.skill === skill && s.types.some((t) => !st.met.has(t)));
    assert.ok(k - st.path.sittings.indexOf(st.next.sitting) <= 1, `${skill} is not next: ${st.next.sitting.skill}`);
    const seen = lead(p, `year ${year}, ${skill} first after ${after}`);
    assert.ok(seen.slice(0, 2).some((x) => x.skill === skill));
  });
}

test("moved, moved again to another flokkur, then cleared: nothing passed over, N one more each time", () => {
  const p = pupil(8);
  walk(p, 4, "year 8");
  lead(p, "moved twice, cleared", (q, k) => {
    if (k === 0) move(q, ["lesskilningur"]);
    if (k === 1) move(q, ["ordaford"]);
    if (k === 2) move(q, null);
    return false;
  });
});

test("ORDER re-ranked under a pupil at sitting 6 (Sagnorð before Lýsingarorð): nothing late, nothing skipped", () => {
  const p = pupil(8);
  walk(p, 5, "year 8");
  const order = DECLARATIONS.order.slice();
  const iL = order.findIndex((x) => x.skill === "lysingarord"), iS = order.findIndex((x) => x.skill === "sagnord");
  [order[iL], order[iS]] = [order[iS], order[iL]];
  const before = at(p);
  p.d = { ...DECLARATIONS, order };
  const st = at(p);
  assert.equal(st.n, before.n, "the pupil reads the same number");
  assert.equal(st.next.sitting.skill, "sagnord");
  assert.equal(st.next.sitting.opens, true, "Sagnorð opens as it would have");
  lead(p, "re-ranked");
});

test("a flokkur switched off after sitting 2 and on four sittings later resumes as a normal guided flokkur", () => {
  const p = pupil(8);
  walk(p, 2, "year 8");
  let on = null;
  lead(p, "Lýsingarorð off and on", (q, k) => {
    if (k === 0) { q.S.enabled.lysingarord = false; return true; }
    if (k === 4) {
      q.S.enabled.lysingarord = true;
      on = at(q);
      return true;
    }
    return false;
  });
  /* At the pupil's position: its first sitting, which opens it (placement)
     and offers its Lesefni page. */
  assert.equal(on.next.sitting.skill, "lysingarord");
  assert.equal(on.next.sitting.opens, true);
  assert.equal(on.next.sitting.read, "lysingarord");
  assert.equal(on.n, 7, "two sittings before, four with it off: the seventh");
});

for (const [from, to, after] of [[8, 10, 7], [10, 8, 14]]) {
  test(`the year changes from ${from} to ${to} after sitting ${after}: N goes on from where it was`, () => {
    const p = pupil(from);
    walk(p, after, `year ${from}`);
    const before = at(p);
    p.S.allowed = sanitisePolicy(presetPolicy(to));
    const st = at(p);
    assert.equal(st.n, before.n, "the sittings done are still done, those gone from the path included");
    lead(p, `year ${from} → ${to}`);
  });
}

test("every met flokkur switched off (review M8): Lota goes on, and free practice asks nothing the pupil has not met", async () => {
  const { guidePupil, sitting, session } = await import("../guide-sim.js");
  const { TOPIC } = await import("../../src/js/core/run.js");
  const p = guidePupil(8, D0, 278);
  for (let k = 0; k < 3; k++) sitting(p);
  const before = standing(p.S, fullPolicy(p.S), p.day);
  p.S.enabled.nafnord = false;
  const st = standing(p.S, fullPolicy(p.S), p.day);
  assert.equal(st.n, before.n, `Kynningaráfangi ${st.n} af ${st.m}`);
  const met = new Set(st.met);
  for (const topic of [TOPIC.MIXED, TOPIC.TODAY, st.next.sitting.skill]) {
    const out = session(p, topic);
    const unmet = out.types.filter((t) => !met.has(t));
    assert.deepEqual(unmet, [], `${topic}: asked ${unmet.join(", ")}`);
  }
  /* The sitting asks its own, and is one step. */
  const s = sitting(p);
  assert.deepEqual(s.noted.met, st.next.types);
  assert.equal(standing(p.S, fullPolicy(p.S), p.day).n, st.n + 1);
});

test("a narrow ceiling (review M7): every Lota practises; the features left are shown at rest after the last one, a day's share at a time", async () => {
  const { LIMITS } = await import("../../src/js/core/guide-tuning.js");
  const { dayPlus } = await import("../guide-sim.js");
  const p = pupil(8);
  for (const id of SKILL_IDS) p.S.enabled[id] = id === "nafnord" || id === "stafsetning";
  const st0 = at(p);
  const tail = st0.path.tail;
  assert.ok(tail.length > 2, "two flokkar run out of types before the features");
  assert.equal(st0.m, st0.path.sittings.length);
  assert.ok(st0.path.sittings.every((s) => s.types.length), "no Lota without questions");
  const seen = lead(p, "two flokkar");
  assert.equal(seen.length, st0.m);
  /* After the last sitting: not finished while the tail waits; each day shows
     what it has room for, oldest first, each once its needs are met. */
  let st = at(p);
  assert.deepEqual([st.next, st.finished, st.n, st.m], [null, false, st0.m, st0.m], "the tail is still to come");
  /* The map, Leiðarvísir's map and the teacher's line say so too: every Lota
     done, what is still to be explained next — not "Námsleiðinni er lokið". */
  const { TEXTS } = await import("../../src/js/core/guide-tuning.js");
  const during = mapModel(st.path, mapStanding(p.S, st));
  assert.equal(during.finished, false);
  assert.equal(during.label, `Öllum ${st0.m} ${st0.m % 10 === 1 && st0.m % 100 !== 11 ? "kynningaráfanga" : "kynningaráföngum"} lokið`);
  const firstLeft = st.path.moments.find((x) => x.id === tail.find((m) => !p.S.guide.told[m]));
  assert.ok(during.nextText.startsWith("Næst: ") && during.nextText.includes(TEXTS.features[firstLeft.feature].nm), during.nextText);
  assert.ok(!pupilLine(p.S, fullPolicy(p.S)).line.includes(TEXTS.map.finished), "the teacher's line says finished during the tail");
  const shown = [];
  for (let day = 0; day < 30 && !at(p).finished; day++) {
    p.day = dayPlus(D0, day + 1);
    const P = fullPolicy(p.S);
    let k = 0;
    for (let m = dueAtRest(p.S, P, p.day); m; m = dueAtRest(p.S, P, p.day), k++) {
      showing(p, m, `day ${day + 1}`);
      noteShown(p.S, P, m, p.day);
      shown.push(m);
    }
    assert.ok(k <= LIMITS.momentsPerSitting, `day ${day + 1}: ${k} moments`);
  }
  st = at(p);
  assert.equal(st.finished, true);
  for (const m of tail) assert.ok(p.S.guide.told[m], `${m} never shown`);
  assert.ok(shown.length > 0, "the tail went on after the last sitting");
  assert.deepEqual([st.n, st.m], [st0.m, st0.m], "the tail is counted in no Lota");
  const after = mapModel(st.path, mapStanding(p.S, st));
  assert.deepEqual([after.finished, after.label], [true, TEXTS.map.finished]);
});
