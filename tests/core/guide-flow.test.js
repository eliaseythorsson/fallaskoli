/* Námsleiðin's flow, the part with no screen (#282): what a sitting shows
   (core/guide-flow.js), the placement a flokkur's first sitting carries
   (core/today.js `planSitting` → core/placement.js), what the home screen
   and the Færnikort say of a pupil on the guide, and when the year is
   offered. ui/sitting.js plays what these return; tools/guide-flow-test.mjs
   holds the screens in a real browser. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { blankState, fullPolicy, effectivePolicy, newSession } from "../../src/js/core/state.js";
import { TEXTS, QUESTION_PARTS, LIMITS } from "../../src/js/core/guide-tuning.js";
import { FEATURES } from "../../src/js/core/features.js";
import { SKILLS } from "../../src/js/core/skills.js";
import { standing, markExplained, wasOffered, noteOffered, offerId, guideOf, cleanRecord, mergeRecords } from "../../src/js/core/guide-record.js";
import { sittingScript, momentBeats, partBeats, homeModel, mapStanding, firstSkillsDone, yearDue, skillmapGuide,
  readingOf, laterSkills, lessonGuide, partsRound, quietBefore } from "../../src/js/core/guide-flow.js";
import { throwawayPupil } from "../../src/js/core/guide-control.js";
import { mapModel } from "../../src/js/core/guide-map.js";
import { computePath, fillText } from "../../src/js/core/guide.js";
import { createPolicy, presetPolicy } from "../../src/js/core/policy.js";
import { planSitting } from "../../src/js/core/today.js";
import { beginPlacing, endPlacing, yearOffer, START } from "../../src/js/core/placement.js";
import { storedLevel, levelRanges, applyRanges, bumpDiff } from "../../src/js/core/difficulty.js";
import { mapOf, teacherMap } from "../../src/js/core/skillmap.js";
import { TOPIC } from "../../src/js/core/run.js";
import { TASKS } from "../../src/js/tasks/index.js";
import { guidePupil, session, sitting, nextDay, lex } from "../guide-sim.js";

const P = (p) => fullPolicy(p.S);
const script = (p) => sittingScript(p.S, P(p), p.day);
/** Play the next sitting as the app does: its flokkur placed when it is the
    flokkur's first (control/session.js → ui/sitting.js `runStarted`). */
function play(p, o = {}) {
  const plan = planSitting(p.S, P(p), p.day);
  applyRanges(p.sess, levelRanges(P(p), TASKS, lex.sentences));
  if (plan && plan.guide.place) beginPlacing(p.S, p.sess, plan.guide.place, { year: 8, now: 1 });
  /* The helper does not settle answers; the level moves as core/answer.js
     `settle` moves it. */
  const say = o.answer || (() => true);
  const out = sitting(p, { ...o, answer: (t, i) => { const ok = say(t, i); bumpDiff(p.sess, p.S, t.skill, ok, 10 + i); return ok; } });
  endPlacing(p.sess);
  return { out, plan };
}

test("the first sitting's script: label, button and note come from the path", () => {
  const p = guidePupil(8);
  const sc = script(p);
  const st = standing(p.S, P(p), p.day);
  assert.equal(sc.n, 1);
  assert.equal(sc.m, st.path.m);
  assert.equal(sc.label, `Áfangi 1 af ${st.path.m}`);
  assert.equal(sc.button, `Áfangi 1 af ${st.path.m}: ${sc.what}`);
  assert.equal(sc.what, SKILLS.find((s) => s.id === st.path.sittings[0].skill).nm);
  assert.equal(sc.types.length, LIMITS.newTypesFirstSitting);
  assert.ok(sc.note.includes(sc.types[0].name), sc.note);
  assert.equal(sc.away, false);
  assert.equal(sc.practice, true);
  assert.equal(sc.after, st.path.sittings[0].after);
  /* Nobody without a guide has a script. */
  assert.equal(sittingScript(blankState(), fullPolicy(blankState()), p.day), null);
});

test("the plan of a flokkur's first sitting places it; no other sitting does", () => {
  const p = guidePupil(8);
  const st = standing(p.S, P(p), p.day);
  const seen = [];
  for (let k = 0; k < 6; k++) {
    const s = standing(p.S, P(p), p.day).next.sitting;
    const { plan } = play(p);
    seen.push([s.n, s.opens, plan.guide.place]);
    assert.equal(plan.guide.place, s.opens ? s.skill : null, `sitting ${s.n}`);
    assert.equal(plan.guide.after, s.after, `sitting ${s.n}: the moment after`);
    assert.equal(plan.guide.read || null, s.read || null, `sitting ${s.n}: the Lesefni page`);
  }
  assert.ok(seen.some((x) => x[1]) && seen.some((x) => !x[1]), "both kinds were played");
  assert.equal(st.path.sittings[0].opens, true);
});

test("a strong pupil ends a flokkur's first sitting high, a weak one is not pushed up, and the next flokkur starts near", () => {
  const strong = guidePupil(8);
  play(strong, { answer: () => true });
  const first = standing(strong.S, P(strong), strong.day).path.sittings[0].skill;
  assert.ok(storedLevel(strong.S, first) >= START[8] + 2, `strong: ${storedLevel(strong.S, first)}`);

  const weak = guidePupil(8);
  play(weak, { answer: () => false });
  assert.equal(storedLevel(weak.S, first), 1);
  assert.equal(standing(weak.S, P(weak), weak.day).n, 2, "a poor result still advances");

  /* On to the second flokkur: it starts from where the first ended, a little under. */
  for (const p of [strong, weak]) {
    let s;
    while ((s = standing(p.S, P(p), p.day).next.sitting) && !(s.opens && s.skill !== first)) play(p, { answer: () => p === strong });
    const general = storedLevel(p.S, first);
    const plan = planSitting(p.S, P(p), p.day);
    applyRanges(p.sess, levelRanges(P(p), TASKS, lex.sentences));
    const mark = beginPlacing(p.S, p.sess, plan.guide.place, { year: 8, now: 5 });
    endPlacing(p.sess);
    assert.ok(Math.abs(mark.from - general) <= 1, `${p === strong ? "strong" : "weak"}: ${mark.from} beside ${general}`);
    assert.ok(mark.from <= general, "never above the general level");
  }
});

test("only a sitting played to the end advances; leaving midway does not", () => {
  const p = guidePupil(8);
  const before = script(p);
  const left = session(p, TOPIC.GUIDE, { limit: 4 });
  assert.equal(left.noted.kind, null);
  assert.deepEqual(script(p).types, before.types, "the same sitting, the same new types");
  assert.equal(script(p).n, 1);
  play(p);
  assert.equal(script(p).n, 2);
});

test("the Lesefni page is offered where the path says, by its own name", () => {
  const p = guidePupil(8);
  let offered = 0;
  for (let k = 0; k < 8; k++) {
    const s = standing(p.S, P(p), p.day).next.sitting;
    const sc = script(p);
    if (s.read) {
      offered++;
      assert.deepEqual([sc.read.skill, sc.read.id], [s.read, readingOf(s.read).id]);
      assert.equal(sc.read.title, TEXTS.sitting.readTitle.replace("{what}", readingOf(s.read).nm));
    } else assert.equal(sc.read, null, `sitting ${s.n}`);
    play(p);
  }
  assert.ok(offered >= 2, "the first eight sittings offer a page more than once");
  assert.equal(readingOf("no-such"), null);
});

test("the 14-day rule: a refresher says so, has nothing new, places nothing and does not advance", () => {
  const p = guidePupil(8);
  play(p); play(p);
  const n = script(p).n;
  nextDay(p, LIMITS.daysAway);
  const sc = script(p);
  assert.equal(sc.away, true);
  assert.equal(sc.note, TEXTS.home.refresher);
  assert.deepEqual([sc.types, sc.before, sc.after, sc.read], [[], null, null, null]);
  assert.equal(sc.n, n, "still the same sitting");
  const { plan, out } = play(p);
  assert.deepEqual([plan.guide.away, plan.guide.place, plan.guide.types], [true, null, []]);
  assert.equal(out.noted.away, true);
  assert.deepEqual(out.noted.met, []);
  const next = script(p);
  assert.deepEqual([next.n, next.away], [n, false], "played: the sitting itself is next, and it is no longer a refresher");
});

test("a moment's beats are the feature's own words and target; question parts likewise", () => {
  const p = guidePupil(8);
  const path = standing(p.S, P(p), p.day).path;
  for (const m of path.moments) {
    const beats = momentBeats(path, m.id);
    assert.equal(beats.length, m.features.length, m.id);
    beats.forEach((b, i) => {
      const f = FEATURES.find((x) => x.id === m.features[i]);
      assert.deepEqual([b.kind, b.target, b.title, b.text, b.feature],
        ["spotlight", f.target, TEXTS.features[f.id].nm, TEXTS.features[f.id].text, f.id]);
    });
  }
  assert.deepEqual(momentBeats(path, null), []);
  assert.deepEqual(partBeats("before").map((b) => b.target), QUESTION_PARTS.filter((x) => x.when === "before" && x.round === 1).map((x) => `question.${x.id}`));
  assert.deepEqual(partBeats("after").map((b) => b.part), ["explain"]);
  /* Sitting 1 carries much: at most two pointers before its first answer,
     the rest on the first question of the next sitting (review M1). */
  assert.ok(partBeats("before", 1).length <= 2, `sitting 1: ${partBeats("before", 1).map((b) => b.part)}`);
  assert.deepEqual(partBeats("before", 2).map((b) => b.part), ["lesson", "flag"]);
  assert.deepEqual(partBeats("after", 2), []);
  assert.deepEqual(QUESTION_PARTS.map((x) => x.id).sort(), Object.keys(TEXTS.parts).sort(), "every part is pointed at in some round");
});

test("the home screen: what is not open yet is named with the sitting that opens it", () => {
  const p = guidePupil(8);
  const h0 = homeModel(p.S, P(p), p.day);
  const path = h0.standing.path;
  assert.equal(h0.on, true);
  assert.equal(h0.script.n, 1);
  const onPath = [...new Set(path.sittings.map((s) => s.skill).filter(Boolean))];
  assert.deepEqual(h0.later.map((l) => l.skill), onPath.slice(1),
    "before the first sitting every flokkur of the path waits, but the one the main button opens");
  for (const l of h0.later) {
    assert.equal(l.n, path.sittings.find((s) => s.skill === l.skill).n);
    assert.equal(l.text, TEXTS.home.opens.replace("{n}", l.n));
    assert.ok(P(p).skill(l.skill), `${l.skill} is promised though the pupil's year does not have it`);
  }
  play(p);
  const h1 = homeModel(p.S, P(p), p.day);
  assert.deepEqual(h1.later.map((l) => l.skill), onPath.slice(1));
  /* When the next sitting opens the second flokkur, that one no longer waits either. */
  while (standing(p.S, P(p), p.day).next.sitting.skill === onPath[0]) play(p);
  assert.deepEqual(homeModel(p.S, P(p), p.day).later.map((l) => l.skill), onPath.slice(2));
  /* No guide: nothing waits, no script. */
  const none = homeModel(blankState(), fullPolicy(blankState()), p.day);
  assert.deepEqual([none.on, none.script, none.later], [false, null, []]);
  assert.deepEqual(laterSkills(none.standing), []);
});

test("the map reads the record: done, next, later", () => {
  const p = guidePupil(8);
  play(p); play(p);
  const st = standing(p.S, P(p), p.day);
  const m = mapModel(st.path, mapStanding(p.S, st));
  assert.deepEqual([m.done, m.n, m.finished], [2, 3, false]);
  assert.equal(m.label, `Áfangi 3 af ${st.m}`);
});

test("the year is due when the first three flokkar are done, and is offered once", () => {
  const p = guidePupil(8);
  const path = standing(p.S, P(p), p.day).path;
  const order = [...new Set(path.sittings.map((s) => s.skill).filter(Boolean))].slice(0, 3);
  const lastOfThird = path.sittings.filter((s) => s.skill === order[2]).find((s) => s.closes).n;
  for (let n = 1; n <= lastOfThird; n++) {
    assert.equal(firstSkillsDone(standing(p.S, P(p), p.day)), null, `before sitting ${n}`);
    play(p, { answer: () => true });
  }
  const st = standing(p.S, P(p), p.day);
  assert.deepEqual(firstSkillsDone(st), order);
  assert.deepEqual(yearDue(p.S, st), order);
  assert.equal(yearOffer(p.S, { skills: order, chosen: 8 }), 9, "everything right in three flokkar: the next year fits");
  assert.equal(wasOffered(p.S, "year"), false);
  assert.equal(noteOffered(p.S, "year", p.day), true);
  assert.equal(wasOffered(p.S, "year"), true);
  assert.equal(yearDue(p.S, standing(p.S, P(p), p.day)), null);
  /* It is a mark among the moments: it survives a save, merges as a union,
     and is nobody's feature. */
  assert.ok(guideOf(p.S).told.has(offerId("year")));
  assert.ok(cleanRecord(JSON.parse(JSON.stringify(p.S.guide))).told[offerId("year")]);
  const other = guidePupil(8);
  assert.ok(mergeRecords(other.S.guide, p.S.guide).told[offerId("year")]);
  assert.ok(!FEATURES.some((f) => `feature:${f.id}` === offerId("year") || `feature:${f.id}` === offerId("parts")));
  assert.ok(!standing(p.S, P(p), p.day).features.has("_year"));
  /* A pupil with no guide is never offered anything of it. */
  assert.equal(wasOffered(blankState(), "year"), true);
});

test("Færnikort: a flokkur that waits is locked with the sitting that opens it, never switched off", () => {
  const p = guidePupil(8);
  play(p);
  const now = Date.parse(p.day + "T12:00:00");
  const st = standing(p.S, P(p), p.day);
  const view = mapOf(p.S, now, effectivePolicy(p.S));
  const first = st.path.sittings[0].skill;
  for (const c of view.cats.filter((x) => !x.planned)) {
    const sit1 = st.path.sittings.find((s) => s.skill === c.id);
    if (c.id === first) {
      assert.equal(c.on, true);
      assert.deepEqual(c.guide, { fresh: true, text: TEXTS.skillmap.fresh }, "the flokkur that has just opened");
    } else if (sit1) {
      assert.equal(c.on, true, `${c.id}: waiting is not switched off`);
      assert.deepEqual(c.guide, { locked: true, n: sit1.n, text: TEXTS.skillmap.opens.replace("{n}", sit1.n) }, c.id);
      for (const g of c.groups) for (const n of g.nodes) assert.ok(n.locked || !n.on || n.later, `${c.id}/${n.id}`);
    } else if (c.id === "namsord") {
      /* Námsorð has no question type of its own: it is the pupil's words,
         and opens with Orðin mín — at the sitting that explains it (#283). */
      const n = st.path.featureAt.ordin_min;
      assert.ok(n > 1);
      assert.deepEqual(c.guide, { locked: true, n, text: TEXTS.skillmap.opens.replace("{n}", n) }, c.id);
    } else {
      /* Not on the path: a flokkur the year does not have (switched off).
         Nothing is promised. */
      assert.equal(c.guide, null, c.id);
    }
  }
  const off = view.cats.filter((c) => !c.planned && !P(p).skill(c.id));
  assert.ok(off.length, "year 8 has flokkar switched off");
  assert.ok(off.every((c) => c.on === false && c.guide === null));
  /* Once Orðin mín has been explained, Námsorð waits for nothing. */
  const q = guidePupil(8);
  markExplained(q.S, "ordin_min", q.day);
  assert.equal(skillmapGuide(q.S, P(q), q.day).lanes.namsord, undefined);
  /* What waits comes after what is open, in the order it opens. */
  const locked = view.cats.filter((c) => c.guide && c.guide.locked).map((c) => c.guide.n);
  assert.deepEqual(locked, [...locked].sort((a, b) => a - b));
  assert.ok(view.cats.findIndex((c) => c.guide && c.guide.locked) > view.cats.findIndex((c) => c.id === first));
  /* In the open flokkur, a node whose types are not met yet says it comes later. */
  const lane = view.cats.find((c) => c.id === first);
  const nodes = lane.groups.flatMap((g) => g.nodes).filter((n) => !n.locked && n.on);
  assert.ok(nodes.some((n) => n.later) && nodes.some((n) => !n.later), "some met, some to come");
});

test("Færnikort: the teacher's copy says the same, from the call the server makes", () => {
  const p = guidePupil(8);
  play(p);
  /* server/server.mjs: teacherMap(S, Date.now(), effectivePolicy(S)). */
  const t = teacherMap(p.S, Date.parse(p.day + "T12:00:00"), effectivePolicy(p.S));
  const mine = mapOf(p.S, Date.parse(p.day + "T12:00:00"), effectivePolicy(p.S));
  assert.deepEqual(t.cats.map((c) => [c.id, c.on, c.guide]), mine.cats.map((c) => [c.id, c.on, c.guide]));
  const waits = t.cats.filter((c) => c.guide && c.guide.locked);
  assert.ok(waits.length > 5);
  assert.ok(waits.every((c) => c.on), "the teacher is not told a waiting flokkur is switched off");
  assert.ok(t.cats.flatMap((c) => c.groups.flatMap((g) => g.nodes)).some((n) => n.later));
});

test("Færnikort: a day later the new flokkur is no longer new; a pupil with no guide sees no such words", () => {
  const p = guidePupil(8);
  play(p);
  const g1 = skillmapGuide(p.S, P(p), p.day);
  const first = Object.keys(g1.lanes).find((k) => g1.lanes[k].fresh);
  assert.ok(first);
  nextDay(p, 2);
  assert.equal(skillmapGuide(p.S, P(p), p.day).lanes[first], undefined);
  const S = blankState();
  assert.equal(skillmapGuide(S, fullPolicy(S), p.day), null);
  const view = mapOf(S, Date.now(), effectivePolicy(S));
  assert.ok(view.cats.every((c) => c.guide == null));
  assert.ok(view.cats.flatMap((c) => c.groups.flatMap((g) => g.nodes)).every((n) => !("later" in n)));
});

test("the new texts: flokkur, never stofa; no number or flokkur name written into a sentence", () => {
  const groups = ["welcome", "home", "sitting", "parts", "year", "skillmap"];
  const all = [];
  const walk = (x, at) => {
    if (typeof x === "string") all.push([at, x]);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) walk(v, `${at}.${k}`);
  };
  for (const g of groups) { assert.ok(TEXTS[g], g); walk(TEXTS[g], g); }
  walk(TEXTS.features.dagsmarkmid, "features.dagsmarkmid");
  assert.ok(all.length > 30);
  const names = SKILLS.map((s) => s.nm.toLowerCase());
  for (const [at, text] of all) {
    assert.ok(!/stof[au]/i.test(text), `${at}: "stofa"`);
    assert.ok(!/\d/.test(text), `${at}: a number written into the text: ${text}`);
    assert.ok(!names.some((n) => text.toLowerCase().includes(n)), `${at}: a flokkur's name written into the text`);
  }
  /* The header counts weeks in a row, and the text says weeks. */
  assert.match(TEXTS.features.dagsmarkmid.nm, /vikur í röð/);
  assert.match(TEXTS.features.dagsmarkmid.text, /vikur í röð/);
  assert.ok(!/dag[a]? í röð/.test(TEXTS.features.dagsmarkmid.text));
});

test("a sitting marks nothing but through the record: the session object is not kept", () => {
  const p = guidePupil(8);
  const s = newSession(p.S, p.day);
  assert.equal(s.placing, undefined);
  markExplained(p.S, "namsleidin", p.day);
  assert.equal(script(p).before, null);
});

test("Lesefni's \"Æfa þetta\" waits for the page's types (review I4)", () => {
  const p = guidePupil(8);
  const path = standing(p.S, P(p), p.day).path;
  const g0 = (types) => lessonGuide(p.S, P(p), p.day, types);
  /* Before anything is met: the sitting that brings it, by its number. */
  const first = path.sittings[0].types[0];
  assert.deepEqual(g0([first]), { met: [], n: 1, text: TEXTS.lessons.opens.replace("{n}", "1") });
  play(p);
  /* Met: offered, naming only what is met. */
  const later = path.typeAt.lo_samr.n;
  assert.deepEqual(g0([first, "tbl_no"]).met, [first]);
  assert.equal(g0([first]).text, null);
  assert.deepEqual(g0(["lo_samr"]), { met: [], n: later, text: TEXTS.lessons.opens.replace("{n}", String(later)) });
  /* A type of a year the pupil's material never has: nothing is said. */
  assert.ok(!P(p).type("so_tid"), "so_tid is not year 8's");
  assert.deepEqual(g0(["so_tid"]), { met: [], n: null, text: null });
  /* A type that arrives after the guided part: later, with no number. */
  const rest = path.rest[0].types[0];
  assert.deepEqual(g0([rest]), { met: [], n: null, text: TEXTS.lessons.later });
  /* No guide: nothing held back. */
  assert.equal(lessonGuide(blankState(), fullPolicy(blankState()), p.day, [first]), null);
});

/* ---- review N3: how much comes before the first answer of a sitting ---- */

const DAY = "2026-12-11";
/** The welcome before sitting 1 (ui/sitting.js `welcome`): the card that
    asks the year, then the map. tools/guide-flow-test.mjs counts it on the
    real screen. */
const WELCOME = 2;

/** The dialogs before the first answer of the next sitting of the pupil in
    `S`, as ui/sitting.js plays them: the moment before (each feature's own
    show, ui/guide-shows.js, or the generic beat), the Lesefni offer, and the
    pointers of the round of `round(S, st)`. */
async function dialogsBefore(S, round = partsRound) {
  const { createShows } = await import("../../src/js/ui/guide-shows.js");
  const app = { S, server: null, classGoal: null, openView() {}, todayPlan: () => null, runDone: null, drillOffer: null };
  const { SHOWS } = createShows(app, { home() {} });
  const st = standing(S, fullPolicy(S), DAY);
  const sc = sittingScript(S, fullPolicy(S), DAY);
  let n = sc.n === 1 ? WELCOME : 0;
  if (sc.before) for (const b of momentBeats(st.path, sc.before)) {
    const own = b.feature && SHOWS[b.feature] ? SHOWS[b.feature]({ skill: sc.skill }) : null;
    n += (own || [b]).length;
  }
  if (sc.read) n += 1;
  const r = round(S, st);
  if (r) n += partBeats("before", r).length;
  return { n, sitting: sc.n, round: r };
}

test("the second round of pointers comes in the first later sitting with nothing before it (review N3)", () => {
  for (const year of [8, 9, 10]) {
    const all = throwawayPupil(year, 0, DAY);
    const path = standing(all.S, fullPolicy(all.S), DAY).path;
    const second = path.sittings.findIndex((s, i) => i > 0 && quietBefore(s)) + 1;
    assert.ok(second > 1, `year ${year}: a quiet sitting after the first`);
    for (let k = 0; k < Math.min(path.m, second + 2); k++) {
      const { S } = throwawayPupil(year, k, DAY);
      const st = standing(S, fullPolicy(S), DAY);
      const want = k === 0 ? 1 : k + 1 === second ? 2 : 0;
      assert.equal(partsRound(S, st), want, `year ${year}, sitting ${k + 1}`);
    }
    if (year === 8) assert.equal(second, 3, "in year 8 it is sitting 3: sitting 2 has the tour of the tabs");
    /* Sitting 1 played again before it is done (left midway): round 1 was
       offered in it, and round 2 does not come there. */
    const again = throwawayPupil(year, 0, DAY).S;
    noteOffered(again, "parts", DAY);
    assert.equal(partsRound(again, standing(again, fullPolicy(again), DAY)), 0, `year ${year}: not on sitting 1 again`);
  }
});

test("no sitting has more than LIMITS.dialogsBeforeAnswer dialogs before its first answer (review N3)", async () => {
  for (const year of [8, 9, 10]) {
    const { m } = throwawayPupil(year, 0, DAY);
    const counts = [];
    for (let k = 0; k < m; k++) {
      const { S } = throwawayPupil(year, k, DAY);
      const c = await dialogsBefore(S);
      counts.push(c.n);
      assert.ok(c.n <= LIMITS.dialogsBeforeAnswer, `year ${year}, sitting ${c.sitting}: ${c.n} dialogs before the first answer (round ${c.round})`);
    }
    if (year === 8) assert.deepEqual(counts.slice(0, 3), [4, 7, 2], "year 8: the welcome and two pointers; the tabs and Lesefni; two pointers");
  }
  /* The regression: with the second round on sitting 2 (before the fix),
     sitting 2 of year 8 had nine. */
  const { S } = throwawayPupil(8, 1, DAY);
  const old = await dialogsBefore(S, () => 2);
  assert.equal(old.n, 9);
  assert.ok(old.n > LIMITS.dialogsBeforeAnswer);
});

/* ---- review N6: no text promises what will not come ---- */

test("the closing card, the picker and the map promise only what is really ahead (review N6)", async () => {
  const { closingText, skillsToCome } = await import("../../src/js/core/guide-flow.js");
  const { previewPoints } = await import("../../src/js/core/guide-control.js");
  const C = TEXTS.closing;
  /* The end of the guided part: types still to come as Ný tegund í dag. */
  const pts = previewPoints(8);
  const end = throwawayPupil(8, pts.m, DAY).S;
  let st = standing(end, fullPolicy(end), DAY);
  assert.ok(st.finished && st.queue.length > 0);
  assert.deepEqual(closingText(st), [C.text[0].replace("{m}", String(st.m)), C.more, C.text[1]]);
  let map = mapModel(st.path, mapStanding(end, st));
  assert.equal(map.nextText, fillText(TEXTS.map.next, { what: TEXTS.labels.newToday }));
  assert.equal(map.afterText, TEXTS.map.after);
  assert.equal(skillsToCome(st), false, "every flokkur is open after the guided part");
  /* Every day of Ný tegund í dag done: nothing is left to promise. */
  const all = throwawayPupil(8, pts.max, DAY).S;
  st = standing(all, fullPolicy(all), DAY);
  assert.equal(st.queue.length, 0);
  assert.deepEqual(closingText(st), [C.text[0].replace("{m}", String(st.m)), C.all, C.text[1]]);
  map = mapModel(st.path, mapStanding(all, st));
  assert.equal(map.nextText, "", `the map says nothing is next: ${map.line}`);
  assert.equal(map.afterText, "");
  /* Early on, flokkar are still to come: the picker may say so. */
  const early = throwawayPupil(8, 3, DAY).S;
  assert.equal(skillsToCome(standing(early, fullPolicy(early), DAY)), true);
  /* The map names only Einvígi at its sitting: the leaderboard and the
     group's goal come when they are drawn, so no pupil is promised them
     there (with no server, they never come). */
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const stop = mapModel(path, null).groups.flatMap((g) => g.stops).find((x) => x.features.some((f) => f.id === "einvigi"));
  assert.equal(stop.featuresText, fillText(TEXTS.map.features, { list: TEXTS.features.einvigi.nm }));
});
