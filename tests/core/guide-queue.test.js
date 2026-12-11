/* The queue of teaching moments (#283, spec #278 §4): what an event means
   for a pupil standing where they stand, what waits, and how many a
   sitting may show — and that the queue survives a reload and merges. */

import test from "node:test";
import assert from "node:assert/strict";
import { blankState, fullPolicy } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { DECLARATIONS } from "../../src/js/core/guide.js";
import { FEATURES } from "../../src/js/core/features.js";
import { LIMITS } from "../../src/js/core/guide-tuning.js";
import { startGuide, standing, markSitting, markExplained, featureOpen, cleanRecord, mergeRecords, guideSlice,
  openEverything } from "../../src/js/core/guide-record.js";
import { HOW, EVENTS, featureOfEvent, needsMet, budget, waiting, dueAtRest, fire, noteShown, restful, sittingKey }
  from "../../src/js/core/guide-queue.js";

const D0 = "2027-01-04";
function pupil(year = 8, guide = true) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  if (guide) startGuide(S, D0);
  return S;
}
const P = (S) => fullPolicy(S);
const at = (S, day = D0) => standing(S, P(S), day);
/** Play `k` sittings as the screen does: the scheduled moments shown, the types met. */
function walk(S, k, day = D0) {
  for (let i = 0; i < k; i++) {
    const st = at(S, day);
    if (!st.next) break;
    for (const m of [...st.path.start, st.next.before, st.next.after]) if (m) noteShown(S, P(S), m, day, { scheduled: true });
    markSitting(S, st.next.types, day);
  }
}

test("every declared event belongs to one feature, and every feature with an event says how it is shown", () => {
  const events = EVENTS();
  assert.equal(new Set(events).size, events.length, "two features share an event");
  for (const f of FEATURES.filter((x) => x.event)) {
    assert.equal(featureOfEvent(f.event), f.id);
    assert.ok(["rest", "place", "now"].includes(HOW[f.id]), `${f.id}: HOW in core/guide-queue.js`);
  }
  for (const id of Object.keys(HOW)) assert.ok(FEATURES.some((f) => f.id === id && f.event), `HOW.${id}: no such feature with an event`);
  assert.equal(featureOfEvent("no.such"), null);
});

test("without a guide an event means nothing, and nothing waits", () => {
  const S = pupil(8, false);
  assert.deepEqual(fire(S, P(S), "badge.won", D0), { state: "open", moment: null, feature: "merki" });
  assert.equal(S.guide, null);
  assert.equal(dueAtRest(S, P(S), D0), null);
  const T = pupil(8);
  openEverything(T, D0);
  assert.equal(fire(T, P(T), "badge.won", D0).state, "open");
});

test("an event for a feature whose needs are not met is silent, and writes nothing", () => {
  const S = pupil(8);
  /* A badge in the first sitting: Merki needs the tabs. */
  assert.equal(needsMet(at(S), "merki"), false);
  assert.equal(fire(S, P(S), "badge.won", D0).state, "silent");
  assert.equal(S.guide.pend, undefined);
  assert.equal(featureOpen(S, "merki"), false, "silent: the surface stays away");
  /* Þrjár í röð needs Villurnar mínar. */
  assert.equal(fire(S, P(S), "threeinrow.offered", D0).state, "silent");
  /* A hard word needs Orðin mín. */
  assert.equal(fire(S, P(S), "hardword.first", D0).state, "silent");
});

test("once its needs are met the event queues the moment; it is shown at rest, once, and then the feature is open", () => {
  const S = pupil(8);
  walk(S, 2);                                       // the tabs are explained before sitting 2
  assert.equal(featureOpen(S, "flipar"), true);
  assert.equal(needsMet(at(S), "merki"), true);
  const r = fire(S, P(S), "badge.won", D0);
  assert.deepEqual(r, { state: "queued", moment: "feature:merki", feature: "merki" });
  assert.deepEqual(S.guide.pend, { "feature:merki": D0 });
  assert.equal(featureOpen(S, "merki"), false, "queued is not explained");
  /* A second badge the next day does not move it in the queue. */
  fire(S, P(S), "badge.won", "2027-01-05");
  assert.equal(S.guide.pend["feature:merki"], D0);
  assert.equal(dueAtRest(S, P(S), D0), "feature:merki");
  assert.equal(noteShown(S, P(S), "feature:merki", D0), true);
  assert.equal(featureOpen(S, "merki"), true);
  assert.equal(S.guide.pend, undefined, "explained: no longer waiting");
  assert.equal(fire(S, P(S), "badge.won", D0).state, "open");
  assert.equal(dueAtRest(S, P(S), D0), null);
});

/** What a sitting may show besides its own moment. */
const ROOM = LIMITS.momentsPerSitting - LIMITS.scheduledPerSitting;
/** Moments shown outside the sitting's own, to use up its room. */
const useRoom = (S, n, day = D0) => ["feature:merki", "feature:einvigi", "feature:bjorgun", "feature:ritun_vikunnar"]
  .slice(0, n).forEach((m) => noteShown(S, P(S), m, day));

test("at most LIMITS.momentsPerSitting in a sitting: the scheduled one and those that waited; the rest wait, oldest first", () => {
  const events = [["badge.won", D0, "feature:merki"], ["pattern.first", "2027-01-05", "feature:villurnar_minar"],
    ["teamduel.started", "2027-01-06", "feature:lidaeinvigi"]];
  assert.ok(ROOM >= 1 && ROOM < events.length, "the test fires one event more than a sitting has room for");
  const fired = events.slice(0, ROOM + 1);
  const S = pupil(8);
  walk(S, 2);
  for (const [e, day] of [...fired].reverse()) fire(S, P(S), e, day);
  assert.deepEqual(waiting(S, at(S)), fired.map((x) => x[2]), "by the day of the event");
  assert.equal(budget(S, at(S), D0), ROOM);
  for (let k = 0; k < ROOM; k++) noteShown(S, P(S), dueAtRest(S, P(S), D0), D0);
  assert.equal(budget(S, at(S), D0), 0);
  assert.equal(dueAtRest(S, P(S), D0), null, "the last waits for the next sitting");
  const last = fired[ROOM][2];
  assert.deepEqual(waiting(S, at(S)), [last]);
  /* The sitting's own moment is not counted against it … */
  const before = at(S);
  for (const m of [before.next.before, before.next.after]) if (m) noteShown(S, P(S), m, D0, { scheduled: true });
  assert.equal(budget(S, at(S), D0), 0);
  /* … and the next sitting has room again. */
  markSitting(S, before.next.types, D0);
  assert.notEqual(sittingKey(at(S), D0), sittingKey(before, D0));
  assert.equal(budget(S, at(S), D0), ROOM);
  assert.equal(dueAtRest(S, P(S), D0), last);
});

test("a moment whose place on the path has passed unshown waits before anything an event asked for", () => {
  const S = pupil(8);
  walk(S, 2);
  /* Sitting 3 played, its after-moment (XP) never shown: the pupil left by a tab. */
  const st = at(S);
  const owed = st.next.after;
  assert.ok(owed, "sitting 3 of year 8 has a moment after it");
  markSitting(S, st.next.types, D0);
  fire(S, P(S), "badge.won", D0);
  assert.deepEqual(waiting(S, at(S)), [owed, "feature:merki"]);
  assert.equal(dueAtRest(S, P(S), D0), owed);
});

test("a feature explained where its element is: shown now if the sitting has room, silent if not, never queued", () => {
  const S = pupil(8);
  const r = fire(S, P(S), "retry.first", D0);
  assert.deepEqual(r, { state: "show", moment: "feature:annad_taekifaeri", feature: "annad_taekifaeri" });
  assert.equal(S.guide.pend, undefined);
  /* Not shown after all (the caller lost its turn): it comes again. */
  assert.equal(fire(S, P(S), "retry.first", D0).state, "show");
  noteShown(S, P(S), r.moment, D0);
  assert.equal(featureOpen(S, "annad_taekifaeri"), true);
  assert.equal(featureOpen(S, "upprifjun"), true, "explained together");
  /* The room is used: another place-feature stays silent in this sitting. */
  useRoom(S, ROOM - 1);
  markExplained(S, "feature:villurnar_minar", D0);
  assert.equal(needsMet(at(S), "thrjar_i_rod"), true);
  assert.equal(fire(S, P(S), "threeinrow.offered", D0).state, "silent");
  walk(S, 1);
  assert.equal(fire(S, P(S), "threeinrow.offered", D0).state, "show");
});

test("what a teacher started is explained at once and counts against nothing", () => {
  const S = pupil(8);
  noteShown(S, P(S), "feature:annad_taekifaeri", D0);              // the sitting's room is used
  useRoom(S, ROOM - 1);
  assert.equal(budget(S, at(S), D0), 0);
  const r = fire(S, P(S), "live.started", D0);
  assert.equal(r.state, "show");
  noteShown(S, P(S), r.moment, D0, { free: true });
  assert.equal(featureOpen(S, "lifandi_umferd"), true);
  assert.deepEqual(S.guide.trig, { k: sittingKey(at(S), D0), n: ROOM });
  /* A team duel can wait: it is queued. */
  assert.equal(fire(S, P(S), "teamduel.started", D0).state, "queued");
});

test("the needs are read from the record: features, skills done, types met", () => {
  const S = pupil(8);
  let st = at(S);
  assert.equal(needsMet(st, "lota_dagsins"), false, "skillsDone:3");
  assert.equal(needsMet(st, "blandad"), false, "explained with Lota dagsins: its needs");
  assert.equal(needsMet(st, "einvigi"), false);
  assert.equal(needsMet(st, "ordin_min"), false, "skill:ordaford");
  assert.equal(needsMet(st, "annad_taekifaeri"), true);
  assert.equal(needsMet(st, "not-a-feature"), true);
  const done3 = st.path.skills[2].done;
  walk(S, done3);
  st = at(S);
  assert.equal(needsMet(st, "lota_dagsins"), true);
  assert.equal(needsMet(st, "einvigi"), true, "the tabs and three types");
  assert.equal(needsMet(st, "ordin_min"), false);
  walk(S, 100);
  assert.equal(at(S).finished, true);
  for (const f of DECLARATIONS.features) assert.equal(needsMet(at(S), f.id), true, f.id);
  assert.equal(needsMet(standing(pupil(8, false), P(S), D0), "merki"), true, "no guide: nothing is needed");
});

test("after the guided part a day is the stretch the count belongs to", () => {
  const S = pupil(8);
  walk(S, 100);
  assert.equal(at(S).finished, true);
  /* Team duels have no place on the path: only their event brings them. */
  assert.equal(fire(S, P(S), "teamduel.started", D0).state, "queued");
  assert.equal(fire(S, P(S), "live.started", D0).state, "show");
  noteShown(S, P(S), "feature:lidaeinvigi", D0);
  /* Nothing is scheduled after the last sitting: a day has room for all of LIMITS.momentsPerSitting. */
  assert.equal(budget(S, at(S), D0), LIMITS.momentsPerSitting - 1);
  assert.equal(budget(S, at(S, "2027-01-05"), "2027-01-05"), LIMITS.momentsPerSitting);
});

test("the queue is saved with the record, survives a reload and merges across devices", () => {
  const S = pupil(8);
  walk(S, 2);
  fire(S, P(S), "badge.won", "2027-01-06");
  noteShown(S, P(S), "feature:annad_taekifaeri", D0);
  const saved = JSON.parse(JSON.stringify(S.guide));
  const back = cleanRecord(saved);
  assert.deepEqual(back.pend, { "feature:merki": "2027-01-06" });
  assert.deepEqual(back.trig, saved.trig);
  /* A reload: the same thing is due, and the room is still used. */
  const R = pupil(8); R.guide = back;
  assert.equal(budget(R, at(R), D0), ROOM - 1);
  assert.deepEqual(waiting(R, at(R)), ["feature:merki"]);

  /* Another device asked for it earlier, and for something else. */
  const other = JSON.parse(JSON.stringify(saved));
  other.pend = { "feature:merki": "2027-01-05", "feature:villurnar_minar": "2027-01-07" };
  let m = mergeRecords(saved, other);
  assert.deepEqual(m.pend, { "feature:merki": "2027-01-05", "feature:villurnar_minar": "2027-01-07" });
  /* Explained on one device is not waiting on the merged one. */
  other.told["feature:merki"] = "2027-01-07";
  m = mergeRecords(saved, other);
  assert.deepEqual(m.pend, { "feature:villurnar_minar": "2027-01-07" });
  /* The count: the higher of the same stretch, this device's of another. */
  assert.deepEqual(mergeRecords({ ...saved, trig: { k: "s:x", n: 1 } }, { ...saved, trig: { k: "s:x", n: 2 } }).trig, { k: "s:x", n: 2 });
  assert.deepEqual(mergeRecords({ ...saved, trig: { k: "s:x", n: 1 } }, { ...saved, trig: { k: "s:y", n: 2 } }).trig, { k: "s:x", n: 1 });
  /* The slice keeps both through its cleaner; nonsense is dropped. */
  const c = guideSlice.clean({ ...saved, pend: { "feature:merki": "2027-01-05", bad: "x", "feature:x": 7 }, trig: { k: 3, n: "a" } }, { limit: null });
  assert.deepEqual(c.pend, { "feature:merki": "2027-01-05" });
  assert.equal(c.trig, undefined);
  /* A record from before the queue existed is as it was. */
  const old = cleanRecord({ on: true, from: D0, done: {}, told: {}, last: null, open: null });
  assert.deepEqual(Object.keys(old).sort(), ["done", "from", "last", "on", "open", "told"]);
});

test("at rest is the home screen with nothing on it", () => {
  const rest = { busy: false, question: false, playing: false, modal: false, board: "picker" };
  assert.equal(restful(rest), true);
  for (const k of ["busy", "question", "playing", "modal"]) assert.equal(restful({ ...rest, [k]: true }), false, k);
  assert.equal(restful({ ...rest, board: "summary" }), false);
  assert.equal(restful(null), false);
});
