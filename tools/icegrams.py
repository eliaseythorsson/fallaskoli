# -*- coding: utf-8 -*-
"""Icegrams counts for tools/icegrams.mjs (issue #136). Not part of the build.

    echo '{"freq": [["mig", "langar"]], "succ": [[5, "drekka"]]}' | python3 -I tools/icegrams.py

Reads one JSON object from stdin and writes one to stdout:

    in   {"freq": [[word, ...], ...], "succ": [[n, word, ...], ...]}
    out  {"versions": {"icegrams": "2.3.0", "icegrams-data": "..."},
          "freq": [int, ...],                       one per freq query, in order
          "succ": [[[word, logprob], ...], ...]}    one per succ query, in order

`freq` is Ngrams.freq: how often the 1-3 words occur in a row in the
Icegrams data (Risamálheild, written Icelandic), 0 when never. `succ` is
Ngrams.succ: the n commonest words after the given ones, with their log
probability. Both are offline and deterministic for one version of the data.

Icegrams is MIT-licensed (Miðeind) and pinned in requirements/writing.txt,
the server's own Python: run this with FALLASKOLI_ICEGRAMS_PYTHON or
FALLASKOLI_WRITING_PYTHON (tools/icegrams.mjs picks it). The build never
runs it, and neither does CI: the tests read recorded counts.
"""
import json
import sys
from importlib import metadata


def versions():
    out = {}
    for name in ("icegrams", "icegrams-data"):
        try:
            out[name] = metadata.version(name)
        except metadata.PackageNotFoundError:
            out[name] = None
    return out


def main():
    try:
        from icegrams import Ngrams
    except ImportError:
        sys.stderr.write("icegrams is not installed in this Python "
                         "(requirements/writing.txt says how to install it)\n")
        return 3
    query = json.load(sys.stdin)
    ng = Ngrams()
    freq = []
    for words in query.get("freq", []):
        words = [w for w in words if w]
        freq.append(int(ng.freq(*words)) if 1 <= len(words) <= 3 else 0)
    succ = []
    for q in query.get("succ", []):
        n, words = int(q[0]), [w for w in q[1:] if w]
        succ.append([[w, round(float(p), 6)] for w, p in ng.succ(n, *words)] if words else [])
    json.dump({"versions": versions(), "freq": freq, "succ": succ}, sys.stdout, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
