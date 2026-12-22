/* What the proofreading of the Icelandic changed in the builders' LOGIC (the
   wording is not pinned here): questions that had a wrong or an arguable
   answer are no longer asked, and explanations that named the wrong thing
   name the right one. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { blankState, newSession } from "../../src/js/core/state.js";
import { SKILL_IDS } from "../../src/js/core/skills.js";
import { createPolicy } from "../../src/js/core/policy.js";
import { seeded } from "../../src/js/core/duel.js";
import { readMark } from "../../src/js/core/marks.js";
import { typeById, makeView } from "../../src/js/tasks/index.js";
import { fixedPhraseAt } from "../../src/js/tasks/shared.js";
import { taskIndeclWord } from "../../src/js/tasks/obeygjanleg.js";
import { taskParseWord } from "../../src/js/tasks/greining.js";
import { explainSlot, explainVerbForm } from "../../src/js/tasks/explain.js";
import { addedAdjectives, mayAddModifier } from "../../src/js/tasks/frames.js";
import { phrase } from "../../src/js/core/helpers.js";
import { transformPast, combineTask } from "../../src/js/tasks/malbeiting.js";
import { setningTask } from "../../src/js/tasks/wordcard.js";
import { EX } from "../../data/exercises.js";

const lex = buildLexicon(DATA);
const allOn = Object.fromEntries(SKILL_IDS.map((id) => [id, true]));
const policy = createPolicy(null, { skills: allOn, types: {}, levels: {}, attrs: {}, safeVocab: null });
const S = blankState();
SKILL_IDS.forEach((id) => { S.enabled[id] = true; });

const viewAt = (id, band) => {
  const sess = newSession(S);
  Object.keys(sess.diff).forEach((k) => { sess.diff[k] = band; });
  return makeView({ S, sess, policy, typeId: id, learning: null });
};
/** `n` tasks of a type, over every þyngd. */
function tasks(id, n = 420) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const b = typeById(id).build(lex, viewAt(id, 1 + (k % 7)), seeded(9000 + k * 37));
    if (b) out.push(b.task);
  }
  assert.ok(out.length > n / 4, `${id}: only ${out.length} questions built`);
  return out;
}
const sentence = (text) => lex.sentences.find((s) => s.t === text);
const words = (text) => ({ tok: text.split(" ").map((w) => ({ w })) });

test("fixedPhraseAt: every word of a taught connective, and no other word", () => {
  const at = (text) => { const s = words(text); return s.tok.map((_, i) => fixedPhraseAt(s, i)); };
  assert.deepEqual(at("Ég fór af því að mér var kalt"),
    [null, null, "af því að", "af því að", "af því að", null, null, null]);
  assert.deepEqual(at("Þess vegna fór ég"), ["þess vegna", "þess vegna", null, null]);
  /* *því* the object of *trúa* is a pronoun, and *að* there a conjunction */
  assert.deepEqual(at("Ég trúi því að hún komi"), [null, null, null, null, null, null]);
  assert.deepEqual(at("Hann faldi sig á milli bílanna á horninu"),
    [null, null, null, "á milli", "á milli", null, null, null]);
  /* a token of two words */
  const s = { tok: [{ w: "Á meðan" }, { w: "við" }] };
  assert.equal(fixedPhraseAt(s, 0), "á meðan");
  assert.equal(fixedPhraseAt(s, 1), null);
});

test("no word-class question asks about a word of a fixed phrase, or counts one", () => {
  for (const id of ["indecl", "parse", "ob_ao_flokkur"])
    for (const t of tasks(id)) assert.equal(fixedPhraseAt(t.s, t.i), null, `${id}: ${t.s.tok[t.i].w} — ${t.s.t}`);
  for (const t of tasks("ob_fsao"))
    for (const h of [t, t.second]) assert.equal(fixedPhraseAt(h.s, h.i), null, h.s.t);
  for (const t of tasks("ob_flokka"))
    for (const x of t.items) assert.equal(fixedPhraseAt(t.s, x.j), null, `${x.w} — ${t.s.t}`);
  let open = 0;
  for (const id of ["ob_smella", "gr_smella"])
    for (const t of tasks(id)) {
      const has = t.s.tok.some((_, j) => fixedPhraseAt(t.s, j));
      if (["nafnorð", "sagnorð", "lýsingarorð", "töluorð"].includes(t.cls)) { open += has ? 1 : 0; continue; }
      assert.ok(!has, `${id} ${t.cls}: ${t.s.t}`);
    }
  assert.ok(open > 0, "a sentence with such a phrase is still asked for its nouns and verbs");
});

test("nor does a drill on *af*, *vegna* or *því*", () => {
  for (const [o, c] of [["af", "fs"], ["vegna", "fs"], ["að", "st"], ["á", "ao"]]) {
    const w = lex.lookup(o, c);
    if (!w) continue;
    for (let k = 0; k < 60; k++) {
      const b = taskIndeclWord(lex, viewAt("indecl", 5), seeded(k), w);
      if (b) assert.equal(fixedPhraseAt(b.task.s, b.task.i), null, b.task.s.t);
    }
  }
  const it = lex.lookup("það", "pfn");
  for (let k = 0; k < 60; k++) {
    const b = taskParseWord(lex, viewAt("parse", 5), seeded(k), it);
    if (b) assert.equal(fixedPhraseAt(b.task.s, b.task.i), null, b.task.s.t);
  }
});

test("a verb's explanation names a subject it agrees with, in person too, and leaves a name its capital", () => {
  const PERSON = { ég: "1", við: "1", þú: "2", þið: "2" };
  let named = 0;
  for (const s of lex.sentences) s.tok.forEach((t, i) => {
    const a = t.c === "sagnorð" ? readMark(t.m || "") : {};
    if (!a.persóna) return;
    const m = /frumlaginu \*([^*]+)\*/.exec(explainVerbForm(s, i) || "");
    if (!m) return;
    named++;
    assert.equal(PERSON[m[1]] || "3", a.persóna[0], `${t.w} ← ${m[1]}: ${s.t}`);
    const x = s.tok.find((y) => y.r === "frumlag" && y.w.toLowerCase() === m[1].toLowerCase());
    if (/^\p{Lu}/u.test(x.l)) assert.match(m[1], /^\p{Lu}/u);
  });
  assert.ok(named > 1000, `only ${named} subjects named`);
});

test("the tense of a form that is both is not asked (*Ég hitti barnið*)", () => {
  for (const t of tasks("so_tid"))
    if (t.marks.length === 1) assert.ok(!(t.s.tok[t.i].u || []).includes("tíð"), t.s.t);
});

test("strong or weak is asked only of an adjective beside a noun", () => {
  for (const t of tasks("lo_beyging")) {
    const next = t.s.tok[t.i + 1];
    assert.ok(next && !/^[.,?!]$/.test(next.w), t.s.t);
    if (next.c) assert.equal(next.c, "nafnorð", `${t.s.t} (${t.answers[0]})`);
  }
});

test("*það* is never the subject asked about in Hvaða setningarhluti?", () => {
  for (const t of tasks("setn_hlut", 700))
    assert.ok(!(t.answer === "frumlag" && t.s.tok[t.i].w.toLowerCase() === "það"), t.s.t);
});

test("into the past: the subjunctive after *vissi ekki hvort* and *ætlaði*, the indicative accepted; no *ef*", () => {
  const past = (text) => {
    const s = sentence(text);
    return s ? transformPast(lex, s) : undefined;
  };
  const a = past("Ég veit ekki hvenær rútan kemur.");
  assert.deepEqual(a.answers, ["Ég vissi ekki hvenær rútan kæmi.", "Ég vissi ekki hvenær rútan kom."]);
  assert.ok(a.marks.some((x) => /^GM-VH-ÞT-/.test(x.m)));
  const b = past("Ég ætla að klára verkefnið áður en ég fer út.");
  assert.deepEqual(b.answers.map((x) => x.split(" ").at(-2)), ["færi", "fór"]);
  /* nothing uncertain: one form */
  assert.deepEqual(past("Ég er glaður af því að sólin skín.").answers, ["Ég var glaður af því að sólin skein."]);
  assert.deepEqual(past("Þegar snjórinn bráðnar kemur grasið í ljós.").answers,
    ["Þegar snjórinn bráðnaði kom grasið í ljós."]);
  assert.equal(past("Ég kem með þér ef ég má."), null);
});

test("no list of changes names a word that did not change", () => {
  for (const t of tasks("umritun"))
    for (const m of t.why.matchAll(/\*([^*]+)\* → \*([^*]+)\*/g)) assert.notEqual(m[1], m[2], t.why);
});

test("the hint for a sentence that opens with its conjunction does not speak of two sides of it", () => {
  let seen = 0;
  for (const x of EX.combine) x.joined.forEach((text, k) => {
    const t = combineTask(x, "split", k);
    if (!text.toLowerCase().startsWith(x.conj + " ")) return;
    seen++;
    assert.match(t.hint, /^Setningin byrjar á aukasetningunni/);
  });
  assert.ok(seen > 0);
});

test("hljóðskipti: *jó* and *jú* are asked, and named, as they are spelt", () => {
  const found = new Map(tasks("or_hljodbreyting", 900)
    /* the pairs made from the kennimyndir, not the hand-written ones */
    .filter((t) => /breytist í kennimyndum/.test(t.why)).map((t) => [t.item, t.why]));
  const j = [...found].filter(([k]) => /j[óú]/.test(k.split("–")[0]));
  assert.ok(j.length > 0);
  for (const [k, why] of j) assert.match(why, /\*j[óú]\* – \*au\*/, k);
});

test("no demand for the pupil's own life with a word for death or violence; no \"any form\" for a word with one", () => {
  const task = (o, c) => { const w = lex.lookup(o, c); return w && setningTask(w); };
  const death = task("andlát", "hk"), plain = task("breyting", "kvk");
  assert.ok(death && plain);
  assert.doesNotMatch(death.prompt.question, /líf/);
  assert.deepEqual(death.rubric.points.map((p) => p.id), ["notkun"]);
  assert.match(plain.prompt.question, /líf/);
  assert.deepEqual(plain.rubric.points.map((p) => p.id), ["notkun", "eigin"]);
  assert.match(plain.rubric.points[0].askAbsent, /beygingarmynd/);
  const once = task("þrisvar", "ao");
  if (once) assert.doesNotMatch(once.rubric.points[0].askAbsent, /beygingarmynd/);
});

test("an adjective or *þessi* is added only to a frame, and only a plain one", () => {
  const added = tasks("fill", 2100).filter((t) => t.extra);
  assert.ok(added.some((t) => t.adjective) && added.some((t) => t.extra.lemma === "þessi"));
  for (const t of added) {
    assert.ok(mayAddModifier(t.s), t.s.t);
    assert.ok(!t.n.na, `${t.extra.form} ${t.n.o}`);
    if (t.adjective) assert.ok(addedAdjectives(t.n).includes(t.adjective.o), `${t.extra.form} ${t.n.o}`);
  }
  for (const text of ["Hófar hests eru harðir.", "Leiknum var frestað til morguns af því að völlurinn var á kafi í snjó.",
    "Húsið er stórt.", "Pabbi minn er kennari."]) assert.equal(mayAddModifier(sentence(text)), false, text);
  const praise = ["góður", "skemmtilegur", "fallegur", "langur", "stuttur"];
  assert.ok(lex.nouns.every((w) => !addedAdjectives(w).some((o) => praise.includes(o))));
});

test("*eftir deginum* and *um daginn* as the topic are not explained as time phrases", () => {
  const s = sentence("Ég man vel eftir deginum þegar við fluttum í nýja húsið okkar.");
  assert.doesNotMatch(explainSlot(s, s.slot, { time: true }), /tímaliður/);
  const timed = tasks("fill", 2100).filter((t) => /tímaliður/.test(t.why || ""));
  for (const t of timed) assert.ok(!/ (töluðum|hugsa|hugsum|man) /.test(t.s.t), t.s.t);
});

test("samræmi: no strong adjective before a noun with the article, none that agrees with nothing", () => {
  for (const id of ["lo_samr", "lo_beyging"]) for (const t of tasks(id, 840)) {
    assert.doesNotMatch(t.s.t, /grænt grasið|köldum sjónum/);
    if (id === "lo_samr") assert.doesNotMatch(t.s.t, /annst skrýtið|innst ótrúlegt|mér yrði ekki kalt/);
  }
});

test("tbl_no: no singular of a noun used in the plural", () => {
  for (const o of ["viðskipti", "áhrif"]) {
    const w = lex.lookup(o, "hk");
    const view = { ...viewAt("tbl_no", 5), pickWord: () => w };
    for (let k = 0; k < 40; k++) {
      const b = typeById("tbl_no").build(lex, view, seeded(k));
      if (b) assert.match(b.task.cells[0].m, /FT/, b.task.title);
    }
  }
});

test("*báðir* takes a noun with the article", () => {
  const { text } = phrase(lex, lex.lookup("báðir", "fn"), "KVK-NFFT", "taska");
  assert.equal(text, "báðar töskurnar");
});

test("Merking orðs: one full stop after a definition that ends in one", () => {
  for (const t of tasks("or_merking", 840)) assert.doesNotMatch(t.why, /[^.]\.\. /, t.why);
});
