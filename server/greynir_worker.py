"""GreynirCorrect for the server's writing check.

A long-lived worker that server/reader-greynir.mjs starts on demand and talks to over
stdin/stdout, one JSON object per line:

    in:   {"id": 7, "text": "Mér langar að fara í sund."}
    out:  {"id": 7, "sentences": 1,
           "annotations": [{"start": 0, "end": 3, "code": "P_WRONG_CASE_þgf_þf",
                            "msg": "Á líklega að vera 'Mig'", "detail": "...",
                            "suggest": "Mig"}]}

The first line it writes is {"ready": true} once GreynirCorrect is loaded
and warmed up (loading takes a few seconds and ~300 MB; that is why it is one
process kept running rather than one per text), or {"ready": false} and an
exit if the package is not installed.

`start`/`end` are offsets into the text as sent, [start, end), worked out
from the tokens' original text and counted in UTF-16 code units, as the
browser and Node count them (`utf16` below; #171); a remark that cannot be
placed gets null for both and is still returned. A placed remark also carries
`quote`, the text it points at, so that server/reader.mjs's quote check holds
this plug to the pupil's words as it holds every other: in JavaScript,
text.slice(start, end) === quote.

A remark may also carry `facts` (`word_facts` below): what BÍN, a plain
Greynir parse of the pupil's own sentence and the n-gram model say about the
flagged word and the suggestion. The worker decides nothing with them; the
veto on the Node side (server/greynir-veto.mjs) does, and drops them before
anything leaves the server.

One kind of remark is Fallaskóli's own and not GreynirCorrect's (`own_remarks`
below, code F_DIR_LOC): *út í garðinum*, *út* before a place in the dative,
which GreynirCorrect 4.4.0 no longer marks after a verb of motion (#249). The
worker proposes it wherever the words stand so and sends what BÍN says of
them; the veto decides here too, and drops every one that is not a verb of
motion before a place.

Nothing is written anywhere: no file, no log, and nothing on stderr about a
text (the Node side discards stderr in any case). The Node side enforces the
size limit and the timeout and kills this process if it hangs; the size
check here is a second fence.

Pinned in requirements/writing.txt; see docs/SERVER.md.
"""

import json
import sys
from importlib import metadata

MAX_CHARS = 2000  # the server's own limit is lower (core/writing.js WRITING.maxChars; UTF-16 units, never fewer than code points)


def place(text, sentences):
    """(start, end) of every token of every sentence, in order, or None."""
    spans = []
    pos = 0
    for s in sentences:
        row = []
        for tok in s.tokens:
            core = (getattr(tok, "original", None) or tok.txt or "").strip()
            if not core:
                row.append(None)
                continue
            at = text.find(core, pos)
            if at < 0:
                row.append(None)
                continue
            row.append((at, at + len(core)))
            pos = at + len(core)
        spans.append(row)
    return spans


def utf16(text, i):
    """Code-point offset `i` into `text` as a UTF-16 offset, or None for None.

    Python indexes a str by code point; JavaScript (Node's quote check, the
    browser's slice and setSelectionRange in ui/writing.js) by UTF-16 code
    unit. Every character outside the Basic Multilingual Plane, an emoji or a
    letter such as U+10400, is one code point but two units, so an offset
    sent unconverted lands one unit early for each such character before it
    (#171). Everything inside the worker stays in code points; only what is
    sent goes through here. "surrogatepass" counts a lone surrogate (which
    JSON can carry) as the one unit it is in JavaScript."""
    if i is None:
        return None
    return len(text[:i].encode("utf-16-le", "surrogatepass")) // 2


def short(x, n):
    return x[:n] if isinstance(x, str) else None


# ---- facts for the veto (#134) ------------------------------------------------
# The packages the veto's facts and the corpus report (tools/greynir-corpus.mjs)
# name, so that a report says which versions it was made with.
VERSIONS = ("reynir-correct", "reynir", "islenska", "tokenizer", "icegrams")

# A plain parse costs about as much as GreynirCorrect's own, so it is made
# only where the veto (server/greynir-veto.mjs) reads it: a remark on one
# word with a spelling code, not a pattern code (P_…, whose remark the veto
# never drops for what is known of one word). E001 is never shown, whatever
# the facts. tests/server/greynir-veto.test.js holds this list to the veto's.
PARSE_NEVER = ("E001",)


def wants_parse(code):
    code = code or ""
    return not (code.startswith("P_") or code in PARSE_NEVER)


class Facts:
    """BÍN, a plain Greynir (no corrections: it parses what the pupil wrote)
    and the n-gram model, loaded once with the worker. The n-gram model is
    the one GreynirCorrect has already loaded, when it can be reached."""

    def __init__(self):
        from islenska import Bin
        from reynir import Greynir
        self.bin = Bin()
        self.greynir = Greynir()
        self.ngrams = None
        try:
            from reynir_correct.spelling import Corrector
            self.ngrams = getattr(Corrector, "_NGRAMS", None)
        except Exception:  # another version of GreynirCorrect: load our own
            self.ngrams = None
        if self.ngrams is None:
            from icegrams import Ngrams
            self.ngrams = Ngrams()

    def forms(self, word):
        """The BÍN entries of one word form: [(lemma, mark)], [] if none."""
        if not word or " " in word:
            return []
        _, ms = self.bin.lookup(word, at_sentence_start=True)
        return sorted({(m.ord, m.mark) for m in ms})

    def parse(self, sentence):
        """The terminals of a plain parse of `sentence`, or None: no parse."""
        try:
            parse = self.greynir.parse_single(sentence)
        except Exception:  # a parse that throws accepts nothing
            return None
        if parse is None or parse.tree is None:
            return None
        return list(parse.terminals or [])

    def count(self, *words):
        return int(self.ngrams.freq(*words)) if all(words) else 0


def nth_terminal(terminals, word, nth):
    """The index of the `nth` (0-based) terminal that reads `word`, or None."""
    seen = 0
    for i, t in enumerate(terminals or []):
        if t.text == word:
            if seen == nth:
                return i
            seen += 1
    return None


class Sentence:
    """One sentence of the text: its token spans, and its plain parse, made
    at most once and only when a remark needs it."""

    def __init__(self, facts, text, row):
        self.facts, self.text, self.row = facts, text, row
        self._terminals = False

    def word(self, i):
        r = self.row[i] if 0 <= i < len(self.row) else None
        return self.text[r[0]:r[1]] if r else None

    def terminals(self):
        if self._terminals is False:
            placed = [r for r in self.row if r]
            self._terminals = self.facts.parse(self.text[placed[0][0]:placed[-1][1]]) if placed else None
        return self._terminals

    def terminal(self, i):
        """Where token i is among the parse's terminals, or None."""
        word = self.word(i)
        terms = self.terminals()
        if not word or terms is None:
            return None
        nth = sum(1 for k in range(i) if self.word(k) == word)
        at = nth_terminal(terms, word, nth)
        return None if at is None else (terms, at)


def word_facts(facts, sent, a):
    """What the veto needs to know about a remark on ONE word, or None.

    word        the pupil's word as written
    forms       its BÍN readings, ["lemma|mark", …]
    before      the (at most two) words before it in its sentence, lower case
    suggest     the BÍN lemmas of a one-word suggestion ([] if not a BÍN
                form), or None for none / several words
    known       every word of the suggestion is a BÍN form
    parsed      the lemma a plain parse of the pupil's sentence gives the
                word, or None (no parse, not found, or not asked: wants_parse)
    ngram       [word, suggestion] counted between the same two neighbours
                (a one-word suggestion only)
    """
    word = sent.word(a.start) if a.start == a.end else None
    if not word or " " in word:
        return None
    forms = facts.forms(word)
    sugg = a.suggest if isinstance(a.suggest, str) else ""
    words = sugg.split()
    one = len(words) == 1
    before = [sent.word(k) for k in range(max(0, a.start - 2), a.start)]
    out = {
        "word": word,
        "forms": ["%s|%s" % f for f in forms][:40],
        "before": [w.lower() for w in before if w],
        "suggest": sorted({lem for lem, _ in facts.forms(words[0])}) if one else None,
        "known": all(facts.forms(w) for w in words) if words else None,
        "parsed": None,
        "ngram": None,
    }
    if forms and wants_parse(a.code):
        hit = sent.terminal(a.start)
        if hit:
            out["parsed"] = hit[0][hit[1]].lemma
    if one:
        prev, nxt = sent.word(a.start - 1) if a.start > 0 else None, sent.word(a.start + 1)
        if prev and nxt:
            out["ngram"] = [facts.count(prev, word, nxt), facts.count(prev, words[0], nxt)]
    return out


# ---- Fallaskóli's own remark: *út* before a place in the dative (#249) --------
OWN_DIR_LOC = "F_DIR_LOC"
NOUN_MARK = ("NF", "ÞF", "ÞGF", "EF")


def noun_readings(facts, word):
    """The BÍN noun readings of a word form: [(lemma, gender, mark)]."""
    if not word or " " in word:
        return []
    _, ms = facts.bin.lookup(word, at_sentence_start=True)
    return sorted({(m.ord, m.ofl, m.mark) for m in ms
                   if m.ofl in ("kk", "kvk", "hk") and m.mark.startswith(NOUN_MARK)})


def accusative(facts, word, readings):
    """The accusative of a dative noun form, same number and article
    (*garðinum* -> *garðinn*), or None when BÍN does not give exactly one."""
    found = set()
    for _lemma, gender, mark in readings:
        if not mark.startswith("ÞGF"):
            continue
        want = "ÞF" + mark[3:]
        try:
            found |= {m.bmynd for m in facts.bin.lookup_variants(word, gender, ("ÞF",)) if m.mark == want}
        except Exception:  # a form BÍN cannot cast is left without one
            pass
    return found.pop() if len(found) == 1 else None


def own_remarks(facts, text, sent, row, taken):
    """*út* + *í*/*á* + a noun that can be a dative with the article
    (*garðinum*; not *búð*, *sjó*, whose form says nothing): one proposed remark
    each, with the facts the veto decides by. `taken` is the token ranges
    GreynirCorrect has already marked for the same thing (P_DIR_LOC): it
    is not said twice.

    facts:  verbs   lemmas of the verb readings of the two words before *út*
            forms   the noun's BÍN noun readings, ["lemma|mark", …]
    """
    out = []
    n = len(row)
    for i in range(n - 2):
        if (sent.word(i) or "").lower() != "út" or (sent.word(i + 1) or "").lower() not in ("í", "á"):
            continue
        noun = sent.word(i + 2)
        readings = noun_readings(facts, noun)
        if not any(mark.startswith("ÞGF") and mark.endswith("gr") for _l, _g, mark in readings):
            continue
        if any(a <= i + 2 and i <= b for a, b in taken):
            continue
        verbs = set()
        for k in range(max(0, i - 2), i):
            w = sent.word(k)
            if w and " " not in w:
                _, ms = facts.bin.lookup(w, at_sentence_start=True)
                verbs |= {m.ord for m in ms if m.ofl == "so"}
        start, end = row[i][0], row[i + 2][1]
        quote = text[start:end]
        prep = sent.word(i + 1)
        there = "úti %s %s" % (prep, noun)
        acc = accusative(facts, noun, readings)
        if acc:
            to = "út %s %s" % (prep, acc)
            msg = "Hér á líklega að vera '%s' eða '%s'" % (to, there)
            detail = ("Atviksorðið 'út' sýnir hreyfingu og þá stendur þolfall á eftir forsetningunni: '%s'. "
                      "Ef átt er við hvar eitthvað gerist, á að nota 'úti': '%s'." % (to, there))
        else:
            msg = "Hér á líklega að vera 'úti' í stað 'út'"
            detail = "Í samhenginu '%s' er rétt að nota atviksorðið 'úti' í stað 'út'." % quote
        out.append({
            "start": utf16(text, start), "end": utf16(text, end),
            "code": OWN_DIR_LOC, "msg": short(msg, 300), "detail": short(detail, 400),
            "suggest": short(there, 120), "quote": quote,
            "facts": {"word": noun, "forms": ["%s|%s" % (l, m) for l, _g, m in readings][:40],
                      "verbs": sorted(verbs)[:40]},
        })
    return out


def check(check_with_stats, text, facts=None):
    result = check_with_stats(text)
    sentences = result["sentences"]
    spans = place(text, sentences)
    notes = []
    for s, row in zip(sentences, spans):
        sent = Sentence(facts, text, row) if facts is not None else None
        for a in s.annotations:
            first = row[a.start] if 0 <= a.start < len(row) else None
            last = row[a.end] if 0 <= a.end < len(row) else None
            start = first[0] if first else None
            end = last[1] if last else None
            if start is None or end is None or end <= start:
                start = end = None
            note = {
                "start": utf16(text, start), "end": utf16(text, end),
                "code": short(a.code, 40),
                "msg": short(a.text, 300),
                "detail": short(a.detail, 400),
                "suggest": short(a.suggest, 120),
            }
            if start is not None:
                note["quote"] = text[start:end]
            if sent is not None:
                note["facts"] = word_facts(facts, sent, a)
            notes.append(note)
        if sent is not None and getattr(facts, "bin", None) is not None:
            taken = [(a.start, a.end) for a in s.annotations if a.code == "P_DIR_LOC"]
            notes.extend(own_remarks(facts, text, sent, row, taken))
    return {"sentences": len(sentences), "annotations": notes}


def versions():
    out = {}
    for name in VERSIONS:
        try:
            out[name] = metadata.version(name)
        except metadata.PackageNotFoundError:
            out[name] = None
    return out


def say(obj):
    """One JSON line on stdout. ASCII only: a lone surrogate (JSON can carry
    one in, and a quote can carry it back) cannot be encoded as UTF-8, but as
    an escape it reaches Node as the same lone unit, so text.slice(start,
    end) === quote still holds (#171)."""
    sys.stdout.write(json.dumps(obj, ensure_ascii=True) + "\n")
    sys.stdout.flush()


def main():
    try:
        from reynir_correct import check_with_stats
        check_with_stats("Ég er hér.")  # load and warm up before saying ready
        facts = Facts()
        facts.parse("Ég er hér.")
    except Exception as e:  # not installed, or broken: say so and stop
        say({"ready": False, "error": type(e).__name__})
        return 3
    say({"ready": True, "versions": versions()})
    for line in sys.stdin:
        try:
            req = json.loads(line)
        except ValueError:
            continue
        rid = req.get("id") if isinstance(req, dict) else None
        text = req.get("text") if isinstance(req, dict) else None
        if not isinstance(text, str) or not text or len(text) > MAX_CHARS:
            say({"id": rid, "error": "bad-text"})
            continue
        try:
            say({"id": rid, **check(check_with_stats, text, facts)})
        except Exception as e:  # one odd text must not stop the worker
            say({"id": rid, "error": type(e).__name__})
    return 0


if __name__ == "__main__":
    sys.exit(main())
