/* Orðhlutar, samsett orð, hljóðbreytingar (#247), five of Orðaforði's types:

     or_samsetning     what kind of compound is *skólataska* — and, for a
                       genitive compound, is the first part singular or plural
     or_lidir          the first or the second part of a compound written, as
                       the dictionary has it (*skóli*)
     or_ordhluti       a part of a word marked: forskeyti, rót, viðskeyti or
                       beygingarending
     or_hljodbreyting  *fullur – fylla*: which sound change links the two
     or_skylt          which of four words is related to *fylla*

   The words are hand-picked (content/ordafordi/samsett-ord.tsv, ordhlutar.tsv,
   hljodbreytingar.tsv), and what the questions ask about them is held to
   BÍN and ÍNO by the build (pipeline/exercises_more.py): a compound's
   kind is what BÍN's forms of its first part say, its split is ÍNO's, a
   sound change is between the vowels the two words really have. The
   hljóðskipti of strong verbs are taken from their kennimyndir in the
   lexicon — nothing about them is written.

   In a file of its own; registered in tasks/ordaford.js (BUILDERS). */

import { EX } from "../../../data/exercises.js";
import { built, FX } from "./effects.js";
import { pick, shuffle, bandFor, levelFor, nearBand, pickItem, fresh, forcedCell, lexWord, classRankLevel,
         cap1, pairOf } from "./shared.js";
import { verbKind } from "./sagnord.js";

const SKILL = "ordaford";
const FLOOR = 60;

/* ================= Samsett orð ============================================ */

const KINDS = ["stofnsamsetning", "eignarfallssamsetning", "tengihljóðssamsetning"];
const CASE_SAYS = { EFET: "eignarfall eintölu", EFFT: "eignarfall fleirtölu" };

function compoundWhy(x) {
  const split = `*${x.pre}-${x.b}*`;
  if (x.k === "eignarfallssamsetning")
    return `${split}: fyrri liðurinn *${x.pre}* er **${x.case ? CASE_SAYS[x.case] : "eignarfall"}** af *${x.a}*. Það er **eignarfallssamsetning**.`;
  if (x.k === "stofnsamsetning")
    return `${split}: fyrri liðurinn *${x.pre}* er **stofn** orðsins *${x.a}*, án beygingarendingar og ekki í eignarfalli. Það er **stofnsamsetning**.`;
  return `${split}: fyrri liðurinn er stofn orðsins *${x.a}* og **tengihljóð** á eftir, sem er hvorki hluti stofnsins né eignarfallsending. Það er **tengihljóðssamsetning**.`;
}

/**
 * "Hvers konar samsetning er *skólataska*?" From þyngd 3, a genitive
 * compound whose first part is plainly singular or plural is asked that
 * instead, one time in three: "Í hvaða tölu er fyrri liðurinn í *barnabók*?"
 * — two words on one card, one of each number.
 */
export function ordCompound(lex, view, rng) {
  const fc = forcedCell(view);
  const numberCell = (y) => "samsetning:tala:" + y.case;
  const x = pickItem(view, SKILL, EX.compounds, (y) => y.o,
    (y) => (fc && fc.startsWith("samsetning:tala:") && y.case ? numberCell(y) : "samsetning:" + y.k), rng, FLOOR);
  if (!x) return null;
  const common = { type: "choice", skill: SKILL, s: null, lesson: "ordhlutar", base: 8,
    lvl: levelFor(view.policy, x.lvl), word: lexWord(lex, x.b, x.bc), item: x.o, tags: ["samsetning"], miss: ["samsetning"] };
  const askNumber = x.case && (fc ? fc.startsWith("samsetning:tala:") : bandFor(view, SKILL) >= 3 && rng() < 1 / 3);
  if (askNumber) {
    /* Two answers to choose from, so — as every two-option question — two
       words on one card, one with its first part in the singular and one in
       the plural, and both must be right (shared.js `pairOf`). */
    const half = (y) => ({
      question: `*${y.o}* er eignarfallssamsetning: *${y.pre}-${y.b}*. Í hvaða tölu er fyrri liðurinn, *${y.pre}*?`,
      options: ["eintölu", "fleirtölu"], answer: y.case === "EFET" ? "eintölu" : "fleirtölu",
      why: `*${cap1(y.pre)}* er **${CASE_SAYS[y.case]}** af *${y.a}*. Beygðu orðið: *til …*`,
    });
    const others = EX.compounds.filter((y) => y.case && y.case !== x.case && view.policy.level(y.lvl));
    const near = nearBand(others, (y) => y.lvl, bandFor(view, SKILL), 30);
    if (!near.length) return null;
    const y = pick(fresh(view, (z) => z.o, near), rng);
    return built(pairOf({ ...common, kind: "tala", title: "Eintala eða fleirtala í fyrri lið?", ...half(x),
      cell: numberCell(x) }, half(y), "Tvær spurningar. Bæði svörin þurfa að vera rétt."), [FX.exSeen(x.o), FX.exSeen(y.o)]);
  }
  return built({ ...common, kind: "gerd",
    title: "Hvers konar samsetning?", question: `Hvers konar samsetning er orðið *${x.o}*?`,
    options: KINDS, answer: x.k, why: compoundWhy(x), cell: "samsetning:" + x.k,
  }, [FX.exSeen(x.o)]);
}

/** The first or the second part of a compound, written as the dictionary
    has it. The first part is the harder half (it stands in the genitive or
    as a bare stem), so it is asked two times in three. */
export function ordCompoundParts(lex, view, rng) {
  const fc = forcedCell(view);
  if (fc && !["liðir:fyrri", "liðir:seinni"].includes(fc)) return null;
  const which = fc ? fc.slice(6) : rng() < 2 / 3 ? "fyrri" : "seinni";
  const key = (y) => `${which}:${y.o}`;
  const x = pickItem(view, SKILL, EX.compounds, key, () => "liðir:" + which, rng, FLOOR);
  if (!x) return null;
  const [lemma, cls] = which === "fyrri" ? [x.a, x.ac] : [x.b, x.bc];
  return built({
    type: "gap", skill: SKILL, mode: "free", s: null, i: -1, lesson: "ordhlutar",
    prompt: `Orðið *${x.o}* er samsett úr tveimur orðum. Skrifaðu **${which} liðinn** eins og hann er í orðabók: ___`,
    cue: null, answers: [lemma], m: null, paradigm: null,
    title: "Liðir samsetts orðs",
    hint: which === "fyrri" ? "Fyrri liðurinn stendur oft í eignarfalli eða án endingar. Hvernig er orðið í nefnifalli?"
      : "Seinni liðurinn ræður orðflokki, kyni og beygingu alls orðsins.",
    why: `*${x.o}* = *${x.pre}* + *${x.b}*. ` + (which === "fyrri"
      ? `Fyrri liðurinn er orðið *${x.a}*${x.pre !== x.a ? ` (hér *${x.pre}*)` : ""}.`
      : `Seinni liðurinn er orðið *${x.b}*. Hann ræður beygingunni: *${x.o}* beygist eins og *${x.b}*.`),
    base: 10, lvl: levelFor(view.policy, x.lvl), cell: "liðir:" + which, word: lexWord(lex, lemma, cls), item: key(x),
    tags: ["samsetning"], missOther: ["samsetning"],
  }, [FX.exSeen(key(x))]);
}

/* ================= Orðhlutar ============================================== */

const PART_KINDS = ["forskeyti", "rót", "viðskeyti", "beygingarending"];

/** "Hvaða orðhluti er *ó-* í orðinu *óheppinn*?" The four kinds are always
    the options, in the order they stand in a word. */
export function ordWordPart(lex, view, rng) {
  const key = (y) => `${y.o} ${y.part}`;
  const x = pickItem(view, SKILL, EX.wordParts, key, (y) => "orðhluti:" + y.k, rng, FLOOR);
  if (!x) return null;
  const bare = x.part.replace(/-/g, "");
  const shown = x.part.endsWith("-") ? `**${bare}**${x.o.slice(bare.length)}` : `${x.o.slice(0, -bare.length)}**${bare}**`;
  return built({
    type: "choice", skill: SKILL, s: null, lesson: "ordhlutar",
    title: "Hvaða orðhluti?", question: `${shown} — hvaða orðhluti er *${x.part}* í orðinu *${x.o}*?`,
    options: PART_KINDS, answer: x.k, why: x.why,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "orðhluti:" + x.k, word: null, item: key(x),
    tags: ["ordhluti"], miss: ["ordhlutar"],
  }, [FX.exSeen(key(x))]);
}

/* ================= Hljóðbreytingar ======================================== */

const CHANGES = ["i-hljóðvarp", "u-hljóðvarp", "klofning", "hljóðskipti"];
const CHANGE_RULE = {
  "i-hljóðvarp": "Við **i-hljóðvarp** breytist sérhljóð í stofni: *a → e, á → æ, e → i, o → e/y, ó → æ, u → y, ú → ý, jú/jó → ý, au → ey*.",
  "u-hljóðvarp": "Við **u-hljóðvarp** verður *a* að *ö* þegar *u* fylgir í endingunni (eða fylgdi einu sinni): *barn – börn*.",
  "klofning": "Við **klofningu** klofnar *e* í *ja* eða *jö*: *fell – fjall*, *gefa – gjöf*.",
  "hljóðskipti": "**Hljóðskipti** eru sérhljóðaskipti í kennimyndum sterkra sagna og orðum sem af þeim eru mynduð: *bíta – beit – bitum – bitið*.",
};
/* *jó* and *jú* are vowels of the hljóðskiptaraðir as they stand (*bjóða – bauð*,
   *fljúga – flaug*), so the j is taken along. */
const stressed = (w) => (/^[^aáeéiíoóuúyýæö]*?(au|ei|ey|j?[óú]|[aáeéiíoóuúyýæö])/i.exec(w) || [])[1] || "";

/* infinitive > past singular in the six classes (Málvísir, the hljóðskiptaraðir) */
const ABLAUT_PAIRS = new Set(["í>ei", "jó>au", "jú>au", "ú>au", "e>a", "i>a", "a>ó", "e>ó"]);

/** The hljóðskipti of the strong verbs, from their kennimyndir: the
    infinitive and the past (*bíta – beit*), where the two stressed vowels
    differ. Once per lexicon. */
const ABLAUT = new WeakMap();
function ablautPairs(lex) {
  if (ABLAUT.has(lex)) return ABLAUT.get(lex);
  const list = [];
  for (const v of lex.verbs) {
    if (verbKind(v) !== "sterk") continue;
    const a = v.forms["GM-NH"][0], b = v.forms["GM-FH-ÞT-1P-ET"][0];
    const va = stressed(a), vb = stressed(b);
    /* only the vowel pairs of the hljóðskiptaraðir the handbooks print: the
       verbs that once doubled their stem (*gráta – grét*, *hlaupa – hljóp*,
       *halda – hélt*) are in none of them, and a pupil could not look the
       pair up in the lesson's list */
    if (!va || !vb || !ABLAUT_PAIRS.has(`${va}>${vb}`)) continue;
    list.push({ a, b, k: "hljóðskipti", v: `${va}>${vb}`, lvl: classRankLevel(v.r), verb: v,
      why: `*${a} – ${b}*: sérhljóðið breytist í kennimyndum sterkrar sagnar (*${va}* – *${vb}*).` });
  }
  ABLAUT.set(lex, list);
  return list;
}

/** "*fullur – fylla*. Hvaða hljóðbreyting tengir orðin?" A change is chosen
    first, then a pair near the band — i-hljóðvarp has several times as many
    pairs as klofning. */
export function ordSoundChange(lex, view, rng) {
  const fc = forcedCell(view);
  const all = [...EX.soundPairs, ...ablautPairs(lex)].filter((y) => view.policy.level(y.lvl)
    && (!fc || fc === "hljóð:" + y.k));
  if (!all.length) return null;
  const near = nearBand(all, (y) => y.lvl, bandFor(view, SKILL), 120);
  const kinds = CHANGES.filter((k) => near.some((y) => y.k === k));
  const kind = pick(kinds, rng);
  const key = (y) => `${y.a}–${y.b}`;
  const x = pick(fresh(view, key, near.filter((y) => y.k === kind)), rng);
  return built({
    type: "choice", skill: SKILL, s: null, lesson: "hljodbreytingar",
    title: "Hvaða hljóðbreyting?", question: `*${x.a} – ${x.b}*. Hvaða hljóðbreyting tengir orðin?`,
    options: CHANGES, answer: x.k, why: `${x.why} ${CHANGE_RULE[x.k]}`,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "hljóð:" + x.k, word: null, item: key(x),
    tags: ["hljodbr"], miss: ["hljodbreyting"],
  }, [FX.exSeen(key(x))]);
}

/** "Hvaða orð er skylt orðinu *fylla*?" The related word and three words
    of other families that begin as it does — so the look of the word does
    not answer, the vowel change does. */
export function ordRelated(lex, view, rng) {
  const pairs = EX.soundPairs.filter((y) => y.k !== "hljóðskipti" && y.a.toLowerCase() !== y.b.toLowerCase());
  const key = (y) => `skylt:${y.a}–${y.b}`;
  const x = pickItem(view, SKILL, pairs, key, () => "hljóð:skylt", rng, FLOOR);
  if (!x) return null;
  /* the words of x's own family: every word linked to it through any pair */
  const family = new Set([x.a, x.b]);
  for (let grew = true; grew;) {
    grew = false;
    for (const y of EX.soundPairs) {
      if (family.has(y.a) !== family.has(y.b)) { family.add(y.a); family.add(y.b); grew = true; }
    }
  }
  const stem = (w, n) => w.toLowerCase().slice(0, n);
  const others = [...new Set(EX.soundPairs.map((y) => y.a))].filter((w) => !family.has(w)
    && stem(w, 3) !== stem(x.a, 3) && stem(w, 3) !== stem(x.b, 3));
  /* look-alikes first: the same first letter as the related word, then the same as the word asked about */
  const like = (w) => (w[0].toLowerCase() === x.a[0].toLowerCase() ? 0 : w[0].toLowerCase() === x.b[0].toLowerCase() ? 1 : 2);
  const ranked = shuffle(others, rng).sort((p, q) => like(p) - like(q));
  if (ranked.length < 3) return null;
  return built({
    type: "choice", skill: SKILL, s: null, lesson: "hljodbreytingar",
    title: "Skyld orð", question: `Hvaða orð er **skylt** orðinu *${x.b}*?`,
    options: shuffle([x.a, ...ranked.slice(0, 3)], rng), answer: x.a,
    why: `*${x.b}* er skylt *${x.a}*. ${x.why}`,
    base: 8, lvl: levelFor(view.policy, x.lvl), cell: "hljóð:skylt", word: null, item: key(x),
    tags: ["hljodbr"], miss: ["hljodbreyting"],
  }, [FX.exSeen(key(x))]);
}
