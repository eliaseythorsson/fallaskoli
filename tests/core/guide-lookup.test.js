/* Leiðarvísir's model (core/guide-lookup.js, #284): the look-up page is
   generated from the declarations, so every feature and every question type
   the pupil may be asked is on it exactly once, in the right state for the
   pupil, and a feature or a type added to the declarations is on it with no
   other change. ui/leidarvisir.js draws what this returns;
   tools/leidarvisir-test.mjs holds the page in a real browser. */

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { blankState, fullPolicy } from "../../src/js/core/state.js";
import { presetPolicy, sanitisePolicy } from "../../src/js/core/policy.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { CATALOGUE } from "../../src/js/core/catalogue.js";
import { FEATURES } from "../../src/js/core/features.js";
import { TEXTS } from "../../src/js/core/guide-tuning.js";
import { DECLARATIONS, askable, computePath } from "../../src/js/core/guide.js";
import { standing, openEverything, featureOpen, markExplained } from "../../src/js/core/guide-record.js";
import { throwawayPupil, previewPoints } from "../../src/js/core/guide-control.js";
import { lookupModel, filterLookup, foundText, fold } from "../../src/js/core/guide-lookup.js";
import { TARGETS, WHEN } from "../../src/js/ui/guide-targets.js";

const DAY = "2027-02-01";
const L = TEXTS.lookup;
const model = (S, o = {}) => lookupModel(S, fullPolicy(S), DAY, { targets: TARGETS, ...o });
/** A pupil of a year with no guide record: progress from before the guide. */
function plainPupil(year) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  return S;
}
const at = (year, n) => throwawayPupil(year, n, DAY).S;
const featureIds = (m) => m.features.flatMap((g) => g.features.map((f) => f.id));
const typeIds = (m) => m.skills.flatMap((s) => s.types.map((t) => t.id));
const once = (list) => new Set(list).size === list.length;

for (const year of [8, 9, 10]) {
  test(`year ${year}: every feature and every askable type is on the page exactly once, whoever the pupil is`, () => {
    const m8 = previewPoints(year).m;
    const pupils = { none: plainPupil(year), start: at(year, 0), mid: at(year, Math.floor(m8 / 2)), finished: at(year, m8),
      all: at(year, Infinity) };
    const opened = at(year, 4);
    openEverything(opened, DAY);
    pupils.opened = opened;
    for (const [who, S] of Object.entries(pupils)) {
      const m = model(S);
      const P = fullPolicy(S);
      assert.ok(once(featureIds(m)), `${who}: a feature twice`);
      assert.deepEqual([...featureIds(m)].sort(), FEATURES.map((f) => f.id).sort(), `${who}: the features`);
      assert.ok(once(typeIds(m)), `${who}: a type twice`);
      assert.deepEqual([...typeIds(m)].sort(), CATALOGUE.filter((t) => askable(P, t)).map((t) => t.id).sort(), `${who}: the types`);
      assert.deepEqual(m.counts, { features: FEATURES.length, types: typeIds(m).length });
      /* A feature explained with another stands in its leader's group, after it. */
      for (const f of FEATURES.filter((x) => x.with)) {
        const g = m.features.find((x) => x.features.some((y) => y.id === f.id));
        assert.equal(g.features[0].id, f.with, `${who}: ${f.id} is grouped with ${f.with}`);
        assert.equal(g.moment, `feature:${f.with}`);
      }
      /* Every name, explanation and description is the declarations' own. */
      for (const f of m.features.flatMap((g) => g.features)) {
        assert.equal(f.name, TEXTS.features[f.id].nm);
        assert.equal(f.text, TEXTS.features[f.id].text);
        assert.equal(f.target, FEATURES.find((x) => x.id === f.id).target);
      }
      for (const t of m.skills.flatMap((s) => s.types)) {
        const c = CATALOGUE.find((x) => x.id === t.id);
        assert.equal(t.name, c.nm);
        assert.equal(t.text, c.ds);
      }
      /* The flokkar stand in the guide's order. */
      const order = DECLARATIONS.order.map((o) => o.skill);
      const mine = m.skills.map((s) => s.skill);
      assert.deepEqual(mine, order.filter((s) => mine.includes(s)), `${who}: the order of the flokkar`);
      for (const s of m.skills) { assert.equal(s.total, s.types.length); assert.ok(s.name && s.countText); }
    }
  });
}

test("a pupil with no record: everything is open, nothing is said of sittings, and there is no map", () => {
  const m = model(plainPupil(8));
  assert.equal(m.guide, "none");
  assert.equal(m.map, null);
  assert.equal(m.note, "");
  for (const g of m.features) {
    assert.equal(g.state, "open"); assert.equal(g.stateText, ""); assert.equal(g.n, null);
    assert.ok(g.features.every((f) => f.show));
  }
  for (const s of m.skills) {
    assert.equal(s.met, s.total);
    assert.equal(s.countText, s.total === 1 ? L.countOne : `${s.total} tegundir`);
    for (const t of s.types) { assert.equal(t.state, "open"); assert.equal(t.stateText, ""); assert.equal(t.met, true); }
  }
  /* The same for nobody at all. */
  assert.equal(lookupModel(null, fullPolicy(blankState()), DAY).guide, "none");
});

test("a new pupil, before the first sitting: only the start is open, and everything says when it comes", () => {
  const S = at(8, 0);
  const m = model(S);
  const st = standing(S, fullPolicy(S), DAY);
  assert.equal(m.guide, "on");
  for (const g of m.features) {
    const lead = FEATURES.find((f) => f.id === g.features[0].id);
    for (const f of g.features) assert.equal(f.show, featureOpen(S, f.id), f.id);
    if (lead.start) { assert.equal(g.state, "explained"); continue; }
    if (lead.eventOnly) {
      assert.equal(g.state, "event");
      assert.equal(g.stateText, L.events[lead.event] || L.events.other);
      continue;
    }
    assert.equal(g.state, "sitting", lead.id);
    assert.equal(g.n, st.path.featureAt[lead.id]);
    assert.ok(g.stateText.startsWith(`Opnast í kynningaráfanga ${g.n}`), g.stateText);
    assert.equal(g.stateText.endsWith("eða fyrr"), !!lead.event, lead.id);
  }
  /* The groups stand in the order the path explains them. */
  const ns = m.features.filter((g) => g.state === "sitting").map((g) => g.n);
  assert.deepEqual(ns, [...ns].sort((a, b) => a - b));
  assert.equal(m.features[0].features[0].id, "namsleidin");
  for (const t of m.skills.flatMap((s) => s.types)) {
    const p = st.path.typeAt[t.id];
    assert.equal(t.met, false);
    if (p.where === "sitting") { assert.equal(t.state, "sitting"); assert.equal(t.stateText, `Kemur í kynningaráfanga ${p.n}`); assert.equal(t.n, p.n); }
    else if (p.where === "rest") { assert.equal(t.state, "today"); assert.ok(t.stateText.includes(TEXTS.labels.newToday)); }
    else if (p.where === "waiting") { assert.equal(t.state, "door"); assert.equal(t.thyngd, p.thyngd); assert.ok(t.stateText.includes(String(p.thyngd))); }
    else if (p.where === "never") { assert.equal(t.state, "never"); assert.equal(t.stateText, L.type.never); }
  }
  for (const k of ["sitting", "today", "door", "never"])
    assert.ok(m.skills.some((s) => s.types.some((t) => t.state === k)), `year 8 has a type that is "${k}"`);
  assert.ok(m.map && !m.map.finished);
  assert.equal(m.map.label, `Kynningaráfangi 1 af ${st.m}`);
  assert.equal(m.map.path, st.path);
});

test("mid-guide: what is behind is open or met, what is ahead says its sitting, and the map says Kynningaráfangi N af M", () => {
  const S = at(8, 7);
  const m = model(S);
  const st = standing(S, fullPolicy(S), DAY);
  assert.equal(m.guide, "on");
  assert.equal(m.map.label, `Kynningaráfangi ${st.n} af ${st.m}`);
  assert.equal(st.n, 8);
  for (const g of m.features) {
    const open = featureOpen(S, g.features[0].id);
    assert.equal(g.state === "explained", open, g.moment);
    assert.ok(g.features.every((f) => f.show === open));
    if (g.state === "explained") assert.equal(g.stateText, L.feature.explained);
    if (g.state === "sitting") assert.ok(g.n >= st.n, `${g.moment}: Opnast í kynningaráfanga ${g.n}, and the pupil is at ${st.n}`);
  }
  assert.ok(m.features.some((g) => g.state === "explained" && !FEATURES.find((f) => f.id === g.features[0].id).start));
  assert.ok(m.features.some((g) => g.state === "sitting"));
  for (const s of m.skills) {
    assert.equal(s.met, s.types.filter((t) => st.met.has(t.id)).length);
    for (const t of s.types) {
      assert.equal(t.met, st.met.has(t.id), t.id);
      assert.equal(t.state === "met", t.met, t.id);
      if (t.state === "sitting") assert.ok(t.n >= st.n, t.id);
    }
    assert.ok(s.countText.includes(`${s.met} af ${s.total} ${s.met % 10 === 1 && s.met % 100 !== 11 ? "komin" : "komnar"}`), s.countText);
  }
  assert.ok(m.skills.some((s) => s.met > 0) && m.skills.some((s) => s.met === 0));
});

test("a moment whose place has passed unexplained opens soon; a sitting with a type not met comes again, next", () => {
  const S = at(8, 7);
  let st = standing(S, fullPolicy(S), DAY);
  const behind = st.path.sittings.find((s) => s.n < st.n && s.after && s.types.length);
  /* The moment alone: its sitting stays behind, and the moment opens soon. */
  delete S.guide.told[behind.after];
  let g = model(S).features.find((x) => x.moment === behind.after);
  assert.equal(g.state, "soon");
  assert.equal(g.stateText, L.feature.soon);
  assert.ok(g.features.every((f) => !f.show));
  /* A type of it too: the sitting is ahead again, and next — with its moment. */
  delete S.guide.done[`type:${behind.types[0]}`];
  st = standing(S, fullPolicy(S), DAY);
  assert.equal(st.next.sitting.id, behind.id);
  const m = model(S);
  g = m.features.find((x) => x.moment === behind.after);
  assert.deepEqual([g.state, g.n], ["sitting", st.n]);
  const t = m.skills.flatMap((s) => s.types).find((x) => x.id === behind.types[0]);
  assert.deepEqual([t.state, t.n], ["sitting", st.n]);
});

test("finished: the map says so, every placed feature is open, the rest arrives as Ný tegund í dag", () => {
  const S = at(8, previewPoints(8).m);
  const m = model(S);
  assert.equal(m.guide, "finished");
  assert.ok(m.map.finished);
  assert.equal(m.map.label, TEXTS.map.finished);
  for (const g of m.features) {
    const lead = FEATURES.find((f) => f.id === g.features[0].id);
    assert.equal(g.state, lead.eventOnly ? "event" : "explained", lead.id);
  }
  const types = m.skills.flatMap((s) => s.types);
  assert.ok(types.every((t) => ["met", "today", "door", "never"].includes(t.state)));
  assert.ok(types.some((t) => t.state === "today") && types.some((t) => t.state === "met"));
  /* An event-only feature, once its event has happened and it was explained. */
  markExplained(S, "feature:lifandi_umferd", DAY);
  const g = model(S).features.find((x) => x.moment === "feature:lifandi_umferd");
  assert.equal(g.state, "explained");
  assert.ok(g.features[0].show);
  /* Every day of Ný tegund í dag done: nothing is left to come but doors. */
  const all = model(at(8, Infinity));
  assert.ok(all.skills.flatMap((s) => s.types).every((t) => ["met", "door", "never"].includes(t.state)));
});

test("everything opened: all open, no map, and a line that says why", () => {
  const S = at(9, 5);
  openEverything(S, DAY);
  const m = model(S);
  assert.equal(m.guide, "opened");
  assert.equal(m.map, null);
  assert.equal(m.note, L.opened);
  assert.ok(m.features.every((g) => g.state === "open" && g.features.every((f) => f.show)));
  assert.ok(m.skills.every((s) => s.types.every((t) => t.state === "open" && t.met)));
});

test("where a feature lives comes from the registry of targets that is passed in", () => {
  const m = model(plainPupil(8));
  const by = Object.fromEntries(m.features.flatMap((g) => g.features).map((f) => [f.id, f]));
  assert.equal(by.faernikort.where, L.top);
  assert.equal(by.ordin_min.where, "Merki og framvinda › Orðasafn");
  assert.equal(by.ordin_min.view, "progress");
  assert.equal(by.ordin_min.pane, "words");
  assert.equal(by.ordin_min.whereText, "Hvar: Merki og framvinda › Orðasafn");
  assert.equal(by.lotuval.where, "Æfa");
  assert.equal(by.annad_taekifaeri.where, `Æfa, ${L.when.retry}`);
  assert.equal(by.namsleidin.where, "Æfa");
  for (const f of Object.values(by)) assert.ok(f.where, `${f.id} has a place`);
  /* Another registry, another place; none, no place — and nothing breaks. */
  const moved = model(plainPupil(8), { targets: { ...TARGETS, "tab.map": { view: "settings", when: "rest" } } });
  assert.equal(moved.features.flatMap((g) => g.features).find((f) => f.id === "faernikort").where, "Stillingar");
  const bare = lookupModel(plainPupil(8), fullPolicy(plainPupil(8)), DAY);
  assert.ok(bare.features.flatMap((g) => g.features).every((f) => f.where === "" && f.whereText === ""));
});

test("the page's names of tabs and panes are the page's own, and every passing state has words", () => {
  const body = fs.readFileSync(new URL("../../src/body.html", import.meta.url), "utf8");
  for (const [view, name] of Object.entries(L.views)) {
    const m = new RegExp(`data-view="${view}">(.*?)</button>`).exec(body);
    assert.ok(m, `no tab ${view} in src/body.html`);
    /* The tab's other label, shown while a feature of it is not yet explained (#283), is not its name. */
    assert.equal(m[1].replace(/<span class="tabplain">.*?<\/span>/g, "").replace(/<[^>]+>/g, ""), name, `TEXTS.lookup.views.${view}`);
  }
  for (const [pane, name] of Object.entries(L.panes))
    assert.ok(new RegExp(`data-pane="${pane}"[^>]*>${name}</button>`).test(body), `TEXTS.lookup.panes.${pane}`);
  const views = new Set(Object.values(TARGETS).map((t) => t.view).filter(Boolean));
  for (const v of views) assert.ok(L.views[v], `TEXTS.lookup.views.${v}`);
  for (const k of Object.keys(L.when)) assert.ok(Object.hasOwn(WHEN, k), `TEXTS.lookup.when.${k} is not a state of ui/guide-targets.js`);
  /* A target of a passing state is either on a tab or has words of its own. */
  for (const [key, t] of Object.entries(TARGETS))
    if (!["rest", "thyngd"].includes(t.when)) assert.ok(L.when[t.when], `${key}: TEXTS.lookup.when.${t.when}`);
});

test("a feature added to the declarations is on the page, with no other change", () => {
  const S = at(8, 3);
  const d = { ...DECLARATIONS,
    features: [...FEATURES,
      { id: "nytt", beat: "after", needs: [], target: "tab.settings" },
      { id: "nytt_med", beat: "after", needs: [], target: "tab.map", with: "nytt" },
      { id: "nytt_atvik", beat: "before", needs: [], target: "practice.live", event: "something.new", eventOnly: true }],
    featureOrder: [...DECLARATIONS.featureOrder, "nytt"],
    texts: { ...TEXTS, features: { ...TEXTS.features, nytt: { nm: "Nýtt", text: "Nýr hluti." },
      nytt_med: { nm: "Með nýju", text: "Fylgir með." }, nytt_atvik: { nm: "Nýtt atvik", text: "Gerist seinna." } } } };
  const m = lookupModel(S, fullPolicy(S), DAY, { targets: TARGETS, d });
  assert.equal(m.counts.features, FEATURES.length + 3);
  assert.ok(once(featureIds(m)));
  const g = m.features.find((x) => x.moment === "feature:nytt");
  assert.deepEqual(g.features.map((f) => [f.id, f.name, f.text]), [["nytt", "Nýtt", "Nýr hluti."], ["nytt_med", "Með nýju", "Fylgir með."]]);
  assert.equal(g.state, "sitting");
  assert.equal(g.n, computePath(fullPolicy(S), d).featureAt.nytt);
  const e = m.features.find((x) => x.moment === "feature:nytt_atvik");
  assert.equal(e.state, "event");
  assert.equal(e.stateText, L.events.other);
  /* Declared and left out of the order and the words: still on the page. */
  const bare = { ...DECLARATIONS, features: [...FEATURES, { id: "gleymt", beat: "before", needs: [], target: "tabs" }] };
  const b = lookupModel(plainPupil(8), fullPolicy(plainPupil(8)), DAY, { d: bare });
  assert.ok(featureIds(b).includes("gleymt"));
  assert.equal(b.features.flatMap((x) => x.features).find((f) => f.id === "gleymt").name, "gleymt");
});

test("a question type added to the declarations is on the page, with no other change", () => {
  const S = at(8, 3);
  const fresh = { ...CATALOGUE.find((t) => t.id === "no_val"), id: "no_nytt", nm: "Ný tegund", ds: "Lýsing á nýrri tegund" };
  const d = { ...DECLARATIONS, catalogue: [...CATALOGUE, fresh] };
  const m = lookupModel(S, fullPolicy(S), DAY, { d });
  const s = m.skills.find((x) => x.skill === "nafnord");
  const t = s.types.find((x) => x.id === "no_nytt");
  assert.deepEqual([t.name, t.text, t.met], ["Ný tegund", "Lýsing á nýrri tegund", false]);
  assert.ok(["sitting", "today"].includes(t.state), t.state);
  /* Unranked, it stands last in its flokkur; ranked, where the order says. */
  assert.equal(s.types[s.types.length - 1].id, "no_nytt");
  const ranked = { ...d, order: DECLARATIONS.order.map((o) => (o.skill === "nafnord" ? { ...o, types: ["no_nytt", ...o.types] } : o)) };
  assert.equal(lookupModel(S, fullPolicy(S), DAY, { d: ranked }).skills.find((x) => x.skill === "nafnord").types[0].id, "no_nytt");
  assert.equal(m.counts.types, lookupModel(S, fullPolicy(S), DAY).counts.types + 1);
});

test("a type the policy does not allow is not on the page", () => {
  const S = plainPupil(8);
  S.enabled.nafnord = false;
  const m = model(S);
  const P = fullPolicy(S);
  assert.ok(!typeIds(m).some((id) => !askable(P, CATALOGUE.find((t) => t.id === id))));
  assert.ok(typeIds(m).length < typeIds(model(plainPupil(8))).length);
  assert.ok(typeIds(model(plainPupil(8))).length < typeIds(model(plainPupil(10))).length, "year 10 has more types than year 8");
});

test("the model reads the pupil and changes nothing", () => {
  for (const S of [plainPupil(8), at(8, 0), at(8, 6), at(8, Infinity)]) {
    const before = JSON.stringify(S);
    model(S);
    filterLookup(model(S), "nafnorð");
    assert.equal(JSON.stringify(S), before);
  }
});

test("the search: names, explanations, places and the flokkur's name; folded letters; every word", () => {
  const m = model(at(8, 5));
  assert.equal(filterLookup(m, ""), m);
  assert.equal(filterLookup(m, "   "), m);
  const duel = filterLookup(m, "einvígi");
  assert.ok(featureIds(duel).includes("einvigi") && featureIds(duel).includes("lidaeinvigi"));
  assert.ok(!featureIds(duel).includes("xp"));
  assert.deepEqual(featureIds(filterLookup(m, "EINVIGI")), featureIds(duel), "case and accents are folded");
  assert.deepEqual(featureIds(filterLookup(m, "thyngd")), featureIds(filterLookup(m, "þyngd")));
  assert.ok(featureIds(filterLookup(m, "þyngd")).includes("thyngd"));
  /* A group stays whole: Lesefni is explained with the tabs. */
  assert.deepEqual(filterLookup(m, "stuttar síður").features.map((g) => g.features.map((f) => f.id)), [["flipar", "lesefni"]]);
  /* The flokkur's name finds all its types; a type's own words find it alone. */
  const noun = filterLookup(m, "lýsingarorð");
  const lo = m.skills.find((s) => s.skill === "lysingarord");
  assert.equal(noun.skills.find((s) => s.skill === "lysingarord").types.length, lo.types.length);
  const one = filterLookup(m, CATALOGUE.find((t) => t.id === "lo_stig").nm);
  assert.ok(typeIds(one).includes("lo_stig"));
  /* The place is searched too. */
  assert.ok(featureIds(filterLookup(m, "orðasafn")).includes("ordin_min"));
  /* Every word must be found. */
  assert.equal(filterLookup(m, "einvígi zzzz").counts.features, 0);
  const none = filterLookup(m, "zzzzqq");
  assert.deepEqual(none.counts, { features: 0, types: 0 });
  assert.equal(foundText(none), L.none);
  assert.equal(none.map, m.map);
  assert.match(foundText(duel), /^\d+ niðurstöður$|^\d*1 niðurstaða$/);
  const c = filterLookup(m, "einvígi").counts;
  const nc = c.features + c.types;
  assert.equal(foundText(duel), `${nc} ${nc % 10 === 1 && nc % 100 !== 11 ? "niðurstaða" : "niðurstöður"}`);
  assert.equal(fold("  Þyngd  Æfa ÖRÐ é "), "thyngd aefa ord e");
});
