# -*- coding: utf-8 -*-
"""The parts of the LÍNO-2 compounds (issue #139) -> data/word_parts.js.

Step 5 of the Orðakort asks for related words, among them words "af sama
stofni". Many LÍNO-2 words are compounds: *umhverfisvernd* is made of
*umhverfi* and *vernd*. This writes, for every LÍNO-2 word of the lexicon
that is such a compound, its two parts:

    "umhverfisvernd|kvk": ["umhverfis", "umhverfi|hk", "vernd|kvk"]

the first part as it stands in the word (the modifier), the lemma that form
is of, and the head; each lemma with its BÍN word class, so that
`lex.lookup(lemma, class)` finds it. src/js/tasks/wordcard.js reads it (the
step `stofn`). The file is its own module, not a key of data/data_bundle.js,
so its size is its own (#188 measures the lexicon's).

A split is written only when every one of these holds; a word that fails
one is left out, and the build prints how many fell at each rule. A wrong
part is worse than a missing one: the card then simply has no `stofn` step.

  1. ÍNO splits the word into exactly two parts (ino_phrases.compounds(),
     the `compounds` feature of the headword: *umhverfis-vernd*).
  2. islenska's compound splitter (BinPackage, the one Greynir uses for a
     compound BÍN does not list) offers the same two parts. ÍNO's feature
     also marks derivation (*breyt-ing*, *kaup-andi*); the splitter only
     cuts where both sides are parts BÍN's compounds are made of, so the two
     agreeing leaves the compounds.
  3. Neither part is on the closed lists of prefixes and suffixes the
     Orðhlutar questions use (pipeline/exercises.py PREFIXES, SUFFIXES):
     *for-faðir* is a prefix and a word, not two words.
  4. The head is a BÍN lemma of the word's own class (the head of an
     Icelandic compound gives it its class and gender) and a word of the
     lexicon.
  5. The modifier is a noun or adjective form in BÍN: a genitive or the bare
     singular (or the plural of a plural-only noun) of a noun, or a positive
     form of an adjective. It is no form of a closed-class word or an adverb
     (*við-*, *frá-*, *nú-*, *ein-* are prepositions, adverbs, numerals
     first, whatever noun shares their spelling: *viður* is wood). It is a
     form of exactly one noun or adjective in BÍN, and that word is in the
     lexicon: *sár* the noun and *sár* the adjective leave *sársauki* out,
     and *loka-* (of *lok*, or of *loka* the latch?) leaves *lokaorð* out.

What the issue also names, inflecting whole phrases with reynir.NounPhrase
(*sjálfbær þróun* -> *sjálfbærrar þróunar*), has nothing to work on: LÍNO-2
v1.0 lists single words only (sources/lino2.csv has no lemma with a space).
The build says so (`phrases`) and checks it, so the day the list has a phrase
it is seen.

The rules are in `split()`, which takes what BÍN says as arguments, so
pipeline/tests/test_word_parts.py runs them without BÍN.
"""
import json
import sys
from collections import Counter
from pathlib import Path

import exercises as X
import ino_phrases as INO

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

NOUN = frozenset(("kk", "kvk", "hk"))
OPEN = NOUN | {"lo", "so"}
# The marks of a noun that can stand as the first part of a compound: the
# genitive (eignarfallssamsetning), the bare singular (stofnsamsetning), and
# the nominative plural for a noun with no singular (*rök*).
_STEM_MARKS = ("NFET", "ÞFET", "NFFT")


def modifier_reading(ofl, mark):
    """Can a BÍN reading of this class and mark be a compound's first part?"""
    if ofl in NOUN:
        return not mark.endswith("gr") and (mark.startswith("EF") or mark in _STEM_MARKS)
    if ofl == "lo":
        return mark.startswith("FSB")
    return False


def split(word, cls, ino_split, candidates, head_classes, readings, have):
    """The parts of one word, or (None, the rule it fails).

    word, cls      the lexicon word and its BÍN class
    ino_split      ÍNO's two parts, or None (rule 1)
    candidates     islenska's compound splits of the word, lists of parts (rule 2)
    head_classes   the BÍN classes the second part is a lemma (hluti alm) of
    readings       BÍN's readings of the first part as a whole word:
                   (lemma, class, hluti, mark)
    have           the (lemma, class) pairs of the lexicon
    """
    if not ino_split:
        return None, "1 ÍNO does not split it in two"
    a, h = ino_split
    if [a, h] not in [list(c) for c in candidates]:
        return None, "2 islenska's splitter does not split it so"
    if a in X.PREFIXES or h in X.SUFFIXES:
        return None, "3 a part is a prefix or a suffix"
    if cls not in head_classes or (h, cls) not in have:
        return None, "4 the head is no lemma of the word's class in the lexicon"
    if any(ofl not in OPEN for _, ofl, _, _ in readings):
        return None, "5 the first part is also a closed-class word or an adverb"
    lemmas = sorted({(lemma, ofl) for lemma, ofl, hluti, mark in readings
                     if hluti == "alm" and modifier_reading(ofl, mark)})
    if not lemmas:
        return None, "5 the first part is no noun or adjective form"
    if len(lemmas) > 1:
        return None, "5 the first part can be a form of two words"
    (ml, mc), = lemmas
    if (ml, mc) not in have:
        return None, "5 the first part is a form of no word of the lexicon"
    if ml == word or h == word:
        return None, "4 a part is the word itself"
    return [a, "%s|%s" % (ml, mc), "%s|%s" % (h, cls)], None


def lino_phrases():
    """The LÍNO-2 lemmas that are more than one word."""
    import lino
    path = ROOT / lino.LINO_CSV
    if not path.exists():
        return []
    return sorted(lemma for lemma, _, _ in lino.parse(path.read_text(encoding="utf-8")) if " " in lemma.strip())


def main():
    from islenska import Bin
    from islenska.bindb import Wordbase

    b = Bin()
    lex = json.loads((DATA / "lexicon.json").read_text(encoding="utf-8"))
    have = {(w["o"], w["c"]) for w in lex["w"]}
    splits = INO.compounds()

    def readings(form):
        _, ms = b.lookup(form)
        return [(m.ord, m.ofl, m.hluti, m.mark) for m in ms if m.bmynd == form]

    def head_classes(lemma):
        _, ms = b.lookup_lemmas(lemma)
        return {m.ofl for m in ms if m.ord == lemma and m.hluti == "alm"}

    out, why = {}, Counter()
    words = sorted({(w["o"], w["c"]) for w in lex["w"] if w.get("lino")})
    for o, c in words:
        sp = splits.get(o)
        parts, fail = split(o, c, sp, Wordbase.slice_compound_word_candidates(o) if sp else [],
                            head_classes(sp[1]) if sp else set(), readings(sp[0]) if sp else [], have)
        if parts:
            out["%s|%s" % (o, c)] = parts
        else:
            why[fail] += 1

    phrases = lino_phrases()
    if phrases:
        # Nothing reads a phrase yet: say so loudly rather than pass it by.
        print("word_parts: LÍNO-2 now lists phrases (%d), which nothing inflects yet: %s"
              % (len(phrases), ", ".join(phrases[:10])), file=sys.stderr)

    js = ("/* Built by pipeline/build_word_parts.py from LÍNO-2, ÍNO and BÍN. Do not edit. */\n"
          "export const WORD_PARTS=" + json.dumps(out, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
          + ";\n")
    with open(DATA / "word_parts.js", "w", encoding="utf8") as f:
        f.write(js)
    print("data/word_parts.js — %d of %d LÍNO-2 words split into two parts; phrases %d"
          % (len(out), len(words), len(phrases)))
    for k, n in sorted(why.items()):
        print("   left out, rule %s: %d" % (k, n))


if __name__ == "__main__":
    main()
