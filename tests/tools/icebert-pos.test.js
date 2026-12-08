/* #140 — IceBERT-PoS as a second opinion on the parse-diff
 * (tools/icebert-pos.mjs, tools/icebert-tag.py).
 *
 * The model itself (PyTorch, about 1 GB) is never run here, nor in CI. The
 * tagger's output is read from tests/fixtures/icebert-pos/recorded.json:
 * tags written BY HAND in the tag set the model writes, some wrong on purpose,
 * except one sentence, the model card's own example. What is tested is
 * everything around the model: reading the two tag sets, which tokens
 * changed between two versions of the data, the verdict on each, the words
 * where the two always disagree, and the hand-over to the Python tagger. */

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  ifdFeatures, greynirFeatures, disagreement, sentencesOf, wordsOf, tagKey, alignTags,
  changedTokens, verdict, disagreementGroups, report, tagMissing, readAt, readWorking,
} from "../../tools/icebert-pos.mjs";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const FIX = path.join(ROOT, "tests", "fixtures", "icebert-pos");
const read = (f) => JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8"));
const oldData = read("old.json"), newData = read("new.json");
const RECORDED = read("recorded.json").tags;
const tags = new Map(Object.entries(RECORDED));

/* The reproducible-data container runs the tests without git. */
const HAVE_GIT = (() => {
  try { execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, stdio: "ignore" }); return true; } catch { return false; }
})();
const HAVE_PYTHON = (() => {
  try { execFileSync("python3", ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
})();

test("the fixture's tags are hand-built and say so", () => {
  assert.match(read("recorded.json")._note, /HAND-BUILT, NOT MODEL OUTPUT/);
  assert.match(oldData._note, /HAND-BUILT TEST FIXTURE/);
});

test("IFD tags: word class, case, number and gender", () => {
  /* The model card's example sentence, its tags as printed there */
  const card = ["fp1en", "sfg1en", "c", "fp2en", "sfg2en", "af", "nheo", "af", "fp1ee", "pl"];
  assert.deepEqual(card.map((t) => ifdFeatures(t)), [
    { ordflokkur: "fornafn", tala: "ET", fall: "NF" },
    { ordflokkur: "sagnorð", tala: "ET" },
    { ordflokkur: "samtenging" },
    { ordflokkur: "fornafn", tala: "ET", fall: "NF" },
    { ordflokkur: "sagnorð", tala: "ET" },
    { ordflokkur: "forsetning" },
    { ordflokkur: "nafnorð", kyn: "HK", tala: "ET", fall: "ÞF" },
    { ordflokkur: "forsetning" },
    { ordflokkur: "fornafn", tala: "ET", fall: "EF" },
    {},
  ]);
  assert.deepEqual(ifdFeatures("lkensf"), { ordflokkur: "lýsingarorð", kyn: "KK", tala: "ET", fall: "NF" });
  assert.deepEqual(ifdFeatures("fpken"), { ordflokkur: "fornafn", kyn: "KK", tala: "ET", fall: "NF" });
  assert.deepEqual(ifdFeatures("tfkfn"), { ordflokkur: "töluorð", kyn: "KK", tala: "FT", fall: "NF" });
  assert.deepEqual(ifdFeatures("ta"), { ordflokkur: "töluorð" });
  assert.deepEqual(ifdFeatures("sþgven"), { ordflokkur: "sagnorð", kyn: "KVK", tala: "ET", fall: "NF" });
  assert.deepEqual(ifdFeatures("sng"), { ordflokkur: "sagnorð" });
  assert.deepEqual(ifdFeatures("nxeo"), { ordflokkur: "nafnorð", tala: "ET", fall: "ÞF" });
  assert.deepEqual(ifdFeatures("aa"), { ordflokkur: "atviksorð" });
  assert.deepEqual(ifdFeatures("cn"), { ordflokkur: "nafnháttarmerki" });
  assert.deepEqual(ifdFeatures(""), {});
});

test("Greynir's marks: the same features, a noun without gender, a verb's number only when finite", () => {
  const g = (c, m) => greynirFeatures({ c, m });
  assert.deepEqual(g("nafnorð", "ÞGFETgr"), { ordflokkur: "nafnorð", fall: "ÞGF", tala: "ET" });
  assert.deepEqual(g("fornafn", "KK-EFFT"), { ordflokkur: "fornafn", kyn: "KK", fall: "EF", tala: "FT" });
  assert.deepEqual(g("fornafn", "ÞGFFT"), { ordflokkur: "fornafn", fall: "ÞGF", tala: "FT" });
  assert.deepEqual(g("lýsingarorð", "FSB-KVK-ÞFET"), { ordflokkur: "lýsingarorð", kyn: "KVK", fall: "ÞF", tala: "ET" });
  assert.deepEqual(g("sagnorð", "GM-FH-ÞT-3P-FT"), { ordflokkur: "sagnorð", tala: "FT" });
  assert.deepEqual(g("sagnorð", "MM-VH-NT-1P-ET"), { ordflokkur: "sagnorð", tala: "ET" });
  assert.deepEqual(g("sagnorð", "GM-NH"), { ordflokkur: "sagnorð" });
  assert.deepEqual(g("sagnorð", "LHÞT"), { ordflokkur: "sagnorð" });
  assert.deepEqual(g(null, null), {}, "a withdrawn token or a punctuation mark has nothing");
});

test("a disagreement is a feature both give and give differently; ÓVÍST is carried", () => {
  const tok = { w: "þeirra", c: "fornafn", m: "KK-EFFT", u: ["kyn"] };
  assert.deepEqual(disagreement(tok, "fphfe"), [{ feat: "kyn", greynir: "KK", icebert: "HK", unsure: true }]);
  assert.deepEqual(disagreement(tok, "fpkfe"), []);
  /* a noun: IceBERT's gender is not held against a mark without one */
  assert.deepEqual(disagreement({ w: "bók", c: "nafnorð", m: "NFET" }, "nven"), []);
});

test("words go to IceBERT one by one, and a token of two words gets no tag", () => {
  const s = sentencesOf(newData).find((x) => x.t.startsWith("Ég veit"));
  assert.deepEqual(wordsOf(s.tok), "Ég veit að þú kemur í kvöld til mín .".split(" "));
  const t = alignTags(s.tok, RECORDED[tagKey(s.tok)]);
  assert.equal(t.length, s.tok.length);
  assert.equal(t[5], null, "í kvöld");
  assert.equal(t[7], "fp1ee", "mín");
  assert.equal(alignTags(s.tok, ["fp1en"]), null, "tags for other words are not used");
});

test("the bank and the sentences of the texts are both read, a text's by its id", () => {
  const all = sentencesOf(newData);
  assert.equal(all.filter((s) => s.src === "bank").length, 7);
  assert.deepEqual(all.filter((s) => s.src !== "bank").map((s) => s.src), ["text saga-prufa"]);
});

test("which tokens changed: only sentences in both, every field the manifest fingerprints", () => {
  const ch = changedTokens(oldData, newData);
  assert.deepEqual(ch.map((s) => [s.t.split(" ")[0], s.changes.map((c) => [c.now.w, c.fields.join(",")])]), [
    ["Kennarinn", [["okkur", "m"]]],
    ["Bækur", [["þeirra", "m,l"]]],
    ["Á", [["hestur", "r"]]],
    ["Hann", [["henni", "c,m"]]],
  ]);
  assert.deepEqual(changedTokens(newData, newData), []);
  const re = structuredClone(newData);
  re.bank[0].tok.splice(4, 1, { w: "í", c: "forsetning" }, { w: "gær", c: "nafnorð", m: "ÞFET" });
  assert.equal(changedTokens(oldData, re)[0].retokenised, true);
});

test("the verdict on each changed token", () => {
  const by = Object.fromEntries(changedTokens(oldData, newData).flatMap((s) => {
    const t = alignTags(s.tok, RECORDED[tagKey(s.tok)]);
    return s.changes.map((c) => [c.now.w, verdict(c, t[c.i])]);
  }));
  assert.equal(by.okkur.v, "new", "útskýrði fyrir okkur: þágufall, as IceBERT reads it");
  assert.deepEqual(by.okkur.judged, ["fall"]);
  assert.equal(by.þeirra.v, "old");
  assert.equal(by.hestur.v, "none", "a role is not something IceBERT tags");
  assert.equal(by.henni.v, "old");
  assert.equal(by.henni.withdrawn, true);
  const c = { was: { c: "nafnorð", m: "ÞFET" }, now: { c: "nafnorð", m: "ÞGFFT" } };
  assert.equal(verdict(c, "nveþ").v, "split", "the new case, the old number");
  assert.equal(verdict(c, "nveeg").v, "split", "the old number, a third case");
  assert.equal(verdict({ was: { c: "nafnorð", m: "ÞFET" }, now: { c: "nafnorð", m: "ÞGFET" } }, "nvee").v, "neither");
  assert.equal(verdict(c, "aa").v, "none", "an adverb has no case");
  assert.equal(verdict(c, null).v, "none");
});

test("the words where the two always disagree, and some of the time", () => {
  const g = disagreementGroups(sentencesOf(newData), (s) => alignTags(s.tok, tags.get(tagKey(s.tok))));
  assert.deepEqual(g.always.map((x) => [x.form, x.c, x.bad, x.n, x.allUnsure]), [
    ["þeirra", "fornafn", 2, 2, true],
    ["lok", "nafnorð", 1, 1, true],
  ]);
  assert.deepEqual(g.sometimes.map((x) => [x.form, x.bad, x.n, [...x.what.keys()]]), [
    ["fyrir", 1, 2, ["orðflokkur forsetning≠atviksorð"]],
  ]);
});

test("the report: every changed token annotated, and it says when the tags were recorded", () => {
  const r = report({ oldData, newData, tags, base: "OLD", model: "fixture", recorded: true });
  assert.deepEqual(r.counts, { new: 1, old: 2, neither: 0, split: 0, none: 1 });
  assert.match(r.text, /RECORDED TAGS, NOT A MODEL RUN/);
  assert.match(r.text, /okkur[^\n]*\n[^\n]*was: ÞFFT[^\n]*\n\s*→ IceBERT agrees with the new reading \(fp1fþ\): fall ÞGF/);
  assert.match(r.text, /→ IceBERT agrees with the reading that is now withdrawn \(fpveþ\)/);
  assert.match(r.text, /\(text saga-prufa\)/);
  assert.match(r.text, /ALWAYS DISAGREE: 2 words \(candidates for pipeline\/parse_overrides.py\)/);
  assert.match(r.text, /þeirra {2}\(fornafn\) {2}2 of 2 {2}\(ÓVÍST\) {3}kyn KK≠HK ×2/);
  assert.doesNotMatch(report({ oldData, newData, tags, base: "OLD", model: "m" }).text, /RECORDED/);
  assert.match(report({ oldData: newData, newData, tags, base: "X", model: "m" }).text, /none: the analyses are the same as at X/);
});

test("the Python tagger: word lists in, tags out, batch by batch (recorded tags, no model)",
  { skip: !HAVE_PYTHON && "no python3" }, () => {
    const cache = new Map([["Hún hló .", ["kept"]]]);
    const lists = sentencesOf(newData).map((s) => wordsOf(s.tok));
    const r = tagMissing(lists, cache, { python: "python3", batch: 3, recorded: path.join(FIX, "recorded.json"), quiet: true });
    assert.equal(r.tagged, 7, "the sentence already kept is not tagged again");
    assert.equal(r.got, 7);
    assert.equal(r.recorded, true);
    assert.match(r.model, /not a model run/);
    assert.deepEqual(cache.get("Ég veit að þú kemur í kvöld til mín ."), RECORDED["Ég veit að þú kemur í kvöld til mín ."]);
    assert.deepEqual(cache.get("Hún hló ."), ["kept"]);
    assert.deepEqual(tagMissing(lists, cache, { recorded: path.join(FIX, "recorded.json"), quiet: true }), { tagged: 0 });
  });

test("the old reading is read out of git, the new one out of the working folder",
  { skip: !HAVE_GIT && "no git here" }, async () => {
  const [was, now] = await Promise.all([readAt("HEAD"), readWorking()]);
  assert.ok(was.bank.length > 1000 && now.bank.length > 1000);
  assert.ok(was.texts.length > 5 && was.texts.every((x) => Array.isArray(x.s)));
});
