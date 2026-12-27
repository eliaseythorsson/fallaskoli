# Efnið — the hand-written content

How the hand-written content in `content/` is laid out, edited, checked and added to.


Every sentence, exercise item, frame and Villuveiðar item a person wrote is in
`content/`, one plain text file per list, so that a teacher or a native reader
can read it, correct it and add to it without reading Python:

```
content/setningar/setningar.tsv     the sentence bank (1,289 sentences)
content/setningar/lino-rammar.tsv   words allowed into one frame each (word, frame, checked by)
content/villuveidar/villur.tsv      the real errors of Villuveiðar
content/malbeiting/sameina.tsv      pairs for Sameina og skipta: two short sentences and one joined
content/lysingarord/ …/ordafordi/   exercise items and frames, by category
content/ordabok/merkingar.tsv       which dictionary explanation a word is shown with, where ÍNO's first sense is not the one (docs/DEFINITIONS.md)
content/ordabok/algengi.tsv         everyday words the subtitle score calls rare, and the rarity tier they get instead (pipeline/word_rarity.py)
content/setningafraedi/             „Hver gerði hvað?“: sentences with who did what to whom
content/stafsetning/                spelling and punctuation: n/nn, y/ý/ey, capitals, marks, and the rules each item names
content/textar/*.txt                the texts of Lesskilningur (its stories also Frásögn's): one short story or subject text per file
content/sogukort/sogukort.tsv       the story map's six parts, their names and questions: read by the build and the app (#128)
content/REVIEW-NOTES.md             what a native reader should check first
```

**The format.** UTF-8, one item per line, the fields separated by a TAB. A line
that starts with `#` is a comment. The first other line names the columns, and
the comment block at the top of each file says in Icelandic what each column
holds (`þyngd`, `setning`, `svar`, `skýring` …). A word asked about is written
`lemma|class|BÍN mark` (`hún|pfn|ÞGFET`); a list is comma-separated. Nothing is
quoted, so a field cannot hold a TAB. `pipeline/content_io.py` explains every column type.

**Editing.** Any text editor that keeps TABs works, and so does a spreadsheet
(LibreOffice, Excel, Google Sheets): open the file as tab-separated, keep the
header row and the column order, and save it again as *tab-separated text,
UTF-8*. Then:

```
python3 pipeline/content_io.py      # a second: every file read, or the file and line that is wrong
./scripts/build.sh                 # the real check: every form against BÍN, every sentence through Greynir
git diff content/          # one changed line per changed item
```

The build stops on a column moved or renamed, a field that is not what its
column holds, a word BÍN does not have, a sentence Greynir cannot parse, a
claim the government table contradicts or — in „Hver gerði hvað?“ — a gerandi
or þolandi the parse does not give, and names the file and line or the
sentence. The manifest then stops once more on purpose: read what it lists and
accept it (`./scripts/build.sh --accept`).

**A wrong explanation beside a word.** Add or correct the word's line in
`content/ordabok/merkingar.tsv`. `node tools/ino.mjs <the ÍNO .xml> --ord <word>`
prints every explanation ÍNO has, as lines to paste. Then run
`node tools/ino.mjs <the ÍNO .xml>` before the build; only a new wording of our own
text (`eigin`) does not need it (`docs/DEFINITIONS.md`).

**Adding sentences.** Add a line to `content/setningar/setningar.tsv`. The build
refuses a sentence that does not parse, that is longer than its level allows,
whose analysis contradicts BÍN or the government table, or whose blank is fixed
by a numeral. To try a candidate first:

```
python3 tools/try-sentences.py "Ég sá hestana í gær." hestur concrete
python3 tools/try-sentences.py --gloppur     # what the bank still lacks
```

Then read what the new sentence generates — the build cannot tell
"Kýrin liggur á borðinu" from Icelandic, and a reader can:

```
node tools/audit/sample.mjs 6          # every open frame with six nouns in it
node tools/audit/sample-adj.mjs        # every adjective frame with every adjective
node tools/audit/sample-tasks.mjs 8 5  # eight questions of every type, as text
node tools/audit/sample-new.mjs 8      # the v6.11 types, eight of each
```

Three things to know when writing one: use the past tense for a transitive
verb with *ég* (*Ég sé hestana* parses as the subjunctive of *vera*); keep
the subject *ég* or *við* where the gender should stay free; and say exactly
which nouns the blank accepts — `drink` for *Ég drekk ___*, not `thing`. The
full rules are at the top of `pipeline/sentences.py`, and the rules for each exercise
list at the top of its file.

**A word for one frame.** A frame takes the nouns of the classes its `þörf`
names, and that is sometimes too coarse: *hugtak* is not a text, yet
"Kennarinn útskýrði hugtakið fyrir bekknum" is a good sentence. Rather than
widen the frame for every abstract noun, write the pair down, one per line, in
`content/setningar/lino-rammar.tsv`: the word, the frame (the sentence exactly
as it stands in `setningar.tsv`; that is the frame's id) and who read the
two together. The build lets that word into that frame and changes nothing
else. The form is never written: it is BÍN's, under the frame's own mark, and
a pair the frame or BÍN contradicts (a pinned gender, í/á, a plural nobody
says, a word already in the sentence) stops the build with the file and line,
as an unknown frame or word does. The word need not be on LÍNO-2; the build
reports which are. The review page shows each pair as the sentence it makes.
`pipeline/frame_allow.py` has the rules. Candidate pairs for the LÍNO-2 nouns
come from an authoring pass outside the build that asks Claude, one noun at a
time, which frames make sense. A self-check, also outside the build, fills each
pair in, parses the sentence, has a second model read it, and puts every pair
the two models disagree on and a random sample of the rest before the owner
(`review/lino-rammar/<run>/yfirferd.tsv`, shown first on the review page). Only
after the owner's verdicts does anything reach the file, and only if the sample
was clean enough (`tools/lino-frames/README.md`).

**Texts.** A text for Lesskilningur (and, if it is a story, for Frásögn, which
orders it and takes a part out — so each sentence should tell one step, and its
order should show in what it says) is not a line in a list: it is one plain
text file, `content/textar/<name>.txt` (the name, of `a–z`, `0–9` and hyphens,
is the text's id). No TABs and no columns — it reads as the text does:

```
# Sara missir af strætó                      a comment: any line that starts with #
# þyngd: 1                                   the header: three comment lines "# name: value"
# tegund: saga                               saga | fræðitexti
# orð:                                       the LÍNO-2 words the text carries (may be empty)

[vandi] Sara vaknaði of seint og missti af strætó.
[tilraun] Hún{Sara} hljóp alla leið í skólann.
[útkoma] Hún{Sara} kom samt of seint í fyrsta tímann.

? [aðalatriði] Um hvað er sagan? | Sara missir af strætó og kemur of seint í skólann. | Sara er fljót að hlaupa. | Strætó kemur alltaf of seint.
! Sagan segir frá vanda Söru: hún missti af strætó. …
```

- **One sentence per line, its mark in front.** In a *saga* the mark is the
  part of the story map the sentence is: `[aðstæður]` (who, where, when),
  `[vandi]` (or `[kveikja]`: what sets the story off), `[markmið]` (what
  someone wants), `[tilraun]` (what they do about it), `[útkoma]` (how it
  ends) and `[viðbrögð]` (or `[tilfinning]`: how someone feels about it). In a
  *fræðitexti* it is `[aðalatriði]` — the one sentence that says what the
  text is about — or `[smáatriði]`, a sentence that supports it. `[annað]`
  is a sentence that is none of these, in either kind.
- **A pronoun's referent in braces, straight after the pronoun:** `Hún{Sara}`,
  `hans{hund}`, `Þau{Jón og Sara}`. What stands in the braces is the word as
  it stands earlier in the text, or another form of the same noun
  (`Hún{kona}` finds *konan*). The pupil never sees the braces. The marks
  are the answers of *Til hvers vísar fornafnið?* (`les_visun`, issue #33);
  the build finds the other options itself (`pipeline/pronoun_options.py`):
  at þyngd 1 nouns of another gender or number, from þyngd 2 the story's
  other characters of the same gender and number, so that only the meaning
  tells them apart. A pronoun with nothing to choose between is not asked,
  so a story needs two characters of one gender for the harder question.
- **A question** is a line `? [mark] Question? | right | wrong | wrong`: the
  right answer first (the app shuffles them), then two or three wrong ones.
  The mark says what is asked for: `[aðalatriði]`, what the whole text is
  mainly about, `[samantekt]`, the summary that follows the story map, or
  `[kjarni]`, the best one-sentence gist of a subject text. **Its
  explanation** is the next line, `! …`.
- **Episodes** (issue #31): a longer story (þyngd 3 and up) may be told in
  two or three episodes. A line `= 1. þáttur`, `= 2. þáttur` stands before
  each episode's first sentence; every episode has its own `vandi`,
  `tilraun` and `útkoma`. A story without such lines is one episode.
- **A summary question** (issue #31) has its answers on the lines below it,
  because a summary is too long for one line:

  ```
  ? [samantekt] Hvaða samantekt passar við söguna?
  + Boltinn fór upp á þak, en Anna fékk húsvörðinn til að sækja hann.
  - [útkoma] Boltinn fór upp á þak og krakkarnir fengu hann aldrei aftur.
  - [vandi] Bjarki meiddi sig í fótbolta og húsvörðurinn hjálpaði honum.
  - [röð] … (the events in another order)
  ! Í sögunni fer boltinn upp á þak (vandi), …
  ```

  `+` is the right summary (first, and only one), each `-` a wrong one that
  names the part of the story map it breaks — a part the story has — or
  `[röð]`, the order of events. The pupil is told, after a wrong pick,
  which part it was. Only a *saga* has one. Any question may be written
  this way (without marks on its wrong answers, outside a summary or gist).
- **A gist question** (`[kjarni]`, issue #32) is the same kind of block, in
  a *fræðitexti*: the best one-sentence summary of the text, then exactly
  three wrong ones, one of each kind — `[þröngt]` (too narrow: one detail,
  not the whole text), `[vítt]` (too broad: true of many texts) and
  `[rangt]` (contradicts the text or says what it does not). The kinds
  follow Brown & Day's summarising rules (docs/DLD-RESEARCH.md §C); after a
  wrong pick the app says which kind of wrong it was.

  ```
  ? [kjarni] Hvaða setning segir best í stuttu máli hvað stendur í textanum?
  + Jöklar á Íslandi verða sífellt minni af því að loftið er orðið hlýrra.
  - [þröngt] Sumir litlir jöklar eru horfnir.
  - [vítt] Náttúran breytist með tímanum.
  - [rangt] Jöklar á Íslandi stækka af því að það snjóar meira en áður.
  ! Textinn fjallar um að jöklarnir minnka og hvers vegna það gerist. …
  ```
- **Subject-text questions from the marks** (issue #32). In a *fræðitexti*
  the marks are the answers of two more question types, with no question
  line: which sentence is the main idea (the `[aðalatriði]` one — put it
  first, last or in the middle, so that "the first sentence" is not always
  right), and which sentences support it (every `[smáatriði]`). The second
  is asked only of a text with at least two `[smáatriði]` and one `[annað]`,
  a sentence on the same subject that does not support the main idea, for
  the pupil to leave out.
- **A gap** (issue #36, Frásögn step 3): one sentence of a story may hide a
  connective or a word for an inner state for the pupil to choose. The words
  stand between underscores, and the gap's block on the lines right under
  the sentence:

  ```
  [vandi] En _þegar_ hún{Elísa} opnaði skápinn var ekkert hveiti til.
  ~ [tengiorð] *Þegar* segir hvenær: … (why the right word fits)
  ~ af því að | *Af því að* segir hvers vegna. En … (a wrong option | why not)
  ~ þess vegna | Á eftir *þess vegna* kemur sögnin strax …
  ```

  The first `~` line names the kind — `[tengiorð]`, one of issue #28's five
  (*af því að, þess vegna, þegar, síðan, en*), or `[hugarástand]` (*vildi,
  glöð, fegin* …) — and explains the right answer; each line after it is a
  wrong option, written as it would stand in the gap, and the reason the
  pupil reads if they pick it. Two or three wrong options. **Only one option
  may fit**: a wrong one must fail by word order or by what the story says
  before and after; one that could be argued is never offered.
  `pipeline/story_gaps.py` reads the block and stops, with the file and the
  line, on a gap without its block (or the other way round), an unknown
  kind, too few or too many wrong options, an option twice, or one written
  with another capital than the gap. The build then checks the five
  connectives and #28's word-order rule (the verb straight after *þess
  vegna* and *síðan*), that every inner-state option is a word for an inner
  state in BÍN, and that the sentence still parses with each wrong
  inner-state option in the gap — those fail by meaning, never by grammar.
- **Þyngd is length:** 2–3 sentences at þyngd 1, a paragraph (4–9 sentences)
  at 2–3, 150–300 words at 4–5. A story must have `vandi` and `útkoma` at
  þyngd 1; `aðstæður`, `vandi`, `tilraun` and `útkoma` at 2–3; all six parts
  at 4–5. A subject text has exactly one `aðalatriði` and at least one
  `smáatriði` at þyngd 1, two at 2–3, three at 4–5.

`pipeline/content_io.py` has one reader for texts, `texts()`, beside `rows()`
and `groups()`, and every check on the format is in it; the build only uses
what it returns. It stops, with the file and the line, on a header line
missing or wrong, a text too long or short for its þyngd, an unknown mark, a
story-map part the þyngd requires and the story lacks, a referent that is
not a word earlier in the text or that BÍN gives another grammatical gender
or number than the pronoun (*steinninn … hann*; *Jón og Sara* is *þau*), a
word of `# orð:` that is not on LÍNO-2 or not in the text, a question
without exactly one right answer (the first; two or three wrong ones, no two
the same) or without its explanation — and on story-map marks that do not
point at the story: episodes out of order, before þyngd 3, more than three or
one lacking a part, and a wrong summary that breaks a part the story does not
have; and a gist question that is not in a subject text or lacks one wrong
answer of each kind. Then `pipeline/build_exercises.py`
has every sentence of every text parsed by Greynir and checked by BÍN and
the parse guard exactly as a sentence of the bank is, and checks the words
of the questions; a sentence that does not parse stops the build too. The
texts come out as `EX.textar` in `data/exercises.js`, each sentence with its
tokens, its part and its pronoun references. Every text is a card on the
review page.

**New sentences for the LÍNO-2 words.** A LÍNO-2 word the app can show in
fewer than five sentences (most verbs, adjectives and adverbs on the list, and
the nouns no frame takes) gets new fixed sentences from a pass outside the build
that asks Claude to write them by the rules above, given to it word for word.
Each one is parsed and guarded as the build would, and every one that passes
goes before the owner (`review/lino-setningar/<run>/yfirferd.tsv`, on the review
page). Only those the owner says yes to are appended to `setningar.tsv`
(`tools/lino-frames/README.md`, "The fill-in").

**The review page.** `node tools/review.mjs` (also run by `./scripts/build.sh`) writes
`dist/review.html`: one self-contained page with every hand-written item —
the files above, the texts, the Lesefni pages and the worked examples — each with its
answer, explanation, level and file:line. It filters by kind, level, text and
by *þarf að athuga*: the items a note in `content/REVIEW-NOTES.md` is about,
with the note beside them. A reader marks items *Í lagi* or *Athuga*, writes a
comment, and *Sækja athugasemdir* downloads the marks as a text file; nothing
leaves the browser. To flag something new for a native reader, add a note to
`content/REVIEW-NOTES.md` with `Leita:` phrases from the items (the tests fail if a
phrase stops finding one). LÍNO-2 pairs waiting for the owner's verdict
(above) are on the page too, marked *þarf að athuga* until their file has a
*já* or *nei* for them.

**Machine flags (#136).** Two free second opinions put notes of their own on
the page, in blue, and *Aðeins vélræn flögg* shows only the items they flag, so
the riskiest are read first. A flag is evidence, never a change.
- *Icegrams* (Miðeind's word, bigram and trigram counts from Risamálheild):
  a wrong option of a choice item (*samhengi*, connectives) that written
  Icelandic prefers to the right answer exactly where it would stand; a
  "nonsense" sentence of `or_merking` whose word stands in a common context; a
  verb in `fallstjorn/sagnir*.tsv` that stands more often with a pronoun in
  another case than the table's; a Villuveiðar error the corpus prefers to the
  right word, or a *líka rétt* it never saw there; a pair in
  `lino-rammar.tsv` whose noun never stands with its verb or preposition. The
  page reads recorded counts, `tests/fixtures/icegrams-counts.tsv`, so it
  needs no Icegrams; after a content change, `node tools/icegrams.mjs`
  records them again where Icegrams is installed (`requirements/writing.txt`),
  and the page says how many items it could not judge until then. The
  helper's comments say exactly what is counted and the thresholds.
- *GreynirCorrect*: a remark on correct text that its veto lets through to a
  pupil, from the corpus report `tests/fixtures/greynir-corpus.txt` (#134).

**What is still in code.** The Lesefni pages and the worked examples
(`src/js/content/lessons.js`, `examples.js`) are plain data in JavaScript that
the app imports as it is; they are on the review page, and are edited where
they are. So are the Orðakort lists (`src/js/content/wordcards.js`,
`syllables.js`), which are not on the review page: `node tools/wordcards.mjs`
prints the cards as a pupil meets them. The closed grammatical tables (ordinals, months, multi-word
conjunctions, `sentences.GROUPS`), the clause and phrase rules of `pipeline/phrases.py`
and the short list of adjectives that fit a kind of noun in
`src/js/tasks/frames.js` stay in code too.
