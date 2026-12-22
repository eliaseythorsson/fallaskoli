"""The lists of issue #247 — the ten nodes of the curriculum map that had no
questions — checked and written into data/exercises.js by build_exercises.py.

    Atviksorð           adverbKinds, adverbPlace, adverbDegree, adverbForms
    Orðtök o.fl.        idioms, proverbs, collocations
    Orðhlutar           compounds, wordParts
    Hljóðbreytingar     soundPairs
    Málsnið             registerWord, registerFind, registerSentence
    Stafsetning         spellRules, spellNn, spellY, capitalWords,
                        capitalSentences, punctuation, punctSentences

The items are in content/ (exercises.py reads them; each file's header holds
the rules they were written by). What a person wrote is a sentence, a
meaning, an explanation. What can be held to something else is held to it
here, and an item that fails stops the build with the item named:

  * every word of every sentence, option and explanation is a word BÍN knows
    (a word spoken of in an explanation, between *stars*, is not checked: a
    spelling page must be able to show *filla*);
  * every sentence the pupil reads as correct Icelandic parses in Greynir
    with its answer filled in;
  * an adverb's kind is one of the closed list, and the adverb is an adverb
    in BÍN; the comparative and superlative of an adverb are BÍN's;
  * an orðtak whose source is ÍNO is a phrase ÍNO lists;
  * a compound is split where ÍNO splits it, its parts are BÍN lemmas, and
    its kind is what BÍN's forms of the first part say: a genitive
    (eignarfallssamsetning, singular or plural), the bare stem
    (stofnsamsetning) or neither (tengihljóðssamsetning);
  * a sound change is between the stressed vowels the two words really
    have, and is one its kind allows (exercises.SOUND_CHANGES);
  * the two spellings of an n/nn item differ in nothing but n and nn, those
    of a y item in nothing but i/y, í/ý, ei/ey; the wrong one is no word in
    the program's lexicon unless the item is about two words that sound alike;
  * the three versions of a punctuation sentence hold the same words.

`build(out, h)` is called by build_exercises.main with its own helpers (`h`),
so every look-up here is the one the rest of data/exercises.js was built with.
"""
import re

import exercises as X
import ino_phrases as INO

WORD = re.compile(r"[A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð]+")
VOWELS = "aáeéiíoóuúyýæö"
MARKED = re.compile(r"_([^_\s]+(?: [^_\s]+)?)_")

# Typing errors in BÍN itself, corrected here and nowhere else: (adverb, degree)
# → (what BÍN has, what it should be). When BÍN mends one, the build stops and
# asks for the line to be taken out.
BIN_TYPOS = {("einkennilega", "MST"): ("leinkenniegar", "einkennilegar")}

# Adverbs BÍN compares and the question without a sentence leaves out. (The ones
# that ARE a miðstig, such as *síðar* and *frekar*, need no list: BÍN gives them no
# frumstig, and `build` drops them for that.)
ADVERBS_NOT_COMPARED = set((
    # BÍN sets *síður – síst* beside *varla*; no one would call them one word
    "varla "
    # another miðstig is as good as BÍN's or better: *minna* beside *miður*,
    # *framar* beside *framarlegar*
    "lítt framarlega "
    # the meaning has no degrees: a thing is not *endanlegar* done than another
    "endanlega raunverulega einfaldlega mögulega tæplega löglega öfugt skiljanlega nauðsynlega trúlega").split())


def prose(text):
    """An explanation without the words it speaks OF (*italic*): what is left
    is the author's own sentence, every word of which must be in BÍN."""
    text = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    return re.sub(r"\*[^*]+\*", " ", text).replace("…", " ")


def plain(text):
    """A sentence without the content files' marks."""
    return re.sub(r"[*_]", "", text)


def nucleus(word):
    """The stressed vowel of a word, and whether a j stands before it:
    ("ú", True) for *fljúga*. The first syllable carries the stress."""
    m = re.match(r"^[^%s]*?(j?)(au|ei|ey|[%s])" % (VOWELS, VOWELS), word.lower())
    return (m.group(2), bool(m.group(1))) if m else (None, False)


def build(out, h):
    fail, level, parses_once = h.fail, h.level, h.parses_once

    def check_words(text, where):
        """Every word in BÍN; *e-ð*, *e-m* … (someone, something) are not words."""
        text = INO._PLACEHOLDER.sub(" ", text)
        # i-hljóðvarp, u-hljóðvarp: the letter before the hyphen is not a word
        h.check_words(re.sub(r"\b[A-Za-záéíóúýþæöð]-(?=[a-záéíóúýþæöð]{3})", "", text), where)
    paradigm, classes_of, cap1, sentence_level = h.paradigm, h.classes_of, h.cap1, h.sentence_level

    def known(word):
        return bool(classes_of(word))

    # BÍN holds a quarter of a million lemmas, *filla* (a hide) among them. A
    # misspelling "is a word" for a pupil when it is a form of a word of the
    # program's own lexicon — the seven thousand commonest.
    LEXICON = {(w["o"], w["c"]) for w in h.lexicon["w"]}
    def everyday(word):
        _, ms = h.bin.lookup(word)
        if not ms: _, ms = h.bin.lookup(word.lower())
        return any((e.ord, e.ofl) in LEXICON for e in ms)

    COARSE = {"kk": "no", "kvk": "no", "hk": "no"}
    def coarse(word):
        return {COARSE.get(c, c) for c in classes_of(word)}

    def one_blank(t, where):
        if t.count("___") != 1: fail(f"{where}: exactly one blank (___)")

    def distinct(opts, where):
        if len(set(opts)) != len(opts): fail(f"{where}: an option twice")

    def filled(t, answer):
        """The sentence as it reads: the answer in the blank, with a capital
        if the blank opens the sentence."""
        start = t.startswith("___") or bool(re.search(r"[.!?] ___", t))
        return t.replace("___", cap1(answer) if start else answer)

    def must_parse(text, where):
        for part in re.findall(r"[^.!?]+[.!?]", text) or [text]:
            if not parses_once(part.strip()): fail(f"{where}: Greynir cannot parse '{part.strip()}'")

    def soft_paradigm(lemma, ofl):
        """BÍN's forms of a lemma, or {} — without recording a failure."""
        try:
            return h.soft_paradigm(lemma, ofl)
        except Exception:
            return {}

    # ---------------------------------------------------------------- Atviksorð
    kinds = []
    for adv, kind in X.ADVERB_KIND.items():
        where = f"ADVERB_KIND {adv}"
        if kind not in X.ADVERB_KINDS: fail(f"{where}: '{kind}' is not one of {', '.join(X.ADVERB_KINDS)}")
        if "ao" not in classes_of(adv): fail(f"{where}: BÍN does not have '{adv}' as an adverb")
        kinds.append({"o": adv, "k": kind})
    out["adverbKinds"] = kinds
    out["adverbKindNames"] = [{"k": k, "q": q} for k, q in X.ADVERB_KINDS.items()]

    member = {w: (s, i) for s in X.ADVERB_PLACE_SETS for i, w in enumerate(s)}
    items = []
    for t, right in X.ADVERB_PLACE:
        where = f"ADVERB_PLACE {t}"
        one_blank(t, where)
        if right not in member:
            fail(f"{where}: '{right}' is in none of the sets of exercises.ADVERB_PLACE_SETS"); continue
        s, i = member[right]
        check_words(filled(t, right), where)
        must_parse(filled(t, right), where)
        items.append({"t": t, "a": right, "w": [w for w in s if w != right], "set": list(s), "role": i,
                      "lvl": sentence_level(t)})
    if len({x["t"] for x in items}) != len(items): fail("ADVERB_PLACE: a sentence twice")
    out["adverbPlace"] = items

    def degrees(adv, where=None):
        """(frumstig, [miðstig forms], [efsta stig forms]) of an adverb, from BÍN."""
        p = {k: list(v) for k, v in soft_paradigm(adv, "ao").items()}
        for (word, stig), (typo, right) in BIN_TYPOS.items():
            if word != adv: continue
            if typo not in p.get(stig, []):
                fail(f"BIN_TYPOS {word}: BÍN no longer has '{typo}'; take the line out"); continue
            p[stig] = [right if f == typo else f for f in p[stig]]
        if where and not (p.get("FST") and p.get("MST") and p.get("EST")):
            fail(f"{where}: BÍN does not have all three degrees of the adverb '{adv}'")
        mst = p.get("MST") or []
        return p.get("FST") or [], mst + neuter_comparative(adv, mst), p.get("EST") or []

    def neuter_comparative(adv, mst):
        """The miðstig in *-ara* beside BÍN's in *-ar*. BÍN lists both for some
        adverbs that are an adjective's neuter (*hratt: hraðar, hraðara*) and
        only *-ar* for others (*erfitt: erfiðar*), but people write *erfiðara*,
        *skýrara*, *léttara* no less, and it is the adjective's own neuter
        comparative. It counts as right where BÍN has it in that adjective."""
        if not adv.endswith("t"): return []
        out = []
        for lemma in sorted({e.ord for e in h.bin.lookup(adv)[1] if e.ofl == "lo" and e.mark == "FSB-HK-NFET"}):
            for f in soft_paradigm(lemma, "lo").get("MST-HK-NFET", []):
                if f in [m + "a" for m in mst] and f not in mst + out: out.append(f)
        return out

    items = []
    for t, adv, stig in X.ADVERB_DEGREE:
        where = f"ADVERB_DEGREE {t}"
        one_blank(t, where)
        if stig not in X.ADVERB_DEGREES:
            fail(f"{where}: stig must be one of {', '.join(X.ADVERB_DEGREES)}"); continue
        fst, mst, est = degrees(adv, where)
        a = mst if X.ADVERB_DEGREES[stig] == "MST" else est
        if not (fst and mst and est): continue
        check_words(filled(t, a[0]), where)
        must_parse(filled(t, a[0]), where)
        # the irregular ones a step harder: the form does not begin as the adverb does
        irregular = not a[0].startswith(adv[:2])
        items.append({"t": t, "o": adv, "stig": stig, "a": a, "f": [fst[0], mst[0], est[0]],
                      "lvl": min(5, sentence_level(t) + (1 if irregular else 0))})
    if len({x["t"] for x in items}) != len(items): fail("ADVERB_DEGREE: a sentence twice")
    out["adverbDegree"] = items

    # Every adverb of the lexicon that BÍN compares, for the question without
    # a sentence (*oft* → miðstig): the forms are BÍN's, nothing is written. Left
    # out: a word that is a miðstig already (*síðar, frekar, aftar, nærri*: BÍN has no
    # frumstig for them) and those of ADVERBS_NOT_COMPARED.
    forms = []
    for w in sorted(h.lexicon["w"], key=lambda w: w.get("r", 1e9)):
        if w["c"] != "ao" or not re.fullmatch(r"[a-záéíóúýþæöð]+", w["o"]): continue
        if w["o"] in ADVERBS_NOT_COMPARED: continue
        fst, mst, est = degrees(w["o"])
        if mst and est and fst[:1] == [w["o"]]:
            forms.append({"o": w["o"], "r": w.get("r", 9999), "mst": mst, "est": est})
    out["adverbForms"] = forms

    # ---------------------------------------------------------------- Orðtök
    items, seen_meaning = [], {}
    for lvl, idiom, meaning, wrong, example, wrong_keys, why, source in X.IDIOMS:
        where = f"IDIOMS {idiom}"
        level(lvl, where)
        marks = MARKED.findall(example)
        if len(marks) != 1 or " " in marks[0]:
            fail(f"{where}: the example needs exactly one _key word_ between underscores"); continue
        key = marks[0]
        distinct([meaning] + wrong, where)
        if len(wrong_keys) != 3: fail(f"{where}: three wrong key words")
        distinct([key] + wrong_keys, where)
        for o in wrong_keys:
            if not known(o): fail(f"{where}: '{o}' is not a word BÍN knows")
        sentence = plain(example)
        check_words(" ".join([sentence, meaning] + wrong + [" ".join(INO.words(idiom)), prose(why)]), where)
        must_parse(sentence, where)
        if key.lower() not in [w.lower() for w in WORD.findall(idiom)] and not any(
                key.lower()[:3] == w.lower()[:3] for w in WORD.findall(idiom)):
            fail(f"{where}: the key word '{key}' is not a word of the idiom")
        if source == "ÍNO" and not INO.has_phrase(idiom):
            fail(f"{where}: the source is ÍNO, and ÍNO lists no phrase with these words")
        if meaning in seen_meaning: fail(f"{where}: the same meaning as '{seen_meaning[meaning]}'")
        seen_meaning[meaning] = idiom
        items.append({"o": idiom, "d": meaning, "w": wrong, "ex": sentence, "key": key, "kw": wrong_keys,
                      "why": why, "src": source, "lvl": lvl})
    if len({x["o"] for x in items}) != len(items): fail("IDIOMS: an idiom twice")
    out["idioms"] = items

    items = []
    for lvl, start, end, wrong_ends, meaning, wrong_meanings, why, source in X.PROVERBS:
        where = f"PROVERBS {start} {end}"
        level(lvl, where)
        if not start[:1].isupper(): fail(f"{where}: the beginning starts with a capital")
        if end[-1:] in ".!?": fail(f"{where}: the ending has no full stop (the app adds it)")
        distinct([end] + wrong_ends, where)
        distinct([meaning] + wrong_meanings, where)
        check_words(" ".join([start, end] + wrong_ends + [meaning] + wrong_meanings + [prose(why)]), where)
        for m in [meaning] + wrong_meanings: must_parse(m, where)
        items.append({"a": start, "b": end, "wb": wrong_ends, "d": meaning, "wd": wrong_meanings,
                      "why": why, "src": source, "lvl": lvl})
    if len({x["a"] + x["b"] for x in items}) != len(items): fail("PROVERBS: a proverb twice")
    out["proverbs"] = items

    items = []
    for lvl, t, right, wrong, phrase, meaning, why in X.COLLOCATIONS:
        where = f"COLLOCATIONS {t}"
        level(lvl, where)
        one_blank(t, where)
        distinct([right] + wrong, where)
        for o in [right] + wrong:
            if not known(o): fail(f"{where}: '{o}' is not a word BÍN knows")
        if not all(coarse(right) & coarse(o) for o in wrong):
            fail(f"{where}: every wrong option must be of a word class the answer has")
        check_words(" ".join([filled(t, right), " ".join(INO.words(phrase)), meaning, prose(why)]), where)
        must_parse(filled(t, right), where)
        items.append({"t": t, "a": right, "w": wrong, "o": phrase, "d": meaning, "why": why, "lvl": lvl})
    if len({x["t"] for x in items}) != len(items): fail("COLLOCATIONS: a sentence twice")
    out["collocations"] = items

    # ---------------------------------------------------------------- Samsett orð
    NOUN = ("kk", "kvk", "hk")
    splits = INO.compounds()
    items = []
    for lvl, word, (la, ca), (lb, cb), kind in X.COMPOUNDS:
        where = f"COMPOUNDS {word}"
        level(lvl, where)
        if kind not in X.COMPOUND_KINDS:
            fail(f"{where}: '{kind}' is not one of {', '.join(X.COMPOUND_KINDS)}"); continue
        if not known(word): fail(f"{where}: BÍN does not know the word")
        pa, pb = paradigm(la, ca), paradigm(lb, cb)
        if not pa or not pb: continue
        if not word.endswith(lb):
            fail(f"{where}: the word does not end in its second part '{lb}'"); continue
        pre = word[:-len(lb)]
        if word in splits and splits[word] != (pre, lb):
            fail(f"{where}: ÍNO splits it {'-'.join(splits[word])}, the file {pre}-{lb}")
        case = None
        if ca in NOUN:
            ef_et, ef_ft = set(pa.get("EFET", [])), set(pa.get("EFFT", []))
            strong = any(not f[-1:] in VOWELS for f in ef_et)
            stems = (set(pa.get("ÞFET", [])) | (set(pa.get("NFET", [])) if ca != "kk" else set())) if strong else set()
            is_ef = pre in ef_et or pre in ef_ft
            if kind == "eignarfallssamsetning":
                if not is_ef: fail(f"{where}: '{pre}' is not the genitive of {la} (BÍN: {sorted(ef_et | ef_ft)})")
                if pre in stems: fail(f"{where}: '{pre}' is also the bare stem of {la}: the kind cannot be told")
                if (pre in ef_et) != (pre in ef_ft): case = "EFET" if pre in ef_et else "EFFT"
            elif kind == "stofnsamsetning":
                if is_ef: fail(f"{where}: '{pre}' is a genitive of {la}, so this is no stofnsamsetning")
                if pre not in stems: fail(f"{where}: '{pre}' is not the stem of {la} (BÍN: {sorted(stems) or 'a weak noun'})")
            else:
                if is_ef or pre in stems: fail(f"{where}: '{pre}' is a stem or a genitive of {la}: no linking letter")
                if not any(pre.startswith(s) and 0 < len(pre) - len(s) <= 2 for s in stems | {la, la[:-1], la[:max(2, len(la) - 2)]}):
                    fail(f"{where}: '{pre}' is not the stem of {la} with a linking letter")
        else:
            if kind != "stofnsamsetning": fail(f"{where}: a first part that is no noun can only be a stofnsamsetning")
            if not la.startswith(pre[:max(2, len(pre) - 1)]): fail(f"{where}: '{pre}' is not the stem of {la}")
        items.append({"o": word, "a": la, "ac": ca, "b": lb, "bc": cb, "pre": pre, "k": kind,
                      **({"case": case} if case else {}), "lvl": lvl})
    if len({x["o"] for x in items}) != len(items): fail("COMPOUNDS: a word twice")
    out["compounds"] = items

    items = []
    for lvl, word, part, kind, why in X.WORD_PARTS:
        where = f"WORD_PARTS {word} {part}"
        level(lvl, where)
        if kind not in X.PART_KINDS:
            fail(f"{where}: '{kind}' is not one of {', '.join(X.PART_KINDS)}"); continue
        if not known(word): fail(f"{where}: BÍN does not know the word")
        if part.count("-") != 1 or not (part.startswith("-") or part.endswith("-")):
            fail(f"{where}: the part is written with one hyphen on the side of the rest of the word"); continue
        at_start, bare = part.endswith("-"), part.strip("-")
        if not bare or bare == word or not (word.startswith(bare) if at_start else word.endswith(bare)):
            fail(f"{where}: '{bare}' does not stand at that end of the word"); continue
        rest = word[len(bare):] if at_start else word[:-len(bare)]
        if kind == "forskeyti":
            if not at_start: fail(f"{where}: a forskeyti stands first")
            if bare not in X.PREFIXES: fail(f"{where}: '{bare}-' is not in exercises.PREFIXES")
            if not known(rest): fail(f"{where}: without the prefix, '{rest}' is not a word BÍN knows")
        elif kind == "viðskeyti":
            if at_start: fail(f"{where}: a viðskeyti stands after the root")
            if bare not in X.SUFFIXES: fail(f"{where}: '-{bare}' is not in exercises.SUFFIXES")
        elif kind == "beygingarending":
            if at_start: fail(f"{where}: an ending stands last")
        elif not at_start:
            fail(f"{where}: a rót stands first")
        check_words(prose(why), where)
        items.append({"o": word, "part": part, "k": kind, "why": why, "lvl": lvl})
    if len({(x["o"], x["part"]) for x in items}) != len(items): fail("WORD_PARTS: a line twice")
    out["wordParts"] = items

    # ---------------------------------------------------------------- Hljóðbreytingar
    items = []
    for lvl, a, bword, kind, change, why in X.SOUND_PAIRS:
        where = f"SOUND_PAIRS {a} – {bword}"
        level(lvl, where)
        if kind not in X.SOUND_CHANGES:
            fail(f"{where}: '{kind}' is not one of {', '.join(X.SOUND_CHANGES)}"); continue
        for w in (a, bword):
            if not known(w): fail(f"{where}: '{w}' is not a word BÍN knows")
        if change.count(">") != 1:
            fail(f"{where}: the change is written from>to"); continue
        src, dst = change.split(">")
        for w, v in ((a, src), (bword, dst)):
            n, j = nucleus(w)
            if v not in ((n, "j" + n) if j and n else (n,)):
                fail(f"{where}: the stressed vowel of '{w}' is '{('j' if j else '') + str(n)}', not '{v}'")
        if src == dst: fail(f"{where}: the two vowels are the same")
        allowed = X.SOUND_CHANGES[kind]
        if allowed and change not in allowed: fail(f"{where}: {change} is not a change of {kind} ({', '.join(allowed)})")
        check_words(prose(why), where)
        items.append({"a": a, "b": bword, "k": kind, "v": change, "why": why, "lvl": lvl})
    if len({(x["a"], x["b"]) for x in items}) != len(items): fail("SOUND_PAIRS: a pair twice")
    out["soundPairs"] = items

    # ---------------------------------------------------------------- Málsnið
    def register_words(text, where, allow=()):
        """Every word in BÍN, except the informal ones named."""
        ok = {w.lower() for w in allow} | {w.lower() for w in X.INFORMAL}
        check_words(" ".join(w for w in WORD.findall(text) if w.lower() not in ok), where)

    items = []
    for lvl, t, right, wrong, why in X.REGISTER_WORD:
        where = f"REGISTER_WORD {t}"
        level(lvl, where)
        marks = MARKED.findall(t)
        if len(marks) != 1:
            fail(f"{where}: exactly one _informal word_ between underscores"); continue
        distinct([right] + wrong, where)
        formal = MARKED.sub(right, t)
        check_words(" ".join([formal] + wrong + [prose(why)]), where)
        must_parse(formal, where)
        items.append({"t": plain(t), "m": marks[0], "a": right, "w": wrong, "why": why, "lvl": lvl})
    if len({x["t"] for x in items}) != len(items): fail("REGISTER_WORD: a sentence twice")
    out["registerWord"] = items

    items = []
    for lvl, t, why in X.REGISTER_FIND:
        where = f"REGISTER_FIND {t}"
        level(lvl, where)
        marks = MARKED.findall(t)
        if not 1 <= len(marks) <= 3 or any(" " in m for m in marks):
            fail(f"{where}: one to three informal words, each one word between underscores"); continue
        rest = MARKED.sub(" ", t)
        if {m.lower() for m in marks} & {w.lower() for w in WORD.findall(rest)}:
            fail(f"{where}: a marked word also stands unmarked in the sentence")
        register_words(rest + " " + prose(why), where)
        items.append({"t": plain(t), "m": marks, "why": why, "lvl": lvl})
    if len({x["t"] for x in items}) != len(items): fail("REGISTER_FIND: a sentence twice")
    out["registerFind"] = items

    items = []
    for lvl, situation, right, wrong, why in X.REGISTER_SENTENCE:
        where = f"REGISTER_SENTENCE {right}"
        level(lvl, where)
        distinct([right] + [w for w, _ in wrong], where)
        register_words(" ".join([situation, right, prose(why)] + [w for w, _ in wrong]
                                + [prose(n) for _, n in wrong]), where)
        must_parse(situation, where)
        items.append({"q": situation, "a": right, "w": [w for w, _ in wrong],
                      "no": {w: n for w, n in wrong}, "why": why, "lvl": lvl})
    if len({x["a"] for x in items}) != len(items): fail("REGISTER_SENTENCE: a sentence twice")
    out["registerSentence"] = items

    # ---------------------------------------------------------------- Stafsetning
    out["spellRules"] = {topic: {k: {"nm": nm, "rule": rule} for k, (nm, rule, _) in rules.items()}
                         for topic, rules in X.SPELL_RULES.items()}
    for topic, rules in X.SPELL_RULES.items():
        for k, (nm, rule, _) in rules.items():
            check_words(prose(nm + " " + rule), f"SPELL_RULES {topic} {k}")

    def rule_of(topic, rule, where):
        if rule not in X.SPELL_RULES[topic]:
            fail(f"{where}: the rule '{rule}' is not in the rules file ({', '.join(X.SPELL_RULES[topic])})")

    def unused(topic, used):
        for k in X.SPELL_RULES[topic]:
            if k not in used: fail(f"SPELL_RULES {topic}: no item practises the rule '{k}'")

    items = []
    for lvl, t, right, wrong, rule, why in X.SPELL_NN:
        where = f"SPELL_NN {t}"
        level(lvl, where)
        one_blank(t, where)
        rule_of("nn", rule, where)
        flat = lambda w: re.sub(r"n+", "n", w.lower())
        if right == wrong or flat(right) != flat(wrong):
            fail(f"{where}: '{right}' and '{wrong}' must differ in n and nn and nothing else")
        if not known(right): fail(f"{where}: '{right}' is not a word BÍN knows")
        check_words(filled(t, right) + " " + prose(why), where)
        must_parse(filled(t, right), where)
        items.append({"t": t, "a": right, "w": wrong, "rule": rule, "why": why, "lvl": lvl,
                      "real": everyday(wrong)})
    if len({x["t"] for x in items}) != len(items): fail("SPELL_NN: a sentence twice")
    unused("nn", {x["rule"] for x in items})
    out["spellNn"] = items

    Y_FLAT = str.maketrans({"y": "i", "ý": "í", "Y": "I", "Ý": "Í"})
    items = []
    for lvl, t, right, wrong, rule, related, why in X.SPELL_Y:
        where = f"SPELL_Y {t}"
        level(lvl, where)
        one_blank(t, where)
        rule_of("y", rule, where)
        if right == wrong or right.translate(Y_FLAT) != wrong.translate(Y_FLAT):
            fail(f"{where}: '{right}' and '{wrong}' must differ in i/y, í/ý or ei/ey and nothing else")
        if not known(right): fail(f"{where}: '{right}' is not a word BÍN knows")
        has_y = bool(re.search(r"[yý]", right, re.I))
        if rule == "i" and has_y: fail(f"{where}: the rule is 'i' and the right spelling has y")
        if rule in X.Y_RULE_VOWEL or rule in ("vth", "utanbókar"):
            if not has_y: fail(f"{where}: the rule is '{rule}' and the right spelling has no y, ý or ey")
        if everyday(wrong) and rule != "samhljóma":
            fail(f"{where}: '{wrong}' is a form of an everyday word: the item belongs under 'samhljóma', "
                 "and the sentence must rule the other word out")
        if rule == "samhljóma" and not known(wrong):
            fail(f"{where}: under 'samhljóma' both spellings are words, and BÍN does not know '{wrong}'")
        if rule in X.Y_RULE_VOWEL:
            v = X.Y_RULE_VOWEL[rule]
            if not related: fail(f"{where}: the rule '{rule}' needs a related word with '{v}'")
            elif not known(related): fail(f"{where}: the related word '{related}' is not in BÍN")
            elif v not in related.lower(): fail(f"{where}: the related word '{related}' has no '{v}'")
        elif related and not known(related):
            fail(f"{where}: the related word '{related}' is not in BÍN")
        check_words(filled(t, right) + " " + prose(why), where)
        must_parse(filled(t, right), where)
        items.append({"t": t, "a": right, "w": wrong, "rule": rule, **({"rel": related} if related else {}),
                      "why": why, "lvl": lvl, "y": has_y})
    if len({x["t"] for x in items}) != len(items): fail("SPELL_Y: a sentence twice")
    unused("y", {x["rule"] for x in items})
    out["spellY"] = items

    items = []
    for lvl, word, rule, why in X.CAPITAL_WORDS:
        where = f"CAPITAL_WORDS {word}"
        level(lvl, where)
        rule_of("stafur", rule, where)
        if not re.fullmatch(r"[A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð]+", word): fail(f"{where}: one word, letters only")
        _, ms = h.bin.lookup(word)
        if not ms: fail(f"{where}: BÍN does not have '{word}' written this way")
        check_words(prose(why), where)
        items.append({"o": word, "cap": word[:1].isupper(), "rule": rule, "why": why, "lvl": lvl})
    if len({x["o"].lower() for x in items}) != len(items): fail("CAPITAL_WORDS: a word twice")
    used = {x["rule"] for x in items}
    out["capitalWords"] = items

    items = []
    for lvl, t, traps, why in X.CAPITAL_SENTENCES:
        where = f"CAPITAL_SENTENCES {t}"
        level(lvl, where)
        toks = WORD.findall(t)
        caps = [w for w in toks[1:] if w[:1].isupper()]
        if not 1 <= len(caps) <= 4: fail(f"{where}: one to four words after the first must have a capital, not {len(caps)}")
        if not traps: fail(f"{where}: at least one trap (a word pupils wrongly give a capital)")
        for g in traps:
            if g not in toks[1:]: fail(f"{where}: the trap '{g}' is not a word of the sentence after the first")
            elif g[:1].isupper(): fail(f"{where}: the trap '{g}' has a capital")
        if not toks[0][:1].isupper(): fail(f"{where}: the sentence starts with a capital")
        check_words(t + " " + prose(why), where)
        must_parse(t, where)
        items.append({"t": t, "traps": traps, "why": why, "lvl": lvl})
    if len({x["t"] for x in items}) != len(items): fail("CAPITAL_SENTENCES: a sentence twice")
    unused("stafur", used)
    out["capitalSentences"] = items

    def punct_words(text, where):
        """Every word in BÍN, but for the letters of an abbreviation (t.d., kl.)."""
        check_words(" ".join(w for w in WORD.findall(text) if w not in X.ABBREVIATIONS), where)

    items = []
    for lvl, t, right, wrong, rule, why in X.PUNCTUATION:
        where = f"PUNCTUATION {t}"
        level(lvl, where)
        one_blank(t, where)
        rule_of("merki", rule, where)
        for o in [right] + wrong:
            if o not in X.PUNCT_MARKS: fail(f"{where}: '{o}' is not one of {', '.join(X.PUNCT_MARKS)}")
        if len(wrong) != 3: fail(f"{where}: three wrong marks")
        distinct([right] + wrong, where)
        punct_words(t.replace("___", " ") + " " + prose(why), where)
        items.append({"t": t, "a": right, "w": wrong, "rule": rule, "why": why, "lvl": lvl})
    if len({x["t"] for x in items}) != len(items): fail("PUNCTUATION: a text twice")
    used = {x["rule"] for x in items}
    out["punctuation"] = items
    out["punctMarks"] = X.PUNCT_MARKS

    items = []
    for lvl, right, wrong, rule, why in X.PUNCT_SENTENCES:
        where = f"PUNCT_SENTENCES {right}"
        level(lvl, where)
        rule_of("merki", rule, where)
        versions = [right] + [w for w, _ in wrong]
        distinct(versions, where)
        if len({"".join(WORD.findall(v)).lower() for v in versions}) != 1:
            fail(f"{where}: the three versions must hold the same words and differ only in punctuation")
        punct_words(right + " " + prose(why) + " " + " ".join(prose(n) for _, n in wrong), where)
        items.append({"a": right, "w": [w for w, _ in wrong], "no": {w: n for w, n in wrong},
                      "rule": rule, "why": why, "lvl": lvl})
    if len({x["a"] for x in items}) != len(items): fail("PUNCT_SENTENCES: a sentence twice")
    unused("merki", used | {x["rule"] for x in items})
    out["punctSentences"] = items

    print("issue #247: " + ", ".join(f"{k} {len(out[k])}" for k in (
        "adverbKinds", "adverbPlace", "adverbDegree", "adverbForms", "idioms", "proverbs", "collocations",
        "compounds", "wordParts", "soundPairs", "registerWord", "registerFind", "registerSentence",
        "spellNn", "spellY", "capitalWords", "capitalSentences", "punctuation", "punctSentences")))
