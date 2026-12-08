/* Málsnið: talmál og ritmál (#247), three of Málbeiting's question types:

     mb_snid_ord    a sentence with one word of talmál marked: which word
                    fits a formal text instead
     mb_snid_finna  click the words of a sentence that belong to talmál
     mb_snid        a situation and three ways of saying one thing: which fits

   All hand-written (content/malbeiting/malsnid-*.tsv; the headers hold the
   rules). No register is called wrong: every explanation says where a word
   fits. The build holds the neutral words to BÍN and the formal version of
   each sentence to Greynir (pipeline/exercises_more.py).

   In a file of its own; registered in tasks/malbeiting.js (BUILDERS). */

import { EX } from "../../../data/exercises.js";
import { built, FX } from "./effects.js";
import { shuffle, levelFor, pickItem, textSentence, PUNCT } from "./shared.js";

const SKILL = "malbeiting";
const FLOOR = 60;

/** The index of the first token of `phrase` in sentence `s`, or -1. */
function findPhrase(s, phrase) {
  const want = phrase.toLowerCase().split(" ");
  for (let j = 0; j + want.length <= s.tok.length; j++)
    if (want.every((w, k) => s.tok[j + k].w.toLowerCase() === w)) return j;
  return -1;
}

/** "Hvaða orð hæfir betur í formlegum texta í staðinn fyrir *geðveikt*?" */
export function mbRegisterWord(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.registerWord, (y) => y.t, () => "málsnið:orð", rng, FLOOR);
  if (!x) return null;
  const { s } = textSentence(x.t);
  const at = findPhrase(s, x.m);
  if (at < 0) return null;
  const marks = x.m.split(" ").map((_, k) => at + k);
  return built({
    type: "choice", skill: SKILL, s, i: marks[marks.length - 1], marks, mark: true, lesson: "malsnid", kind: "malsnid",
    title: "Talmál eða ritmál?",
    question: `Þú skrifar formlegan texta. Hvaða orð hæfir betur í staðinn fyrir *${x.m}*?`,
    options: shuffle([x.a, ...x.w], rng), answer: x.a,
    why: x.why,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "málsnið:orð", word: null, item: x.t,
    tags: ["malsnid"], miss: ["malsnid"],
  }, [FX.exSeen(x.t)]);
}

/** "Smelltu á orðin sem eiga heima í talmáli." */
export function mbRegisterFind(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.registerFind, (y) => y.t, () => "málsnið:finna", rng, FLOOR);
  if (!x) return null;
  const { s } = textSentence(x.t);
  const want = new Set(x.m.map((w) => w.toLowerCase()));
  const targets = s.tok.map((t, j) => (!PUNCT.has(t.w) && want.has(t.w.toLowerCase()) ? j : -1)).filter((j) => j >= 0);
  if (targets.length !== x.m.length) return null;
  return built({
    type: "tap", skill: SKILL, s, targets, lesson: "malsnid", kind: "malsnid",
    cls: "talmál", whole: true, what: "talmál", unit: "eitt orð",
    title: "Finndu talmálið",
    question: "Smelltu á **orðin sem eiga heima í talmáli** en ekki í formlegum texta. Smelltu aftur til að afvelja.",
    why: x.why,
    base: 6 + 2 * targets.length, lvl: levelFor(view.policy, x.lvl), cell: "málsnið:finna", word: null, item: x.t,
    tags: ["malsnid"], miss: ["malsnid"],
  }, [FX.exSeen(x.t)]);
}

/** A situation and three sentences; each wrong one says why it does not fit there. */
export function mbRegister(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.registerSentence, (y) => y.a, () => "málsnið:setning", rng, FLOOR);
  if (!x) return null;
  return built({
    type: "choice", skill: SKILL, s: null, sentOpts: true, lesson: "malsnid", kind: "malsnid",
    title: "Hvaða málsnið hæfir?", question: `${x.q} Hvaða setning hæfir best?`,
    options: shuffle([x.a, ...x.w], rng), answer: x.a,
    why: x.why, whyNot: x.no,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "málsnið:setning", word: null, item: x.a,
    tags: ["malsnid"], miss: ["malsnid"],
  }, [FX.exSeen(x.a)]);
}
