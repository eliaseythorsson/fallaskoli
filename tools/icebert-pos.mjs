#!/usr/bin/env node
/* IceBERT-PoS as a second opinion on the parse-diff (#140). Optional.
 *
 *   node tools/icebert-pos.mjs                    tag, then write the report
 *   node tools/icebert-pos.mjs --base origin/main  the old reading from another commit
 *   node tools/icebert-pos.mjs --no-tag           the report from the tags already kept
 *   (--batch 8 --threads 2: sentences per model call, CPU threads)
 *
 * When `./scripts/build.sh` stops at the manifest, the parse-diff lists the
 * sentences Greynir now reads differently, and the owner judges each change
 * alone. This tool tags every sentence of the bank (data/sentences.json) and
 * every sentence of the texts (data/exercises.js, EX.textar) with IceBERT-PoS
 * (Miðeind, a Hugging Face model run with PyTorch, by tools/icebert-tag.py),
 * and compares word class, case (fall), number (tala) and gender (kyn), token
 * by token, with the terminal Greynir chose. It writes
 * dist/icebert-pos/report.txt:
 *
 *   1. every token whose analysis differs from the one at --base (HEAD by
 *      default: the data before the build you are looking at), each with
 *      "IceBERT agrees with the new reading", "… with the old reading",
 *      "… with neither", or why it has no view;
 *   2. the tokens where IceBERT and Greynir always disagree, word by word:
 *      candidates for pipeline/parse_overrides.py;
 *   3. the tokens where they disagree some of the time.
 *
 * It decides nothing. It never writes data/, never accepts the manifest and is
 * not part of the build or of CI: a second reader is evidence for the owner,
 * and two taggers agreeing can both be wrong. IceBERT tags each word without a
 * parse tree, so where Greynir's reading rests on the verb's government it is
 * often IceBERT that is wrong.
 *
 * Needs a Python with PyTorch and transformers (requirements/icebert.txt says
 * how), named by FALLASKOLI_ICEBERT_PYTHON (python3 when it is not set), and
 * the model, about 500 MB, which transformers fetches from Hugging Face on the
 * first run. Tags are kept in dist/icebert-pos/tags.json, keyed by the words
 * of each sentence, so a second run tags only what is new. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const OUT_DIR = path.join(ROOT, "dist", "icebert-pos");
export const TAGGER = path.join(ROOT, "tools", "icebert-tag.py");
export const MODEL = "mideind/IceBERT-PoS";
/* The model's code runs with trust_remote_code, so it is pinned to one commit
   of the Hugging Face repository: a change there is not run until this moves. */
export const REVISION = "aa55a3111cecda1807ef7e576e6475bbcbc89259";

/* ---------- the two tag sets, as features ------------------------------- */

const CASE_IFD = { n: "NF", o: "ÞF", þ: "ÞGF", e: "EF" };
const NUM_IFD = { e: "ET", f: "FT" };
const GEN_IFD = { k: "KK", v: "KVK", h: "HK" };

/**
 * Word class, case, number and gender out of one IFD tag, the tag set of
 * MIM-GOLD that IceBERT-PoS writes with predict_ifd_labels_from_text
 * ("nheo", "fp1en", "sfg3en", "lkensf", "af", "pl" …). A feature the tag does
 * not carry is left out; "x" or "-" in a gender slot is no gender.
 * @param {string} tag
 * @returns {{ ordflokkur?: string, fall?: string, tala?: string, kyn?: string }}
 */
export function ifdFeatures(tag) {
  const t = String(tag || "");
  const f = {};
  const put = (gen, num, cas) => {
    if (GEN_IFD[gen]) f.kyn = GEN_IFD[gen];
    if (NUM_IFD[num]) f.tala = NUM_IFD[num];
    if (CASE_IFD[cas]) f.fall = CASE_IFD[cas];
  };
  switch (t[0]) {
    case "n": f.ordflokkur = "nafnorð"; put(t[1], t[2], t[3]); break;
    case "l": f.ordflokkur = "lýsingarorð"; put(t[1], t[2], t[3]); break;
    case "g": f.ordflokkur = "greinir"; put(t[1], t[2], t[3]); break;
    /* f + subtype + gender or person (1, 2) + number + case */
    case "f": f.ordflokkur = "fornafn"; put(t[2], t[3], t[4]); break;
    /* tf + gender + number + case; ta, tp, to (digits, per cent, other) carry nothing */
    case "t": f.ordflokkur = "töluorð"; if (t[1] === "f") put(t[2], t[3], t[4]); break;
    case "s":
      f.ordflokkur = "sagnorð";
      /* sf/sv/sb + voice + person + number + tense; sþ + voice + gender + number + case */
      if ("fvb".includes(t[1]) && t[1]) { if (NUM_IFD[t[4]]) f.tala = NUM_IFD[t[4]]; }
      else if (t[1] === "þ") put(t[3], t[4], t[5]);
      break;
    case "a": f.ordflokkur = t[1] === "f" ? "forsetning" : t[1] === "u" ? "upphrópun" : "atviksorð"; break;
    case "c": f.ordflokkur = t[1] === "n" ? "nafnháttarmerki" : "samtenging"; break;
    default: break;   /* p… punctuation, e foreign, x unanalysed, as abbreviations */
  }
  return f;
}

const CASES = "(NF|ÞF|ÞGF|EF)";
const NUMS = "(ET|FT)";

/**
 * The same features out of the token Greynir's analysis gave, as
 * data/sentences.json holds it: `c` (word class) and `m` (the BÍN mark,
 * pipeline/build_sentences.py mark_of). A noun's mark has no gender, so a noun
 * has none here; a verb has a number only when it is finite.
 * @param {{ c?: string|null, m?: string|null }} tok
 */
export function greynirFeatures(tok) {
  const f = {};
  if (!tok || !tok.c) return f;
  f.ordflokkur = tok.c;
  const m = tok.m || "";
  let x;
  if ((x = new RegExp(`^${CASES}${NUMS}(gr)?$`).exec(m))) { f.fall = x[1]; f.tala = x[2]; }
  else if ((x = new RegExp(`^(?:(KK|KVK|HK)-)?${CASES}${NUMS}$`).exec(m))) {
    if (x[1]) f.kyn = x[1];
    f.fall = x[2]; f.tala = x[3];
  } else if ((x = new RegExp(`^(?:FSB|FVB|MST|EVB|ESB)-(KK|KVK|HK)-${CASES}${NUMS}$`).exec(m))) {
    f.kyn = x[1]; f.fall = x[2]; f.tala = x[3];
  } else if ((x = /^(?:GM|MM)-(?:FH|VH|BH)-.*(ET|FT)$/.exec(m))) f.tala = x[1];
  return f;
}

export const FEATURES = ["ordflokkur", "fall", "tala", "kyn"];
/** How a feature is named in the report: as the parse-diff names it (ÓVÍST fall …). */
export const FEATURE_NAME = { ordflokkur: "orðflokkur", fall: "fall", tala: "tala", kyn: "kyn" };

/**
 * Where Greynir and IceBERT differ on one token: each feature both of them
 * give a value for, and the two values. Empty when they agree.
 * @param {object} tok  a token of data/sentences.json
 * @param {string} tag  IceBERT's IFD tag for it
 */
export function disagreement(tok, tag) {
  const g = greynirFeatures(tok), i = ifdFeatures(tag);
  const out = [];
  for (const k of FEATURES) {
    if (g[k] === undefined || i[k] === undefined) continue;
    if (g[k] !== i[k]) out.push({ feat: k, greynir: g[k], icebert: i[k], unsure: (tok.u || []).includes(FEATURE_NAME[k]) });
  }
  return out;
}

/* ---------- sentences and their words ----------------------------------- */

/**
 * Every sentence with an analysis: the bank and the sentences of the texts.
 * @param {{ bank: any[], texts: any[] }} data  data/sentences.json and EX.textar
 * @returns {{ key: string, src: string, t: string, tok: any[] }[]}
 */
export function sentencesOf({ bank, texts }) {
  const out = [];
  for (const s of bank || []) out.push({ key: "bank\u0000" + s.t, src: "bank", t: s.t, tok: s.tok });
  for (const x of texts || [])
    for (const s of x.s || []) if (s.tok) out.push({ key: `text\u0000${x.id}\u0000${s.t}`, src: "text " + x.id, t: s.t, tok: s.tok });
  return out;
}

/** The words given to IceBERT: Greynir's tokens, a token of two words ("í gær") split. */
export const wordsOf = (tok) => tok.flatMap((t) => String(t.w).split(/\s+/).filter(Boolean));

/** The cache key of a sentence's tags: its words. The model sees nothing else. */
export const tagKey = (tok) => wordsOf(tok).join(" ");

/**
 * IceBERT's tag for each of Greynir's tokens, or null for a token of two or
 * more words (it has two tags and no case of its own).
 * @param {any[]} tok
 * @param {string[]} tags  one per word of wordsOf(tok)
 */
export function alignTags(tok, tags) {
  if (!tags || tags.length !== wordsOf(tok).length) return null;
  let k = 0;
  return tok.map((t) => {
    const n = String(t.w).split(/\s+/).filter(Boolean).length;
    const mine = tags.slice(k, k + n);
    k += n;
    return n === 1 ? mine[0] : null;
  });
}

/* ---------- what changed since the old data ----------------------------- */

/* The fields of a token the manifest fingerprints (tools/manifest.mjs
   sentenceFingerprint), and the lemma. */
const FIELDS = ["c", "m", "l", "r", "k", "g", "u", "pg", "rj"];
const show = (v) => (v == null || v === false ? "—" : Array.isArray(v) ? v.join("+") : String(v));

/**
 * Tokens whose analysis differs between two versions of the data, sentence by
 * sentence (a sentence in only one of them is new or gone, not changed).
 * @returns {{ key, src, t, tok, retokenised?: boolean, changes: { i, was, now, fields: string[] }[] }[]}
 */
export function changedTokens(oldData, newData) {
  const was = new Map(sentencesOf(oldData).map((s) => [s.key, s]));
  const out = [];
  for (const s of sentencesOf(newData)) {
    const o = was.get(s.key);
    if (!o) continue;
    if (o.tok.length !== s.tok.length || o.tok.some((t, i) => t.w !== s.tok[i].w)) {
      out.push({ ...s, retokenised: true, changes: [] });
      continue;
    }
    const changes = [];
    s.tok.forEach((t, i) => {
      const fields = FIELDS.filter((f) => show(o.tok[i][f]) !== show(t[f]));
      if (fields.length) changes.push({ i, was: o.tok[i], now: t, fields });
    });
    if (changes.length) out.push({ ...s, changes });
  }
  return out;
}

/**
 * IceBERT's view of one changed token: "new" (it agrees with the new reading
 * on every feature that changed), "old", "neither", "split" (a mixture: new
 * on one feature, old or neither on another) or "none" (no feature that changed is one IceBERT
 * tags, or it has no tag here), with the features it was judged on.
 */
export function verdict(change, tag) {
  const a = greynirFeatures(change.was), b = greynirFeatures(change.now);
  const moved = FEATURES.filter((k) => a[k] !== b[k]);
  if (!moved.length) return { v: "none", why: "the change is not in word class, case, number or gender", moved };
  if (tag == null) return { v: "none", why: "IceBERT has no tag for this token", moved };
  const ice = ifdFeatures(tag);
  const judged = moved.filter((k) => ice[k] !== undefined);
  if (!judged.length) return { v: "none", why: `IceBERT reads it as ${tag}, which has no ${moved.map((k) => FEATURE_NAME[k]).join(" or ")}`, moved };
  const nNew = judged.filter((k) => ice[k] === b[k]).length;
  const nOld = judged.filter((k) => ice[k] === a[k]).length;
  const v = nNew === judged.length ? "new" : nOld === judged.length ? "old" : nNew + nOld === 0 ? "neither" : "split";
  /* The new reading has no analysis: the token was withdrawn (pipeline/parse_guard.py,
     pipeline/parse_overrides.py), and the question is whether IceBERT backs the old one. */
  return { v, moved, judged, ice, withdrawn: !change.now.c && !!change.was.c };
}

export const VERDICT_TEXT = {
  new: "IceBERT agrees with the new reading",
  old: "IceBERT agrees with the old reading",
  neither: "IceBERT disagrees with both readings",
  split: "IceBERT is split: it backs one reading on some features, not on all",
  none: "IceBERT has no view",
};
/* For a token whose analysis is withdrawn in the new data. */
const WITHDRAWN_TEXT = {
  old: "IceBERT agrees with the reading that is now withdrawn",
  neither: "IceBERT disagrees with the reading that is now withdrawn",
};
const words = (n) => `${n} ${n === 1 ? "word" : "words"}`;

/* ---------- across the whole bank --------------------------------------- */

/**
 * Every token Greynir analyses and IceBERT tags, grouped by its form (lower
 * case) and Greynir's word class: how often the two were compared, how often
 * they differed, and on what. A group that differs every time is a candidate
 * for pipeline/parse_overrides.py.
 * @param {{ t, src, tok }[]} sents
 * @param {(s) => (string|null)[] | null} tagsFor  IceBERT's tag per token
 */
export function disagreementGroups(sents, tagsFor) {
  const groups = new Map();
  for (const s of sents) {
    const tags = tagsFor(s);
    if (!tags) continue;
    s.tok.forEach((t, i) => {
      if (!t.c || tags[i] == null) return;
      const g = greynirFeatures(t);
      if (Object.keys(g).length === 0) return;
      const key = `${t.w.toLowerCase()}\u0000${t.c}`;
      if (!groups.has(key)) groups.set(key, { form: t.w.toLowerCase(), c: t.c, n: 0, bad: 0, what: new Map(), examples: [], allUnsure: true });
      const gr = groups.get(key);
      gr.n += 1;
      const d = disagreement(t, tags[i]);
      if (!d.length) return;
      gr.bad += 1;
      if (!d.every((x) => x.unsure)) gr.allUnsure = false;
      for (const x of d) {
        const w = `${FEATURE_NAME[x.feat]} ${x.greynir}≠${x.icebert}`;
        gr.what.set(w, (gr.what.get(w) || 0) + 1);
      }
      if (gr.examples.length < 3) gr.examples.push(`${s.t}  [${t.m || t.c} / ${tags[i]}]`);
    });
  }
  const all = [...groups.values()].filter((g) => g.bad);
  const order = (a, b) => b.bad - a.bad || b.n - a.n || a.form.localeCompare(b.form, "is");
  return {
    always: all.filter((g) => g.bad === g.n).sort(order),
    sometimes: all.filter((g) => g.bad < g.n).sort(order),
    compared: [...groups.values()].reduce((a, g) => a + g.n, 0),
    differing: all.reduce((a, g) => a + g.bad, 0),
  };
}

/* ---------- the report --------------------------------------------------- */

function tokenLine(t, i) {
  const bits = [t.m || "—", t.c || "no analysis", t.r || ""];
  if (t.u) bits.push("ÓVÍST " + t.u.join("+"));
  return `      ${String(i).padStart(2)} ${String(t.w).padEnd(14)} ${bits.filter(Boolean).join(" · ")}`;
}

/**
 * The report, as text. Deterministic for one set of data and tags.
 * @param {{ oldData, newData, tags: Map<string,string[]>|object, base: string, model: string, recorded?: boolean, sometimes?: number }} o
 */
export function report({ oldData, newData, tags, base, model, recorded = false, sometimes = 40 }) {
  const get = (k) => (tags instanceof Map ? tags.get(k) : tags[k]);
  const tagsFor = (s) => alignTags(s.tok, get(tagKey(s.tok)));
  const L = [];
  L.push("IceBERT-PoS as a second opinion on the parse-diff (tools/icebert-pos.mjs, #140)");
  L.push(`  old reading: data at ${base}    new reading: data in the working folder`);
  L.push(`  tagger: ${model}`);
  if (recorded) L.push("  !! RECORDED TAGS, NOT A MODEL RUN: these tags were read from a file (--recorded).");
  L.push("  This report decides nothing: read it beside the parse-diff. IceBERT tags each word");
  L.push("  without a parse tree; where Greynir's reading rests on government, IceBERT is often the one wrong.");

  const changed = changedTokens(oldData, newData);
  const counts = { new: 0, old: 0, neither: 0, split: 0, none: 0 };
  const body = [];
  let nTok = 0;
  for (const s of changed) {
    body.push("", `    ${s.t}${s.src === "bank" ? "" : `   (${s.src})`}`);
    if (s.retokenised) { body.push("      the words were split differently: no token-by-token comparison"); continue; }
    const tags = tagsFor(s);
    for (const c of s.changes) {
      nTok += 1;
      const v = verdict(c, tags ? tags[c.i] : null);
      counts[v.v] += 1;
      body.push(tokenLine(c.now, c.i));
      body.push(`         was: ${show(c.was.m)} · ${show(c.was.c)}${c.was.u ? " · ÓVÍST " + show(c.was.u) : ""}` +
        `   changed: ${c.fields.join(", ")}`);
      const tagText = tags && tags[c.i] != null ? ` (${tags[c.i]})` : "";
      const on = v.judged ? `: ${v.judged.map((k) => `${FEATURE_NAME[k]} ${v.ice[k]}`).join(", ")}` : v.why ? `: ${v.why}` : "";
      body.push(`         → ${(v.withdrawn && WITHDRAWN_TEXT[v.v]) || VERDICT_TEXT[v.v]}${tagText}${on}`);
    }
  }
  L.push("", `1. TOKENS WHOSE ANALYSIS CHANGED SINCE ${base}: ${nTok} in ${changed.length} sentences`);
  if (!changed.length) L.push("    none: the analyses are the same as at " + base);
  else L.push(`   ${counts.new} agree with the new reading · ${counts.old} with the old · ${counts.neither} with neither · ` +
    `${counts.split} split · ${counts.none} no view`);
  L.push(...body);

  const sents = sentencesOf(newData);
  const untagged = sents.filter((s) => !tagsFor(s)).length;
  const g = disagreementGroups(sents, tagsFor);
  L.push("", `2. WHERE ICEBERT AND GREYNIR ALWAYS DISAGREE: ${words(g.always.length)} (candidates for pipeline/parse_overrides.py)`);
  L.push(`   ${g.compared} tokens compared in ${sents.length - untagged} sentences; ${g.differing} differ.` +
    (untagged ? ` ${untagged} sentences have no tags yet.` : ""));
  L.push("   A word marked (ÓVÍST) differs only on a feature the parse guard already leaves unasked.");
  const groupLines = (gr) => {
    L.push("", `    ${gr.form}  (${gr.c})  ${gr.bad} of ${gr.n}${gr.allUnsure ? "  (ÓVÍST)" : ""}   ` +
      [...gr.what].map(([w, n]) => `${w}${n > 1 ? " ×" + n : ""}`).join(", "));
    for (const e of gr.examples) L.push("        " + e);
  };
  g.always.forEach(groupLines);
  L.push("", `3. WHERE THEY DISAGREE SOME OF THE TIME: ${words(g.sometimes.length)}` +
    (g.sometimes.length > sometimes ? ` (the ${sometimes} with most differences)` : ""));
  g.sometimes.slice(0, sometimes).forEach(groupLines);
  return { text: L.join("\n") + "\n", counts, changed, groups: g };
}

/* ---------- reading the data -------------------------------------------- */

async function importExercises(file) {
  const { EX } = await import(pathToFileURL(file).href + "?t=" + Date.now());
  return EX.textar || [];
}

/** The data in the working folder. */
export async function readWorking(root = ROOT) {
  return {
    bank: JSON.parse(fs.readFileSync(path.join(root, "data", "sentences.json"), "utf8")),
    texts: await importExercises(path.join(root, "data", "exercises.js")),
  };
}

/** The data as it was at a commit (`git show`). */
export async function readAt(ref, root = ROOT) {
  const show_ = (f) => execFileSync("git", ["show", `${ref}:${f}`], { cwd: root, maxBuffer: 1 << 28, encoding: "utf8" });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "icebert-pos-"));
  try {
    const ex = path.join(tmp, "exercises.mjs");
    fs.writeFileSync(ex, show_("data/exercises.js"));
    return { bank: JSON.parse(show_("data/sentences.json")), texts: await importExercises(ex) };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/* ---------- tagging ------------------------------------------------------ */

export const PYTHON = process.env.FALLASKOLI_ICEBERT_PYTHON || "python3";

/**
 * Tag the word lists IceBERT has not seen yet, through tools/icebert-tag.py,
 * and add them to `cache` (key → tags). `recorded` names a file of recorded
 * tags that stands in for the model (for the tests).
 */
export function tagMissing(wordLists, cache, { python = PYTHON, batch = 8, threads = 2, recorded = null, quiet = false } = {}) {
  const todo = [...new Set(wordLists.map((w) => w.join(" ")))].filter((k) => !cache.has(k));
  if (!todo.length) return { tagged: 0 };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "icebert-pos-"));
  try {
    const inFile = path.join(tmp, "in.json"), outFile = path.join(tmp, "out.json");
    fs.writeFileSync(inFile, JSON.stringify({ sentences: todo.map((k) => k.split(" ")) }));
    const args = [TAGGER, "--in", inFile, "--out", outFile, "--model", MODEL, "--revision", REVISION,
      "--batch", String(batch), "--threads", String(threads)];
    if (recorded) args.push("--recorded", recorded);
    const r = spawnSync(python, args, { stdio: ["ignore", quiet ? "ignore" : "inherit", quiet ? "pipe" : "inherit"], encoding: "utf8" });
    if (r.error || r.status !== 0) {
      const e = new Error(`tools/icebert-tag.py stopped (${r.error ? r.error.message : "exit " + r.status})` +
        (quiet && r.stderr ? "\n" + r.stderr : ""));
      e.code = r.status === 3 ? "NO_TORCH" : "TAGGER";
      throw e;
    }
    const out = JSON.parse(fs.readFileSync(outFile, "utf8"));
    let got = 0;
    todo.forEach((k, i) => { if (out.tags[i]) { cache.set(k, out.tags[i]); got += 1; } });
    return { tagged: todo.length, got, model: out.model, versions: out.versions, recorded: !!out.recorded };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/* ---------- command line ------------------------------------------------- */

function arg(argv, name, dflt) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt;
}

async function main(argv) {
  const base = arg(argv, "--base", "HEAD");
  const recorded = arg(argv, "--recorded", null);
  const cacheFile = path.join(OUT_DIR, recorded ? "tags-recorded.json" : "tags.json");
  const newData = await readWorking();
  let oldData;
  try { oldData = await readAt(base); }
  catch (e) { console.error(`Could not read data/ at ${base}: ${e.message.split("\n")[0]}`); return 1; }

  let kept = { model: `${MODEL}@${REVISION.slice(0, 7)}`, tags: {} };
  if (fs.existsSync(cacheFile)) kept = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
  const cache = new Map(Object.entries(kept.tags));
  if (!argv.includes("--no-tag")) {
    const lists = sentencesOf(newData).map((s) => wordsOf(s.tok));
    try {
      const r = tagMissing(lists, cache, {
        batch: Number(arg(argv, "--batch", 8)), threads: Number(arg(argv, "--threads", 2)), recorded,
      });
      if (r.tagged) {
        kept = { model: r.model || kept.model, versions: r.versions, recorded: r.recorded, tags: Object.fromEntries(cache) };
        fs.mkdirSync(OUT_DIR, { recursive: true });
        fs.writeFileSync(cacheFile, JSON.stringify(kept));
        console.log(`tagged ${r.got} of ${r.tagged} sentences`);
      }
    } catch (e) {
      console.error(e.message);
      if (e.code === "NO_TORCH") console.error("Install the tagger's Python first: requirements/icebert.txt says how.");
      return 2;
    }
  }
  const r = report({ oldData, newData, tags: cache, base, model: kept.model, recorded: !!kept.recorded });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, "report.txt");
  fs.writeFileSync(file, r.text);
  const c = r.counts;
  console.log(`changed tokens: ${c.new} IceBERT agrees with the new reading, ${c.old} with the old, ` +
    `${c.neither} with neither, ${c.split} split, ${c.none} no view`);
  console.log(`always disagree: ${words(r.groups.always.length)}; sometimes: ${words(r.groups.sometimes.length)}`);
  console.log("wrote " + path.relative(process.cwd(), file));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e); process.exit(2); });
