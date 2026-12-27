// @ts-check
/* What the category files share: the random source, the weight of a word
   (`wordWeight` — the view's `pickWord` draws by it, tasks/view.js), sentence
   pools, the curriculum gate, and the small text helpers.

   Nothing here knows about any one category. A helper used by one category
   only lives in that category's file; the two BUILDERS that more than one
   category asks for are in files of their own (cloze.js, tap.js). */

import { readMark, isStyfdur } from "../core/marks.js";
import { bandOf, diffOf, hardnessWeight } from "../core/difficulty.js";
import { skillLevel } from "../core/progress.js";
import { wordKey } from "../core/state.js";
import { wordRecord } from "../core/wordknowledge.js";

/** @typedef {import("../types").View} View */
/** @typedef {import("../types").Rng} Rng */
/** @typedef {import("../types").Policy} Policy */
/** @typedef {import("../types").State} State */
/** @typedef {import("../types").Lexicon} Lexicon */

/* ---------- the random source -------------------------------------------
 *
 * Every draw a builder makes goes through `rng`, which is passed in. There is
 * no default on purpose: a call that forgets it fails at once ("rng is not a
 * function") instead of quietly falling back on the global generator and
 * making a duel's questions differ between two browsers. That generator is
 * not named anywhere in this folder — tests/tasks/purity.test.js greps for it, and
 * builds every type with it taken away. */

/** One item of `a`. @template T @param {readonly T[]} a @param {Rng} rng @returns {T} */
export const pick = (a, rng) => a[Math.floor(rng() * a.length)];

/** A whole number from 0 up to (not including) n.
    @type {(n: number, rng: Rng) => number} */
export const randInt = (n, rng) => Math.floor(rng() * n);

/** One item, chosen with weight `wf(item)` (never quite 0).
    @template T @param {readonly T[]} items @param {(x: T) => number} wf
    @param {Rng} rng @returns {T} */
export function wpick(items, wf, rng) {
  const total = items.reduce((s, i) => s + Math.max(wf(i), 1e-4), 0);
  let r = rng() * total;
  for (const i of items) { r -= Math.max(wf(i), 1e-4); if (r <= 0) return i; }
  return items[items.length - 1];
}

/** A shuffled copy.
    @template T @param {Iterable<T>} a @param {Rng} rng @returns {T[]} */
export function shuffle(a, rng) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

/* ---------- the curriculum gate ------------------------------------------ */

/* The one gate every cell goes through: the policy, plus the one cell the
 * program never teaches — the shortened imperative (core/marks.js). */
/** @type {(P: Pick<Policy, "mark">, m: ?string) => boolean} */
export const askable = (P, m) => !!m && !isStyfdur(m) && P.mark(m);

/** The band this skill may run at, never above what the policy permits.
    @type {(view: View, skill: string) => number} */
export const bandFor = (view, skill) => Math.min(bandOf(view.sess, skill), view.policy.maxLevel);

/** A level this child may meet: the item's own, or the nearest allowed.
    @type {(P: Pick<Policy, "level"|"levels">, want: number) => number} */
export const levelFor = (P, want) => (P.level(want) ? want
  : P.levels.reduce((b, x) => (Math.abs(x - want) < Math.abs(b - want) ? x : b), P.levels[0]));

/** Sentences at about the right difficulty AND at a difficulty this child is
   allowed to meet. The band is clamped to the policy's ceiling, so a class that
   is only working at þyngd 1-2 never has the band drift above it however well
   the child does.
   @param {Lexicon} lex @param {View} view @param {string} skill @param {number} [maxLvl] */
export const sentPool = (lex, view, skill, maxLvl) => {
  const P = view.policy;
  const b = Math.min(maxLvl ?? bandOf(view.sess, skill), P.maxLevel);
  const allowed = lex.sentences.filter((s) => P.level(s.lvl));
  const p = allowed.filter((s) => s.lvl <= b && s.lvl >= b - 1);
  return p.length ? p : allowed.filter((s) => s.lvl <= b);
};

/* ---------- choosing by difficulty --------------
 *
 * About twenty question types built the same questions at þyngd 1 and 5:
 * the hand-written ones (every item of pipeline/exercises.py now carries a level,
 * judged by the rule written there) and a few that drew from the whole
 * sentence bank. These two choose what is near the band instead.
 *
 * `nearBand` keeps the items at the band and one level below it — the same
 * window as `sentPool` — and widens one level each way until at least `min`
 * are left, so a small list never shrinks to one item repeated, and a band
 * the list has nothing at borrows from its neighbours rather than from
 * anywhere. The band is first brought down to the highest level the list
 * has: a list that stops at 3 is the same list at þyngd 4, 5, 6 and 7. */

/** The items near `band` by `lvlOf`, at least `min` of them if there are.
    @template T @param {T[]} items @param {(x: T) => number} lvlOf
    @param {number} band @param {number} [min] @returns {T[]} */
export function nearBand(items, lvlOf, band, min = 4) {
  if (items.length <= min) return items;
  const top = Math.max(...items.map(lvlOf));
  const b = Math.min(band, top);
  for (let r = 0; r <= 6; r++) {
    const got = items.filter((x) => { const l = lvlOf(x); return l >= b - 1 - r && l <= b + r; });
    if (got.length >= min) return got;
  }
  return items;
}

/**
 * Hand-written items (data/exercises.js, each with its `lvl`) for this
 * pupil now: of a level the policy allows (if any is), not asked yet in this
 * visit (if any is left — `fresh` below), near the band of `skill`. A
 * builder picks one of what this returns, and labels the question with the
 * item's own level (`levelFor`).
 *
 * @template {{lvl: number}} T
 * @param {View} view @param {string} skill @param {T[]} items
 * @param {((x: T) => string)|null} key @param {number} [min] @returns {T[]}
 */
export function itemsForBand(view, skill, items, key, min = 4) {
  if (!items.length) return items;
  const P = view.policy;
  const allowed = items.filter((x) => P.level(x.lvl));
  const pool = allowed.length ? allowed : items;
  const seen = new Set(view.sess.exSeen || []);
  const unseen = key ? pool.filter((x) => !seen.has(key(x))) : pool;
  return nearBand(unseen.length ? unseen : pool, (x) => x.lvl, bandFor(view, skill), min);
}

/**
 * One hand-written item to ask now (#247): the very item a review asks for
 * (`force.item`); else an item of the cell a review or a duel asks for — or
 * nothing, if the list has none of that cell; else one of `itemsForBand`.
 * The step every builder on a hand-written list of its own takes first.
 *
 * @template {{lvl: number}} T
 * @param {View} view @param {string} skill @param {T[]} items
 * @param {(x: T) => string} keyOf  what `FX.exSeen` and `task.item` carry
 * @param {(x: T) => string} cellOf @param {Rng} rng @param {number} [min]
 * @returns {?T}
 */
export function pickItem(view, skill, items, keyOf, cellOf, rng, min = 4) {
  const want = forcedItem(view);
  if (want) return items.find((x) => keyOf(x) === want) || null;
  const mine = forcedCell(view) ? items.filter((x) => cellOf(x) === forcedCell(view)) : items;
  if (!mine.length) return null;
  return pick(itemsForBand(view, skill, mine, keyOf, min), rng);
}

/* ---------- a review (tasks/review.js) -----------------------------
 *
 * A review asks for one cell, one word, or both (tasks/view.js). The word is
 * the view's strict `mustAsk`, as in a rescue drill, and the view hands it
 * over (`pickWord`, `askedWord`). These read the rest (`view.force`). A builder that honours a forced cell builds that
 * cell or returns null. */

/** The cell a review asks for, or null. @type {(view: View) => ?string} */
export const forcedCell = (view) => (view.force && view.force.cell) || null;
/** The hand-written item a review asks for, or null. @type {(view: View) => ?string} */
export const forcedItem = (view) => (view.force && view.force.item) || null;
/** May this cell be built? Always, unless a review asks for another.
    @type {(view: View, m: string) => boolean} */
export const cellWanted = (view, m) => !forcedCell(view) || forcedCell(view) === m;

/* ---------- choosing a word ---------------------------------------------- */

/* The frequency cap is a SHARE of the pool, not a rank: a fixed rank chosen
 * for 310 adjectives covered a fifth as much once there were 957. The shares
 * reproduce the old selection for a beginner and follow the corpus. */

/** The top `share` of the pool by frequency. An empty pool -> the whole pool.
    `rankOf` reads the rank of an item that is not itself a lexicon entry
    (no_beyging's pool is `{ n, kind, trap }`). Formerly such a pool had
    no `.r`, nothing passed the filter, and the whole pool came back: the
    cap did nothing and nobody noticed. An item without a rank now throws. */
export function topByRank(pool, share, rankOf = (x) => x.r) {
  if (!pool.length) return pool;
  const cut = Math.max(20, Math.ceil(pool.length * Math.min(1, share)));
  const out = pool.filter((x) => {
    const r = rankOf(x);
    if (typeof r !== "number") throw new TypeError("topByRank: an item without a frequency rank");
    return r <= cut;
  });
  return out.length ? out : pool;
}

/** A share that grows with skill level. Level 1 -> `base`, each level adds `step`. */
export const shareForLevel = (L, base, step) => Math.min(1, base + step * (Math.max(1, L) - 1));

/** Per-word key for a parsed sentence token.
 *
 * Never `wordKey(t.l, t.x)`: Greynir's short code for a noun is `no`, which is
 * not a class the lexicon or the collection knows, so those words were filed
 * under a key nothing could ever look up. See `entryForToken` in core/lexicon.js.
 * Returns `null` when the token has no lexicon entry, and `record()` then keeps
 * no per-word statistics — which is right, since there is no word to keep them
 * against. */
export function tokenKey(lex, t) {
  const e = lex.entryForToken(t);
  return e ? wordKey(e.o, e.c) : null;
}

/** The key of a word given by lemma and class, or null if the lexicon lacks it. */
export const lexWord = (lex, l, c) => { const w = lex.lookup(l, c); return w ? wordKey(w.o, w.c) : null; };

/* `cut` splits a class into common words (full weight) and the tail (0.15).
   The number was 60 + L*60 when there were 1,244 nouns; it is a scaling of the
   same proportion now, so the tail does not become proportionally larger as
   the corpus grows. It depends on the lexicon alone, so it is worked out once
   per lexicon and kept here — not on the state, which a builder may not
   write to. */
const RANK_CUT = new WeakMap();
function rankCut(lex, cls) {
  const size = () => Math.ceil(Math.max(400, ((lex && lex.byClass && lex.byClass[cls]) || []).length) * 0.39);
  if (!lex || typeof lex !== "object") return size();
  let m = RANK_CUT.get(lex);
  if (!m) RANK_CUT.set(lex, (m = {}));
  return (m[cls] ??= size());
}

/* ---------- the second axis: hard words, hard cells -------------
 *
 * The level a skill runs at chooses the sentence (`sentPool`) and
 * also how irregular the word may be and how hard the cell: see "the
 * second axis" at the top of core/difficulty.js. Both helpers return a
 * factor in [HARD_FLOOR, 1] to multiply into a weight (or to use as the odds
 * of keeping a draw); neither ever returns 0, so nothing is starved. */

/** The level the second axis reads: the skill's live level, in halves, never
    above what the policy permits (as `bandFor`, but not rounded).
    @type {(view: View, skill: string) => number} */
export const axisLevel = (view, skill) =>
  Math.min(diffOf(view.sess, skill), view.policy.maxLevel ?? Infinity);

/** The factor for a word of this irregularity (`x.irr`, set by the build). */
export const wordEase = (view, x, skill) => hardnessWeight(axisLevel(view, skill), x.irr);

/** The factor for the cell with BÍN mark `m`. During a review the cell is
    given, not chosen, so every cell counts the same. */
export const cellEase = (lex, view, skill, m) =>
  (forcedCell(view) || !lex.cellHardness ? 1
    : hardnessWeight(axisLevel(view, skill), lex.cellHardness(m)));

/** The same factor WITHIN the case of `m`: the cell is scored against the
    bare singular of its own case (*hests* for *hestanna*), so only what the
    number and the article add counts — not the case itself.

    For a builder that has already decided how often each case is asked
    (the noun cloze: the dative and the genitive often, the
    nominative little). The cell table scores the genitive singular 3 and
    the dative 2, so `cellEase` alone put every genitive at its floor at
    þyngd 1 and the genitive fell back to the rarest case — undoing the cloze's odds.
    With this, a beginner is asked the genitive as often as the cloze wants,
    and mostly *hests*, *bókar*; *hestanna* stays rare until the level reaches
    it. A mark without a case, or without scores, counts 1. */
export function caseCellEase(lex, view, skill, m) {
  if (forcedCell(view) || !lex.cellHardness) return 1;
  const base = m.replace(/^(.*?(?:NF|ÞF|ÞGF|EF))(?:ET|FT)(?:gr)?$/, "$1ET");
  const h = lex.cellHardness(m), h0 = lex.cellHardness(base);
  if (h == null || h0 == null) return 1;
  return hardnessWeight(axisLevel(view, skill), 1 + Math.max(0, h - h0));
}

/** The weight of a word, for the view's word choice (tasks/view.js
    `pickByWord`; no builder calls this itself, #45): common words first, rarer as the skill level grows, regular
    words first and irregular ones as the level of the session grows, and
    words this child gets wrong come back sooner.
    @param {Lexicon} lex @param {View} view
    @param {{o: string, c: string, r: number, irr?: number}} x  a lexicon entry
    @param {string} skill @returns {number} */
export function wordWeight(lex, view, x, skill) {
  const { S, sess } = view;
  const L = skillLevel((S.skills[skill] || {}).xp || 0).level;
  const rec = wordRecord(S, wordKey(x.o, x.c)) || { c: 0, w: 0 };
  const seen = rec.c + rec.w;
  /* The smoother falloff below makes common words many times likelier within
     both halves of the pool — that, not the cap, is what ensures the child
     gets *kvöld* far more often than a rare word. */
  const cut = rankCut(lex, x.c);
  let base = x.r <= cut * (0.5 + 0.07 * L) ? 1 : 0.15;
  base *= 1 / (1 + x.r / 150);
  if (x.o.length > 9 && L < 4) base *= 0.5;
  if (seen >= 4 && rec.w === 0) base *= 0.35;
  if (seen > 0) base *= 1 + 2.2 * (rec.w / seen);
  if (sess.seen.slice(-6).includes(x.o)) base *= 0.2;
  /* Applied last and to everything above: a hard word a child got wrong
     still comes back sooner than a hard word they have not met. */
  base *= wordEase(view, x, skill);
  return base;
}

/** @type {(S: State, m: string) => number} */
export const cellWeight = (S, m) => {
  const c = S.cells[m] || { c: 0, w: 0 };
  const n = c.c + c.w;
  return n < 3 ? 3 : 1 + 4 * (c.w / n);
};

/** Every token in the sentence bank that is this word, as {s, i, t}. */
export function tokensOf(lex, view, entry, keep) {
  const P = view.policy;
  const key = wordKey(entry.o, entry.c);
  const out = [];
  lex.sentences.forEach((s) => {
    if (!P.level(s.lvl)) return;
    s.tok.forEach((t, i) => { if (keep(t) && tokenKey(lex, t) === key) out.push({ s, i, t }); });
  });
  return out;
}

/** Do all these cells hold the same form(s)? Four cells with the same word in
    them are not a declension (*hvaða*, *þriðju* × 4). */
export const sameInEveryCell = (w, cells) =>
  new Set(cells.map((c) => (w.forms[c.m] || []).join("|"))).size < 2;

/* ---------- text ---------------------------------------------------------- */

export const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const caseWord = (k) => ({ NF: "nefnifall", ÞF: "þolfall", ÞGF: "þágufall", ÞG: "þágufall", EF: "eignarfall" }[k] || k);
export const caseOf = (m) => { const f = readMark(m).fall; return f === "ÞG" ? "ÞGF" : f; };
export const PUNCT = new Set([".", ",", "!", "?", ";", ":"]);

/** A sentence every word of which has a class the build vouched for. */
export const clean = (s) => s.tok.every((t) => PUNCT.has(t.w) || (t.c && !t.rj));

/** Words or punctuation, with "___" as one token: a hand-written sentence in
    the same shape as a bank sentence, so one renderer draws both. */
export function textSentence(text) {
  const tok = (text.match(/___|[\p{L}\p{N}]+|[.,!?;:]/gu) || []).map((w) => ({ w }));
  return { s: { tok, t: text }, i: tok.findIndex((t) => t.w === "___") };
}

/* ---------- fixed phrases no word of which is asked for its class ----------
 *
 * The parse takes *af því að* apart (preposition, pronoun, conjunction); the
 * lessons, the conjunction questions and the clause questions teach it as ONE
 * samtenging. A pupil who has learnt that and calls *af* a samtenging would
 * be marked wrong by the program that taught it — and one who calls it a
 * forsetning has not read the lesson. *Af hverju* is one spurnarorð there in
 * the same way, *þess vegna* one tengiorð. In *á milli bílanna* and *kom mér á
 * óvart* the parse calls *á* an adverb with nothing after it, which no pupil
 * can see. A wrong question is worse than no question, so a question that asks
 * the CLASS of a word (orðflokkur, or the kind of an adverb) leaves every word
 * of these phrases out.
 *
 * *Því að* is not on the list: in the bank it is *trúa því að …*, where *því*
 * is a pronoun and the verb's object. */

/** The connectives of more than one word that open a clause, as they are
    taught; tasks/setningagerd.js names the opening of a clause by them. */
export const FIXED_CONNECTIVES = ["um leið og", "af því að", "vegna þess að", "til þess að", "enda þótt",
  "jafnvel þótt", "þangað til", "áður en", "eftir að", "á meðan", "fyrr en", "þó að", "svo að", "þar sem",
  "eins og", "af hverju"];
const FIXED_PHRASES = [...FIXED_CONNECTIVES, "þess vegna", "á milli", "á óvart"].map((p) => p.split(" "));

/** Sentence → for each token, the fixed phrase it is a word of, or null. */
const PHRASE_OF = new WeakMap();
function phrasesIn(s) {
  const hit = PHRASE_OF.get(s);
  if (hit) return hit;
  /** @type {(string|null)[]} */
  const of = s.tok.map(() => null);
  /* A token may be more than one word (*á meðan*): `at` says whose each is. */
  const at = [], words = [];
  s.tok.forEach((t, j) => String(t.w).toLowerCase().split(" ").forEach((w) => { words.push(w); at.push(j); }));
  for (const p of FIXED_PHRASES)
    for (let k = 0; k + p.length <= words.length; k++)
      if (p.every((w, n) => words[k + n] === w)) p.forEach((_, n) => { of[at[k + n]] = p.join(" "); });
  PHRASE_OF.set(s, of);
  return of;
}

/** The fixed phrase the token at `i` is a word of (*því* → "af því að"), or
    null. A builder that asks a word's class does not ask where this is set.
    @type {(s: {tok: {w: string}[]}, i: number) => ?string} */
export const fixedPhraseAt = (s, i) => phrasesIn(s)[i];

/* ---------- hand-written items: not the same one straight away ------------
 *
 * Recently asked hand-written items (data/exercises.js) are not asked again
 * straight away. `fresh` reads what the session remembers; the builder that
 * uses an item returns `FX.exSeen(key)` beside its task, and the item is
 * remembered when — and only when — the question is shown. */

/** @template T @param {View} view @param {(x: T) => string} key @param {T[]} list
    @returns {T[]} */
export function fresh(view, key, list) {
  const seen = view.sess.exSeen || [];
  const ok = list.filter((x) => !seen.includes(key(x)));
  return ok.length ? ok : list;
}

/* ---------- the vocabulary window -----------------------------------------
 *
 * Which item an Orðaforði question is about: the words get rarer as the
 * level rises. A word's rank is its place in the frequency list
 * (1 = commonest). The band picks a window of ranks and one item of it is
 * asked, at random; when nothing in it may be asked, the window widens,
 * commonest first, so a question still comes.
 *
 * What may not be asked is the word the last question asked in this type
 * (the spacing rule, #10, tasks/view.js). Until #10 a gate of days stood
 * here (core/spacing.js: never twice in a day, never within a week, new
 * words first, kept in `S.vocab`); DLD-PLAN §1 drops it, because a word
 * met again soon is a word learned, not a wasted question.
 *
 * Orðaforði only. Formerly two Töluorð types (to_samr, to_flt) went
 * through it too; numeral agreement is grammar, and they now use the
 * review queue and a same-session gate (tasks/toluord.js).
 *
 * Returns { x }, the item. */
export const RANK_CAP = [0, 700, 1500, 2600, 4000, 6000, 9000, Infinity];
/* A lexicon entry's `r` is its rank within its own class (the nouns run to
   about 1,400, the adjectives and verbs to about 1,000), not the place in
   the frequency list that RANK_CAP is measured on. Labelling a question by
   how rare its words are needs this scale: each step holds roughly a fifth
   of a class's common words, the last step the tail. */
export const CLASS_RANK_CAP = [0, 150, 350, 600, 950, Infinity];
/** The level, 1-5, of a word of this class rank. */
export const classRankLevel = (r) => { let L = 1; while (L < 5 && r > CLASS_RANK_CAP[L]) L++; return L; };
/**
 * @template T
 * @param {View} view @param {Rng} rng @param {T[]} items
 * @param {(x: T) => number} rankOf
 * @param {(x: T) => (string|null|(string|null)[])} wordOf  the `wordKey`(s)
 *        the item asks about, for the spacing rule
 * @param {number} [maxBand]
 * @returns {?{x: T}}
 */
/** The `wordKey`s an item gives, as a list. */
const keysOf = (w) => (Array.isArray(w) ? w : [w]);

export function pickVocab(view, rng, items, rankOf, wordOf, maxBand = 7) {
  if (!items.length) return null;
  /* `maxBand`: a list whose items stop at level 5 (or_samhengi, or_myndun)
     stays at band 5's window above it, instead of reaching the empty top
     window and widening back to everything. */
  const b = Math.min(bandFor(view, "ordaford"), maxBand);
  const cap = RANK_CAP[b] ?? Infinity, floor = b > 2 ? RANK_CAP[b - 2] : 0;
  const wrap = items.map((x) => ({ x, r: rankOf(x) }));
  const tiers = [wrap.filter((p) => p.r > floor && p.r <= cap), wrap.filter((p) => p.r <= cap)];
  RANK_CAP.slice(b + 1).forEach((c) => tiers.push(wrap.filter((p) => p.r <= c)));
  /* #13: an item about a word in learning may be asked whatever its rarity
     (`pickAskable` then draws it a share of the time). Nothing changes in a
     view without words in learning. */
  if (view.learning) {
    const mine = wrap.filter((p) => keysOf(wordOf(p.x)).some((k) => view.inLearning(k)));
    if (mine.length) tiers.forEach((t, i) => { tiers[i] = [...t, ...mine.filter((p) => !t.includes(p))]; });
  }
  for (const t of tiers) {
    const got = pickAskable(view, t, (p) => wordOf(p.x), rng);
    if (got) return { x: got.x };
  }
  return null;
}

/**
 * One of `items` at random, never one whose word (or one of whose words) the
 * last question asked in this type (the spacing rule, #10). Drawn from all of
 * them first, and again from the rest only if that draw is turned down: the
 * same odds as leaving it out, and the same draw as before #10 wherever the
 * rule is silent. Null, with nothing drawn, if no item may be asked.
 * @template T
 * @param {View} view @param {readonly T[]} items
 * @param {(x: T) => (string|null|undefined|(string|null|undefined)[])} wordOf
 * @param {Rng} rng @returns {T|null}
 */
export function pickAskable(view, items, wordOf, rng) {
  const ok = (x) => !keysOf(wordOf(x)).some((k) => view.justAsked(k));
  if (!items.some(ok)) return null;
  /* #13: the items about a word in learning a share of the time
     (tasks/view.js `preferLearning`; no number drawn outside ordinary practice). */
  if (view.learning) items = view.preferLearning(items, (x) => keysOf(wordOf(x)).some((k) => view.inLearning(k)), rng);
  const got = wpick(items, () => 1, rng);
  return ok(got) ? got : (wpick(items.filter(ok), () => 1, rng) ?? null);
}

/* ---------- time phrases --------------------------------------------------
 *
 * "Sólin skín í dag": the question asked which case *í* governs, and the
 * explanation offered the rule for *í* and *á* — motion takes the accusative,
 * location the dative. Neither applies to a time phrase, and following the rule
 * leads a child to the wrong case (*í síðustu viku* is dative, *í dag*
 * accusative, and neither is motion or location). There is no rule to reason
 * with, so a preposition that heads a time phrase is left out of the
 * fallstjórn question; where a time phrase still turns up (the cloze), it gets
 * its own explanation (tasks/explain.js `explainTimePhrase`). *tími* is left
 * out of the test: *í tímanum* is usually "in the lesson", a place. */
export const isTimeNoun = (e) => !!e && e.s === "time" && e.o !== "tími";
const TIME_MODIFIER = new Set(["lýsingarorð", "fornafn", "töluorð", "greinir"]);

/** Does the preposition at `i` head a time phrase? */
export function headsTimePhrase(lex, s, i) {
  const t = s.tok[i];
  if (!t || t.c !== "forsetning") return false;
  let j = i + 1;
  while (s.tok[j] && (TIME_MODIFIER.has(s.tok[j].c) || s.tok[j].rj)) j++;
  const n = s.tok[j];
  if (!n || n.c !== "nafnorð") return false;
  return isTimeNoun(lex.entryForToken ? lex.entryForToken(n) : null);
}

/* ---------- two-option questions asked in pairs ------------------
 *
 * A question with two options is right half the time by guessing and paid
 * the same XP. The three of them (fs_hreyf, ob_fsao, fn_aftur) are all
 * built on a CONTRAST — the same word or sentence in two roles — so they are
 * asked as the contrast: both sentences on one card, each with its own two
 * options, and the answer counts only when both are right.
 *
 * The task is the first sentence's question as before, with the second's
 * under `second` (same fields: s, i, mark, gloss, question, options, answer,
 * why, m, paradigm, optMarks, miss). `core/answer.js` `JUDGES.choice` grades
 * both; `ui/render-more.js` `RENDER.choice` draws both. A task without
 * `second` is unchanged. */
export const PAIR_LEAD = "Tvær setningar með sama orðinu. Báðar þurfa að vera réttar.";

/** The fields of one half of a pair, taken off a built choice task. */
const HALF = ["s", "i", "mark", "gloss", "question", "options", "answer", "why", "m", "paradigm", "optMarks", "miss"];
export const halfOf = (t) => Object.fromEntries(HALF.filter((k) => t[k] !== undefined).map((k) => [k, t[k]]));

/** `first` and `second` are two choice tasks made by the type's single-question
    code; the pair is `first` with `second` attached, and a lead line — `lead`
    where "the same word in two sentences" is not what the card shows. */
export const pairOf = (first, second, lead = PAIR_LEAD) => ({ ...first, second: halfOf(second), lead });
/** The lead of a pair whose two sentences are not about one word (spelling). */
export const PAIR_LEAD_TWO = "Tvær setningar. Báðar þurfa að vera réttar.";
