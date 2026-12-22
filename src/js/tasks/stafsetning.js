/* Stafsetning og greinarmerki (#247): n eða nn, y/ý/ey, stór og lítill
   stafur, greinarmerki.

     st_nn_greinir  the article on a noun of a bank sentence: -inn or -in,
                    -ana or -anna (two sentences on one card)
     st_nn          n or nn in adjectives, participles, adverbs in -an, names…
                    (hand-written, two sentences on one card)
     st_y           i or y, í or ý, ei or ey (hand-written, two sentences)
     st_stafur_ord  four words, one written correctly: capital or small letter
     st_stafur      click the words of a sentence that need a capital
     st_merki       which mark stands in the gap of a short text
     st_setning     which of three versions of a sentence is punctuated right

   Only st_nn_greinir is derived: the noun, its case and its article are the
   parse's (data/sentences.json), and the wrong spelling is the right one with
   its last n doubled or undoubled. The others ask hand-written items of
   content/stafsetning/ (data/exercises.js; pipeline/exercises_more.py
   holds each to BÍN, Greynir and its own rule), and every item names the
   rule of the ritreglur it practises: the cell of the question is that rule,
   so a review of a miss brings another sentence on the same rule.

   A question with two spellings to choose from is right half the time by
   guessing, so — as the other two-option types (shared.js `pairOf`) — two
   sentences stand on one card and both must be right. */

import { EX } from "../../../data/exercises.js";
import { built, FX } from "./effects.js";
import { pairOf, PAIR_LEAD_TWO, pick, shuffle, bandFor, levelFor, nearBand, pickItem, textSentence, cap1,
         clean, askable, fresh, forcedCell, PUNCT } from "./shared.js";

/** @typedef {import("../types").View} View */
/** @typedef {import("../types").Lexicon} Lexicon */

const SKILL = "stafsetning";

/** The rule of an item, as the pupil reads it under the answer: its name and
    the one sentence to remember (content/stafsetning/*-reglur.tsv). */
const ruleOf = (topic, key) => (EX.spellRules[topic] || {})[key] || null;
const withRule = (why, topic, key) => {
  const r = ruleOf(topic, key);
  return r && !why.includes(r.rule) ? `${why} **${r.nm}:** ${r.rule}` : why;
};

/** The two spellings in the blank of a hand-written sentence, as one half of
    a pair. The options stand in the order drawn, a capital on both when the
    blank opens a sentence. */
function spellingHalf(x, topic, rng) {
  const { s, i } = textSentence(x.t);
  const first = i === 0 || /^[.!?]$/.test(s.tok[i - 1].w);
  const fix = (f) => (first ? cap1(f) : f);
  return {
    s, i, question: "Hvernig er orðið skrifað?",
    options: shuffle([x.a, x.w], rng).map(fix), answer: fix(x.a),
    why: withRule(x.why, topic, x.rule),
  };
}

/** The pair's card: the first half's question with the second attached. */
function spellingPair(view, title, A, B, extra) {
  return { ...pairOf({ type: "choice", skill: SKILL, title, ...A, base: 9, word: null, ...extra }, B),
    lead: PAIR_LEAD_TWO };
}

/* ================= n eða nn: the article ================================= */

/* Where pupils double the n of the article or drop one. The rule the lesson
   teaches: the article has as many n as *minn* in the same gender, case and
   number — *hesturinn minn*, *bókin mín*, *bókinni minni*, *hestanna minna*.
   `n`: how many n the article has there; `minn`: the cell of *minn* to put
   beside it (the form is BÍN's). Cells in which nobody hesitates (-nir, -nar,
   -num, -ið, -ins) are not asked. */
const ARTICLE = {
  "kk:NFETgr": { n: 2, minn: "KK-NFET", said: "karlkyn, nefnifall eintölu" },
  "kk:ÞFETgr": { n: 2, minn: "KK-ÞFET", said: "karlkyn, þolfall eintölu" },
  "kk:ÞFFTgr": { n: 1, minn: "KK-ÞFFT", said: "karlkyn, þolfall fleirtölu" },
  "kk:EFFTgr": { n: 2, minn: "KK-EFFT", said: "eignarfall fleirtölu" },
  "kvk:NFETgr": { n: 1, minn: "KVK-NFET", said: "kvenkyn, nefnifall eintölu" },
  "kvk:ÞFETgr": { n: 1, minn: "KVK-ÞFET", said: "kvenkyn, þolfall eintölu" },
  "kvk:ÞGFETgr": { n: 2, minn: "KVK-ÞGFET", said: "kvenkyn, þágufall eintölu" },
  "kvk:EFETgr": { n: 2, minn: "KVK-EFET", said: "kvenkyn, eignarfall eintölu" },
  "kvk:EFFTgr": { n: 2, minn: "KVK-EFFT", said: "eignarfall fleirtölu" },
  "hk:NFFTgr": { n: 1, minn: "HK-NFFT", said: "hvorugkyn, nefnifall fleirtölu" },
  "hk:ÞFFTgr": { n: 1, minn: "HK-ÞFFT", said: "hvorugkyn, þolfall fleirtölu" },
  "hk:EFFTgr": { n: 2, minn: "HK-EFFT", said: "eignarfall fleirtölu" },
};

/** `word` with its last n doubled, or its last nn made one — and how many n
    stood there. Null when the word has no n. */
function toggleLastN(word) {
  const m = /^(.*?)(n+)([^n]*)$/.exec(word);
  if (!m || m[2].length > 2) return null;
  return { other: m[1] + (m[2].length === 2 ? "n" : "nn") + m[3], n: m[2].length };
}

/** Every noun with the article in the bank that the question may blank:
    { s, i, t, key, art, wrong }, once per lexicon. */
const ARTICLE_POOL = new WeakMap();
function articleSlots(lex) {
  if (ARTICLE_POOL.has(lex)) return ARTICLE_POOL.get(lex);
  const list = [];
  for (const s of lex.sentences) {
    if (!clean(s)) continue;
    s.tok.forEach((t, i) => {
      /* `u`: a feature the parse guard could not vouch for; the case and the
         number are what decide between -ana and -anna */
      if (t.c !== "nafnorð" || !t.m || t.rj || (t.u || []).some((f) => f === "fall" || f === "tala")) return;
      const e = lex.entryForToken(t);
      const art = e && ARTICLE[`${e.c}:${t.m}`];
      const sw = art && toggleLastN(t.w);
      /* the last n of the word must be the article's (it is, unless BÍN and
         the table above ever disagree: then the word is not asked) */
      if (!sw || sw.n !== art.n) return;
      list.push({ s, i, t, key: `${s.t}#${i}`, art, wrong: sw.other, cell: `nn:gr:${e.c}:${t.m}` });
    });
  }
  ARTICLE_POOL.set(lex, list);
  return list;
}

function articleHalf(lex, x, rng) {
  const mine = lex.lookup("minn", "fn");
  const minn = mine ? (mine.forms[x.art.minn] || [])[0] : null;
  const w = x.t.w.toLowerCase();
  return {
    s: x.s, i: x.i, question: "Hvernig er orðið skrifað?",
    options: shuffle([x.t.w, x.wrong], rng), answer: x.t.w,
    why: `*${w}* er ${x.art.said}. ` + (minn
      ? `Prófaðu *minn*: *${w} ${minn}*. Í *${minn}* ${x.art.n === 2 ? "eru **tvö n**" : "er **eitt n**"}, og þá líka í greininum.`
      : `Greinirinn hefur þar ${x.art.n === 2 ? "**tvö n**" : "**eitt n**"}.`),
  };
}

/** *hestinn* or *hestin*? Two sentences of the bank, in one of which the
    article has two n and in the other one. */
export function stArticle(lex, view, rng) {
  const P = view.policy;
  const fc = forcedCell(view);
  const all = articleSlots(lex).filter((x) => P.level(x.s.lvl) && askable(P, x.t.m));
  const first = fc ? all.filter((x) => x.cell === fc) : all;
  if (!first.length) return null;
  const near = (list) => nearBand(list, (x) => x.s.lvl, bandFor(view, SKILL), 150);
  const a = pick(fresh(view, (x) => x.key, near(first)), rng);
  const others = near(all.filter((x) => x.art.n !== a.art.n && x.s !== a.s));
  if (!others.length) return null;
  const b = pick(fresh(view, (x) => x.key, others), rng);
  return built(spellingPair(view, "n eða nn í greininum?", articleHalf(lex, a, rng), articleHalf(lex, b, rng), {
    lvl: Math.max(a.s.lvl, b.s.lvl), cell: a.cell, lesson: "n-nn", tags: ["sp:nn"], miss: ["n_nn"],
  }), [FX.exSeen(a.key), FX.exSeen(b.key)]);
}

/* ================= n eða nn, y eða i: hand-written pairs ================== */

/** The partner of a hand-written spelling item on the card: one where the
    other spelling is right — of the same family of rules if there is one
    (the part of the rule's key before its first hyphen: *lo-kk* and
    *lo-kvk*), else any. Never the same sentence, never the same word. */
function partnerOf(view, items, x, differs, rng) {
  const family = (r) => r.split("-")[0];
  const other = items.filter((y) => y !== x && y.a.toLowerCase() !== x.a.toLowerCase() && differs(y)
    && view.policy.level(y.lvl));
  const kin = other.filter((y) => family(y.rule) === family(x.rule));
  const pool = kin.length ? kin : nearBand(other, (y) => y.lvl, bandFor(view, SKILL), 12);
  return pool.length ? pick(fresh(view, (y) => y.t, pool), rng) : null;
}

/** Two n at the place where the two spellings differ? */
const doubled = (x) => x.a.length > x.w.length;

export function stNn(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.spellNn, (y) => y.t, (y) => "nn:" + y.rule, rng, 60);
  if (!x) return null;
  const y = partnerOf(view, EX.spellNn, x, (z) => doubled(z) !== doubled(x), rng);
  if (!y) return null;
  return built(spellingPair(view, "n eða nn?", spellingHalf(x, "nn", rng), spellingHalf(y, "nn", rng), {
    lvl: levelFor(view.policy, Math.max(x.lvl, y.lvl)), cell: "nn:" + x.rule, item: x.t, lesson: "n-nn",
    tags: ["sp:nn"], miss: ["n_nn"],
  }), [FX.exSeen(x.t), FX.exSeen(y.t)]);
}

export function stY(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.spellY, (z) => z.t, (z) => "y:" + z.rule, rng, 60);
  if (!x) return null;
  /* Two words that sound alike are asked together when the file has both. */
  const twin = EX.spellY.find((z) => z.a === x.w && z.w === x.a && view.policy.level(z.lvl));
  const y = twin || partnerOf(view, EX.spellY, x, (z) => z.y !== x.y, rng);
  if (!y) return null;
  return built(spellingPair(view, "i eða y?", spellingHalf(x, "y", rng), spellingHalf(y, "y", rng), {
    lvl: levelFor(view.policy, Math.max(x.lvl, y.lvl)), cell: "y:" + x.rule, item: x.t, lesson: "y-reglur",
    tags: ["sp:y"], miss: ["y_i"],
  }), [FX.exSeen(x.t), FX.exSeen(y.t)]);
}

/* ================= Stór og lítill stafur ================================== */

const lower1 = (w) => w.charAt(0).toLowerCase() + w.slice(1);

/** Four words, one written as the rules ask. The word asked about decides
    the question: a word with a capital stands among three that were given
    one wrongly (*Akureyri · Mánudagur · Íslenska · Jól*); a word with a small
    letter among three that lost theirs (*mánudagur · akureyri · danmörk ·
    esja*). So the right answer is always a word as it is really written. */
export function stCapitalWord(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.capitalWords, (y) => y.o, (y) => "stafur:" + y.rule, rng, 60);
  if (!x) return null;
  const others = EX.capitalWords.filter((y) => y.cap !== x.cap && view.policy.level(y.lvl)
    && y.o.toLowerCase() !== x.o.toLowerCase());
  const near = nearBand(others, (y) => y.lvl, bandFor(view, SKILL), 30);
  /* three of three different rules where the list allows */
  const wrong = [];
  for (const y of shuffle(near, rng)) {
    if (wrong.length === 3) break;
    if (!wrong.some((z) => z.rule === y.rule)) wrong.push(y);
  }
  for (const y of shuffle(near, rng)) { if (wrong.length === 3) break; if (!wrong.includes(y)) wrong.push(y); }
  if (wrong.length < 3) return null;
  const shown = (y) => (x.cap ? cap1(y.o) : lower1(y.o));
  const whyNot = {};
  wrong.forEach((y) => { whyNot[shown(y)] = `Rétt er *${y.o}*. ${y.why}`; });
  return built({
    type: "choice", skill: SKILL, s: null,
    title: "Stór eða lítill stafur?", question: "Hvaða orð er **rétt** skrifað?",
    options: shuffle([x.o, ...wrong.map(shown)], rng), answer: x.o,
    why: withRule(x.why, "stafur", x.rule), whyNot,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "stafur:" + x.rule, word: null, item: x.o,
    lesson: "stor-stafur", tags: ["sp:stafur"], miss: ["stor_stafur"],
  }, [FX.exSeen(x.o)]);
}

/** A sentence in small letters; the pupil clicks the words that need a
    capital. The first word keeps its own and is not asked. `fix` on a token
    is the word as it is really written, for the answer. */
export function stCapitalSentence(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.capitalSentences, (y) => y.t, () => "stafur:setning", rng, 60);
  if (!x) return null;
  const { s } = textSentence(x.t);
  const targets = [];
  let first = true;
  s.tok.forEach((t, j) => {
    if (PUNCT.has(t.w)) return;
    if (first) { first = false; t.plain = true; return; }
    if (/^\p{Lu}/u.test(t.w)) { targets.push(j); t.fix = t.w; t.w = lower1(t.w); }
  });
  if (!targets.length) return null;
  return built({
    type: "tap", skill: SKILL, s: { ...s, t: s.tok.map((t) => t.w).join(" ") }, targets,
    cls: "með stórum staf", whole: true, what: "með stórum staf", unit: "eitt orð",
    title: "Hvar á að vera stór stafur?",
    question: "Smelltu á **orðin sem eiga að byrja á stórum staf**. Fyrsta orðið er nú þegar rétt. Smelltu aftur til að afvelja.",
    why: `Rétt skrifað: *${x.t}* ${x.why}`,
    base: 6 + 2 * targets.length, lvl: levelFor(view.policy, x.lvl), cell: "stafur:setning", word: null, item: x.t,
    lesson: "stor-stafur", tags: ["sp:stafur"], miss: ["stor_stafur"],
  }, [FX.exSeen(x.t)]);
}

/* ================= Greinarmerki =========================================== */

/** A mark as an option: its name and the mark itself. The order of the
    options is always the order of this list, so that the reading is of the
    text and not of the buttons. */
const MARK_ORDER = ["punktur", "komma", "spurningarmerki", "upphrópunarmerki", "tvípunktur", "semíkomma",
  "gæsalappir", "ekkert"];
const markLabel = (name) => (name === "ekkert" ? "ekkert greinarmerki" : `${name} (${EX.punctMarks[name]})`);

/** The text with its gap closed: the mark where it stands, nothing for
    "ekkert", one of the two quotation marks by what comes after the gap. */
function withMark(text, name) {
  if (name === "ekkert") return text.replace("___", "");
  if (name !== "gæsalappir") return text.replace("___", EX.punctMarks[name]);
  return text.replace(/___(\S?)/, (m, next) => (next ? "„" : "“") + next);
}

export function stMark(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.punctuation, (y) => y.t, (y) => "merki:" + y.rule, rng, 60);
  if (!x) return null;
  const options = MARK_ORDER.filter((n) => n === x.a || x.w.includes(n)).map(markLabel);
  return built({
    type: "choice", skill: SKILL, s: null, text: [x.t],
    title: "Hvaða greinarmerki vantar?", question: "Hvað á að standa í eyðunni?",
    options, answer: markLabel(x.a),
    why: `*${withMark(x.t, x.a)}* ` + withRule(x.why, "merki", x.rule),
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "merki:" + x.rule, word: null, item: x.t,
    lesson: "greinarmerki", tags: ["sp:merki"], miss: ["greinarmerki"],
  }, [FX.exSeen(x.t)]);
}

export function stPunctSentence(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.punctSentences, (y) => y.a, (y) => "merki:" + y.rule, rng, 60);
  if (!x) return null;
  return built({
    type: "choice", skill: SKILL, s: null, sentOpts: true,
    title: "Hvaða setning er rétt?", question: "Hvaða setning er **rétt** skrifuð?",
    options: shuffle([x.a, ...x.w], rng), answer: x.a,
    why: withRule(x.why, "merki", x.rule), whyNot: x.no,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "merki:" + x.rule, word: null, item: x.a,
    lesson: "greinarmerki", tags: ["sp:merki"], miss: ["greinarmerki"],
  }, [FX.exSeen(x.a)]);
}

/** The builders of this category, by question type id (core/catalogue.js).
    @type {Record<string, import("../types").Builder>} */
export const BUILDERS = {
  st_nn_greinir: { build: stArticle },
  st_nn: { build: stNn },
  st_y: { build: stY },
  st_stafur_ord: { build: stCapitalWord },
  st_stafur: { build: stCapitalSentence },
  st_merki: { build: stMark },
  st_setning: { build: stPunctSentence },
};
