#!/usr/bin/env python3
"""Count, in written Icelandic, every word form the frequency rank can use
(issue #137) -> sources/igc_forms.tsv and sources/igc_forms.sha256.

The counts are Icegrams's unigram counts (Miðeind, MIT): about a billion
tokens of the Icelandic Gigaword Corpus (Risamálheild, Stofnun Árna
Magnússonar) and recent news, 1980 to July 2026. pipeline/build_freq.py reads
the file as a second frequency source beside the subtitles
(sources/freq_raw.txt) and blends the two ranks.

The model is a 215 MB wheel (icegrams-data), so it is needed only here, to
regenerate the file, and never by the build: ./scripts/build.sh reads the
committed file and checks its sha256 like every other file in sources/.

Which forms: every form of the subtitle list (repaired as build_freq.py
repairs it), and every BÍN-core form of every lemma one of those forms can
be. Those are the lemmas the rank holds (build_freq.py adds and removes none),
so a lemma is counted over its whole paradigm, not only over the forms the
films happened to use. A form is counted as written, in lower case: a
capitalised form is a sentence start or a name (*Björn*, *Hrafn*, *Ísland*),
and a name is not the word a pupil learns. Forms Icegrams never saw are left
out; the build reads a missing form as 0.

The file holds forms, not lemmas. Which lemma a form counts for is decided in
build_freq.py, by the same rule as for the subtitles (a form shared by
several lemmas: *við*, *hafa*, *varð*), so that BÍN's version and the rule
live in one place.

Needs the build's packages (requirements/build.txt: islenska, with the BÍN
the build reads) and icegrams with its model, in one Python:

    python3 -m venv .venv
    .venv/bin/pip install -r requirements/build.txt icegrams==2.3.0 icegrams-data==2026.11.0
    .venv/bin/python tools/igc-forms.py

Regenerate it when sources/freq_raw.txt or the BÍN version changes: the
header names both, and build_freq.py warns when they no longer match.
"""
import hashlib, sys
from importlib.metadata import version
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Not tools/ itself, which Python puts first: tools/icegrams.py would then be
# found where the package of that name is meant.
sys.path[0] = str(ROOT / 'pipeline')
OUT = ROOT / 'sources' / 'igc_forms.tsv'
SUM = ROOT / 'sources' / 'igc_forms.sha256'


def main():
    import build_freq
    from icegrams import Ngrams
    b = build_freq._bin()
    forms, ids = set(), set()
    raw = build_freq.FREQ_RAW.read_bytes()
    for line in raw.decode('utf-8').splitlines():
        p = line.split()
        if len(p) != 2:
            continue
        w = build_freq.repair(p[0])
        if not w.isalpha():
            continue
        forms.add(w)
        _, ms = b.lookup_ksnid(w)
        ids |= {m.bin_id for m in ms if m.hluti == 'alm' and m.birting == 'K' and m.bin_id}
    for bid in sorted(ids):
        for m in b.lookup_id(bid):
            if m.birting == 'K' and m.bmynd.isalpha():
                forms.add(m.bmynd)
    ng = Ngrams()
    rows = sorted((w, int(ng.freq(w))) for w in forms)
    rows = [(w, c) for w, c in rows if c > 0]
    head = [
        '# Icegrams unigram counts of word forms, lower case as written (issue #137).',
        '# Made by tools/igc-forms.py; read by pipeline/build_freq.py. Do not edit by hand.',
        '# Source: Icegrams (Miðeind ehf., MIT), built from Risamálheild (Stofnun Árna',
        '# Magnússonar í íslenskum fræðum) and news, 1980 to July 2026.',
        f'# icegrams {version("icegrams")}, icegrams-data {version("icegrams-data")}',
        f'# islenska {version("islenska")}',
        f'# freq_raw.txt sha256 {hashlib.sha256(raw).hexdigest()}',
        f'# {len(forms)} forms asked, {len(rows)} seen; columns: form, count',
    ]
    OUT.write_text('\n'.join(head + [f'{w}\t{c}' for w, c in rows]) + '\n', encoding='utf-8')
    SUM.write_text(f'{hashlib.sha256(OUT.read_bytes()).hexdigest()}  {OUT.name}\n', encoding='utf-8')
    print(f'{OUT.relative_to(ROOT)}: {len(ids)} lemmas, {len(forms)} forms asked, {len(rows)} seen')


if __name__ == '__main__':
    main()
