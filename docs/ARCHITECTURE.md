# How Fallaskóli is put together

Where every part of the program lives, how the data is shaped, how the parse guard works and how to see why the app thinks what it does about a word. The content files themselves are described in `docs/CONTENT.md`; the rules for changing anything are in `CONTRIBUTING.md`. The largest design choices, and when to revisit them, are recorded in `docs/adr/`: one HTML file that runs offline (0005), no third-party packages on the server (0006), JSON files on one disk as the store (0007), `server/server.mjs` kept as one module (0008), and Námsleiðin, the new pupil's guide, computed from the catalogue and the features (0009; decided, and built in steps under #278).

## Where things are

```
content/              ALL HAND-WRITTEN CONTENT, one TAB-separated file per list,
                      readable and editable without reading code (see "Efnið"):
                      setningar/ (the sentence bank), villuveidar/ (the real
                      errors), malbeiting/ (pairs to combine and split),
                      lysingarord/ fornofn/ toluord/ fallstjorn/
                      obeygjanleg/ ordafordi/ setningafraedi/ (exercise items
                      and frames);
                      REVIEW-NOTES.md, what a native reader should check
pipeline/             the Python half of the build, run from the
                      repository root by ./scripts/build.sh; the modules import one another
                      as siblings:
  content_io.py       the reader of content/*.tsv (stdlib only);
                      `python3 pipeline/content_io.py` checks every file in a second
  sentences.py        reads the sentence bank: (level, text, slot, need[,
                      options]); the rules for writing a sentence, and GROUPS
  irregularity.py     how irregular a paradigm is (stems counted on BÍN's forms:
                      umlaut, syncope, -j-/-v-, consonant change, strong verbs)
                      and the table of how hard each cell is; the app lets the
                      level choose on both (core/difficulty.js hardnessWeight).
                      On a server both, and each question type's place on the
                      level scale, are adjusted from anonymous counts of right
                      and wrong answers (core/calibration.js; docs/SERVER.md §4.3)
  frame_allow.py      words allowed into one frame each, on top of its noun
                      classes (content/setningar/lino-rammar.tsv): reads the
                      pairs and checks each against the frame and the paradigm
  noun_classes.py     semantic class of every noun; í/á convention; exclusions;
                      which nouns nobody has read (not used in a frame); the
                      needs of a few frames narrowed (NEED_FIX)
  adj_classes.py      the helper nouns an adjective is shown with in its
                      table, and the adjectives that are not compared
  government.py       which cases prepositions and verbs govern — used only to
                      REJECT a parse that contradicts it, never to assert one
  parse_guard.py      the checks every token passes: the lemma is plausible, the
                      mark exists in BÍN, government agrees with the table,
                      features the form cannot settle are marked uncertain
  parse_overrides.py  declared decisions about readings the guard accepts
  phrases.py          kinds of subordinate clause and phrase, written into a
                      sentence only when the parse and a closed table of what
                      such a clause looks like agree (years 9–10)
  who_did.py          „Hver gerði hvað?“ (issue 27): who did what to whom, worked
                      out of the parse — in a passive the gerandi is not the
                      frumlag — and compared with the hand-written key of
                      content/setningafraedi/hver-gerdi-hvad.tsv; an item whose
                      parse says otherwise is refused by build_exercises.py
  clause_shape.py     what Greynir says about the clauses of a sentence: the
                      check every pair of Sameina og skipta passes (issue #29)
  definitions.py      which definition a word is shown with: ÍNO's (data/ino.json), or
                      as content/ordabok/merkingar.tsv says
  word_rarity.py      raises the rarity score of the everyday words listed in
                      content/ordabok/algengi.tsv (kaffi, mínúta, ofsalega …)
  exercises.py        reads the hand-written items for the v6.11 question types
                      (pronouns, numerals, dates, government, synonyms …) and
                      the frames build_exercises.py fills in from BÍN (v6.14)
                      out of content/, under the names the build has always
                      used; keeps the rules for levels and the closed tables
                      (ordinals, months, multi-word conjunctions). Items are
                      sentences and lemma + class + BÍN mark only;
                      build_exercises.py resolves every form in BÍN and
                      checks every word
  vocab_filter.py     lemma errors and words for acts of violence (always
                      removed), the coarse-word block list (on by default,
                      the administrator can switch it off), and the words
                      build_freq.py ranks down as film-subtitle register

sources/              what the build starts from and cannot make: the frequency list
                      (freq_raw.txt, with its checksum), the Icegrams counts of written
                      Icelandic (igc_forms.tsv, with its checksum; tools/igc-forms.py
                      makes it), LÍNO-2 (lino2.csv, with its
                      checksum; `python3 pipeline/lino.py` says how to add it) and the
                      ÍNO dictionary XML
data/                 GENERATED, committed, never edited by hand: lexicon.json,
                      sentences.json, freq_lemmas.json (the build's own stages),
                      data_bundle.js, exercises.js, manifest.json …

src/js/app.js         start-up and wiring; the only holder of state, and
                      where the controllers meet: every question is drawn
                      by its `next` and ends in its `finish`
src/js/control/       one controller per part of practice, mixed into app:
                      session.js (sessions, today's,
                      assignments, Lesefni and skill-map sessions), drill.js
                      (the rescue drill and "Þrjár í röð"), duel.js (duels
                      and team duels), live.js (a live class round)
src/js/core/run.js    a session without its screen: the record it keeps,
                      the policy its questions are asked under, counting an
                      answer, the summary
src/js/core/          pure modules, no DOM: marks, lexicon, grading, leniency,
                      state, progress, badges, rarity, policy, definitions,
                      diagnosis (the error patterns) …
src/js/core/answer.js judging an answer, for every question type:
                      judge(task, response, pupil) → { ok, verdict, findings,
                      xp, … } decides and changes nothing; settle() writes
                      the result into the state. The renderers only collect
                      the response and draw the verdict
src/js/core/review.js the review queue: every wrong answer goes in with a
                      due date; a right answer on a due entry moves it out
                      1 → 3 → 7 → 21 days, a wrong one starts it again; a
                      session opens with up to three due entries
                      (tasks/review.js asks them, with the cell or the word
                      forced). Also what is one entry, the cap, the expiry
                      and the merge between devices — each choice explained
                      at the top of the file
src/js/tasks/texts.js  the one reader of the texts and the story map (#128):
                      stories, subject texts, sentences, episodes, the main
                      idea; MAIN's six parts of a story, defined once in
                      content/sogukort/sogukort.tsv; ui/storyicons.js draws their icons
src/js/core/guide.js  Námsleiðin, computed (#278, #279): the path a new pupil
                      is led along — sittings of one or two new question
                      types, the features one at a time — worked out from
                      the catalogue, the features (core/features.js) and the
                      one tuning file (core/guide-tuning.js: order, limits,
                      words) for the pupil's policy. docs/GUIDE.md is the
                      result for years 8–10 (tools/guide-doc.mjs; a test
                      fails while it is stale)
src/js/core/guide-record.js  Námsleiðin for one pupil (#280): the record
                      (`S.guide`: types met and moments explained, by id;
                      merges as a union), where it puts the pupil on the
                      path as computed today (`standing`), and the two
                      questions the rest of the program asks — `guideGate`,
                      a layer of `effectivePolicy` that lets free practice
                      draw only from met types, and `featureOpen`. No
                      record, no guide. core/today.js `planSitting` plans a
                      guided sitting; tasks/session.js asks a session's new
                      types first and limits new kinds. A new pupil gets
                      the record when the welcome opens (ui/sitting.js)
src/js/ui/guide.js    Námsleiðin's player (#281): the one module that shows
                      the guide — a spotlight (a ring round a real element,
                      the explanation beside it), a card (with a real
                      question of a type, drawn by that type's own renderer:
                      ui/render.js `renderPreview`) and the map of the
                      journey (core/guide-map.js works it out from the path
                      and the pupil's standing), one after another (`play`).
                      What a spotlight can aim at is listed once, in
                      ui/guide-targets.js; the elements carry
                      `data-guide="<key>"` where they are built.
                      `?guide=preview` after the address shows it all
                      (ui/guide-preview.js); ui/sitting.js plays a pupil's
                      sittings through it, and
                      tools/guide-test.mjs holds it in a real browser
src/js/core/guide-control.js  Námsleiðin's controls (#285, spec section 6), the
                      pure part: a teacher's or guardian's decision (back on
                      the guide, one flokkur to the front, everything opened)
                      applied to what the pupil's account keeps, and whether
                      it changed anything; the line a teacher is shown
                      ("Kynningaráfangi 7 af 19 · Næst: …"); when the pupil is offered
                      "Opna allt efni núna"; and `throwawayPupil(year, n)`, a
                      pupil made at any point of any year's path. The server's
                      routes are server/guidecontrol.mjs; the decision reaches
                      the pupil with the ceiling, as `S.allowed.guide`
src/js/ui/guide-controls.js  the bottom of Stillingar: the pupil's "Opna allt
                      efni núna" behind two warnings (cards of the player; the
                      main button keeps the guide), and the administrator's
                      way into the preview. ui/guide-teacher.js is the
                      teacher's section of Skólastofan: a line per pupil on
                      the guide and the three controls, each asking first
src/js/ui/guide-preview.js  the administrator's preview: a panel (from
                      Stillingar for the administrator, or `?guide=preview`
                      after the address) that puts a THROWAWAY pupil at any
                      sitting of any year — `app.guidePreview.enter(year, n)`,
                      `.leave()` — with `app.save` switched off meanwhile, so
                      nothing is saved or synced and the real progress comes
                      back untouched; also the player's look-only tools
src/js/core/today.js  "Lota dagsins", the picker's main button: plans ten
                      questions — the due reviews, then the active error
                      patterns, then new material spread over several skills
                      (least practised first; for a new pupil the core
                      inflection skills first), about 3 / 4 / 3 — inside the
                      curriculum policy
src/js/core/streak.js "Þrjár í röð": after a diagnosed miss, three questions
                      on its pattern with the rule first (tasks/drill.js
                      builds them), outside the session's count; the
                      pattern then goes into the review queue
src/js/core/mastery.js  the mastery mark: per question type the
                      last twenty answers with the step each was asked at
                      (`S.byType`), and `masteryOf(S, skill)` /
                      `masteryOfTypes(S, types)` → 0 "Of fá svör" … 4
                      "Fullt vald", from recent accuracy at the pupil's
                      level and reviews passed on time; thresholds at the
                      top of the file
src/js/core/mending.js  getting better, counted: an error
                      pattern is *mended* when it was active and has since
                      been right ten times in a row, the last on a later day;
                      reviews passed per day; this week's "Framfarir" (the
                      leaderboard figure, capped per day so volume cannot
                      raise it) — `S.mend`, its sanitiser and its merge
src/js/core/classgoal.js  the class goal: a weekly target the
                      group's teacher sets ("2.000 rétt svör saman", "Allir
                      ljúka þremur lotum"), the group's total (never who put
                      in what; nothing below five pupils) and the week whose
                      badge a pupil is owed; routes in server/classgoal.mjs,
                      the bar in ui/classgoal.js
src/js/core/examples.js  the worked example on the first card of a type a
                      pupil has not met (the texts are in
                      src/js/content/examples.js, every form checked against BÍN
                      by tests/content/worked-examples.test.js), and `S.seenTypes`
src/js/core/placement.js  placement, folded into Námsleiðin (#282): there
                      is no placement round. A skill's first guided sitting
                      places it: where it starts (the year the pupil said,
                      then the general level of the skills already placed),
                      `beginPlacing`/`endPlacing` round the staircase that
                      core/difficulty.js `bumpDiff` then moves that skill by
                      (`placeStep`: a whole step up until the first miss,
                      then half up and a whole step down), and the year
                      offered once after the first three skills
                      (`yearOffer`, the old thresholds). A saved state from
                      before still carries a `tour` record: it is not a
                      slice any more and is dropped on load
src/js/core/guide-flow.js  what a sitting shows, worked out (#282):
                      `sittingScript` (label, button, the moment before, the
                      Lesefni page offered, the new types, the moment after,
                      a refresher after a long break), `momentBeats`,
                      `homeModel` (what waits, with the sitting that opens
                      it), `skillmapGuide` (the Færnikort's "Opnast í kynningaráfanga
                      N" and "Nýr flokkur", the teacher's copy too)
src/js/ui/sitting.js  Námsleiðin, played (#282): a new pupil's first run
                      (welcome → year → the map → the first sitting) and the
                      three beats of every sitting — before (the moment, the
                      offer of the flokkur's Lesefni page), practice
                      (`planSitting` + `startRun(TOPIC.GUIDE…)`, the parts
                      of a question pointed at once), after (the summary,
                      then the moment where the result landed). Everything
                      it shows goes through the player; its words are TEXTS
                      in core/guide-tuning.js. tools/guide-flow-test.mjs
                      drives a new pupil through it in a real browser.
                      Since #283 it also holds the dispatcher of the
                      features' events (`event`), the queue shown at rest
                      (`atRest`), the closing card with Námsleiðin's one
                      badge, Ný tegund í dag, and `journey()` for Leiðarvísir
src/js/core/guide-lookup.js  Leiðarvísir, worked out (#284): the model of the
                      pupil's look-up page, generated from the same
                      declarations as the guide, the pupil's full policy and
                      record — every feature (name, explanation, where it
                      lives, its state for this pupil) and every question
                      type the policy allows, by flokkur (name, description,
                      when it comes), and the map for a pupil on or after
                      the guide. `filterLookup` is the page's search. Where
                      a feature lives is ui/guide-targets.js, passed in
src/js/ui/leidarvisir.js  Leiðarvísir, drawn (#284): a view with no tab
                      (`#view-lookup`), reached by every pupil from the
                      header's button (`data-guide="header.lookup"`) and the
                      top of Stillingar, and by `app.leidarvisir.open({
                      section })`. "Sýna dæmi" is the player's card with a
                      real question of the type; "Sýna mér" (`replay`)
                      leaves the page and plays a feature's explanation
                      again. Neither changes the pupil's state. Its words
                      are TEXTS.lookup. tools/leidarvisir-test.mjs holds it
                      in a real browser
src/js/core/guide-queue.js  the ONE queue of teaching moments (#283, spec
                      section 4): what a feature's event means for a pupil
                      (`fire`: explained already, silent, queued for rest,
                      shown in its place, shown now), what waits (`waiting`:
                      what the path owes, then what an event asked for,
                      oldest first), and the count that keeps a sitting to
                      LIMITS.momentsPerSitting. It is worked out from the
                      record (`S.guide.pend`, `S.guide.trig`), so it
                      survives a reload and merges across devices
src/js/ui/feature-gate.js  "is this feature open?", as the screens ask it
                      (#283): an element marked `data-feature="<id>"` stays
                      hidden until the feature is explained (`syncGates`,
                      `watchGates`), code asks `featureOn(app, id)`, and
                      the place where a feature's event happens reports it
                      with `eventOK(app, event)`. The thing itself works
                      underneath from the first day.
                      tests/ui/feature-gates.test.js holds every feature in
                      core/features.js to a gate and an explanation
src/js/ui/guide-shows.js  how each feature is explained (#283): `SHOWS`,
                      feature by feature, the real place the pupil is taken
                      to, the real elements the ring settles on (at most
                      three beats; the tabs one a tab) and the pupil's own
                      numbers in the sentence; `AFTER` what follows (the
                      practice duel after Einvígi). The words are
                      TEXTS.shows in core/guide-tuning.js
src/js/core/mix.js    the mix rule for a session: ≥3 kinds of question, none
                      over ~40%, tables ≤30%, analysis ≤35%
src/js/core/curriculum.js  the curriculum map as data: the official
                      criteria, the nodes (one thing a pupil learns, with its
                      year, question types and Lesefni page) and what the
                      8., 9. and 10. bekkur presets switch on
src/js/core/structure.js  the structure of a sentence for SHOWING it:
                      `sentenceStructure(s)` → the setningarhlutar, the
                      forsetningarliðir, the samtengingar and the boxed
                      aukasetningar, read out of the parse and only where the
                      build vouches for them; an unmarked word is "not
                      shown", never "has no role". Pure, no DOM.
                      ui/structure.js draws it (`structureHTML`): every mark
                      has a colour, a kind of line and its name under it, on
                      paper and on the board.
src/js/core/hint.js   the structure as a hint on every Setningafræði question:
                      shown from the start at þyngd 1–2, behind
                      „Vísbending“ (half XP) at 3–5, gone at 6–7 (`hintStep`);
                      `planHint` hides what the question asks and anything
                      that would leave only the answer unmarked. The builders
                      plan it (`task.coding`), ui/hint.js draws it
src/js/core/skillmap.js  the skill map: every node with how well
                      (the mastery mark), when it was last trained and
                      whether it needs work (an active pattern, reviews due);
                      `standingOfNode(node, S)`, and `teacherMap` for the same
                      map of one pupil on the teacher's screen
src/js/core/difficulty.js  difficulty kept per skill and saved with the
                      progress (`S.difficulty`): half a step up after two
                      right in a row, down after a miss, held back while
                      recent accuracy is low; the hardness of a word and a
                      cell (`hardnessWeight`)
src/js/core/duel.js, teamduel.js, live.js, assignment.js, classview.js
                      the rules of duels (the same seed gives both pupils
                      the same plan; the server grades the answers), team
                      duels, a live class round, a teacher's assignments and
                      the class's error-pattern table — each shared by the
                      server and the browser so both read the same numbers
src/js/core/calibration.js, classifiercheck.js  difficulty set from anonymous
                      counts of answers, and the check of the error
                      classifier against a sample of real wrong answers
                      (server/calibrate.mjs holds what only a server has)
src/js/core/slices.js the saved state as one list of slices, each with its
                      blank, migrate, merge and server check, and which hold
                      the pupil's own text (`ownText`); blankState, migrate,
                      mergeStates and cleanState walk it. The top of the file
                      explains the trap it guards against and how to add a
                      slice; tests/core/slices.test.js is the safety net. Each
                      slice is described in the module that owns it; the
                      rules most share are slicerules.js, and the ones
                      state.js used to own are days.js, settings.js,
                      runlog.js and frametally.js
src/js/core/merge.js, server.js, social.js, leaderboard.js  progress from two
                      devices put together, the program's one view of the
                      server, and what pupils see of each other
src/js/core/safemoment.js  when a new version may be taken (#157; see
                      "Deploys and the version rule")
src/js/storage/       where progress is saved: index.js (the store: debounce,
                      retry, freeze), unsaved.js (what the server has not
                      confirmed yet, kept in the browser)
src/js/tasks/         the question builders, one file per category:
                      nafnord.js, lysingarord.js, sagnord.js, fornofn.js,
                      toluord.js, obeygjanleg.js, greining.js, fallstjorn.js,
                      ordaford.js, setningafraedi.js, malbeiting.js,
                      setningagerd.js, lesskilningur.js (the texts of
                      content/textar/, issue #30), frasogn.js (the stories
                      of content/textar/ ordered and with a part taken out,
                      issue #35), each exporting its BUILDERS by type
                      id. What a question type is — skill, name, renderer,
                      diagnosis tags, steps of difficulty, recall, grader —
                      is declared once in src/js/core/catalogue.js, whose
                      order is the duel order; registry.js joins the two.
                      A builder is
                      pure — build(lex, view, rng) → { task, effects }
                      (view.js, effects.js): it changes nothing and never
                      draws a random number of its own. next.js chooses the
                      next question, drill.js runs the rescue drill,
                      review.js turns an entry of the review queue back
                      into a question; shared.js,
                      cloze.js and tap.js are what the categories share;
                      frames.js the sentence frames, explain.js the
                      explanations; recall.js the recall question (a word
                      in learning typed into a sentence gap) and its rules
                      for which sentences and which forms count;
                      wordcard.js the Orðakort of a word (#15:
                      what the card shows and asks, every option checked
                      or the step dropped; core/wordcard.js keeps the
                      pupil's answers, ui/wordcard.js draws it;
                      core/wordform.js finds the word in a sentence, #135)
src/js/ui/            rendering: render.js (one renderer per task type;
                      render-more.js for gap, choice, tap, sort and the
                      Orðaforði bonus; render-malbeiting.js for Villuleit,
                      Setningasmiðja and Umritun), answer-flow.js (where a judged
                      answer goes: a second try, or the end of the question),
                      session.js (the Æfa picker, a session, its summary),
                      skillmap.js (Merki og framvinda), teacher.js, live.js,
                      teamduel.js, duel.js, classgoal.js (Skólastofan),
                      lessons.js (Lesefni), drill.js, reports.js, pwa.js,
                      dom.js, panels.js, progress.js, account.js, policyui.js,
                      secondlang.js (the second-language mode — a
                      gloss on every content word, reading aloud with an
                      on-device Icelandic voice; the switch is core/profile.js),
                      writing.js (Ritun vikunnar, the pupil's own
                      three sentences; rules in core/writing.js, the
                      GreynirCorrect check in server/writing.mjs and
                      server/greynir_worker.py)
src/js/content/       hand-written texts in the program: the worked examples
                      and the Lesefni pages; for the Orðakort (#15), the
                      wrong explanations (wordcards.js) and the syllable
                      joints (syllables.js)
src/head.html         the stylesheet
src/sw.js             the service worker: caches the program, never an answer
src/fonts/            the three typefaces, inlined into the built file
server/               the optional multi-user server (Node, JSON files on disk):
                      server.mjs (routes), store.mjs (files, cache, erasure),
                      auth.mjs, guard.mjs (what is stored and believed),
                      csp.mjs (the page's Content-Security-Policy), static.mjs
                      (the program, compressed once), log.mjs (what may be
                      logged), shutdown.mjs (stopping without losing a save),
                      privacy.mjs (the notice), backup.mjs, admin.mjs (CLI),
                      calibrate.mjs (anonymous counts of answers → a weekly
                      table of adjustments; the opt-in sample of wrong answers),
                      teacher.mjs (the class's patterns, a pupil's skill map,
                      assignments), duels.mjs (duels between two pupils),
                      secondlang.mjs (the second-language mode, set by the
                      teacher), classgoal.mjs, guidecontrol.mjs (Námsleiðin: what a
                      teacher or guardian decides for a pupil, kept on the
                      user record), live.mjs (in memory, server-sent events),
                      teamduel.mjs, privs.mjs (give up root), writing.mjs
                      (Ritun vikunnar), reader.mjs (the text reader: limits,
                      timeout, forgetting, the quote check, for every plug;
                      plugs reader-greynir.mjs, reader-claude.mjs and
                      reader-fake.mjs; rubrics.mjs lists what Claude is
                      asked, one rubric-*.mjs per kind of answer;
                      greynir-veto.mjs drops GreynirCorrect's remarks on
                      correct Icelandic, measured by tools/greynir-corpus.mjs),
                      grading.mjs (server-graded questions: the reader's
                      findings for the browser to judge, #48)
Dockerfile, fly.toml  the server as a container, and where it runs (Fly.io
                      looks for both at the top of the repository)
scripts/              build.sh (the full build), build-in-container.sh (the
                      same in the pinned container, docs/BUILDING.md),
                      test-together.sh (four test pupils on your own computer,
                      or the server for several testers), restore-drill.sh
                      (a backup restored into a temporary folder, to look at)
docker/               build.Dockerfile and its .dockerignore: the pinned
                      build container
requirements/         the Python packages: build.txt (what the data is built
                      with) and writing.txt (the server's writing check, a
                      whole set of its own on a newer Greynir), each with
                      its hash-pinned .lock.txt
mac/                  the owner's double-click files: Start test server,
                      Update website (sync this folder with GitHub),
                      Restore drill (rehearse a restore from a backup file)
.github/workflows/    ci.yml (tests, types, bundle, manifest — on pull requests),
                      reproducible.yml (the data rebuilt in the container),
                      deploy.yml (main → the website), release.yml (a tag → a release)
.github/actions/      guards/ (personal data, manifest, types: ci.yml and deploy.yml)
lib/                  run-time code the server and the build both use:
                      version.mjs (the file name), pwa.mjs (manifest, icons,
                      service worker)
tools/                build, manifest, coverage, pack, ÍNO converter, tests in
                      Chromium (browser-test, server-test), load-test,
                      try-sentences.py, task-snapshot.mjs (what the builders
                      build from fixed seeds — to compare two versions),
                      word-history.mjs (one word in an exported progress, with
                      the reason for its status; see below),
                      sim/ (simulated pupils; see its README), review.mjs (the review
                      page), lino-frames/ (the LÍNO-2 authoring passes, outside
                      the build) and audit/ (scripts that print what the app
                      generates so a person can read it, docs/CONTENT.md)
tests/                node --test "tests/**/*.test.js"
docs/                 HOSTING.md (putting it online: Fly.io, a static host, a
                      machine of your own; backups, monitoring), PRIVACY.md (GDPR:
                      the record, consent, requests, a breach), SERVER.md (the
                      server: settings, data, what it does), API.md,
                      DEFINITIONS.md, LESEFNI.md, CURRICULUM.md (the app against the
                      aðalnámskrá and the textbooks; its tables are written by
                      tools/curriculum-doc.mjs), BUILDING.md, ARCHITECTURE.md
                      (this file), CONTENT.md (the content format)
```

## Why does the app think that about a word?

Every status the program gives a word comes with its reason, in plain Icelandic
(`core/wordknowledge.js`, "statuses"): word health (`core/wordhealth.js`
`statusOf`) returns, for example, `{ status: "shaky", why: "3 af síðustu 7 rétt, undir 50%" }`.
To see one word as a pupil's progress has it — without the server — take their
exported progress (Stillingar → "Sækja gögnin mín", or an administrator's
"Sækja gögn"; the bare progress from "Afrita framvindu" works too) and run

```
node tools/word-history.mjs fallaskoli-<username>.json "hestur|kk"
node tools/word-history.mjs fallaskoli-<username>.json hestur      # every class of the lemma
node tools/word-history.mjs fallaskoli-<username>.json hestur --json
```

It prints the word's health and the reason, the word record it was judged on
(right, wrong and the recent outcomes), the rescue drills, and every word entry:
day, question type, right/wrong/seen, and whether the type is recall. Word health
is still judged on the word record, not on the entries (#42); the two can differ,
because a ten-box table is ten records but one entry. The file is read as the
app reads it, so progress saved before word knowledge shows no entries. The
export holds a child's progress: keep it off shared folders and delete it when
the question is answered.

## Deploys and the version rule

There is one server, so every deploy restarts it and nothing answers for
10–30 s. The pupil should notice nothing but the new version (#157).

**The rule everything below rests on: a copy's state, base and rev only ever
change together.** `base` and `rev` are one pair — what the server held at
revision `rev` — and every state the program hands the server driver
(`serverDriver` in `src/js/core/server.js`) is counted from that pair. The
pair moves only when the server confirms a write of a value the program holds
(or when the state is fetched). A merge after a 409 is a value to send, not a
new pair: if that write fails, nothing has moved and the program's own value
is still counted from the old pair. Every copy kept in the browser is
`{ state, base, rev }` of that one pair, plus the writes since that may have
landed (each with the If-Match it went out with and the state whose answers it
carried); when a copy exists it is rewritten before each such write is sent.
A write whose answer was lost is settled with the server (`ownWrite`) before
the next one goes out.

- **Nothing unsaved is lost.** A write that fails is not dropped: the store
  (`src/js/storage/index.js`) keeps the latest progress pending and tries
  again by itself (1, 2, 4, 8, 15, then every 30 s), and until the server
  confirms it the progress is also kept in the browser, per account and per
  tab (`src/js/storage/unsaved.js`, written on a failure, while failing, and
  on `pagehide`; removed on confirmation, at logout, when the account is gone,
  and after 30 days). Every open tab holds a Web Lock named after its id; a
  duplicated tab, which inherits the id, finds it held and takes a new one. A
  page that opens takes in a closed tab's copy only after it has claimed that
  tab's lock — so two pages cannot both take it, and the tab cannot be open —
  merges it into what the server holds with the ordinary three-way merge
  (`recoverAll` in `src/js/core/server.js`), moves the result into its own
  copy at once (removing the one it took) and saves. A copy carries the base
  it is counted from, in the same format, so the other device's work and this
  device's answers are both kept and nothing is counted twice. Without a
  usable base every slice does what `src/js/core/server.js` says for it —
  each is in exactly one list, and a test fails on a slice in neither:
  `COUNTED` (XP, answer totals, days, badges, the tallies per type, node,
  pattern and word, the review queue) take the larger of the two per number;
  `FOLLOWS` (a setting, a level that went down, a streak, a date) follow the
  merge. When both
  sides added, the smaller side's answers are then lost: without a base that
  cannot be told apart from counting one twice. A copy that a newer page wrote
  in this tab (the server went back a version) is moved aside for a page that
  can read it; the closed tabs' copies this page took in are removed all the
  same once their answers are saved. Where Web Locks are
  missing, a copy not rewritten for ten minutes counts as a closed tab's (an
  unconfirmed copy is rewritten every minute); a tab the browser suspended,
  or two pages opened in the same moment, can then double count — the limit
  of that fallback.
- **Each write has a name.** Every PUT carries its own id (`X-Write-Id`); the
  server remembers every write for 30 days, at most 1,000 (`"-"` for one
  without an id). A write sent with `If-Match: n` can only have become
  revision n + 1, so a page whose answer was lost — the tab closed during a
  `keepalive` write, the network dropped — asks about that one revision
  (`ownWrite`; `X-Ask-Writes`, and a 409 names it by itself): if it was its
  own, what it carried is the base, so nothing is merged in twice. If the
  server no longer remembers it, the counters take the larger of the two.
  A write the server has not yet moved past is not "lost" but "not yet": it
  may still land (a keepalive write of a page closed a moment ago, a request
  delayed in the network). The page keeps it in its list, and a page that
  takes a copy in carries the copy's open writes over (`recoverAll` → `open`,
  `carry`). A resend goes out under the same id against the same revision,
  so at most one of the two can land. When a later write gets a 409, the
  server names the write that took the revision (`X-Writes`). If it is one
  of the page's own, what it carried is the base. A page's first write on an
  account with no state is sent with `If-None-Match: *`, so two first writes
  (two tabs, or after a reset) cannot overwrite each other: the second gets
  the 409 and merges. Such a write can only become the first revision after
  the last reset (`X-State-Reset` on the 404, else 1), and that is the
  revision asked about.
- **A page newer than the server** (the server was rolled back past a
  `STATE_VERSION` bump) is answered 503: storing its state in the server's
  older format would drop what it knows. The page keeps its answers and tries
  again; a roll-forward takes them.
- **A reset stays reset.** An administrator's `DELETE /state/:id` keeps the
  revision counting, and nothing else (not the write list); a write based on a
  revision from before the reset is refused (409 with `reset`) — also after a
  fresh start has been written since — the open page drops its copy and reloads, and a copy counted from
  before the reset — or from a revision when the server has no state, or
  kept while nothing was stored but before the last reset — is dropped on
  the next load. After a reset the 404 says so (`X-State-Reset`), and
  progress kept in the browser from before the account is not lifted onto
  the server again (`liftLocalState`). `keepalive` is used only for a body under 48 KB in bytes
  (Chrome's limit is 64 KB, and an Icelandic letter is two bytes), and a
  refused keepalive request is sent once more without it.
- **What is not an outage is not retried.** 401 (the session ended): the page
  goes to the login at the next safe moment and merges the copy after it. 403
  or 404 (the account is gone): the copy is removed. 400 or 413 (a state the
  server will not take): saving stops, the pupil is told at once, the copy
  stays, and the server logs a `too-large` line.
- **Silence unless it lasts.** Nothing is shown while saving fails; after a
  minute one quiet line says the answers are kept on the device
  (`src/js/ui/saving.js`), and it goes at the first write that succeeds. A
  restarting server answers `/auth/me` with a 5xx; that is a server that is
  away, never "no server here". A page opened during the outage shows its
  "Ekkert samband" card and asks again by itself (2, 4, 8, 15, 30 s).
- **A new version at a safe moment.** A waiting service worker is taken by
  itself when the moment is safe (`src/js/core/safemoment.js`): the picker on
  the Æfa tab with nothing open, or the page out of sight between sessions on
  that tab — never on another tab (a half-filled form), never during a question, a session, a drill, a duel, a live round, the first
  run, a badge window or typed text. The page looks for the new worker as soon
  as a state answer names a new `X-Build`. The old button appears only on a
  page that found no safe moment for half an hour (`createUpdater` in
  `src/js/ui/pwa.js`).

**The version rule.** Every slice of the state is rebuilt field by field when
it is loaded or merged (`src/js/core/slices.js`), so a page from an older build
that writes after a newer one has written would drop every slice and field it
does not know. Three rules stop that, all keyed on `STATE_VERSION`, the state's
`v`:

1. **The page does not write over a newer state.** When the server's state is
   newer than the page — seen when it is fetched, in a 409, or in the server's
   426 — the driver (`serverDriver`) answers "newer" without a request, the
   store stops sending and keeps everything on the device, and the page fetches
   the new version and takes it at the next safe moment. A merge into the
   older format never happens.
2. **The server refuses it too.** `PUT /state` with an older `v` than the
   stored one is answered 426 (docs/API.md). The server always stores its own
   format (`cleanState` migrates), so once a new build has written a pupil's
   state, every older page is refused for that pupil.
3. **The new page merges what the old one kept.** The old page keeps its
   answers with a base it made with its own `migrate`, so base and answers
   both lack the same newer slices; the new page migrates both and merges them
   into the stored state, and the newer slices come through untouched.

What still works as before: two devices on the same build merge on 409; a
page as old as the stored state may write (a device that was offline syncs);
a newer page may write over an older state. **What this asks of a change:**
bump `STATE_VERSION` whenever a slice is added or a field of one changes in a
way an older `migrate` would drop — the rule protects only what the number
says. If a deploy is ever rolled back past a bump, pages of the older build
are refused for every pupil a newer build wrote: their answers wait on their
devices, nothing is overwritten, and they are saved when the newer build is
deployed again. `fly logs | grep state-refused` shows it happening.

## The data model, briefly

Every word carries its BÍN forms in a fixed slot order (`lexicon.orders`), its
frequency rank `r` and score `q`, and — for nouns — a semantic class `s`, an
optional í/á convention `p` and an exclusion flag `nx`.

Every sentence carries its tokens, each with word class `c`, BÍN mark `m`,
syntactic role `r`, clause type `k`, verb government `g`, and `u` — the
features the surface form could not settle, which are never asked about.
A sentence with a `slot` is a *frame*: the noun in the slot can be swapped
for any noun whose class is in `need` (and whose convention matches `ps` if
the slot stands under *í* or *á*, and whose gender matches `rk` if something
in the sentence agrees with it). `fixed` means an adjective or pronoun sits
beside the slot and no swap is allowed; `nf` means the sentence is never used
as a cloze, because the case after *með* depends on what is meant.

That one mechanism — frames × BÍN — is how the frames of the sentence bank show
every noun in every one of its 16 forms inside a real sentence (all cells but
the plural of mass nouns, excluded on purpose; `node tools/coverage.mjs` prints
the current figures).

## The guard, briefly

Greynir is a good parser and still wrong a few times in a hundred sentences,
usually by choosing a rarer lemma that happens to have the form (*sáum* as
the present tense of *sá* "to sow" rather than the past of *sjá*). The guard
withdraws such a token's analysis — the build prints each one — and the
program never asks about it. Everything else a question is built on has been
checked against BÍN. The design rule behind all of it: **a wrong question is
worse than no question**, so every builder returns nothing rather than guess.
