/* Orðtök, málshættir og föst orðasambönd (#247), three of Orðaforði's types:

     or_ordtak      "Hvað merkir orðtakið *að leggja árar í bát*?" — the idiom
                    in a sentence, four meanings
     or_malshattur  a proverb: how it ends, or what it says about life
     or_samband     the missing word of a fixed phrase or an idiom, in a sentence

   Every item is hand-written and read by a person (content/ordafordi/
   ordtok.tsv, malshaettir.tsv, ordasambond.tsv; each header holds the rules).
   The build holds the words to BÍN, the sentences to Greynir and an idiom
   whose source is ÍNO to ÍNO's own list (pipeline/exercises_more.py).
   Each wrong option was written for its item; nothing is put together here.

   In a file of its own; registered in tasks/ordaford.js (BUILDERS). */

import { EX } from "../../../data/exercises.js";
import { built, FX } from "./effects.js";
import { shuffle, levelFor, pickItem, textSentence, cap1 } from "./shared.js";

const SKILL = "ordaford";
const FLOOR = 60;

/** "Hvað merkir orðtakið …?" The sentence shows the idiom at work. */
export function ordIdiom(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.idioms, (y) => y.o, () => "orðtak:merking", rng, FLOOR);
  if (!x) return null;
  const { s } = textSentence(x.ex);
  return built({
    type: "choice", skill: SKILL, s, i: -1, lesson: "ordtok",
    title: "Hvað merkir orðtakið?", question: `Hvað merkir orðtakið *að ${x.o}*?`,
    options: shuffle([x.d, ...x.w], rng), answer: x.d,
    why: x.why,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "orðtak:merking", word: null, item: x.o,
    tags: ["ordtak"], miss: ["ordtok"],
  }, [FX.exSeen(x.o)]);
}

/** A proverb, asked one of two ways (`kind`): how it ends (*botna*), or what
    it means. The same line of the file gives both, so a proverb met one way
    comes back the other. */
export function ordProverb(lex, view, rng) {
  const cells = ["málsháttur:botna", "málsháttur:merking"];
  const fc = view.force && view.force.cell;
  if (fc && !cells.includes(fc)) return null;
  const kind = fc ? (fc === cells[0] ? "botna" : "merking") : rng() < 0.5 ? "botna" : "merking";
  const key = (y) => `${kind}:${y.a} ${y.b}`;
  const x = pickItem(view, SKILL, EX.proverbs, key, () => "málsháttur:" + kind, rng, FLOOR);
  if (!x) return null;
  const whole = `${x.a} ${x.b}.`;
  const common = {
    type: "choice", skill: SKILL, s: null, lesson: "ordtok", kind,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "málsháttur:" + kind, word: null, item: key(x),
    tags: ["ordtak"], miss: ["ordtok"],
  };
  if (kind === "botna") {
    return built({ ...common,
      title: "Hvernig endar málshátturinn?", question: `*${x.a} …*`,
      options: shuffle([x.b, ...x.wb], rng), answer: x.b,
      why: `*${whole}* ${x.why}`,
    }, [FX.exSeen(key(x))]);
  }
  return built({ ...common, sentOpts: true,
    title: "Hvað merkir málshátturinn?", question: `Hvað merkir málshátturinn *${whole}*`,
    options: shuffle([x.d, ...x.wd], rng), answer: x.d,
    why: x.why,
  }, [FX.exSeen(key(x))]);
}

/** One list of both kinds of sentence with a word of a phrase taken out:
    the fixed phrases (`collocations`) and the idioms' own examples. */
/** @type {?any[]} */
let GAPS = null;
function phraseGaps() {
  if (GAPS) return GAPS;
  const fromIdiom = EX.idioms.map((x) => {
    /* the key word once in the example: the blank stands where it stood */
    const re = new RegExp(`(^|[^\\p{L}])${x.key}(?![\\p{L}])`, "u");
    if (!re.test(x.ex)) return null;
    return { t: x.ex.replace(re, "$1___"), a: x.key, w: x.kw, lvl: x.lvl, cell: "orðasamband:orðtak",
      why: `Orðtakið er *að ${x.o}*: ${x.d}. ${x.why}` };
  }).filter(Boolean);
  const fixed = EX.collocations.map((x) => ({ t: x.t, a: x.a, w: x.w, lvl: x.lvl, cell: "orðasamband:fast",
    why: `*${x.o}*: ${x.d}. ${x.why}` }));
  return (GAPS = [...fixed, ...fromIdiom]);
}

/** The missing word of a fixed phrase: *taka ___ í keppninni*. */
export function ordPhraseGap(lex, view, rng) {
  const x = pickItem(view, SKILL, phraseGaps(), (y) => y.t, (y) => y.cell, rng, FLOOR);
  if (!x) return null;
  const { s, i } = textSentence(x.t);
  if (i < 0) return null;
  const fix = (f) => (i === 0 ? cap1(f) : f);
  return built({
    type: "choice", skill: SKILL, s, i, lesson: "ordtok",
    title: "Föst orðasambönd", question: "Hvaða orð á heima í orðasambandinu?",
    options: shuffle([x.a, ...x.w], rng).map(fix), answer: fix(x.a),
    why: x.why,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: x.cell, word: null, item: x.t,
    tags: ["samband"], miss: ["ordasambond"],
  }, [FX.exSeen(x.t)]);
}
