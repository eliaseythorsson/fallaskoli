# Sources

The files in `sources/` are the fixed inputs of the data build (`docs/BUILDING.md`). They
are not covered by the repository's MIT licence (`LICENSE`): each keeps its own
licence, below. Each `.sha256` file is the fingerprint the build checks before
it reads its source.

| File | Source | Licence | Attribution |
|---|---|---|---|
| `sources/islensk_nutimamalsordabok_2026-02.xml` | Íslensk nútímamálsorðabók (ÍNO), <https://islenskordabok.arnastofnun.is/> | CC BY-SA 4.0 | Stofnun Árna Magnússonar í íslenskum fræðum (Þórdís Úlfarsdóttir, Halldóra Jónsdóttir et al.) |
| `sources/lino2.csv` | LÍNO-2, Listi yfir íslenskan námsorðaforða í lagi 2, v. 1.0, CLARIN-IS <http://hdl.handle.net/20.500.12537/307> | CC BY 4.0 | Sigríður Ólafsdóttir & Auður Pálsdóttir (2023) |
| `sources/igc_forms.tsv` | Unigram counts from Icegrams (`icegrams` 2.3.0, model `icegrams-data` 2026.11.0), <https://github.com/mideind/Icegrams>, built from the Icelandic Gigaword Corpus (Risamálheild) and news; made by `tools/igc-forms.py` | MIT | Miðeind ehf.; Risamálheild: Stofnun Árna Magnússonar í íslenskum fræðum |
| `sources/freq_raw.txt` | FrequencyWords, Icelandic list built from OpenSubtitles, <https://github.com/hermitdave/FrequencyWords> | MIT (code) / CC BY-SA 4.0 (content) | Hermit Dave; OpenSubtitles |

Not stored in `sources/`, but in the built program:

| Data | Source | Licence | Attribution |
|---|---|---|---|
| Every inflected form | Beygingarlýsing íslensks nútímamáls (BÍN), <https://bin.arnastofnun.is/>, read through the `islenska` package, whose BÍN data is the `islenska-data` package | CC BY-SA 4.0 | Stofnun Árna Magnússonar í íslenskum fræðum |

Because the built program contains material from BÍN and ÍNO, the built file
as a whole is shared under **CC BY-SA 4.0**: anyone who passes it on, changed
or not, must name these sources and keep the same licence. The app lists every
source, with its version, under *Stillingar* (`data/licenses.js`).
