# -*- coding: utf-8 -*-
"""How rare a word is said to be, where the subtitle score is wrong about it.

A word's rarity tier (src/js/core/rarity.js WORD_TIERS) is read off `q`, its
score in the subtitle corpus. The score misses everyday words: build_freq.py
counts only BÍN's general vocabulary (hluti `alm`), so *kaffi* (`mat`) and
*mínúta* (`tími`) have none; some words are not in the list at all; and an
adverb whose form an adjective shares (*ofsalega*) is given 0.3 of its count.

content/ordabok/algengi.tsv is where a person says which tier such a word
belongs to. Only the tier moves: `q` is raised in build_bundle.py, after the
ranks and the parse guard, which read data/freq_lemmas.json, are done with it.
"""
import content_io

FILE = "ordabok/algengi.tsv"
COLUMNS = [("orð", "text"), ("flokkur", "text"), ("þrep", "text"), ("ástæða", "str")]

# Name and lowest score of each tier, commonest first: WORD_TIERS in
# src/js/core/rarity.js (tests/content/everyday-words.test.js holds them together).
TIERS = [("Algengt", 100), ("Óalgengt", 40), ("Sjaldgæft", 12),
         ("Mjög sjaldgæft", 4), ("Sögulegt", 1.5), ("Goðsagnakennt", 0)]
# The tiers a line may name: the ones that are no rare find.
STEPS = {name.lower(): low for name, low in TIERS[:3]}


def raised():
    """{(word, class): Row} of content/ordabok/algengi.tsv, each line checked."""
    out = {}
    for r in content_io.rows(FILE, COLUMNS):
        key = (r["orð"], r["flokkur"])
        where = "%s:%d: %s (%s): " % (r.file, r.line, *key)
        if key in out:
            raise content_io.ContentError(where + "orðið er í tveimur línum / the word has two lines")
        if r["þrep"] not in STEPS:
            raise content_io.ContentError(where + "þrep á að vera %s / unknown tier" % ", ".join(STEPS))
        out[key] = r
    return out


def apply(words, lines=None):
    """Raise `q` of the listed words to the lowest score of their tier.
    Returns what was done, a list of texts. A line that would do nothing or
    make a word rarer stops the build: the file must say only what is needed."""
    lines = raised() if lines is None else lines
    by_key = {(w["o"], w["c"]): w for w in words}
    done = []
    for key, r in lines.items():
        where = "%s:%d: %s (%s): " % (r.file, r.line, *key)
        w = by_key.get(key)
        if w is None:
            raise content_io.ContentError(where + "orðið er ekki í orðaforðanum / not a word of the lexicon")
        low = STEPS[r["þrep"]]
        if w.get("q") is None:
            raise content_io.ContentError(where + "orðið hefur enga tíðni og ekkert þrep / the word has no score and no tier")
        if w["q"] >= low:
            raise content_io.ContentError(where + "orðið er þegar svona algengt (%s) / already this common" % w["q"])
        done.append("%s·%s %s→%s" % (*key, w["q"], low))
        w["q"] = low
    return done
