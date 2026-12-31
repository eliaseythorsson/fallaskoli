// @ts-check
/* Námsleiðin: everything the owner tunes, in ONE file.

   The guide is computed (core/guide.js) from three things: what the question
   types are (core/catalogue.js), what the features are (core/features.js),
   and this file — the order, the limits and the words. To change when
   something comes, move a line here; no other file needs to know. After any
   change run

       node tools/guide-doc.mjs

   which rewrites docs/GUIDE.md, the path for years 8, 9 and 10 as tables:
   the diff of that file is what the change did. `npm test` fails while the
   document is out of date, and names anything missing from this file.

   Data only: imports nothing, no DOM, no clock. */

/* ---------- the limits ------------------------------------------------------ */

export const LIMITS = Object.freeze({
  /** New question types in the very first sitting. */
  newTypesFirstSitting: 1,
  /** New question types in any other sitting, and in one group of Ný tegund
      í dag (one group a session after the guide, no limit a day). */
  newTypesPerSitting: 2,
  /** New answer layouts (a `renderer` the pupil has not met) in one sitting. */
  newLayoutsPerSitting: 1,
  /** New kinds of a type already met (the five kinds of or_myndun) in one
      session; never in a session that has a new type. */
  newKindsPerSession: 1,
  /** Features the path itself schedules in one sitting. */
  scheduledPerSitting: 1,
  /** Teaching moments in one sitting in all: the scheduled one and one that
      an event triggered. The rest wait, oldest first. */
  momentsPerSitting: 2,
  /** Questions in a sitting's practice. */
  questionsPerSitting: 10,
  /** After this many days with no practice of any kind, the next guided
      sitting has nothing new and does not count as a step. */
  daysAway: 14,
  /** How often a sitting asks its new question type when it has one … */
  askNewAlone: 4,
  /** … and how often each of them when it has several. The first of each
      opens with the worked example; all of them come before anything else. */
  askNewEach: 3,
  /** Ný tegund í dag: a session (Lota dagsins, Blandað, or one on the
      group's own flokkur) brings its group only when it is played this far;
      each such session brings the next group, however many in a day. For `daysAway` (the owner's rule: so many days with
      no practice of any kind) any answer on an earlier day counts, a duel's
      or a drill's too; on the day itself it takes a session played this far
      (or a sitting played to the end), so that a question or two after a
      long break does not end the break before its refresher
      (core/guide-record.js `lastPractice`). */
  answersToCount: 5,
  /** The most dialogs a pupil goes through before the first answer of any
      sitting: the moment before it, the Lesefni offer and the pointers at
      the parts of a question (in sitting 1, the welcome and the map). The
      tour of the tabs alone is six, so seven; it was nine in sitting 2
      before review N3. Held by tests/core/guide-flow.test.js and
      tools/guide-flow-test.mjs; not used by the path itself. */
  dialogsBeforeAnswer: 7,
});

/* ---------- the order of skills and question types -------------------------

   THE RANKS. A skill's rank is its place in this list; a question type's
   rank within its skill is its place in `types` — simplest first. To reorder
   anything, move its line.

     guided   how many of the skill's types are taught in the guided part,
              before the guide moves on to the next skill. The rest arrive
              afterwards (in further sittings while features are still being
              explained, then as Ný tegund í dag).

   A sitting takes the skill's next types in this order: two (one in the
   very first sitting), but the second only if it brings no second new answer
   layout. So two types that share a layout, written next to each other, come
   together; two that each bring a new layout come one sitting apart.

   Every question type of core/catalogue.js stands here exactly once, under
   its own skill (or, for a type that serves several, one of its `anyOf`),
   and every skill of core/skills.js once. tests/core/guide.test.js names
   whatever is missing. A type or skill that is missing is still placed —
   last — so the program never loses one. */

/** @type {ReadonlyArray<{ skill: string, guided: number, types: readonly string[] }>} */
export const ORDER = Object.freeze([
  { skill: "nafnord", guided: 3, types: [
    "fill", "no_val", "tbl_no", "no_beyging",
  ] },
  { skill: "lysingarord", guided: 4, types: [
    "lo_samr", "lo_beyging", "lo_stig", "tbl_lo",
  ] },
  /* revform (the reverse analysis) is filed under Lýsingarorð in the
     catalogue and serves nouns, adjectives and verbs: it comes when all
     three are there. */
  { skill: "sagnord", guided: 4, types: [
    "verbslot", "verb", "tbl_so", "revform",
    "so_tid", "so_mynd", "so_beyging", "so_bodhattur", "so_samsett",
  ] },
  { skill: "fornofn", guided: 2, types: [
    "fn_eyda", "fn_stad", "tbl_fn", "fn_flokkar", "fn_aftur",
  ] },
  { skill: "fallstjorn", guided: 2, types: [
    "govern", "fs_fsno", "fs_sogn", "fs_hreyf", "fs_operson",
  ] },
  { skill: "greining", guided: 2, types: [
    "parse", "gr_smella", "gr_flokka",
  ] },
  { skill: "malbeiting", guided: 1, types: [
    "umritun", "smidja", "villur", "sameina", "raeda",
    "mb_snid_ord", "mb_snid_finna", "mb_snid",
  ] },
  { skill: "setningafraedi", guided: 2, types: [
    "syntax", "setn_hlut", "setn_flokka", "setn_lidir", "lid_finna", "hver_gerdi",
  ] },
  { skill: "lesskilningur", guided: 2, types: [
    "les_adal", "les_kort", "les_samantekt", "les_hluti",
    "les_kjarni", "les_setning", "les_smaatridi", "les_visun",
    "les_kjarni_eigin", "les_saga_eigin",
  ] },
  { skill: "stafsetning", guided: 2, types: [
    "st_y", "st_nn", "st_stafur_ord", "st_merki", "st_nn_greinir", "st_setning", "st_stafur",
  ] },
  /* or_eyda asks one of the pupil's own words, so it waits for Orðin mín
     wherever it stands here; `meaning` is never asked inside a session. */
  { skill: "ordaford", guided: 2, types: [
    "or_merking", "or_eyda", "or_heiti", "or_samhengi", "or_ordtak",
    "or_utundan", "or_malshattur", "or_samband", "or_myndun",
    "or_samsetning", "or_lidir", "or_ordhluti", "or_hljodbreyting", "or_skylt",
    "or_skyring", "or_eigin", "or_setning", "or_tengsl",
    "meaning",
  ] },
  { skill: "toluord", guided: 2, types: [
    "to_samr", "tbl_to", "to_dags", "to_val", "to_flt",
  ] },
  { skill: "setningagerd", guided: 2, types: [
    "clause", "gerd_finna", "gerd_upphaf", "gerd_tegund",
  ] },
  { skill: "obeygjanleg", guided: 2, types: [
    "indecl", "ob_smella", "ob_tengiord", "ob_fsao", "ob_st", "ob_skilja", "ob_flokka",
    "ob_ao_flokkur", "ob_ao_stadur", "ob_ao_stig",
  ] },
  { skill: "frasogn", guided: 2, types: [
    "fr_rod", "fr_vantar", "fr_setning", "fr_tengiord", "fr_innra",
    "fr_hluti", "fr_hlidstaed", "fr_eigin",
  ] },
  /* Námsorð has no question type of its own yet. */
  { skill: "namsord", guided: 2, types: [] },
]);

/* ---------- the order of the features ---------------------------------------

   The features the path explains, most urgent first. Each sitting carries
   LIMITS.scheduledPerSitting of them: the first in this list that has not
   been explained and whose needs (core/features.js) are met at that sitting.
   So a feature high in the list comes as soon as it can — Lota dagsins
   stands near the top and still waits for the first three skills, because
   that is what it needs.

   Not here: a feature explained together with another (`with`), the guide's
   own welcome (`start`) and a feature with no place on the path
   (`eventOnly`). */

/** @type {readonly string[]} */
export const FEATURE_ORDER = Object.freeze([
  "faernikort",
  "lota_dagsins",      // with Blandað
  "flipar",            // with Lesefni
  "xp",
  "thyngd",
  "annad_taekifaeri",  // with the review queue
  "dagsmarkmid",
  "villurnar_minar",
  "thrjar_i_rod",
  "lotuval",
  "merki",
  "einvigi",
  "ritun_vikunnar",
  "stillingar",
  "ordin_min",
  "ordakort",
  "bjorgun",
  "erfid_ord",
  "endalaus_lota",
]);

/* ---------- a flokkur that opens with a feature ---------------------------------

   Námsorð has no question type of its own: it is the pupil's words in
   learning, and those come with Orðin mín. Until then its lane on the
   Færnikort says which sitting opens it, as the other lanes do. */

/** @type {Readonly<Record<string, string>>} skill id → feature id */
export const SKILL_FEATURE = Object.freeze({ namsord: "ordin_min" });

/* ---------- the parts of a question -------------------------------------------

   What the first question of a guided sitting points at, once each, in this
   order: `before` the pupil answers, `after` under the verdict. `round` is
   which sitting's first question: 1, the first sitting (the worked example
   and the hint before, the explanation after); 2, the first later sitting
   with nothing before its practice — no moment, no Lesefni offer (the link
   to Lesefni and the flag; core/guide-flow.js `partsRound`, worked out from
   the path: in year 8 sitting 3). Sitting 1 carries much, and sitting 2
   has the tour of the tabs, so the rest waits (reviews M1, N3): move a part
   between rounds here. LIMITS.dialogsBeforeAnswer holds the sum. A
   part the question does not have is passed over. The spotlight of each is
   the element that carries `data-guide="question.<id>"`
   (ui/guide-targets.js); its words are TEXTS.parts below. */

/** @type {ReadonlyArray<{ id: string, when: "before"|"after", round: 1|2 }>} */
export const QUESTION_PARTS = Object.freeze([
  { id: "example", when: "before", round: 1 },
  { id: "hint", when: "before", round: 1 },
  { id: "explain", when: "after", round: 1 },
  { id: "lesson", when: "before", round: 2 },
  { id: "flag", when: "before", round: 2 },
]);

/* ---------- the words --------------------------------------------------------

   Icelandic, for the pupil. `nm` is the feature's name, `text` its
   explanation. No count or sitting number is written into a sentence: what
   is counted is filled in from the computed path ({n}, {m}).

   Two words, never mixed (the owner's D8): a GUIDED sitting of Námsleiðin
   is a "kynningaráfangi" (the owner, 22 December; before that "áfangi"):
   "Kynningaráfangi 3 af 19", "í kynningaráfanga 4", "næsti
   kynningaráfangi", "öllum kynningaráföngum". Any
   practice session is a "lota": "Lota dagsins", "Byrja lotu", "Síðustu
   lotur", "Lotu lokið", "í næstu lotu". tests/ui/guide-texts.test.js
   holds it.

   DRAFTS, every one, until the owner has read them. */

export const TEXTS = Object.freeze({
  labels: Object.freeze({
    guide: "Námsleiðin",
    sitting: "Kynningaráfangi {n} af {m}",
    newToday: "Ný tegund í dag",
    lookup: "Leiðarvísir",
  }),
  /* The map of the journey (core/guide-map.js works the sentences out,
     ui/guide.js draws them). {n}, {m}, {done}: numbers from the computed
     path; {what}, {list}: names from the declarations. DRAFTS. */
  map: Object.freeze({
    /** What comes next, in the map's one line: "Næst: Lýsingarorð". */
    next: "Næst: {what}",
    /** One stop of the road. */
    stop: "Kynningaráfangi {n}",
    /** The three states of a stop, said in words beside it. */
    done: "Lokið",
    now: "Næst",
    later: "Seinna",
    /** What a stop brings: its question types (one, or more) and its features. */
    typeOne: "Ný tegund spurninga: {list}",
    typeMany: "Nýjar tegundir spurninga: {list}",
    features: "Nýtt í forritinu: {list}",
    /** The last word of a list: "A, B og C". */
    and: "og",
    /** The progress bar, for a screen reader. `progressOne` when {m} takes
        the singular (1, 21, 31: core/guide.js `takesSingular`). */
    progress: "{done} af {m} kynningaráföngum lokið",
    progressOne: "{done} af {m} kynningaráfanga lokið",
    /** The whole guided part is done. */
    finished: "Námsleiðinni er lokið",
    /** Every sitting is done, but some of the program is still to be
        explained, at rest, a little each day (a narrow ceiling: core/guide.js
        `tail`); "Næst:" then names it. */
    allDone: "Öllum {m} kynningaráföngum lokið",
    allDoneOne: "Öllum {m} kynningaráfanga lokið",
    /** Under the road: what happens after the last stop. */
    after: "Eftir Námsleiðina bætast fleiri tegundir spurninga við, ein eða tvær í einu.",
    /** The heading of stops that belong to no flokkur (features only). */
    other: "Fleira í forritinu",
    /** The compact map's button: open the whole map. */
    open: "Skoða alla leiðina",
    /** The label of the road itself, for a screen reader. */
    road: "Leiðin, flokk fyrir flokk",
  }),
  /* The controls (#285, spec section 6): the pupil's "Opna allt efni núna"
     at the bottom of Stillingar, behind two warnings, and what the teacher
     or guardian sees and does in Skólastofan (ui/guide-controls.js,
     ui/guide-teacher.js). {name}: the pupil's name; {skill}: a flokkur's
     name; {n}: a count. DRAFTS. */
  control: Object.freeze({
    bypass: Object.freeze({
      /** The quiet link at the very bottom of Stillingar. */
      link: "Opna allt efni núna",
      /** The button that keeps the guide: the main one on both warnings. */
      keep: "Halda áfram á Námsleiðinni",
      /** The first warning: what opening everything is like, and what the
          guide gives instead. */
      first: Object.freeze({
        title: "Viltu opna allt í einu?",
        text: Object.freeze([
          "Að opna allt efnið í einu er eins og að reyna að drekka úr brunahana: það kemur miklu meira en nokkur getur tekið við.",
          "Á Námsleiðinni bætist aðeins eitt við í einu: ný tegund spurninga með sýnidæmi, nýr flokkur eða nýr hluti forritsins. Þú æfir það sem þú þekkir og bætir smám saman við.",
        ]),
        go: "Ég vil samt opna allt",
      }),
      /** The second warning: only for somebody who knows the program. */
      second: Object.freeze({
        title: "Ertu alveg viss?",
        text: Object.freeze([
          "Gerðu þetta aðeins ef þú hefur notað Fallaskóla áður og þekkir forritið.",
          "Þá opnast allir flokkar, allar tegundir spurninga og allir hlutar forritsins í einu, án útskýringa.",
          "Þú getur ekki tekið þetta til baka.",
        ]),
        /** Added to the last paragraph only where there is a server: without
            one nobody can put the pupil back. Exactly true there: a way back
            holds until a teacher or guardian lifts it (the owner's D6). */
        server: "Aðeins kennari eða forsjáraðili getur sett þig aftur á Námsleiðina.",
        go: "Opna allt efni núna",
      }),
      /** Said once it is done. */
      done: "Allt efni er nú opið.",
      /** In place of the link, for a pupil who had opened everything and
          was put back by a teacher or guardian (it holds until they lift it). */
      held: "Kennari eða forsjáraðili hefur sett þig aftur á Námsleiðina.",
    }),
    teacher: Object.freeze({
      heading: "Námsleiðin",
      intro: "Nemendur á Námsleiðinni fá efnið í litlum skrefum. Hér sést hvar hver og einn er staddur. Þú getur fært einn flokk fremst, til dæmis þann sem hópurinn er að læra núna, opnað allt efni fyrir nemanda sem þarf ekki leiðsögnina eða sett nemanda aftur á Námsleiðina. Breytingin berst nemandanum næst þegar hann opnar forritið.",
      /** A pupil who is not on the guide any more, in place of "Kynningaráfangi n af m". */
      openedPupil: "Opnaði allt efni",
      openedTeacher: "Allt efni opið (kennari eða forsjáraðili opnaði)",
      /** Beside the line, when a flokkur was moved to the front. */
      front: "Fremst: {skill}",
      /** The three controls. */
      doFront: "Færa flokk fremst",
      doBack: "Setja aftur á Námsleiðina",
      doOpen: "Opna allt",
      /** Only for a pupil who was put back: lifts it (the owner's D6). */
      doFree: "Leyfa nemandanum að velja sjálfur aftur",
      doFrontAll: "Færa flokk fremst hjá öllum hópnum",
      /** The first choice in the list of flokkar: no flokkur in front. */
      noFront: "Enginn (venjuleg röð)",
      pick: "Flokkur",
      /** Each control asks before it does anything. */
      askFront: "Hvaða flokk á {name} að fá næst? Hinir flokkarnir færast aftar.",
      askFrontAll: "Hvaða flokkur á að koma næst hjá öllum í hópnum? Hinir flokkarnir færast aftar.",
      /** Under the question, for the flokkur chosen: where it will really
          come (core/guide-control.js `frontSays`, review N4). A move waits a
          sitting rather than bring two new answer layouts at once, and
          never displaces a pupil's very first sitting. */
      frontNext: "{name} fær flokkinn {skill} í næsta kynningaráfanga, númer {n}.",
      frontLater: "{name} fær flokkinn {skill} í kynningaráfanga {n}, eins fljótt og hægt er án þess að of margt nýtt komi í einu.",
      frontDone: "{name} er þegar með flokkinn {skill}, svo að ekkert breytist.",
      frontNone: "Flokkarnir koma þá í venjulegri röð.",
      frontAllNext: "{skill} verður næsti kynningaráfangi hjá hverjum nemanda.",
      frontAllSoon: "{skill} kemur í næsta eða þarnæsta kynningaráfanga hjá hverjum nemanda, eins fljótt og hægt er án þess að of margt nýtt komi í einu.",
      frontAllWithin: "{skill} kemur innan {k} kynningaráfanga hjá hverjum nemanda, eins fljótt og hægt er án þess að of margt nýtt komi í einu.",
      frontAllDone: "Hjá {d} af {all} er flokkurinn þegar kominn.",
      /** In the teacher's line, after the move, when the flokkur in front is
          not the next sitting: "Kynningaráfangi 2 af 19 · Næst: Nafnorð · Frásögn í kynningaráfanga 3". */
      frontAt: "{skill} í kynningaráfanga {n}",
      askBack: "Á {name} að fara aftur á Námsleiðina? Nemandinn heldur öllu sem hann hefur lokið, en efni sem bíður seinni kynningaráfanga lokast aftur. Nemandinn getur ekki opnað allt efni aftur fyrr en þú leyfir það.",
      askFree: "Á {name} að fá að velja aftur? Nemandinn verður áfram á Námsleiðinni en getur þá sjálfur opnað allt efni í Stillingum.",
      askOpen: "Á {name} að fá aðgang að öllu efni? Þá opnast allir flokkar, allar tegundir spurninga og allir hlutar forritsins í einu. Þú getur sett nemandann aftur á Námsleiðina seinna.",
      yesFront: "Já, færa fremst",
      yesBack: "Já, setja aftur",
      yesOpen: "Já, opna allt",
      yesFree: "Já, leyfa það",
      cancel: "Hætta við",
      /** What happened. */
      changed: "Breytingin er vistuð.",
      changedAll: "Breytingin er vistuð hjá {n} nemendum.",
      /** …when {n} takes the singular (1, 21, 31: core/guide.js `takesSingular`). */
      changedAllOne: "Breytingin er vistuð hjá {n} nemanda.",
      unchanged: "Engu þurfti að breyta.",
    }),
  }),
  /* The player's own buttons and labels (ui/guide.js). DRAFTS. */
  player: Object.freeze({
    onward: "Áfram",
    close: "Loka",
    /** "2 af 5", over an explanation that is one of several. */
    count: "{i} af {n}",
    /** Over a question shown as a sample in a card. */
    preview: "Sýnishorn af spurningu",
    /** The two buttons of the Lesefni offer before a practice. */
    read: "Lesa fyrst",
    skip: "Beint í æfingu",
  }),
  /* A new pupil's first run (ui/sitting.js): the welcome, the year, the map.
     {m}: the number of sittings on the pupil's path; {n}: the next one;
     {what}: the first flokkur's name; {y}: a year. DRAFTS. */
  welcome: Object.freeze({
    title: "Velkomin í Fallaskóla!",
    text: "Hér æfir þú íslenska málfræði, eitt skref í einu. Þú byrjar strax að æfa og á meðan lagar forritið spurningarnar að þér, svo að þær séu hvorki of léttar né of erfiðar.",
    ask: "Í hvaða bekk ertu?",
    year: "{y}. bekkur",
    yearUnit: "bekkur",
    unknown: "Ég veit það ekki",
    mapTitle: "Leiðin þín",
    /** After the feature's own explanation (features.namsleidin.text). */
    mapText: "Leiðin skiptist í {m} kynningaráfanga og þú byrjar á flokknum {what}. Þú ræður hraðanum: taktu einn kynningaráfanga í einu eða fleiri sama daginn.",
    start: "Byrja á kynningaráfanga {n}",
  }),
  /* The home screen (Æfa) of a pupil on the guide (ui/session.js). DRAFTS. */
  home: Object.freeze({
    /** The one main button: "Kynningaráfangi 3 af 19: Nafnorð". */
    go: "Kynningaráfangi {n} af {m}: {what}",
    /** Over the picker below it. */
    free: "Eða æfðu það sem þú hefur þegar opnað",
    /** Over what is not open yet, and one line of it: "Lýsingarorð · opnast í kynningaráfanga 4". */
    later: "Opnast seinna á Námsleiðinni",
    opens: "opnast í kynningaráfanga {n}",
    /** The 14-day rule: the next sitting is a refresher. */
    refresher: "Það er langt síðan þú æfðir síðast, svo að fyrst kemur upprifjun á því sem þú hefur lært. Ekkert nýtt bætist við í henni og næsti kynningaráfangi bíður þín á sínum stað.",
  }),
  /* A sitting (ui/sitting.js, ui/session.js). {n}, {m}: from the path;
     {what}: the name of a Lesefni page or a flokkur. DRAFTS. */
  sitting: Object.freeze({
    /** The name of a sitting where sessions are listed ("Síðustu lotur"). */
    name: "Námsleiðin",
    /** The offer of the flokkur's Lesefni page before the practice. */
    readTitle: "Lesefni: {what}",
    readText: "Áður en þú æfir geturðu lesið stutta síðu um efnið. Þú ræður hvort þú lesir hana núna eða farir beint í æfinguna.",
    /** On the Lesefni page, while the sitting waits. */
    readWaiting: "Kynningaráfanginn bíður á meðan þú lest.",
    readGo: "Byrja æfinguna",
    /** Over the summary of a sitting played to the end. */
    done: "Kynningaráfanga {n} af {m} lokið",
    doneNew: "Nýtt í þessum kynningaráfanga: {list}.",
    onward: "Áfram",
    /** Over the summary of any session: left midway, or played to the end. */
    quitHead: "Lotu hætt",
    doneHead: "Lotu lokið",
    /** A sitting that was left before its end. */
    quit: "Kynningaráfanginn telst ekki fyrr en þú klárar hann. Þú getur byrjað á honum aftur hvenær sem þú vilt.",
    /** Over the summary of a sitting left before its end. */
    quitSitting: "Hætt í kynningaráfanga {n} af {m}",
    back: "Aftur á Námsleiðina",
    /** A refresher (the 14-day rule) played to the end. */
    refreshed: "Þetta var upprifjun. Næsti kynningaráfangi á Námsleiðinni bíður þín.",
  }),
  /* The parts of a question, pointed at once on the first question of the
     first sitting (QUESTION_PARTS below). DRAFTS. */
  /** @type {Readonly<Record<string, { nm: string, text: string }>>} */
  parts: Object.freeze({
    example: { nm: "Sýnidæmi",
      text: "Þegar ný tegund spurninga kemur sérðu fyrst dæmi sem sýnir hvernig hún er leyst. Lestu það og svaraðu svo spurningunni fyrir neðan." },
    lesson: { nm: "Lesefni",
      text: "Þessi hnappur opnar síðuna í Lesefni sem útskýrir regluna á bak við spurninguna. Lotan bíður á meðan þú lest." },
    hint: { nm: "Vísbending",
      text: "Ef þú veist ekki svarið geturðu beðið um vísbendingu. Þá færðu helmingi minna XP fyrir svarið, en vísbendingin telst ekki sem villa." },
    flag: { nm: "Tilkynna villu",
      text: "Ef eitthvað er rangt í spurningunni eða setningin hljómar undarlega geturðu látið vita með fánanum." },
    explain: { nm: "Skýringin",
      text: "Hér sérðu hvort svarið var rétt og af hverju. Lestu skýringuna, líka þegar þú svarar rétt, og haltu svo áfram." },
  }),
  /* The year, offered once after the first three flokkar (core/placement.js
     `yearOffer`). {y}: the year offered. DRAFTS. */
  year: Object.freeze({
    /** The pupil said a year, and the answers fit the next one. */
    higherTitle: "Viltu bæta við efni {y}. bekkjar?",
    higherText: "Þér hefur gengið mjög vel í fyrstu flokkunum. Ef þú vilt geturðu bætt við efni {y}. bekkjar.",
    higherYes: "Já, bæta við",
    /** The pupil did not say a year. */
    suggestTitle: "Hvaða efni hentar þér?",
    suggestText: "Miðað við svörin þín í fyrstu flokkunum mælum við með efni {y}. bekkjar. Þú ræður.",
    /** Added once Stillingar has been explained (the way to change it is then on the screen). */
    change: "Þú getur alltaf breytt þessu í Stillingum.",
    suggestYes: "Velja efni {y}. bekkjar",
    no: "Nei, halda áfram eins og er",
  }),
  /* The Færnikort of a pupil on the guide, the teacher's copy too
     (core/guide-flow.js `skillmapGuide`, ui/skillmap.js). {n}: the sitting
     that opens the flokkur, from the pupil's computed path. DRAFTS. */
  /* Lesefni's "Æfa þetta" before the page's question types are met (review
     I4; core/guide-flow.js `lessonGuide`). {n}: the sitting that brings the
     first of them. Said instead of the button. DRAFTS. */
  lessons: Object.freeze({
    opens: "„Æfa þetta“ opnast í kynningaráfanga {n} á Námsleiðinni.",
    later: "„Æfa þetta“ kemur seinna á Námsleiðinni.",
  }),
  /* Skólastofan before the room of the group is explained (with Einvígi). DRAFT. */
  classroom: Object.freeze({
    waits: "Stigataflan, einvígin og markmið hópsins koma hingað seinna á Námsleiðinni.",
    /** Without a server: no board, no goal. */
    waitsAlone: "Einvígin koma hingað seinna á Námsleiðinni.",
  }),
  skillmap: Object.freeze({
    opens: "Opnast í kynningaráfanga {n}",
    later: "kemur seinna",
    laterSaid: "Kemur seinna á Námsleiðinni.",
    fresh: "Nýr flokkur",
  }),
  /* Leiðarvísir (#284, spec section 8): the pupil's look-up page
     (core/guide-lookup.js works it out, ui/leidarvisir.js draws it). {n}: a
     sitting's number, from the pupil's computed path, or a count; {x}: a
     þyngd; {what}: a name from the declarations. DRAFTS. */
  lookup: Object.freeze({
    title: "Leiðarvísir",
    lead: "Hér geturðu flett upp öllu í forritinu: hverjum hluta þess, hverri tegund spurninga og leiðinni þinni.",
    /** The button in the header, and the entry at the top of Stillingar. */
    open: "Leiðarvísir",
    settingsTitle: "Hvernig virkar forritið?",
    settingsText: "Í Leiðarvísinum er hver hluti forritsins útskýrður og þar er dæmi um hverja tegund spurninga.",
    settingsGo: "Opna Leiðarvísi",
    /** The search box. */
    search: "Leita í Leiðarvísinum",
    searchHint: "t.d. einvígi eða lýsingarorð",
    clear: "Hreinsa leit",
    /** `foundOne` when {n} takes the singular (1, 21, 31: core/guide.js `takesSingular`). */
    foundOne: "{n} niðurstaða",
    found: "{n} niðurstöður",
    none: "Ekkert fannst. Prófaðu annað orð.",
    /** The three sections, and the row of buttons that jumps to them. */
    jump: "Kaflar í Leiðarvísinum",
    sections: Object.freeze({ app: "Forritið", types: "Tegundir spurninga", path: "Leiðin" }),
    appLead: "Hlutar forritsins, í sömu röð og Námsleiðin kynnir þá.",
    typesLead: "Allar tegundir spurninga sem þú getur fengið, flokk fyrir flokk. Þú mátt skoða dæmi um hverja þeirra, líka þær sem eru ekki komnar.",
    pathLead: "Leiðin þín í gegnum Námsleiðina, einn kynningaráfangi í einu.",
    /** A pupil who opened everything: why there is no map. */
    opened: "Allt efni er opið hjá þér, svo að ekkert bíður þín lengur á Námsleiðinni.",
    /** The two actions. */
    show: "Sýna mér",
    showSaid: "Sýna mér: {what}",
    example: "Sýna dæmi",
    exampleSaid: "Sýna dæmi: {what}",
    /** The card of an example, and what it says when no question of the
        type can be made for this pupil just now. */
    exampleEyebrow: "Leiðarvísir",
    noExample: "Ekki tókst að búa til dæmi um þessa tegund núna.",
    back: "Aftur í Leiðarvísi",
    another: "Annað dæmi",
    /** Where a feature lives: "Hvar: Merki og framvinda › Orðasafn". */
    where: "Hvar: {place}",
    views: Object.freeze({
      map: "Færnikort", practice: "Æfa", lessons: "Lesefni", progress: "Merki og framvinda",
      class: "Skólastofan", settings: "Stillingar",
    }),
    panes: Object.freeze({ badges: "Merki", stats: "Framvinda", words: "Orðasafn" }),
    /** An element outside the tabs. */
    top: "Efst á skjánum",
    /** What is added for an element that is on the screen only in a
        passing state (ui/guide-targets.js `when`). */
    when: Object.freeze({
      guide: "Æfa",
      question: "í lotu, við spurninguna",
      verdict: "í lotu, undir svarinu",
      retry: "í lotu, eftir rangt svar",
      three: "í lotu, eftir rangt svar",
      hardword: "í lotu, eftir rangt svar",
      summary: "í lok lotu",
      patterns: "þegar villa hefur endurtekið sig",
      due: "þegar eitthvað bíður upprifjunar",
      carddue: "þegar nýtt orð bíður",
      rescue: "þegar björgunaræfing býðst",
      teamduel: "þegar bekkjareinvígi er í gangi",
      live: "þegar lifandi umferð er í gangi",
      assign: "þegar kennarinn hefur sett verkefni",
      classgoal: "þegar hópurinn hefur markmið",
    }),
    /** The state of a feature for a pupil on the guide. */
    feature: Object.freeze({
      explained: "Opið",
      sitting: "Opnast í kynningaráfanga {n}",
      sittingOrEvent: "Opnast í kynningaráfanga {n} eða fyrr",
      soon: "Opnast bráðum",
      later: "Opnast seinna",
    }),
    /** How a feature with no place on the path comes about, by its event
        (core/features.js `event`); `other` for an event with no line here. */
    events: Object.freeze({
      "teamduel.started": "Opnast þegar kennarinn setur bekkjareinvígi af stað",
      "live.started": "Opnast þegar kennarinn setur lifandi umferð af stað",
      "assignment.arrived": "Opnast þegar kennarinn setur hópnum verkefni",
      "board.shown": "Opnast í Skólastofunni eftir Einvígi",
      "classgoal.shown": "Opnast þegar hópurinn fær markmið",
      other: "Opnast þegar á þarf að halda",
    }),
    /** The state of a question type for a pupil on the guide. */
    type: Object.freeze({
      met: "Komin",
      sitting: "Kemur í kynningaráfanga {n}",
      today: "Kemur seinna sem „{what}“",
      door: "Kemur þegar þyngdin í flokknum nær {x}",
      never: "Kemur ekki sem spurning í lotu",
      later: "Kemur seinna",
    }),
    /** The line of a flokkur: how many types it has, and how many have come. */
    countOne: "1 tegund",
    count: "{n} tegundir",
    countMet: "{k} af {n} komnar",
    /** …when {k} takes the singular ("1 af 5 komin"). */
    countMetOne: "{k} af {n} komin",
    openAll: "Opna alla flokka",
    closeAll: "Loka öllum flokkum",
  }),
  /* What each feature's explanation SAYS beside the element it points at
     (ui/guide-shows.js): one entry per beat, `nm` the heading (the
     feature's own name when left out) and `text` the one or two sentences.
     The first words of a feature are still TEXTS.features below — the short
     form Leiðarvísir lists. Filled in from the pupil's own numbers:
     {xp} {total} {level} {next} {left} {band} {goal} {done} {days} {n}
     {pattern} {badge} {m}. DRAFTS. */
  /** @type {Readonly<Record<string, Readonly<Record<string, { nm?: string, text: string }>>>>} */
  shows: Object.freeze({
    faernikort: {
      lane: { text: "Hér er flokkurinn sem þú varst að æfa og þú ert á stigi {level} í honum. Stigið í flokknum hækkar þegar þú æfir hann." },
      node: { nm: "Atriðin í flokknum",
        text: "Hver hringur er eitt atriði í flokknum og fyllist eftir því sem þú svarar oftar rétt. Smelltu á hring til að skoða atriðið eða æfa það. Efst á kortinu er talið hve mörg atriði eru á hverju stigi, og undir „Hvað merkja táknin?“ er hvert tákn útskýrt." },
      tab: { text: "Færnikortið er alltaf hér, í fyrsta flipanum. Þar sérðu hvar þú stendur í hverjum flokki." },
    },
    flipar: {
      intro: { nm: "Fliparnir", text: "Með flipunum ferðu á milli hluta forritsins. Lítum á þá, einn í einu." },
      practice: { nm: "Æfa", text: "Hér byrjar þú hverja lotu. Næsti kynningaráfangi á Námsleiðinni bíður þín alltaf efst, og neðst sérðu síðustu loturnar þínar." },
      lessons: { nm: "Lesefni", text: "Stuttar síður sem útskýra efnið með dæmum. Þú getur lesið þær hvenær sem er." },
      progress: { nm: "Framvinda", text: "Hér sérðu hvað þú hefur æft og hvernig þér gengur frá degi til dags." },
      class: { nm: "Skólastofan", text: "Hér er hópurinn þinn." },
      /** Without a server there is no group (review M6). */
      classAlone: { nm: "Skólastofan", text: "Hér er Skólastofan. Þegar forritið er tengt skólanum þínum sérðu hópinn þinn hér." },
      settings: { nm: "Stillingar", text: "Hér stillir þú forritið. Þú getur til dæmis stækkað letrið og haft íslensku stafina á skjánum." },
    },
    xp: {
      earned: { nm: "XP", text: "Þú fékkst {xp} XP í þessari lotu. XP færðu fyrir rétt svör, og meira fyrir erfiðari spurningar." },
      total: { nm: "XP alls", text: "Efst á skjánum sérðu allt XP sem þú hefur safnað: nú {total}. Við hliðina sérðu hve mörg svör voru rétt í dag og hve mörg rétt í röð." },
      level: { nm: "Heildarstig", text: "Allt XP þitt samanlagt ræður heildarstiginu, sem sést hér efst. Þú ert á heildarstigi {level} og þig vantar {left} XP til að komast á stig {next}." },
    },
    thyngd: {
      band: { text: "Í þessum flokki er þyngdin núna {band}. Þyngdin ræður hversu erfiðar spurningar þú færð: hún hækkar þegar vel gengur og lækkar þegar illa gengur, svo að efnið sé hvorki of létt né of erfitt." },
      header: { text: "Hér efst sérðu þyngd spurningarinnar sem þú ert að svara: því fleiri strik, því þyngri spurning." },
    },
    annad_taekifaeri: {
      here: { text: "Svarið var ekki alveg rétt, svo að þú færð að reyna einu sinni enn. Lestu regluna og breyttu svarinu. Rétt svar í annarri tilraun gefur hálft XP." },
    },
    upprifjun: {
      due: { text: "Það sem þú svarar rangt kemur aftur eftir nokkra daga, svo að það festist. Hér sérðu hve margt bíður upprifjunar; það kemur af sjálfu sér í lotunum þínum." },
      /** Said during a session, where the header is not on the screen. */
      later: { text: "Það sem þú svarar rangt kemur aftur eftir nokkra daga, svo að það festist. Það kemur af sjálfu sér í lotunum þínum, og efst á skjánum sérðu hve margt bíður." },
    },
    dagsmarkmid: {
      goal: { nm: "Dagsmarkmið", text: "Dagsmarkmiðið þitt er {goal} {answers} á dag og í dag {came} {done}. Hvert strik er eitt svar, upp að markmiðinu." },
      weeks: { nm: "Vikur í röð", text: "Vika telst með þegar þú nærð dagsmarkmiðinu {days} daga í vikunni. Hér sérðu hve margar vikur í röð það hefur tekist. Það er betra að æfa lítið og oft en mikið og sjaldan." },
    },
    villurnar_minar: {
      pattern: { nm: "Villumynstur", text: "Forritið tók eftir villu sem kemur aftur og aftur hjá þér: {pattern}. Það fylgist með henni og spyr oftar um hana þangað til hún lagast." },
      mine: { text: "Í Villunum mínum æfir þú einmitt það sem hefur farið úrskeiðis hjá þér. Það er fljótlegasta leiðin til að laga villu." },
      /** At its place on the path, when no pattern is being followed yet. */
      none: { text: "Forritið tekur eftir villum sem koma aftur og aftur hjá þér og spyr þá oftar um einmitt þær. Þegar það finnur slíka villu birtist hnappurinn Villurnar mínar á síðunni Æfa, og þar æfir þú hana sérstaklega." },
    },
    thrjar_i_rod: {
      here: { text: "Þessi villa hefur komið fyrir áður hjá þér. Hér býðst þér að svara strax þremur stuttum spurningum um einmitt hana. Þær teljast ekki með í lotunni og þú ræður hvort þú þiggir þær." },
      /** At its place on the path, when nothing is being offered. */
      later: { text: "Þegar sama villan kemur aftur hjá þér býðst þér, beint undir svarinu, að svara þremur stuttum spurningum um einmitt hana. Þær teljast ekki með í lotunni og þú ræður hvort þú þiggir þær." },
    },
    lota_dagsins: {
      today: { text: "Á hverjum degi velur forritið {n} spurningar handa þér: upprifjun og það sem þarf að æfa betur. Lota dagsins er góð leið til að halda öllu við." },
    },
    blandad: {
      mixed: { text: "Ef þú velur Blandað koma spurningar úr öllum flokkunum sem þú hefur opnað, í bland." },
    },
    lotuval: {
      topics: { text: "Hér velur þú flokk til að æfa. Flokkarnir sem þú hefur opnað eru í boði; hinir bætast við á Námsleiðinni." },
      /** When every flokkur of the pupil's material is open (review N6). */
      topicsAll: { text: "Hér velur þú flokk til að æfa. Allir flokkarnir í námsefninu þínu eru í boði." },
      sizes: { nm: "Fjöldi spurninga", text: "Hér velur þú hve löng lotan er: 10, 15 eða 20 spurningar. Smelltu svo á „Byrja lotu“." },
    },
    endalaus_lota: {
      open: { text: "Í endalausri lotu halda spurningarnar áfram þangað til þú hættir. Veldu ∞ í stað fjölda spurninga." },
      locked: { text: "Í endalausri lotu halda spurningarnar áfram þangað til þú hættir. Hún opnast þegar heildarstigið þitt nær {level}." },
    },
    merki: {
      won: { nm: "Þú vannst merki!", text: "Merki færðu fyrir það sem þú afrekar: fyrstu skrefin, þrautseigju, góðan árangur og margt fleira. Héðan í frá birtist hvert nýtt merki á skjánum þegar þú vinnur það." },
      none: { text: "Merki færðu fyrir það sem þú afrekar: fyrstu skrefin, þrautseigju, góðan árangur og margt fleira. Hvert nýtt merki birtist á skjánum þegar þú vinnur það." },
      pane: { nm: "Merkin þín", text: "Öll merkin sem þú hefur unnið eru hér, undir Merki og framvinda. Þú ert með {n}. Merki sem þú átt eftir sjást líka, svo að þú vitir að hverju má stefna. Á nemendaskírteininu velur þú þér titil og hvaða merki eru á hillunni." },
    },
    einvigi: {
      room: { text: "Í einvígi keppir þú við bekkjarfélaga. Þið fáið jafnþungar spurningar úr því sem þið hafið bæði lært og sá vinnur sem svarar fleirum rétt. Einvígin eru hér, í Skólastofunni." },
      practice: { nm: "Æfingaeinvígi", text: "Prófaðu fyrst æfingaeinvígi á móti tölvunni: {n} spurningar úr því sem þú hefur lært. Það telst hvergi með, hvorki á stigatöflu né í markmiðum hópsins." },
      /** Without a server there are no classmates to challenge (review M6). */
      roomAlone: { text: "Í einvígi keppir þú við bekkjarfélaga, en það er aðeins hægt þegar forritið er tengt skólanum þínum. Þá eru einvígin hér, í Skólastofunni." },
      practiceAlone: { nm: "Æfingaeinvígi", text: "Þú getur samt prófað æfingaeinvígi á móti tölvunni: {n} spurningar úr því sem þú hefur lært. Það telst hvergi með." },
      /** Bekkjarfélagar: the badges the others in the group have won (review N1). */
      roster: { nm: "Bekkjarfélagar", text: "Undir Bekkjarfélögum sérðu hvaða merki hinir í hópnum hafa unnið, sjaldgæfustu merkin fremst. Þar sjást aðeins gælunafnið og merkin, ekkert annað." },
      rosterAlone: { nm: "Bekkjarfélagar", text: "Hér sérðu hvaða merki bekkjarfélagar þínir hafa unnið, þegar forritið er tengt skólanum þínum." },
    },
    stigatafla: {
      board: { text: "Hér er stigatafla hópsins. Á henni eru þeir sem hafa valið að vera með, og hnapparnir fyrir ofan hana ráða hvað er talið." },
    },
    hopmarkmid: {
      goal: { text: "Þetta er markmið hópsins í þessari viku. Svör ykkar allra eru lögð saman og enginn sér hvað hver lagði til." },
    },
    lidaeinvigi: {
      strip: { text: "Kennarinn hefur sett af stað bekkjareinvígi: tvö lið keppa og meðaltal liðsins gildir, svo að öll svör telja. Smelltu á „Spila núna“ þegar þú vilt svara þínum spurningum." },
    },
    verkefni: {
      strip: { text: "Kennarinn þinn hefur sett hópnum verkefni og valið efnið í það. Þar geta því komið tegundir spurninga sem þú hefur ekki kynnst enn, og hverri nýrri tegund fylgir sýnidæmi. Verkefnin eru alltaf hér, efst á síðunni Æfa." },
    },
    lifandi_umferd: {
      strip: { text: "Kennarinn hefur sett af stað lifandi umferð: allur hópurinn svarar sömu spurningunum á sama tíma. Smelltu á „Vera með“ til að taka þátt." },
    },
    ritun_vikunnar: {
      offer: { text: "Í Ritun vikunnar skrifar þú nokkrar setningar um efni vikunnar og færð yfirlestur á þær. Þar æfir þú þig í að skrifa eigin texta, ekki bara í að velja rétt svar." },
    },
    stillingar: {
      material: { nm: "Námsefni", text: "Hér sérðu hvaða námsefni er kveikt á og getur breytt því." },
      goal: { nm: "Markmiðin þín", text: "Hér breytir þú dagsmarkmiðinu og því hve marga daga í viku þú stefnir á að æfa." },
      transfer: { nm: "Færa milli tækja", text: "Hér getur þú flutt framvinduna þína í annað tæki, til dæmis úr tölvu í síma." },
    },
    ordin_min: {
      pane: { nm: "Orðasafn", text: "Undir Orðasafni eru orðin þín: þau sem þú ert að læra og þau sem þú hefur rekist á." },
      words: { text: "Orðin mín eru sex orð sem þú ert að læra sérstaklega vel. Þau koma oftar fyrir í spurningunum þangað til þú kannt þau, og þá bætast ný við." },
    },
    ordakort: {
      card: { text: "Á Orðakorti kynnist þú nýju orði skref fyrir skref: hvað það merkir, hvernig það beygist og hvernig það er notað. Þegar kortið er búið bætist orðið við Orðin mín." },
    },
    bjorgun: {
      strip: { text: "Orð er „í hættu“ þegar þér gengur oft illa með það. Björgunaræfing er nokkrar spurningar um það eina orð; þegar meira en helmingur svaranna er réttur er orðinu bjargað." },
      /** At its place on the path, when no word is in danger. */
      later: { text: "Orð er „í hættu“ þegar þér gengur oft illa með það. Þá býðst þér björgunaræfing á síðunni Æfa: nokkrar spurningar um það eina orð. Þegar meira en helmingur svaranna er réttur er orðinu bjargað." },
    },
    erfid_ord: {
      here: { text: "Þetta orð hefur reynst þér erfitt. Hér býðst þér að svara strax þremur stuttum spurningum um það, svo að það festist betur." },
      /** At its place on the path, when nothing is being offered. */
      later: { text: "Ef sama orðið reynist þér erfitt aftur og aftur býðst þér, beint undir svarinu, að svara þremur stuttum spurningum um það, svo að það festist betur. Þú ræður hvort þú þiggir það." },
    },
  }),
  /* The practice duel (ui/guide-shows.js, control/duel.js `startPracticeDuel`).
     {n}: the number of questions; {c}, {o}: the two scores. DRAFTS. */
  practiceDuel: Object.freeze({
    name: "Æfingaeinvígi",
    opponent: "Tölvan",
    go: "Byrja æfingaeinvígi",
    later: "Seinna",
    strip: "Æfingaeinvígi á móti tölvunni",
    rule: "Þetta er æfing: hún telst hvergi með. Sá vinnur sem svarar fleirum rétt.",
    count: "Spurning {i} af {n} · {c} rétt",
    quit: "Hætta",
    won: "Þú vannst æfingaeinvígið!",
    lost: "Tölvan vann í þetta sinn",
    tie: "Jafntefli í æfingaeinvíginu",
    score: "Þú {c} af {n}, tölvan {o} af {n}. Þetta var æfing og telst hvergi með.",
    next: "Þegar þú skorar á bekkjarfélaga fáið þið spurningar úr því sem þið hafið bæði lært.",
    close: "Loka",
    /* Why a challenge cannot be sent (also said by the server). */
    few: "Enn eru of fáar tegundir spurninga komnar hjá ykkur báðum til að þið getið keppt. Það lagast eftir því sem þið farið lengra á Námsleiðinni.",
    notYet: "Þessi nemandi er ekki enn kominn að einvígjum á Námsleiðinni sinni.",
    notYetMe: "Einvígi opnast seinna á Námsleiðinni þinni.",
  }),
  /* The end of the guide (ui/sitting.js `closing`). {m}: the sittings of
     the path. DRAFTS. */
  closing: Object.freeze({
    title: "Til hamingju!",
    /** Paragraphs; `more` goes between the two only when something is
        still to arrive as Ný tegund í dag (core/guide-flow.js `closingText`). */
    text: Object.freeze([
      "Þú hefur lokið öllum kynningaráföngunum. Vel gert!",
      "Leiðina alla og allar útskýringarnar finnur þú hvenær sem er í Leiðarvísinum.",
    ]),
    more: "Héðan í frá bætast fleiri tegundir spurninga við, ein eða tvær í einu. Þær eru kynntar sem „Ný tegund í dag“.",
    /** …and when nothing is: every type of the pupil's material has come. */
    all: "Nú hefur þú kynnst öllum tegundum spurninga í námsefninu þínu.",
    badge: "Þú fékkst merkið {badge}",
    next: "Halda áfram að æfa",
    /** Beside the header's button, right after the closing card (#284). */
    lookup: "Hér er Leiðarvísirinn. Þar geturðu alltaf flett upp hvernig hver hluti forritsins virkar og skoðað dæmi um hverja tegund spurninga.",
  }),
  /* Ný tegund í dag, after the guide: one calm line on the home screen and
     over the session that carries it (ui/session.js). {list}: the names of
     the new question types the NEXT session that can carry them brings (one
     group a session, no limit a day); {skill}: their flokkur. The name "Ný
     tegund í dag" stays. DRAFTS. */
  newToday: Object.freeze({
    line: "Ný tegund í dag: {list}.",
    how: "Hún kemur næst þegar þú velur Lotu dagsins, Blandað eða flokkinn {skill}.",
    howMany: "Þær koma næst þegar þú velur Lotu dagsins, Blandað eða flokkinn {skill}.",
  }),
  /** @type {Readonly<Record<string, { nm: string, text: string }>>} */
  features: Object.freeze({
    namsleidin: { nm: "Námsleiðin",
      text: "Námsleiðin fylgir þér fyrstu vikurnar. Í hverjum kynningaráfanga kemur eitthvað nýtt og þú æfir það sem þú hefur þegar lært." },
    faernikort: { nm: "Færnikort",
      text: "Á Færnikortinu sérðu flokkana og stigið þitt í hverjum þeirra. Stigið hækkar þegar þú æfir flokkinn." },
    flipar: { nm: "Fliparnir",
      text: "Með flipunum efst á skjánum ferðu á milli hluta forritsins: Færnikort, Æfa, Lesefni, Merki og framvinda, Skólastofan og Stillingar." },
    lesefni: { nm: "Lesefni",
      text: "Í Lesefni eru stuttar síður sem útskýra efnið með dæmum. Þú getur lesið þær hvenær sem er." },
    stillingar: { nm: "Stillingar",
      text: "Í Stillingum ræður þú meðal annars dagsmarkmiðinu og hvaða efni er kveikt á." },
    xp: { nm: "XP og stig",
      text: "Þú færð XP fyrir rétt svör. XP hækkar stigið þitt í flokknum sem þú æfir og heildarstigið þitt efst á skjánum." },
    thyngd: { nm: "Þyngd",
      text: "Þyngdin segir til um hversu erfiðar spurningarnar í flokknum eru. Hún hækkar þegar vel gengur og lækkar þegar illa gengur." },
    /* The header counts WEEKS in a row ("Vikur í röð": weeks in which the
       pupil practised on as many days as their weekly goal says), not days. */
    dagsmarkmid: { nm: "Dagsmarkmið og vikur í röð",
      text: "Dagsmarkmiðið er fjöldi svara sem þú stefnir að á dag. Forritið telur líka hve margar vikur í röð þú hefur æft nógu marga daga til að ná vikumarkmiðinu þínu." },
    merki: { nm: "Merki",
      text: "Merki færðu fyrir það sem þú afrekar. Þau eru öll undir Merki og framvinda." },
    annad_taekifaeri: { nm: "Annað tækifæri",
      text: "Ef svarið er ekki alveg rétt færðu stundum að reyna aftur. Rétt svar í annarri tilraun gefur hálft XP." },
    upprifjun: { nm: "Upprifjun",
      text: "Það sem þú svarar rangt kemur aftur eftir nokkra daga, svo að þú fáir að æfa það betur." },
    villurnar_minar: { nm: "Villurnar mínar",
      text: "Forritið tekur eftir villum sem koma oft fyrir hjá þér. Í Villunum mínum æfir þú einmitt þær." },
    thrjar_i_rod: { nm: "Þrjár í röð",
      text: "Þegar sama villan kemur aftur býðst þér að svara þremur spurningum í röð um hana. Þú ræður hvort þú þiggir það." },
    lota_dagsins: { nm: "Lota dagsins",
      text: "Í Lotu dagsins eru spurningar valdar fyrir þig á hverjum degi: upprifjun, það sem þarf að æfa betur og, eftir Námsleiðina, eitthvað nýtt." },
    blandad: { nm: "Blandað",
      text: "Ef þú velur Blandað koma spurningar úr öllum flokkunum sem þú hefur opnað." },
    lotuval: { nm: "Að velja lotu",
      text: "Á síðunni Æfa má velja flokk og hve margar spurningar eru í lotunni." },
    endalaus_lota: { nm: "Endalaus lota",
      text: "Í endalausri lotu halda spurningarnar áfram þangað til þú hættir. Veldu ∞ í stað fjölda spurninga." },
    einvigi: { nm: "Einvígi",
      text: "Í einvígi keppir þú við bekkjarfélaga. Þið fáið jafnþungar spurningar og sá vinnur sem svarar fleirum rétt. Fyrst geturðu prófað æfingaeinvígi á móti tölvunni." },
    /* The app's own name for a team duel (ui/duel.js, ui/teamduel.js). */
    lidaeinvigi: { nm: "Bekkjareinvígi",
      text: "Kennarinn getur sett af stað bekkjareinvígi þar sem tvö lið keppa. Öll svör telja fyrir liðið." },
    verkefni: { nm: "Verkefni",
      text: "Kennarinn getur sett hópnum verkefni: spurningar um efni sem kennarinn velur. Þar geta komið tegundir spurninga sem þú hefur ekki kynnst enn, hver með sýnidæmi. Verkefnin eru efst á síðunni Æfa." },
    lifandi_umferd: { nm: "Lifandi umferð",
      text: "Kennarinn getur sett af stað lifandi umferð þar sem allur hópurinn svarar sömu spurningunum á sama tíma." },
    ritun_vikunnar: { nm: "Ritun vikunnar",
      text: "Í Ritun vikunnar skrifar þú nokkrar setningar og færð yfirlestur á þær." },
    stigatafla: { nm: "Stigatafla",
      text: "Á stigatöflunni í Skólastofunni sérðu hvernig þeim gengur sem hafa valið að vera með á töflunni." },
    hopmarkmid: { nm: "Markmið hópsins",
      text: "Kennarinn getur sett hópnum markmið fyrir vikuna sem þið vinnið að saman. Þegar því er náð fá allir í hópnum merki." },
    ordin_min: { nm: "Orðin mín",
      text: "Orðin mín eru orð sem þú ert að læra sérstaklega vel. Þau koma oftar fyrir í spurningunum þangað til þú kannt þau." },
    ordakort: { nm: "Orðakort",
      text: "Á Orðakorti kynnist þú nýju orði skref fyrir skref áður en það bætist við Orðin mín." },
    bjorgun: { nm: "Björgunaræfing",
      text: "Björgunaræfing er nokkrar spurningar um eitt orð sem hefur reynst þér erfitt." },
    erfid_ord: { nm: "Erfið orð",
      text: "Ef sama orðið reynist þér erfitt aftur og aftur býðst þér að æfa það sérstaklega." },
  }),
});
