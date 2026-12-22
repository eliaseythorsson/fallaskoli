# Word definitions: how the gap gets filled

## Where things stand

Nearly every word the program teaches has a definition. They come from ÍNO,
except where `content/ordabok/merkingar.tsv` has one of our own (next section) —
`pipeline/build_bundle.py` prints the split. The words
without one are listed, each with the reason, in `data/ino-report.json`
(`unmatched`), and `node tools/checkdefs.mjs` follows a definition through every
hand-off to the screen. No figure is repeated here, because it would be out of
date at the next build. Meaning questions are only drawn from words that have a
definition, so any gap is silent.

## Which sense is shown

A word is shown with ONE definition: the first sense of the first ÍNO entry with
its spelling and class. For a few hundred words that is not the sense a pupil
meets (*villa* was a mansion, *kisa* someone who feels the cold), or not fit for
one. `content/ordabok/merkingar.tsv` is where a person decides, one line a word:

| `val` | what is shown |
|---|---|
| `velja` | another ÍNO text, named by its entry (`isord_…`) and the text itself, word for word; `dæmi` picks its example |
| `eigin` | our own words, for a word ÍNO has nothing helpful for (source: „handskrifað“) |
| `sleppa` | nothing; no meaning question is asked about the word |

```
node tools/ino.mjs sources/islensk_nutimamalsordabok_2026-02.xml --ord villa   # what there is to choose from
node tools/ino.mjs sources/islensk_nutimamalsordabok_2026-02.xml               # write data/ino.json again
```

The converter applies the choices last and marks them (`chosen`) in
`data/ino.json`; it stops if an entry or a text is no longer in ÍNO, so the
choices survive a new edition or say which of them do not. The build
(`pipeline/definitions.py`) stops if the file and `data/ino.json` disagree.
ÍNO's texts are never edited, only chosen (they stay CC BY-SA 4.0 in that file
too). `samheiti.tsv`, `andheiti.tsv`, `samhengi*.tsv` and `merking.tsv` name a
sense only where the sentence or pair means another than the one shown.

What the converter does by itself: an example is shown only if a form of the
word is in it, and never one that belongs to an idiom below the sense; a class
label („óákveðið fornafn“) gives way to a meaning in the same sense; an entry
that only names a synonym gets the synonym's definition with its own example,
or the synonym itself where that definition leads back to the word; a reference
to a word of another class is not followed. ÍNO's one-word senses (`<Definition>`)
are otherwise only used when chosen.

## No, the program should not call Árnastofnun

Íslensk nútímamálsorðabók has no open web API. A program firing one request per
word would be both fragile (it stops working when the website changes) and
impolite (we would be using a site meant for people as a database).

It is also unnecessary. ÍNO is published under **CC BY-SA 4.0** and is
downloadable. What the build environment cannot reach is `arnastofnun.is` and
`clarin.is` — that is a network condition in this box, not a property of the
dictionary.

## The right route, in four steps

1. **Fetch the extract** from Árnastofnun/CLARIN, outside this environment. This
   is manual work done once. What arrives is `islensk_nutimamalsordabok.zip`,
   and inside it one **XML** file of some tens of MB — not JSON (the one in this
   repository is `sources/islensk_nutimamalsordabok_2026-02.xml`). The admin page
   will not take it, and should not: see the next step.
2. **Convert it once**, on the owner's own machine:

   ```
   node tools/ino.mjs islensk_nutimamalsordabok.xml
   ```

   This writes `data/ino.json` with the shape
   `{ "<bin_id>": { "def": "...", "example": "..." } }`.
   `bin_id` is the key, not the lemma — otherwise *ljós* (noun) and *ljós*
   (adjective) get the same definition. The XML carries no bin_ids, only
   lemmas, so the tool joins on lemma **and word class** against
   `data/lexicon.json`. A homograph with no word class to tell the two apart is
   left out rather than given a definition that may belong to the other word —
   the same rule `pipeline/parse_guard.py` applies to grammar.

   It keeps only the words the program teaches, which is why the result is
   small enough to send through a browser. `--allt` keeps the rest as well;
   `--skoda` prints what is actually in the XML and changes nothing — run that
   first if Árnastofnun have renamed the elements, then name them with
   `--fletta --ord --flokkur --skyring --daemi`.

   The conversion happens here, once, and not in the browser or the server:
   neither the child's file nor the always-running process should carry an XML
   parser for a job that is done a single time.
3. **`pipeline/build_bundle.py` picks it up automatically** if the file exists: it is
   read, joined on `bin_id`, and `pipeline/definitions.py` decides what is shown.
   Nothing else in the build changes.
   Or, without a rebuild: upload the same `data/ino.json` as the administrator, under **Umsjón** (the dataset box).
   `PUT /admin/dataset` reads the identical shape, and the status line then
   shows the count, the date and the source.

   **Check the build's own line.** `pipeline/build_bundle.py` prints what it found:

   ```
   ÍNO found: <n> entries (format 2)
   definitions attached: <n> (ÍNO <n>, hand-written <n>)
   ```

   A count in single or double digits means the file is not what it should be —
   the build reads either the flat map or `{"entries": …}`, and counts only
   entries that actually carry a `def`. It warns below 100 rather than
   attaching nothing in silence.
4. **On a server**, `/definitions` serves the same data set and
   `core/definitions.js` switches from `bundledSource` to
   `[remoteSource, bundledSource]`: `GET /definitions?bin_id=…` answers one word
   at a time (cached in the browser), with the bundled definition as the
   fallback. The bundled file still carries the definitions of the words the
   program teaches, so it works offline and opened from a file.

## What this opened up

Meaning questions are drawn from nearly the whole vocabulary, and words that
once showed only lookup links (*bar*, *bekkur* …) have a real definition. The
definitions are ÍNO's (CC BY-SA 4.0), so ShareAlike applies to the built file
(README, *Licences*).
