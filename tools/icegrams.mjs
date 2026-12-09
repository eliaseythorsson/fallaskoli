#!/usr/bin/env node
/* Icegrams as a free second opinion (issue #136). Not part of the build.
 *
 *   node tools/icegrams.mjs                 record the counts the review page reads
 *                                           -> tests/fixtures/icegrams-counts.tsv
 *   node tools/icegrams.mjs --check         compare with that file; print what moved, exit 1
 *   node tools/icegrams.mjs count "mig langar" "mér langar"   counts, one n-gram an argument
 *   node tools/icegrams.mjs next aðferð     the commonest words after one word
 *
 * Icegrams (Miðeind, MIT) holds word, bigram and trigram counts from
 * Risamálheild, written Icelandic: offline and deterministic for one version
 * of its data. It is already in the server's Python (requirements/writing.txt,
 * for GreynirCorrect), and nothing else here calls it. This is the ONE helper
 * that does:
 *   - asks it (tools/icegrams.py, in the Python named by
 *     FALLASKOLI_ICEGRAMS_PYTHON, else FALLASKOLI_WRITING_PYTHON, else python3),
 *     or reads a recording of what it said: `Counts`;
 *   - puts a word in its context: the n-grams around a word in a sentence
 *     (`exact`: the word with its neighbours on both sides; `governor`: the
 *     word with the one before it, the verb or preposition it stands under);
 *   - says what a count means (`level`);
 *   - finds the review page's flags (`reviewChecks`): wrong options that are
 *     well attested where they would stand, nonsense sentences that are not
 *     nonsense to the corpus, verbs whose case the corpus prefers otherwise,
 *     Villuveiðar items whose error the corpus prefers or whose "líka rétt"
 *     it never saw, and LÍNO-2 pairs it never saw.
 * The LÍNO-2 passes use it too (tools/lino-frames: check.mjs --icegrams for
 * the attestation of each pair, fillin.mjs --icegrams for the seeds).
 *
 * A count is evidence, never a verdict: a flag is a note for a reader, and
 * nothing here changes content/. Counts are of word FORMS as written
 * (case-sensitive), so a word at the start of a sentence is counted both as
 * written and with a small first letter.
 *
 * CI needs no Icegrams: tests/tools/icegrams.test.js reads the recording, and
 * its one live test is skipped where Icegrams is not installed. */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const RECORDING = path.join(ROOT, "tests", "fixtures", "icegrams-counts.tsv");
const SCRIPT = path.join(ROOT, "tools", "icegrams.py");

/* ---------- what a count means -------------------------------------------- */

/* At or above this many, an n-gram is "well attested". Risamálheild is large
   (Icegrams holds about 14M trigrams), so a count under 20 is a handful of
   texts, possibly one author's habit or a typo; 20 is where several texts
   agree. *drekka mjólk* is 255, *mér langar* 209 against *mig langar* 26,915. */
export const WELL = 20;

/** "óþekkt" (not counted), "aldrei" (0), "sjaldgæft" (1 to WELL-1), "algengt". */
export function level(n) {
  if (n === undefined || n === null) return "óþekkt";
  if (n === 0) return "aldrei";
  return n < WELL ? "sjaldgæft" : "algengt";
}

/* ---------- words and their context --------------------------------------- */

/** A sentence as Icegrams counts it: words and each punctuation mark on its
    own. The gap of a question, ___, is one token. */
export function tokens(text) {
  return String(text).match(/_{2,}|[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}_]/gu) || [];
}

const lowerFirst = (w) => w.charAt(0).toLowerCase() + w.slice(1);

/** One n-gram to count: its words, and whether its first word starts the
    sentence (then the count is the sum of it as written and lower-cased). */
const gram = (toks, from, to) => ({ w: toks.slice(from, to), start: from === 0 });

/**
 * The n-grams that put toks[a..b) in its context.
 *   exact     the words with what stands before and after them: for one
 *             word the trigrams (two before, word) and (before, word,
 *             after), so that the verb or preposition and the word before
 *             it are both seen with it; for more words, (before, first,
 *             second) and (last but one, last, after), so that each
 *             boundary is seen. At an edge of the sentence the side that
 *             is missing is left out.
 *   governor  the first word with the one before it (verb + noun,
 *             preposition + noun), or with the one after when it starts
 *             the sentence.
 * The word's score is the SMALLEST count among them: each must be seen.
 */
export function contextGrams(toks, a, b, mode = "exact") {
  if (b - a < 1) return [];
  if (mode === "governor") return a > 0 ? [gram(toks, a - 1, a + 1)] : b < toks.length ? [gram(toks, a, a + 2)] : [gram(toks, a, b)];
  const out = [], one = b - a === 1;
  if (a > 0) out.push(gram(toks, one ? Math.max(0, a - 2) : a - 1, one ? a + 1 : a + 2));
  if (b < toks.length) out.push(gram(toks, one ? Math.max(0, a - 1) : b - 2, b + 1));
  if (!out.length) out.push(gram(toks, a, Math.min(b, a + 3)));
  return out;
}

/** The text of the n-grams that are counted for one gram (one or two). */
export function variants(g) {
  const k = g.w.join(" ");
  if (!g.start) return [k];
  const low = [lowerFirst(g.w[0]), ...g.w.slice(1)].join(" ");
  return low === k ? [k] : [k, low];
}

/** `form` (one or more words) put in the gap of `sentence` (with ___):
    { toks, a, b }, or null when the sentence has no gap. A form at the
    start gets a capital, as the pupil sees it. */
export function inGap(sentence, form) {
  const toks = tokens(sentence);
  const at = toks.findIndex((t) => /^_{2,}$/.test(t));
  if (at < 0) return null;
  let f = tokens(form);
  if (at === 0 && f.length) f = [f[0].charAt(0).toUpperCase() + f[0].slice(1), ...f.slice(1)];
  return { toks: [...toks.slice(0, at), ...f, ...toks.slice(at + 1)], a: at, b: at + f.length };
}

/** Where the words of `form` stand in `toks` (the first time), or -1. */
export function findWords(toks, form, from = 0) {
  const f = tokens(form).map((w) => w.toLowerCase());
  if (!f.length) return -1;
  for (let i = from; i + f.length <= toks.length; i++) {
    if (f.every((w, k) => toks[i + k].toLowerCase() === w)) return i;
  }
  return -1;
}

/* ---------- the counts: asked or recorded ------------------------------------ */

/** What Icegrams said: n-gram counts and successor lists. `freq` and `next`
    give undefined for anything not asked (or not in the recording). */
export class Counts {
  constructor({ freq = new Map(), succ = new Map(), versions = null } = {}) {
    this.f = freq; this.s = succ; this.versions = versions;
  }
  freq(text) { return this.f.get(text); }
  next(text) { return this.s.get(text); }
  /** One gram's count: the sum over its variants; undefined if one is unknown. */
  gram(g) {
    let n = 0;
    for (const v of variants(g)) { const c = this.f.get(v); if (c === undefined) return undefined; n += c; }
    return n;
  }
  /** A window: one gram, or several whose counts are added (a verb's forms). */
  window(w) {
    if (!Array.isArray(w)) return this.gram(w);
    let n = 0;
    for (const g of w) { const c = this.gram(g); if (c === undefined) return undefined; n += c; }
    return n;
  }
  /** A word in its context: the smallest count of its windows, and each of them.
      -> { n (undefined if any is not counted), grams: [{ text, n }] } */
  score(grams) {
    const each = grams.map((g) => ({ text: windowText(g), n: this.window(g) }));
    const n = each.some((x) => x.n === undefined) ? undefined : each.length ? Math.min(...each.map((x) => x.n)) : undefined;
    return { n, grams: each };
  }
}

/** How a window is named in a note: its words, or for a verb's forms the
    infinitive's ("útskýra hugtakið", all forms). */
const windowText = (w) => (Array.isArray(w) ? `${w.lemma || w[0]?.w[0]} ${w[0]?.w.slice(1).join(" ")} (allar myndir sagnarinnar)` : w.w.join(" "));

/** Every n-gram text the windows need counted, once each. */
export const gramTexts = (grams) => [...new Set(grams.flat().flatMap(variants))];

/**
 * The governing context of a noun put in a frame of the sentence bank: the
 * word right before the slot with the noun's form (verb + noun, preposition
 * + noun), or the word after it when the slot starts the sentence. A verb is
 * counted in all its forms (the window is their sum), so *útskýrði hugtakið*,
 * which Risamálheild happens not to have, counts *útskýra/útskýrir/…
 * hugtakið* too.
 *   s     the frame (data_bundle.js `sent`, with `tok` and `slot`)
 *   form  the noun's form in the slot
 *   lex   { w, orders } of the data bundle, for the verb's forms
 * -> one window (contextGrams' shape), or null.
 */
export function governorWindow(s, form, lex) {
  if (!s || s.slot == null || !form) return null;
  const words = (t) => tokens(t.w);
  const f = tokens(form);
  const prev = s.slot > 0 ? s.tok[s.slot - 1] : null;
  if (prev && !/^[\p{L}\p{N}]/u.test(prev.w)) return null;            // a comma or a quote: no governor
  if (!prev) {
    const next = s.tok[s.slot + 1];
    return next ? { w: [...f, ...words(next)].slice(0, 3), start: true } : null;
  }
  const before = words(prev).slice(-1);
  const g = { w: [...before, ...f].slice(0, 3), start: s.slot === 1 && words(prev).length === 1 };
  if (prev.x !== "so" || !prev.l) return g;
  const w = (lex.w || []).find((x) => x.o === prev.l && x.c === "so");
  if (!w) return g;
  const alts = verbForms(w, lex.orders?.so || []).map((vf) => ({ w: [vf, ...f].slice(0, 3), start: false }));
  alts.lemma = prev.l;
  return alts;
}

/** The Python that has Icegrams. */
export const icegramsPython = (env = process.env) =>
  env.FALLASKOLI_ICEGRAMS_PYTHON || env.FALLASKOLI_WRITING_PYTHON || "python3";

/**
 * Ask Icegrams, in one run of tools/icegrams.py.
 *   freq  n-gram texts ("mig langar"), 1 to 3 words each
 *   succ  [[n, text], …]: the n commonest words after `text`
 * -> Counts with exactly those, and the versions it was made with.
 * Throws, saying how to install it, where Icegrams is not installed.
 */
export function ask({ freq = [], succ = [] }, { python = icegramsPython(), counts = new Counts() } = {}) {
  const fq = [...new Set(freq)].filter((t) => !counts.f.has(t));
  const sq = succ.filter(([, t]) => !counts.s.has(t));
  if (!fq.length && !sq.length) return counts;
  const r = spawnSync(python, ["-I", SCRIPT], {
    input: JSON.stringify({ freq: fq.map((t) => t.split(" ")), succ: sq.map(([n, t]) => [n, ...t.split(" ")]) }),
    encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
  });
  if (r.error || r.status !== 0) {
    throw new Error(`${python} tools/icegrams.py failed: ${r.error?.message || r.stderr.trim()}\n`
      + "Icegrams is in requirements/writing.txt: install that into a Python of its own and name it in "
      + "FALLASKOLI_ICEGRAMS_PYTHON or FALLASKOLI_WRITING_PYTHON (requirements/writing.txt says how).");
  }
  const out = JSON.parse(r.stdout);
  fq.forEach((t, i) => counts.f.set(t, out.freq[i]));
  sq.forEach(([, t], i) => counts.s.set(t, out.succ[i].map(([w]) => w)));
  counts.versions = out.versions;
  return counts;
}

/* ---------- the recording ----------------------------------------------------- */

/** The recording as text: a header, then `f <TAB> n-gram <TAB> count` and
    `s <TAB> word <TAB> next words`, sorted, so a change reads as a diff. */
export function recordingText(counts, what = ["the review page's flags (#136)", "tools/icegrams.mjs", "tests/tools/icegrams.test.js reads it."]) {
  const v = counts.versions ? Object.entries(counts.versions).map(([k, x]) => `${k} ${x}`).join(", ") : "unknown";
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [
    `# Icegrams counts for ${what[0]}.`,
    `# Written by ${what[1]}; do not edit. ${what[2]}`,
    `# ${v}`,
    ...[...counts.f].sort(([a], [b]) => cmp(a, b)).map(([t, n]) => `f\t${t}\t${n}`),
    ...[...counts.s].sort(([a], [b]) => cmp(a, b)).map(([t, ws]) => `s\t${t}\t${ws.join(" ")}`),
    "",
  ].join("\n");
}

/** A recording (recordingText) read back as Counts. */
export function readRecording(text) {
  const c = new Counts();
  for (const line of String(text).split("\n")) {
    const vm = /^# (icegrams .*)$/.exec(line);
    if (vm) { c.versions = Object.fromEntries(vm[1].split(", ").map((x) => x.split(" "))); continue; }
    const [k, t, v] = line.split("\t");
    if (k === "f") c.f.set(t, Number(v));
    else if (k === "s") c.s.set(t, v ? v.split(" ") : []);
  }
  return c;
}

/** The recording on disk, or empty Counts where there is none. */
export function loadRecording(file = RECORDING) {
  return fs.existsSync(file) ? readRecording(fs.readFileSync(file, "utf8")) : new Counts();
}

/* ---------- the seeds for the fill-in (#23) --------------------------------------- */

/* a successor that is a word: not punctuation, not a placeholder ([ORDINAL]) */
const WORD = /^\p{L}+(?:-\p{L}+)*$/u;

/* The fill-in (#23) gives Fable a word's commonest contexts as ideas for a
   natural sentence: the words that most often follow its two commonest
   forms, six in all. A recall gap needs the word in a sentence that only it
   fits; these say where it usually stands. */
export const SEED_FORMS = 2, SEED_NEXT = 10, SEEDS = 6;

/** A word's distinct forms, as BÍN gives them (lexicon `forms`: mark -> [form]). */
export const formsOf = (w) => [...new Set([w.o, ...Object.values(w.forms || {}).flat()].filter(Boolean))];

/** Its commonest forms, by count (ties by the order given). */
export function topForms(counts, forms, k = SEED_FORMS) {
  return forms.map((f, i) => ({ f, i, n: counts.freq(f) ?? 0 })).filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i).slice(0, k).map((x) => x.f);
}

/** The seeds: "aðferð við", "aðferðir til", … (punctuation, placeholders
    and the form itself left out), taken in turn from each form's list. */
export function wordSeeds(counts, forms, max = SEEDS) {
  const lists = topForms(counts, forms).map((f) => (counts.next(f) || []).filter((w) => WORD.test(w) && w !== f).map((w) => `${f} ${w}`));
  const out = [];
  for (let i = 0; out.length < max && lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length && out.length < max) out.push(l[i]);
  }
  return out;
}

/** Seeds for many words, asking Icegrams (or the recording) twice at most:
    the forms' counts, then the commonest forms' successors.
    words: [{ forms }] -> [[seed]] in the same order. */
export function seedsFor(words, { counts = null, python } = {}) {
  const live = !counts;
  let c = counts || new Counts();
  if (live) c = ask({ freq: words.flatMap((w) => w.forms) }, { python, counts: c });
  const tops = words.map((w) => topForms(c, w.forms));
  if (live) c = ask({ succ: tops.flat().map((f) => [SEED_NEXT, f]) }, { python, counts: c });
  return { seeds: words.map((w) => wordSeeds(c, w.forms)), counts: c };
}

/* ---------- the review page's flags --------------------------------------------- */

/* Personal pronouns that are one case only, for the verbs' government:
   *hjálpaði mér / mig / mín*. */
export const PRONOUNS = { "ÞF": ["mig", "þig", "hana"], "ÞGF": ["mér", "þér", "honum", "henni"], "EF": ["mín", "þín", "hennar"] };
const CASE_NAME = { "NF": "nefnifall", "ÞF": "þolfall", "ÞGF": "þágufall", "EF": "eignarfall" };

/* A wrong option is flagged when it is well attested where it would stand
   (its smallest window at least WELL) AND the corpus prefers it to the right
   answer in every window: on the left as well as on the right. A common
   wrong option beside a commoner right one is a fair distractor. */

const fmt = (n) => (n === undefined ? "?" : n.toLocaleString("de-DE"));
const gramList = (s) => s.grams.map((g) => `*${g.text}* ${fmt(g.n)}`).join(", ");

/** The verb's forms the government counts: infinitive, and indicative
    present and past in the active voice (the data bundle's order). */
export function verbForms(w, order) {
  const cells = String(w.f).split(";");
  const out = new Set([w.o]);
  order.forEach((m, k) => { if (/^GM-FH-(NT|ÞT)-/.test(m)) for (const f of String(cells[k] || "").split("|")) if (f) out.add(f); });
  return [...out];
}

/**
 * Everything the review page asks Icegrams, as checks: each has `grams` (to
 * count) and `judge(counts)` -> a flag or null. A flag is
 *   { kind, title, body, where }
 * and `where` says which items of the page it is about: { text } (the
 * item's text, the gap and [brackets] as written in content/), or
 * { files, field: [column, value] }.
 *
 *   EX     data/exercises.js EX
 *   lex    { w (the data bundle's words), orders }
 *   pairs  the LÍNO-2 pairs as the page shows them: [{ text, form }]
 */
export function reviewChecks(EX, lex, pairs = []) {
  const checks = [];
  /* ---- distractors: a wrong option well attested in that exact place ---- */
  const choice = (list, file, formOf) => {
    /* one check a sentence: a frame with several right words (samhengi-rammar)
       is one sentence, and a wrong option is judged against the best of them */
    const bySentence = new Map();
    for (const x of list || []) {
      const e = bySentence.get(x.t) || { t: x.t, right: new Set(), wrong: new Set() };
      e.right.add(formOf(x.a));
      for (const o of x.w || []) e.wrong.add(formOf(o));
      bySentence.set(x.t, e);
    }
    for (const e of bySentence.values()) {
      const grams = (f) => { const g = inGap(e.t, f); return g ? contextGrams(g.toks, g.a, g.b) : []; };
      const rights = [...e.right].map((f) => ({ f, g: grams(f) })).filter((x) => x.g.length);
      const wrongs = [...e.wrong].filter((f) => !e.right.has(f)).map((f) => ({ f, g: grams(f) })).filter((x) => x.g.length);
      /* a gap that starts the sentence has only what follows it, which says
         little about a connective (*En ég …*, *Þegar ég …*): not judged */
      if (!rights.length || /^_{2,}/.test(e.t.trim())) continue;
      checks.push({
        grams: [...rights, ...wrongs].flatMap((x) => x.g),
        judge(c) {
          const r = rights.map((x) => ({ ...x, s: c.score(x.g) }));
          if (r.some((x) => x.s.n === undefined)) return null;
          const top = r.reduce((m, x) => (x.s.n > m.s.n ? x : m), r[0]);
          const bad = wrongs.map((w) => ({ ...w, s: c.score(w.g) }))
            .filter((w) => w.s.n !== undefined && w.s.n >= WELL
              && w.s.grams.every((g, i) => g.n >= (top.s.grams[i]?.n ?? 0)));
          /* where the corpus never saw the right answer either, it knows nothing of this place */
          if (!top.s.n) return null;
          if (!bad.length) return null;
          return { kind: "distractor", where: { text: e.t, file },
            title: `Icegrams: rangur kostur sem er algengur á þessum stað (${bad.map((w) => w.f).join(", ")})`,
            body: "Rangi kosturinn kemur oft fyrir í rituðu máli einmitt þar sem hann stæði, svo að hann gæti líka verið réttur. "
              + "Lestu setninguna með honum.\n\n"
              + bad.map((w) => `✗ „${e.t.replace(/_{2,}/, `**${w.f}**`)}“ — ${gramList(w.s)}`).join("\n\n")
              + `\n\n✓ **${top.f}** (${r.length > 1 ? "algengasta rétta svarið" : "rétta svarið"}): ${gramList(top.s)}` };
        },
      });
    }
  };
  choice(EX.wordInContext, "content/ordafordi/samhengi", (o) => o.f);
  choice(EX.conjunction, "content/obeygjanleg/samtengingar", (o) => o);
  choice(EX.connective, "content/obeygjanleg/tengiord", (o) => o);

  /* ---- or_merking: the nonsense sentences should score near zero ---- */
  const byKey = new Map((lex.w || []).map((w) => [`${w.o}|${w.c}`, w]));
  for (const x of EX.meaningChoice || []) {
    const w = byKey.get(`${x.o}|${x.c}`);
    const forms = new Set([x.o, ...String(w?.f || "").split(/[;|]/).filter(Boolean)].map((f) => f.toLowerCase()));
    const each = (x.w || []).map((s) => {
      const toks = tokens(s);
      const at = toks.findIndex((t) => forms.has(t.toLowerCase()));
      return { s, g: at < 0 ? [] : contextGrams(toks, at, at + 1) };
    }).filter((e) => e.g.length);
    checks.push({
      grams: each.flatMap((e) => e.g),
      judge(c) {
        const bad = each.map((e) => ({ ...e, sc: c.score(e.g) })).filter((e) => e.sc.n !== undefined && e.sc.n >= WELL);
        if (!bad.length) return null;
        return { kind: "nonsense", where: { text: x.r, file: "content/ordafordi/merking" },
          title: "Icegrams: „vitlaus“ setning sem er algeng í rituðu máli",
          body: "Röngu setningarnar eiga að vera merkingarleysa, en orðið stendur hér í samhengi sem kemur oft fyrir. "
            + "Athugaðu hvort setningin gæti verið rétt.\n\n"
            + bad.map((e) => `„${e.s}“: ${gramList(e.sc)}`).join("\n\n") };
      },
    });
  }

  /* ---- government: the table's case against the corpus's ---- */
  const verbs = new Map();
  for (const x of EX.verbCase || []) if (!verbs.has(x.verb)) verbs.set(x.verb, x.case);
  const soOrder = lex.orders?.so || [];
  for (const [verb, kase] of verbs) {
    const w = byKey.get(`${verb}|so`);
    const forms = w ? verbForms(w, soOrder) : [verb];
    const per = Object.fromEntries(Object.entries(PRONOUNS).map(([k, ps]) =>
      [k, forms.flatMap((f) => ps.map((p) => ({ w: [f, p], start: false })))]));
    checks.push({
      grams: Object.values(per).flat(),
      judge(c) {
        const sum = {};
        for (const [k, gs] of Object.entries(per)) {
          const ns = gs.map((g) => c.gram(g));
          if (ns.some((n) => n === undefined)) return null;
          sum[k] = ns.reduce((a, b) => a + b, 0);
        }
        const best = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0];
        if (best === kase || sum[best] < WELL || sum[best] <= (sum[kase] || 0)) return null;
        return { kind: "government", where: { files: ["content/fallstjorn/sagnir.tsv", "content/fallstjorn/sagnir-rammar.tsv"], field: ["sögn", verb] },
          title: `Icegrams: sögnin *${verb}* er oftar með ${CASE_NAME[best]}i en ${CASE_NAME[kase] || kase}i`,
          body: `Taflan segir að *${verb}* stýri ${CASE_NAME[kase] || kase}i, en í rituðu máli stendur sögnin oftar með `
            + `persónufornafni í ${CASE_NAME[best]}i (${Object.entries(sum).map(([k, n]) => `${CASE_NAME[k]} ${fmt(n)}`).join(", ")}; `
            + `myndir sagnarinnar með ${Object.values(PRONOUNS).map((ps) => ps.join("/")).join(", ")}). `
            + "Þetta er athugasemd, ekki leiðrétting: önnur merking sagnarinnar getur skýrt muninn." };
      },
    });
  }

  /* ---- Villuveiðar: the error against the right word, and "líka rétt" ---- */
  for (const h of EX.hunt || []) {
    const toks = h.toks.flatMap((t) => tokens(t));
    const a = h.toks.slice(0, h.i).flatMap((t) => tokens(t)).length;
    const b = a + tokens(h.toks[h.i]).length;
    const swap = (form) => {
      const f = tokens(form);
      const tt = [...toks.slice(0, a), ...f, ...toks.slice(b)];
      return contextGrams(tt, a, a + f.length);
    };
    const right = contextGrams(toks, a, b);
    const wrongForm = String(h.w).replace(/^\*/, "");
    const wrong = swap(wrongForm);
    const also = (h.a || []).slice(1).map((f) => ({ f, g: swap(f) }));
    const shown = h.t.replace(new RegExp(`(^|[^\\p{L}])(${h.toks[h.i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=[^\\p{L}]|$)`, "u"), "$1[$2]");
    checks.push({
      grams: [...right, ...wrong, ...also.flatMap((x) => x.g)],
      judge(c) {
        const r = c.score(right), wr = c.score(wrong);
        const lines = [];
        if (r.n !== undefined && wr.n !== undefined && wr.n >= WELL && wr.n > r.n) {
          lines.push(`Villan, **${wrongForm}**, er algengari en rétta orðið á þessum stað: ${gramList(wr)}; `
            + `**${h.toks[h.i]}**: ${gramList(r)}. Er „villan“ kannski líka rétt?`);
        }
        for (const x of also) {
          const s = c.score(x.g);
          if (s.n === 0 && r.n !== undefined && r.n >= WELL) lines.push(`„Líka rétt“, **${x.f}**, kemur aldrei fyrir á þessum stað: ${gramList(s)}.`);
        }
        if (!lines.length) return null;
        return { kind: "hunt", where: { text: shown, file: "content/villuveidar" },
          title: "Icegrams: villan og rétta orðið í rituðu máli",
          body: lines.join("\n\n") + "\n\nÞetta er athugasemd, ekki leiðrétting." };
      },
    });
  }

  /* ---- the LÍNO-2 pairs: the noun under its verb or preposition ---- */
  const sent = new Map((lex.sent || []).map((x) => [x.t, x]));
  for (const p of pairs) {
    const win = governorWindow(sent.get(p.frame), p.form, lex);
    if (!win) continue;
    checks.push({
      grams: [win],
      judge(c) {
        const s = c.score([win]);
        if (s.n !== 0) return null;
        return { kind: "pair", where: { text: p.text, file: "content/setningar/lino-rammar.tsv" },
          title: "Icegrams: orðið kemur aldrei fyrir með orðinu sem stýrir því",
          body: `*${s.grams[0].text}* kemur hvergi fyrir í rituðu máli (Risamálheild). `
            + "Það þarf ekki að vera rangt, en lestu setninguna vel." };
      },
    });
  }
  return checks;
}

/** The flags, and how many checks could not be judged because a count is
    not in the recording (the content changed after it was made). */
export function reviewFlags(checks, counts) {
  const flags = [];
  let unknown = 0;
  for (const ch of checks) {
    if (gramTexts(ch.grams).some((t) => counts.freq(t) === undefined)) unknown++;
    const f = ch.judge(counts);
    if (f) flags.push(f);
  }
  return { flags, unknown };
}

/** The built data the checks read: EX and the data bundle's lexicon, or null. */
export async function builtInputs() {
  const ex = path.join(ROOT, "data", "exercises.js"), bundle = path.join(ROOT, "data", "data_bundle.js");
  if (!fs.existsSync(ex) || !fs.existsSync(bundle)) return null;
  const { EX } = await import(pathToFileURL(ex).href);
  const js = fs.readFileSync(bundle, "utf8");
  const D = JSON.parse(js.slice(js.indexOf("{"), js.lastIndexOf("};") + 1));
  return { EX, lex: { w: D.lex.w, orders: D.lex.orders, sent: D.sent } };
}

/** The LÍNO-2 pairs as the review page shows them (review.mjs collect()'s
    items): the filled sentence, the noun's form and the frame. */
export function reviewPairs(items) {
  return items.filter((it) => it.file === "content/setningar/lino-rammar.tsv" && it.answerLabel === "Orðið í setningunni")
    .map((it) => ({ text: it.text, form: it.answer, frame: (it.fields.find(([h]) => h === "rammi") || [])[1] }));
}

/** Everything the review page needs counted, freshly from Icegrams. */
export async function record(opts = {}) {
  const inp = await builtInputs();
  if (!inp) throw new Error("data/exercises.js or data/data_bundle.js is missing");
  const { collect } = await import("./review.mjs");
  const checks = reviewChecks(inp.EX, inp.lex, reviewPairs((await collect()).items));
  return ask({ freq: gramTexts(checks.flatMap((c) => c.grams)) }, opts);
}

/* ---------- the command line ------------------------------------------------------ */

async function main(argv) {
  if (argv[0] === "count") {
    const c = ask({ freq: argv.slice(1) });
    for (const t of argv.slice(1)) console.log(`${fmt(c.freq(t))}\t${t}`);
    return 0;
  }
  if (argv[0] === "next") {
    const t = argv.slice(1).join(" ");
    const c = ask({ succ: [[20, t]] });
    console.log((c.next(t) || []).join(" "));
    return 0;
  }
  const text = recordingText(await record());
  if (!argv.includes("--check")) {
    fs.mkdirSync(path.dirname(RECORDING), { recursive: true });
    fs.writeFileSync(RECORDING, text);
    console.log("wrote " + path.relative(ROOT, RECORDING));
    return 0;
  }
  const old = fs.existsSync(RECORDING) ? fs.readFileSync(RECORDING, "utf8") : "";
  if (old === text) { console.log("unchanged: " + path.relative(ROOT, RECORDING)); return 0; }
  const a = new Set(old.split("\n")), b = new Set(text.split("\n"));
  for (const l of old.split("\n")) if (!b.has(l)) console.log("- " + l);
  for (const l of text.split("\n")) if (!a.has(l)) console.log("+ " + l);
  console.log("changed: read the lines above, then run `node tools/icegrams.mjs` to record");
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e.message || e); process.exit(2); });
