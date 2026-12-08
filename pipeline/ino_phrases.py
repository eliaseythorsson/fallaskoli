"""What the build asks Íslensk nútímamálsorðabók (ÍNO) beyond definitions:
its idioms and fixed phrases, and how it splits a compound.

    idioms()     the text of every orðtak, orðasamband and sagnasamband ÍNO
                 lists, lower-cased, its placeholders (<honum>, e-ð) taken out:
                 an orðtak in content/ordafordi/ordtok.tsv whose source is
                 "ÍNO" must be one of them (exercises_more.py)
    compounds()  {headword: (first part, second part)} for every headword ÍNO
                 splits into exactly two parts (skóla-taska): the split in
                 content/ordafordi/samsett-ord.tsv must agree with it

Both are read from sources/islensk_nutimamalsordabok_2026-02.xml, the file
build_freq.py reads the register labels from; its checksum is checked by
scripts/build.sh before anything reads it. Standard library only.
"""
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INO_XML = ROOT / "sources" / "islensk_nutimamalsordabok_2026-02.xml"

_PHRASE_TAGS = ("SemanticIdiomaticity", "SemanticCollocation", "VerbPhrase")
_WORD = re.compile(r"[a-záðéíóúýþæö]+")
# e-ð, e-m, e-n, e-s, e-u, e-r … : "someone/something" in a phrase's dictionary form
_PLACEHOLDER = re.compile(r"\be-[a-zðþ]{1,2}\b|<[^>]*>")

_cache = None


def words(text):
    """The words of a phrase that are part of the phrase itself."""
    return _WORD.findall(_PLACEHOLDER.sub(" ", text.lower()))


def _load():
    global _cache
    if _cache is not None:
        return _cache
    if not INO_XML.exists():
        raise SystemExit("ino_phrases.py: %s is missing" % INO_XML)
    phrases, splits = [], {}
    for _, e in ET.iterparse(INO_XML):
        if e.tag != "LexicalEntry":
            continue
        for tag in _PHRASE_TAGS:
            for it in e.iter(tag):
                t = it.find("text")
                if t is not None and t.text:
                    phrases.append(frozenset(words(t.text)))
        for s in e.iter("Sense"):
            head = comp = None
            for f in s.findall("feat"):
                if f.get("att") == "writtenForm": head = f.get("val")
                elif f.get("att") == "compounds": comp = f.get("val")
            if head and comp and comp.count("-") == 1 and " " not in comp and not comp.endswith("-"):
                a, b = comp.split("-")
                if a + b == head:
                    splits.setdefault(head, (a, b))
        e.clear()
    _cache = (phrases, splits)
    return _cache


def idioms():
    return _load()[0]


def compounds():
    return _load()[1]


def has_phrase(text):
    """Is there a phrase in ÍNO that holds the words of `text` (all but one at most)?"""
    want = frozenset(w for w in words(text) if len(w) > 2)
    # ÍNO writes a phrase under one of its forms (*fara út um þúfur* for
    # *e-ð fer út um þúfur*): one word of ours may be missing from its line,
    # as long as two or more are there.
    return bool(want) and any(len(want - p) <= 1 and (want & p) for p in idioms())
