/* Námsleiðin: the controls (core/guide-control.js; spec #278 section 6,
   ticket #285) — the pure parts: when the pupil is offered "Opna allt efni
   núna", a teacher's or guardian's decision applied to what is kept on the
   pupil's account, how it reaches the pupil with the ceiling, the teacher's
   line, and the administrator's throwaway pupil. The routes are
   tests/server/guide-control.test.js. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { blankState, fullPolicy, effectivePolicy, migrate } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { computePath } from "../../src/js/core/guide.js";
import { mapModel } from "../../src/js/core/guide-map.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { hasSeenType } from "../../src/js/core/examples.js";
import { guideOf, startGuide, markSitting, markExplained, openEverything, standing, metTypes }
  from "../../src/js/core/guide-record.js";
import { planSitting } from "../../src/js/core/today.js";
import { ACTIONS, FRONT_SKILLS, bypassOffered, cleanControl, applyControl, pupilLine,
  throwawayPupil, previewPoints } from "../../src/js/core/guide-control.js";
import { mapStanding } from "../../src/js/core/guide-flow.js";
import { dayPlus } from "../guide-sim.js";

const D0 = "2027-01-04";

function pupil(year = 8, guide = true) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  if (guide) startGuide(S, D0);
  return S;
}
function walk(S, k, day = D0) {
  for (let i = 0; i < k; i++) {
    const st = standing(S, fullPolicy(S), day);
    if (!st.next) break;
    for (const m of [...st.owed, st.next.before, st.next.after]) if (m) markExplained(S, m, day);
    markSitting(S, st.next.types, day);
  }
}
/** The teacher's decisions, delivered as the server delivers them. */
const deliver = (S, control) => { S.allowed = sanitisePolicy({ ...S.allowed, guide: control || undefined }); return S; };

/* ---------- a decision applied --------------------------------------------------- */

test("a decision: back, front and open, and whether anything changed", () => {
  assert.deepEqual([...ACTIONS], ["back", "front", "open", "free"]);
  assert.deepEqual(applyControl(null, "back", { today: D0 }), { next: { back: D0 }, changed: true });
  assert.deepEqual(applyControl({ back: D0 }, "back", { today: D0 }), { next: { back: D0 }, changed: false });
  /* A way back holds (the owner's D6): pressed again on a later day, nothing changes. */
  assert.deepEqual(applyControl({ back: D0 }, "back", { today: dayPlus(D0, 1) }), { next: { back: D0 }, changed: false });

  assert.deepEqual(applyControl(null, "open", { today: D0 }), { next: { open: D0 }, changed: true });
  assert.deepEqual(applyControl({ open: D0 }, "open", { today: dayPlus(D0, 3) }), { next: { open: D0 }, changed: false },
    "opened already: nothing to write");
  /* Each takes the other away. */
  assert.deepEqual(applyControl({ open: D0, front: ["fornofn"] }, "back", { today: D0 }),
    { next: { front: ["fornofn"], back: D0 }, changed: true });
  assert.deepEqual(applyControl({ back: D0 }, "open", { today: D0 }), { next: { open: D0 }, changed: true });

  assert.deepEqual(applyControl({ back: D0 }, "front", { today: D0, skill: "fallstjorn" }),
    { next: { back: D0, front: ["fallstjorn"] }, changed: true });
  assert.deepEqual(applyControl({ front: ["fallstjorn"] }, "front", { today: D0, skill: "fallstjorn" }).changed, false);
  /* ONE skill: the new choice replaces the old; none clears it. */
  assert.deepEqual(applyControl({ front: ["fallstjorn"] }, "front", { today: D0, skill: "fornofn" }),
    { next: { front: ["fornofn"] }, changed: true });
  assert.deepEqual(applyControl({ front: ["fallstjorn"] }, "front", { today: D0, skill: null }), { next: null, changed: true });
  assert.deepEqual(applyControl(null, "front", { today: D0, skill: "" }), { next: null, changed: false });
});

test("a decision that cannot be made is refused, and says why", () => {
  assert.deepEqual(applyControl(null, "front", { today: D0, skill: "bull" }), { error: "skill" });
  assert.deepEqual(applyControl(null, "front", { today: D0, skill: ["fornofn"] }), { error: "skill" });
  /* Námsorð has no question type: there is no sitting to move. */
  assert.ok(!FRONT_SKILLS.includes("namsord") && SKILL_IDS.includes("namsord"));
  assert.deepEqual(applyControl(null, "front", { today: D0, skill: "namsord" }), { error: "skill" });
  assert.deepEqual(applyControl(null, "close", { today: D0 }), { error: "action" });
  assert.deepEqual(applyControl(null, "back", { today: "soon" }), { error: "day" });
  assert.deepEqual(applyControl(null, "open", { today: null }), { error: "day" });
});

test("what is kept is rebuilt, never trusted: one skill, known, and never back and open together", () => {
  assert.equal(cleanControl(null), null);
  assert.equal(cleanControl({ back: "x", front: ["bull"], more: 1 }), null);
  assert.deepEqual(cleanControl({ back: D0, front: ["bull", "fornofn", "sagnord"], more: 1 }), { back: D0, front: ["fornofn"] });
  assert.deepEqual(cleanControl({ back: D0, open: dayPlus(D0, 1) }), { open: dayPlus(D0, 1) });
  assert.deepEqual(cleanControl({ back: D0, open: D0 }), { back: D0 }, "on one day, the way back");
  /* …and the ceiling carries all three to the pupil's device. */
  assert.deepEqual(sanitisePolicy({ guide: { open: D0, front: ["fornofn"] } }).guide, { open: D0, front: ["fornofn"] });
  assert.equal("guide" in sanitisePolicy({ guide: { open: "x" } }), false);
});

/* ---------- a teacher opens everything, and puts the pupil back ------------------- */

test("a teacher opens everything: the gate steps aside, the record is untouched, and back restores it", () => {
  const S = pupil(8);
  walk(S, 3);
  const before = JSON.stringify(S.guide);
  const met = metTypes(S).size;
  assert.equal(effectivePolicy(S).type("govern"), false);

  deliver(S, applyControl(null, "open", { today: dayPlus(D0, 1) }).next);
  let v = guideOf(S);
  assert.deepEqual([v.exists, v.on, v.opened, v.openedBy], [true, false, true, "teacher"]);
  assert.equal(metTypes(S), null);
  assert.equal(effectivePolicy(S).type("govern"), true);
  assert.equal(JSON.stringify(S.guide), before, "the pupil's record is theirs: the teacher's decision is not written into it");

  deliver(S, applyControl(S.allowed.guide, "back", { today: dayPlus(D0, 2) }).next);
  v = guideOf(S);
  assert.deepEqual([v.on, v.opened, v.openedBy], [true, false, null]);
  assert.equal(metTypes(S).size, met, "done steps stay done");
  assert.equal(standing(S, fullPolicy(S), dayPlus(D0, 2)).n, 4);
  /* A pupil with no record has nothing to open, whatever arrives. */
  const none = deliver(pupil(8, false), { open: D0 });
  assert.deepEqual([guideOf(none).exists, guideOf(none).on, guideOf(none).opened], [false, false, false]);
  /* It survives the trip through saved progress. */
  deliver(S, { open: dayPlus(D0, 3) });
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(S))).allowed.guide, { open: dayPlus(D0, 3) });
});

test("a way back HOLDS until a teacher or guardian lifts it: the pupil's own opening never wins over it (owner's D6)", () => {
  const S = pupil(8);
  walk(S, 2);
  /* The pupil opens everything; the teacher puts them back the next day. */
  openEverything(S, dayPlus(D0, 1));
  assert.equal(guideOf(S).openedBy, "pupil");
  deliver(S, applyControl(null, "back", { today: dayPlus(D0, 2) }).next);
  assert.equal(guideOf(S).on, true);
  /* Not offered, that day or any later day … */
  for (const k of [2, 3, 30]) assert.equal(bypassOffered(S, dayPlus(D0, k)), false, `day ${k}`);
  /* … and an opening of the pupil's own does nothing, whatever its day — a forged future one included. */
  for (const k of [2, 3, 30, 4000]) {
    openEverything(S, dayPlus(D0, k));
    assert.deepEqual([guideOf(S).on, guideOf(S).opened, guideOf(S).openedBy], [true, false, null], `an opening dated day ${k}`);
  }
  S.guide.open = "2999-12-31";
  assert.equal(guideOf(S).on, true, "a forged far-future day");
  assert.equal(guideOf(S).back, dayPlus(D0, 2));
});

test("lifting a way back: the teacher's \"Opna allt\", or letting the pupil choose again (owner's D6)", () => {
  /* The teacher opens everything: that replaces the way back. */
  let S = pupil(8);
  walk(S, 2);
  openEverything(S, dayPlus(D0, 1));
  deliver(S, applyControl(null, "back", { today: dayPlus(D0, 2) }).next);
  deliver(S, applyControl(S.allowed.guide, "open", { today: dayPlus(D0, 5) }).next);
  assert.deepEqual(S.allowed.guide, { open: dayPlus(D0, 5) });
  assert.deepEqual([guideOf(S).on, guideOf(S).openedBy], [false, "teacher"]);
  /* … and can put the pupil back again. */
  deliver(S, applyControl(S.allowed.guide, "back", { today: dayPlus(D0, 6) }).next);
  assert.deepEqual(S.allowed.guide, { back: dayPlus(D0, 6) });
  assert.equal(guideOf(S).on, true);

  /* "Leyfa nemandanum að velja sjálfur aftur": the way back is cleared. The
     pupil's old opening does not come back with it — they may choose again. */
  S = pupil(8);
  walk(S, 2);
  openEverything(S, dayPlus(D0, 1));
  deliver(S, applyControl(null, "back", { today: dayPlus(D0, 2) }).next);
  const r = applyControl(S.allowed.guide, "free", { today: dayPlus(D0, 4) });
  assert.deepEqual(r, { next: { free: dayPlus(D0, 4) }, changed: true });
  deliver(S, r.next);
  assert.equal(guideOf(S).back, null);
  assert.equal(guideOf(S).on, true, "the opening from before the way back does not stand again");
  assert.equal(bypassOffered(S, dayPlus(D0, 4)), true, "the pupil may choose again, from that day");
  openEverything(S, dayPlus(D0, 4));
  assert.deepEqual([guideOf(S).on, guideOf(S).openedBy], [false, "pupil"]);
  /* A second press changes nothing; with no way back there is nothing to clear. */
  assert.deepEqual(applyControl(r.next, "free", { today: dayPlus(D0, 5) }), { next: { free: dayPlus(D0, 4) }, changed: false });
  assert.deepEqual(applyControl(null, "free", { today: D0 }), { next: null, changed: false });
  assert.deepEqual(applyControl({ open: D0 }, "free", { today: D0 }), { next: { open: D0 }, changed: false });
  assert.deepEqual(applyControl({ back: D0, front: ["fornofn"] }, "free", { today: D0 }),
    { next: { front: ["fornofn"], free: D0 }, changed: true });
  assert.deepEqual(applyControl(null, "free", { today: "x" }), { error: "day" });
  /* Putting back again takes the freedom away; it is delivered and kept as the others are. */
  assert.deepEqual(applyControl({ free: D0 }, "back", { today: dayPlus(D0, 1) }), { next: { back: dayPlus(D0, 1) }, changed: true });
  assert.deepEqual(applyControl({ free: D0 }, "open", { today: dayPlus(D0, 1) }), { next: { open: dayPlus(D0, 1) }, changed: true });
  assert.deepEqual(cleanControl({ free: D0, back: dayPlus(D0, 1) }), { back: dayPlus(D0, 1) });
  assert.deepEqual(cleanControl({ free: dayPlus(D0, 1), back: D0 }), { free: dayPlus(D0, 1) });
  assert.deepEqual(sanitisePolicy({ guide: { free: D0 } }).guide, { free: D0 });
});

test("the pupil's option is offered only where the guide holds something back", () => {
  assert.equal(bypassOffered(null, D0), false);
  assert.equal(bypassOffered(pupil(8, false), D0), false, "no record: nothing guide-related");
  const S = pupil(8);
  assert.equal(bypassOffered(S, D0), true);
  assert.equal(bypassOffered(S, null), false);
  assert.equal(bypassOffered(deliver(pupil(8), { open: D0 }), dayPlus(D0, 1)), false);
});

/* ---------- the teacher's line ------------------------------------------------------ */

test("the teacher's line is the line of the pupil's own map, from the full policy", () => {
  assert.equal(pupilLine(pupil(8, false), fullPolicy(pupil(8, false))), null, "no record: nothing is shown");
  const S = pupil(8);
  const m = computePath(fullPolicy(S)).m;
  let l = pupilLine(S, fullPolicy(S));
  assert.deepEqual([l.on, l.opened, l.n, l.m, l.finished, l.front], [true, false, 1, m, false, null]);
  assert.equal(l.line, `Kynningaráfangi 1 af ${m} · Næst: Nafnorð`);
  walk(S, 6);
  const st = standing(S, fullPolicy(S), null);
  l = pupilLine(S, fullPolicy(S));
  assert.equal(l.n, 7);
  /* …and a sitting of the moved flokkur played moves the number on by one. */
  const T = JSON.parse(JSON.stringify(S));
  walk(T, 1);
  assert.equal(pupilLine(T, fullPolicy(T)).n, 8);
  assert.match(l.line, new RegExp(`^Kynningaráfangi 7 af ${m} · Næst: \\S`));
  assert.equal(l.line, mapModel(st.path, mapStanding(S, st)).line);

  /* A flokkur moved to the front is what comes next, and is named while it is ahead. */
  deliver(S, { front: ["stafsetning"] });
  l = pupilLine(S, fullPolicy(S));
  assert.equal(l.front, "stafsetning");
  assert.equal(l.line, `Kynningaráfangi 7 af ${l.m} · Næst: Stafsetning`, "six sittings in is not \"Kynningaráfangi 1\" because the path now begins elsewhere");
  assert.equal(l.n, 7);
  /* M does not shrink; it is the sittings done and those left on the path as it is now. */
  const moved = standing(S, fullPolicy(S), null);
  assert.ok(l.m >= m);
  assert.equal(l.m, Math.max(m, 6 + moved.path.sittings.filter((x) => (moved.no.get(x.id) || 0) >= 7).length));
  /* The pupil's own home screen and map say the same number (fixed at the
     source: core/guide-record.js `standing`, core/guide-map.js `mapModel`). */
  assert.equal(moved.n, 7);
  assert.equal(mapModel(moved.path, mapStanding(S, moved)).label, `Kynningaráfangi 7 af ${l.m}`);
  const stops = mapModel(moved.path, mapStanding(S, moved)).groups.flatMap((g) => g.stops);
  assert.deepEqual(stops.map((x) => x.n), [...stops.map((x) => x.n)].sort((a, b) => a - b), "the road is in the pupil's order");
  assert.equal(stops.find((x) => x.state === "next").n, 7);
  assert.ok(stops.filter((x) => x.n < 7).every((x) => x.state === "done"));
  /* …and a sitting of the moved flokkur played moves the number on by one. */
  const S2 = JSON.parse(JSON.stringify(S));
  walk(S2, 1);
  assert.equal(pupilLine(S2, fullPolicy(S2)).n, 8);
  assert.equal(planSitting(S, fullPolicy(S), D0).guide.skill, "stafsetning");
  /* Opened: who did it, and no sitting. */
  deliver(S, { open: D0 });
  l = pupilLine(S, fullPolicy(S));
  assert.deepEqual([l.on, l.opened, l.openedBy, l.line], [false, true, "teacher", TEXTS.control.teacher.openedTeacher]);
  deliver(S, null);
  openEverything(S, D0);
  assert.equal(pupilLine(S, fullPolicy(S)).line, TEXTS.control.teacher.openedPupil);
  /* The line carries no day. */
  assert.doesNotMatch(JSON.stringify(pupilLine(S, fullPolicy(S))), /\d{4}-\d{2}-\d{2}/);
});

test("the map's standing agrees with the record's: a sitting with a type not met is ahead, wherever it stands", () => {
  const S = pupil(8);
  walk(S, 5);
  /* One type of the second sitting is taken out of the record, as if the
     app had since put it there: that sitting is ahead again — not passed
     over — and comes next; the pupil has done four. */
  const second = computePath(fullPolicy(S)).sittings[1];
  delete S.guide.done[second.steps[0]];
  const st = standing(S, fullPolicy(S), null);
  assert.deepEqual([st.n, st.m], [5, computePath(fullPolicy(S)).m]);
  assert.equal(st.next.sitting.id, second.id);
  assert.deepEqual(st.next.types, [second.types[0]]);
  const model = mapModel(st.path, mapStanding(S, st));
  assert.deepEqual([model.n, model.done, model.m], [5, 4, st.m]);
  assert.equal(model.groups.flatMap((g) => g.stops).find((x) => x.state === "next").id, second.id);
  assert.equal(pupilLine(S, fullPolicy(S)).n, 5);
  /* Finished by the record is finished on the map. */
  walk(S, 100);
  const end = standing(S, fullPolicy(S), null);
  assert.equal(end.finished, true);
  assert.equal(mapModel(end.path, mapStanding(S, end)).finished, true);
});

/* ---------- the administrator's throwaway pupil ------------------------------------- */

test("a throwaway pupil stands exactly where asked: sittings done, types met and shown, moments explained", () => {
  for (const year of [8, 9, 10]) {
    const pts = previewPoints(year);
    const path = computePath(fullPolicy(pupil(year)));
    assert.equal(pts.m, path.m, `year ${year}`);
    assert.equal(pts.max, pts.m + pts.extra);
    assert.ok(pts.extra >= 1, `year ${year} has no Ný tegund í dag`);
    for (const n of [0, 1, 4, pts.m - 1]) {
      const t = throwawayPupil(year, n, D0);
      const st = standing(t.S, fullPolicy(t.S), D0);
      assert.deepEqual([t.n, t.m, t.extra, t.max], [n, pts.m, 0, pts.max], `year ${year}, ${n}`);
      assert.equal(st.n, n + 1, `year ${year}: after ${n} sittings the next is ${n + 1}`);
      assert.equal(st.next.sitting.id, path.sittings[n].id);
      /* Before the first sitting the welcome is still to come; after it nothing is owed. */
      assert.deepEqual(st.owed, n ? [] : path.start, "everything up to there has been explained");
      assert.equal(st.away, false);
      for (const s of path.sittings.slice(0, n)) for (const ty of s.types) {
        assert.ok(st.met.has(ty), `${ty} is not met`);
        assert.ok(hasSeenType(t.S, ty), `${ty} would open with its worked example again`);
      }
      for (const ty of st.next.types) assert.ok(!hasSeenType(t.S, ty), `${ty} is new and already shown`);
      /* The sitting can be played: a plan with the new types first. */
      const plan = planSitting(t.S, fullPolicy(t.S), D0);
      assert.equal(plan.guide.n, n + 1);
      assert.deepEqual(plan.guide.types, st.next.types);
    }
  }
});

test("a throwaway pupil past the last sitting: a session of Ný tegund í dag for each step, and the next group due", () => {
  const pts = previewPoints(8);
  const end = throwawayPupil(8, pts.m, D0);
  let st = standing(end.S, fullPolicy(end.S), D0);
  assert.equal(st.finished, true);
  assert.ok(st.today && st.today.types.length >= 1, "the first group of Ný tegund í dag is due");
  const first = st.today.types;

  const one = throwawayPupil(8, pts.m + 1, D0);
  assert.deepEqual([one.n, one.extra], [pts.m + 1, 1]);
  st = standing(one.S, fullPolicy(one.S), D0);
  for (const ty of first) assert.ok(st.met.has(ty));
  assert.ok(st.today, "the next group is due");
  assert.ok(!st.today.types.some((ty) => first.includes(ty)));

  /* The last point, and anything beyond it: nothing left to arrive. */
  for (const n of [pts.max, pts.max + 7, Infinity]) {
    const last = throwawayPupil(8, n, D0);
    assert.equal(last.n, pts.max);
    const s = standing(last.S, fullPolicy(last.S), D0);
    assert.deepEqual([s.finished, s.today, s.queue.length], [true, null, 0]);
  }
  /* No day of the record is today or later. */
  const days = [...Object.values(one.S.guide.done).map((x) => x.d), ...Object.values(one.S.guide.told), one.S.guide.from];
  assert.ok(days.every((d) => d < D0), "a step is dated today");
  assert.equal(throwawayPupil(7, 0, D0), null);
  assert.equal(throwawayPupil(8, 0, "today"), null);
  assert.equal(throwawayPupil(8, -3, D0).n, 0);
});

test("a throwaway pupil has been offered what a pupil at that point was offered, and nothing of the point itself", async () => {
  const { wasOffered } = await import("../../src/js/core/guide-record.js");
  const { yearDue } = await import("../../src/js/core/guide-flow.js");
  const pts = previewPoints(8);
  const offered = (t) => ["parts", "parts2", "year", "closing"].filter((w) => wasOffered(t.S, w));
  assert.deepEqual(offered(throwawayPupil(8, 0, D0)), [], "point 0: the welcome and nothing else is ahead");
  assert.deepEqual(offered(throwawayPupil(8, 1, D0)), ["parts"], "the first round of the parts in sitting 1");
  assert.deepEqual(offered(throwawayPupil(8, 2, D0)), ["parts"], "sitting 2 has the tour of the tabs: no pointers (review N3)");
  assert.deepEqual(offered(throwawayPupil(8, 3, D0)), ["parts", "parts2"], "the second round in sitting 3, the first with nothing before it");
  /* The year: due at rest at the first point where the first three flokkar
     are done — shown there, and never again at a later point. */
  let due = null;
  for (let n = 1; n <= pts.m; n++) {
    const t = throwawayPupil(8, n, D0);
    const st = standing(t.S, fullPolicy(t.S), D0);
    if (yearDue(t.S, st)) { due = n; break; }
    if (wasOffered(t.S, "year")) assert.fail(`the year was offered before it was due (point ${n})`);
  }
  assert.ok(due && due < pts.m, "the year comes due on the path");
  for (const n of [due + 1, pts.m]) {
    const t = throwawayPupil(8, n, D0);
    assert.ok(wasOffered(t.S, "year"), `point ${n}: the year would be offered again`);
  }
  /* The closing: at rest after the last sitting, not before; past it, it has been shown. */
  assert.ok(!wasOffered(throwawayPupil(8, pts.m, D0).S, "closing"), "point m: the closing is still to come");
  assert.ok(wasOffered(throwawayPupil(8, pts.m + 1, D0).S, "closing"), "a day of Ný tegund í dag: the closing was shown");
});

/* ---- review N4: the teacher is told where a moved flokkur really comes ---- */

test("where a flokkur moved to the front comes is computed by the pupil's own road, and the teacher is told it", async () => {
  const { frontLands, frontSays } = await import("../../src/js/core/guide-control.js");
  const C = TEXTS.control.teacher;
  /* After sitting 1 of year 8, Frásögn would bring a second new answer
     layout in sitting 2: it comes in sitting 3. Nafnorð is next anyway. */
  const one = throwawayPupil(8, 1, D0).S;
  const P = fullPolicy(one);
  assert.equal(frontLands(one, P, "frasogn"), 3);
  assert.equal(frontLands(one, P, "nafnord"), 2);
  /* What the move then does is exactly that. */
  const moved = { ...one, allowed: { ...one.allowed, guide: { front: ["frasogn"] } } };
  const st = standing(moved, fullPolicy(moved), null);
  assert.equal(st.path.sittings.find((s) => s.skill === "frasogn").n, 3);
  assert.equal(st.next.sitting.skill, "nafnord");
  /* The teacher's line after the move says it. */
  assert.equal(pupilLine(moved, fullPolicy(moved)).line, "Kynningaráfangi 2 af 19 · Næst: Nafnorð · Frásögn í kynningaráfanga 3");
  /* A pupil's very first sitting is never displaced: before it, everything
     else lands in sitting 2 at the earliest. */
  const zero = throwawayPupil(8, 0, D0).S;
  assert.ok(FRONT_SKILLS.every((s) => { const n = frontLands(zero, fullPolicy(zero), s); return n === null || n >= (s === "nafnord" ? 1 : 2); }));
  /* A flokkur whose guided sittings are behind is not moved: null. */
  const six = throwawayPupil(8, 6, D0).S;
  assert.equal(frontLands(six, fullPolicy(six), "nafnord"), null);
  /* No record, or everything open: nothing to say. */
  assert.equal(frontLands(blankState(), fullPolicy(blankState()), "frasogn"), null);

  /* The question's line, for one pupil and for the group. */
  const g = (n, lands) => ({ name: "Ari", guide: { on: true, n, lands } });
  assert.equal(frontSays("frasogn", [g(2, { frasogn: 3 })]), "Ari fær flokkinn Frásögn í kynningaráfanga 3, eins fljótt og hægt er án þess að of margt nýtt komi í einu.");
  assert.equal(frontSays("nafnord", [g(2, { nafnord: 2 })]), "Ari fær flokkinn Nafnorð í næsta kynningaráfanga, númer 2.");
  assert.equal(frontSays("nafnord", [g(7, {})]), fillTextOf(C.frontDone, { skill: "Nafnorð", name: "Ari" }));
  assert.equal(frontSays(null, [g(2, {})]), C.frontNone);
  assert.equal(frontSays("frasogn", [g(2, { frasogn: 2 }), g(5, { frasogn: 5 })], { all: true }), "Frásögn verður næsti kynningaráfangi hjá hverjum nemanda.");
  assert.equal(frontSays("frasogn", [g(2, { frasogn: 3 }), g(5, { frasogn: 5 })], { all: true }),
    "Frásögn kemur í næsta eða þarnæsta kynningaráfanga hjá hverjum nemanda, eins fljótt og hægt er án þess að of margt nýtt komi í einu.");
  assert.equal(frontSays("frasogn", [g(2, { frasogn: 4 }), g(9, {})], { all: true }),
    "Frásögn kemur innan 3 kynningaráfanga hjá hverjum nemanda, eins fljótt og hægt er án þess að of margt nýtt komi í einu. Hjá 1 af 2 er flokkurinn þegar kominn.");
  /* Before `lands` has arrived (it is asked for when the picker opens, D14): nothing is said yet. */
  assert.equal(frontSays("frasogn", [g(2, undefined)]), "");
  assert.equal(frontSays("frasogn", [g(2, { frasogn: 3 }), g(5, undefined)], { all: true }), "");
  /* The old promise is gone from the question. */
  assert.ok(!/verður næsti kynningaráfangi/.test(C.askFront) && !/verður næsti kynningaráfangi/.test(C.askFrontAll));
});

function fillTextOf(t, v) { return t.replace(/\{(\w+)\}/g, (_, k) => String(v[k])); }
