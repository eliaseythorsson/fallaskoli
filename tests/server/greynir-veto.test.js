/* #134 — the veto on GreynirCorrect's remarks (server/greynir-veto.mjs).
 *
 * The findings below are what the real worker (server/greynir_worker.py)
 * answered for these sentences with reynir-correct 4.2.0, facts and all, so
 * the rules are held without Python. reynir-correct 4.4.0 no longer makes
 * most of the false remarks (mideind/GreynirCorrect 73 to 78 fixed them);
 * the rules stay, for the day a version makes one again, and the corpus
 * report says which rule still fires. At the end, when reynir-correct is
 * installed, the same sentences go through the real thing. The whole corpus
 * is tests/tools/greynir-corpus.test.js. */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { veto, vetoReason, NOT_SHOWN, UNREAD, OWN_DIRECTION, MOTION_VERBS, PLACES } from "../../server/greynir-veto.mjs";
import { createChecker } from "../../server/writing.mjs";
import { WRITING_PYTHON } from "../../server/reader-greynir.mjs";
import { cleanAnnotations, WRITING } from "../../src/js/core/writing.js";
import { slow } from "../slow.js";

const HERE = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // tests/
const FAKE = path.join(HERE, "fixtures", "fake-writing-worker.mjs");
let alive;
before(() => { alive = setInterval(() => {}, 1000); });
after(() => clearInterval(alive));

const word = (w, forms, suggest, parsed, ngram = null, known = true, before = ["x"]) =>
  ({ word: w, forms, before, suggest, known, parsed, ngram });

/* Correct Icelandic that GreynirCorrect flags: every one is dropped, and why. */
const FALSE = [
  ["Ég sá hestana í gær.", "same-word", { code: "N4NN-END", quote: "hestana", suggest: "hestanna",
    facts: word("hestana", ["hestur|ÞFFTgr"], ["hestur"], "hestur", [0, 0]) }],
  ["…þeim yrði leyft að velja…", "corpus", { code: "EY4EI", quote: "leyft", suggest: "leift",
    facts: word("leyft", ["leyfa|GM-SAGNB", "leyfa|LHÞT-SB-HK-NFET", "leyfður|FSB-HK-NFET"], ["leifa"], "leyfa", [269, 0]) }],
  ["…svo að grasið sprytti.", "same-word", { code: "W001/w", quote: "sprytti", suggest: "spretti",
    facts: word("sprytti", ["spretta|GM-VH-ÞT-1P-ET", "spretta|GM-VH-ÞT-3P-ET"], ["spretta"], "spretta", [0, 0]) }],
  ["Allir krakkarnir fóru út í frímínútum.", "time", { code: "P_DIR_LOC", quote: "út í frímínútum", suggest: "úti", facts: null }],
  ["Við förum út á hádeginu.", "time", { code: "P_DIR_LOC", quote: "út á hádeginu", suggest: "úti", facts: null }],
  ["Bækurnar voru út um allt.", "idiom", { code: "P_DIR_LOC", quote: "út um allt", suggest: "úti", facts: null }],
  ["Mamma vill að ég taki til…", "same-word", { code: "BEYGVILLA", quote: "vill", suggest: "vil",
    facts: word("vill", ["vilja|GM-FH-NT-3P-ET", "villa|GM-BH-ST"], ["vil", "vilja"], "vilja", [12, 0]) }],
  ["Jón og Gunnar hjálpuðu hvor öðrum með verkefnið.", "no-parse", { code: "E001",
    quote: "Jón og Gunnar hjálpuðu hvor öðrum með verkefnið.", suggest: null, facts: null }],
  ["Ég er að leita að lykli.", "style", { code: "P_VeraAð", quote: "er að leita", suggest: "leita", facts: null }],
  ["Ég gleymdi lyklunum svo að ég komst ekki inn.", "style", { code: "P_MOOD_PURP", quote: "komst", suggest: "kæmist",
    facts: word("komst", ["komast|MM-FH-ÞT-1P-ET"], ["komast"], null) }],
  ["Ekki gera grín að litla bróður þínum.", "infinitive", { code: "P_NT_ÍTölu", quote: "gera", suggest: "gerir",
    facts: word("gera", ["ger|FVB-HK-NFET", "gera|GM-FH-NT-3P-FT", "gera|GM-NH"], ["ger", "gera"], null, [8, 0], true, ["ekki"]) }],
  ["Gera allir þetta?", "infinitive", { code: "P_NT_ÍTölu", quote: "Gera", suggest: "Gerir",
    facts: word("Gera", ["gera|GM-FH-NT-3P-FT", "gera|GM-NH"], ["gera"], null, null, true, []) }],
  ["…lagður hinum megin við fjörðinn.", "no-change", { code: "S005", quote: "hinum megin", suggest: "hinum megin", facts: null }],
  ["(a suggestion that is no word)", "not-a-word", { code: "S004", quote: "hestana", suggest: "hestannna",
    facts: word("hestana", ["hestur|ÞFFTgr"], [], "hestur", [0, 0], false) }],
];

/* Real errors, from Villuveiðar: every one stays. */
const TRUE = [
  ["Mér langar í nýjan síma.", { code: "P_WRONG_CASE_þgf_þf", quote: "Mér", suggest: "Mig",
    facts: word("Mér", ["ég|ÞGFET"], ["mig", "ég"], null) }],
  ["Mamma leifði mér að vaka lengur.", { code: "W001/w", quote: "leifði", suggest: "leyfði",
    facts: word("leifði", ["leifa|GM-FH-ÞT-3P-ET"], ["leyfa", "leyfður"], "leifa", [0, 5]) }],
  ["Við gengum inn í hellirinn með vasaljós.", { code: "URE", quote: "hellirinn", suggest: "hellinn",
    facts: word("hellirinn", ["hellir|NFETgr"], ["hellir"], null) }],
  ["Leiknum var frestað útaf veðrinu.", { code: "C002", quote: "útaf", suggest: "út af",
    facts: word("útaf", ["útaf|OBEYGJANLEGT"], null, "útaf") }],
  ["Hún fór til læknirs í morgun.", { code: "S002", quote: "læknirs", suggest: "læknis",
    facts: word("læknirs", [], ["læknir"], null) }],
  ["Hvorugur þeirra vildu byrja.", { code: "P_NT_ÍTölu", quote: "vildu", suggest: "vildi",
    facts: word("vildu", ["vilja|GM-FH-ÞT-3P-FT"], ["vilja"], "vilja") }],
  ["Ég kem á morgun ef ég hafi tíma.", { code: "P_MOOD_COND", quote: "hafi", suggest: "hef",
    facts: word("hafi", ["hafa|GM-VH-NT-1P-ET"], ["hafa"], "hafa") }],
  ["(no facts at all: as GreynirCorrect said it)", { code: "X", quote: "orð", suggest: "orðið" }],
  /* *út* before a place in the dative, whatever the verb. */
  ...["út í garðinum", "út á skólalóðinni", "út í snjónum", "út á túninu", "út í frímínútumm"]
    .map((q) => [q, { code: "P_DIR_LOC", quote: q, suggest: "úti" }]),
  /* The 3rd person plural is the infinitive's form: a singular subject before
     it is a real agreement error, not an infinitive. */
  ...[["Hún lesa bókina.", "lesa", "les", ["hún"]], ["Strákurinn tala mikið.", "tala", "talar", ["strákurinn"]],
    ["Hún borða matinn sinn.", "borða", "borðar", ["hún"]], ["Kennarinn segja okkur sögu.", "segja", "segir", ["kennarinn"]],
    ["Hundurinn hlaupa hratt.", "hlaupa", "hleypur", ["hundurinn"]], ["Ekki hún gera það.", "gera", "gerir", ["ekki", "hún"]]]
    .map(([t, w, sg, before]) => [t, { code: "P_NT_ÍTölu", quote: w, suggest: sg,
      facts: word(w, [`${w}|GM-FH-NT-3P-FT`, `${w}|GM-NH`], [w], null, null, true, before) }]),
];

test("veto: each correct sentence GreynirCorrect flags is let through without its remark", () => {
  for (const [what, why, f] of FALSE) assert.equal(vetoReason(f), why, what);
  /* …no remark: the one sentence GreynirCorrect could not read is passed on
     as the neutral note (#195), never as a remark. */
  assert.deepEqual(veto(FALSE.map(([, , f]) => f)).filter((f) => f.kind !== UNREAD), []);
});

test("veto: a sentence GreynirCorrect could not read passes as a neutral note, with its range and no suggestion (#195)", () => {
  const e001 = { start: 0, end: 48, code: "E001", quote: "Jón og Gunnar hjálpuðu hvor öðrum með verkefnið.",
    msg: "Ekki tókst að þátta setningu; mögulega felst villa í henni",
    detail: "Þáttun brást í kringum 9. tóka ('verkefnið.')", suggest: "eitthvað", facts: null };
  assert.equal(vetoReason(e001), "no-parse", "never a remark");
  assert.deepEqual(veto([e001]), [{ kind: UNREAD, code: "E001", start: 0, end: 48,
    quote: "Jón og Gunnar hjálpuðu hvor öðrum með verkefnið." }],
    "the range and the quote only: no message, detail, suggestion or facts");
  /* In order among the remarks, and one that could not be placed has no range. */
  const remark = TRUE[0][1];
  assert.deepEqual(veto([e001, remark]).map((f) => f.kind || f.code), [UNREAD, remark.code]);
  assert.deepEqual(veto([{ code: "E001", start: null, end: null }]), [{ kind: UNREAD, code: "E001", start: null, end: null }]);
});

test("veto: real errors keep their remarks, in order, and the worker's facts never leave", () => {
  for (const [what, f] of TRUE) assert.equal(vetoReason(f), null, what);
  const kept = veto([...TRUE.map(([, f]) => f), FALSE[0][2]]);
  assert.deepEqual(kept.map((f) => f.quote), TRUE.map(([, f]) => f.quote));
  for (const f of kept) assert.ok(!("facts" in f), "facts dropped");
  assert.deepEqual(veto(null), []);
  assert.deepEqual(veto([null, 7, { code: "P_VeraAð" }]), []);
});

/* Fallaskóli's own remark (#249): *út* before a place in the dative after a
   verb of motion, which GreynirCorrect 4.4.0 leaves alone. Proposed by the
   worker with these facts; shown only when every condition holds. */
const own = (quote, verbs, forms) => ({ code: OWN_DIRECTION, quote, suggest: "úti" + quote.slice(2),
  msg: "Hér á líklega að vera …", facts: { word: quote.split(" ").at(-1), forms, verbs } });

test("veto: Fallaskóli's own út remark stands after a verb of motion before a place, and nowhere else", () => {
  for (const [what, f] of [
    ["Við fórum út í garðinum.", own("út í garðinum", ["fara"], ["garður|ÞGFETgr"])],
    ["Krakkarnir hlupu út í snjónum allan daginn.", own("út í snjónum", ["hlaupa"], ["snjór|ÞGFETgr"])],
    ["Hann hljóp út á túninu.", own("út á túninu", ["hlaupa"], ["tún|ÞGFETgr"])],
    /* *að hlaupa*: the infinitive mark and the verb, two words back */
    ["Hann var að hlaupa út í garðinum.", own("út í garðinum", ["að", "hlaupa"], ["garður|ÞGFETgr"])],
    ["Þau gengu út á skólalóðinni.", own("út á skólalóðinni", ["ganga"], ["skólalóð|ÞGFETgr"])],
    /* a compound of a listed place */
    ["Strákarnir hlupu út á fótboltavellinum.", own("út á fótboltavellinum", ["hlaupa"], ["fótboltavöllur|ÞGFETgr"])],
  ]) assert.equal(vetoReason(f), null, what);
  for (const [what, why, f] of [
    /* when, in what weather, in what clothes, how: not a listed place */
    ["Krakkarnir fóru út í frímínútunum.", "not-a-place", own("út í frímínútunum", ["fara"], ["frímínútur|ÞGFFTgr"])],
    ["Hann fór út á náttfötunum.", "not-a-place", own("út á náttfötunum", ["fara"], ["náttföt|ÞGFFTgr"])],
    ["Hún fór út á endanum.", "not-a-place", own("út á endanum", ["fara"], ["endi|ÞGFETgr"])],
    ["Hann hljóp út í alvörunni.", "not-a-place", own("út í alvörunni", ["hlaupa"], ["alvara|ÞGFETgr"])],
    /* a place, but not one on the list: missed, not scolded */
    ["Þau fóru út í skólanum.", "not-a-place", own("út í skólanum", ["fara"], ["skóli|ÞGFETgr"])],
    /* a word that only ends like a short listed one is no compound of it */
    ["(paradís is no ís)", "not-a-place", own("út í paradísinni", ["fara"], ["paradís|ÞGFETgr"])],
    ["Þau gengu út í sumarfríinu.", "not-a-place", own("út í sumarfríinu", ["ganga"], ["sumarfrí|ÞGFETgr"])],
    ["Við fórum út í vikunni.", "not-a-place", own("út í vikunni", ["fara"], ["vika|ÞGFETgr"])],
    ["Hann hljóp út í rigningunni.", "not-a-place", own("út í rigningunni", ["hlaupa"], ["rigning|ÞGFETgr"])],
    ["Hún hljóp út í látunum.", "not-a-place", own("út í látunum", ["hlaupa"], ["læti|ÞGFFTgr"])],
    /* not a verb of motion on the list: *koma út* is also "be published" */
    ["Bókin kom út á árinu.", "not-motion", own("út á árinu", ["koma"], ["ár|ÞGFETgr"])],
    ["Hún gaf bókina út á netinu.", "not-motion", own("út á netinu", ["bók", "gefa"], ["net|ÞGFETgr"])],
    ["(no verb before it)", "not-motion", own("út í garðinum", [], ["garður|ÞGFETgr"])],
    /* a form that is also an accusative, or has no article, says nothing */
    ["Við fórum út í skóla.", "not-dative", own("út í skóla", ["fara"], ["skóli|ÞFET", "skóli|ÞGFET"])],
    ["Hann hljóp út í flýti.", "not-dative", own("út í flýti", ["hlaupa"], ["flýti|ÞFET", "flýti|ÞGFET"])],
    ["Þau fóru út í búð.", "not-dative", own("út í búð", ["fara"], ["búð|ÞFET", "búð|ÞGFET"])],
    ["(no facts)", "not-motion", { code: OWN_DIRECTION, quote: "út í garðinum", suggest: "úti í garðinum" }],
  ]) assert.equal(vetoReason(f), why, what);
  /* A shown one leaves without its facts, like every remark. */
  const kept = veto([own("út í garðinum", ["fara"], ["garður|ÞGFETgr"])]);
  assert.equal(kept.length, 1);
  assert.ok(!("facts" in kept[0]));
  /* The lists are lemmas, and *koma* is not a verb of motion here. */
  assert.ok(MOTION_VERBS.includes("fara") && !MOTION_VERBS.includes("koma") && !MOTION_VERBS.includes("gefa"));
  assert.ok(PLACES.includes("garður") && PLACES.includes("snjór") && !PLACES.includes("rigning") && !PLACES.includes("skóli"));
});

test("veto: the corpus rule needs the pupil's word to be far more common in its place", () => {
  const leyft = FALSE[1][2];
  const at = (ngram) => vetoReason({ ...leyft, facts: { ...leyft.facts, ngram } });
  assert.equal(at([269, 0]), "corpus");
  assert.equal(at([100, 10]), "corpus");
  assert.equal(at([99, 10]), null, "not ten times as common");
  assert.equal(at([9, 0]), null, "too rare to say");
  assert.equal(at(null), null, "no neighbours on both sides");
  /* …and a parse that reads the word as another lemma, or none at all. */
  assert.equal(vetoReason({ ...leyft, facts: { ...leyft.facts, parsed: "leifa" } }), null);
  assert.equal(vetoReason({ ...leyft, facts: { ...leyft.facts, parsed: null } }), null);
});

test("veto: a pattern remark (P_…) is never dropped for what is known of one word", () => {
  const f = { code: "P_WRONG_CASE_þgf_þf", quote: "Mér", suggest: "Mig",
    facts: word("Mér", ["ég|ÞGFET"], ["ég"], "ég", [500, 0]) };
  assert.equal(vetoReason(f), null);
  assert.equal(vetoReason({ ...f, code: "S004" }), "same-word", "the same facts on a spelling code");
  for (const code of Object.keys(NOT_SHOWN)) assert.ok(vetoReason({ code }), code);
});

test("veto: the worker parses for exactly the codes the veto reads a parse for", async () => {
  const py = await fs.readFile(path.join(HERE, "..", "server", "greynir_worker.py"), "utf8");
  const list = (name) => [...(new RegExp(`^${name} = \\(([^)]*)\\)`, "m").exec(py)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.match(py, /return not \(code\.startswith\("P_"\) or code in PARSE_NEVER\)/, "no parse for a pattern code");
  for (const code of Object.keys(NOT_SHOWN))
    assert.ok(code.startsWith("P_") || list("PARSE_NEVER").includes(code), `${code} is never shown: no parse for it`);
});

/* How many plain parses the worker's check() makes, counted on a stand-in
   for its Facts (no Greynir needed, only python3): a parse costs about as
   much as GreynirCorrect's own, so one per remark made Ritun slow (up to
   8.6 s for 400 characters on a shared CPU). Each case is a sentence's
   tokens and its remarks as [token, code]. */
const PARSES = `
import json, sys
sys.path.insert(0, sys.argv[1])
import greynir_worker as w

class O:
    def __init__(self, **k): self.__dict__.update(k)

class Facts:
    def __init__(self): self.parsed = []
    def forms(self, word): return [(word.lower(), "X")]
    def parse(self, sentence):
        self.parsed.append(sentence)
        return [O(text=t, lemma=t.lower()) for t in sentence.rstrip(".").split()]
    def count(self, *words): return 0

out = []
for case in json.load(sys.stdin):
    sents = [O(tokens=[O(original=t, txt=t) for t in s["tokens"]],
               annotations=[O(start=i, end=i, code=c, text="", detail=None, suggest="orð") for i, c in s["marks"]])
             for s in case]
    text = " ".join(" ".join(s["tokens"]) for s in case)
    facts = Facts()
    w.check(lambda _: {"sentences": sents}, text, facts)
    out.append(facts.parsed)
print(json.dumps(out))
`;

const HAVE_PY = (() => {
  try { execFileSync(WRITING_PYTHON, ["-I", "-c", "import sys"], { stdio: "ignore", timeout: 60000 }); return true; }
  catch { return false; }
})();

test("worker: at most one plain parse per sentence, and none for a pattern code or E001", { skip: !HAVE_PY && "python3 is not installed" }, () => {
  const s = (tokens, marks) => ({ tokens, marks });
  const many = s(["Mamma", "vill", "að", "ég", "komi", "heim", "."], [[0, "W001/w"], [1, "BEYGVILLA"], [3, "W001/w"], [4, "N4NN-END"], [5, "EY4EI"]]);
  const cases = [
    /* five spelling remarks in one sentence: one parse */
    [many],
    /* the same, fourteen times over, as the 400-character text below: fourteen */
    Array(14).fill(many),
    /* pattern codes and E001 only: none */
    [s(["Mér", "langar", "í", "sund", "."], [[0, "P_WRONG_CASE_þgf_þf"], [1, "P_DIR_LOC"], [2, "E001"]])],
    /* a pattern remark beside a spelling one: one, for the spelling one */
    [s(["Hún", "lesa", "bókina", "."], [[1, "P_WRONG_VERB"], [1, "BEYGVILLA"], [2, "W001/w"]]),
     s(["Ég", "er", "hér", "."], [[0, "P_X"]])],
  ];
  const SERVER = path.join(HERE, "..", "server");
  const out = JSON.parse(execFileSync(WRITING_PYTHON, ["-I", "-c", PARSES, SERVER],
    { input: JSON.stringify(cases), encoding: "utf8", timeout: 60000 }));
  assert.deepEqual(out.map((p) => p.length), [1, 14, 0, 1]);
  assert.deepEqual(out[3], ["Hún lesa bókina ."], "the parse is of the sentence with the spelling remark");
});

test("veto: the Greynir plug applies it to what the worker answers", async () => {
  const ck = createChecker({ command: process.execPath, args: [FAKE], timeoutMs: 2000 });
  try {
    const text = "Ég sá hestana. Ég fór í skólan.";
    const out = await ck.check(text);
    /* "X" is the fake's remark off the text, kept as one on the whole text. */
    assert.deepEqual(out.annotations.map((a) => a.code), ["N4NN-END", "X"]);
    assert.equal(text.slice(out.annotations[0].start, out.annotations[0].end), "skólan");
    assert.ok(out.annotations.every((a) => !("facts" in a)));
  } finally { ck.stop(); }
});

/* ---------- the real thing, when it is installed ------------------------------------------------ */

const HAVE_GC = (() => {
  try { execFileSync(WRITING_PYTHON, ["-I", "-c", "import reynir_correct"], { stdio: "ignore", timeout: 60000 }); return true; }
  catch { return false; }
})();

test("GreynirCorrect: the issue's false positives reach no pupil, and real errors still do", slow({ skip: !HAVE_GC && "reynir-correct is not installed", timeout: 300000 }), async () => {
  const ck = createChecker({ timeoutMs: 30000 });
  const check = async (text) => cleanAnnotations((await ck.check(text)).annotations, text);
  try {
    for (const text of [
      "Ég sá hestana í gær.",
      "Kennarinn sagði að þeim sem skiluðu verkefninu á réttum tíma yrði leyft að velja sér efni.",
      "Bóndinn vökvaði túnin svo að grasið sprytti.",
      "Allir krakkarnir fóru út í frímínútum.",
      "Mamma vill að ég taki til í herberginu mínu.",
      "Jón og Gunnar hjálpuðu hvor öðrum með verkefnið.",
      "Ég er að leita að lykli.",
      "Ég gleymdi lyklunum svo að ég komst ekki inn.",
      "Ekki gera grín að litla bróður þínum.",
      "Bækurnar voru út um allt.",
      /* *út* is right: where to (accusative), when, in what weather, how. */
      "Við fórum út í garðinn.",
      "Krakkarnir fóru út í frímínútunum.",
      "Hann hljóp út í rigningunni.",
      "Hann hljóp út í flýti.",
      "Elísa hljóp út í búð og keypti hveiti.",
      "Bókin kom út á árinu.",
      "Hann fór út á náttfötunum.",
      "Hún fór út á endanum.",
    ]) assert.deepEqual((await check(text)).filter((n) => n.kind !== "unread"), [], text);
    /* A sentence it cannot read gets the neutral note, over the sentence
       (#195). reynir-correct 4.4.0 reads *hvor öðrum*; it does not read
       this one, which has an error in it (*Mig minnir*). */
    /* The own remark names both ways to mend it, and is said once: where
       GreynirCorrect marks *út* itself (after *vera*), it is not proposed. */
    const own1 = await check("Við fórum út í garðinum.");
    assert.equal(own1.length, 1);
    assert.match(own1[0].msg, /'út í garðinn' eða 'úti í garðinum'/);
    assert.equal((await check("Við vorum út í garðinum.")).length, 1);
    const minnir = "Mér minnir að prófið sé á föstudaginn. Ég fór heim.";
    const unread = await check(minnir);
    assert.deepEqual(unread.map((n) => [n.kind, minnir.slice(n.start, n.end), n.suggest]),
      [["unread", "Mér minnir að prófið sé á föstudaginn.", null]]);
    for (const [text, at] of [
      ["Mér langar að fara í sund.", "Mér"],
      ["Ég vill fá að vita svarið.", "vill"],
      ["Mamma leifði mér að vaka lengur.", "leifði"],
      ["Við gengum inn í hellirinn með vasaljós.", "hellirinn"],
      ["Hún fór til læknirs í morgun.", "læknirs"],
      ["Hún lesa bókina.", "lesa"],
      ["Strákurinn tala mikið.", "tala"],
      ["Hún borða matinn sinn.", "borða"],
      ["Kennarinn segja okkur sögu.", "segja"],
      ["Hundurinn hlaupa hratt.", "hlaupa"],
      ["Við vorum út í garðinum.", "út"],
      ["Krakkarnir eru út á skólalóðinni.", "út"],
      ["Ég horfði á fuglana út í garðinum.", "út"],
      /* After a verb of motion: Fallaskóli's own remark (#249). */
      ["Krakkarnir hlupu út í snjónum allan daginn.", "út"],
      ["Hann hljóp út á túninu.", "út"],
      ["Við fórum út í garðinum.", "út"],
      ["Hann var að hlaupa út í garðinum.", "út"],
      /* Caught since reynir-correct 4.4.0, and taught in Villuveiðar. */
      ["Leiknum var frestað vegna rigningu.", "rigningu"],
      ["Ég vona að þú kemur í afmælið mitt.", "kemur"],
      ["Jón og Gunnar hjálpuðu hvorum öðrum með verkefnið.", "hvorum"],
    ]) {
      const notes = await check(text);
      assert.ok(notes.some((n) => n.start !== null && text.slice(n.start, n.end).includes(at)), `${text}: ${at}`);
    }
    /* One plain parse per sentence, and none for pattern codes: thirteen
       remarks in 400 characters stay inside Ritun's budget. How many
       parses is counted above ("at most one plain parse per sentence"); the
       time here is a loose second check, the budget itself, because on a
       busy two-core machine the right code took 7.5 s. */
    const long = "Mamma vill að ég komi heim. ".repeat(14).slice(0, WRITING.maxChars).trim();
    await check(long);
    const t0 = Date.now();
    await check(long);
    assert.ok(Date.now() - t0 < WRITING.timeoutMs, `took ${Date.now() - t0} ms, over Ritun's ${WRITING.timeoutMs} ms`);
  } finally { ck.stop(); }
});
