/* Námsleiðin's gate over the REAL chooser (tasks/session.js `nextQuestion`;
   spec #278 section 5 and "Tests", ticket #280).

   A pupil of each year is led through every guided sitting, with free
   practice between them — Blandað, Lota dagsins, a session on one skill, a
   Lesefni page's five, an assignment — and then through Ný tegund í dag to
   the end. Every session is held to the rules:

     - nothing is asked that the pupil has not met, but the session's own new
       types (a sitting's, the day's) and what an assignment asks;
     - a new type comes only with a sitting or as Ný tegund í dag: at most
       LIMITS.newTypesPerSitting (one in the first sitting), each asked, and
       asked before anything else;
     - at most LIMITS.newLayoutsPerSitting new answer layouts;
     - worked examples: one for each new type and no other in such a session;
       in any other session at most LIMITS.newKindsPerSession (a new kind of
       a met type);
     - Ný tegund í dag keeps to its share a day.

   tests/guide-sim.js plays the sessions as the session controller does.
   The pure parts are tests/core/guide-record.test.js. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { fullPolicy, effectivePolicy } from "../../src/js/core/state.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { askable } from "../../src/js/core/guide.js";
import { LIMITS } from "../../src/js/core/guide-tuning.js";
import { standing, markMet, openEverything, markExplained } from "../../src/js/core/guide-record.js";
import { TOPIC } from "../../src/js/core/run.js";
import { setSkillLevel, levelRanges } from "../../src/js/core/difficulty.js";
import { mixReport, maxOf } from "../../src/js/core/mix.js";
import { LESSONS, lessonPractice, practiceSkills } from "../../src/js/core/lessons.js";
import { TASKS } from "../../src/js/tasks/index.js";
import { guidePupil, session, sitting, nextDay, lex } from "../guide-sim.js";
import { slow } from "../slow.js";

const at = (p) => standing(p.S, fullPolicy(p.S), p.day);

/** Hold one session to the rules. `first`: the very first sitting. */
function hold(out, where, first = false) {
  const g = out.guide && !out.guide.away ? out.guide.types : [];
  const say = `${where}, ${out.topic} on ${out.day}: ${out.types.join(" ")}`;
  if (out.run.assignment) return;
  /* Only what is met, and the session's own new types. */
  for (const t of out.types) assert.ok(out.before.has(t) || g.includes(t), `${t} is not met — ${say}`);
  /* The new types: few, asked, and first. */
  assert.ok(g.length <= (first ? LIMITS.newTypesFirstSitting : LIMITS.newTypesPerSitting), `${g.length} new types — ${say}`);
  const fresh = [...new Set(out.types.filter((t) => !out.before.has(t)))];
  assert.deepEqual(fresh, g.filter((t) => fresh.includes(t)), `new types out of order — ${say}`);
  if (g.length && out.types.length >= LIMITS.answersToCount) {
    assert.deepEqual(out.noted.missed, [], `a new type was never asked — ${say}`);
    assert.equal(out.types[0], g[0], `the new type does not come first — ${say}`);
    const lead = out.types.slice(0, out.types.findIndex((t) => !g.includes(t)) >>> 0);
    assert.deepEqual([...new Set(lead)], g, `the new types are not all before the rest — ${say}`);
  }
  /* New answer layouts. */
  assert.ok(out.layouts.length <= LIMITS.newLayoutsPerSitting, `${out.layouts.join(", ")}: new layouts — ${say}`);
  /* Worked examples. */
  const ex = out.examples.map(([t, k]) => `${t}:${k || ""}`);
  if (g.length) {
    assert.ok(out.examples.every(([t]) => g.includes(t)), `an example of a met type beside a new type (${ex}) — ${say}`);
    assert.ok(ex.length <= g.length, `${ex}: more examples than new types — ${say}`);
  } else assert.ok(ex.length <= LIMITS.newKindsPerSession, `${ex}: new kinds — ${say}`);
}

/** The free practice of one day between sittings: what the picker, Lota
    dagsins, a Lesefni page and the Færnikort start. */
function freePractice(p, k) {
  const st = at(p);
  const outs = [session(p, TOPIC.MIXED), session(p, TOPIC.TODAY)];
  const skills = [...st.skills].filter((s) => s !== "namsord");
  if (skills.length) outs.push(session(p, skills[k % skills.length], { n: 15 }));
  /* "Æfa þetta" on a Lesefni page of an open skill, when it has anything met to ask. */
  const page = LESSONS.filter((l) => st.skills.has(l.skill))[k % Math.max(1, LESSONS.filter((l) => st.skills.has(l.skill)).length)];
  const pr = page && lessonPractice(page.id);
  if (pr && pr.types.some((t) => st.met.has(t)))
    outs.push(session(p, page.skill, { n: 5, opts: { review: false, types: pr.types, attrs: pr.attrs, skills: practiceSkills(pr, TASKS) } }));
  return outs.filter(Boolean);
}

/** A whole pupil: every sitting, free practice between, then Ný tegund í dag. */
function lead(year, { sittings = Infinity, days = 120 } = {}) {
  const p = guidePupil(year, "2027-01-04", 280 + year);
  let k = 0;
  /* The pupil answers wrong now and then: a missed cloze comes back. */
  const answer = () => p.random() > 0.2;
  for (; k < sittings; k++) {
    const st = at(p);
    if (!st.next) break;
    /* Free practice before the very first sitting is what the gate's
       "never empty" lets through; the guide's home offers the sitting first. */
    if (k > 0) for (const out of freePractice(p, k)) hold(out, `year ${year}, before sitting ${st.n}`);
    const s = sitting(p, { answer });
    assert.equal(s.run.i, LIMITS.questionsPerSitting, `year ${year}, sitting ${st.n}: ${s.run.i} questions`);
    assert.deepEqual(s.guide.types, st.next.types);
    assert.deepEqual(s.noted.met, st.next.types, `year ${year}, sitting ${st.n} was not a step`);
    hold(s, `year ${year}, sitting ${st.n} of ${st.m}`, k === 0);
    /* On to the next sitting — past any whose types the assignment below
       has already asked (they are met: such a sitting is behind the pupil). */
    const now = at(p);
    if (st.n === st.m) assert.equal(now.n, st.m, `year ${year}: after the last sitting`);
    else {
      assert.ok(now.n > st.n, `year ${year}: after sitting ${st.n}, Lota ${now.n}`);
      for (const x of st.path.sittings.filter((y) => y.n > st.n && y.n < now.n))
        assert.ok(x.types.every((t) => now.met.has(t)), `year ${year}: sitting ${x.n} was passed over with a type not met`);
    }
    /* An assignment on a skill not reached yet, once: it is asked, and its types are met. */
    if (k === 4) {
      const a = session(p, TOPIC.ASSIGNED, { opts: { review: false,
        assignment: { id: "a1", target: { kind: "skill", id: "stafsetning" }, scope: { skills: ["stafsetning"] } } } });
      assert.ok(a.types.length === 10 && a.types.every((t) => !a.before.has(t)), "the assignment asks what is not met");
      assert.deepEqual([...new Set(a.types)].sort(), [...a.noted.met].sort());
      for (const t of a.types) assert.ok(at(p).met.has(t));
    }
    if (k % 2) nextDay(p);
  }
  if (sittings < Infinity) return p;
  /* Ný tegund í dag, to the end. */
  assert.equal(at(p).finished, true);
  let d = 0;
  for (; d < days && at(p).queue.length; d++) {
    nextDay(p);
    if (d === 3) for (const w of at(p).path.waiting) setSkillLevel(p.S, w.skill, w.thyngd, { now: 0 });
    const met = at(p).met.size;
    for (const out of freePractice(p, d)) hold(out, `year ${year}, day ${d} after the guide`);
    const arrived = at(p).met.size - met;
    assert.ok(arrived >= 1, `year ${year}, day ${d}: nothing arrived`);
    assert.ok(arrived <= LIMITS.newTypesPerSitting, `year ${year}, day ${d}: ${arrived} new types in one day`);
  }
  assert.deepEqual(at(p).queue, [], `year ${year}: still waiting after ${d} days`);
  /* Everything the year allows inside a session has been met, and shown. */
  const full = fullPolicy(p.S), P = effectivePolicy(p.S);
  for (const t of CATALOGUE) assert.equal(askable(P, t), askable(full, t), t.id);
  const shown = new Set(p.log.flatMap((o) => o.types));
  for (const t of CATALOGUE) if (askable(full, t) && t.weightInRun !== 0) assert.ok(shown.has(t.id), `${t.id} was never asked`);
  return p;
}

for (const year of [8, 9, 10])
  test(`year ${year}: every sitting and all of Ný tegund í dag through the real chooser — never an unmet type, never over a limit`,
    slow(), () => {
      const p = lead(year);
      assert.ok(p.log.length > 100, `${p.log.length} sessions`);
    });

test("the first sittings of year 8, with free practice between: only what is met, the new type first", () => {
  const p = lead(8, { sittings: 6 });
  const sittings = p.log.filter((o) => o.topic === TOPIC.GUIDE);
  /* The sittings are the computed path's, in its order. */
  const path = standing(p.S, fullPolicy(p.S), p.day).path;
  assert.deepEqual(sittings.map((o) => o.guide.types), path.sittings.slice(0, 6).map((s) => s.types));
  assert.equal(sittings[0].guide.types.length, LIMITS.newTypesFirstSitting);
  assert.deepEqual(sittings[0].types, Array(LIMITS.questionsPerSitting).fill(path.sittings[0].types[0]), "sitting 1 is its one type");
  /* Each new type opened with its worked example, once. */
  for (const o of sittings) assert.deepEqual(o.examples.map(([t]) => t), o.guide.types);
  assert.ok(p.log.filter((o) => o.topic !== TOPIC.GUIDE).length >= 10);
});

test("a door type can be reached: the þyngd's range is the full policy's, not the gate's (app.js refreshRanges)", () => {
  const p = guidePupil(8);
  markMet(p.S, ["fr_rod", "fr_vantar", "fr_setning"], "sitting", p.day);
  const door = at(p).path.waiting.find((w) => w.skill === "frasogn");
  /* The types met in Frásögn all stand at þyngd 1: by them alone it would never move. */
  assert.ok(levelRanges(effectivePolicy(p.S), TASKS, lex.sentences).frasogn[1] < door.thyngd);
  assert.ok(levelRanges(fullPolicy(p.S), TASKS, lex.sentences).frasogn[1] >= door.thyngd);
});

/* ---------- the mix rule with few types met ------------------------------------------------ */

test("the mix rule gives way when fewer than three types are met (core/mix.js), and holds from three", () => {
  /* One type: ten of it, and the session is whole. */
  let p = guidePupil(8);
  sitting(p);
  let out = session(p, TOPIC.MIXED);
  assert.deepEqual(out.types, Array(10).fill("fill"));
  out = session(p, "nafnord", { n: 15 });
  assert.equal(out.types.length, 15);
  /* Two: both come, neither alone. */
  sitting(p);
  assert.deepEqual([...at(p).met], ["fill", "no_val"]);
  for (const topic of [TOPIC.MIXED, TOPIC.TODAY, "nafnord"]) {
    out = session(p, topic);
    const r = mixReport(out.types, [...at(p).met]);
    assert.equal(out.types.length, 10, topic);
    assert.equal(r.kinds, 2, `${topic}: ${out.types.join(" ")}`);
    assert.ok(Math.max(...Object.values(r.counts)) <= 6, `${topic}: ${out.types.join(" ")}`);
  }
  /* Three: the rule itself — three kinds, none over its share. */
  sitting(p);
  assert.deepEqual([...at(p).met], ["fill", "no_val", "tbl_no"]);
  for (const [topic, n] of [[TOPIC.MIXED, 10], ["nafnord", 10], [TOPIC.MIXED, 20]]) {
    out = session(p, topic, { n });
    const r = mixReport(out.types, [...at(p).met]);
    assert.equal(out.types.length, n);
    assert.ok(r.ok, `${topic}, ${n}: ${JSON.stringify(r.counts)}`);
    assert.ok(r.counts.tbl_no <= maxOf("tbl_no", n));
  }
  /* And in the sittings themselves the session was whole each time. */
  for (const o of p.log) assert.equal(o.run.i, o.run.n, o.topic);
});

/* ---------- new kinds of a met type ----------------------------------------------------------- */

test("new kinds of met types: one worked example a session on the guide; no limit with everything opened", slow(), () => {
  /* A pupil who has met every type but been shown none (the worst case):
     every first meeting would open with an example. */
  const everything = (p) => markMet(p.S, CATALOGUE.map((t) => t.id), "sitting", p.day);
  const p = guidePupil(10);
  everything(p);
  for (const f of at(p).owed) markExplained(p.S, f, p.day);
  let total = 0;
  for (let k = 0; k < 6; k++) {
    const out = session(p, k % 3 ? TOPIC.MIXED : TOPIC.TODAY);
    assert.equal(out.types.length, 10);
    assert.ok(out.examples.length <= LIMITS.newKindsPerSession, `${out.examples.length} examples in one session`);
    total += out.examples.length;
  }
  assert.ok(total >= 5, `the kinds do arrive, one a session (${total} in 6)`);
  /* The same pupil, the same dice, everything opened: as it always was. */
  const q = guidePupil(10);
  everything(q);
  openEverything(q.S, q.day);
  const free = session(q, TOPIC.MIXED);
  assert.ok(free.examples.length > LIMITS.newKindsPerSession, `${free.examples.length} examples with everything open`);
  assert.equal(free.noted.kind, null);
});

test("a kind of a type with several worked examples: its second kind waits for another session", () => {
  const KINDS = ["umritun", "or_myndun", "les_hluti"], PLAIN = ["fill", "no_val", "lo_samr", "verbslot"];
  const p = guidePupil(10);
  markMet(p.S, [...KINDS, ...PLAIN], "sitting", p.day);
  const seen = new Map();
  for (let k = 0; k < 40; k++) {
    const out = session(p, TOPIC.MIXED);
    assert.equal(out.types.length, 10);
    assert.ok(out.examples.length <= 1, `session ${k}: ${out.examples.map((e) => e.join(":"))}`);
    for (const [t, kind] of out.examples) seen.set(`${t}:${kind}`, k);
    if (k % 3 === 2) nextDay(p);
  }
  /* Many kinds were met on the way — one session each — and the types that
     have them were asked all along, in the kinds already met. */
  assert.ok(seen.size >= 10, `${seen.size} kinds met in 40 sessions`);
  assert.equal(new Set(seen.values()).size, seen.size);
  for (const t of KINDS) assert.ok(p.log.filter((o) => o.types.includes(t)).length >= 3, t);
});

test("the limit gives way before the session does: with nothing else to ask, a new kind is asked", () => {
  /* Only types whose every question is some kind with an example of its own. */
  const p = guidePupil(10);
  markMet(p.S, ["umritun", "or_myndun"], "sitting", p.day);
  const out = session(p, TOPIC.MIXED);
  assert.equal(out.types.length, 10, "the session is whole");
  assert.ok(out.types.every((t) => ["umritun", "or_myndun"].includes(t)));
  assert.ok(out.examples.length > 1, "more kinds than the limit, because there was nothing else");
});
