/* #136 — Icegrams as a free second opinion (tools/icegrams.mjs).
 *
 * Every test but the last two reads recorded counts: counts written by hand
 * below, or tests/fixtures/icegrams-counts.tsv, which tools/icegrams.mjs
 * wrote with icegrams 2.3.0 and icegrams-data 2026.11.0. CI has no Icegrams
 * and needs none. The last two ask the real thing and are skipped where it
 * is not installed (requirements/writing.txt; FALLASKOLI_ICEGRAMS_PYTHON or
 * FALLASKOLI_WRITING_PYTHON names the Python). */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as I from "../../tools/icegrams.mjs";
import { collect, machineNotes, greynirShown, attachNotes, GREYNIR_REPORT } from "../../tools/review.mjs";
import { slow } from "../slow.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const HAVE = spawnSync(I.icegramsPython(), ["-I", "-c", "import icegrams"], { stdio: "ignore", timeout: 60000 }).status === 0;

/** Counts from a plain object: { "n-gram": count }, { succ: { word: [next] } }. */
const counts = (f, succ = {}) => new I.Counts({ freq: new Map(Object.entries(f)), succ: new Map(Object.entries(succ)) });

/* ---------- words in their context ----------------------------------------------- */

test("tokens: words and each punctuation mark, the gap as one token", () => {
  assert.deepEqual(I.tokens("Ég drakk glas af ___ með matnum."), ["Ég", "drakk", "glas", "af", "___", "með", "matnum", "."]);
  assert.deepEqual(I.tokens("Hún kom, en fór."), ["Hún", "kom", ",", "en", "fór", "."]);
  assert.deepEqual(I.tokens("Ertu ávana- og fíkniefna-laus?"), ["Ertu", "ávana", "-", "og", "fíkniefna-laus", "?"]);
});

test("contextGrams: the word with two before it and one on each side; at an edge only the side there is", () => {
  const t = I.tokens("Ég drakk glas af mjólk með matnum.");
  const g = (a, b, m) => I.contextGrams(t, a, b, m).map((x) => x.w.join(" "));
  assert.deepEqual(g(4, 5), ["glas af mjólk", "af mjólk með"]);
  assert.deepEqual(g(0, 1), ["Ég drakk"]);
  assert.deepEqual(g(1, 2), ["Ég drakk", "Ég drakk glas"]);
  /* several words: each boundary, with the words next to it inside */
  const u = I.tokens("Ég er svangur af því að ég borðaði ekki.");
  assert.deepEqual(I.contextGrams(u, 3, 6).map((x) => x.w.join(" ")), ["svangur af því", "því að ég"]);
  /* the governor: the word before (verb or preposition + noun), or after at the start */
  assert.deepEqual(g(4, 5, "governor"), ["af mjólk"]);
  assert.deepEqual(g(0, 1, "governor"), ["Ég drakk"]);
  /* a gram that starts the sentence is also counted with a small letter */
  assert.deepEqual(I.variants(I.contextGrams(t, 0, 1)[0]), ["Ég drakk", "ég drakk"]);
  assert.deepEqual(I.variants(I.contextGrams(t, 4, 5)[0]), ["glas af mjólk"]);
});

test("inGap and findWords: an option put in the gap, capitalised at the start", () => {
  const g = I.inGap("___ ég væri fugl myndi ég fljúga.", "ef");
  assert.deepEqual([g.toks.slice(0, 3), g.a, g.b], [["Ef", "ég", "væri"], 0, 1]);
  const h = I.inGap("Ég er svangur ___ ég borðaði ekki.", "af því að");
  assert.deepEqual([h.toks.slice(3, 6), h.a, h.b], [["af", "því", "að"], 3, 6]);
  assert.equal(I.inGap("Engin eyða.", "x"), null);
  assert.equal(I.findWords(I.tokens("Kennarinn útskýrði regluna vel."), "regluna"), 2);
  assert.equal(I.findWords(I.tokens("Ég man."), "regluna"), -1);
});

test("Counts: a context's score is its smallest window; a window of a verb's forms is their sum; unknown stays unknown", () => {
  const c = counts({ "mig langar": 26915, "Mig langar": 65271, "mér langar": 209, "útskýrði hugtakið": 0, "útskýra hugtakið": 3 });
  assert.equal(c.gram({ w: ["Mig", "langar"], start: true }), 65271 + 26915);
  assert.equal(c.gram({ w: ["Mér", "langar"], start: true }), undefined, "Mér langar was not counted");
  const verb = [{ w: ["útskýrði", "hugtakið"], start: false }, { w: ["útskýra", "hugtakið"], start: false }];
  assert.equal(c.window(verb), 3);
  assert.deepEqual(c.score([{ w: ["mig", "langar"], start: false }, { w: ["mér", "langar"], start: false }]).n, 209);
  assert.equal(c.score([{ w: ["eitthvað", "annað"], start: false }]).n, undefined);
  assert.deepEqual(I.gramTexts([{ w: ["Mig", "langar"], start: true }, verb]), ["Mig langar", "mig langar", "útskýrði hugtakið", "útskýra hugtakið"]);
  assert.deepEqual([undefined, 0, 1, I.WELL - 1, I.WELL].map(I.level), ["óþekkt", "aldrei", "sjaldgæft", "sjaldgæft", "algengt"]);
});

test("the recording: written sorted, read back the same, versions kept", () => {
  const c = counts({ "mig langar": 26915, "drekka mjólk": 255, "drekka afleiðingu": 0 }, { "aðferð": ["við", "til", "."] });
  c.versions = { icegrams: "2.3.0", "icegrams-data": "2026.11.0" };
  const text = I.recordingText(c);
  assert.match(text, /^# icegrams 2\.3\.0, icegrams-data 2026\.11\.0$/m);
  assert.match(text, /^f\tdrekka afleiðingu\t0\nf\tdrekka mjólk\t255\nf\tmig langar\t26915\ns\taðferð\tvið til \.$/m);
  const back = I.readRecording(text);
  assert.equal(back.freq("drekka mjólk"), 255);
  assert.equal(back.freq("drekka afleiðingu"), 0);
  assert.deepEqual(back.next("aðferð"), ["við", "til", "."]);
  assert.deepEqual(back.versions, c.versions);
  assert.equal(I.recordingText(back), text);
});

test("seeds for the fill-in: what follows the two commonest forms, words only, in turn", () => {
  const c = counts({ "aðferð": 900, "aðferðir": 1200, "aðferða": 10 },
    { "aðferðir": ["við", ",", "sem", "[ORDINAL]"], "aðferð": ["til", ".", "við", "ávana-"] });
  assert.deepEqual(I.topForms(c, ["aðferð", "aðferða", "aðferðir"]), ["aðferðir", "aðferð"]);
  assert.deepEqual(I.wordSeeds(c, ["aðferð", "aðferða", "aðferðir"]), ["aðferðir við", "aðferð til", "aðferðir sem", "aðferð við"]);
  /* from a recording, without asking */
  const { seeds } = I.seedsFor([{ forms: ["aðferð", "aðferðir"] }, { forms: ["óþekkt"] }], { counts: c });
  assert.deepEqual(seeds, [["aðferðir við", "aðferð til", "aðferðir sem", "aðferð við"], []]);
});

/* ---------- the review page's flags, on hand-made data ----------------------------- */

const LEX = {
  w: [{ o: "leita", c: "so", f: "leita;leitum;leitar" }, { o: "hamar", c: "kk", f: "hamar;hamar;hamri;hamars" },
    { o: "útskýra", c: "so", f: "útskýri;útskýrum;útskýrir" }],
  orders: { so: ["GM-FH-NT-1P-ET", "GM-FH-NT-1P-FT", "GM-FH-NT-2P-ET"] },
  sent: [{ t: "Kennarinn útskýrði dæmið vel.", slot: 2,
    tok: [{ w: "Kennarinn" }, { w: "útskýrði", l: "útskýra", x: "so" }, { w: "dæmið" }, { w: "vel" }, { w: "." }] }],
};

test("distractors: a wrong option the corpus prefers on both sides is flagged; a fair one is not", () => {
  const EX = { wordInContext: [
    { t: "Hann negldi naglann með ___.", a: { f: "hamri" }, w: [{ f: "penna" }, { f: "skó" }] },
  ], conjunction: [{ t: "___ ég kom heim var klukkan tíu.", a: "þegar", w: ["en"] }] };
  const checks = I.reviewChecks(EX, LEX);
  assert.equal(checks.length, 1, "a gap at the start of the sentence is not judged");
  const base = { "naglann með hamri": 40, "með hamri .": 223, "naglann með skó": 0, "með skó .": 5 };
  assert.equal(I.reviewFlags(checks, counts({ ...base, "naglann með penna": 3, "með penna .": 41 })).flags.length, 0,
    "common after með, but not after naglann með");
  const { flags, unknown } = I.reviewFlags(checks, counts({ ...base, "naglann með penna": 60, "með penna .": 300 }));
  assert.equal(unknown, 0);
  assert.equal(flags.length, 1);
  assert.deepEqual([flags[0].kind, flags[0].where], ["distractor", { text: "Hann negldi naglann með ___.", file: "content/ordafordi/samhengi" }]);
  assert.match(flags[0].title, /\(penna\)/);
  assert.match(flags[0].body, /„Hann negldi naglann með \*\*penna\*\*\.“ — \*naglann með penna\* 60, \*með penna \.\* 300/);
  /* a count missing from the recording: not judged, and counted as such */
  const r = I.reviewFlags(checks, counts({ "naglann með hamri": 40 }));
  assert.deepEqual([r.flags.length, r.unknown], [0, 1]);
  /* where the corpus never saw the right answer either, it knows nothing of the place */
  assert.equal(I.reviewFlags(checks, counts({ ...base, "naglann með hamri": 0, "naglann með penna": 60, "með penna .": 300 })).flags.length, 0);
});

test("or_merking: a nonsense sentence the corpus knows well is flagged", () => {
  const EX = { meaningChoice: [{ o: "hamar", c: "kk", r: "Hann negldi naglann með hamri.", w: ["Ég borðaði hamar í morgunmat.", "Hún bankaði með hamri."] }] };
  const checks = I.reviewChecks(EX, LEX);
  const zero = { "Ég borðaði hamar": 0, "borðaði hamar í": 0, "Hún bankaði með": 0, "bankaði með hamri": 0, "með hamri .": 223 };
  assert.equal(I.reviewFlags(checks, counts(zero)).flags.length, 0);
  const f = I.reviewFlags(checks, counts({ ...zero, "bankaði með hamri": 25 })).flags;
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].where, { text: "Hann negldi naglann með hamri.", file: "content/ordafordi/merking" });
  assert.match(f[0].body, /„Hún bankaði með hamri\.“/);
});

test("government: the table's case against the case of the pronouns the verb stands with; a note, never a change", () => {
  const EX = { verbCase: [{ verb: "leita", case: "EF" }, { verb: "leita", case: "EF" }] };
  const checks = I.reviewChecks(EX, LEX);
  assert.equal(checks.length, 1, "one check a verb");
  const forms = ["leita", "leitum", "leitar"];
  const all = (n) => Object.fromEntries(forms.flatMap((f) => Object.values(I.PRONOUNS).flat().map((p) => [`${f} ${p}`, n])));
  assert.equal(I.reviewFlags(checks, counts({ ...all(0), "leita mín": 30 })).flags.length, 0);
  const f = I.reviewFlags(checks, counts({ ...all(0), "leita mín": 30, "leitar mér": 40, "leita henni": 10 })).flags;
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].where, { files: ["content/fallstjorn/sagnir.tsv", "content/fallstjorn/sagnir-rammar.tsv"], field: ["sögn", "leita"] });
  assert.match(f[0].title, /leita\* er oftar með þágufalli en eignarfalli/);
  assert.match(f[0].body, /þágufall 50, eignarfall 30/);
  assert.match(f[0].body, /ekki leiðrétting/);
  /* too little evidence: no note */
  assert.equal(I.reviewFlags(checks, counts({ ...all(0), "leita mín": 2, "leitar mér": 10 })).flags.length, 0);
});

test("Villuveiðar: the error the corpus prefers, and a 'líka rétt' it never saw", () => {
  const EX = { hunt: [{ t: "Ertu enn að bíða?", toks: ["Ertu", "enn", "að", "bíða", "?"], i: 1, w: "en", a: ["enn", "ennþá"] }] };
  const checks = I.reviewChecks(EX, LEX);
  /* one word at the start: (Ertu, word) and (Ertu, word, að), each also with a small letter */
  const base = { "Ertu enn": 0, "ertu enn": 30, "Ertu enn að": 0, "ertu enn að": 25, "Ertu en": 0, "ertu en": 1,
    "Ertu en að": 0, "ertu en að": 0, "Ertu ennþá": 0, "ertu ennþá": 2, "Ertu ennþá að": 0, "ertu ennþá að": 1 };
  assert.equal(I.reviewFlags(checks, counts(base)).flags.length, 0);
  const f = I.reviewFlags(checks, counts({ ...base, "ertu ennþá": 0 })).flags;
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].where, { text: "Ertu [enn] að bíða?", file: "content/villuveidar" });
  assert.match(f[0].body, /„Líka rétt“, \*\*ennþá\*\*, kemur aldrei fyrir/);
  const g = I.reviewFlags(checks, counts({ ...base, "ertu en": 400, "ertu en að": 300 })).flags;
  assert.match(g[0].body, /Villan, \*\*en\*\*, er algengari en rétta orðið/);
});

test("LÍNO-2 pairs: the noun with its verb in all its forms; flagged only when the corpus never saw it", () => {
  const pairs = [{ text: "Kennarinn útskýrði regluna vel.", form: "regluna", frame: "Kennarinn útskýrði dæmið vel." }];
  const s = LEX.sent[0];
  const win = I.governorWindow(s, "regluna", LEX);
  assert.deepEqual(I.gramTexts([win]), ["útskýra regluna", "útskýri regluna", "útskýrum regluna", "útskýrir regluna"]);
  const checks = I.reviewChecks({}, LEX, pairs);
  const none = Object.fromEntries(I.gramTexts([win]).map((t) => [t, 0]));
  const f = I.reviewFlags(checks, counts(none)).flags;
  assert.equal(f.length, 1);
  assert.match(f[0].body, /\*útskýra regluna \(allar myndir sagnarinnar\)\* kemur hvergi fyrir/);
  assert.equal(I.reviewFlags(checks, counts({ ...none, "útskýrir regluna": 1 })).flags.length, 0);
  /* a preposition (or anything not a verb) is counted as it stands */
  const p = { t: "Ég bjó í ___.", slot: 3, tok: [{ w: "Ég" }, { w: "bjó" }, { w: "í", x: "fs" }, { w: "húsinu" }, { w: "." }] };
  assert.deepEqual(I.governorWindow(p, "borginni", LEX).w, ["í", "borginni"]);
  assert.equal(I.governorWindow({ ...p, tok: [{ w: "Ég" }, { w: "bjó" }, { w: "," }, { w: "x" }], slot: 3 }, "x", LEX), null);
});

/* ---------- the review page, from the recording in the repository ------------------- */

test("the review page: the recorded counts give the flags, each beside the item it is about", async () => {
  const inp = await I.builtInputs();
  const col = await collect();
  const rec = I.loadRecording();
  assert.deepEqual(rec.versions, { icegrams: "2.3.0", "icegrams-data": "2026.11.0" });
  assert.ok(rec.f.size > 1000);
  const { flags } = I.reviewFlags(I.reviewChecks(inp.EX, inp.lex, I.reviewPairs(col.items)), rec);
  /* every kind the issue names is there, while the items that gave them are */
  if (inp.EX.verbCase.some((x) => x.verb === "leita" && x.case === "EF")) assert.ok(flags.some((f) => f.kind === "government" && f.where.field[1] === "leita"));
  if (inp.EX.hunt.some((h) => h.toks.includes("Morgunninn"))) assert.ok(flags.some((f) => f.kind === "hunt" && /Morgunninn/.test(f.where.text)));
  if (col.items.some((it) => it.text === "Ég man regluna vel.")) assert.ok(flags.some((f) => f.kind === "pair" && f.where.text === "Ég man regluna vel."));
  /* the recorded examples of the issue */
  assert.ok(flags.length > 10 && flags.length < 200, String(flags.length));
  const notes = attachNotes(col.items, machineNotes(flags, [], col.items));
  for (const n of notes) assert.ok(n.items.length > 0, "a flag that finds no item: " + n.title);
  const greynir = greynirShown(readFileSync(path.join(root, GREYNIR_REPORT), "utf8"));
  assert.ok(greynir.every((g) => g.remark && g.text));
  if (greynir.some((g) => g.text === "Við gengum framhjá kirkjunni.")) {
    const gn = attachNotes(col.items.map((it) => ({ ...it })), machineNotes([], greynir, col.items));
    assert.ok(gn.find((n) => /kirkjunni|fram hjá/.test(n.body)).items.length > 0);
  }
});

test("greynirShown: only the remarks on correct text that pass the veto", () => {
  const rep = ["## Summary", "x", "## Remarks on correct text", "bank | Ég er að leita.", "    P_VeraAð «er að leita» → leita  dropped: style",
    "text | Við gengum framhjá kirkjunni.", "    C002 (whole sentence) → fram hjá  SHOWN", "",
    "## Villuveiðar with the error in (before → after the veto)", "at the word | Mér langar.", "    P_X «Mér» → Mig  SHOWN"].join("\n");
  assert.deepEqual(greynirShown(rep), [{ src: "text", text: "Við gengum framhjá kirkjunni.", remark: "C002 (whole sentence) → fram hjá" }]);
});

test("Icegrams is outside the build: nothing the build or the app runs imports it", () => {
  for (const f of ["tools/build.mjs", "scripts/build.sh", "src/js/app.js"].filter((x) => { try { readFileSync(path.join(root, x)); return true; } catch { return false; } })) {
    assert.doesNotMatch(readFileSync(path.join(root, f), "utf8"), /icegrams/i, f);
  }
});

/* ---------- the real thing, where it is installed ----------------------------------- */

test("tools/icegrams.py: the counts of the issue, and the successors", { skip: !HAVE && "icegrams is not installed" }, () => {
  const c = I.ask({ freq: ["mig langar", "mér langar", "drekka mjólk", "drekka afleiðingu"], succ: [[5, "drekka"]] });
  assert.deepEqual(["mig langar", "mér langar", "drekka mjólk", "drekka afleiðingu"].map((t) => c.freq(t)), [26915, 209, 255, 0]);
  assert.equal(c.next("drekka").length, 5);
  assert.ok(c.versions.icegrams);
});

test("the recording is what Icegrams says about the content now (node tools/icegrams.mjs to record)",
  slow({ skip: !HAVE && "icegrams is not installed", timeout: 600_000 }), async () => {
    assert.equal(I.recordingText(await I.record()), readFileSync(I.RECORDING, "utf8"));
  });
