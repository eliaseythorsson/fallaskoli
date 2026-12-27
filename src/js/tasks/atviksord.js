/* Flokkar atviksorða og stigbreyting þeirra (#247), three of Óbeygjanleg
   orð's question types:

     ob_ao_flokkur  "Hvers konar atviksorð er *hratt*?" — an adverb of a bank
                    sentence marked, the kinds to choose from
     ob_ao_stadur   inn, inni eða innan: the adverb of motion to, rest or
                    motion from that fits a sentence
     ob_ao_stig     the miðstig or efsta stig of an adverb written — in a
                    sentence (hand-written) or beside the adverb (from BÍN)

   The kind of an adverb is one line of content/obeygjanleg/atviksord-
   flokkar.tsv: only adverbs that are of one kind wherever they stand. The
   sentence is the bank's, and the word is asked only where the parse calls
   it an adverb. The sets of three and the comparison sentences are
   hand-written (atviksord-stadur.tsv, atviksord-stig.tsv); every compared
   form is BÍN's (pipeline/exercises_more.py).

   In a file of its own; registered in tasks/obeygjanleg.js (BUILDERS). */

import { EX } from "../../../data/exercises.js";
import { built, FX } from "./effects.js";
import { pick, wpick, bandFor, levelFor, nearBand, pickItem, textSentence, cap1, clean, fresh, forcedCell,
         lexWord, tokenKey, fixedPhraseAt } from "./shared.js";

const SKILL = "obeygjanleg";
const KIND = new Map(EX.adverbKinds.map((x) => [x.o, x.k]));
const KINDS = EX.adverbKindNames.map((x) => x.k);

/* Why an adverb is of its kind: the question it answers, as the lesson
   gives it. Keyed by the kind's name (pipeline/exercises.py ADVERB_KINDS). */
const KIND_WHY = {
  "háttaratviksorð": (w) => `*${w}* segir **hvernig** eitthvað er gert. Það er **háttaratviksorð**.`,
  "staðaratviksorð": (w) => `*${w}* segir **hvar**, **hvert** eða **hvaðan**. Það er **staðaratviksorð**.`,
  "tíðaratviksorð": (w) => `*${w}* segir **hvenær**, **hve oft** eða **hve lengi**. Það er **tíðaratviksorð**.`,
  "spurnaratviksorð": (w) => `Með *${w}* er **spurt**. Það er **spurnaratviksorð**.`,
  "áhersluatviksorð": (w) => `*${w}* stendur með öðru orði og segir **hversu mikið**: það herðir á því eða dregur úr. Það er **áhersluatviksorð**.`,
};

/** Every adverb of the bank whose kind the table gives: { s, i, t, kind, key }. */
const SLOTS = new WeakMap();
function adverbSlots(lex) {
  if (SLOTS.has(lex)) return SLOTS.get(lex);
  const list = [];
  for (const s of lex.sentences) {
    if (!clean(s)) continue;
    s.tok.forEach((t, i) => {
      const kind = t.c === "atviksorð" && !t.rj && !fixedPhraseAt(s, i) ? KIND.get(t.l) : null;
      if (kind) list.push({ s, i, t, kind, key: `${s.t}#${i}` });
    });
  }
  SLOTS.set(lex, list);
  return list;
}

/** "Hvers konar atviksorð er *hratt*?" A kind is chosen first and then a
    sentence near the band: adverbs of time are several times as common in
    the bank as question adverbs. */
export function obAdverbKind(lex, view, rng) {
  const P = view.policy;
  const fc = forcedCell(view);
  const bank = adverbSlots(lex).filter((x) => P.level(x.s.lvl) && (!fc || fc === "aoflokkur:" + x.kind));
  if (!bank.length) return null;
  const near = nearBand(bank, (x) => x.s.lvl, bandFor(view, SKILL), 150);
  const kinds = [...new Set(near.map((x) => x.kind))];
  const kind = wpick(kinds, (k) => Math.max(0.4, Math.min(1, Math.sqrt(near.filter((x) => x.kind === k).length / 30))), rng);
  /* #13: an adverb in learning, a share of the time */
  const mine = near.filter((x) => x.kind === kind);
  const side = view.preferLearning(mine, (x) => view.inLearning(tokenKey(lex, x.t)), rng);
  const x = pick(fresh(view, (y) => y.key, side), rng);
  const w = x.t.w.toLowerCase();
  return built({
    type: "choice", skill: SKILL, s: x.s, i: x.i, mark: true, lesson: "atviksord",
    title: "Hvers konar atviksorð?", question: `Hvers konar atviksorð er *${w}*?`,
    options: KINDS, answer: x.kind, why: (KIND_WHY[x.kind] || (() => ""))(w),
    base: 8, lvl: x.s.lvl, cell: "aoflokkur:" + x.kind, word: tokenKey(lex, x.t),
    tags: ["aokind"], miss: ["ao_flokkar"],
  }, [FX.exSeen(x.key)]);
}

/* The three members of a set by what they answer. */
const ROLE = ["hvert", "hvar", "hvaðan"];
const ROLE_SAYS = ["**hvert** (hreyfing á staðinn)", "**hvar** (kyrrstaða)", "**hvaðan** (hreyfing frá staðnum)"];
/* One set is the question words themselves, and "*Hvert* segir hvert" says
   nothing: of them the pupil is told what each asks about. */
const ROLE_ASKS = ["hreyfingu á staðinn", "kyrrstöðu", "hreyfingu frá staðnum"];

/** inn, inni eða innan? The options are the set, always in the order
    hvert – hvar – hvaðan. */
export function obAdverbPlace(lex, view, rng) {
  const x = pickItem(view, SKILL, EX.adverbPlace, (y) => y.t, (y) => "aostadur:" + ROLE[y.role], rng, 60);
  if (!x) return null;
  const { s, i } = textSentence(x.t);
  const first = i === 0;
  const fix = (f) => (first ? cap1(f) : f);
  const whyNot = {};
  const asking = x.set[0] === ROLE[0];
  x.set.forEach((o, k) => {
    if (o !== x.a) whyNot[fix(o)] = asking ? `*${cap1(o)}* spyr um ${ROLE_ASKS[k]}. Hér er spurt um **${ROLE_ASKS[x.role]}**.`
      : `*${cap1(o)}* segir ${ROLE_SAYS[k]}. Hér er spurt **${ROLE[x.role]}**.`;
  });
  return built({
    type: "choice", skill: SKILL, s, i, lesson: "atviksord",
    title: `${cap1(x.set[0])}, ${x.set[1]} eða ${x.set[2]}?`, question: "Hvaða atviksorð passar í eyðuna?",
    options: x.set.map(fix), answer: fix(x.a),
    why: asking
      ? `Hér er spurt um **${ROLE_ASKS[x.role]}**: *${x.a}*. *Hvert* spyr um ${ROLE_ASKS[0]}, *hvar* um ${ROLE_ASKS[1]} og *hvaðan* um ${ROLE_ASKS[2]}.`
      : `Spyrðu: **${ROLE[x.role]}?** *${cap1(x.a)}* segir ${ROLE_SAYS[x.role]}. `
        + `*${cap1(x.set[0])}* segir hvert, *${x.set[1]}* hvar og *${x.set[2]}* hvaðan.`,
    whyNot,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "aostadur:" + ROLE[x.role], word: lexWord(lex, x.a, "ao"),
    item: x.t, tags: ["aostadur"], miss: ["ao_stadur"],
  }, [FX.exSeen(x.t)]);
}

const STIG_OF = { MST: "miðstig", EST: "efsta stig" };
const degreeWhy = (f, stig, regular) => `*${f[0]}* stigbreytist ${regular ? "reglulega" : "**óreglulega**"}: `
  + `*${f[0]} – ${f[1]} – ${f[2]}*. ${cap1(stig)} er *${stig === "miðstig" ? f[1] : f[2]}*.`;

/** Is the comparison regular, as the lesson says it: *-ar* and *-ast* added to
    the adverb's own stem (*oft – oftar – oftast*, *hratt – hraðar – hraðast*)?
    Not *lengi – lengur – lengst*, *inni – innar – innst* or *vel – betur – best*.
    `f` is [frumstig, miðstig, efsta stig]. BÍN gives some a miðstig in *-ara*
    first (*hraðara*), which is as regular. Exported for the tests. */
export const regularDegrees = (f) => f[1][0] === f[0][0] && f[2][0] === f[0][0] && /ara?$/.test(f[1]) && /ast$/.test(f[2]);

/**
 * The miðstig or efsta stig of an adverb, written. Half the time in a
 * hand-written sentence that forces the degree (*enn ___*, *___ af öllum*);
 * otherwise beside the adverb, any adverb of the lexicon BÍN compares — the
 * common ones first, the rarer as the band rises.
 */
export function obAdverbDegree(lex, view, rng) {
  const P = view.policy;
  const fc = forcedCell(view);
  const want = (stig) => !fc || fc === "aostig:" + stig;
  const b = bandFor(view, SKILL);
  if (rng() < 0.5 || !EX.adverbForms.length) {
    const x = pickItem(view, SKILL, EX.adverbDegree, (y) => y.t, (y) => "aostig:" + y.stig, rng, 60);
    if (x) {
      const { s, i } = textSentence(x.t);
      return built({
        type: "gap", skill: SKILL, s, i, cue: `${x.o} · ${x.stig}`, answers: x.a, m: null, paradigm: null,
        lesson: "atviksord", title: "Stigbreyting atviksorða",
        hint: "Atviksorð stigbreytast eins og lýsingarorð: frumstig, miðstig, efsta stig.",
        why: degreeWhy(x.f, x.stig, regularDegrees(x.f)),
        base: 10, lvl: levelFor(P, x.lvl), cell: "aostig:" + x.stig, word: lexWord(lex, x.o, "ao"),
        item: x.t, tags: ["aostig"], missOther: ["ao_stig"], cap: i === 0,
      }, [FX.exSeen(x.t)]);
    }
  }
  /* Beside the adverb. The window of rarity widens with the band; within it
     an irregular adverb is as likely as a regular one at every band (there
     are a dozen of them and they are the point of the page). */
  const share = Math.min(1, 0.2 + 0.14 * (b - 1));
  const cut = Math.max(20, Math.ceil(EX.adverbForms.length * share));
  const pool = EX.adverbForms.slice(0, cut).filter((y) => lex.lookup(y.o, "ao"));
  if (!pool.length) return null;
  const stigs = ["MST", "EST"].filter((k) => want(STIG_OF[k]));
  if (!stigs.length) return null;
  const y = pick(fresh(view, (z) => "aostig:" + z.o, pool), rng);
  const k = pick(stigs, rng);
  const f = [y.o, y.mst[0], y.est[0]];
  const answers = k === "MST" ? y.mst : y.est;
  return built({
    type: "gap", skill: SKILL, mode: "free", s: null, i: -1,
    prompt: `Atviksorðið *${y.o}* í **${STIG_OF[k] === "miðstig" ? "miðstigi" : "efsta stigi"}**: ___`,
    cue: null, answers, m: null, paradigm: null, lesson: "atviksord", title: "Stigbreyting atviksorða",
    hint: k === "MST" ? "Miðstig: *… en hinn*." : "Efsta stig: *… af öllum*.",
    why: degreeWhy(f, STIG_OF[k], regularDegrees(f)),
    base: 10, lvl: Math.min(b, P.maxLevel), cell: "aostig:" + STIG_OF[k], word: lexWord(lex, y.o, "ao"),
    tags: ["aostig"], missOther: ["ao_stig"],
  }, [FX.exSeen("aostig:" + y.o)]);
}
