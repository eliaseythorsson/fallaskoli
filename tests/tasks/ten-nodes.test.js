/* Issue #247: the ten nodes of the curriculum map that had no questions.

     so-samsettar-tidir   so_tid, so_samsett                    (tasks/tidir.js)
     ob-atviksord         ob_ao_flokkur, ob_ao_stadur, ob_ao_stig (tasks/atviksord.js)
     or-ordtok            or_ordtak, or_malshattur, or_samband  (tasks/ordtok.js)
     or-ordhlutar         or_samsetning, or_lidir, or_ordhluti  (tasks/ordhlutar.js)
     or-hljodbreytingar   or_hljodbreyting, or_skylt            (tasks/ordhlutar.js)
     mb-malsnid           mb_snid_ord, mb_snid_finna, mb_snid   (tasks/malsnid.js)
     st-n-nn              st_nn_greinir, st_nn                  (tasks/stafsetning.js)
     st-y                 st_y
     st-stor-stafur       st_stafur_ord, st_stafur
     st-greinarmerki      st_merki, st_setning

   What the items themselves are held to (BÍN, Greynir, ÍNO, the rules of each
   list) is the build's part (pipeline/exercises_more.py). Here: that
   every type is on its node with a page, a pattern and a worked example; that
   what a builder DERIVES is right (a tense from the parse, the article's n,
   the wrong options of a set); and that a question never offers a second
   right answer of its own making. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { EX } from "../../data/exercises.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { CATALOGUE, catalogueEntry } from "../../src/js/core/catalogue.js";
import { NODES, nodeById, backlog, presetContent, PLANNED_CATEGORIES } from "../../src/js/core/curriculum.js";
import { PATTERNS, patternById } from "../../src/js/core/diagnosis.js";
import { NODE_PATTERNS, LOOSE_PATTERNS } from "../../src/js/core/skillmap.js";
import { LESSONS, lessonFor } from "../../src/js/core/lessons.js";
import { EXAMPLES } from "../../src/js/content/examples.js";
import { skillById } from "../../src/js/core/skills.js";
import { judge } from "../../src/js/core/answer.js";
import { questionSig } from "../../src/js/core/run.js";
import { typeById } from "../../src/js/tasks/index.js";
import { TENSES, tenseWhy } from "../../src/js/tasks/tidir.js";
import { regularDegrees } from "../../src/js/tasks/atviksord.js";
import { buildFresh, freshView, poolLex } from "../pools.js";
import { seeded } from "../../src/js/core/duel.js";
import { slow } from "../slow.js";

const lex = buildLexicon(DATA);
const NODE_TYPES = {
  "so-samsettar-tidir": ["so_tid", "so_samsett"],
  "ob-atviksord": ["ob_ao_flokkur", "ob_ao_stadur", "ob_ao_stig"],
  "or-ordtok": ["or_ordtak", "or_malshattur", "or_samband"],
  "or-ordhlutar": ["or_samsetning", "or_lidir", "or_ordhluti"],
  "or-hljodbreytingar": ["or_hljodbreyting", "or_skylt"],
  "mb-malsnid": ["mb_snid_ord", "mb_snid_finna", "mb_snid"],
  "st-n-nn": ["st_nn_greinir", "st_nn"],
  "st-y": ["st_y"],
  "st-stor-stafur": ["st_stafur_ord", "st_stafur"],
  "st-greinarmerki": ["st_merki", "st_setning"],
};
const ALL = Object.values(NODE_TYPES).flat();
const lowerFirst = (w) => w.charAt(0).toLowerCase() + w.slice(1);
/** A few hundred questions of a type, across the bands. */
const sample = (id, n = 120) => [1, 3, 5, 7].flatMap((b) => buildFresh(id, b, n, 7000 + b));

/* ---------- on the map ------------------------------------------------------ */

test("the ten nodes have their types, a page of their own, a pattern and a worked example", () => {
  const ids = CATALOGUE.map((t) => t.id);
  /* appended after everything that was there, in this order */
  assert.deepEqual(ids.slice(ids.indexOf("so_tid")), ALL.filter((id) => ids.includes(id))
    .sort((a, b) => ids.indexOf(a) - ids.indexOf(b)));
  assert.equal(ids[ids.indexOf("so_tid") - 1], "fr_eigin");
  assert.equal(ids.length - ids.indexOf("so_tid"), ALL.length);
  for (const [nid, types] of Object.entries(NODE_TYPES)) {
    const n = nodeById(nid);
    assert.deepEqual(n.types, types, nid);
    assert.equal(n.cover, "full", nid);
    assert.equal(n.item, undefined, `${nid} is no longer backlog`);
    const page = LESSONS.find((l) => l.id === n.lesson);
    assert.ok(page, `${nid}: no page ${n.lesson}`);
    assert.equal(page.skill, n.cat, `${nid}: its page is filed under ${page.skill}`);
    assert.ok(page.blocks.length >= 8 && page.check.length >= 3, `${n.lesson}: a page, not a stub`);
    assert.ok(!/í vinnslu/.test(JSON.stringify(page)), `${n.lesson}: a placeholder`);
    assert.ok((NODE_PATTERNS[nid] || []).length, `${nid}: no error pattern on the skill map`);
    for (const id of types) {
      const c = catalogueEntry(id);
      assert.equal(c.skill, n.cat, id);
      assert.equal(c.grader, "app", id);
      assert.equal(c.recall, false, id);
      assert.ok(EXAMPLES[id] && !/í vinnslu/.test(JSON.stringify(EXAMPLES[id])), `${id}: no worked example`);
      assert.ok(PATTERNS.some((p) => p.types.includes(id) && p.lesson === n.lesson), `${id}: no pattern points at ${n.lesson}`);
    }
  }
  /* nothing with a criterion is left without questions but the words in learning, which wait for #11 */
  assert.deepEqual(backlog().filter((n) => !n.types.length).map((n) => n.id), ["nams-ordin"]);
});

test("Stafsetning is a skill of year 8, and no category is only planned any more", () => {
  const s = skillById("stafsetning");
  assert.ok(s && s.cur === "8. bekkur");
  assert.deepEqual(PLANNED_CATEGORIES, []);
  assert.deepEqual(NODES.filter((n) => n.cat === "stafsetning").map((n) => n.id),
    ["st-n-nn", "st-y", "st-stor-stafur", "st-greinarmerki"]);
  for (const y of [8, 9, 10]) assert.ok(presetContent(y).skills.includes("stafsetning"), `${y}`);
  /* the two spelling slips read from every typed form now have a node whose button practises them */
  assert.deepEqual(NODE_PATTERNS["st-n-nn"], ["n_nn"]);
  assert.deepEqual(NODE_PATTERNS["st-y"], ["y_i"]);
  assert.ok(!LOOSE_PATTERNS.includes("n_nn") && !LOOSE_PATTERNS.includes("y_i"));
  assert.equal(patternById("n_nn").lesson, "n-nn");
  assert.equal(patternById("y_i").lesson, "y-reglur");
});

test("each question opens its own page, a right answer is right, a wrong one is charged to its pattern", () => {
  for (const [nid, types] of Object.entries(NODE_TYPES)) {
    for (const id of types) {
      const tasks = sample(id, 30);
      assert.ok(tasks.length >= 60, `${id}: built ${tasks.length} of 120`);
      for (const t of tasks) {
        assert.equal(lessonFor(t), nodeById(nid).lesson, `${id}: opens ${lessonFor(t)}`);
        assert.ok(t.cell && typeof t.cell === "string", `${id}: no cell`);
        const right = t.type === "gap" ? { text: t.answers[0] }
          : t.type === "tap" ? { sel: t.targets }
          : { picked: t.answer, ...(t.second ? { picked2: t.second.answer } : {}) };
        assert.equal(judge(t, right).ok, true, `${id}: its own answer is judged wrong (${t.answer || t.answers})`);
        if (t.type === "choice") {
          const wrong = t.options.find((o) => o !== t.answer);
          const j = judge(t, { picked: wrong, ...(t.second ? { picked2: t.second.answer } : {}) });
          assert.equal(j.ok, false, id);
          assert.deepEqual(j.resp.ids, t.miss, `${id}: a miss is not charged to ${t.miss}`);
          for (const p of t.miss) assert.ok(patternById(p), `${id}: no pattern ${p}`);
        }
      }
    }
  }
});

test("two different items of a list are two different questions to a session (questionSig)", () => {
  for (const id of ["or_malshattur", "or_samsetning", "or_ordhluti", "or_hljodbreyting", "st_stafur_ord",
    "st_merki", "st_setning", "mb_snid"]) {
    const tasks = sample(id, 60);
    const sigs = new Set(tasks.map(questionSig));
    const items = new Set(tasks.map((t) => t.item));
    assert.ok(items.size >= 20, `${id}: ${items.size} items in ${tasks.length} questions`);
    assert.ok(sigs.size >= items.size, `${id}: ${sigs.size} signatures for ${items.size} items`);
  }
});

/* ---------- Samsettar tíðir ------------------------------------------------- */

/* The table of tasks/tidir.js, written out again here on purpose: the test
   reads the marks of the marked words and says the tense itself. */
function tenseOf(t) {
  const m = t.marks.map((j) => t.s.tok[j]);
  const [a, b, c] = m;
  if (m.length === 1) return /-NT-/.test(a.m) ? "nútíð" : "þátíð";
  if (a.l === "hafa") return /-NT-/.test(a.m) ? "núliðin tíð" : "þáliðin tíð";
  assert.equal(a.l, "munu");
  const past = /-ÞT-/.test(a.m);
  if (m.length === 2) return past ? "skildagatíð" : "framtíð";
  assert.equal(b.l, "hafa");
  assert.match(c.m, /SAGNB/);
  return past ? "þáskildagatíð" : "þáframtíð";
}

test("so_tid: the tense is what the parse of the marked words says, in every question", () => {
  const seen = new Set();
  for (const band of [1, 2, 3, 4, 5, 6, 7]) {
    for (const t of buildFresh("so_tid", band, 250, 9000 + band)) {
      assert.equal(t.answer, tenseOf(t), `${t.s.t}: ${t.question}`);
      assert.ok(t.options.includes(t.answer));
      /* the first word marked is a finite verb in the framsöguháttur (or mundi/myndi), never a subjunctive of hafa */
      const first = t.s.tok[t.marks[0]];
      assert.ok(first.l === "munu" || /^GM-FH-/.test(first.m), `${t.s.t}: ${first.w} ${first.m}`);
      /* the main verb is the last word marked, a sagnbót after hafa and a nafnháttur after munu */
      if (t.marks.length > 1) {
        const last = t.s.tok[t.marks[t.marks.length - 1]], aux = t.s.tok[t.marks[t.marks.length - 2]];
        assert.match(last.m, aux.l === "hafa" ? /SAGNB$/ : /^GM-NH$/, t.s.t);
        assert.ok(!["vera", "verða"].includes(last.l), `${t.s.t}: a þolmynd is not asked`);
      }
      if (band < 4) assert.ok(TENSES.indexOf(t.answer) < 5, `þyngd ${band} asked ${t.answer}`);
      assert.deepEqual(t.options, band < 4 ? TENSES.slice(0, 5) : TENSES);
      assert.ok(t.why.includes(t.answer), t.why);
      seen.add(t.answer);
    }
  }
  assert.deepEqual([...seen].sort(), [...TENSES].sort(), "every tense is asked somewhere");
});

test("so_tid: the bank has enough sentences in each compound tense for the question to vary", () => {
  const n = {};
  for (const t of buildFresh("so_tid", 7, 3000, 31000)) (n[t.answer] ||= new Set()).add(t.s.t);
  for (const k of TENSES.slice(2)) assert.ok((n[k] || new Set()).size >= 8, `${k}: ${(n[k] || new Set()).size} sentences`);
  for (const k of ["núliðin tíð", "þáliðin tíð", "framtíð"]) assert.ok(n[k].size >= 25, `${k}: ${n[k].size}`);
});

test("so_samsett: the auxiliary is hafa or munu in the tense the name says, and the words are BÍN's or the bank's", () => {
  const hafa = lex.lookup("hafa", "so"), munu = lex.lookup("munu", "so");
  const cells = (w, re) => new Set(Object.entries(w.forms).filter(([m]) => re.test(m)).flatMap(([, f]) => f));
  const AUX = {
    "núliðin tíð": cells(hafa, /^GM-FH-NT-/), "þáliðin tíð": cells(hafa, /^GM-FH-ÞT-/),
    "framtíð": cells(munu, /^GM-FH-NT-/), "þáframtíð": cells(munu, /^GM-FH-NT-/),
    "skildagatíð": cells(munu, /^GM-(FH|VH)-ÞT-/), "þáskildagatíð": cells(munu, /^GM-(FH|VH)-ÞT-/),
  };
  let inSentence = 0, alone = 0;
  const tenses = new Set();
  for (const band of [1, 2, 3, 4, 6]) {
    for (const t of buildFresh("so_samsett", band, 200, 12000 + band)) {
      const tense = t.cell.replace("samsett:", "");
      tenses.add(tense);
      assert.ok(TENSES.slice(2).includes(tense), tense);
      if (band < 3) assert.ok(["núliðin tíð", "þáliðin tíð"].includes(tense), `þyngd ${band}: ${tense}`);
      for (const a of t.answers) {
        const words = a.split(" ");
        assert.ok(AUX[tense].has(words[0]), `${a}: ${words[0]} is not the auxiliary of ${tense}`);
        assert.equal(words.length, /^þá(fram|skil)/.test(tense) ? 3 : 2, a);
        if (words.length === 3) assert.equal(words[1], "hafa", a);
        assert.equal(judge(t, { text: a }).ok, true, a);
      }
      /* the bare auxiliary is not enough, and neither is the main verb alone */
      assert.equal(judge(t, { text: t.answers[0].split(" ")[0] }).ok, false);
      assert.equal(judge(t, { text: t.answers[0].split(" ").pop() }).ok, false);
      if (t.s) {
        inSentence++;
        assert.equal(t.s.tok.filter((x) => x.w === "___").length, 1);
        assert.equal(t.s.tok[t.i].w, "___");
        /* the blank filled in is a sentence of the bank */
        const whole = t.s.tok.map((x) => (x.w === "___" ? t.answers[0] : x.w)).join(" ").toLowerCase();
        assert.ok(lex.sentences.some((s) => s.tok.map((x) => x.w).join(" ").toLowerCase() === whole), whole);
        assert.match(t.cue, new RegExp(` · ${tense}$`));
      } else {
        alone++;
        const v = lex.lookup(t.word.split("|")[0], "so");
        assert.ok(v, t.word);
        const main = t.answers[0].split(" ").pop();
        assert.ok((v.forms[/framtíð|skildagatíð/.test(tense) && !/^þá/.test(tense) ? "GM-NH" : "GM-SAGNB"] || []).includes(main),
          `${t.answers[0]}: ${main} is not that form of ${v.o}`);
        assert.ok(t.prompt.includes("___") && t.prompt.includes(tense));
      }
    }
  }
  assert.ok(inSentence > 100 && alone > 100, `${inSentence} in a sentence, ${alone} alone`);
  assert.equal(tenses.size, 6);
  assert.match(tenseWhy("núliðin tíð", "hefur lesið", "hefur", "lesið"), /hafa\* í \*\*nútíð\*\*/);
});

/* ---------- Atviksorð -------------------------------------------------------- */

test("ob_ao_flokkur: the word marked is an adverb of the sentence, and its kind is the table's", () => {
  const kind = new Map(EX.adverbKinds.map((x) => [x.o, x.k]));
  const kinds = EX.adverbKindNames.map((x) => x.k);
  const seen = new Set();
  for (const t of sample("ob_ao_flokkur", 300)) {
    const tok = t.s.tok[t.i];
    assert.equal(tok.c, "atviksorð", t.s.t);
    assert.ok(!tok.rj);
    assert.equal(t.answer, kind.get(tok.l), `${tok.l} in ${t.s.t}`);
    assert.deepEqual(t.options, kinds, "the same options in the same order every time");
    assert.ok(t.why.includes(t.answer));
    seen.add(t.answer);
  }
  assert.ok(seen.size >= 3, `only ${[...seen]} asked`);
  /* a kind the bank has no sentence for is never the answer, and is still an option: say which, so it is no surprise */
  const inBank = new Set(lex.sentences.flatMap((s) => s.tok.filter((x) => x.c === "atviksorð" && kind.has(x.l)).map((x) => kind.get(x.l))));
  assert.deepEqual([...seen].sort(), [...inBank].sort());
});

test("ob_ao_stadur: the three options are one set, in the order hvert – hvar – hvaðan, each wrong one with its reason", () => {
  for (const t of sample("ob_ao_stadur", 80)) {
    const x = EX.adverbPlace.find((y) => y.t === t.item);
    assert.ok(x, t.item);
    assert.deepEqual(t.options.map((o) => o.toLowerCase()), x.set);
    assert.equal(t.answer.toLowerCase(), x.a);
    assert.equal(t.cell, "aostadur:" + ["hvert", "hvar", "hvaðan"][x.set.indexOf(x.a)]);
    for (const o of t.options) if (o !== t.answer) assert.ok(t.whyNot[o], `${o}: no reason`);
    if (t.i === 0) assert.match(t.answer, /^\p{Lu}/u);
  }
  /* every member of every set is the answer somewhere */
  const used = new Set(EX.adverbPlace.map((x) => x.a));
  for (const x of EX.adverbPlace) for (const w of x.set) assert.ok(used.has(w), `${w} is never the answer`);
});

test("ob_ao_stig: the form asked is BÍN's, in a sentence and beside the adverb", () => {
  let inSentence = 0, alone = 0;
  const forms = new Map(EX.adverbForms.map((x) => [x.o, x]));
  for (const t of sample("ob_ao_stig", 200)) {
    const stig = t.cell.replace("aostig:", "");
    assert.ok(["miðstig", "efsta stig"].includes(stig));
    if (t.s) {
      inSentence++;
      const x = EX.adverbDegree.find((y) => y.t === t.item);
      assert.deepEqual(t.answers, x.a);
      assert.equal(x.stig, stig);
      assert.equal(t.cue, `${x.o} · ${stig}`);
    } else {
      alone++;
      const o = t.word.split("|")[0], f = forms.get(o);
      assert.ok(f, `${o} is not an adverb BÍN compares`);
      assert.deepEqual(t.answers, stig === "miðstig" ? f.mst : f.est);
      assert.ok(t.prompt.includes(`*${o}*`));
    }
    for (const a of t.answers) assert.equal(judge(t, { text: a }).ok, true, a);
    assert.ok(t.why.includes(t.answers[0]));
  }
  assert.ok(inSentence > 150 && alone > 150, `${inSentence}, ${alone}`);
});

test("ob_ao_stig: only a comparison in -ar, -ast on the adverb's own stem is called regular", () => {
  const all = [...EX.adverbForms.map((x) => [x.o, x.mst[0], x.est[0]]), ...EX.adverbDegree.map((x) => x.f)];
  /* Every adverb of the data that is not regular, read by hand. A new one
     fails here: read its three forms and put it on the list if it belongs. */
  const irregular = `djúpt fjarri frammi gjarna gjarnan grunnt hlýtt hreint hátt illa inni langt lengi lágt lítið mikið
    mjög niðri norður seint skammt smátt snemma snöggt stutt suður uppi vel þröngt þungt úti`.split(/\s+/);
  const got = [...new Set(all.filter((f) => !regularDegrees(f)).map((f) => f[0]))].sort();
  assert.deepEqual(got, [...irregular].sort());
  for (const f of all.filter(regularDegrees)) assert.notEqual(f[0], f[1], `${f[0]} is a miðstig already`);
});

test("adverbForms: no word is asked for a degree it is in already, and none of BÍN's typing errors passes", () => {
  for (const x of EX.adverbForms) {
    assert.ok(!x.mst.includes(x.o) && !x.est.includes(x.o), `${x.o} is a miðstig already (*síðar, frekar*)`);
    if (/lega$/.test(x.o)) assert.deepEqual([x.mst, x.est], [[x.o + "r"], [x.o + "st"]], x.o);   // *leinkenniegar*
  }
  for (const o of ["síðar", "frekar", "aftar", "nærri", "varla"]) assert.ok(!EX.adverbForms.some((x) => x.o === o), o);
});

test("ob_ao_stig: *erfiðara* counts beside BÍN's *erfiðar*, for an adjective's neuter and nothing else", () => {
  const mst = (o) => EX.adverbForms.find((x) => x.o === o).mst;
  assert.deepEqual(["erfitt", "skýrt", "létt", "ljóst"].map(mst),
    [["erfiðar", "erfiðara"], ["skýrar", "skýrara"], ["léttar", "léttara"], ["ljósar", "ljósara"]]);
  assert.deepEqual(mst("oft"), ["oftar"]);      // no adjective behind it
  assert.deepEqual(mst("seint"), ["seinna"]);
  for (const x of EX.adverbDegree) if (x.o === "skýrt" && x.stig === "miðstig") assert.deepEqual(x.a, ["skýrar", "skýrara"]);
});

/* ---------- Orðtök, málshættir, orðasambönd ----------------------------------- */

test("or_ordtak, or_malshattur, or_samband: the item's own options, the right one among them, nothing made up", () => {
  for (const t of sample("or_ordtak", 150)) {
    const x = EX.idioms.find((y) => y.o === t.item);
    assert.deepEqual([...t.options].sort(), [x.d, ...x.w].sort());
    assert.equal(t.answer, x.d);
    assert.equal(t.s.t, x.ex, "the idiom is shown at work in its sentence");
    assert.ok(t.question.includes(`*${x.o}*`));
  }
  const kinds = new Set();
  for (const t of sample("or_malshattur", 200)) {
    kinds.add(t.kind);
    const x = EX.proverbs.find((y) => t.item === `${t.kind}:${y.a} ${y.b}`);
    assert.ok(x, t.item);
    if (t.kind === "botna") {
      assert.deepEqual([...t.options].sort(), [x.b, ...x.wb].sort());
      assert.equal(t.answer, x.b);
      assert.ok(t.question.includes(x.a) && !t.question.includes(x.b), "the ending is not shown");
    } else {
      assert.deepEqual([...t.options].sort(), [x.d, ...x.wd].sort());
      assert.equal(t.answer, x.d);
      assert.ok(t.question.includes(`${x.a} ${x.b}.`));
    }
    assert.equal(t.cell, "málsháttur:" + t.kind);
    assert.ok(EXAMPLES.or_malshattur.byKind[t.kind], `no worked example for the kind ${t.kind}`);
  }
  assert.deepEqual([...kinds].sort(), ["botna", "merking"]);
  const cells = new Set();
  for (const t of sample("or_samband", 250)) {
    cells.add(t.cell);
    assert.equal(t.s.tok[t.i].w, "___");
    assert.equal(t.options.length, 4);
    assert.equal(new Set(t.options.map((o) => o.toLowerCase())).size, 4);
    if (t.cell === "orðasamband:fast") {
      const x = EX.collocations.find((y) => y.t === t.item);
      assert.deepEqual(t.options.map((o) => o.toLowerCase()).sort(), [x.a, ...x.w].map((o) => o.toLowerCase()).sort());
    } else {
      const x = EX.idioms.find((y) => y.ex.replace(y.key, "___") === t.item || t.item.replace("___", y.key) === y.ex);
      assert.ok(x, t.item);
      assert.equal(t.answer.toLowerCase(), x.key.toLowerCase());
      assert.equal(t.item.replace("___", x.key), x.ex, "the blank stands where the key word stood, once");
    }
  }
  assert.deepEqual([...cells].sort(), ["orðasamband:fast", "orðasamband:orðtak"]);
});

/* ---------- Orðhlutar, samsett orð, hljóðbreytingar --------------------------- */

test("or_samsetning: the kind is the file's; the number is asked only where the genitive shows it, from þyngd 3", () => {
  const by = new Map(EX.compounds.map((x) => [x.o, x]));
  const kinds = new Set();
  for (const band of [1, 2, 3, 5]) {
    for (const t of buildFresh("or_samsetning", band, 300, 15000 + band)) {
      const x = by.get(t.item);
      kinds.add(t.kind);
      if (t.kind === "tala") {
        assert.ok(band >= 3, `the number of the first part asked at þyngd ${band}`);
        assert.ok(x.case, `${x.o}: BÍN's genitive singular and plural are alike, the number cannot be asked`);
        assert.equal(t.answer, x.case === "EFET" ? "eintölu" : "fleirtölu");
        assert.equal(x.k, "eignarfallssamsetning");
        /* two answers to choose from: two words on the card, one of each number */
        assert.ok(t.second && t.second.answer !== t.answer, x.o);
      } else {
        assert.equal(t.answer, x.k);
        assert.deepEqual(t.options, ["stofnsamsetning", "eignarfallssamsetning", "tengihljóðssamsetning"]);
      }
      assert.ok(t.why.toLowerCase().includes(x.pre.toLowerCase()));
      assert.ok(EXAMPLES.or_samsetning.byKind ? EXAMPLES.or_samsetning.byKind[t.kind] : true, t.kind);
    }
  }
  assert.deepEqual([...kinds].sort(), ["gerd", "tala"]);
});

test("or_lidir: the answer is the part's dictionary form, and the two parts make the word", () => {
  const by = new Map(EX.compounds.map((x) => [x.o, x]));
  const which = new Set();
  for (const t of sample("or_lidir", 200)) {
    const [w, o] = t.item.split(":");
    const x = by.get(o);
    which.add(w);
    assert.deepEqual(t.answers, [w === "fyrri" ? x.a : x.b]);
    assert.equal(x.pre + x.b, x.o);
    assert.ok(t.prompt.includes(`*${x.o}*`) && t.prompt.includes(`${w} liðinn`));
    /* the other part is not accepted */
    assert.equal(judge(t, { text: w === "fyrri" ? x.b : x.a }).ok, x.a === x.b);
  }
  assert.deepEqual([...which].sort(), ["fyrri", "seinni"]);
});

test("or_ordhluti: the part stands at the end of the word its hyphen says, and is shown in bold there", () => {
  const seen = new Set();
  for (const t of sample("or_ordhluti", 200)) {
    const x = EX.wordParts.find((y) => `${y.o} ${y.part}` === t.item);
    const bare = x.part.replace(/-/g, "");
    assert.equal(t.answer, x.k);
    assert.deepEqual(t.options, ["forskeyti", "rót", "viðskeyti", "beygingarending"]);
    assert.ok(t.question.startsWith(x.part.endsWith("-") ? `**${bare}**` : `${x.o.slice(0, -bare.length)}**${bare}**`), t.question);
    assert.equal(t.question.replace(/\*\*/g, "").split(" — ")[0], x.o, "the word is spelt as it is");
    seen.add(x.k);
  }
  assert.equal(seen.size, 4);
});

test("or_hljodbreyting: hljóðskipti from the lexicon are between kennimyndir of a strong verb, in a printed row", () => {
  const rows = new Set(["í>ei", "jó>au", "jú>au", "ú>au", "e>a", "i>a", "a>ó", "e>ó"]);
  const fromFile = new Set(EX.soundPairs.map((x) => `${x.a}–${x.b}`));
  const kinds = new Set();
  let derived = 0;
  for (const t of sample("or_hljodbreyting", 400)) {
    kinds.add(t.answer);
    assert.deepEqual(t.options, ["i-hljóðvarp", "u-hljóðvarp", "klofning", "hljóðskipti"]);
    if (fromFile.has(t.item)) continue;
    derived++;
    assert.equal(t.answer, "hljóðskipti");
    const [a, b] = t.item.split("–");
    const v = lex.lookup(a, "so");
    assert.ok(v && v.forms["GM-FH-ÞT-1P-ET"].includes(b), `${a} – ${b}`);
    const vowel = (w) => /^[^aáeéiíoóuúyýæö]*?(au|ei|ey|j?[óú]|[aáeéiíoóuúyýæö])/.exec(w)[1];
    assert.ok(rows.has(`${vowel(a)}>${vowel(b)}`), `${a} – ${b}`);
  }
  assert.ok(derived > 20, `${derived} from the lexicon`);
  assert.equal(kinds.size, 4);
});

test("or_skylt: the three wrong words are of other families, and do not begin as the right one does", () => {
  /* families: everything linked through any pair of the file */
  const fam = new Map();
  const find = (w) => { while (fam.get(w) !== w) w = fam.get(w); return w; };
  for (const x of EX.soundPairs) for (const w of [x.a, x.b]) if (!fam.has(w)) fam.set(w, w);
  for (const x of EX.soundPairs) fam.set(find(x.a), find(x.b));
  for (const t of sample("or_skylt", 300)) {
    const x = EX.soundPairs.find((y) => `skylt:${y.a}–${y.b}` === t.item);
    assert.equal(t.answer, x.a);
    assert.equal(t.options.length, 4);
    for (const o of t.options) {
      if (o === x.a) continue;
      assert.notEqual(find(o), find(x.a), `${o} is of the family of ${x.a}`);
      assert.notEqual(o.slice(0, 3).toLowerCase(), x.a.slice(0, 3).toLowerCase(), `${o} looks like ${x.a}`);
      assert.notEqual(o.slice(0, 3).toLowerCase(), x.b.slice(0, 3).toLowerCase(), `${o} looks like ${x.b}`);
    }
    assert.ok(t.question.includes(`*${x.b}*`));
  }
});

/* ---------- Málsnið ------------------------------------------------------------ */

test("mb_snid_ord, mb_snid_finna, mb_snid: the marked words are the file's, and every wrong sentence has its reason", () => {
  for (const t of sample("mb_snid_ord", 150)) {
    const x = EX.registerWord.find((y) => y.t === t.item);
    assert.equal(t.marks.map((j) => t.s.tok[j].w).join(" ").toLowerCase(), x.m.toLowerCase());
    assert.deepEqual([...t.options].sort(), [x.a, ...x.w].sort());
    assert.ok(t.question.includes(`*${x.m}*`));
  }
  for (const t of sample("mb_snid_finna", 150)) {
    const x = EX.registerFind.find((y) => y.t === t.item);
    assert.deepEqual(t.targets.map((j) => t.s.tok[j].w.toLowerCase()).sort(), x.m.map((w) => w.toLowerCase()).sort());
    assert.equal(judge(t, { sel: t.targets.slice(0, -1).concat(t.targets.length > 1 ? [] : [(t.targets[0] + 1) % t.s.tok.length]) }).ok, false);
  }
  for (const t of sample("mb_snid", 150)) {
    const x = EX.registerSentence.find((y) => y.a === t.item);
    assert.deepEqual([...t.options].sort(), [x.a, ...x.w].sort());
    assert.ok(t.question.startsWith(x.q));
    for (const o of x.w) assert.ok(t.whyNot[o], `${o}: no reason`);
    assert.equal(t.sentOpts, true);
  }
});

/* ---------- Stafsetning -------------------------------------------------------- */

const lastN = (w) => /(n+)[^n]*$/.exec(w)[1].length;

test("st_nn_greinir: the right spelling is the bank's own word, the wrong one differs by its last n, and BÍN does not know it as that word's form", () => {
  const cells = new Set();
  for (const band of [1, 3, 5, 7]) {
    for (const t of buildFresh("st_nn_greinir", band, 250, 17000 + band)) {
      const halves = [t, t.second];
      assert.notEqual(lastN(t.answer), lastN(t.second.answer), "one of the two has two n, the other one");
      assert.notEqual(t.s.t, t.second.s.t);
      for (const h of halves) {
        const tok = h.s.tok[h.i];
        assert.equal(h.answer, tok.w);
        assert.equal(tok.c, "nafnorð");
        assert.match(tok.m, /gr$/);
        assert.equal(h.options.length, 2);
        const wrong = h.options.find((o) => o !== h.answer);
        assert.equal(wrong.replace(/n+([^n]*)$/, "n$1"), h.answer.replace(/n+([^n]*)$/, "n$1"), `${h.answer} / ${wrong}`);
        assert.notEqual(lastN(wrong), lastN(h.answer));
        /* the wrong spelling is no form of the same noun in the same cell */
        const e = lex.entryForToken(tok);
        assert.ok(!(e.forms[tok.m] || []).some((f) => f.toLowerCase() === wrong.toLowerCase()), `${wrong} is ${tok.m} of ${e.o}`);
        /* the explanation shows the word with *minn* in the same cell, and counts the n right */
        const said = /\*([^*]+) (min[^*]*|mín[^*]*)\*/.exec(h.why);
        assert.ok(said, h.why);
        assert.equal(said[1], lowerFirst(h.answer));
        assert.equal((/(n+)/.exec(said[2].slice(1)) || ["", ""])[1].length, lastN(h.answer), `${h.why}`);
        assert.match(h.why, lastN(h.answer) === 2 ? /tvö n/ : /eitt n/);
      }
      cells.add(t.cell);
    }
  }
  assert.ok(cells.size >= 8, `${cells.size} cells of the article`);
});

test("st_nn and st_y: two sentences on a card, the other spelling right in the second, both spellings offered", () => {
  for (const [id, list, differs] of [
    ["st_nn", EX.spellNn, (x) => x.a.length > x.w.length],
    ["st_y", EX.spellY, (x) => x.y]]) {
    const by = new Map(list.map((x) => [x.t, x]));
    for (const t of sample(id, 200)) {
      const A = by.get(t.s.t), B = by.get(t.second.s.t);
      assert.ok(A && B && A !== B, id);
      const twins = A.a === B.w && A.w === B.a;
      assert.ok(twins || differs(A) !== differs(B), `${id}: ${A.a} and ${B.a} are right the same way`);
      assert.notEqual(A.a.toLowerCase(), B.a.toLowerCase());
      for (const [h, x] of [[t, A], [t.second, B]]) {
        assert.deepEqual(h.options.map((o) => o.toLowerCase()).sort(), [x.a, x.w].map((o) => o.toLowerCase()).sort());
        assert.equal(h.answer.toLowerCase(), x.a.toLowerCase());
        assert.ok(h.why.startsWith(x.why));
        /* the rule's own sentence stands under the item's explanation */
        const rule = EX.spellRules[id === "st_nn" ? "nn" : "y"][x.rule];
        assert.ok(h.why.includes(rule.rule) && (x.why.includes(rule.rule) || h.why.includes(rule.nm)), x.t);
      }
      assert.equal(judge(t, { picked: t.answer, picked2: t.second.options.find((o) => o !== t.second.answer) }).ok, false,
        "one right sentence of two is not a right answer");
    }
  }
});

test("st_y: two words that sound alike are asked together when the file has both", () => {
  const twins = EX.spellY.filter((x) => EX.spellY.some((y) => y.a === x.w && y.w === x.a));
  assert.ok(twins.length >= 16, `${twins.length} lines with a twin`);
  for (let k = 0; k < 40; k++) {
    const x = twins[k % twins.length];
    const b = typeById("st_y").build(poolLex(), freshView(3, { force: { item: x.t } }), seeded(400 + k));
    assert.ok(b, x.t);
    const other = EX.spellY.find((y) => y.t === b.task.second.s.t);
    assert.deepEqual([other.a, other.w], [x.w, x.a]);
  }
});

test("st_stafur_ord: one word is written as the file has it, the other three are real words in the wrong case", () => {
  const by = new Map(EX.capitalWords.map((x) => [x.o, x]));
  const lower = new Map(EX.capitalWords.map((x) => [x.o.toLowerCase(), x]));
  let caps = 0, small = 0;
  for (const t of sample("st_stafur_ord", 250)) {
    const x = by.get(t.answer);
    assert.ok(x, t.answer);
    assert.equal(t.options.length, 4);
    for (const o of t.options) {
      if (o === t.answer) continue;
      const y = lower.get(o.toLowerCase());
      assert.ok(y && y.o !== o, `${o} is not a word of the file in the wrong case`);
      assert.notEqual(y.cap, x.cap, `${o}: the wrong options are of the other kind`);
      assert.equal(/^\p{Lu}/u.test(o), x.cap, "all four begin the same way, so the look does not answer");
      assert.ok(t.whyNot[o].includes(`*${y.o}*`), `the reason shows ${y.o} as it is written`);
    }
    if (x.cap) caps++; else small++;
  }
  assert.ok(caps > 100 && small > 100, `${caps} with a capital, ${small} with a small letter`);
});

test("st_stafur: the sentence is shown in small letters, the first word aside; the targets are the words with a capital", () => {
  for (const t of sample("st_stafur", 150)) {
    const x = EX.capitalSentences.find((y) => y.t === t.item);
    const words = x.t.match(/[\p{L}\p{N}]+/gu);
    const shown = t.s.tok.filter((k) => /[\p{L}\p{N}]/u.test(k.w));
    assert.equal(shown.length, words.length);
    assert.equal(shown[0].w, words[0]);
    assert.equal(shown[0].plain, true, "the first word cannot be clicked");
    shown.slice(1).forEach((k, j) => {
      assert.equal(k.w, lowerFirst(words[j + 1]));
      if (/^\p{Lu}/u.test(words[j + 1])) assert.equal(k.fix, words[j + 1]);
    });
    assert.deepEqual(t.targets.map((j) => t.s.tok[j].fix), words.slice(1).filter((w) => /^\p{Lu}/u.test(w)));
    /* a trap is a word of the sentence that is not a target */
    for (const g of x.traps) {
      const j = t.s.tok.findIndex((k) => k.w === g);
      assert.ok(j > 0 && !t.targets.includes(j), g);
      assert.equal(judge(t, { sel: [...t.targets, j] }).ok, false, `clicking the trap ${g} is wrong`);
    }
    assert.ok(t.why.includes(x.t), "the answer shows the sentence as it is written");
  }
});

test("st_merki, st_setning: the item's own marks in a fixed order; the text is shown with its gap, the answer without", () => {
  const ORDER = ["punktur", "komma", "spurningarmerki", "upphrópunarmerki", "tvípunktur", "semíkomma", "gæsalappir", "ekkert"];
  const name = (o) => (o === "ekkert greinarmerki" ? "ekkert" : o.split(" (")[0]);
  for (const t of sample("st_merki", 200)) {
    const x = EX.punctuation.find((y) => y.t === t.item);
    assert.deepEqual(t.text, [x.t]);
    assert.equal(name(t.answer), x.a);
    assert.deepEqual(t.options.map(name).sort(), [x.a, ...x.w].sort());
    assert.deepEqual(t.options.map(name), ORDER.filter((n) => t.options.map(name).includes(n)));
    assert.ok(!t.why.includes("___"), t.why);
    for (const o of t.options) if (name(o) !== "ekkert") assert.ok(o.includes(EX.punctMarks[name(o)]), o);
  }
  for (const t of sample("st_setning", 150)) {
    const x = EX.punctSentences.find((y) => y.a === t.item);
    assert.deepEqual([...t.options].sort(), [x.a, ...x.w].sort());
    for (const o of x.w) assert.ok(t.whyNot[o], `${o}: no reason`);
    /* the three differ in punctuation only (the build holds the letters) */
    assert.equal(new Set(t.options).size, 3);
  }
});

/* ---------- pools --------------------------------------------------------------- */

test("every list is reached: a pupil who practises long enough meets nearly every item", slow(), () => {
  const reached = (id, key, total, share = 0.85) => {
    const seen = new Set([1, 2, 3, 4, 5, 6, 7].flatMap((b) => buildFresh(id, b, 500, 20000 + b)).flatMap(key));
    assert.ok(seen.size >= total * share, `${id}: ${seen.size} of ${total} items in 3,500 questions`);
  };
  reached("or_ordtak", (t) => [t.item], EX.idioms.length);
  reached("or_malshattur", (t) => [t.item], EX.proverbs.length * 2);
  reached("or_samsetning", (t) => [t.item], EX.compounds.length);
  reached("or_ordhluti", (t) => [t.item], EX.wordParts.length);
  reached("or_skylt", (t) => [t.item], EX.soundPairs.filter((x) => x.k !== "hljóðskipti").length, 0.8);
  reached("ob_ao_stadur", (t) => [t.item], EX.adverbPlace.length);
  reached("mb_snid_ord", (t) => [t.item], EX.registerWord.length);
  reached("mb_snid_finna", (t) => [t.item], EX.registerFind.length);
  reached("mb_snid", (t) => [t.item], EX.registerSentence.length);
  reached("st_nn", (t) => [t.s.t, t.second.s.t], EX.spellNn.length);
  reached("st_y", (t) => [t.s.t, t.second.s.t], EX.spellY.length);
  reached("st_stafur_ord", (t) => [t.item], EX.capitalWords.length);
  reached("st_stafur", (t) => [t.item], EX.capitalSentences.length);
  reached("st_merki", (t) => [t.item], EX.punctuation.length);
  reached("st_setning", (t) => [t.item], EX.punctSentences.length);
});
