"""Hand-written exercise items for the gap, choice, tap and sort question types.

WHERE THE ITEMS ARE
--------------------------------------
The items themselves are in content/<category>/*.tsv, one item per line,
so that a teacher or a native reader can read and edit them in a text
editor or a spreadsheet; each file's header explains its columns in
Icelandic. This module reads those files (content_io.py) and gives
build_exercises.py exactly the lists it always had, under the same names.
What stays here is the format, the rules below, and what is not content.

Nothing in the items is an inflected form. Every word a question ASKS about — the
answer, the options, the cue in brackets — is written as a BÍN lemma, a word
class and a BÍN mark, and `build_exercises.py` looks the form up in BÍN. The
sentences around the blank are checked word by word against BÍN too; the
build stops if one of them is not there.

    ___                  the blank
    {lemma|cls|MARK}     a word in the sentence, inflected by BÍN
    lemma|cls|MARK       in a file's column: a word asked about (the answer,
                         an option), the (lemma, cls, MARK) of the lists

One table is written the other way round: HUNT (villuveidar/villur.tsv), the bank of real
errors for Villuveiðar. There the corrected word stands in the sentence as it
is read, with its lemma, class and mark beside it, and the build refuses the
item unless BÍN gives exactly that form — so a person can read the bank as
Icelandic, and nothing in it is taken on trust either.

The classes are BÍN's: kk kvk hk lo so pfn afn fn to rt ao fs st uh.
Personal pronouns are plural forms of the singular lemma in BÍN:
við = ég FT, þið = þú FT, þeir/þær/þau = hann/hún/það FT.

LEVELS
--------------------------------
Every item in the files opens with its level, þyngd 1-5, and the
builders ask the items near the pupil's difficulty first (tasks/shared.js
`nearBand`: the band and the level below it, widening a step at a time when
too few are left), so that these question types do not build the same
questions at every difficulty. One rule for every list, so a 3 here is a 3 there:

  length        the words of the sentence, the blank counted as one, by the
                table sentences.py uses for the bank:
                    up to 5 words -> 1     6-7 -> 2     8-9 -> 3
                    10-11 -> 4             12 and more -> 5
  the list      plus the base of the list's own grammar point, written above
                each list ("level = length + 1"): an impersonal subject is
                harder than a pronoun after a preposition however short the
                sentence
  +1 rare word  a word the pupil must know to answer that is not an everyday
                word for a 13-year-old (þarfnast, kyrrð, tvinni, sjónauki,
                sárna, til þerris)
  +1 harder     what is harder than the plain case of the list, as each list
     construction says: the genitive, a plural personal pronoun (okkur,
                ykkur, þeim), a trap (hlakka and kvíða take the nominative),
                something in the sentence that pulls the other way
  capped at 5.

HUNT has its own `band` (the þyngd from which an item is asked) and is not
part of this. SYNONYMS and ANTONYMS are words, not items: their difficulty is
how rare the words are, and the build reads that from the frequency list
(`r`, tasks/shared.js `pickVocab`) rather than from a hand-written number.
"""

# ---------------------------------------------------------------- reading content/
#
# The lists below are read from content/**/*.tsv, where a
# teacher or a native reader can read and edit them without reading Python;
# each file's header says, in Icelandic, what its columns hold. What stays
# here is what is not content: the closed grammatical tables (ordinals,
# months, the plural-only numerals, multi-word conjunctions) and the few
# switches the builders read.
import content_io as _C


def _table(rel, cols):
    """content/<rel>: one tuple per line, its columns in order."""
    return [tuple(r[n] for n, _ in cols) for r in _C.rows(rel, cols)]


def _column(rel, col):
    """content/<rel> with a single column: the list of its values."""
    return [r[col[0]] for r in _C.rows(rel, [col])]


def _dict(rel, cols):
    """content/<rel> as {first column: second column}, in the file's order."""
    out = {}
    for r in _C.rows(rel, cols):
        k = r[cols[0][0]]
        if k in out:
            raise _C.ContentError("%s:%d: „%s“ kemur tvisvar fyrir / appears twice" % (r.file, r.line, k))
        out[k] = r[cols[1][0]]
    return out


def _bad(r, why):
    raise _C.ContentError("%s:%d: %s" % (r.file, r.line, why))

# ---------------------------------------------------------------- Lýsingarorð

# Frames for lo_beyging, lo_stig and lo_samr, and the
# helper nouns they are said of (adj_classes.py). The rules for writing a frame
# are at the top of content/lysingarord/rammar.tsv.
#   (level, frame, the noun's BÍN mark, the adjective's degree, noun groups)
ADJ_NOUN_GROUPS = _dict("lysingarord/nafnordahopar.tsv", [("hópur", "text"), ("nafnorð", "list")])
ADJ_FRAMES = _table("lysingarord/rammar.tsv", [
    ("þyngd", "int"), ("rammi", "text"), ("mark", "text"), ("beyging", "text"), ("hópar", "text")])

# ---------------------------------------------------------------- Fornöfn

# A personal pronoun in the case the verb or preposition asks for, and
# reflexive or not: hand-written items (content/fornofn/eyda.tsv,
# afturbeygt.tsv), then the frames build_exercises.py fills in from BÍN:
# subjects × verbs and prepositions of
# government.py (eyda-*.tsv), subjects × reflexive verbs and possessed
# things (afturbeygt-*.tsv). Each file says how its items are levelled.
#   PRONOUN_GAP        (level, sentence, answer, why)
#   REFLEXIVE          (level, sentence, who is meant, answer, the other option)
#   PRONOUN_VERBS      (verb, tense, what follows the blank — one frame each, who)
#   PRONOUN_PREPS      (preposition, verb, tense, words between, what follows, who)
#   REFLEX_OBJECT      (verb, case of the object, what follows the blank, plural subjects too?)
#   REFLEX_POSSESSIVE  (verb, case of the thing owned, the things)
PRONOUN_GAP = _table("fornofn/eyda.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("svar", "word:3"), ("skýring", "text")])
REFLEXIVE = _table("fornofn/afturbeygt.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("merking", "text"), ("svar", "word:3"), ("rangt", "word:3")])
PRONOUN_SUBJECTS = _column("fornofn/eyda-frumlog.tsv", ("frumlag", "word:3"))
PRONOUN_VERBS = _table("fornofn/eyda-sagnir.tsv", [
    ("sögn", "text"), ("tíð", "text"), ("framhald", "list"), ("hver", "text")])
PRONOUN_PREPS = _table("fornofn/eyda-forsetningar.tsv", [
    ("forsetning", "text"), ("sögn", "text"), ("tíð", "text"), ("milli", "str"), ("framhald", "list"),
    ("hver", "text")])
REFLEX_SUBJECTS = _column("fornofn/afturbeygt-frumlog.tsv", ("frumlag", "word:3"))
# Somebody else of the subject's gender and number: *annar strákur* …
REFLEX_OTHER = {"kk": ("strákur", "annar"), "kvk": ("stelpa", "annar")}

REFLEX_OBJECT = _table("fornofn/afturbeygt-sagnir.tsv", [
    ("sögn", "text"), ("fall", "text"), ("framhald", "text"), ("fleirtala", "bool")])
REFLEX_POSSESSIVE = _table("fornofn/afturbeygt-eign.tsv", [
    ("sögn", "text"), ("fall", "text"), ("hlutir", "list")])

# ---------------------------------------------------------------- Töluorð

# A cardinal 1-4 agreeing with its noun, hand-written (content/toluord/
# samraemi.tsv), and frames × nouns by meaning (rammar.tsv, so
# that every band has enough). Each file says how its items are levelled.
#   (level, frame, case, which numbers, nouns)          NUMERAL_AGREE
#   (level, frame, case, which numbers, nouns or classes[, nouns left out])
#                                                       NUMERAL_FRAMES
NUMERAL_AGREE = _table("toluord/samraemi.tsv", [
    ("þyngd", "int"), ("rammi", "text"), ("fall", "text"), ("tölur", "ints"), ("nafnorð", "list")])

# Frames × nouns, for to_samr and to_val. The list
# above held 164 items; a pupil met each one again within a few sessions.
# These frames take nouns by MEANING (noun_classes.py) instead of a short
# hand list: build_exercises.py takes the commonest nouns of the classes
# named (the `NUMERAL_TAKE` most frequent, by the lexicon's rank) that may
# stand in a generated sentence at all (noun_classes.reviewed, not excluded),
# have a singular (a plural-only noun takes *tvennir*: to_flt, below) and,
# for 2-4, a plural people say (no_plural). A list of lemmas instead of
# classes is taken as it is; a sixth element lists nouns the frame does not
# take. Every frame was read with each noun it takes.
# Same levels as above; ÞF/NF frames are level 1 when short.
NUMERAL_TAKE = 25
# Nouns of those classes that are not counted one, two, three: a pair (*tveir
# skór* and *tvennir skór* are both right), a mass (*dót*, *peningur* =
# money), the few a class takes that a child does not count like this, and
# the family roles one has one of: "Ég hitti þrjá afa", "tvær dætur". (A
# leading _: build_freq.py ranks up the words of exercises.py, and words
# left OUT are not words the school material uses.)
_NUMERAL_SKIP = {"skór", "dót", "peningur", "hnífur", "band", "steinn", "óvinur", "náungi",
                "mamma", "pabbi", "faðir", "móðir", "amma", "afi", "dóttir", "sonur"}

def _numeral_frames():
    out = []
    for r in _C.rows("toluord/rammar.tsv", [
            ("þyngd", "int"), ("rammi", "text"), ("fall", "text"), ("tölur", "ints"), ("nafnorð", "list"),
            ("flokkar", "str"), ("sleppa", "list")]):
        if bool(r["nafnorð"]) == bool(r["flokkar"]):
            _bad(r, "fylltu út annaðhvort „nafnorð“ eða „flokkar“ / nouns or classes, one of the two")
        e = (r["þyngd"], r["rammi"], r["fall"], r["tölur"], r["nafnorð"] or r["flokkar"])
        out.append(e + ((r["sleppa"],) if r["sleppa"] else ()))
    return out


NUMERAL_FRAMES = _numeral_frames()

# Plural-only nouns: einir, tvennir, þrennir, fernir.
PLURAL_ONLY_NOUNS = ["buxur", "skæri", "gleraugu", "tónleikar", "dyr", "jól", "hjón"]
PLURAL_NUMERALS = {1: ("einn", "fn"), 2: ("tvennur", "lo"), 3: ("þrennur", "lo"), 4: ("fern", "lo")}

# The plural-only nouns with einir, tvennir, þrennir, fernir: hand-written
# (content/toluord/fleirtoluord.tsv) and frames × groups of such nouns
# (fleirtoluord-hopar.tsv, fleirtoluord-rammar.tsv).
NUMERAL_PLURAL_ONLY = _table("toluord/fleirtoluord.tsv", [
    ("þyngd", "int"), ("rammi", "text"), ("fall", "text"), ("tölur", "ints"), ("nafnorð", "list")])
PLURAL_ONLY_GROUPS = _dict("toluord/fleirtoluord-hopar.tsv", [("hópur", "text"), ("nafnorð", "list")])
PLURAL_ONLY_FRAMES = _table("toluord/fleirtoluord-rammar.tsv", [
    ("þyngd", "int"), ("rammi", "text"), ("fall", "text"), ("tölur", "ints"), ("hópar", "text")])

# Dates. Ordinals are written lemma by lemma (21. = tuttugasti og fyrsti).
ORDINAL_LEMMAS = {
    1: ("fyrstur", "lo"), 2: ("annar", "rt"), 3: ("þriðji", "rt"), 4: ("fjórði", "rt"),
    5: ("fimmti", "rt"), 6: ("sjötti", "rt"), 7: ("sjöundi", "rt"), 8: ("áttundi", "rt"),
    9: ("níundi", "rt"), 10: ("tíundi", "rt"), 11: ("ellefti", "rt"), 12: ("tólfti", "rt"),
    13: ("þrettándi", "rt"), 14: ("fjórtándi", "rt"), 15: ("fimmtándi", "rt"),
    16: ("sextándi", "rt"), 17: ("sautjándi", "rt"), 18: ("átjándi", "rt"),
    19: ("nítjándi", "rt"), 20: ("tuttugasti", "rt"), 30: ("þrítugasti", "rt"),
}
MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst",
          "september", "október", "nóvember", "desember"]
DAYS_IN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

# The case the date stands in, and why: content/toluord/dagsetningar.tsv.
#   (level, frame, case, why, days): days "ágúst 18-31, janúar 3-6" or ""
DATE_FRAMES = _table("toluord/dagsetningar.tsv", [
    ("þyngd", "int"), ("rammi", "text"), ("fall", "text"), ("skýring", "text"), ("dagar", "str")])

# ---------------------------------------------------------------- Fallstjórn

# Motion (þolfall) or rest (þágufall) after í / á / undir / yfir: hand-written
# pairs (content/fallstjorn/hreyfing.tsv) and sets of motion sentences, rest
# sentences and nouns (hreyfing-sett.tsv). Every item must
# have ONE right answer; the files say how.
#   MOTION_REST  (level, sentence, noun, column, motion?)
#   MOTION_SETS  (preposition, column, [motion], [rest], [nouns])
MOTION_REST = _table("fallstjorn/hreyfing.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("nafnorð", "text"), ("dálkur", "text"), ("hreyfing", "bool")])


def _motion_sets():
    out = []
    for rs in _C.groups("fallstjorn/hreyfing-sett.tsv", "sett", [
            ("sett", "int"), ("forsetning", "text"), ("dálkur", "text"), ("gerð", "text"),
            ("texti", "text")]).values():
        goes, stays, nouns = [], [], None
        for r in rs:
            if (r["forsetning"], r["dálkur"]) != (rs[0]["forsetning"], rs[0]["dálkur"]):
                _bad(r, "sama sett, önnur forsetning eða dálkur / one set, one preposition and column")
            if r["gerð"] == "hreyfing":
                goes.append(r["texti"])
            elif r["gerð"] == "kyrrstaða":
                stays.append(r["texti"])
            elif r["gerð"] == "nafnorð" and nouns is None:
                nouns = _C.split_list(r["texti"])
            else:
                _bad(r, "„gerð“ á að vera hreyfing, kyrrstaða eða (einu sinni) nafnorð")
        if not (goes and stays and nouns):
            _bad(rs[0], "sett þarf hreyfingu, kyrrstöðu og nafnorð / a set needs all three")
        out.append((rs[0]["forsetning"], rs[0]["dálkur"], goes, stays, nouns))
    return out


MOTION_SETS = _motion_sets()

# A verb that governs a case: hand-written (content/fallstjorn/sagnir.tsv) and
# frames × noun groups (sagnir-rammar.tsv × sagnir-hopar.tsv, so
# that every band has enough). Only items where the VERB governs the case.
#   VERB_CASE    (level, sentence, verb, case, column, nouns)
#   VERB_FRAMES  (bonus, sentence, verb, case, [(noun, column)])
VERB_CASE = _table("fallstjorn/sagnir.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("sögn", "text"), ("fall", "text"), ("dálkur", "text"),
    ("nafnorð", "list")])
_VC = _dict("fallstjorn/sagnir-hopar.tsv", [("hópur", "text"), ("nafnorð", "words:2-3")])


def _vc(name):
    if name not in _VC:
        raise _C.ContentError("content/fallstjorn/sagnir-hopar.tsv: enginn hópur heitir „%s“ / no group %r"
                              % (name, name))
    return _VC[name]


# The groups by the names the builders and older notes know them by.
VC_FAMILY, VC_OTHERS, VC_PEOPLE = _vc("fjölskylda"), _vc("aðrir"), _vc("fólk")
VC_ANIMALS, VC_PETS, VC_VISITED = _vc("dýr"), _vc("gæludýr"), _vc("heimsótt")
VC_THINGS, VC_STOLEN, VC_THROWN = _vc("hlutir"), _vc("stolið"), _vc("kastað")
VC_SHUT, VC_RUBBISH, VC_PUSHED = _vc("lokað"), _vc("rusl"), _vc("ýtt")
VC_AWAITED, VC_FETCHED = _vc("beðið"), _vc("sótt")


def _verb_frames():
    out = []
    for r in _C.rows("fallstjorn/sagnir-rammar.tsv", [
            ("bónus", "int"), ("setning", "text"), ("sögn", "text"), ("fall", "text"), ("hópur", "text")]):
        names = [x.strip() for x in r["hópur"].split("+")]
        nouns = _vc(names[0]) if len(names) == 1 else [n for x in names for n in _vc(x)]
        out.append((r["bónus"], r["setning"], r["sögn"], r["fall"], nouns))
    return out


VERB_FRAMES = _verb_frames()

# Impersonal verbs (fs_operson): every frame of
# content/fallstjorn/opersonulegar.tsv with every subject of
# opersonulegar-frumlog.tsv, in each tense it is written for. The file says
# what the case column means ("op", "ÞGF", "NF" for the traps) and the rules.
#   IMPERSONAL_FRAMES    (bonus, verb, case, present, past)
#   IMPERSONAL_SUBJECTS  (lemma, class, column, level bonus)
IMPERSONAL_FRAMES = _table("fallstjorn/opersonulegar.tsv", [
    ("bónus", "int"), ("sögn", "text"), ("fall", "text"), ("nútíð", "opt"), ("þátíð", "opt")])
IMPERSONAL_SUBJECTS = [r["frumlag"] + (r["bónus"],) for r in _C.rows(
    "fallstjorn/opersonulegar-frumlog.tsv", [("frumlag", "word:3"), ("bónus", "int")])]

# ---------------------------------------------------------------- Óbeygjanleg

# Preposition or adverb: hand-written (content/obeygjanleg/fs-ao.tsv) and
# generated pairs (fs-ao-rammar.tsv).
#   ADV_OR_PREP      (level, sentence, the word, "fs" | "ao")
#   ADV_PREP_FRAMES  (word, [(preposition frame, case, [(noun, column)])], [adverb sentences])
ADV_OR_PREP = _table("obeygjanleg/fs-ao.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("orð", "text"), ("flokkur", "text")])


def _adv_prep_frames():
    out = []
    for w, rs in _C.groups("obeygjanleg/fs-ao-rammar.tsv", "orð", [
            ("orð", "text"), ("gerð", "text"), ("setning", "text"), ("fall", "str"),
            ("nafnorð", "words:2-3")]).items():
        preps, advs = [], []
        for r in rs:
            if r["gerð"] == "forsetning" and r["fall"] and r["nafnorð"]:
                preps.append((r["setning"], r["fall"], r["nafnorð"]))
            elif r["gerð"] == "atviksorð" and not r["fall"] and not r["nafnorð"]:
                advs.append(r["setning"])
            else:
                _bad(r, "forsetning: fall og nafnorð; atviksorð: hvorugt / a preposition takes a case "
                        "and nouns, an adverb neither")
        out.append((w, preps, advs))
    return out


ADV_PREP_FRAMES = _adv_prep_frames()

# Choose the conjunction: hand-written contrast sets (content/obeygjanleg/
# samtengingar.tsv; the meaning-only choices stay there) and the generated
# ones, where the grammar or plain fact leaves exactly one option
# (samtengingar-*.tsv). The files say the rules.
#   CONJUNCTION   (level, sentence, right, [wrong, wrong, wrong], why)
#   CONJ_COMPARE  (adjective, [((subject, column | None), (the other, column | None))])
#   CONJ_WHETHER  ([frames], [clauses])
CONJUNCTION = _table("obeygjanleg/samtengingar.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("svar", "text"), ("rangt", "list"), ("skýring", "text")])
CONJ_COMPARE = [(adj, [(r["fyrra"], r["seinna"]) for r in rs]) for adj, rs in _C.groups(
    "obeygjanleg/samtengingar-samanburdur.tsv", "lýsingarorð",
    [("lýsingarorð", "text"), ("fyrra", "wordopt"), ("seinna", "wordopt")]).items()]
CONJ_PAIRS = _table("obeygjanleg/samtengingar-por.tsv", [("fyrra", "text"), ("seinna", "text")])
_CF = _C.groups("obeygjanleg/samtengingar-rammar.tsv", "listi", [("listi", "text"), ("texti", "text")])
_CF_KNOWN = ("bæði", "hvorki", "annaðhvort", "hvort-rammi", "hvort-setning", "sem", "að")
for _k, _rs in _CF.items():
    if _k not in _CF_KNOWN:
        _bad(_rs[0], "„listi“ á að vera eitt af / must be one of: " + ", ".join(_CF_KNOWN))
_cf = lambda k: [r["texti"] for r in _CF.get(k, [])]
CONJ_BOTH, CONJ_NEITHER, CONJ_EITHER = _cf("bæði"), _cf("hvorki"), _cf("annaðhvort")
CONJ_WHETHER = (_cf("hvort-rammi"), _cf("hvort-setning"))
CONJ_RELATIVE, CONJ_SAID = _cf("sem"), _cf("að")
#   CONJ_CAUSE  (cause, result): "{result} af því að {cause}", "{cause} svo að {result}"
#   CONJ_ORDER  (first, then, then', first'): "{first} áður en {then}", "{then'} eftir að {first'}"
CONJ_CAUSE = _table("obeygjanleg/samtengingar-orsok.tsv", [("orsök", "text"), ("afleiðing", "text")])
CONJ_ORDER = _table("obeygjanleg/samtengingar-rod.tsv", [
    ("fyrst", "text"), ("svo", "text"), ("svo 2", "text"), ("fyrst 2", "text")])

# Conjunctions of more than one word. BÍN lists words, not phrases, so the
# build checks that every word of each is in BÍN and that its last word is
# a conjunction there; an option with a space must be one of these.
CONJ_PHRASES = {"af því að", "til þess að", "svo að", "hvort sem", "áður en", "eftir að"}

# Connectives of cause, time and contrast, and understanding the paired ones
# (issue #28, docs/DLD-PLAN.md §3; content/obeygjanleg/tengiord.tsv and
# tengiord-skilningur.tsv, whose headers hold the rules). Short sentences for
# pupils with developmental language disorder. Each wrong option carries the
# reason it fails, which the pupil who picks it reads.
#   CONNECTIVE        (sentence with ___, right, why, [(wrong, why not) × 3])
#   CONNECTIVE_SENSE  (sentence, question, right, why, [(wrong, why not) × 3])
_WRONG3 = [(c, "text") for k in "123" for c in ("rangt " + k, "af hverju ekki " + k)]
def _wrong3(r):
    return [(r["rangt " + k], r["af hverju ekki " + k]) for k in "123"]
CONNECTIVE = [(r["setning"], r["svar"], r["skýring"], _wrong3(r)) for r in _C.rows(
    "obeygjanleg/tengiord.tsv", [("setning", "text"), ("svar", "text"), ("skýring", "text")] + _WRONG3)]
CONNECTIVE_SENSE = [(r["setning"], r["spurning"], r["svar"], r["skýring"], _wrong3(r)) for r in _C.rows(
    "obeygjanleg/tengiord-skilningur.tsv",
    [("setning", "text"), ("spurning", "text"), ("svar", "text"), ("skýring", "text")] + _WRONG3)]
# The five connectives CONNECTIVE chooses among, and whether the verb comes
# straight after each (an adverb in first place: *Þess vegna fór ég*) or the
# subject first (a conjunction: *af því að ég fór*). The build holds every
# answer to it.
CONNECTIVES = {"af því að": False, "þess vegna": True, "þegar": False, "síðan": True, "en": False}

# Synonyms and antonyms (content/ordafordi/samheiti.tsv, andheiti.tsv): groups
# of words that mean the same, by word class; pairs of opposites. A
# distractor is never taken from the same group or from an antonym.
#   SYNONYMS  {class: [[word, word, ...], ...]}
#   ANTONYMS  {class: [(word, opposite), ...]}
# The files' last column names the ÍNO sense a word has in its line, where that
# is not the first one ("léttur=2"), or that none fits ("kisa=-"):
#   SYNONYM_SENSES, ANTONYM_SENSES  {class: [{word: "2" or "-"}, ...]}, one
#   dict a line, in the order of the lists above.
# NEVER_TOGETHER (aldrei-saman.tsv): near-synonyms in no group together, never a
# wrong option beside each other: {class: [(word, word), ...]}.
def _by_class(rel, cols, item):
    out = {}
    for r in _C.rows(rel, cols):
        out.setdefault(r["orðflokkur"], []).append(item(r))
    return out


def _senses(r):
    return dict(x.partition("=")[::2] for x in r["merkingar"])


_SYN = ("ordafordi/samheiti.tsv", [("orðflokkur", "text"), ("orð", "list"), ("merkingar", "list")])
_ANT = ("ordafordi/andheiti.tsv", [("orðflokkur", "text"), ("orð", "text"), ("andheiti", "text"), ("merkingar", "list")])
SYNONYMS = _by_class(*_SYN, lambda r: r["orð"])
SYNONYM_SENSES = _by_class(*_SYN, _senses)
ANTONYMS = _by_class(*_ANT, lambda r: (r["orð"], r["andheiti"]))
ANTONYM_SENSES = _by_class(*_ANT, _senses)
NEVER_TOGETHER = _by_class("ordafordi/aldrei-saman.tsv", [("orðflokkur", "text"), ("orð", "text"), ("aldrei með", "text"),
                                                          ("ástæða", "text")], lambda r: (r["orð"], r["aldrei með"]))

# Word in context: exactly one option makes sense, every option a noun in the
# same BÍN mark. Hand-written (content/ordafordi/samhengi.tsv) and generated
# from what fits and what cannot (samhengi-rammar.tsv).
#   WORD_IN_CONTEXT         (level, sentence, mark, right, [wrong, wrong, wrong], sense)
#   WORD_IN_CONTEXT_FRAMES  (bonus, sentence, mark, [fits], [cannot]); a fit
#                           may end in =N or =- (the ÍNO sense, review M1)
WORD_IN_CONTEXT = _table("ordafordi/samhengi.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("mark", "text"), ("svar", "text"), ("rangt", "list"),
    ("merking", "str")])
WORD_IN_CONTEXT_FRAMES = _table("ordafordi/samhengi-rammar.tsv", [
    ("bónus", "int"), ("setning", "text"), ("mark", "text"), ("passar", "list"), ("passar ekki", "list")])

# The graded meaning question (issue #11): which of three sentences uses the
# word with the right meaning. One right sentence and two or three where the
# word stands in another word's place (content/ordafordi/merking.tsv).
#   MEANING_CHOICE  (level, word, class, sense, origin, right, [wrong, wrong(, wrong)])
MEANING_CHOICE = [
    (lvl, o, c, sense, origin, right, [w for w in wrong if w])
    for lvl, o, c, sense, origin, right, *wrong in _table("ordafordi/merking.tsv", [
        ("þyngd", "int"), ("orð", "text"), ("orðflokkur", "text"), ("merking", "str"), ("uppruni", "text"),
        ("setning", "text"), ("rangt 1", "text"), ("rangt 2", "text"), ("rangt 3", "str")])]

# Words never offered for sorting without a sentence: the vocabulary filter
# (vocab_filter.py) is about lemmas in exercises; these are fine words that
# only occur in fixed phrases (í gær, alls konar) or are odd for 8th grade.
SORT_SKIP = {"ríða", "byssa", "guð", "almáttugur", "gær", "konar", "öllsömul", "sitthvað",
             "mestallur", "eður", "uns", "áhyggja", "neðanjarðar", "snemmt", "brott",
             "lítt", "senn", "beinlínis", "aldeilis", "vitaskuld", "bandarískur", "eilífur",
             "fremja", "deyja", "eyðileggja", "náungi", "sundur", "frammi", "mis", "margur",
             "hve", "samstundis", "sömuleiðis", "skulu", "hljóta",
             # *meðfram ánni*: a preposition to the pupil, an adverb only to BÍN
             "meðfram"}

# ---------------------------------------------------------------- Villuveiðar

# HUNT: the errors Icelandic teenagers actually make, one
# sentence per line of content/villuveidar/villur.tsv. The file's header says
# what each column holds and what the build checks; build_exercises.py looks
# every word inside the [brackets] up in BÍN. H() makes the item of one line
# (and is what tests/content/hunt-bank.test.js builds its bad items with).
def H(band, t, wrong, spec, why, patterns="", **checks):
    return dict(band=band, t=t, wrong=wrong, spec=[spec] if isinstance(spec, tuple) else spec,
                why=why, p=[x for x in patterns.split(",") if x], **checks)


def _hunt():
    out = []
    for r in _C.rows("villuveidar/villur.tsv", [
            ("þyngd", "int"), ("setning", "text"), ("villa", "text"), ("orð", "words:3"),
            ("skýring", "text"), ("mynstur", "str"), ("ópersónuleg", "str"), ("nefnifall", "str"),
            ("fallstjórn", "str"), ("líka rétt", "list"), ("greinist", "str")]):
        checks = {}
        for col, key in (("ópersónuleg", "op"), ("fallstjórn", "gov")):
            if r[col]:
                pair = tuple(r[col].split("|"))
                if len(pair) != 2:
                    _bad(r, "„%s“ á að vera orð|fall / expected word|case" % col)
                checks[key] = pair
        if r["nefnifall"]:
            checks["nf"] = r["nefnifall"]
        if r["líka rétt"]:
            checks["also"] = r["líka rétt"]
        if r["greinist"] not in ("", "nei"):
            _bad(r, "„greinist“ á að vera „nei“ eða autt / expected nei or nothing")
        if r["greinist"] == "nei":
            checks["parse"] = False
        out.append(H(r["þyngd"], r["setning"], r["villa"], r["orð"], r["skýring"], r["mynstur"], **checks))
    return out


HUNT = _hunt()

# ---------------------------------------------------------------- Setningafræði

# „Hver gerði hvað?“ (issue 27): a sentence, a verb in it, and who did what to
# whom — the gerandi and the þolandi, which in a passive are NOT the frumlag
# and the andlag. One line per verb; a sentence with a relative clause has
# two. The key is checked against the parse (who_did.py, where the rules
# are); build_exercises.py refuses an item whose parse says otherwise.
#   (level, kind, sentence, verb lemma, gerandi, þolandi, file:line)
# Level = the structure, one at a time: 1 passive, 3 a relative clause whose
# *sem* is the doer (or that ends the sentence), 5 one whose *sem* is the one
# it is done to, or a passive inside a relative clause.
#
# The leading _ keeps these sentences out of build_freq.py's "school
# material" lift (as _NUMERAL_SKIP above): with it, adding an item here adds
# an item and nothing else; without it the new words (*geitungur*,
# *bólusetja*) would move in the frequency ranking, and with them the
# vocabulary and every data file.
_WHO_DID = [(r["þyngd"], r["gerð"], r["setning"], r["sögn"], r["gerandi"], r["þolandi"],
             "%s:%d" % (r.file, r.line))
            for r in _C.rows("setningafraedi/hver-gerdi-hvad.tsv", [
                ("þyngd", "int"), ("gerð", "text"), ("setning", "text"), ("sögn", "text"),
                ("gerandi", "text"), ("þolandi", "text"), ("athugasemd", "str")])]

# ---------------------------------------------------------------- Sameina og skipta

# COMBINE (issue #29): two short sentences and the same thing said in one
# sentence with a subordinate clause, one pair per line of
# content/malbeiting/sameina.tsv. Asked in both directions. The file's header
# says what each column holds and what the build checks: build_exercises.py
# has Greynir parse every sentence of a pair and refuses the pair unless each
# short sentence is one main clause and each joined sentence holds exactly one
# subordinate clause of the kind the pair names, opened by its conjunction
# (clause_shape.py).
#   COMBINE  (level, kind, conjunction, a, b, [joined, also …], [[a, b], also …], line, [odd …])
#            kind: orsök | tíð | skýring | tilvísun; line: the line of the file;
#            odd: the column "óvenjulegt" — joined sentences that are right but
#            unusual in everyday speech (a native speaker's review): accepted,
#            and the pupil is pointed to the model. Checked like every joined one.
# (Tuples and a line NUMBER on purpose: build_freq.py reads every string in
# this module as school material, a dict's keys and a file path included.)
COMBINE_KINDS = ("orsök", "tíð", "skýring", "tilvísun")


def _two(text):
    """"A. B." -> ["A.", "B."]: the two sentences of one cell, or None."""
    parts = [x.strip() for x in text.replace(". ", ".\n").split("\n")]
    return parts if len(parts) == 2 and all(parts) else None


def _combine():
    out = []
    for r in _C.rows("malbeiting/sameina.tsv", [
            ("þyngd", "int"), ("gerð", "text"), ("tenging", "text"), ("fyrri", "text"), ("seinni", "text"),
            ("saman", "text"), ("líka saman", "str"), ("líka sundur", "str"), ("óvenjulegt", "str")]):
        if r["gerð"] not in COMBINE_KINDS:
            _bad(r, "„gerð“ á að vera %s / expected one of these" % ", ".join(COMBINE_KINDS))
        apart = [[r["fyrri"], r["seinni"]]]
        for alt in [x.strip() for x in r["líka sundur"].split(" / ") if x.strip()]:
            two = _two(alt)
            if not two:
                _bad(r, "„líka sundur“: hver leið á að vera tvær setningar / each way must be two sentences (%r)" % alt)
            apart.append(two)
        joined = [r["saman"]] + [x.strip() for x in r["líka saman"].split(" / ") if x.strip()]
        odd = [x.strip() for x in r["óvenjulegt"].split(" / ") if x.strip()]
        for t in odd:
            if t in joined:
                _bad(r, "„óvenjulegt“: setningin stendur líka í „saman“ eða „líka saman“ / listed twice (%r)" % t)
        out.append((r["þyngd"], r["gerð"], r["tenging"], r["fyrri"], r["seinni"], joined, apart, r.line, odd))
    return out


COMBINE = _combine()

# ============================================================================
# Issue #247: the ten nodes of the curriculum map that had no questions.
# What each list is for is at the top of its file in content/; the checks the
# build holds them to are in exercises_more.py.
# ============================================================================

def _wrongs(r, stem, n=3):
    return [r["%s %d" % (stem, k)] for k in range(1, n + 1)]

def _reasons(r, n=2):
    return [(r["rangt %d" % k], r["af hverju ekki %d" % k]) for k in range(1, n + 1)]

# ---------------------------------------------------------------- Atviksorð
# Kinds of adverb (content/obeygjanleg/atviksord-flokkar.tsv): only adverbs
# that are of one kind wherever they stand. The kinds are the closed list
# below; each has the question that finds it (asked by ob_ao_flokkur).
#   ADVERB_KINDS      {kind: the question that finds it}
#   ADVERB_KIND       {adverb: kind}
ADVERB_KINDS = {
    "háttaratviksorð": "hvernig?",
    "staðaratviksorð": "hvar? hvert? hvaðan?",
    "tíðaratviksorð": "hvenær? hve oft? hve lengi?",
    "spurnaratviksorð": "",
    "áhersluatviksorð": "hversu?",
}
ADVERB_KIND = _dict("obeygjanleg/atviksord-flokkar.tsv", [("atviksorð", "text"), ("flokkur", "text")])

# inn, inni or innan (content/obeygjanleg/atviksord-stadur.tsv): the sets of
# three — motion to (hvert?), rest (hvar?), motion from (hvaðan?) — are a
# closed table; an item's answer is one member and the other two are its
# wrong options.
#   ADVERB_PLACE_SETS  [(hvert, hvar, hvaðan)]
#   ADVERB_PLACE       (sentence with ___, answer)
ADVERB_PLACE_SETS = [
    ("inn", "inni", "innan"), ("út", "úti", "utan"), ("upp", "uppi", "ofan"),
    ("niður", "niðri", "neðan"), ("heim", "heima", "heiman"), ("fram", "frammi", "framan"),
    ("hingað", "hér", "héðan"), ("þangað", "þar", "þaðan"), ("hvert", "hvar", "hvaðan"),
]
ADVERB_PLACE = _table("obeygjanleg/atviksord-stadur.tsv", [("setning", "text"), ("svar", "text")])

# Comparison of adverbs in a sentence (content/obeygjanleg/atviksord-stig.tsv);
# the form is BÍN's.
#   ADVERB_DEGREE  (sentence with ___, adverb, "miðstig" | "efsta stig")
ADVERB_DEGREES = {"miðstig": "MST", "efsta stig": "EST"}
ADVERB_DEGREE = _table("obeygjanleg/atviksord-stig.tsv", [
    ("setning", "text"), ("atviksorð", "text"), ("stig", "text")])

# ---------------------------------------------------------------- Orðtök, málshættir, orðasambönd
#   IDIOMS        (level, idiom, meaning, [wrong ×3], example with _key word_,
#                  [wrong key words ×3], why, source)
#   PROVERBS      (level, beginning, ending, [wrong endings ×3], meaning,
#                  [wrong meanings ×3], why, source)
#   COLLOCATIONS  (level, sentence with ___, answer, [wrong ×3], phrase, its meaning, why)
IDIOMS = [(r["þyngd"], r["orðtak"], r["merking"], _wrongs(r, "rangt"), r["dæmi"], r["eyða röng"],
           r["skýring"], r["heimild"]) for r in _C.rows("ordafordi/ordtok.tsv", [
    ("þyngd", "int"), ("orðtak", "text"), ("merking", "text"), ("rangt 1", "text"), ("rangt 2", "text"),
    ("rangt 3", "text"), ("dæmi", "text"), ("eyða röng", "list"), ("skýring", "text"), ("heimild", "text")])]
PROVERBS = [(r["þyngd"], r["upphaf"], r["endir"], _wrongs(r, "rangur endir"), r["merking"],
             _wrongs(r, "röng merking"), r["skýring"], r["heimild"]) for r in _C.rows("ordafordi/malshaettir.tsv", [
    ("þyngd", "int"), ("upphaf", "text"), ("endir", "text"), ("rangur endir 1", "text"),
    ("rangur endir 2", "text"), ("rangur endir 3", "text"), ("merking", "text"), ("röng merking 1", "text"),
    ("röng merking 2", "text"), ("röng merking 3", "text"), ("skýring", "text"), ("heimild", "text")])]
COLLOCATIONS = [(r["þyngd"], r["setning"], r["svar"], _wrongs(r, "rangt"), r["orðasamband"], r["merking"],
                 r["skýring"]) for r in _C.rows("ordafordi/ordasambond.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("svar", "text"), ("rangt 1", "text"), ("rangt 2", "text"),
    ("rangt 3", "text"), ("orðasamband", "text"), ("merking", "text"), ("skýring", "text")])]

# ---------------------------------------------------------------- Orðhlutar og samsett orð
#   COMPOUNDS        (level, word, (first lemma, class), (second lemma, class), kind)
#   WORD_PARTS       (level, word, part with its hyphen, kind of part, why)
# The kinds of compound, and the closed lists of prefixes and suffixes a
# forskeyti or viðskeyti line must be one of.
# (tengihljóðssamsetning is Málvísir's word for what other books call a
# bandstafs- or tengistafssamsetning)
COMPOUND_KINDS = ("stofnsamsetning", "eignarfallssamsetning", "tengihljóðssamsetning")
COMPOUNDS = _table("ordafordi/samsett-ord.tsv", [
    ("þyngd", "int"), ("orð", "text"), ("fyrri liður", "word:2"), ("seinni liður", "word:2"), ("gerð", "text")])
PART_KINDS = ("forskeyti", "rót", "viðskeyti", "beygingarending")
PREFIXES = ("ó", "mis", "van", "for", "endur", "sam", "tor", "al", "and", "ör", "of", "sí", "fjöl", "auð",
            "frum", "gagn", "ný", "sér", "aðal", "einka", "megin", "van")
SUFFIXES = ("ari", "andi", "ing", "ning", "un", "legur", "lega", "ugur", "óttur", "samur", "ni", "dómur", "skapur",
            "leiki", "leikur", "ingur", "lingur", "ill", "ull", "sla", "ð", "d", "t", "ska", "na", "laus", "ur",
            "i", "a", "an", "að", "naður", "aður", "ungur", "nd", "sl", "indi", "erni", "ald", "elsi", "háttur")
WORD_PARTS = _table("ordafordi/ordhlutar.tsv", [
    ("þyngd", "int"), ("orð", "text"), ("hluti", "text"), ("tegund", "text"), ("skýring", "text")])

# ---------------------------------------------------------------- Hljóðbreytingar
#   SOUND_CHANGES    {kind: the vowel changes it may be, "from>to"}; hljóðskipti
#                    has no table (the alternations are those of the strong verbs)
#   SOUND_PAIRS      (level, word 1, word 2, kind, "from>to", why)
SOUND_CHANGES = {
    "i-hljóðvarp": ("a>e", "á>æ", "e>i", "o>e", "o>y", "ó>æ", "u>y", "ú>ý", "jú>ý", "jó>ý", "au>ey", "ö>e"),
    "u-hljóðvarp": ("a>ö", "a>u"),
    "klofning": ("e>ja", "e>jö"),
    "hljóðskipti": (),
}
SOUND_PAIRS = _table("ordafordi/hljodbreytingar.tsv", [
    ("þyngd", "int"), ("orð 1", "text"), ("orð 2", "text"), ("breyting", "text"), ("hljóð", "text"),
    ("skýring", "text")])

# ---------------------------------------------------------------- Málsnið
#   REGISTER_WORD      (level, sentence with one _informal word_, answer, [wrong ×3], why)
#   REGISTER_FIND      (level, sentence with one to three _informal_ words, why)
#   REGISTER_SENTENCE  (level, situation, right, [(wrong, why not) ×2], why)
# INFORMAL: words of talmál that BÍN's core vocabulary does not hold (slettur,
# clipped forms). Only a word between underscores, or in a wrong option of
# REGISTER_SENTENCE, may be one of them.
INFORMAL = set()
REGISTER_WORD = [(r["þyngd"], r["setning"], r["svar"], _wrongs(r, "rangt"), r["skýring"]) for r in _C.rows(
    "malbeiting/malsnid-ord.tsv", [("þyngd", "int"), ("setning", "text"), ("svar", "text"), ("rangt 1", "text"),
                                   ("rangt 2", "text"), ("rangt 3", "text"), ("skýring", "text")])]
REGISTER_FIND = _table("malbeiting/malsnid-finna.tsv", [("þyngd", "int"), ("setning", "text"), ("skýring", "text")])
REGISTER_SENTENCE = [(r["þyngd"], r["aðstæður"], r["rétt"], _reasons(r), r["skýring"]) for r in _C.rows(
    "malbeiting/malsnid-setningar.tsv", [
        ("þyngd", "int"), ("aðstæður", "text"), ("rétt", "text"), ("rangt 1", "text"), ("af hverju ekki 1", "text"),
        ("rangt 2", "text"), ("af hverju ekki 2", "text"), ("skýring", "text")])]

# ---------------------------------------------------------------- Stafsetning og greinarmerki
# Each spelling list names, for every item, the rule it practises (`regla`);
# the rules — their name, the one sentence to remember, the paragraph of the
# ritreglur — are in the *-reglur.tsv file beside the list.
#   SPELL_RULES     {topic: {rule: (name, sentence, source)}}
#   SPELL_NN        (level, sentence with ___, right, wrong, rule, why)
#   SPELL_Y         (level, sentence with ___, right, wrong, rule, related word or "", why)
#   CAPITAL_WORDS   (level, word as it is written, rule, why)
#   CAPITAL_SENTENCES (level, sentence, [traps], why)
#   PUNCTUATION     (level, text with ___, the mark's name, [wrong names ×3], rule, why)
#   PUNCT_SENTENCES (level, right, [(wrong, why not) ×2], rule, why)
def _rules(rel):
    out = {}
    for r in _C.rows(rel, [("regla", "text"), ("nafn", "text"), ("minnisregla", "text"), ("heimild", "text")]):
        if r["regla"] in out: _bad(r, "reglan „%s“ kemur tvisvar fyrir / the rule appears twice" % r["regla"])
        out[r["regla"]] = (r["nafn"], r["minnisregla"], r["heimild"])
    return out
SPELL_RULES = {
    "nn": _rules("stafsetning/n-nn-reglur.tsv"),
    "y": _rules("stafsetning/y-reglur.tsv"),
    "stafur": _rules("stafsetning/stor-stafur-reglur.tsv"),
    "merki": _rules("stafsetning/greinarmerki-reglur.tsv"),
}
SPELL_NN = _table("stafsetning/n-nn.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("rétt", "text"), ("rangt", "text"), ("regla", "text"), ("skýring", "text")])
# The y-rules that name the vowel a related word must have.
Y_RULE_VOWEL = {"u-y": "u", "o-y": "o", "ú-ý": "ú", "jú-ý": "jú", "jó-ý": "jó", "au-ey": "au"}
SPELL_Y = _table("stafsetning/y.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("rétt", "text"), ("rangt", "text"), ("regla", "text"),
    ("skylt orð", "str"), ("skýring", "text")])
CAPITAL_WORDS = _table("stafsetning/stor-stafur-ord.tsv", [
    ("þyngd", "int"), ("orð", "text"), ("regla", "text"), ("skýring", "text")])
CAPITAL_SENTENCES = _table("stafsetning/stor-stafur-setningar.tsv", [
    ("þyngd", "int"), ("setning", "text"), ("gildrur", "list"), ("skýring", "text")])
PUNCT_MARKS = {"punktur": ".", "komma": ",", "spurningarmerki": "?", "upphrópunarmerki": "!", "tvípunktur": ":",
               "semíkomma": ";", "gæsalappir": "„ “", "ekkert": ""}
# Abbreviations a punctuation item may be about; their letters are not words.
ABBREVIATIONS = {"t", "d", "td", "o", "s", "frv", "þ", "e", "kl", "kr", "nr", "kg", "km", "m", "cm", "bls", "u", "þ", "b"}
PUNCTUATION = _table("stafsetning/greinarmerki.tsv", [
    ("þyngd", "int"), ("texti", "text"), ("svar", "text"), ("rangt", "list"), ("regla", "text"), ("skýring", "text")])
PUNCT_SENTENCES = [(r["þyngd"], r["rétt"], _reasons(r), r["regla"], r["skýring"]) for r in _C.rows(
    "stafsetning/greinarmerki-setningar.tsv", [
        ("þyngd", "int"), ("rétt", "text"), ("rangt 1", "text"), ("af hverju ekki 1", "text"), ("rangt 2", "text"),
        ("af hverju ekki 2", "text"), ("regla", "text"), ("skýring", "text")])]
