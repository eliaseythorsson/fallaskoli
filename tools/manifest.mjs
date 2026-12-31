/* The build's fingerprint file.
 *
 * The guard in pipeline/parse_guard.py rejects a parse that is *provably* wrong. This
 * tool addresses the other problem: a parse that is merely *different* from last
 * time. A newer Greynir changed two analyses in v5 and nothing noticed, because
 * all 87 tests passed in both cases — they test structure, not content.
 *
 * The manifest holds:
 *   - sha256 of the fixed inputs (frequency list, sentence bank, generating code)
 *   - sha256 of every derived file
 *   - the versions of every package the data is derived from
 *   - a fingerprint of the analysis of *each individual sentence*
 *   - counts that are meant to be stable
 *
 * If any of that changes, the build stops and says what changed, down to
 * individual tokens. It is not possible to rebuild the app with different
 * grammar without seeing it.
 *
 *   node tools/manifest.mjs --verify    (the default in scripts/build.sh)
 *   node tools/manifest.mjs --accept    (after a reviewed change)
 */

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const p = (...x) => path.join(root, ...x);
const MANIFEST = p("data", "manifest.json");

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const sha12 = (s) => sha(s).slice(0, 12);

/* Inputs: what the build *reads*. A change here is an intention. */
const INPUTS = [
  /* The Python half of the build is in pipeline/ and its two fixed
     sources in sources/. The names below are those paths, so a moved file is
     a changed key here once, and a changed file is a changed hash as before. */
  "sources/freq_raw.txt", "pipeline/sentences.py", "pipeline/noun_classes.py", "pipeline/definitions.py",
  "pipeline/vocab_filter.py", "pipeline/word_rarity.py", "pipeline/government.py", "pipeline/parse_guard.py", "pipeline/parse_overrides.py",
  "pipeline/build_freq.py", "pipeline/build_lexicon.py", "pipeline/build_sentences.py", "pipeline/build_bundle.py",
  /* The irregularity and cell scores written into the lexicon */
  "pipeline/irregularity.py",
  /* The hand-written exercise items and the build that resolves them in BÍN */
  "pipeline/exercises.py", "pipeline/build_exercises.py",
  /* #247: the checks of the newer lists, and what they ask ÍNO (its idioms, its compound splits) */
  "pipeline/exercises_more.py", "pipeline/ino_phrases.py",
  /* What an adjective is shown with, and which adjectives are not compared */
  "pipeline/adj_classes.py",
  /* The hand-written content left Python for content/*.tsv;
     pipeline/sentences.py and pipeline/exercises.py read it through pipeline/content_io.py */
  "pipeline/content_io.py",
  /* Issue 27: who did what to whom, read out of the parse and held against the
     key in content/setningafraedi/ (the items themselves are in exercises.js) */
  "pipeline/who_did.py",
  /* Issue #29: the clause check behind Sameina og skipta (EX.combine) */
  "pipeline/clause_shape.py",
  /* Issue #9: LÍNO-2, the academic word list, and its reader */
  "sources/lino2.csv", "pipeline/lino.py",
  /* Issue #137: written Icelandic, Icegrams counts of the same forms (tools/igc-forms.py) */
  "sources/igc_forms.tsv",
  /* Issue #240: ÍNO. pipeline/build_freq.py reads the XML's register labels;
     pipeline/build_bundle.py and pipeline/build_exercises.py read the definitions in
     data/ino.json. That file is committed, written by tools/ino.mjs by hand and
     never by scripts/build.sh, so to the build it is an input, not an artefact.
     tests/build/manifest-inputs.test.js holds the rule. */
  "sources/islensk_nutimamalsordabok_2026-02.xml", "data/ino.json",
  /* Kinds of clause and phrase, imported by pipeline/build_sentences.py */
  "pipeline/phrases.py",
  /* Issue #20: the words allowed into one frame each (content/setningar/lino-rammar.tsv) */
  "pipeline/frame_allow.py",
  /* Issue #36: the gaps in a story (content/textar/), read by pipeline/content_io.py */
  "pipeline/story_gaps.py",
  /* Issue #33: the other words a pronoun could point at (EX.textar … ref.same / ref.other) */
  "pipeline/pronoun_options.py",
  /* Issue #139: the two parts of each LÍNO-2 compound (data/word_parts.js) */
  "pipeline/build_word_parts.py",
  ...contentFiles(),
];

/** Every file under content/ that the build reads, sorted so the manifest's
    order does not depend on the file system. */
function contentFiles() {
  const out = [];
  const walk = (rel) => {
    for (const e of readdirSync(p(rel), { withFileTypes: true })) {
      const r = rel + "/" + e.name;
      if (e.isDirectory()) walk(r);
      /* .txt: the texts of content/textar/ (issue #30), one file per text */
      else if (e.name.endsWith(".tsv") || (rel === "content/textar" && e.name.endsWith(".txt"))) out.push(r);
    }
  };
  if (existsSync(p("content"))) walk("content");
  return out.sort();
}

/* Artefacts: what the build *writes*. A change here is a consequence. */
const ARTIFACTS = [
  "data/freq_lemmas.json", "data/lexicon.json", "data/sentences.json", "data/data_bundle.js",
  "data/exercises.js", "data/word_parts.js",
];

async function hashFile(rel) {
  const f = p(rel);
  if (!existsSync(f)) return null;
  return sha(await readFile(f));
}

/** A fingerprint of one sentence's analysis — the text plus every token with
    everything the program builds questions on. The format is deliberately
    readable, so that a difference is comprehensible when it arrives. */
export function sentenceFingerprint(s) {
  const toks = s.tok.map((t) => [
    t.w, t.m ?? "", t.c ?? "", t.r ?? "", t.k ?? "",
    (t.g || []).join("+"), (t.u || []).join("+"), t.pg ?? "", t.rj ? "rj" : "",
  ].join("|"));
  /* `al` (words allowed into this frame by name, issue #20) is part of what
     the sentence can become, so a pair added or removed shows as a changed
     sentence. A sentence without pairs keeps the fingerprint it had. */
  return sha12([s.t, s.lvl, s.slot ?? "", s.fixed ? 1 : 0, s.need ?? "",
    s.rk ?? "", ...toks, ...(s.al ? ["al:" + s.al.join("+")] : [])].join("\n"));
}

async function depVersions() {
  const out = {};
  const req = await readFile(p("requirements/build.txt"), "utf8");
  req.split("\n").forEach((l) => {
    const m = /^([a-z0-9_-]+)==(.+)$/i.exec(l.trim());
    if (m) out[m[1]] = m[2];
  });
  const pkg = JSON.parse(await readFile(p("package.json"), "utf8"));
  Object.assign(out, pkg.devDependencies, pkg.dependencies);
  return out;
}

export async function compute() {
  const inputs = {}, artifacts = {};
  for (const f of INPUTS) inputs[f] = await hashFile(f);
  for (const f of ARTIFACTS) artifacts[f] = await hashFile(f);

  const sents = JSON.parse(await readFile(p("data/sentences.json"), "utf8"));
  /* The bundle rather than data/lexicon.json: definitions and the corpus frequency
     score are attached on the way out by pipeline/build_bundle.py and never written back,
     so `definitions` counted from data/lexicon.json was always 0. */
  const lex = await (async () => {
    const js = await readFile(p("data/data_bundle.js"), "utf8");
    const a = js.indexOf("{"), b = js.lastIndexOf("};");
    return JSON.parse(js.slice(a, b + 1)).lex;
  })();

  const fingerprints = {};
  sents.forEach((s) => { fingerprints[s.t] = sentenceFingerprint(s); });

  let report = {};
  if (existsSync(p("data/parse_report.json")))
    report = JSON.parse(await readFile(p("data/parse_report.json"), "utf8"));

  return {
    version: JSON.parse(await readFile(p("package.json"), "utf8")).version,
    deps: await depVersions(),
    inputs,
    artifacts,
    counts: {
      words: lex.w.length,
      sentences: sents.length,
      uncertain_tokens: sents.reduce(
        (a, s) => a + s.tok.filter((t) => t.u && t.u.length).length, 0),
      rejected_tokens: sents.reduce(
        (a, s) => a + s.tok.filter((t) => t.rj).length, 0),
      clause_unsure: sents.filter((s) => s.ku).length,
      definitions: lex.w.filter((w) => w.d).length,
      /* Words rare enough to earn the rare-find badges. A build that quietly
         changes this has quietly changed how hard those badges are. */
      /* A word with no score (a LÍNO-2 word the subtitles never saw, #9) is
         no rare find (core/rarity.js isRareScore). */
      rare_words: lex.w.filter((w) => w.q != null && w.q < 12).length,
      /* Words that carry a LÍNO-2 rank (issue #9). */
      lino_words: lex.w.filter((w) => w.lino).length,
      guard: report.guard ?? null,
    },
    sentence_fingerprints: fingerprints,
  };
}

/* ---------- comparison -------------------------------------------------- */

function diffMaps(was, now, label, out) {
  const keys = [...new Set([...Object.keys(was || {}), ...Object.keys(now || {})])].sort();
  for (const k of keys) {
    const a = (was || {})[k], b = (now || {})[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (a === undefined) out.push(`  + ${label}: ${k} = ${fmt(b)} (new)`);
    else if (b === undefined) out.push(`  − ${label}: ${k} gone (was ${fmt(a)})`);
    else out.push(`  ~ ${label}: ${k}\n      was: ${fmt(a)}\n      now: ${fmt(b)}`);
  }
}

const fmt = (v) => (typeof v === "string" && /^[0-9a-f]{40,}$/.test(v) ? v.slice(0, 12) + "…"
  : typeof v === "object" ? JSON.stringify(v) : String(v));

export async function compare() {
  const now = await compute();
  if (!existsSync(MANIFEST)) return { first: true, now, problems: [] };
  const was = JSON.parse(await readFile(MANIFEST, "utf8"));

  const problems = [];
  diffMaps(was.deps, now.deps, "package", problems);
  diffMaps(was.inputs, now.inputs, "input", problems);
  diffMaps(was.artifacts, now.artifacts, "artefact", problems);
  diffMaps(was.counts, now.counts, "count", problems);

  /* Sentence analyses: which sentences changed. */
  const changed = [], added = [], removed = [];
  const A = was.sentence_fingerprints || {}, B = now.sentence_fingerprints || {};
  for (const t of Object.keys(B)) {
    if (!(t in A)) added.push(t);
    else if (A[t] !== B[t]) changed.push(t);
  }
  for (const t of Object.keys(A)) if (!(t in B)) removed.push(t);

  return { first: false, now, was, problems, changed, added, removed };
}

/** A token-by-token diff of a sentence that changed, so it is clear what the
    parser did differently. */
async function showSentence(text) {
  const sents = JSON.parse(await readFile(p("data/sentences.json"), "utf8"));
  const s = sents.find((x) => x.t === text);
  if (!s) return;
  console.log(`\n    ${text}`);
  s.tok.forEach((t, i) => {
    const bits = [t.m || "—", t.c || "", t.r || "", t.k || ""];
    if (t.g) bits.push("stýrir " + t.g.join("+"));
    if (t.u) bits.push("ÓVÍST " + t.u.join("+"));
    if (t.pg) bits.push("fs→" + t.pg);
    console.log(`      ${String(i).padStart(2)} ${t.w.padEnd(14)} ${bits.filter(Boolean).join(" · ")}`);
  });
  if (s.al) console.log(`      orð leyfð í eyðuna (content/setningar/lino-rammar.tsv): ${s.al.join(", ")}`);
}

/* ---------- CLI --------------------------------------------------------- */

const mode = process.argv.includes("--accept") ? "accept" : "verify";
const r = await compare();

if (mode === "accept" || r.first) {
  await writeFile(MANIFEST, JSON.stringify(r.now, null, 1) + "\n", "utf8");
  console.log(r.first
    ? `manifest created: data/manifest.json (${r.now.counts.sentences} sentences)`
    : "manifest updated: data/manifest.json");
  process.exit(0);
}

const drift = r.problems.length + r.changed.length + r.added.length + r.removed.length;
if (!drift) {
  console.log(`manifest agrees — ${r.now.counts.sentences} sentences, ` +
    `${r.now.counts.words} words, ${r.now.counts.uncertain_tokens} uncertain tokens`);
  process.exit(0);
}

console.log("\n" + "=".repeat(72));
console.log("THE BUILD PRODUCES DIFFERENT DATA THAN LAST TIME. The build stops.");
console.log("=".repeat(72));
if (r.problems.length) {
  console.log("\nChanges to inputs, packages or counts:");
  r.problems.forEach((x) => console.log(x));
}
if (r.changed.length) {
  console.log(`\nSentences that got a different analysis: ${r.changed.length}`);
  for (const t of r.changed.slice(0, 12)) await showSentence(t);
  if (r.changed.length > 12) console.log(`\n    … and ${r.changed.length - 12} more.`);
}
if (r.added.length) console.log(`\nNew sentences: ${r.added.length}`);
if (r.removed.length) {
  console.log(`\nSentences that have gone: ${r.removed.length}`);
  r.removed.slice(0, 10).forEach((t) => console.log("    − " + t));
}
console.log(`
This is not a failure — it is a notification. If the change is intended (you
edited the sentence bank, added words, or upgraded a package on purpose), read
the list above and accept it with:

    ./scripts/build.sh --accept

If the change is *not* intended, the parser has changed its mind. Pin the package
version in requirements/build.txt again, or record a decision in pipeline/parse_overrides.py. Do
not accept the manifest just to make this stop.

A second opinion on each changed token (optional, needs PyTorch; docs/BUILDING.md):

    node tools/icebert-pos.mjs
`);
process.exit(1);
