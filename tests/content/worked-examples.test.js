/* Worked examples (critique item 41): one per question type, shown on the
   first card of a type a pupil has not met. Every form an example states is
   looked up in BÍN here, and the "met" record is held to the same rules as
   the rest of the saved progress. (That the card shows it once, in a real
   browser, is checked by tools/browser-test.mjs.) */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { EXAMPLES, exampleFor, firstMeeting, markTypeSeen, hasSeenType, cleanSeenTypes,
  mergeSeenTypes, seenKey, exampleKind } from "../../src/js/core/examples.js";
import { TYPE_IDS } from "../../src/js/core/policy.js";
import { blankState, migrate } from "../../src/js/core/state.js";
import { mergeStates } from "../../src/js/core/merge.js";
import { cleanState } from "../../server/guard.mjs";
import { EX } from "../../data/exercises.js";
import { slow } from "../slow.js";

const lex = buildLexicon(DATA);

test("every question type has a worked example: a question, its answer and how", () => {
  for (const id of TYPE_IDS) {
    const ex = exampleFor(id);
    assert.ok(ex, `${id}: no worked example in content/examples.js`);
    for (const f of ["q", "a", "how"]) assert.ok(typeof ex[f] === "string" && ex[f].trim().length > 0, `${id}.${f}`);
    assert.ok(Array.isArray(ex.forms), `${id}.forms`);
    /* Short: an example on a card, not a lesson. */
    assert.ok(ex.q.length <= 160 && ex.how.length <= 240, `${id}: too long for the card`);
  }
  for (const id of Object.keys(EXAMPLES)) assert.ok(TYPE_IDS.includes(id), `an example for ${id}, which is no question type`);
  /* and the examples of a kind (umritun, v6.13 review S3) are held the same way */
  for (const [id, kind, ex] of KINDED) {
    for (const f of ["q", "a", "how"]) assert.ok(typeof ex[f] === "string" && ex[f].trim().length > 0, `${id}.${kind}.${f}`);
    assert.ok(ex.q.length <= 160 && ex.how.length <= 240, `${id}.${kind}: too long for the card`);
  }
});

/* Every example of a kind, as [typeId, kind, example]. */
const KINDED = Object.entries(EXAMPLES).flatMap(([id, ex]) =>
  Object.entries(ex.byKind || {}).map(([kind, k]) => [id, kind, k]));

test("umritun: the example is of the question's own kind (review S3)", async () => {
  const { typeById } = await import("../../src/js/tasks/index.js");
  const { freshView, poolLex } = await import("../pools.js");
  const { seeded } = await import("../../src/js/core/duel.js");
  const kinds = new Set();
  for (let s = 0; s < 800; s++) {
    const b = typeById("umritun").build(poolLex(), freshView(1 + (s % 7)), seeded(45000 + s));
    if (b) kinds.add(b.task.kind);
  }
  assert.ok(kinds.size >= 8, [...kinds].join(", "));
  for (const k of kinds) {
    assert.ok(EXAMPLES.umritun.byKind[k], `no worked example for the umritun kind ${k}`);
    assert.equal(firstMeeting(blankState(), { typeId: "umritun", kind: k }), EXAMPLES.umritun.byKind[k]);
  }
  /* the first question indirect speech, the example indirect speech too */
  assert.match(exampleFor("umritun", "indirect").q, /óbeina ræðu/);
  assert.match(exampleFor("umritun", "passive").q, /þolmynd/);
  assert.equal(exampleFor("umritun", "no-such-kind"), EXAMPLES.umritun);
  assert.equal(exampleFor("fill", "past"), EXAMPLES.fill);
});

test("every form an example states is BÍN's form for that word and mark", () => {
  let n = 0;
  for (const [id, ex] of [...Object.entries(EXAMPLES), ...KINDED.map(([id, kind, k]) => [`${id}.${kind}`, k])]) {
    for (const spec of ex.forms) {
      const m = /^([^|]+)\|([^|]+)\|([^=]+)=(.+)$/.exec(spec);
      assert.ok(m, `${id}: "${spec}" is not lemma|class|mark=form`);
      const [, lemma, cls, mark, form] = m;
      const w = lex.lookup(lemma, cls);
      assert.ok(w, `${id}: ${lemma} (${cls}) is not in the lexicon`);
      assert.ok((w.forms[mark] || []).includes(form),
        `${id}: BÍN has ${lemma} ${mark} = ${(w.forms[mark] || []).join("/") || "nothing"}, not ${form}`);
      /* …and the example really shows it. */
      const text = `${ex.q} ${ex.a} ${ex.how}`.toLowerCase();
      assert.ok(text.includes(form.toLowerCase()), `${id}: lists ${form} but never shows it`);
      n++;
    }
  }
  assert.ok(n >= 80, `only ${n} forms checked`);
});

test("the example is shown once per type: on the first meeting, then never again", () => {
  const S = blankState();
  const task = { type: "fill", typeId: "fill", skill: "nafnord" };
  assert.equal(firstMeeting(S, task), EXAMPLES.fill);
  assert.equal(markTypeSeen(S, "fill", "2026-11-16"), true);
  assert.equal(firstMeeting(S, task), null);
  assert.equal(markTypeSeen(S, "fill", "2026-11-17"), false, "the first day is kept");
  assert.deepEqual(S.seenTypes, { fill: "2026-11-16" });
  assert.ok(hasSeenType(S, "fill") && !hasSeenType(S, "no_val"));
  /* Not in a duel, not for a task with no type, not for an unknown type. */
  assert.equal(firstMeeting(S, { ...task, typeId: "no_val", duel: true }), null);
  assert.equal(firstMeeting(S, { type: "fill" }), null);
  assert.equal(firstMeeting(S, { typeId: "nope" }), null);
  assert.equal(markTypeSeen(S, "nope", "2026-11-16"), false);
  assert.equal(markTypeSeen(S, "no_val", "yesterday"), false);
});

test("the types met survive a reload and merge as a union, on the earlier day", () => {
  const S = blankState();
  markTypeSeen(S, "fill", "2026-11-10");
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(S))).seenTypes, { fill: "2026-11-10" });
  assert.deepEqual(migrate({}).seenTypes, {});
  assert.deepEqual(cleanSeenTypes({ fill: "2026-11-10", nope: "2026-11-10", no_val: 5, tbl_no: "x" }),
    { fill: "2026-11-10" });
  assert.deepEqual(mergeSeenTypes({ fill: "2026-11-10", no_val: "2026-11-12" }, { fill: "2026-11-08", tbl_no: "2026-11-01" }),
    { fill: "2026-11-08", no_val: "2026-11-12", tbl_no: "2026-11-01" });
  const L = blankState(), R = blankState();
  L.seenTypes = { fill: "2026-11-10" }; R.seenTypes = { verb: "2026-11-11" };
  assert.deepEqual(mergeStates(blankState(), L, R).seenTypes, { verb: "2026-11-11", fill: "2026-11-10" });
});

/* ---- Issue #146: one example per kind, met per kind ------------------------ */

/* Builds `id` at every þyngd, `n` seeds each, and counts the kinds. */
async function kindsOf(id, n) {
  const { typeById } = await import("../../src/js/tasks/index.js");
  const { freshView, poolLex } = await import("../pools.js");
  const { seeded } = await import("../../src/js/core/duel.js");
  const kinds = new Map();
  for (let band = 1; band <= 7; band++) {
    for (let s = 0; s < n; s++) {
      const b = typeById(id).build(poolLex(), freshView(band), seeded(146000 + 1000 * band + s));
      const k = b && exampleKind(b.task);
      if (k != null) kinds.set(k, [...(kinds.get(k) || []), b.task]);
    }
  }
  return kinds;
}

test("Orðmyndun: each of its five kinds opens with an example of that kind", async () => {
  const kinds = await kindsOf("or_myndun", 20);
  assert.deepEqual([...kinds.keys()].sort(), ["agent", "ing", "lega", "neg", "ni"]);
  for (const k of kinds.keys()) {
    assert.ok(EXAMPLES.or_myndun.byKind[k], `no worked example for the Orðmyndun kind ${k}`);
    assert.equal(firstMeeting(blankState(), { typeId: "or_myndun", kind: k }), EXAMPLES.or_myndun.byKind[k]);
  }
  /* "Sá sem *kaupir* er ___" (owner's screenshot, 2026-11-28) is introduced
     by a doer in -ari/-andi, not by an andheiti. */
  const agent = kinds.get("agent")[0];
  assert.match(agent.prompt, /^Sá sem /);
  const ex = firstMeeting(blankState(), { typeId: "or_myndun", kind: "agent" });
  assert.match(ex.q, /^Sá sem /);
  assert.match(ex.a, /(ari|andi)$/);
  assert.match(exampleFor("or_myndun", "ing").a, /(ing|un)$/);
  assert.match(exampleFor("or_myndun", "lega").a, /lega$/);
  assert.match(exampleFor("or_myndun", "ni").a, /ni$/);
  /* The andheiti example is one no question asks. */
  assert.match(exampleFor("or_myndun", "neg").q, /andheiti orðsins \*stundvís\*/);
  assert.equal(exampleFor("or_myndun", "neg").a, "óstundvís");
  /* Each example opens the way its kind's questions open. */
  const first = (p) => p.split(" ")[0];
  for (const [k, list] of kinds) {
    assert.equal(first(exampleFor("or_myndun", k).q), first(list[0].prompt), `${k}: the example is not worded like the question`);
  }
});

/* An Orðmyndun example that is also one of its kind's questions gives that
   question away. An entry here is an exception, and says why. */
const EXAMPLE_IS_A_QUESTION = {};

test("Orðmyndun: no example is one of the questions of its kind", async () => {
  const { formationPairs } = await import("../../src/js/tasks/ordaford.js");
  const { poolLex } = await import("../pools.js");
  const F = formationPairs(poolLex());
  const faults = [];
  for (const [kind, ex] of Object.entries(EXAMPLES.or_myndun.byKind)) {
    assert.ok(Array.isArray(F[kind]) && F[kind].length > 0, `no question list for the kind ${kind}`);
    const word = [...ex.q.matchAll(/(?<!\*)\*([^*]+)\*(?!\*)/g)].map((m) => m[1]).pop();
    const asked = F[kind].some((y) => y.from.o === word || y.to.o === ex.a);
    const key = `or_myndun:${kind}`;
    if (asked && !EXAMPLE_IS_A_QUESTION[key]) faults.push(`${key}: ${word} – ${ex.a} is one of its kind's questions`);
    if (!asked && EXAMPLE_IS_A_QUESTION[key]) faults.push(`${key}: no longer a question — take it off EXAMPLE_IS_A_QUESTION`);
  }
  assert.deepEqual(faults, []);
});

test("a type whose examples come per kind is met per kind", () => {
  const S = blankState();
  assert.equal(seenKey("or_myndun", "neg"), "or_myndun:neg");
  assert.equal(seenKey("or_myndun", null), "or_myndun");
  assert.equal(seenKey("or_myndun", "no-such-kind"), "or_myndun", "a kind without an example of its own is the type's");
  assert.equal(seenKey("tbl_fn", "gr"), "tbl_fn", "a type without examples per kind is met once");
  assert.equal(markTypeSeen(S, "or_myndun", "2026-12-01", "neg"), true);
  assert.deepEqual(S.seenTypes, { "or_myndun:neg": "2026-12-01" });
  assert.equal(firstMeeting(S, { typeId: "or_myndun", kind: "neg" }), null, "the andheiti example once");
  assert.equal(firstMeeting(S, { typeId: "or_myndun", kind: "agent" }), EXAMPLES.or_myndun.byKind.agent,
    "the first doer question still gets its example");
  assert.ok(hasSeenType(S, "or_myndun", "neg") && !hasSeenType(S, "or_myndun", "agent"));
  assert.equal(markTypeSeen(S, "or_myndun", "2026-12-02", "neg"), false, "the first day is kept");
  markTypeSeen(S, "or_myndun", "2026-12-02", "agent");
  assert.equal(firstMeeting(S, { typeId: "or_myndun", kind: "agent" }), null);
  /* A type without kinds of its own: the kind does not matter. */
  markTypeSeen(S, "tbl_fn", "2026-12-02", "fn");
  assert.equal(firstMeeting(S, { typeId: "tbl_fn", kind: "gr" }), null);
  assert.equal(S.seenTypes.tbl_fn, "2026-12-02");
});

test("kinds met merge across devices, on the earlier day, and pass the server's guard", () => {
  assert.deepEqual(cleanSeenTypes({
    "or_myndun:agent": "2026-12-01", "umritun:past": "2026-12-01", fill: "2026-12-01",
    "or_myndun:nope": "2026-12-01", "fill:past": "2026-12-01", "nope:agent": "2026-12-01", "or_myndun:ni": "x",
  }), { fill: "2026-12-01", "umritun:past": "2026-12-01", "or_myndun:agent": "2026-12-01" });
  assert.deepEqual(mergeSeenTypes(
    { "or_myndun:agent": "2026-12-03", "or_myndun:ni": "2026-12-02" },
    { "or_myndun:agent": "2026-12-01", "umritun:past": "2026-11-30" }),
  { "or_myndun:agent": "2026-12-01", "or_myndun:ni": "2026-12-02", "umritun:past": "2026-11-30" });
  const L = blankState(), R = blankState();
  L.seenTypes = { "or_myndun:lega": "2026-12-02" }; R.seenTypes = { "or_myndun:lega": "2026-12-01", or_heiti: "2026-12-01" };
  assert.deepEqual(mergeStates(blankState(), L, R).seenTypes, { "or_myndun:lega": "2026-12-01", or_heiti: "2026-12-01" });
  const raw = JSON.parse(JSON.stringify(blankState()));
  raw.seenTypes = { "or_myndun:ing": "2026-11-20", "or_myndun:made_up": "2026-11-20", "or_myndun:ni": "2099-01-01" };
  assert.deepEqual(cleanState(raw, { today: new Date("2026-12-01T12:00:00Z") }).seenTypes, { "or_myndun:ing": "2026-11-20" });
  /* Bounded: every type and every kind met is still a small record. */
  const all = {};
  for (const id of TYPE_IDS) {
    all[id] = "2026-11-20";
    for (const k of Object.keys((EXAMPLES[id] || {}).byKind || {})) all[`${id}:${k}`] = "2026-11-20";
  }
  assert.deepEqual(cleanSeenTypes(all), all);
  assert.ok(JSON.stringify(all).length < 40 * Object.keys(all).length);
});

/* Every question type, built at every þyngd: each kind it asks has a worked
   example of its own. A type that asks several kinds without saying so in
   `kind` (or `exampleKind`) is not seen here. An entry here is a type
   whose kinds are still introduced by another kind's example, and says
   why. */
const KNOWN_GAPS = {};
/* Kinds that are the same method with a small variation: one example
   serves them all, on purpose (issue #149). */
const ONE_EXAMPLE = {
  tbl_fn: "fornöfn and the greinir *hinn*: the same table",
};

test("every kind a question type asks has a worked example of its own", slow(), async () => {
  const faults = [];
  for (const id of TYPE_IDS) {
    const kinds = [...(await kindsOf(id, 6)).keys()];
    const own = (EXAMPLES[id] || {}).byKind || {};
    const missing = kinds.filter((k) => !own[k]);
    const kinded = Object.keys(own).length > 0 || kinds.length > 1;
    if (ONE_EXAMPLE[id]) {
      if (Object.keys(own).length) faults.push(`${id}: has examples per kind, so it is no longer ONE_EXAMPLE`);
      continue;
    }
    if (KNOWN_GAPS[id]) {
      if (kinds.length && !missing.length && Object.keys(own).length) faults.push(`${id}: every kind has its example — take it off KNOWN_GAPS`);
      continue;
    }
    if (kinded && missing.length) faults.push(`${id}: no worked example for the kind(s) ${missing.join(", ")} (content/examples.js byKind)`);
  }
  assert.deepEqual(faults, []);
});

/* ---- Issue #149: the other kinds ------------------------------------------ */

test("each kind of the types of #149 opens with an example of that kind, worded as its questions are", async () => {
  const WANT = {
    or_heiti: ["andheiti", "samheiti"],
    gr_smella: ["atviksorð", "fornafn", "forsetning", "lýsingarorð", "nafnorð", "sagnorð", "töluorð"],
    ob_smella: ["atviksorð", "forsetning", "samtenging"],
    les_hluti: ["markmið", "vandi"],
    les_adal: ["fræðitexti", "saga"],
    gerd_finna: ["aukasetning", "nafnháttarsetning"],
    gerd_upphaf: ["aukasetning", "nafnháttarsetning"],
  };
  for (const [id, want] of Object.entries(WANT)) {
    const kinds = await kindsOf(id, 12);
    /* Every kind it asks is one of these (a rare one, töluorð, may not come
       up in this many builds), and each of these has its example. */
    assert.deepEqual([...kinds.keys()].filter((k) => !want.includes(k)), [], `${id}: asks a kind not listed here`);
    assert.ok(kinds.size >= 2, `${id}: asks only ${[...kinds.keys()]}`);
    assert.deepEqual(Object.keys(EXAMPLES[id].byKind).sort(), want, `${id}: the kinds with an example`);
    for (const [k, tasks] of kinds) {
      const ex = EXAMPLES[id].byKind[k];
      assert.ok(ex, `${id}: no worked example for the kind ${k}`);
      assert.equal(firstMeeting(blankState(), { ...tasks[0], typeId: id }), ex, `${id}:${k}: the first question does not open with it`);
      /* The example asks what the question asks: the question's own words
         (bold dropped), up to the sentence or the text it is about. */
      const ask = (t) => (t.question || "").replace(/\*\*/g, "").replace(/ Smelltu aftur.*$/, "")
        .replace(/ í \d\. þætti/, "").replace(/ í setningunni\.$/, "").replace(/\s*\*.*$/, "").replace(/[.?]$/, "");
      assert.ok(tasks.some((t) => ex.q.replace(/\*\*/g, "").includes(ask(t))),
        `${id}:${k}: the example does not ask "${ask(tasks[0])}": ${ex.q}`);
    }
    /* The type's own example is the first kind's, for a question with none. */
    assert.ok(Object.values(EXAMPLES[id].byKind).some((x) => x.q === EXAMPLES[id].q), `${id}: its top example is none of its kinds'`);
  }
});

/* The text an example is about: its *italic* run (the sentence, or the text
   of a reading question), cut into sentences. */
const exampleSentences = (ex) => {
  const runs = [...ex.q.matchAll(/(?<!\*)\*([^*]+)\*(?!\*)/g)].map((m) => m[1]);
  const text = runs.sort((a, b) => b.length - a.length)[0] || "";
  return text.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
};
const norm = (x) => x.toLowerCase().replace(/[^a-záéíóúýþæöð ]/g, "").replace(/\s+/g, " ").trim();

test("Andheiti and samheiti: no example word is one the question asks in its kind", () => {
  /* or_heiti asks a word of a pair (EX.antonyms) or a group (EX.synonyms)
     and its partner; an example on either would answer a real question. */
  const ant = new Set(Object.values(EX.antonyms).flat(2).map((w) => w.o));
  const syn = new Set(Object.values(EX.synonyms).flat(2).map((w) => w.o));
  const list = { andheiti: ant, samheiti: syn };
  const faults = [];
  for (const [kind, ex] of Object.entries(EXAMPLES.or_heiti.byKind)) {
    const words = [...ex.q.matchAll(/(?<!\*)\*([^*]+)\*(?!\*)/g)].flatMap((m) => m[1].split(" · "));
    for (const w of new Set([...words, ex.a])) if (list[kind].has(w)) faults.push(`or_heiti:${kind}: ${w} is asked in ${kind}`);
  }
  assert.deepEqual(faults, []);
});

/* A sentence the questions are asked on, or a near copy of one: a sentence
   that holds the example (*Strákurinn gleymdi töskunni.* in *Strákurinn
   gleymdi töskunni heima.*), or one that shares half the example's words
   and a run of three of them (*Hún lánaði mér bókina sína.* beside *Hann
   gaf mér bókina sína.*). Either would show the pupil a real question's
   answer. */
const runs3 = (ws) => new Set(ws.slice(2).map((_, i) => ws.slice(i, i + 3).join(" ")));
function nearCopy(sentence, source) {
  const n = norm(sentence), w = n.split(" "), r = runs3(w);
  return source.find((b) => {
    if (b.includes(n)) return true;
    const bw = b.split(" "), has = new Set(bw);
    return w.filter((x) => has.has(x)).length >= w.length / 2 && [...runs3(bw)].some((x) => r.has(x));
  }) || null;
}

test("a near copy: a sentence that holds the example, or shares half its words and three in a row", () => {
  assert.ok(nearCopy("Strákurinn gleymdi töskunni.", ["strákurinn gleymdi töskunni heima"]));
  assert.ok(nearCopy("Hún lánaði mér bókina sína.", ["hann gaf mér bókina sína"]));
  assert.ok(nearCopy("Stelpan sem býr hér er vinkona mín.", ["stelpan sem býr í næsta húsi er í mínum bekk"]));
  assert.equal(nearCopy("Lyklarnir liggja á borðinu.", ["glasið stendur á borðinu"]), null);
  assert.equal(nearCopy("Við förum bráðum heim.", ["við viljum fara heim"]), null);
});

test("click, clause and reading examples: no example sentence is, or nearly is, one the questions are asked on", async () => {
  const { TEXTS } = await import("../../src/js/tasks/texts.js");
  const bank = lex.sentences.map((s) => norm(s.t || s.tok.map((t) => t.w).join(" ")));
  const texts = TEXTS.all.flatMap((tx) => tx.s.map((s) => norm(s.t)));
  const faults = [];
  const check = (ids, source, where, least) => {
    for (const id of ids)
      for (const [kind, ex] of [["(the type's own)", EXAMPLES[id]], ...Object.entries(EXAMPLES[id].byKind)]) {
        const ss = exampleSentences(ex);
        assert.ok(ss.length >= least, `${id}:${kind}: no sentence in the example`);
        for (const x of ss) {
          const b = nearCopy(x, source);
          if (b) faults.push(`${id}:${kind}: "${x}" is, or nearly is, "${b}" of ${where}`);
        }
      }
  };
  check(["gr_smella", "ob_smella", "gerd_finna", "gerd_upphaf"], bank, "the bank", 1);
  check(["les_adal", "les_hluti"], texts, "content/textar/", 2);
  assert.deepEqual(faults, []);
});

test("les_hluti keeps `kind` for the kind of text and chooses its example by the part asked", async () => {
  const kinds = await kindsOf("les_hluti", 12);
  for (const [part, tasks] of kinds) for (const t of tasks) {
    assert.equal(t.kind, "saga");
    assert.equal(t.exampleKind, t.part);
    assert.equal(exampleKind(t), part);
  }
  assert.equal(seenKey("les_hluti", "markmið"), "les_hluti:markmið");
  assert.equal(exampleKind({ kind: "saga" }), "saga");
  assert.equal(exampleKind({}), null);
});

test("a type met under its bare id has met its own example's kind, and only that kind", () => {
  /* A pupil who met gr_smella before it had examples per kind saw its own
     example, the nafnorð one: not again. The other kinds are new to them. */
  const S = blankState();
  S.seenTypes = { gr_smella: "2026-11-20", or_heiti: "2026-11-20", gerd_upphaf: "2026-11-20" };
  const own = (id) => Object.entries(EXAMPLES[id].byKind).find(([, k]) => k.q === EXAMPLES[id].q)[0];
  assert.equal(own("gr_smella"), "nafnorð");
  for (const id of ["gr_smella", "or_heiti", "gerd_upphaf"]) {
    assert.equal(firstMeeting(S, { typeId: id, kind: own(id) }), null, `${id}: its own example again`);
    for (const k of Object.keys(EXAMPLES[id].byKind).filter((k) => k !== own(id)))
      assert.equal(firstMeeting(S, { typeId: id, kind: k }), EXAMPLES[id].byKind[k], `${id}:${k}`);
  }
  /* les_hluti chooses by `exampleKind`: the vandi example was its own */
  S.seenTypes.les_hluti = "2026-11-20";
  assert.equal(firstMeeting(S, { typeId: "les_hluti", kind: "saga", exampleKind: "vandi" }), null);
  assert.equal(firstMeeting(S, { typeId: "les_hluti", kind: "saga", exampleKind: "markmið" }), EXAMPLES.les_hluti.byKind.markmið);
  /* nothing is written for the old key, and a new kind is written as before */
  assert.equal(markTypeSeen(S, "gr_smella", "2026-12-02", "sagnorð"), true);
  assert.equal(S.seenTypes["gr_smella:sagnorð"], "2026-12-02");
  assert.equal(S.seenTypes["gr_smella:nafnorð"], undefined);
});
