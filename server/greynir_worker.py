"""GreynirCorrect for the server's writing check (v6.13, critique item 46).

A long-lived worker that server/writing.mjs starts on demand and talks to over
stdin/stdout, one JSON object per line:

    in:   {"id": 7, "text": "Mér langar að fara í sund."}
    out:  {"id": 7, "sentences": 1,
           "annotations": [{"start": 0, "end": 3, "code": "P_WRONG_CASE_þgf_þf",
                            "msg": "Á líklega að vera 'Mig'", "detail": "...",
                            "suggest": "Mig"}]}

The first line it writes is {"ready": true} once GreynirCorrect is loaded
and warmed up (loading takes a few seconds and ~400 MB; that is why it is one
process kept running rather than one per text), or {"ready": false} and an
exit if the package is not installed.

`start`/`end` are CHARACTER offsets into the text as sent, [start, end), worked
out from the tokens' original text; a remark that cannot be placed gets null
for both and is still returned. A placed remark also carries `quote`, the
text it points at (text[start:end]), so that server/reader.mjs's quote check
holds this plug to the pupil's words as it holds every other.

A remark may also carry `facts` (`word_facts` below): what BÍN, a plain
Greynir parse of the pupil's own sentence and the n-gram model say about the
flagged word and the suggestion. The worker decides nothing with them; the
veto on the Node side (server/greynir-veto.mjs) does, and drops them before
anything leaves the server.

Nothing is written anywhere: no file, no log, and nothing on stderr about a
text (the Node side discards stderr in any case). The Node side enforces the
size limit and the timeout and kills this process if it hangs; the size
check here is a second fence.

Pinned in requirements/writing.txt; see docs/SERVER.md.
"""

import json
import sys
from importlib import metadata

MAX_CHARS = 2000  # the server's own limit is lower (core/writing.js WRITING.maxChars)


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


def short(x, n):
    return x[:n] if isinstance(x, str) else None


# ---- facts for the veto (#134) ------------------------------------------------
# The packages the veto's facts and the corpus report (tools/greynir-corpus.mjs)
# name, so that a report says which versions it was made with.
VERSIONS = ("reynir-correct", "reynir", "islenska", "tokenizer", "icegrams")


class Facts:
    """BÍN, a plain Greynir (no corrections: it parses what the pupil wrote)
    and the n-gram model, loaded once with the worker."""

    def __init__(self):
        from icegrams import Ngrams
        from islenska import Bin
        from reynir import Greynir
        self.bin = Bin()
        self.greynir = Greynir()
        self.ngrams = Ngrams()

    def forms(self, word):
        """The BÍN entries of one word form: [(lemma, mark)], [] if none."""
        if not word or " " in word:
            return []
        _, ms = self.bin.lookup(word, at_sentence_start=True)
        return sorted({(m.ord, m.mark) for m in ms})

    def parsed_lemma(self, sentence, word, nth):
        """The lemma a plain parse of `sentence` gives the `nth` (0-based)
        token that reads `word`, or None: no parse, or no such terminal."""
        try:
            parse = self.greynir.parse_single(sentence)
        except Exception:  # a parse that throws accepts nothing
            return None
        if parse is None or parse.tree is None:
            return None
        seen = 0
        for t in parse.terminals or []:
            if t.text == word:
                if seen == nth:
                    return t.lemma
                seen += 1
        return None

    def count(self, *words):
        return int(self.ngrams.freq(*words)) if all(words) else 0


def word_facts(facts, text, row, a):
    """What the veto needs to know about a remark on ONE word, or None.

    word        the pupil's word as written
    forms       its BÍN readings, ["lemma|mark", …]
    suggest     the BÍN lemmas of a one-word suggestion ([] if not a BÍN
                form), or None for none / several words
    known       every word of the suggestion is a BÍN form
    parsed      the lemma a plain parse of the pupil's sentence gives the
                word, or None (no parse, or the word not found in it)
    ngram       [word, suggestion] counted between the same two neighbours
                (a one-word suggestion only)
    """
    if a.start != a.end or not (0 <= a.start < len(row)) or not row[a.start]:
        return None
    at, to = row[a.start]
    word = text[at:to]
    if not word or " " in word:
        return None
    forms = facts.forms(word)
    sugg = a.suggest if isinstance(a.suggest, str) else ""
    words = sugg.split()
    one = len(words) == 1
    out = {
        "word": word,
        "forms": ["%s|%s" % f for f in forms][:40],
        "suggest": sorted({lem for lem, _ in facts.forms(words[0])}) if one else None,
        "known": all(facts.forms(w) for w in words) if words else None,
        "parsed": None,
        "ngram": None,
    }
    placed = [r for r in row if r]
    if forms and placed:
        sentence = text[placed[0][0]:placed[-1][1]]
        nth = sum(1 for r in row[:a.start] if r and text[r[0]:r[1]] == word)
        out["parsed"] = facts.parsed_lemma(sentence, word, nth)
    if one:
        prev = row[a.start - 1] if a.start > 0 else None
        nxt = row[a.start + 1] if a.start + 1 < len(row) else None
        ctx = [text[r[0]:r[1]] for r in (prev, nxt)] if prev and nxt else None
        if ctx:
            out["ngram"] = [facts.count(ctx[0], word, ctx[1]), facts.count(ctx[0], words[0], ctx[1])]
    return out


def check(check_with_stats, text, facts=None):
    result = check_with_stats(text)
    sentences = result["sentences"]
    spans = place(text, sentences)
    notes = []
    for s, row in zip(sentences, spans):
        for a in s.annotations:
            first = row[a.start] if 0 <= a.start < len(row) else None
            last = row[a.end] if 0 <= a.end < len(row) else None
            start = first[0] if first else None
            end = last[1] if last else None
            if start is None or end is None or end <= start:
                start = end = None
            note = {
                "start": start, "end": end,
                "code": short(a.code, 40),
                "msg": short(a.text, 300),
                "detail": short(a.detail, 400),
                "suggest": short(a.suggest, 120),
            }
            if start is not None:
                note["quote"] = text[start:end]
            if facts is not None:
                note["facts"] = word_facts(facts, text, row, a)
            notes.append(note)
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
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    try:
        from reynir_correct import check_with_stats
        check_with_stats("Ég er hér.")  # load and warm up before saying ready
        facts = Facts()
        facts.parsed_lemma("Ég er hér.", "hér", 0)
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
