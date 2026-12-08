#!/usr/bin/env node
/* GreynirCorrect over Fallaskóli's own text: the regression corpus (#134).
 *
 *   node tools/greynir-corpus.mjs           write tests/fixtures/greynir-corpus.txt
 *   node tools/greynir-corpus.mjs --check   compare with it; print what moved, exit 1
 *
 * Runs the pinned GreynirCorrect, through the real worker
 * (server/greynir_worker.py) with the veto switched off, over every text
 * Fallaskóli knows to be correct — the sentence bank, every sentence of the
 * reading texts, the Villuveiðar items as they should be written, and every
 * Ritun vikunnar prompt — and over the Villuveiðar items as the pupil sees
 * them, with the error in. Then it asks the veto (server/greynir-veto.mjs)
 * about every remark, and writes down:
 *   - every remark on correct text, and the rule that drops it, or SHOWN;
 *   - for each Villuveiðar item with the error, whether a remark falls on the
 *     wrong word, before the veto and after it;
 *   - the same for MUST_FLAG below: errors a veto rule once dropped by
 *     mistake, which must stay flagged at the word;
 *   - the same for NOT_FLAGGED below: errors GreynirCorrect itself stopped
 *     flagging, written down so that a later version that flags them again
 *     shows up as a change;
 *   - which "could not parse" remarks reach the pupil as the neutral note
 *     instead (#195), and how many Villuveiðar items with no remark get it.
 * A bump of reynir-correct (requirements/writing.txt), a new rule in the
 * veto, or a new sentence GreynirCorrect stumbles on all show up as a change
 * in that file, to be read like the build's parse-diff.
 * tests/tools/greynir-corpus.test.js fails when it changes; it and this tool need
 * reynir-correct installed (requirements/writing.txt) and are skipped where
 * it is not. Not part of the build: nothing here touches data/ or dist/.
 * Reads only the repository's own content; nothing a pupil wrote. */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { greynirPlug } from "../server/reader-greynir.mjs";
import { checkQuotes } from "../server/reader.mjs";
import { vetoReason, veto, UNREAD } from "../server/greynir-veto.mjs";
import { TOPICS, WRITING } from "../src/js/core/writing.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const REPORT = path.join(ROOT, "tests", "fixtures", "greynir-corpus.txt");

/** Errors GreynirCorrect catches that a veto rule must never drop, with the
    wrong word: the 3rd person plural reads like an infinitive (the
    "infinitive" rule), and *út* before a place, after any verb (the "time"
    rule may only drop *út í* before a time). */
export const MUST_FLAG = [
  ["Hún lesa bókina.", "lesa"],
  ["Strákurinn tala mikið.", "tala"],
  ["Hún borða matinn sinn.", "borða"],
  ["Kennarinn segja okkur sögu.", "segja"],
  ["Hundurinn hlaupa hratt.", "hlaupa"],
  ["Við vorum út í garðinum.", "út"],
  ["Krakkarnir eru út á skólalóðinni.", "út"],
  ["Ég horfði á fuglana út í garðinum.", "út"],
];

/** Errors GreynirCorrect 4.2.0 flagged at the word and 4.4.0 does not: *út*
    before a place in the dative, after a verb of motion. Since
    mideind/GreynirCorrect 76 the checker leaves *út* alone after such a
    verb, because the phrase after it may say where the event takes place and
    not where *út* points (*Allir krakkarnir fóru út í frímínútum*). No veto
    rule is involved, and Fallaskóli has no check of its own for these (#249
    has the owner's question). Nothing is asserted about them: the report
    says what happens to each. */
export const NOT_FLAGGED = [
  ["Krakkarnir hlupu út í snjónum allan daginn.", "út"],
  ["Hann hljóp út á túninu.", "út"],
  ["Við fórum út í garðinum.", "út"],
  ["Hann var að hlaupa út í garðinum.", "út"],
];

/** Where the i-th token of `toks` starts in `t` (tokens in order). */
function tokenAt(t, toks, i) {
  let pos = 0;
  for (let k = 0; k < toks.length; k++) {
    const at = t.indexOf(toks[k], pos);
    if (at < 0) return -1;
    if (k === i) return at;
    pos = at + toks[k].length;
  }
  return -1;
}

/**
 * Every text, in a fixed order:
 *   { src: "bank" | "text" | "hunt" | "topic" | "hunt-wrong" | "must-flag" | "not-flagged", text, span? }
 * `span` ([start, end)) is the wrong word of a "hunt-wrong", "must-flag" or "not-flagged" text.
 */
export async function corpus() {
  const sentences = JSON.parse(await fs.readFile(path.join(ROOT, "data", "sentences.json"), "utf8"));
  const { EX } = await import("../data/exercises.js");
  const out = [];
  for (const s of sentences) out.push({ src: "bank", text: s.t });
  for (const x of EX.textar) for (const s of x.s) out.push({ src: "text", text: s.t });
  for (const h of EX.hunt) out.push({ src: "hunt", text: h.t });
  for (const t of TOPICS) out.push({ src: "topic", text: `Skrifaðu þrjár setningar um ${t}.` });
  for (const h of EX.hunt) {
    const at = tokenAt(h.t, h.toks, h.i);
    if (at < 0) throw new Error("Villuveiðar: the token is not in its sentence: " + h.t);
    const wrong = String(h.w).replace(/^\*/, "");
    out.push({ src: "hunt-wrong", text: h.t.slice(0, at) + wrong + h.t.slice(at + h.toks[h.i].length),
      span: [at, at + wrong.length], right: h.t });
  }
  for (const [text, w] of MUST_FLAG) {
    const at = text.indexOf(w);
    out.push({ src: "must-flag", text, span: [at, at + w.length] });
  }
  for (const [text, w] of NOT_FLAGGED) {
    const at = text.indexOf(w);
    out.push({ src: "not-flagged", text, span: [at, at + w.length] });
  }
  return out;
}

/** Each text read by the worker, veto off: { ...item, findings } in order. */
export async function readAll(items, { plug = greynirPlug({ veto: false, startMs: 300_000 }) } = {}) {
  /* The worker never holds the event loop by itself (it must not keep a
     server alive); here nothing else does, so this does. */
  const alive = setInterval(() => {}, 1000);
  const out = [];
  try {
    await plug.start();
    for (const it of items) {
      if (it.text.length > WRITING.maxChars) throw new Error("longer than Ritun takes: " + it.text);
      const { findings } = await plug.read(it.text);
      out.push({ ...it, findings: checkQuotes(findings, it.text) });
    }
  } finally { plug.stop(); clearInterval(alive); }
  return { versions: plug.versions, read: out };
}

const onWord = (f, [a, b]) => f.code !== "E001" && Number.isInteger(f.start) && f.start < b && f.end > a;
const where = (fs_, span) => (fs_.some((f) => onWord(f, span)) ? "at the word" : fs_.length ? "elsewhere" : "missed");

/** Is this remark passed on as the neutral "could not read" note (#195)? */
const asNote = (f) => veto([f])[0]?.kind === UNREAD;

function line(f, why) {
  const q = typeof f.quote === "string" ? `«${f.quote}»` : "(whole sentence)";
  const s = typeof f.suggest === "string" && f.suggest ? ` → ${f.suggest}` : "";
  return `    ${f.code} ${q}${s}  ${!why ? "SHOWN" : asNote(f) ? `NOTE (not a remark: ${why})` : "dropped: " + why}`;
}

/** The report, as text. Deterministic for one set of versions and content. */
export function report({ versions, read }) {
  const right = read.filter((x) => x.src !== "hunt-wrong" && x.src !== "must-flag" && x.src !== "not-flagged");
  const wrong = read.filter((x) => x.src === "hunt-wrong");
  const must = read.filter((x) => x.src === "must-flag");
  const left = read.filter((x) => x.src === "not-flagged");
  const byCode = new Map();
  const body = [];
  let raw = 0, shown = 0, notes = 0;
  for (const x of right) {
    if (!x.findings.length) continue;
    body.push(`${x.src} | ${x.text}`);
    for (const f of x.findings) {
      const why = vetoReason(f);
      raw += 1; if (!why) shown += 1; else if (asNote(f)) notes += 1;
      const c = byCode.get(f.code) || { raw: 0, shown: 0 };
      c.raw += 1; if (!why) c.shown += 1;
      byCode.set(f.code, c);
      body.push(line(f, why));
    }
  }
  const tally = { before: {}, after: {} };
  const hunt = [];
  let silentNoted = 0;
  for (const x of wrong) {
    const kept = x.findings.filter((f) => !vetoReason(f));
    if (!kept.length && x.findings.some(asNote)) silentNoted += 1;
    const b = where(x.findings, x.span), a = where(kept, x.span);
    tally.before[b] = (tally.before[b] || 0) + 1;
    tally.after[a] = (tally.after[a] || 0) + 1;
    hunt.push(`${b === a ? a : `${b} → ${a}`} | ${x.text}`);
    for (const f of x.findings) hunt.push(line(f, vetoReason(f)));
  }
  const n = (o, k) => o[k] || 0;
  const v = versions ? Object.entries(versions).map(([k, val]) => `${k} ${val}`).join(", ") : "unknown";
  return [
    "# GreynirCorrect over Fallaskóli's own text (#134).",
    "# Written by tools/greynir-corpus.mjs; do not edit. tests/tools/greynir-corpus.test.js holds it.",
    `# ${v}`,
    "",
    "## Summary",
    `correct texts: ${right.length} (bank ${right.filter((x) => x.src === "bank").length}, ` +
      `reading texts ${right.filter((x) => x.src === "text").length}, Villuveiðar ${right.filter((x) => x.src === "hunt").length}, ` +
      `Ritun prompts ${right.filter((x) => x.src === "topic").length})`,
    `remarks on correct text: ${raw} from GreynirCorrect, ${shown} shown after the veto`,
    ...[...byCode].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([code, c]) => `    ${code}: ${c.raw} → ${c.shown}`),
    `Villuveiðar with the error in (${wrong.length}): remark at the wrong word ${n(tally.before, "at the word")} → ${n(tally.after, "at the word")}, ` +
      `only elsewhere ${n(tally.before, "elsewhere")} → ${n(tally.after, "elsewhere")}, ` +
      `none ${n(tally.before, "missed")} → ${n(tally.after, "missed")}`,
    `the neutral "could not read" note (#195): ${notes} on correct text; on ${silentNoted} Villuveiðar items with the error in and no remark`,
    "",
    "## Remarks on correct text",
    ...body,
    "",
    "## Villuveiðar with the error in (before → after the veto)",
    ...hunt,
    "",
    "## Errors that must stay flagged (tools/greynir-corpus.mjs MUST_FLAG)",
    ...must.flatMap((x) => {
      const b = where(x.findings, x.span), a = where(x.findings.filter((f) => !vetoReason(f)), x.span);
      return [`${b === a ? a : `${b} → ${a}`} | ${x.text}`, ...x.findings.map((f) => line(f, vetoReason(f)))];
    }),
    "",
    "## Errors GreynirCorrect no longer flags (tools/greynir-corpus.mjs NOT_FLAGGED)",
    ...left.flatMap((x) => {
      const b = where(x.findings, x.span), a = where(x.findings.filter((f) => !vetoReason(f)), x.span);
      return [`${b === a ? a : `${b} → ${a}`} | ${x.text}`, ...x.findings.map((f) => line(f, vetoReason(f)))];
    }),
    "",
  ].join("\n");
}

/** The MUST_FLAG texts with no shown remark at their word (should be none). */
export const mustFlagMissed = (read) => read.filter((x) => x.src === "must-flag"
  && !x.findings.some((f) => !vetoReason(f) && onWord(f, x.span))).map((x) => x.text);

/** The summary numbers a test checks: items caught at the word before and after. */
export function caughtAtWord(read) {
  let before = 0, after = 0;
  for (const x of read.filter((r) => r.src === "hunt-wrong")) {
    if (x.findings.some((f) => onWord(f, x.span))) before += 1;
    if (x.findings.some((f) => !vetoReason(f) && onWord(f, x.span))) after += 1;
  }
  return { before, after };
}

async function main(argv) {
  const text = report(await readAll(await corpus()));
  if (!argv.includes("--check")) {
    await fs.mkdir(path.dirname(REPORT), { recursive: true });
    await fs.writeFile(REPORT, text);
    console.log("wrote " + path.relative(ROOT, REPORT));
    return 0;
  }
  const old = await fs.readFile(REPORT, "utf8").catch(() => "");
  if (old === text) { console.log("unchanged: " + path.relative(ROOT, REPORT)); return 0; }
  const a = new Set(old.split("\n")), b = new Set(text.split("\n"));
  for (const l of old.split("\n")) if (!b.has(l)) console.log("- " + l);
  for (const l of text.split("\n")) if (!a.has(l)) console.log("+ " + l);
  console.log("changed: read the lines above, then run `node tools/greynir-corpus.mjs` to accept");
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e); process.exit(2); });
