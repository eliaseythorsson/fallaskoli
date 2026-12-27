/* Samsettar tíðir (#247), two of Sagnorð's question types:

     so_tid      "Í hvaða tíð er sögnin?" — the verb phrase of a bank sentence
                 marked (*hefur lesið*), the tenses to choose from
     so_samsett  the compound tense written: in a bank sentence that has one
                 (*Hún ___ bókina. (lesa · núliðin tíð)*), or after a pronoun

   Nothing here is written by hand. A tense is read off the parse
   (data/sentences.json) by one closed table — which auxiliary, in which
   tense, and the form of the main verb:

     hafa (fh. nt.) + sagnbót                 núliðin tíð      hefur lesið
     hafa (fh. þt.) + sagnbót                 þáliðin tíð      hafði lesið
     munu (nt.) + nafnháttur                  framtíð          mun lesa
     munu (nt.) + hafa + sagnbót              þáframtíð        mun hafa lesið
     munu (þt.) + nafnháttur                  skildagatíð      myndi lesa
     munu (þt.) + hafa + sagnbót              þáskildagatíð    myndi hafa lesið

   and, for the two simple tenses, a sentence with ONE verb, in the
   framsöguháttur. What is left out, because the name of the tense could be
   argued or the marked words would not be the whole verb phrase: *hafa* in
   the viðtengingarháttur (*hefði farið*), the þolmynd (*hafði verið lesin*),
   *skulu* + nafnháttur, and any phrase with more than two words between the
   auxiliary and the main verb. The forms the pupil writes without a
   sentence are BÍN's (the lexicon).

   In a file of its own because tasks/sagnord.js is long; its two builders
   are registered there (BUILDERS), as every type of the category is. */

import { wordKey } from "../core/state.js";
import { built, FX } from "./effects.js";
import { pick, wpick, bandFor, forcedCell, fresh, clean, topByRank, shareForLevel, PUNCT } from "./shared.js";
import { skillLevel } from "../core/progress.js";

/** The tenses, in the order the lesson gives them. */
export const TENSES = ["nútíð", "þátíð", "núliðin tíð", "þáliðin tíð", "framtíð", "þáframtíð", "skildagatíð",
  "þáskildagatíð"];
/** The compound ones a pupil meets first; the other three from þyngd 4. */
const FIRST = ["nútíð", "þátíð", "núliðin tíð", "þáliðin tíð", "framtíð"];
const LATER_FROM = 4;
const tensesAt = (b) => (b >= LATER_FROM ? TENSES : FIRST);
const cellOf = (tense) => "tid:" + tense;

const isVerb = (t) => t.c === "sagnorð" && !!t.m;
const fin = (t, lemma, re) => isVerb(t) && t.l === lemma && re.test(t.m) && !t.rj;
/* What may stand between the auxiliary and the main verb: the subject after
   an inversion (*Í gær hafði hún lesið*) or an adverb (*hef aldrei séð*). */
const BETWEEN = new Set(["atviksorð", "fornafn", "nafnorð"]);

/** The main verb after the auxiliary at `i`: its index, or -1. */
function mainAfter(s, i, form) {
  for (let j = i + 1; j < s.tok.length && j <= i + 3; j++) {
    const t = s.tok[j];
    if (isVerb(t)) return form.test(t.m) && !t.rj ? j : -1;
    if (!BETWEEN.has(t.c)) return -1;
  }
  return -1;
}

/** The compound tense that starts at the auxiliary `i`, as
    { tense, marks, aux, verb } — or null. */
function compoundAt(s, i) {
  const t = s.tok[i];
  const SAGNB = /^(GM|MM)-SAGNB$/, NH = /^GM-NH$/;
  /* a þolmynd (*hafði verið lesin*) is not asked: its phrase is three words
     and the pupil would be marking two */
  const passive = (j) => s.tok[j].l === "vera" || s.tok[j].l === "verða";
  const done = (tense, marks) => {
    const last = marks[marks.length - 1];
    if (passive(last)) return null;
    const nxt = s.tok[last + 1];
    if (nxt && isVerb(nxt) && /LHÞT/.test(nxt.m)) return null;
    return { tense, marks, aux: t, verb: s.tok[last] };
  };
  if (fin(t, "hafa", /^GM-FH-(NT|ÞT)-/)) {
    const j = mainAfter(s, i, SAGNB);
    return j < 0 ? null : done(/-NT-/.test(t.m) ? "núliðin tíð" : "þáliðin tíð", [i, j]);
  }
  if (fin(t, "munu", /^GM-(FH|VH)-(NT|ÞT)-/)) {
    const past = /-ÞT-/.test(t.m);
    if (!past && /-VH-/.test(t.m)) return null;
    const j = mainAfter(s, i, NH);
    if (j < 0) return null;
    if (s.tok[j].l !== "hafa") return done(past ? "skildagatíð" : "framtíð", [i, j]);
    const k = s.tok[j + 1];
    if (!k || !isVerb(k)) return done(past ? "skildagatíð" : "framtíð", [i, j]);
    return SAGNB.test(k.m) && !k.rj ? done(past ? "þáskildagatíð" : "þáframtíð", [i, j, j + 1]) : null;
  }
  return null;
}

/** Every verb phrase of the bank whose tense the table settles, once per
    lexicon: { s, tense, marks, aux, verb, key }. */
const SLOTS = new WeakMap();
function tenseSlots(lex) {
  if (SLOTS.has(lex)) return SLOTS.get(lex);
  const list = [];
  for (const s of lex.sentences) {
    if (!clean(s)) continue;
    const verbs = s.tok.map((t, j) => (isVerb(t) ? j : -1)).filter((j) => j >= 0);
    const found = [];
    for (const i of verbs) { const c = compoundAt(s, i); if (c) found.push(c); }
    if (found.length === 1) {
      /* one compound tense, and no other verb outside it that could be taken for it */
      const c = found[0];
      if (verbs.every((j) => c.marks.includes(j) || j > c.marks[c.marks.length - 1]))
        list.push({ s, ...c, key: `${s.t}#${c.marks[0]}` });
    } else if (!found.length && verbs.length === 1) {
      const t = s.tok[verbs[0]];
      const m = /^GM-FH-(NT|ÞT)-/.exec(t.m);
      /* not a form the build could not settle the tense of: *Ég hitti barnið*
         is past to every reader, and *hitti* is the present as well */
      if (m && !t.rj && !(t.u || []).includes("tíð") && !["munu", "skulu"].includes(t.l))
        list.push({ s, tense: m[1] === "NT" ? "nútíð" : "þátíð", marks: verbs, aux: null, verb: t, key: `${s.t}#${verbs[0]}` });
    }
  }
  SLOTS.set(lex, list);
  return list;
}

const lowerFirst = (w) => w.replace(/^\p{Lu}/u, (c) => c.toLowerCase());
const phraseOf = (x) => x.marks.map((k) => lowerFirst(x.s.tok[k].w)).join(" ");

/** Why the phrase is the tense it is: the auxiliary, its tense, and the form
    of the main verb — the three things the lesson tells the pupil to look at. */
export function tenseWhy(tense, p, auxWord, mainWord) {
  const aux = auxWord ? lowerFirst(auxWord) : "";
  switch (tense) {
    case "nútíð": return `*${p}* er ein sögn, án hjálparsagnar: **ósamsett tíð**. Hún segir frá því sem gerist núna eða alltaf: **nútíð**.`;
    case "þátíð": return `*${p}* er ein sögn, án hjálparsagnar: **ósamsett tíð**. Hún segir frá því sem er liðið: **þátíð**.`;
    case "núliðin tíð": return `*${p}*: hjálparsögnin *hafa* í **nútíð** (*${aux}*) og sagnbót (*${mainWord}*). Það er **núliðin tíð**.`;
    case "þáliðin tíð": return `*${p}*: hjálparsögnin *hafa* í **þátíð** (*${aux}*) og sagnbót (*${mainWord}*). Það er **þáliðin tíð**.`;
    case "framtíð": return `*${p}*: hjálparsögnin *munu* í **nútíð** (*${aux}*) og nafnháttur (*${mainWord}*). Það er **framtíð**.`;
    case "þáframtíð": return `*${p}*: hjálparsögnin *munu* í **nútíð** (*${aux}*), svo *hafa* og sagnbót (*${mainWord}*). Það er **þáframtíð**.`;
    case "skildagatíð": return `*${p}*: hjálparsögnin *munu* í **þátíð** (*${aux}*) og nafnháttur (*${mainWord}*). Það er **skildagatíð**.`;
    default: return `*${p}*: hjálparsögnin *munu* í **þátíð** (*${aux}*), svo *hafa* og sagnbót (*${mainWord}*). Það er **þáskildagatíð**.`;
  }
}

/**
 * "Í hvaða tíð er *hefur lesið*?"
 *
 *   þyngd 1–3  nútíð, þátíð, núliðin tíð, þáliðin tíð and framtíð, in
 *              sentences up to bank level 3 (þyngd 1–2) or 5 (þyngd 3)
 *   þyngd 4–   þáframtíð, skildagatíð and þáskildagatíð too, every sentence
 *
 * A tense is chosen first and then a sentence: the simple tenses are fifty
 * times as common in the bank as þáframtíð, and the question would
 * otherwise nearly always be nútíð. A tense with few sentences at the band
 * is chosen less often, as in `soMynd`.
 */
export function soTense(lex, view, rng) {
  if (view.cannotAsk(["so"])) return null;
  const P = view.policy;
  const b = bandFor(view, "sagnord");
  const fc = forcedCell(view);
  const fw = view.askedWord(["so"]);
  const offered = tensesAt(b);
  if (fc && !offered.map(cellOf).includes(fc)) return null;
  const cap = b < 3 ? 3 : b < 4 ? 5 : 7;
  const bank = tenseSlots(lex).filter((x) => P.level(x.s.lvl) && offered.includes(x.tense)
    && (!fc || fc === cellOf(x.tense)) && (!fw || lex.entryForToken(x.verb) === fw));
  const groups = new Map();
  for (const x of bank) {
    if (!groups.has(x.tense)) groups.set(x.tense, []);
    groups.get(x.tense).push(x);
  }
  for (const [k, g] of groups) {
    const near = g.filter((x) => x.s.lvl <= cap);
    groups.set(k, near.length >= 8 ? near : [...g].sort((p, q) => p.s.tok.length - q.s.tok.length).slice(0, 8));
  }
  if (!groups.size) return null;
  /* the compound tenses are what the node is about: each counts as much as
     a simple one however few sentences it has, down to a floor */
  const tense = wpick([...groups.keys()], (k) => Math.max(0.35, Math.min(1, Math.sqrt(groups.get(k).length / 30))), rng);
  const x = pick(fresh(view, (y) => y.key, groups.get(tense)), rng);
  const p = phraseOf(x);
  const e = lex.entryForToken(x.verb);
  return built({
    type: "choice", skill: "sagnord", s: x.s, i: x.marks[x.marks.length - 1], marks: x.marks, mark: true,
    lesson: "samsettar-tidir",
    title: "Í hvaða tíð er sögnin?",
    question: `Í hvaða tíð er *${p}*?`,
    options: offered, answer: x.tense,
    why: tenseWhy(x.tense, p, x.aux && x.aux.w, lowerFirst(x.verb.w)),
    base: 8, lvl: x.s.lvl || b, cell: cellOf(x.tense), word: e ? wordKey(e.o, e.c) : null,
    tags: ["sotid"], miss: ["samsett_tid"],
  }, [FX.exSeen(x.key)]);
}

/* ---- the compound tense written ------------------------------------------- */

const COMPOUND = TENSES.slice(2);
const PERSONS = [["1P-ET", "ég"], ["2P-ET", "þú"], ["3P-ET", "hún"], ["1P-FT", "við"], ["2P-FT", "þið"], ["3P-FT", "þau"]];
/* Verbs not asked without a sentence: the auxiliaries themselves, and the
   núþálegar sagnir and modals, whose compound tenses are rare or odd
   (*ég hef mátt*, *ég mun vilja*). */
const NOT_ALONE = new Set(["hafa", "munu", "vera", "verða", "skulu", "mega", "eiga", "kunna", "vilja", "þurfa",
  "vita", "geta", "ætla", "muna", "unna", "kveða"]);

/** Every way BÍN allows of writing `tense` of verb `v` after person `p`:
    the auxiliary's forms × the main verb's. Empty when a form is missing. */
function compoundForms(lex, v, tense, p) {
  const hafa = lex.lookup("hafa", "so"), munu = lex.lookup("munu", "so");
  if (!hafa || !munu) return [];
  const f = (w, m) => w.forms[m] || [];
  const sb = f(v, "GM-SAGNB"), nh = f(v, "GM-NH");
  const munuPast = [...f(munu, "GM-FH-ÞT-" + p), ...f(munu, "GM-VH-ÞT-" + p)];
  const cross = (...parts) => parts.reduce((acc, list) => acc.flatMap((a) => list.map((x) => (a ? a + " " : "") + x)), [""]);
  switch (tense) {
    case "núliðin tíð": return cross(f(hafa, "GM-FH-NT-" + p), sb);
    case "þáliðin tíð": return cross(f(hafa, "GM-FH-ÞT-" + p), sb);
    case "framtíð": return cross(f(munu, "GM-FH-NT-" + p), nh);
    case "þáframtíð": return cross(f(munu, "GM-FH-NT-" + p), f(hafa, "GM-NH"), sb);
    case "skildagatíð": return cross(munuPast, nh);
    case "þáskildagatíð": return cross(munuPast, f(hafa, "GM-NH"), sb);
    default: return [];
  }
}

/** The compound tenses asked at a band: the two with *hafa* first, the
    future from þyngd 3, the rest from 4. */
const writtenAt = (b) => (b >= LATER_FROM ? COMPOUND : b >= 3 ? COMPOUND.slice(0, 3) : COMPOUND.slice(0, 2));

/**
 * The compound tense written. Half the time (where the bank has one near
 * the band) in a sentence whose own verb phrase is taken out — the answer is
 * then the words that stood there; otherwise after a pronoun, the forms
 * BÍN's. The cue names the verb and the tense.
 */
export function soCompound(lex, view, rng) {
  if (view.cannotAsk(["so"])) return null;
  const P = view.policy;
  const b = bandFor(view, "sagnord");
  const fc = forcedCell(view);
  const fw = view.askedWord(["so"]);
  const asked = writtenAt(b).filter((t) => !fc || fc === "samsett:" + t);
  if (!asked.length) return null;
  const tense = pick(asked, rng);
  const cap = b < 3 ? 3 : b < 4 ? 5 : 7;
  /* in a sentence: the marked words stand side by side, so one blank holds them */
  const inBank = tenseSlots(lex).filter((x) => x.tense === tense && P.level(x.s.lvl) && x.s.lvl <= cap
    && x.marks.every((m, k) => !k || m === x.marks[k - 1] + 1) && (!fw || lex.entryForToken(x.verb) === fw));
  if (inBank.length && rng() < 0.5) {
    const x = pick(fresh(view, (y) => "samsett:" + y.key, inBank), rng);
    const e = lex.entryForToken(x.verb);
    const i = x.marks[0];
    const tok = [...x.s.tok.slice(0, i), { w: "___" }, ...x.s.tok.slice(x.marks[x.marks.length - 1] + 1)];
    const text = tok.map((t, j) => (PUNCT.has(t.w) || !j ? t.w : " " + t.w)).join("");
    const p = phraseOf(x);
    const nh = e ? (e.forms["GM-NH"] || [e.o])[0] : x.verb.l;
    /* *mundi* and *myndi* are the same form (BÍN lists both) */
    const answers = [...new Set([p, p.replace(/^mynd/, "mund"), p.replace(/^mund/, "mynd")])];
    return built({
      type: "gap", skill: "sagnord", s: { tok, t: text }, i, cue: `${nh} · ${tense}`, answers,
      m: null, paradigm: null, lesson: "samsettar-tidir",
      title: "Samsett tíð", hint: "Hvaða hjálparsögn þarf, og í hvaða tíð? Er aðalsögnin í sagnbót eða nafnhætti?",
      why: tenseWhy(tense, p, x.aux.w, lowerFirst(x.verb.w)),
      base: 10, lvl: x.s.lvl || b, cell: "samsett:" + tense, word: e ? wordKey(e.o, e.c) : null,
      tags: ["sotid"], missOther: ["samsett_tid"], cap: i === 0,
    }, [FX.exSeen("samsett:" + x.key)]);
  }
  /* after a pronoun: common verbs first, rarer as the pupil's level rises */
  const L = skillLevel((view.S.skills.sagnord || {}).xp || 0).level;
  const all = lex.verbs.filter((v) => !v.t3 && !NOT_ALONE.has(v.o) && (v.forms["GM-SAGNB"] || []).length
    && (v.forms["GM-NH"] || []).length && !/st$/.test(v.o));
  const pool = fw ? all.filter((v) => v === fw) : topByRank(all, shareForLevel(Math.max(L, b), 0.12, 0.1));
  if (!pool.length) return null;
  const v = view.pickWord(lex, pool, "sagnord", rng, ["so"], all);
  if (!v) return null;
  const [p, pron] = pick(PERSONS, rng);
  const answers = compoundForms(lex, v, tense, p);
  if (!answers.length) return null;
  const nh = v.forms["GM-NH"][0];
  const words = answers[0].split(" ");
  return built({
    type: "gap", skill: "sagnord", mode: "free", s: null, i: -1,
    prompt: `*${pron}* · *að ${nh}* · **${tense}**: ${pron} ___`,
    cue: null, answers, m: null, paradigm: null, lesson: "samsettar-tidir",
    title: "Samsett tíð", hint: "Hvaða hjálparsögn þarf, og í hvaða tíð? Er aðalsögnin í sagnbót eða nafnhætti?",
    why: tenseWhy(tense, answers[0], words[0], words[words.length - 1]),
    base: 10, lvl: Math.min(b, P.maxLevel), cell: "samsett:" + tense, word: wordKey(v.o, v.c),
    tags: ["sotid"], missOther: ["samsett_tid"],
  });
}
