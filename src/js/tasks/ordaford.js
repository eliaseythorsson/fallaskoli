/* Orðaforði.

     meaning      "Hvað þýðir orðið?" in your own words — no right or wrong.
                  In a session it is an optional bonus after the graded
                  questions (ui/render-more.js), not a question of its own;
                  it still comes in a rescue drill.
     or_heiti     synonym or antonym, four options
     or_samhengi  the one noun of four that makes sense in the sentence
     or_myndun    word formation: ó-, -ari/-andi, -ing/-un, -lega, -ni
     or_utundan   the odd one out
     or_eyda      recall: one of the pupil's words in learning typed into a
                  sentence gap (tasks/recall.js, issue #14)
     or_merking   the graded meaning question (#11): which of three
                  sentences uses the word with the right meaning
     or_eigin     (#37) the word explained in the pupil's own words, read
                  by the server against its ÍNO definition. `grader:
                  "server"`: only for a pupil the administrator switched on
                  (core/policy.js, docs/adr/0004). Also the Orðakort's
                  "eigin" step (tasks/wordcard.js `eiginTask`).
     or_skyring   (#38) "Hvað þýðir orðið?" read by the server: the meaning
                  question graded, on a word met in this session first
     or_setning   (#38) the pupil's own sentence with the word, about their
                  own life; the Orðakort's "min" step
     or_tengsl    (#38) three related words and how each connects; the
                  Orðakort's "tengsl" step. All three server-graded.

   Which word comes up: the window of rarity per band is `pickVocab` in
   tasks/shared.js. There is no wait in days (#10): the one rule is the
   spacing rule of tasks/view.js — not the same word in the same type as the
   question just shown. */

import { EX } from "../../../data/exercises.js";
import { wordKey } from "../core/state.js";
import { isGrammarGloss } from "../core/definitions.js";
import { built, FX } from "./effects.js";
import { pick, wpick, shuffle, bandFor, levelFor, cap1, textSentence, pickVocab, pickAskable, nearBand, RANK_CAP,
         classRankLevel } from "./shared.js";
import { recallGap, recallReady } from "./recall.js";
import { ordIdiom, ordProverb, ordPhraseGap } from "./ordtok.js";
import { ordCompound, ordCompoundParts, ordWordPart, ordSoundChange, ordRelated } from "./ordhlutar.js";
import { eiginTask, setningTask, tengslTask } from "./wordcard.js";

/* ================= Word meaning ========================================== */

/**
 * Which words the vocabulary question may be asked about: those with a
 * definition that is a meaning, not a class label ("óákveðið fornafn" for
 * *allur* would print the analysis answer). Same rule as `defBox`.
 */
export const meaningPool = (words) =>
  words.filter((x) => x.d && !isGrammarGloss(x.d));

export function taskMeaning(lex, view, rng) {
  const { sess } = view;
  const withDef = meaningPool(lex.all);
  if (!withDef.length) return null;
  /* Words met this session first, any word with a meaning otherwise; one of
     them at random. Not the word the last question asked here (#10). */
  const pool = withDef.map((x) => ({ x, key: wordKey(x.o, x.c) }));
  const seen = sess.seen.slice(-14);
  const nearby = pool.filter((p) => seen.includes(p.x.o));
  const chosen = pickAskable(view, nearby, (p) => p.key, rng) || pickAskable(view, pool, (p) => p.key, rng);
  if (!chosen) return null;

  return built({
    type: "meaning", skill: "ordaford", n: chosen.x, base: 8, counts: false,
    word: chosen.key, lvl: 1,
  });
}

/** The meaning question on the drilled word, or null if it has no meaning in
    the dictionary (or only a grammatical gloss, which is not a meaning). */
export function drillMeaning(lex, view, entry) {
  const full = (lex.lookup && lex.lookup(entry.o, entry.c)) || entry;
  if (!meaningPool([full]).length) return null;
  const key = wordKey(full.o, full.c);
  const task = {
    type: "meaning", skill: "ordaford", n: full, base: 8, counts: false,
    word: key, lvl: 1, typeId: "meaning", drill: true,
  };
  return built(task, [FX.last(task)]);
}

/* ================= Graded questions ====================================== */

/** Rank of a pair: the rarer word decides; a word the frequency list does
    not have (r 99999) counts only when both are missing. */
const pairRank = (...ws) => {
  const known = ws.map((w) => (w && w.r) || 99999).filter((r) => r < 99999);
  return known.length ? Math.max(...known) : 5000;
};

/** Every synonym of a word in the groups (exercises.py SYNONYMS). */
export function synonymsOf(o, pos) {
  const ps = pos ? [pos] : Object.keys(EX.synonyms);
  return ps.flatMap((p) => (EX.synonyms[p] || []).filter((g) => g.some((w) => w.o === o)).flat())
    .map((w) => w.o).filter((w) => w !== o);
}
/** Every antonym of a word (exercises.py ANTONYMS), and their synonyms. */
export function antonymsOf(o, pos) {
  const ps = pos ? [pos] : Object.keys(EX.antonyms);
  const direct = ps.flatMap((p) => (EX.antonyms[p] || []).filter((pr) => pr.some((w) => w.o === o))
    .map((pr) => pr.find((w) => w.o !== o)).filter(Boolean).map((w) => w.o));
  return [...new Set([...direct, ...direct.flatMap((w) => synonymsOf(w, pos))])];
}

/** Near-synonyms of a word that are in no group with it, so that neither may
    be a wrong option beside the other (content/ordafordi/aldrei-saman.tsv). */
export function neverWith(o, pos) {
  const m = (EX.neverTogether || {})[pos] || {};
  return [...(m[o] || []), ...Object.keys(m).filter((w) => m[w].includes(o))];
}

/** Every word that may be a wrong option beside the asked word `x` and the
    right answer `right`. */
export function synAntPool(pos, x, right) {
  const all = [...(EX.synonyms[pos] || []).flat(), ...(EX.antonyms[pos] || []).flat()];
  const ban = new Set([x.o, right.o, ...synonymsOf(x.o, pos), ...synonymsOf(right.o, pos),
    ...antonymsOf(x.o, pos), ...antonymsOf(right.o, pos),
    ...synonymsOf(x.o, pos).flatMap((w) => antonymsOf(w, pos)),
    ...synonymsOf(right.o, pos).flatMap((w) => antonymsOf(w, pos)),
    ...neverWith(x.o, pos), ...neverWith(right.o, pos),
    /* A word built from the asked one with ó- is its antonym even where no
       list says so (kurteis – ókurteis). */
    "ó" + x.o, x.o.replace(/^ó/, "")]);
  return [...new Map(all.filter((w) => !ban.has(w.o)).map((w) => [w.o, w])).values()];
}

/** Synonym or antonym, four options. Wrong options never come from the
    word's own group or from any group that is its opposite, and none is a
    near-synonym of the asked word or of the right answer (`neverWith`). */
export function ordSynAnt(lex, view, rng) {
  const P = view.policy;
  const ant = rng() < 0.5;
  const items = [];
  if (ant) {
    for (const [pos, prs] of Object.entries(EX.antonyms))
      for (const pr of prs) for (const k of [0, 1]) items.push({ pos, x: pr[k], right: pr[1 - k], g: pr });
  } else {
    for (const [pos, gs] of Object.entries(EX.synonyms))
      for (const g of gs) for (const x of g) for (const right of g) if (x !== right) items.push({ pos, x, right, g });
  }
  /* The question is filed under `x`, but its words are the whole group (or
     pair): after *fimur → liðugur*, *liðugur → fimur* is the same question,
     and does not come next (#10). */
  const v = pickVocab(view, rng, items, (y) => pairRank(y.x, y.right), (y) => y.g.map((w) => wordKey(w.o, w.c)));
  if (!v) return null;
  let it = v.x;
  /* #13: a group with a word in learning in it was drawn for that word, so
     the question asks it (not its synonym). */
  if (view.learning) {
    const mine = items.filter((y) => y.g === it.g && view.inLearning(wordKey(y.x.o, y.x.c)));
    if (mine.length && !mine.includes(it)) it = pick(mine, rng);
  }
  const { pos, x } = it;
  const right = ant ? it.right : pick(items.filter((y) => y.x === x), rng).right;
  const pool = synAntPool(pos, x, right);
  /* Wrong options near the right one in rarity, so the rare word is not
     the odd one out by its look alone. */
  const r0 = pairRank(right);
  const near = shuffle(pool, rng).sort((a, b) => Math.abs(pairRank(a) - r0) - Math.abs(pairRank(b) - r0)).slice(0, 8);
  const wrong = shuffle(near, rng).slice(0, 3);
  if (wrong.length < 3) return null;
  const xe = lex.lookup(x.o, x.c), re = lex.lookup(right.o, right.c);
  /* The definition of the sense the pair means. A word of the lists that
     carries a `d` names its own (samheiti.tsv, andheiti.tsv `merkingar`), null
     for none; otherwise the lexicon's, ÍNO's first sense. */
  const defOf = (w, e) => (w.d === undefined ? e : e && { ...e, d: w.d });
  return built({
    /* `kind` chooses the worked example (core/examples.js, issue #149) */
    type: "choice", skill: "ordaford", s: null, kind: ant ? "andheiti" : "samheiti",
    title: ant ? "Andheiti" : "Samheiti",
    question: ant ? `Hvaða orð merkir **hið gagnstæða** við *${x.o}*?` : `Hvaða orð merkir **það sama** og *${x.o}*?`,
    options: shuffle([right.o, ...wrong.map((w) => w.o)], rng), answer: right.o,
    why: ant ? `*${x.o}* og *${right.o}* eru **andheiti**: þau hafa gagnstæða merkingu.`
      : `*${x.o}* og *${right.o}* eru **samheiti**: þau merkja nánast það sama.`,
    defs: [defOf(x, xe), defOf(right, re)].filter((e) => e && e.d),
    base: 8, lvl: levelFor(P, Math.min(5, bandFor(view, "ordaford"))), cell: ant ? "orð:andheiti" : "orð:samheiti",
    word: xe ? wordKey(xe.o, xe.c) : null, tags: ["vocab"], miss: ["merking"],
    bonus: xe || re || null,
  });
}

/* Word in context: a sentence where exactly one of four nouns makes sense
   (exercises.py WORD_IN_CONTEXT). All four stand in the same BÍN mark, so
   the grammar never gives the answer away. An earlier version tried frames from the
   sentence bank with options from "far" noun classes, and reading the output
   killed it: *Grunnskólarnir eru gamlir*, *Ég sá sófa úti* and *Hönnuðurinn
   var tilbúinn* are all good Icelandic. Whether a noun fits a verb is not
   something a class label can settle; a person has to. */
export function ordContext(lex, view, rng) {
  const P = view.policy;
  const items = EX.wordInContext.filter((x) => x.a && P.mark(x.m));
  if (!items.length) return null;
  /* The item's level (exercises.py: length, and how rare the words are)
     stands in for a rank: an item of level L sits in band L's window of
     `pickVocab`, so the band chooses among the items at it and one below,
     and widens from there. Formerly the rank was the
     answer word's alone, and nearly every answer is a common word. */
  /* Also the generated items (WORD_IN_CONTEXT_FRAMES:
     one per noun that fits, the same sentence with another answer); the
     window is the items nearest the band, at least VOCAB_FLOOR
     (`nearVocab`). */
  const v = nearVocab(view, rng, items, (y) => y.lvl, (y) => wordKey(y.a.o, y.a.c));
  if (!v) return null;
  const x = v.x;
  /* A generated item's wrong options: three of the nouns that cannot fit. */
  const wrong = x.gen ? shuffle(x.w, rng).slice(0, 3) : x.w;
  const { s, i } = textSentence(x.t);
  const cap = i === 0;
  const fix = (f) => (cap ? cap1(f) : f);
  const right = lex.lookup(x.a.o, x.a.c);
  /* The definition printed is the item's own (`x.d`, the sense the sentence
     means, chosen in content/ordafordi/samhengi*.tsv), never the word's
     first sense: *lagið í útvarpinu* printed "*lag*: partur af stafla …"
     before this. An item without one says only why. */
  return built({
    type: "choice", skill: "ordaford", s, i,
    title: "Orð í samhengi", question: "Hvaða orð passar í setninguna?",
    options: shuffle([x.a, ...wrong].map((o) => fix(o.f)), rng), answer: fix(x.a.f),
    why: x.d ? `*${x.a.o}*: ${x.d}` : `Aðeins *${x.a.f}* gefur setningunni merkingu.`,
    base: 8, lvl: levelFor(P, x.lvl), cell: "orð:samhengi", word: right ? wordKey(right.o, right.c) : null,
    tags: ["vocab"], miss: ["merking"], bonus: right,
  });
}

/* ---------- the window of a vocabulary list -----------
 *
 * `pickVocab` (shared.js) asks within the band's window of rarity and widens
 * only when NOTHING in it may be asked. For a list whose items are few at a
 * level — or_myndun had two pairs at level 1, or_samhengi three items at
 * level 5 — a pupil at that band met the same handful again and again. Here
 * the window is the items nearest the band by level, at least
 * VOCAB_FLOOR of them (shared.js `nearBand`); within it one at random, not
 * the word the last question asked in this type (#10). */
const VOCAB_FLOOR = 150;
function nearVocab(view, rng, items, lvlOf, wordOf, maxBand = 5, floor = VOCAB_FLOOR) {
  const b = Math.min(bandFor(view, "ordaford"), maxBand);
  const near = nearBand(items, lvlOf, b, floor);
  /* every item of the window on the band's own rank, so `pickVocab` keeps
     them all in its first tier */
  return pickVocab(view, rng, near, () => RANK_CAP[b], wordOf, maxBand);
}

/* The graded meaning question (#11, DLD-PLAN §1 "Meaning question"): the
   word, and three sentences that all hold it. In one it means what it
   means; in the other two it stands where another word belongs (*Hún hellti
   afleiðingu í glasið*). A pupil who knows the word sees one sentence and two
   pieces of nonsense; one who does not sees three sentences that look alike.

   Every sentence is written down, item by item, in
   content/ordafordi/merking.tsv — nothing is put together here. An earlier version tried
   to make "this noun does not fit this sentence" out of noun classes for
   or_samhengi and reading the output killed it (see `ordContext` above), and
   the lists of nouns that "cannot fit" a word-in-context frame, read back as
   sentences, hold *Ég keypti sokka í blómabúðinni* — odd, and no misuse of
   *sokkur*. So the everyday nouns here are the pairs from those lists that
   ARE category errors, picked by hand (the build holds each to the list it
   came from), and the LÍNO-2 words have sentences of their own.

   Recognition, not recall (CONTEXT.md): the word is shown. The free-text
   "Hvað þýðir orðið?" (`taskMeaning`) is still the rescue drill's and, once
   the server grades it (#48), the session's; this is the one the app can
   judge, so it counts.

   The window is the items nearest the band by level, at least MEANING_FLOOR
   of them: everyday nouns at þyngd 1–2, the common academic words from 3,
   the abstract ones and the verbs from 4. */
const MEANING_FLOOR = 12;
export function ordMeaning(lex, view, rng) {
  const P = view.policy;
  const v = nearVocab(view, rng, EX.meaningChoice, (y) => y.lvl, (y) => wordKey(y.o, y.c), 5, MEANING_FLOOR);
  if (!v) return null;
  const x = v.x;
  const wrong = shuffle(x.w, rng).slice(0, 2);
  const entry = lex.lookup(x.o, x.c);
  const notHere = `Hér stendur *${x.o}* þar sem annað orð á heima, svo að setningin verður merkingarlaus.`;
  return built({
    type: "choice", skill: "ordaford", s: null,
    title: "Merking orðs", question: `Í hvaða setningu er orðið *${x.o}* notað rétt?`,
    options: shuffle([x.r, ...wrong], rng), answer: x.r,
    /* The definition is the item's own (`x.d`, the sense the right sentence
       means), never the word's first sense — as in `ordContext`. */
    why: (x.d ? `*${x.o}*: ${x.d}${/[.!?]$/.test(x.d) ? "" : "."} ` : "") + "Í hinum tveimur setningunum passar orðið ekki.",
    whyNot: Object.fromEntries(wrong.map((w) => [w, notHere])),
    base: 8, lvl: levelFor(P, x.lvl), cell: "orð:merking", word: wordKey(x.o, x.c),
    tags: ["vocab"], miss: ["merking"], bonus: entry || null,
  });
}

/* Word formation, every pair checked in the lexicon (both words in BÍN) and,
   where the dictionary defines the derived word, against that definition:
   *óheppinn* is defined with "ekki", *kennari* with "kennir", *æfing* with
   "æfa", *heppni* with "heppinn". Five kinds (the
   last two and the agents in *-andi* were added so that a band has enough
   to choose among):
     neg    ó- makes the opposite             heppinn – óheppinn
     agent  -ari, -andi: who does it           kenna – kennari, nema – nemandi
     ing    -ing, -un: the doing of it         æfa – æfing, mennta – menntun
     lega   -legur → -lega: the adverb         venjulegur – venjulega
            (the adverbs are not in the lexicon, which holds the words texts
            used: build_exercises.py takes them from BÍN, EX.formation)
     ni     -inn → -ni: the quality            forvitinn – forvitni */
let FORM_CACHE = null;
/** The pairs each kind asks about, { neg, agent, ing, lega, ni } (also read
    by tests/content/worked-examples.test.js: an example must not be one of them). */
export function formationPairs(lex) {
  if (FORM_CACHE && FORM_CACHE.lex === lex) return FORM_CACHE;
  const neg = [], agent = [], ing = [], lega = [], ni = [];
  for (const w of lex.adjectives) {
    if (!w.o.startsWith("ó") || w.o.length < 5 || !w.d) continue;
    const base = lex.lookup(w.o.slice(1), "lo");
    if (base && base.r <= 2500 && /\bekki\b/.test(w.d)) neg.push({ from: base, to: w });
  }
  for (const w of lex.byClass.kk || []) {
    const m = w.o.match(/^(.+)(ari|andi)$/);
    if (!m || !w.d || !["job", "person", "child"].includes(w.s)) continue;
    const v = lex.lookup(m[1] + "a", "so");
    const f3 = v && (v.forms["GM-FH-NT-3P-ET"] || [])[0];
    if (v && f3 && (w.d.includes(f3) || w.d.includes(v.o))) agent.push({ from: v, to: w, f3, sfx: "-" + m[2] });
  }
  for (const w of lex.byClass.kvk || []) {
    if (!/(ing|un)$/.test(w.o) || !w.d) continue;
    const stem = w.o.replace(/(ing|un)$/, "");
    const v = lex.lookup(stem + "a", "so");
    if (v && v.r <= 4000 && w.d.includes(v.o)) ing.push({ from: v, to: w, sfx: w.o.endsWith("ing") ? "-ing" : "-un" });
  }
  for (const y of (EX.formation && EX.formation.lega) || []) {
    const from = lex.lookup(y.from, "lo");
    /* the adjective must be in this pupil's lexicon (the coarse-word filter) */
    if (from) lega.push({ from, to: { o: y.to, c: "ao", r: from.r }, lexTo: false });
  }
  for (const w of lex.byClass.kvk || []) {
    if (!w.o.endsWith("ni") || !w.d) continue;
    const from = lex.lookup(w.o.slice(0, -2) + "inn", "lo");
    if (from && w.d.includes(from.o)) ni.push({ from, to: w });
  }
  FORM_CACHE = { lex, neg, agent, ing, lega, ni };
  return FORM_CACHE;
}
const FORM_KINDS = ["neg", "agent", "ing", "lega", "ni"];

/* The prompt does not name the prefix or the suffix: "Búðu til andheiti
   með forskeytinu ó-: kurteis → ?" gave the answer away. The affix is the
   hint (Vísbending, which costs some XP), and every answer that is right is
   accepted: for kurteis both ókurteis and dónalegur. */
export function ordFormation(lex, view, rng) {
  const P = view.policy;
  const F = formationPairs(lex);
  /* One window over all five kinds (`nearVocab`): the pairs nearest the
     band by how rare the rarer word is in its class (shared.js
     `classRankLevel`). Then a kind, weighed by how many pairs of it the
     window holds to the power ¾: the 165 adverbs do not crowd out the rest,
     and an adverb still comes up nearly as often as a pair of a small kind. */
  const lvlOf = (y) => classRankLevel(pairRank(y.from, y.to));
  const all = FORM_KINDS.flatMap((k) => F[k].map((y) => ({ ...y, kind: k })));
  if (!all.length) return null;
  const b = Math.min(bandFor(view, "ordaford"), 5);
  const near = nearBand(all, lvlOf, b, VOCAB_FLOOR);
  const kind = wpick(FORM_KINDS, (k) => near.filter((y) => y.kind === k).length ** 0.75, rng);
  const v = nearVocab(view, rng, near.filter((y) => y.kind === kind), lvlOf,
    (y) => (y.lexTo === false ? wordKey(y.from.o, y.from.c) : wordKey(y.to.o, y.to.c)));
  if (!v) return null;
  const x = v.x;
  let answers = [x.to.o];
  if (kind === "neg") answers = [x.to.o, ...synonymsOf(x.to.o, "lo"), ...antonymsOf(x.from.o, "lo")];
  /* "Myndaðu nafnorð af sögninni *byrja*": *byrjun* and *byrjandi* are both
     nouns made from it; *leika*: *leikari* and *leikandi* both play. Every
     noun the lexicon makes from the verb is accepted for either prompt. */
  if (kind === "ing") answers = [x.to.o, ...[...F.ing, ...F.agent].filter((y) => y.from === x.from).map((y) => y.to.o)];
  if (kind === "agent") answers = [x.to.o, ...F.agent.filter((y) => y.from === x.from).map((y) => y.to.o)];
  answers = [...new Set(answers)];
  const text = {
    neg: [`Skrifaðu **andheiti** orðsins *${x.from.o}*: ___`, "Prófaðu forskeytið **ó-**.",
      "Forskeytið *ó-* snýr merkingunni við: *heppinn – óheppinn*."],
    agent: [`Sá sem *${x.f3}*${x.from.o === "eiga" ? " eitthvað" : ""} er ___ (nafnorð).`, `Nafnorðið endar á **${x.sfx}**.`,
      "Viðskeytin *-ari* og *-andi* mynda nafnorð um þann sem gerir eitthvað: *kenna – kennari*, *nema – nemandi*."],
    ing: [`Myndaðu nafnorð af sögninni *${x.from.o}*: ___`, `Notaðu viðskeytið **${x.sfx}**.`,
      "Viðskeytin *-ing* og *-un* mynda nafnorð af sögnum: *æfa – æfing*, *mennta – menntun*."],
    lega: [`Myndaðu **atviksorð** af lýsingarorðinu *${x.from.o}*: ___`, "Atviksorðið endar á **-lega**.",
      "Af lýsingarorðum sem enda á *-legur* eru mynduð atviksorð sem enda á *-lega*: *venjulegur – venjulega*, *skemmtilegur – skemmtilega*."],
    ni: [`Myndaðu **nafnorð** af lýsingarorðinu *${x.from.o}*: ___`, "Nafnorðið endar á **-ni**.",
      "Af lýsingarorðum sem enda á *-inn* eru mynduð nafnorð sem enda á *-ni*: *heppinn – heppni*, *forvitinn – forvitni*."],
  }[kind];
  const others = answers.slice(1);
  /* The adverb has no entry of its own: the adjective is the word the
     question is filed under and shown with. */
  const entry = x.lexTo === false ? x.from : x.to;
  return built({
    /* `kind` chooses the worked example (core/examples.js, issue #146): an
       andheiti example does not show how to make a doer of a verb. */
    type: "gap", skill: "ordaford", mode: "free", kind, s: null, i: -1, prompt: text[0],
    cue: null, answers, m: null, paradigm: null,
    title: "Orðmyndun", hint: null, tip: text[1],
    why: `${text[2]}${entry.d ? ` *${entry.o}*: ${entry.d}${/[.!?]$/.test(entry.d) ? "" : "."}` : ""}`
      + (others.length ? ` Líka rétt: ${others.map((o) => `*${o}*`).join(", ")}.` : ""),
    /* labelled by how rare the rarer word of the pair is in its class */
    base: 9, lvl: levelFor(P, lvlOf(x)), cell: "orð:myndun-" + kind,
    word: wordKey(entry.o, entry.c), tags: ["wordform"], missOther: ["ordmyndun"],
    bonus: entry,
  });
}

/** Odd one out: three nouns of one kind and one of a kind far from it.

    The explanation was "*a, b, c* eru öll ${KIND}", which
    agrees with almost nothing: "eru öll drykkir", "eru öll matur". It is now
    built from two fixed phrases per kind that are right whatever the words:
    "*hundur*, *köttur* og *hestur*: þetta eru allt dýr. *Stóll* er ekki dýr."
    After "þetta" the verb agrees with what follows: "þetta eru allt dýr"
    (plural), "þetta er allt matur" (a mass noun, singular). `sg` is the kind
    in the singular, said of the odd word, which is never of the kind. */
const KIND = {
  animal: { all: "eru allt dýr", sg: "dýr" },
  drink: { all: "eru allt drykkir", sg: "drykkur" },
  food: { all: "er allt matur", sg: "matur" },
  vehicle: { all: "eru allt farartæki", sg: "farartæki" },
  clothing: { all: "eru allt föt", sg: "flík" },
  furniture: { all: "eru allt húsgögn", sg: "húsgagn" },
  body: { all: "eru allt líkamshlutar", sg: "líkamshluti" },
  plant: { all: "eru allt plöntur", sg: "planta" },
  job: { all: "eru allt starfsheiti", sg: "starfsheiti" },
  weather: { all: "eru allt veðurfyrirbæri", sg: "veðurfyrirbæri" },
  building: { all: "eru allt byggingar", sg: "bygging" },
};
/* Kinds far enough apart that the odd word cannot be one of the three's
   kind. Body parts and food or drink are not: *lifur*, *tunga* and *hjarta*
   are eaten, and "Lifur er ekki matur" is false (review M2). */
const ODD_FAR = {
  animal: ["furniture", "vehicle", "clothing", "drink", "building", "weather"],
  drink: ["animal", "vehicle", "clothing", "furniture", "building", "job"],
  food: ["vehicle", "clothing", "furniture", "building", "job", "weather"],
  vehicle: ["animal", "drink", "food", "clothing", "body", "plant", "job"],
  clothing: ["animal", "drink", "food", "vehicle", "furniture", "plant", "weather"],
  furniture: ["animal", "drink", "food", "clothing", "body", "plant", "weather", "job"],
  body: ["vehicle", "furniture", "building", "weather", "job"],
  plant: ["vehicle", "clothing", "furniture", "body", "building", "drink", "job"],
  job: ["drink", "food", "vehicle", "clothing", "furniture", "plant", "weather"],
  weather: ["animal", "food", "vehicle", "clothing", "furniture", "body", "job"],
  building: ["animal", "drink", "food", "clothing", "body", "plant", "weather", "job"],
};
/* Nouns of a kind (pipeline/noun_classes.py) that are not what the sentence
   says they are, read one by one. The classes are
   made for generated sentences, where a mirror stands where a sofa stands;
   here the label is a claim. Never used in this question, in either role:
   - the kind's own name or a word for the whole (*dýr*, *matur*, *drykkur*,
     *bygging*, *líkami*, *planta*, *farartæki*, *fatnaður*, *veður* …);
   - a second spelling of one word (*baðkar/baðker*, *kisa/kisi*,
     *hauskúpa/höfuðkúpa*; *kló* is two nouns, the claw and the toilet);
   - what is not of the kind: appliances, bedding, rugs and the bath are
     not húsgögn; tears, sweat, saliva, flesh, skin, hair, a fingerprint and
     fish skin (*roð*) are not líkamshlutar, nor (here) the parts only animals
     have; a mushroom, seaweed and the parts of a plant (leaf, root, seed,
     grain, needles) are not plöntur; darkness, heat, light, a wave, a flood,
     steam, climate and an earthquake are not veðurfyrirbæri; a home, a
     collection (*safn*), a notepad-or-block (*blokk*) and a summer school are
     not byggingar; a caravan and a cart (*kerra*, also a pram) not farartæki;
   - a word whose everyday sense here is not its usual one (*sneið*, *beygla*,
     *greni* the fox's den, *rif* the reef, *leggur*, *armur*, *bumba* the drum). */
const ODD_SKIP = Object.fromEntries(Object.entries({
  animal: "dýr gæludýr kisi",
  drink: "drykkur",
  food: "matur máltíð sneið beygla",
  vehicle: "farartæki ökutæki hjólhýsi kerra",
  clothing: "fatnaður flík skór stígvél",
  furniture: "spegill ísskápur ofn frystir eldavél þvottavél þurrkari örbylgjuofn teppi koddi sæng dýna motta baðkar baðker",
  body: "líkami líffæri skrokkur kroppur búkur tár sviti munnvatn hold skinn húð roð taug sin fingrafar hár skegg "
    + "yfirvaraskegg skalli tagl vængur kló stél loppa rófa hali sporður goggur uggi vömb hauskúpa höfuðleður rif leggur "
    + "armur bumba",
  plant: "planta jurt sveppur þörungur korn fræ lauf barr sproti rót grasker kjarr greni",
  job: "",
  weather: "veður myrkur hiti alda hitastig loftslag sólarljós jarðskjálfti dagsljós gufa flóð birta brim bylgja skin "
    + "flóðbylgja hlýja ylur",
  building: "bygging heimili safn skýli blokk sumarskóli",
}).map(([k, v]) => [k, new Set(v.split(" ").filter(Boolean))]));
/** Whether noun `w` may stand in this question as one of kind `k`. */
export const oddMember = (w, k) => !!KIND[k] && w.s === k && !w.nx && !ODD_SKIP[k].has(w.o)
  && !!(w.forms && w.forms.NFET);
export const ODD_KINDS = Object.keys(KIND);
/* The words come from the band's window of rarity: at least one of the four
   from inside it when the kind has one, the rest from anything commoner.
   Formerly all four came from one cap of 600 + 500 × band, and a noun's
   rank (its place among the nouns) never goes above about 1,400 — so from
   þyngd 2 on every question drew from all of them alike.
   The windows are counted among the nouns of the eleven kinds themselves
   (#9): the commonest 82, 151, 220, 300 of them, then all (70 until the
   nouns' groups were gone over in December 2026). They used to be
   ranks among all nouns (shared.js `CLASS_RANK_CAP`, 150/350/600/950), which
   held exactly those numbers of kind nouns until LÍNO-2 lifted academic
   nouns — none of them of a kind — into the same ranks, and the commonest
   150 nouns then held 57 kind nouns instead of 70 (134 different questions
   at þyngd 1 where a band should have 150 to choose among). Counted among
   the kind nouns, a
   window no longer moves when an unclassed word is lifted. The question is
   labelled by its rarest word, on the same count. */
export const ODD_WINDOW = [0, 82, 151, 220, 300, Infinity];
/** The kind nouns of the lexicon, commonest first, with their place: a Map
    word → 1, 2, … Ties on rank are broken by lemma and class, so the order
    is the same on every run. Kept per lexicon. */
const oddPlaces = new WeakMap();
function oddPlace(lex) {
  let m = oddPlaces.get(lex);
  if (m) return m;
  const list = lex.nouns.filter((w) => oddMember(w, w.s))
    .sort((a, b) => a.r - b.r || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0) || (a.c < b.c ? -1 : a.c > b.c ? 1 : 0));
  m = new Map(list.map((w, i) => [w, i + 1]));
  oddPlaces.set(lex, m);
  return m;
}
const oddLevel = (n) => { let L = 1; while (L < 5 && n > ODD_WINDOW[L]) L++; return L; };
export function ordOdd(lex, view, rng) {
  const P = view.policy;
  const b = Math.min(bandFor(view, "ordaford"), 5);
  const cap = ODD_WINDOW[b], floor = ODD_WINDOW[b - 1];
  const place = oddPlace(lex);
  /* The odd one out may be a band rarer than the three it stands out from:
     the eleven kinds hold only some eighty nouns among
     the commonest 150, and a pupil at þyngd 1 kept meeting the same eighty.
     The group of three stays in the band's window. */
  const capOdd = ODD_WINDOW[Math.min(b + 1, 5)];
  const by = {}, byOdd = {};
  lex.nouns.forEach((w) => {
    const n = place.get(w);
    if (!n) return;
    if (n <= cap) (by[w.s] ||= []).push(w);
    if (n <= capOdd) (byOdd[w.s] ||= []).push(w);
  });
  const kinds = ODD_KINDS.filter((k) => (by[k] || []).length >= 3);
  const rare = (list) => list.filter((w) => place.get(w) > floor);
  for (let k = 0; k < 10; k++) {
    const A = pick(kinds, rng);
    if (!A) return null;
    const Bs = ODD_FAR[A].filter((x) => (byOdd[x] || []).length);
    if (!Bs.length) continue;
    /* One of the three from the window if the kind has one there; else the
       odd one out from it, if its kind has. */
    const inA = rare(by[A]);
    const first = inA.length ? pick(inA, rng) : null;
    const three = [first, ...shuffle(by[A].filter((w) => w !== first), rng)].filter(Boolean).slice(0, 3);
    const B = byOdd[pick(Bs, rng)];
    const odd = pick(!first && rare(B).length ? rare(B) : B, rng);
    return built({
      type: "choice", skill: "ordaford", s: null,
      title: "Hvert á ekki heima í hópnum?", question: "Þrjú orðanna eiga eitthvað sameiginlegt. Hvert á **ekki** heima í hópnum?",
      options: shuffle([...three, odd].map((w) => w.o), rng), answer: odd.o,
      why: `*${three[0].o}*, *${three[1].o}* og *${three[2].o}*: þetta ${KIND[A].all}. `
        + `*${cap1(odd.o)}* er ekki ${KIND[A].sg}.`,
      defs: [odd].filter((e) => e.d),
      base: 7, lvl: levelFor(P, oddLevel(Math.max(...[odd, ...three].map((w) => place.get(w))))),
      cell: "orð:útundan", word: wordKey(odd.o, odd.c),
      tags: ["vocab"], miss: ["merking"], bonus: odd,
    });
  }
  return null;
}

/* or_eigin (#37), or_setning and or_tengsl (#38): a LÍNO-2 word the task
   can be made for, the words in learning a share of the time
   (`pickAskable`). A review or a drill asks about one word: that word, or
   nothing. */
const POOLS = new Map();
function linoPool(lex, make) {
  let byLex = POOLS.get(make);
  if (!byLex) { byLex = new WeakMap(); POOLS.set(make, byLex); }
  let pool = byLex.get(lex);
  if (!pool) {
    pool = lex.all.filter((x) => typeof x.lino === "number").map((x) => make(x)).filter(Boolean);
    byLex.set(lex, pool);
  }
  return pool;
}
/** A fresh copy of a pooled task: a builder hands out a task the session may write on. */
const fresh = (t) => built({ ...t, read: { ...t.read, context: { ...t.read.context } } });
const lino = (make) => (lex, view, rng) => {
  const pool = linoPool(lex, make);
  const asked = view.askedWord();
  const t = asked ? pool.find((x) => x.word === `${asked.o}|${asked.c}`) || null
    : pickAskable(view, pool, (x) => x.word, rng);
  return t ? fresh(t) : null;
};
const makeEigin = (w) => eiginTask(w);
const ordOwn = lino(makeEigin);
const ordOwnSentence = lino((w) => setningTask(w));
const ordLinks = lino((w) => tengslTask(w));

/* or_skyring (#38): the meaning question, graded by the server against the
   word's ÍNO sense (the rubric of or_eigin). As the free-text `meaning`
   does, it asks first about a word met in this session — any word with a
   trusted definition, of any frequency — and otherwise about a LÍNO-2 word. */
const asSkyring = (t) => ({ ...t, typeId: "or_skyring" });
export function ordMeaningRead(lex, view, rng) {
  const asked = view.askedWord();
  if (asked) {
    const w = lex.lookup(asked.o, asked.c);
    const t = w && `${w.o}|${w.c}` === `${asked.o}|${asked.c}` ? eiginTask(w) : null;
    return t ? fresh(asSkyring(t)) : null;
  }
  const seen = new Set(((view.sess && view.sess.seen) || []).slice(-14));
  const nearby = seen.size ? lex.all.filter((x) => seen.has(x.o)).map((x) => eiginTask(x)).filter(Boolean) : [];
  const t = pickAskable(view, nearby, (x) => x.word, rng) || pickAskable(view, linoPool(lex, makeEigin), (x) => x.word, rng);
  return t ? fresh(asSkyring(t)) : null;
}

/** The builders of this category, by question type id. What each type is —
   its name, renderer, tags, bands and weight — is declared in
   core/catalogue.js; tasks/registry.js joins the two.
   @type {Record<string, import("../types").Builder>} */
export const BUILDERS = {
  meaning: { build: taskMeaning },
  or_heiti: { build: ordSynAnt },
  or_samhengi: { build: ordContext },
  or_myndun: { build: ordFormation },
  or_utundan: { build: ordOdd },
  or_eyda: { build: recallGap, ready: recallReady },
  or_merking: { build: ordMeaning },
  or_eigin: { build: ordOwn },
  or_skyring: { build: ordMeaningRead },
  or_setning: { build: ordOwnSentence },
  or_tengsl: { build: ordLinks },
  /* #247: idioms, proverbs and fixed phrases (tasks/ordtok.js) */
  or_ordtak: { build: ordIdiom },
  or_malshattur: { build: ordProverb },
  or_samband: { build: ordPhraseGap },
  /* #247: compounds, word parts and sound changes (tasks/ordhlutar.js) */
  or_samsetning: { build: ordCompound },
  or_lidir: { build: ordCompoundParts },
  or_ordhluti: { build: ordWordPart },
  or_hljodbreyting: { build: ordSoundChange },
  or_skylt: { build: ordRelated },
};
