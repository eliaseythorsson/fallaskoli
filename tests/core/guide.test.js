/* Námsleiðin, computed (core/guide.js, #279): the path a new pupil is led
   along is worked out from the catalogue, the features (core/features.js)
   and the one tuning file (core/guide-tuning.js).

   What is held here:
     - the declarations are whole: every type and skill has a rank, every
       feature a place, words and a target, and a fault names what is missing;
     - the limits hold on every path: one type in the first sitting, two at
       most after it, one new answer layout, one scheduled feature;
     - nothing is placed twice and nothing askable is lost;
     - EVERY STEP CAN BE BUILT for a pupil standing at it — with the real
       builders, through the real chooser (tasks/next.js `nextTask`);
     - a rule is a condition, not a number; the ids do not move when
       something unrelated is added; the same input gives the same path. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { CATALOGUE, catalogueEntry, catalogueFaults, NEEDS, needsOf } from "../../src/js/core/catalogue.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { createPolicy, presetPolicy, narrowPolicy } from "../../src/js/core/policy.js";
import { seeded } from "../../src/js/core/duel.js";
import { FEATURES, FEATURE_IDS, featureById, GIVES } from "../../src/js/core/features.js";
import { LIMITS, ORDER, FEATURE_ORDER, TEXTS } from "../../src/js/core/guide-tuning.js";
import {
  DECLARATIONS, computePath, guideFaults, askable, askedInSession, stepId, momentId, fillText,
  skillRank, typeRank,
} from "../../src/js/core/guide.js";
import { TASKS, enabled, makeView, nextTask, buildTask } from "../../src/js/tasks/index.js";
import { giveWords } from "../learner.js";
import { slow } from "../slow.js";

const lex = buildLexicon(DATA);
const DAY = "2026-12-10";

/** The policies a path is computed for here. */
const year = (y) => createPolicy(null, presetPolicy(y));
const only = (skills) => createPolicy(
  { skills: Object.fromEntries(SKILL_IDS.map((s) => [s, skills.includes(s)])) }, presetPolicy(10));
const POLICIES = {
  "year 8": year(8), "year 9": year(9), "year 10": year(10),
  "year 10 with server grading": createPolicy({ serverGrading: true }, presetPolicy(10), { serverGrader: true }),
  "only Stafsetning": only(["stafsetning"]),
  "only Orðaforði and Frásögn": only(["ordaford", "frasogn"]),
  "only Sagnorð (revform's other skills are off)": only(["sagnord"]),
  "two types": createPolicy({ types: Object.fromEntries(CATALOGUE.map((t) => [t.id, t.id === "fill" || t.id === "verb"])) }, presetPolicy(8)),
};
const YEARS = ["year 8", "year 9", "year 10"];
const PATHS = Object.fromEntries(Object.entries(POLICIES).map(([k, P]) => [k, computePath(P)]));

const entry = (id) => /** @type {any} */ (catalogueEntry(id));
const leader = (f) => (f.with ? featureById(f.with) : f);

/* ---------- the declarations ------------------------------------------------- */

test("the declarations are whole: nothing is missing from the tuning file or the features", () => {
  assert.deepEqual(guideFaults(), []);
});

test("every question type has its guide data: a rank in its skill, and needs that are real", () => {
  for (const t of CATALOGUE) {
    const r = typeRank(t.id);
    assert.ok(r, `${t.id} has no rank: add it to ORDER in core/guide-tuning.js, under ${t.skill}`);
    assert.ok((t.anyOf || [t.skill]).includes(r.skill), `${t.id} is ranked under ${r.skill}`);
    assert.ok(r.rank >= 1);
    for (const n of needsOf(t.id)) assert.ok(NEEDS.includes(n), `${t.id} needs ${n}`);
  }
  assert.deepEqual(needsOf("or_eyda"), ["words"]);
  assert.deepEqual(needsOf("ekki-til"), []);
  assert.equal(typeRank("ekki-til"), null);
  assert.equal(ORDER.flatMap((o) => o.types).length, CATALOGUE.length, "a type is listed twice");
});

test("every skill has a rank: nafnorð 1, lýsingarorð 2, sagnorð 3, then the others", () => {
  assert.deepEqual(ORDER.slice(0, 3).map((o) => o.skill), ["nafnord", "lysingarord", "sagnord"],
    "the owner's rule: nafnorð, then lýsingarorð, then sagnorð come first. The order of the others is ORDER's " +
    "in core/guide-tuning.js, free to tune; change these three, and this line, only on the owner's word");
  assert.deepEqual([skillRank("nafnord"), skillRank("lysingarord"), skillRank("sagnord")], [1, 2, 3]);
  for (const s of SKILL_IDS) assert.ok(skillRank(s) >= 1, `${s} has no rank`);
  assert.equal(new Set(SKILL_IDS.map((s) => skillRank(s))).size, SKILL_IDS.length);
  assert.equal(skillRank("ekki-til"), 0);
});

test("a type without a rank is a fault that names it — and it is still placed, last in its skill", () => {
  const order = ORDER.map((o) => ({ ...o, types: o.types.filter((id) => id !== "fn_stad") }));
  const d = { ...DECLARATIONS, order };
  const faults = guideFaults(d);
  assert.equal(faults.length, 1);
  assert.match(faults[0], /core\/guide-tuning\.js ORDER: the question type fn_stad has no rank/);
  assert.match(faults[0], /fornofn/);
  const path = computePath(POLICIES["year 8"], d);
  assert.deepEqual(path.unplaced, { features: [], types: [] });
  const mine = [...path.sittings, ...path.rest].filter((g) => g.skill === "fornofn").flatMap((g) => g.types);
  assert.equal(mine[mine.length - 1], "fn_stad");
});

test("the validation names what is wrong: a skill, a feature, a need, a circle, a text", () => {
  const has = (d, re) => assert.ok(guideFaults(d).some((f) => re.test(f)), `${re} not among: ${guideFaults(d).join(" | ")}`);
  const D = DECLARATIONS;
  has({ ...D, order: D.order.filter((o) => o.skill !== "frasogn") }, /the skill frasogn has no rank/);
  has({ ...D, order: [...D.order, { skill: "nafnord", guided: 1, types: [] }] }, /nafnord is listed twice/);
  has({ ...D, order: D.order.map((o) => (o.skill === "nafnord" ? { ...o, types: [...o.types, "verb"] } : o)) },
    /verb is listed twice/);
  has({ ...D, order: D.order.map((o) => (o.skill === "nafnord" ? { ...o, types: [...o.types, "ekki_til"] } : o)) },
    /ekki_til is not a question type/);
  has({ ...D, order: D.order.map((o) => (o.skill === "nafnord" ? { ...o, guided: 0 } : o)) }, /guided must be/);
  has({ ...D, order: D.order.map((o) => ({ ...o, types: o.types.filter((x) => x !== "verb") }))
    .map((o) => (o.skill === "nafnord" ? { ...o, types: [...o.types, "verb"] } : o)) }, /verb belongs to sagnord, not to nafnord/);
  has({ ...D, limits: { ...D.limits, daysAway: 0 } }, /LIMITS\.daysAway/);
  has({ ...D, featureOrder: D.featureOrder.filter((x) => x !== "merki") }, /the feature merki has no place/);
  has({ ...D, featureOrder: [...D.featureOrder, "lesefni"] }, /lesefni has no place of its own/);
  has({ ...D, featureOrder: [...D.featureOrder, "ekki_til"] }, /ekki_til is not a feature/);
  const withFeature = (id, change) => ({ ...D, features: D.features.map((f) => (f.id === id ? { ...f, ...change } : f)) });
  has(withFeature("xp", { needs: ["feature:ekki_til"] }), /xp: needs the feature ekki_til/);
  has(withFeature("xp", { needs: ["sitting:6"] }), /xp: "sitting:6" is not a need/);
  has(withFeature("xp", { needs: ["skill:ekki_til"] }), /xp: needs the skill ekki_til/);
  has(withFeature("xp", { beat: "during" }), /xp: beat must be/);
  has(withFeature("xp", { target: "" }), /xp: no spotlight target/);
  has(withFeature("xp", { gives: ["gull"] }), /xp: gives "gull"/);
  has(withFeature("faernikort", { needs: ["feature:thyngd"] }), /go round in a circle: .*faernikort/);
  has(withFeature("ordin_min", { gives: [] }), /or_eyda: needs "words", and no feature gives it/);
  has(withFeature("blandad", { needs: ["typesMet:3"] }), /blandad: explained with lota_dagsins, so it has no needs/);
  has({ ...D, texts: { features: { ...D.texts.features, xp: { nm: "XP", text: "" } } } }, /TEXTS\.features\.xp/);
  has({ ...D, features: [...D.features, { id: "nytt", beat: "after", needs: [], target: "x" }] }, /TEXTS\.features\.nytt/);
  assert.ok(catalogueFaults([{ ...entry("fill"), needs: ["gull"] }]).some((f) => /fill: needs is a list of "words"/.test(f)));
});

test("every feature is declared once, with a beat, a target and its words", () => {
  assert.equal(new Set(FEATURE_IDS).size, FEATURE_IDS.length);
  for (const f of FEATURES) {
    assert.ok(["before", "after"].includes(f.beat), f.id);
    assert.ok(f.target, f.id);
    assert.ok(TEXTS.features[f.id].nm && TEXTS.features[f.id].text, f.id);
    for (const g of f.gives || []) assert.ok(GIVES.includes(g));
    assert.equal(momentId(f.id), `feature:${leader(f).id}`);
  }
  /* Every feature the spec and the review name. */
  for (const id of ["flipar", "faernikort", "xp", "thyngd", "annad_taekifaeri", "upprifjun", "dagsmarkmid",
    "villurnar_minar", "thrjar_i_rod", "lota_dagsins", "blandad", "lotuval", "merki", "einvigi", "lidaeinvigi",
    "lifandi_umferd", "ritun_vikunnar", "stillingar", "lesefni", "ordin_min", "ordakort", "bjorgun", "erfid_ord",
    "endalaus_lota", "namsleidin"]) assert.ok(featureById(id), id);
  assert.equal(featureById("ekki-til"), null);
  /* The limits are the tuning file's to set (guideFaults holds them to whole
     numbers); one is the owner's own rule. */
  assert.equal(LIMITS.newTypesFirstSitting, 1,
    "the owner's rule: the very first sitting brings ONE new question type. Change LIMITS.newTypesFirstSitting " +
    "in core/guide-tuning.js, and this line, only on the owner's word");
  assert.deepEqual(Object.keys(LIMITS).sort(), ["answersToCount", "askNewAlone", "askNewEach", "daysAway", "dialogsBeforeAnswer", "momentsPerSitting",
    "newKindsPerSession", "newLayoutsPerSitting", "newTypesFirstSitting", "newTypesPerSitting", "questionsPerSitting",
    "scheduledPerSitting"], "a limit added or taken away: the guide reads each of these by name");
  assert.equal(fillText(TEXTS.labels.sitting, { n: 3, m: PATHS["year 8"].m }), `Kynningaráfangi 3 af ${PATHS["year 8"].m}`);
  assert.equal(fillText("{x} {y}", { x: 1 }), "1 {y}");
});

test("`askable` asks what the registry's `enabled` asks", () => {
  for (const [name, P] of Object.entries(POLICIES))
    for (const t of TASKS) assert.equal(askable(P, t), enabled(P, t), `${name}: ${t.id}`);
  const plain = { type: () => true, skill: () => true };
  assert.equal(askable(plain, entry("or_eigin")), false, "no `grader` on the policy: server-graded types are off");
  assert.equal(askedInSession(entry("meaning")), false);
  assert.equal(askedInSession(entry("fill")), true);
});

/* ---------- the shape of every path ---------------------------------------------- */

for (const [name, path] of Object.entries(PATHS)) {
  const P = POLICIES[name];
  const groups = [...path.sittings, ...path.rest];

  test(`${name}: nothing twice, nothing lost — sittings, Ný tegund í dag, doors and never-asked are every askable type`, () => {
    const placed = [...groups.flatMap((g) => g.types), ...path.waiting.map((w) => w.type), ...path.never];
    assert.equal(new Set(placed).size, placed.length, "a type is placed twice");
    assert.deepEqual([...placed].sort(), CATALOGUE.filter((t) => askable(P, t)).map((t) => t.id).sort());
    assert.deepEqual(path.unplaced, { features: [], types: [] });
    assert.deepEqual(Object.keys(path.typeAt).sort(), [...placed].sort());
    for (const s of path.sittings) for (const id of s.types) assert.deepEqual(path.typeAt[id], { where: "sitting", n: s.n });
    path.rest.forEach((g, k) => g.types.forEach((id) => assert.deepEqual(path.typeAt[id], { where: "rest", k })));
    for (const id of path.never) assert.equal(entry(id).weightInRun, 0);
    for (const w of path.waiting) {
      assert.ok(entry(w.type).door);
      assert.equal(w.thyngd, entry(w.type).bands[1]);
      assert.deepEqual(path.typeAt[w.type], { where: "waiting", thyngd: w.thyngd });
    }
    assert.ok(!groups.some((g) => g.types.some((id) => entry(id).door || entry(id).weightInRun === 0)));
  });

  test(`${name}: the limits hold in every sitting and every day of Ný tegund í dag`, () => {
    assert.equal(path.m, path.sittings.length);
    path.sittings.forEach((s, k) => assert.equal(s.n, k + 1));
    if (path.sittings.length) assert.equal(path.sittings[0].types.length, LIMITS.newTypesFirstSitting);
    const layouts = new Set();
    for (const g of groups) {
      assert.ok(g.types.length <= LIMITS.newTypesPerSitting, `${g.id} has ${g.types.length} new types`);
      const fresh = [...new Set(g.types.map((id) => entry(id).renderer).filter((r) => !layouts.has(r)))];
      assert.ok(fresh.length <= LIMITS.newLayoutsPerSitting, `${g.id} brings the layouts ${fresh}`);
      assert.deepEqual(g.layouts, fresh);
      fresh.forEach((r) => layouts.add(r));
      assert.deepEqual(g.steps, g.types.map(stepId));
    }
    for (const g of path.rest) assert.ok(g.types.length >= 1);
    for (const s of path.sittings) {
      const scheduled = [s.before, s.after].filter(Boolean).length;
      assert.ok(scheduled <= LIMITS.scheduledPerSitting, `${s.id} carries ${scheduled} features`);
      assert.ok(s.types.length || scheduled, `${s.id} has nothing in it`);
    }
  });

  test(`${name}: skill by skill and type by type, in the order of the tuning file`, () => {
    /* A sitting is of one skill, the one its types are ranked under. */
    const homeOf = (id) => groups.find((g) => g.types.includes(id)).skill;
    for (const g of groups) for (const id of g.types) assert.ok((entry(id).anyOf || [entry(id).skill]).includes(g.skill), `${id} in ${g.skill}`);
    /* The skills open in rank order, and each finishes its guided types
       before the next begins. */
    const first = path.skills.map((s) => s.sitting).filter((n) => n !== null);
    assert.deepEqual(first, [...first].sort((a, b) => a - b));
    assert.deepEqual(path.skills.map((s) => skillRank(s.id)), path.skills.map((s) => skillRank(s.id)).sort((a, b) => a - b));
    for (const s of path.skills) {
      if (s.sitting === null) continue;
      assert.ok(s.done !== null && s.done >= s.sitting, s.id);
      assert.ok(path.sittings[s.sitting - 1].opens && path.sittings[s.sitting - 1].skill === s.id);
      assert.ok(path.sittings[s.done - 1].closes && path.sittings[s.done - 1].skill === s.id);
      for (const x of path.sittings.slice(s.sitting - 1, s.done)) assert.equal(x.skill, s.id, `${x.id} interrupts ${s.id}`);
    }
    /* Inside a skill the types keep their rank order, except one that had
       to wait for what it needs. */
    for (const s of path.skills) {
      const mine = groups.flatMap((g) => g.types).filter((id) => homeOf(id) === s.id && !needsOf(id).length);
      const ranks = mine.map((id) => { const r = typeRank(id); return r && r.skill === s.id ? r.rank : Infinity; });
      assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), `${s.id}: ${mine}`);
    }
  });

  test(`${name}: every feature is placed where its needs are met, and the guided part ends when all are explained`, () => {
    const scheduled = path.sittings.flatMap((s) => [s.before, s.after].filter(Boolean));
    assert.equal(new Set(scheduled).size, scheduled.length, "a moment is scheduled twice");
    assert.deepEqual(path.moments.map((m) => m.id).sort(), [...new Set(FEATURES.map((f) => momentId(f.id)))].sort());
    for (const f of FEATURES) {
      const L = leader(f), m = path.moments.find((x) => x.id === momentId(f.id)), at = path.featureAt[f.id];
      assert.ok(m.features.includes(f.id));
      assert.equal(m.beat, L.beat);
      assert.equal(m.event, L.event || null);
      if (L.start) { assert.equal(at, 0); assert.equal(m.at, "start"); assert.ok(path.start.includes(m.id)); continue; }
      if (L.eventOnly) { assert.equal(at, null); assert.equal(m.at, "event"); continue; }
      if (m.at === "tail") {
        /* The types ran out first (review M7): explained at rest after the
           last sitting, after every feature it needs. */
        assert.equal(at, null);
        const k = path.tail.indexOf(m.id);
        assert.ok(k >= 0, `${f.id}: in no tail`);
        for (const need of L.needs.filter((x) => x.startsWith("feature:"))) {
          const o = path.moments.find((x) => x.features.includes(need.slice(8)));
          assert.ok(o.at === "start" || o.at === "sitting" || (o.at === "tail" && path.tail.indexOf(o.id) < k), `${f.id} before ${need}`);
        }
        continue;
      }
      assert.ok(at >= 1 && at <= path.m, `${f.id} is not on the path`);
      assert.equal(m.at, "sitting");
      assert.equal(path.sittings[at - 1][L.beat], m.id);
      /* Its needs, as the pupil stands at that beat. */
      const upTo = L.beat === "before" ? at - 1 : at;
      for (const need of L.needs) {
        const [kind, what] = need.split(":");
        if (kind === "feature") {
          const other = path.featureAt[what], ob = leader(featureById(what)).beat;
          assert.ok(other < at || (other === at && ob === "before" && (L.beat === "after" || FEATURE_ORDER.indexOf(leader(featureById(what)).id) < FEATURE_ORDER.indexOf(L.id))),
            `${f.id} at ${at} before ${what} at ${other}`);
        } else if (kind === "skill") {
          const s = path.skills.find((x) => x.id === what);
          assert.ok(!s || (s.sitting !== null && s.sitting <= upTo) || at > lastGuided(path), `${f.id} before ${what} opens`);
        } else if (kind === "skillsDone") {
          const doneBy = path.skills.filter((x) => x.done !== null && x.done <= upTo).length;
          assert.ok(doneBy >= Number(what) || at > lastGuided(path), `${f.id} at ${at}: ${doneBy} skills done`);
        } else if (kind === "typesMet") {
          const metBy = path.sittings.slice(0, upTo).flatMap((s) => s.types).length;
          assert.ok(metBy >= Number(what) || !path.sittings.slice(upTo).some((s) => s.types.length), `${f.id} at ${at}: ${metBy} types met`);
        }
      }
    }
    /* The end: the last sitting is there because a skill or a feature needed it. */
    const last = path.sittings[path.m - 1];
    if (last) assert.ok(last.before || last.after || last.closes || path.tail.length);
    /* A Lesefni page is offered once per skill, in a sitting of that skill,
       and never before Lesefni has been explained. */
    const read = path.sittings.filter((s) => s.read);
    assert.equal(new Set(read.map((s) => s.read)).size, read.length);
    for (const s of read) {
      assert.equal(s.read, s.skill);
      const at = path.featureAt.lesefni;
      assert.ok(at < s.n || (at === s.n && leader(featureById("lesefni")).beat === "before"));
    }
  });

  test(`${name}: the ids are derived from types and features, and are unique`, () => {
    const ids = [...path.sittings.map((s) => s.id), ...path.rest.map((g) => g.id), ...path.moments.map((m) => m.id),
      ...groups.flatMap((g) => g.steps)];
    assert.equal(new Set(ids).size, ids.length);
    for (const s of path.sittings)
      assert.equal(s.id, "sitting:" + (s.types.length ? s.types : [s.before, s.after].filter(Boolean)).join("+"));
    for (const g of path.rest) assert.equal(g.id, "day:" + g.types.join("+"));
    for (const id of ids) assert.doesNotMatch(id, /^\d+$|:\d+$/, `${id} looks like a position`);
  });
}

/** The last sitting of the skill-by-skill part. */
function lastGuided(path) {
  return Math.max(0, ...path.skills.map((s) => s.done || 0));
}

test("years 8, 9 and 10: every sitting has something new, every skill opens on the path, between 15 and 50 sittings", () => {
  for (const y of YEARS) {
    const path = PATHS[y];
    assert.ok(path.m >= 15 && path.m <= 50,
      `${y}: ${path.m} sittings — the owner's goal is roughly 15 to 50 (spec #278); tune ORDER or LIMITS in core/guide-tuning.js`);
    for (const s of path.sittings) assert.ok(s.types.length >= 1 && s.types.length <= LIMITS.newTypesPerSitting, `${y} ${s.id}`);
    for (const s of path.skills) assert.ok(s.sitting !== null, `${y}: ${s.id} never opens on the path`);
    assert.deepEqual(path.skills.slice(0, 3).map((s) => s.id), ["nafnord", "lysingarord", "sagnord"],
      `${y}: the owner's rule — nafnorð, lýsingarorð, sagnorð first (ORDER in core/guide-tuning.js)`);
    /* The first sitting: one type, nafnorð's first as ORDER ranks it. */
    assert.deepEqual(path.sittings[0].types, ORDER[0].types.slice(0, LIMITS.newTypesFirstSitting));
    assert.deepEqual(path.start, ["feature:namsleidin"]);
  }
  /* Year 8 has no Setningafræði and no Setningagerðir; year 10 has both. */
  const ids = (y) => PATHS[y].skills.map((s) => s.id);
  assert.ok(!ids("year 8").includes("setningafraedi") && !ids("year 8").includes("setningagerd"));
  assert.ok(ids("year 10").includes("setningafraedi") && ids("year 10").includes("setningagerd"));
  assert.ok(!ids("year 10").includes("namsord"), "a skill without a question type has no sitting");
});

test("a rule is a condition: Lota dagsins and Blandað open when the first three skills are done, wherever that is", () => {
  for (const y of YEARS) {
    const path = PATHS[y];
    assert.equal(path.featureAt.lota_dagsins, path.skills[2].done,
      `${y}: the owner's rule — Lota dagsins and Blandað open when the first three flokkar are done. It is the ` +
      "need skillsDone:3 of lota_dagsins in core/features.js; change it, and this line, only on the owner's word");
    assert.equal(path.featureAt.blandad, path.featureAt.lota_dagsins);
    assert.equal(path.sittings[path.skills[2].done - 1].after, "feature:lota_dagsins");
  }
  /* Give Nafnorð one more guided type: the third skill finishes a sitting
     later, and so do Lota dagsins and Blandað. Nothing else was told. */
  const longer = { ...DECLARATIONS, order: ORDER.map((o) => (o.skill === "nafnord" ? { ...o, guided: 4 } : o)) };
  const a = PATHS["year 8"], b = computePath(POLICIES["year 8"], longer);
  assert.equal(b.skills[2].done, a.skills[2].done + 1);
  assert.equal(b.featureAt.lota_dagsins, b.skills[2].done);
  /* A pupil with fewer than three skills is not kept waiting for a third. */
  for (const name of ["only Stafsetning", "only Orðaforði and Frásögn", "two types"])
    assert.ok(PATHS[name].featureAt.lota_dagsins >= 1 || PATHS[name].tail.includes("feature:lota_dagsins"), name);
});

test("or_eyda waits for Orðin mín, in every year; `meaning` is never placed", () => {
  for (const y of YEARS) {
    const path = PATHS[y];
    const words = path.featureAt.ordin_min;
    const at = path.typeAt.or_eyda;
    assert.ok(at.where === "rest" || (at.where === "sitting" && at.n > words), `${y}: or_eyda before Orðin mín`);
    assert.deepEqual(path.typeAt.meaning, { where: "never" });
    /* Its rank is early, so it is the first Orðaforði type to come once it can. */
    const later = [...path.sittings.filter((s) => s.n > words), ...path.rest].filter((g) => g.skill === "ordaford");
    assert.equal(later[0].types[0], "or_eyda", y);
  }
});

test("a narrow ceiling: its own short path; every sitting practises, and the features left when the types run out are the tail (review M7)", () => {
  for (const [name, path] of Object.entries(PATHS)) {
    assert.ok(path.sittings.every((s) => s.types.length > 0 && s.skill), `${name}: a sitting with nothing to practise`);
    assert.equal(path.m, path.sittings.length);
    /* Every feature with a place is placed once: in a sitting or in the tail. */
    assert.deepEqual(path.unplaced, { features: [], types: [] }, name);
    for (const m of path.tail) {
      const x = path.moments.find((y) => y.id === m);
      assert.deepEqual([x.at, x.sitting], ["tail", null], `${name}: ${m}`);
      assert.ok(!path.sittings.some((s) => s.before === m || s.after === m));
    }
    /* A tail only when the types ran out: nothing is left for Ný tegund í dag
       but what a tail feature opened (the pupil's words). */
    if (path.tail.length) for (const g of path.rest) for (const t of g.types)
      assert.ok((CATALOGUE.find((c) => c.id === t).needs || []).length, `${name}: ${t} could have had a sitting`);
  }
  const path = PATHS["only Stafsetning"];
  assert.deepEqual(path.skills.map((s) => s.id), ["stafsetning"]);
  assert.ok(path.tail.length > 0, "with one flokkur the types run out before the features");
  assert.deepEqual(path.tail.map((m) => path.moments.findIndex((x) => x.id === m)),
    path.tail.map((_, k) => path.moments.length - path.moments.filter((x) => x.at === "event" || x.at === "unplaced").length - path.tail.length + k),
    "the tail stands after every sitting's moments, in its own order");
  assert.equal(path.featureAt.ordin_min, null, "Orðin mín needs Orðaforði to be open — here it comes in the tail");
  assert.ok(path.tail.includes("feature:ordin_min"));
  assert.equal(path.rest.length, 0);
  /* The full years never run out of types: no tail. */
  for (const y of ["year 8", "year 9", "year 10"]) assert.deepEqual(PATHS[y].tail, [], y);
  const two = PATHS["two types"];
  assert.deepEqual(two.sittings.map((s) => s.types), [["fill"], ["verb"]]);
  /* revform is ranked under Sagnorð; with Sagnorð off it is taught with its own skill. */
  const noVerbs = computePath(only(["lysingarord"]));
  assert.equal([...noVerbs.sittings, ...noVerbs.rest].find((g) => g.types.includes("revform")).skill, "lysingarord");
});

test("the same input gives the same path, whatever order the catalogue is in", () => {
  for (const [name, P] of Object.entries(POLICIES)) {
    assert.deepEqual(computePath(P), PATHS[name], name);
    assert.deepEqual(computePath(P, { ...DECLARATIONS, catalogue: [...CATALOGUE].reverse() }), PATHS[name], name);
  }
});

test("the ids are stable: an unrelated new type, or a new feature, moves nothing that was there", () => {
  const P = POLICIES["year 8"], before = PATHS["year 8"];
  /* A new type at the end of the catalogue, ranked last in its skill. */
  const fresh = { ...entry("st_setning"), id: "st_nytt" };
  const withType = { ...DECLARATIONS, catalogue: [...CATALOGUE, fresh],
    order: ORDER.map((o) => (o.skill === "stafsetning" ? { ...o, types: [...o.types, "st_nytt"] } : o)) };
  assert.deepEqual(guideFaults(withType), []);
  const a = computePath(P, withType);
  assert.deepEqual(a.sittings, before.sittings);
  assert.deepEqual(a.moments, before.moments);
  assert.deepEqual(a.typeAt.st_nytt.where, "rest");
  const steps = (p) => [...p.sittings, ...p.rest].flatMap((g) => g.steps);
  assert.deepEqual(steps(a).filter((x) => x !== "type:st_nytt").sort(), steps(before).sort());
  /* A new type ranked EARLY changes which types share a sitting — and still
     no step id: a record of steps done stays true. */
  const early = { ...DECLARATIONS, catalogue: [...CATALOGUE, { ...entry("lo_samr"), id: "lo_nytt" }],
    order: ORDER.map((o) => (o.skill === "lysingarord" ? { ...o, types: ["lo_nytt", ...o.types] } : o)) };
  const e = computePath(P, early);
  assert.notDeepEqual(e.sittings.map((s) => s.id), before.sittings.map((s) => s.id));
  assert.deepEqual(steps(e).filter((x) => x !== "type:lo_nytt").sort(), steps(before).sort());
  assert.deepEqual(e.moments.map((m) => m.id).sort(), before.moments.map((m) => m.id).sort());
  /* A new feature at the end of the order: one more moment, the others as they were. */
  const withFeature = { ...DECLARATIONS,
    features: [...FEATURES, { id: "nytt", beat: /** @type {"after"} */ ("after"), needs: [], target: "x" }],
    featureOrder: [...FEATURE_ORDER, "nytt"],
    texts: { ...TEXTS, features: { ...TEXTS.features, nytt: { nm: "Nýtt", text: "Nýtt." } } } };
  assert.deepEqual(guideFaults(withFeature), []);
  const f = computePath(P, withFeature);
  assert.deepEqual(f.moments.filter((m) => m.id !== "feature:nytt"), before.moments);
  assert.deepEqual(f.sittings.slice(0, before.m).map((s) => s.types), before.sittings.map((s) => s.types));
  assert.ok(f.featureAt.nytt > Math.max(...Object.values(before.featureAt).map((n) => n || 0)));
});

/* ---------- every step can be built ------------------------------------------------ */

/** A pupil standing at a point of the path: what they have met is switched
    on and nothing else; six words in learning once Orðin mín is open.
    `thyngd`: every skill's þyngd (a new pupil stands at the lowest). */
function pupilWith(P, types, { words, thyngd = null }) {
  const S = blankState();
  if (words) giveWords(S);
  const sess = newSession(S);
  if (thyngd) Object.keys(sess.diff).forEach((k) => { sess.diff[k] = thyngd; });
  return makeView({ S, sess, policy: narrowPolicy(P, { types }), today: DAY, inRun: true, mix: null });
}
/** Does the real chooser come up with this type for that pupil? The rarest
    (`tbl_fn` for a pupil in year 10) is one question in about 400, before #34
    and after it: 1500 tries missed it on one seed in forty. */
function chooserAsks(view, typeId, tries = 6000) {
  const rng = seeded(279);
  for (let k = 0; k < tries; k++) {
    const b = nextTask(lex, view, rng);
    if (b && b.task.typeId === typeId) return true;
  }
  return false;
}
/** Does its own builder build it, on some seed of twenty? */
function builds(view, typeId) {
  const rng = seeded(40);
  for (let k = 0; k < 20; k++) if (buildTask(lex, view, rng, typeId)) return true;
  return false;
}
/** Are the words in learning there in sitting n (opened in an earlier one)? */
const wordsBy = (path, n) => FEATURES.some((f) => (f.gives || []).includes("words") &&
  path.featureAt[f.id] !== null && path.featureAt[f.id] < n);

for (const name of [...YEARS, "year 10 with server grading"]) {
  test(`${name}: every step of the path can be built for a pupil standing at it — the real builders, the real chooser`, slow(), () => {
    const P = POLICIES[name], path = PATHS[name];
    const met = [];
    for (const s of path.sittings) {
      const view = pupilWith(P, [...met, ...s.types], { words: wordsBy(path, s.n) });
      for (const id of s.types) {
        assert.ok(builds(view, id), `Kynningaráfangi ${s.n}: ${id} builds nothing for a pupil standing there`);
        assert.ok(chooserAsks(view, id), `Kynningaráfangi ${s.n}: the chooser never asks ${id}`);
      }
      met.push(...s.types);
    }
    /* Ný tegund í dag: the guided part is over, so the words are there. */
    for (const g of path.rest) {
      const view = pupilWith(P, [...met, ...g.types], { words: true });
      for (const id of g.types) {
        assert.ok(builds(view, id), `${g.id}: ${id} builds nothing`);
        assert.ok(chooserAsks(view, id), `${g.id}: the chooser never asks ${id}`);
      }
      met.push(...g.types);
    }
    /* Behind a door: nothing at a new pupil's þyngd — which is why no
       sitting has it — and a question once the þyngd is there. */
    const all = [...met, ...path.waiting.map((w) => w.type)];
    for (const w of path.waiting) {
      assert.ok(!chooserAsks(pupilWith(P, all, { words: true }), w.type, 300), `${w.type} is asked at þyngd 1`);
      assert.ok(chooserAsks(pupilWith(P, all, { words: true, thyngd: w.thyngd }), w.type), `${w.type} is not asked at þyngd ${w.thyngd}`);
    }
  });
}

test("what a type declares it needs is true, both ways: nothing without it, and a type that declares nothing builds for a pupil who has nothing", slow(), () => {
  const P = POLICIES["year 10 with server grading"];
  for (const t of CATALOGUE) {
    if (!askedInSession(t) || t.door) continue;
    const bare = pupilWith(P, [t.id], { words: false });
    if (needsOf(t.id).includes("words")) {
      assert.ok(!chooserAsks(bare, t.id, 50), `${t.id} declares it needs words and is asked without them`);
      assert.ok(chooserAsks(pupilWith(P, [t.id], { words: true }), t.id), `${t.id} is not asked with words in learning`);
    } else {
      assert.ok(chooserAsks(bare, t.id, 200),
        `${t.id} builds nothing for a pupil with no words in learning: declare needs: ["words"] in core/catalogue.js`);
    }
  }
  /* `meaning` is never the chooser's answer inside a session. */
  assert.ok(!chooserAsks(pupilWith(P, ["meaning"], { words: true }), "meaning", 50));
});
