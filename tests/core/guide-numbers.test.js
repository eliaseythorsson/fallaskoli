/* Námsleiðin: one number for one sitting, on every screen (review of 10 Dec
   2026, I2, after the record and the screens were fixed apart).

   The record (core/guide-record.js `standing`) numbers the pupil's ROAD:
   `standing().path` has the sittings in the pupil's order, each with the
   number the pupil reads on it, and `standing().no` says the same by id.
   Every screen that names a sitting must say that number, whatever has
   moved: the home screen's button (core/guide-flow.js `sittingScript`), "opens in
   sitting N" on the home screen (`laterSkills`), the Færnikort's lanes
   (`skillmapGuide`), Lesefni's "Opnast í kynningaráfanga N" (`lessonGuide`),
   Leiðarvísir (core/guide-lookup.js `lookupModel`), the map
   (core/guide-map.js) and the teacher's line (core/guide-control.js
   `pupilLine`). Walked for a pupil whose teacher moves a flokkur to the
   front, moves another, and clears the move. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { blankState, fullPolicy } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { startGuide, standing, markSitting, markExplained } from "../../src/js/core/guide-record.js";
import { dueAtRest, noteShown } from "../../src/js/core/guide-queue.js";
import { mapStanding, sittingScript, laterSkills, skillmapGuide, lessonGuide } from "../../src/js/core/guide-flow.js";
import { mapModel } from "../../src/js/core/guide-map.js";
import { pupilLine } from "../../src/js/core/guide-control.js";
import { lookupModel } from "../../src/js/core/guide-lookup.js";

const D0 = "2027-01-04";

function pupil(year) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  startGuide(S, D0);
  return S;
}
const move = (S, front) => { S.allowed = sanitisePolicy({ ...S.allowed, guide: front ? { front } : undefined }); };

/** Every screen's number for every sitting ahead, against the record's. */
function check(S, where) {
  const P = fullPolicy(S);
  const st = standing(S, P, D0);
  if (!st.next) return st;
  const map = mapModel(st.path, mapStanding(S, st));
  const stops = map.groups.flatMap((g) => g.stops);
  /* The map draws the road as it is, numbered 1… from the sittings gone. */
  assert.deepEqual(stops.map((x) => x.n), st.path.sittings.map((s) => s.n), `${where}: the map's stops`);
  stops.forEach((x, i) => assert.equal(x.n, st.gone + i + 1, `${where}: stop ${x.id} out of order`));
  for (const s of st.path.sittings) assert.equal(st.no.get(s.id), s.n, `${where}: no(${s.id})`);
  /* The home screen's button and the teacher's line. */
  const sc = sittingScript(S, P, D0);
  assert.deepEqual([sc.n, sc.m, map.n, map.m, pupilLine(S, P).n], [st.n, st.m, st.n, st.m, st.n], `${where}: N of M`);
  /* The first sitting ahead of each flokkur not open: home, Færnikort. */
  const firstOf = (pred) => {
    const s = st.path.sittings.find((x) => x.n >= st.n && pred(x));
    return s ? s.n : null;
  };
  for (const l of laterSkills(st))
    assert.equal(l.n, firstOf((x) => x.skill === l.skill), `${where}: home says ${l.name} opens in ${l.n}`);
  const sm = skillmapGuide(S, P, D0);
  for (const [skill, lane] of Object.entries(sm.lanes)) {
    if (!lane.locked || lane.n == null) continue;
    const want = firstOf((x) => x.skill === skill) ?? firstOf((x) => [x.before, x.after].some((m) => m && st.path.moments.find((y) => y.id === m)?.features.includes("ordin_min")));
    assert.equal(lane.n, want, `${where}: Færnikort says ${skill} opens in ${lane.n}`);
  }
  /* Lesefni and Leiðarvísir: each type not met, the sitting that brings it. */
  const lk = lookupModel(S, P, D0);
  for (const sk of lk.skills) for (const t of sk.types) {
    if (t.state !== "sitting") continue;
    assert.equal(t.n, firstOf((x) => x.types.includes(t.id)), `${where}: Leiðarvísir says ${t.id} comes in ${t.n}`);
    const lg = lessonGuide(S, P, D0, [t.id]);
    assert.equal(lg.n, t.n, `${where}: Lesefni says ${t.id} opens in ${lg.n}`);
  }
  for (const g of lk.features) {
    if (g.state !== "sitting") continue;
    assert.equal(g.n, firstOf((x) => x.before === g.moment || x.after === g.moment), `${where}: Leiðarvísir says ${g.moment} comes in ${g.n}`);
  }
  return st;
}

/** Plays the next sitting the screens' way. */
function play(S) {
  const P = fullPolicy(S);
  for (let j = 0; j < 4; j++) {
    const m = dueAtRest(S, P, D0);
    if (!m) break;
    noteShown(S, P, m, D0);
  }
  const st = standing(S, P, D0);
  if (!st.next) return false;
  if (st.next.before) noteShown(S, P, st.next.before, D0, { scheduled: true });
  markSitting(S, st.next.types, D0);
  if (st.next.after) markExplained(S, st.next.after, D0);
  return true;
}

for (const year of [8, 10]) {
  test(`year ${year}: every screen names a sitting by the number on the pupil's road, through moves`, () => {
    const S = pupil(year);
    const moves = { 2: ["frasogn"], 5: ["stafsetning"], 7: null, 9: ["ordaford"] };
    for (let k = 0; k < 60; k++) {
      if (k in moves) move(S, moves[k]);
      const st = check(S, `year ${year}, step ${k}${moves[k] !== undefined ? " (moved)" : ""}`);
      if (!play(S) || !st.next) break;
    }
    assert.equal(standing(S, fullPolicy(S), D0).next, null);
  });
}
