/* The guided first run: a welcome, a placement round, and
   a pointer at each tab. The rules — which questions the
   round asks, how its level moves, what it writes and which year it suggests,
   and the record that says the first run is over — are in core/placement.js;
   this file draws, and drives the app through it.

   What a new pupil meets, in order:

     1. A welcome on a small blackboard, with one question: which year are
        you in? The answer sets the year preset (core/policy.js). "Ég veit
        það ekki" is an answer too; the round then suggests one.
     2. The placement round: twelve to fifteen ordinary questions on the
        ordinary board, run as a session (control/session.js `startRun` with
        `opts.placement`), so everything a session has is there and behaves
        as it always will — the slim line, the worked example on a type's
        first card, the explanation under a wrong answer. Two things are
        different: this file says what each question is (`pick`), and a
        wrong answer is not offered a second try or "Þrjár í röð" — the
        round is only finding a place to begin.
     3. What it found, and the year it suggests.
     4. One pointer per tab, in the order of the tabs (#148), each drawn
        round the tab itself with its part of the app open behind it:
        Færnikort, Æfa, Lesefni, Merki og framvinda, Skólastofan (only for
        a pupil with a class) and Stillingar. Then one more, at the slim
        line of a session — for which the pupil's first Lota dagsins is
        started.
     5. That Lota dagsins, played to its summary (#151). Its first question
        has a pointer at each of its parts that it has — the worked example,
        the 📖 link, Vísbending, 🚩 — each put away with one tap; then the
        pupil answers, and one more pointer is at the explanation under the
        verdict. The rest of the session is the pupil's own, and the first
        run ends with it (`runOver`).

     6. After the summary of the first Lota dagsins that is finished — that
        one, or, for a pupil who left it, the first one finished later on
        any device (#152; `S.tour.after`, core/placement.js) — and once its
        badge windows are closed: a pointer at the summary, Færnikort with
        what changed (a rise plays as it always does; the rings that moved
        are marked) and one line saying what and why, Merki og framvinda
        with what was won, and a card: Lota dagsins waits for tomorrow.

     7. Later, on whatever day: one pointer per feature the first time it
        is relevant — Villurnar mínar, Einvígi, Orðakort, Endalaus lota
        (#147) and Ritun vikunnar — see section 7 (#153).

   Every pointer and card has "Sleppa kynningunni", and Escape does the same
   (on a pointer of section 7, Escape puts that one away).
   Done or skipped, it never opens by itself again (`S.tour`; written "done"
   when the pupil starts that Lota dagsins, so a reload in it does not start
   over); skipped on the first question, the session goes on without it.
   Stillingar has "Sýna kynninguna aftur", which shows the pointers and
   offers the round again.

   While any of it is going on no badge window opens (ui/dom.js
   `setBadgeGate`): the badges are kept and shown when it ends — in the
   summary of the session the tour ends in, if it ends in one.

   Accessibility: each screen is a dialog with a label and a description,
   the page behind it is inert, Tab stays inside it, the primary button has
   the focus, and nothing moves for a pupil who asked for no motion (the
   stylesheet's reduced-motion rule; nothing here scrolls smoothly). */

import { $, esc, setBadgeGate, queueBadges, openSheet, hideTip, whenBadgesDone } from "./dom.js";
import { SKILLS, SKILL_IDS } from "../core/skills.js";
import { CATALOGUE } from "../core/catalogue.js";
import { effectivePolicy, fullPolicy, chosenPolicy, todayKey } from "../core/state.js";
import { introGate, startIntro, PLACEMENT_REACH, moduleDue, noteModule, skillName } from "../core/intro.js";
import { PRESETS, applyPreset, presetOf, policyProblem, narrowPolicy } from "../core/policy.js";
import { visitLevels, MIN, MAX } from "../core/difficulty.js";
import { TASKS, nextTask, makeView, applyEffects } from "../tasks/index.js";
import { badgeWindows } from "../core/rarity.js";
import { mapOf } from "../core/skillmap.js";
import { overallLevel, overallRank } from "../core/progress.js";
import { renderSettings } from "./panels.js";
import { PATH } from "./session.js";
import { ENDLESS, endlessOpen, TOPIC } from "../core/run.js";
import {
  placementTypes, startPlacement, placementQuestion, placementAnswer, placementDrop,
  placementResult, applyPlacement, suggestYear, shouldOfferTour, noteTour,
  TOUR_STEPS, QUESTION_STEPS, MIN_ANSWERS, shownBand, AFTER_STEPS, afterDue, noteAfterShown,
  POINTERS, pointerDue, notePointer, notePointersSkipped,
} from "../core/placement.js";

/* The builders' random source, as in control/rng.js: looked up at each call, so the
   browser test's fixed seed takes. */
const rng = () => Math.random();

/** The topic id of the placement run. Not a skill and not one of the
    picker's topics: it is never saved as a session (control/session.js `endRun`). */
export const PLACEMENT_TOPIC = "byrjun";
const PLACEMENT_LABEL = "🧭 Byrjunarstaður";

/* ---------- the words --------------------------------------------------------

   Everything a pupil reads in the first run is here, in one place, so that a
   native reader can check it in one sitting. The line under the welcome
   declines "þú" the way the page's tagline declines "skóli" (hér er skóli,
   um skóla, frá skóla, til skóla); the four forms are BÍN's (data/lexicon.json:
   þú · þig · þér · þín). */
export const TEXT = {
  skip: "Sleppa kynningunni",
  welcome: {
    title: "Velkomin í Fallaskóla!",
    chant: ["Hér ert", "þú", "um", "þig", "frá", "þér", "til", "þín"],
    body: "Hér æfir þú íslenska málfræði á þínum hraða. Fyrst finnum við réttan byrjunarstað fyrir þig. Svo leiðir Námsleiðin þig í gegnum forritið, eina stofu í einu, á næstu tuttugu lotum.",
    ask: "Í hvaða bekk ertu?",
    unknown: "Ég veit það ekki",
  },
  intro: {
    title: "Finnum réttan byrjunarstað",
    lead: (n) => `Nú koma ${n} stuttar spurningar úr ýmsum áttum.`,
    body: "Þetta er ekki próf og þú færð enga einkunn. Þetta er bara til að finna réttan byrjunarstað.",
    how: "Spurningarnar verða þyngri þegar þú svarar rétt og léttari þegar þú svarar rangt. Það er því alveg eðlilegt að kunna ekki allt. Ef þú veist ekki svarið skaltu bara giska og halda áfram.",
    go: "Byrja →",
    pass: "Sleppa spurningunum",
    back: "← Til baka",
  },
  quit: {
    title: "Sleppa spurningunum?",
    enough: (k, n) => `Þú hefur svarað ${k} af ${n} spurningum. Það dugar til að finna byrjunarstað.`,
    few: (k, n) => `Þú hefur svarað ${k} af ${n} spurningum. Það er of lítið til að finna byrjunarstað, svo þú byrjar á þyngd 1 í öllu efni.`,
    /* A replay: the pupil has levels already, and they stay. */
    fewKept: (k, n) => `Þú hefur svarað ${k} af ${n} spurningum. Það er of lítið til að finna byrjunarstað, svo þyngdin verður eins og hún var.`,
    stay: "Halda áfram",
    go: "Sleppa spurningunum",
  },
  last: "Sjá byrjunarstaðinn →",
  result: {
    title: "Byrjunarstaðurinn er fundinn",
    body: "Takk fyrir svörin! Svona byrjar þú í hverju efni. Þyngdin fylgir þér svo: hún hækkar þegar vel gengur og lækkar þegar eitthvað reynist erfitt.",
    noneTitle: "Þá byrjum við á byrjuninni",
    none: "Þú byrjar á þyngd 1 í öllu efni. Þyngdin hækkar svo af sjálfu sér þegar vel gengur.",
    keptTitle: "Þyngdin er óbreytt",
    kept: "Svörin voru of fá til að finna byrjunarstað, svo þyngdin í hverju efni er eins og hún var.",
    level: (nm, band, top) => `${nm}: þyngd ${band} af ${top}`,
    capLeft: "Efni",
    cap: (top) => `þyngd, 1–${top}`,
    listLabel: "Þyngd í hverju efni",
    suggest: (y) => `Miðað við svörin mælum við með <b>efni ${y}. bekkjar</b>. Þú ræður, og getur alltaf breytt þessu undir Stillingar.`,
    choose: "Hvaða efni viltu byrja á? Þú getur alltaf breytt þessu undir Stillingar.",
    higher: (y) => `Þér gekk mjög vel! Ef þú vilt geturðu bætt við <b>efni ${y}. bekkjar</b>. Þú getur alltaf breytt þessu undir Stillingar.`,
    same: (y) => `Þú æfir <b>efni ${y}. bekkjar</b>. Því má alltaf breyta undir Stillingar.`,
    tag: "mælt með",
    go: "Skoða forritið →",
  },
  replay: {
    title: "Kynning á Fallaskóla",
    body: "Viltu skoða það helsta aftur? Þú getur líka svarað byrjunarspurningunum aftur. Þá er þyngdin í hverju efni stillt upp á nýtt.",
    go: "Skoða forritið →",
    again: "Finna byrjunarstaðinn aftur",
    close: "Loka",
  },
  /* One per tab, in the order of the tabs (core/placement.js TOUR_STEPS),
     each titled with the tab's own name; then the line of a session. */
  steps: {
    /* Kynning 1 (Námsleiðin, core/intro.js). */
    path: {
      title: "🧭 Námsleiðin",
      body: "Næstu tuttugu lotur kynna þig fyrir Fallaskóla. Í hverri lotu bætast við ein eða tvær nýjar tegundir spurninga og stofurnar opnast ein af annarri, fyrst nafnorð. Línan sýnir hvar þú ert. Lota dagsins, einvígi og orðin bætast við á leiðinni.",
    },
    map: {
      title: "Færnikort",
      body: "Hér eru allar stofurnar. Þær gráu opnast síðar á námsleiðinni. Í opinni stofu er hver hringur eitt efnisatriði sem fyllist eftir því sem þú nærð betra valdi á því. Smelltu á hring til að æfa einmitt það.",
    },
    practice: {
      title: "Æfa",
      body: "Hér byrjar þú á hverjum degi. Í Lotu dagsins eru tíu spurningar valdar fyrir þig: upprifjun, það sem þarf að æfa betur og eitthvað nýtt. Neðar á síðunni geturðu líka valið eitt efni til að æfa.",
    },
    lessons: {
      title: "Lesefni",
      body: "Hér eru reglurnar útskýrðar með dæmum. Á hverri síðu er hnappurinn „Æfa þetta“ sem byrjar stutta lotu um efni síðunnar.",
    },
    progress: {
      title: "Merki og framvinda",
      body: "Hér sérðu merkin sem þú hefur unnið þér inn og hvernig þér gengur. Í Orðasafni eru orðin sem þú hefur æft.",
    },
    class: {
      title: "Skólastofan",
      body: "Hér er hópurinn þinn: markmið vikunnar, stigataflan og einvígi. Enginn í hópnum sér þig á töflunni nema þú veljir það.",
    },
    settings: {
      title: "Stillingar",
      body: "Hér velur þú bekkinn þinn og hvaða efni er kveikt á. Neðar á síðunni er hnappurinn „Sýna kynninguna aftur“ ef þú vilt sjá þetta allt aftur.",
    },
    line: {
      title: "Í lotu",
      body: "Í lotu fær spurningin allan skjáinn. Línan efst sýnir hvar þú ert í lotunni, og með × lengst til hægri má hætta. Lota 1 af 20 er tilbúin: tíu spurningar um nafnorð. Við skoðum fyrstu spurninguna saman.",
    },
    /* #151: on the first question of that Lota dagsins (core/placement.js
       QUESTION_STEPS), each named as the question names it. */
    example: {
      title: "Sýnidæmi",
      body: "Þegar þú rekst á nýja tegund spurningar kemur fyrst dæmi sem sýnir hvernig hún er leyst. Lestu það og svaraðu svo spurningunni fyrir neðan.",
    },
    lesson: {
      title: "📖 Lesefni",
      body: "Þessi hnappur opnar síðuna í Lesefni sem útskýrir regluna á bak við spurninguna. Lotan bíður á meðan þú lest.",
    },
    hint: {
      title: "Vísbending",
      body: "Ef þú stendur á gati geturðu beðið um vísbendingu. Þá fær svarið helmingi minna, en vísbendingin telst ekki sem villa.",
    },
    flag: {
      title: "🚩 Tilkynna villu",
      body: "Ef eitthvað er rangt í spurningunni eða setningin hljómar undarlega geturðu látið vita með fánanum. Þá getum við lagað það.",
    },
    explain: {
      title: "Skýringin",
      body: "Hér sérðu hvort svarið var rétt og af hverju. Lestu skýringuna, líka þegar þú svarar rétt. Svo heldur þú áfram, spurningu fyrir spurningu, þar til samantekt lotunnar birtist.",
    },
    /* #152: after the summary of the first finished Lota dagsins
       (core/placement.js AFTER_STEPS). "changed" says what moved on
       Færnikort, and why, in one line; "won" what the session earned. */
    summary: {
      title: "Fyrsta lotan er búin",
      body: "Hér er samantekt lotunnar: það sem gekk vel, eitt atriði til að muna og hvað er gott að æfa næst. Nú skoðum við hvað breyttist eftir lotuna.",
    },
    changed: {
      title: "Færnikort",
      room: (nm) => `${nm} er nú opin stofa á Færnikortinu. Þar getur þú smellt á hring til að æfa einstök atriði. Næsta stofa opnast eftir nokkrar lotur.`,
      rise: (nm, from, to) => `Þyngdin í flokknum ${nm} hækkaði úr ${from} í ${to} af því að þú svaraðir vel. Hringirnir þar mæla nú svörin á nýju þyngdinni.`,
      rises: (n, nm, from, to) => `Þyngdin hækkaði í ${n} flokkum af því að þú svaraðir vel, til dæmis í flokknum ${nm} úr ${from} í ${to}. Hringirnir þar mæla nú svörin á nýju þyngdinni.`,
      moved: "Hringirnir sem breyttust í lotunni eru merktir með gulu. Hver hringur sýnir hve gott vald þú hefur á efninu, eftir svörunum þínum.",
      practised: "Hringirnir sem lotan æfði eru merktir með gulu. Hringur fyllist eftir því sem svörunum um efnið fjölgar, svo það tekur nokkrar lotur að fylla hann.",
      none: "Í þessari lotu hækkaði engin þyngd og enginn hringur breyttist. Það er eðlilegt: hringur breytist ekki fyrr en nógu mörg svör eru komin um efnið, og það gerist á næstu dögum.",
    },
    won: {
      title: "Merki og framvinda",
      body: ({ xp, badges, level, rank, more = [] }) => `Í lotunni fékkstu ${xp} XP${badges ? ` og ${badges === 1 ? "eitt merki" : badges + " merki"}` : ""}. ` +
        `Þú ert á stigi ${level} og titillinn þinn er ${rank}.` + more.map((x) => " " + x).join(""),
    },
    tomorrow: {
      title: "Lota 2 af 20 bíður þín",
      body: "Námsleiðin heldur áfram þegar þér hentar, núna eða á morgun. Línan efst á síðunni Æfa sýnir hvar þú ert og hvað kemur næst.",
      pick: "Lota 2 →",
    },
    /* Námsleiðin: when Lota dagsins opens (core/intro.js FEATURES.today). */
    today: {
      title: "☀️ Lota dagsins",
      body: "Nú hefur þú kynnst nafnorðum, lýsingarorðum og sagnorðum. Lota dagsins velur tíu spurningar fyrir þig á hverjum degi úr því sem er opið: upprifjun, það sem þarf að æfa betur og eitthvað nýtt. Námsleiðin heldur áfram fyrir ofan hana.",
    },
    /* #153: one pointer per feature, the first time it is relevant
       (core/placement.js POINTERS; POINTER_TEXTS below). */
    mine: {
      title: "🎯 Villurnar mínar",
      body: "Forritið hefur fundið villumynstur hjá þér, villu sem kemur aftur og aftur. Hér getur þú æft einmitt það sem fer úrskeiðis. Spurningar um það koma líka oftar þangað til það lagast.",
    },
    duel: {
      title: "⚔️ Einvígi",
      body: "Nú getur þú skorað á einhvern í hópnum þínum. Þið fáið jafnmargar spurningar um sama efnið, jafnþungar en ekki þær sömu, og það ykkar sem hefur fleiri rétt svör vinnur einvígið.",
    },
    words: {
      title: "Orðakort",
      body: "Áður en lotan byrjar kynnist þú nýju orði á Orðakorti, skref fyrir skref. Orðin sem þú ert að læra eru svo undir Merki og framvinda, í Orðasafni: Orðin mín.",
    },
    /* #147: when ∞ first becomes selectable in the picker. */
    endless: {
      title: "♾️ Endalaus lota",
      body: `Endalaus lota er opin frá stigi ${ENDLESS.level}: veldu ∞ í stað fjölda spurninga. Þá halda spurningarnar áfram eins lengi og þú vilt. Þú hættir með × og svörin teljast eins og í hverri annarri lotu.`,
    },
    writing: {
      title: "✍️ Ritun vikunnar",
      body: "Kennarinn þinn hefur kveikt á yfirlestri. Einu sinni í viku skrifar þú þrjár setningar og getur látið lesa þær yfir. Athugasemdirnar koma ein í einu og þú lagar textann upp á eigin spýtur.",
    },
    /* Námsleiðin: a room's first session begins (`beforePath`). */
    room: {
      title: (nm) => `Ný stofa: ${nm}`,
      body: (ds) => `Í þessari lotu kynnist þú nýrri stofu: ${ds}. Fyrstu spurningarnar eru af nýrri tegund og á undan þeim kemur dæmi sem sýnir hvernig þær eru leystar.`,
    },
  },
  /* Námsleiðin's modules (core/intro.js MODULES; MODULE_STEPS below):
     Kynning 2 after the tenth path session, Kynning 3 after the last. */
  mod: {
    k2intro: {
      title: "Kynning 2: meira af Fallaskóla",
      body: "Námsleiðin er hálfnuð! Þú hefur lokið tíu lotum. Í dag opnast fleiri hlutar forritsins og við skoðum þá saman.",
    },
    k2progress: {
      title: "Merki og framvinda",
      body: (k) => `Hér eru merkin sem þú hefur unnið þér inn á námsleiðinni${k ? `, ${k} talsins` : ""}. Héðan í frá birtist hvert nýtt merki um leið og þú vinnur það. Hér sérðu líka stigið þitt og hvernig þér gengur.`,
    },
    k2lessons: {
      title: "Lesefni",
      body: "Hér eru reglurnar útskýrðar með dæmum. Á hverri síðu er hnappurinn „Æfa þetta“ sem byrjar stutta lotu um efni síðunnar, þegar stofan hennar er opin.",
    },
    k2sizes: {
      title: "Lengri lotur",
      body: "Þegar þú velur efni sjálf eða sjálfur geturðu nú líka valið lotur með 15 eða 20 spurningum.",
    },
    k2class: {
      title: "Skólastofan og einvígi",
      body: "Hér er hópurinn þinn: markmið vikunnar og stigataflan. Nú geturðu líka skorað á einhvern í hópnum í einvígi. Enginn í hópnum sér þig á töflunni nema þú veljir það.",
    },
    k2end: {
      title: "Áfram á námsleiðinni",
      body: "Næst opnast fleiri stofur: lesskilningur, stafsetning, orðaforði og fleira. Eftir síðustu lotuna á námsleiðinni kynnum við orðin þín.",
    },
    k3intro: {
      title: "Kynning 3: orðin þín",
      body: "Námsleiðinni er nærri lokið. Nú opnast síðasti hluti Fallaskóla: orðin. Forritið fylgist með hverju orði sem þú hittir og hjálpar þér að læra ný orð af orðalista, eitt í einu.",
    },
    k3words: {
      title: "Orðin mín og Orðakort",
      body: "Sex orð í einu eru orðin þín. Áður en lota byrjar kynnist þú stundum nýju orði á Orðakorti, skref fyrir skref: hvað það merkir, setning með því og skyld orð. Orðin koma svo oftar í spurningunum þar til þú kannt þau. Þau eru undir Merki og framvinda, í Orðasafni.",
    },
    k3rescue: {
      title: "Björgun og upprifjun",
      body: "Ef orð reynist þér erfitt býðst þér stundum að bjarga því: stutt æfing á þessu eina orði. Orð sem þú hefur lært koma aftur í upprifjun eftir einn, þrjá, sjö og 21 dag, svo þau gleymist ekki.",
    },
    k3endless: {
      title: "♾️ Endalaus lota",
      body: (open) => open
        ? "Nú geturðu valið ∞ í stað fjölda spurninga. Þá halda spurningarnar áfram eins lengi og þú vilt og þú hættir með ×."
        : `Þegar þú nærð stigi ${ENDLESS.level} geturðu valið ∞ í stað fjölda spurninga. Þá halda spurningarnar áfram eins lengi og þú vilt.`,
    },
    k3end: {
      title: "Námsleiðinni er lokið 🎓",
      body: "Til hamingju! Nú er allt það helsta í Fallaskóla opið. Síðustu tegundir spurninga bætast við smám saman, tvær í hverri lotu. Lota dagsins er góður staður til að byrja hvern dag.",
    },
    k2eyebrow: "Kynning 2",
    k3eyebrow: "Kynning 3",
  },
  pointerEyebrow: "Ábending",
  ok: "Allt í lagi",
  afterEyebrow: "Eftir fyrstu lotuna",
  eyebrow: "Kynning",
  firstQuestion: "Fyrsta spurningin",
  toAnswer: "Svara spurningunni →",
  onward: "Halda áfram →",
  of: (i, n) => `${i} af ${n}`,
  next: "Áfram →",
  back: "Til baka",
  start: "Byrja að æfa →",
  later: "Ekki núna",
  finish: "Ljúka kynningunni",
  skipped: "Kynningunni var sleppt. Þú finnur hana aftur undir Stillingar: „Sýna kynninguna aftur“.",
  busy: "Ljúktu fyrst lotunni sem er í gangi.",
};

/** What else the step at Merki og framvinda says, after the level (#152):
    functions `(level) => string | null`, each a sentence of its own: what
    opens at a level the pupil has not reached. */
export const WON_MORE = [
  /* #147: Endalaus lota (core/run.js ENDLESS), below its level. */
  (level) => (level < ENDLESS.level
    ? `Endalaus lota, þar sem spurningarnar halda áfram þangað til þú hættir, opnast á stigi ${ENDLESS.level}.`
    : null),
];

/** The pointers after the intro (#153): one text each, in TEXT.steps. */
export const POINTER_TEXTS = POINTERS.slice();

/* ---------- where each pointer points -------------------------------------------

   `enter` brings the part of the app onto the screen; `target` is the real
   element the ring is drawn round. A step whose element is not there (no
   Lota dagsins because nothing is switched on) is passed over. `when`, if
   given, says whether the step belongs in this pupil's tour at all; a step
   left out is not counted in "2 af 6". */
const tabButton = (view) => document.querySelector(`nav.tabs button[data-view="${view}"]`);

/** A tab's pointer: its view opened behind the shade, the ring round the tab. */
const tabStep = (app, view, more = {}) => ({
  enter() { app.openView(view); },
  target: () => tabButton(view),
  ...more,
});

/** A pupil with a class: an account on a server, which is always in a group
    (server/server.mjs). Without a server Skólastofan has nobody in it. */
const hasClass = (app) => !!(app.server && app.profile);

function stepsFor(app, T) {
  /* Námsleiðin (core/intro.js): a pupil on the path is shown the path; one
     off it (a replay) the tabs, as before the path existed. */
  const onPath = () => !!(app.pathNow && app.pathNow().onPath);
  const offPath = () => !onPath();
  return {
    /* Kynning 1: Námsleiðin's status bar on Æfa (core/intro.js). */
    path: {
      enter() {
        if (!app.run && app.runDone) { app.runDone = null; app.next(); }
        app.openView("practice");
      },
      /* The bar's marks: the box round them is small enough to leave the
         board room in a low window. */
      target: () => document.querySelector("#task .pathbar .pathsegs"),
      when: onPath,
    },
    map: tabStep(app, "map"),
    practice: tabStep(app, "practice", {
      when: offPath,
      enter() {
        /* The picker, not the summary of a session finished before a replay. */
        if (!app.run && app.runDone) { app.runDone = null; app.next(); }
        app.openView("practice");
      },
    }),
    lessons: tabStep(app, "lessons", { when: offPath }),
    progress: tabStep(app, "progress", { when: offPath }),
    class: tabStep(app, "class", { when: () => offPath() && hasClass(app) }),
    settings: tabStep(app, "settings"),
    line: {
      /* The pupil's first Lota dagsins, started so that there is a line to
         point at. If the pupil says "not now" it is taken away again, and so
         is the note that its first question's worked example was shown. */
      enter() {
        app.openView("practice");
        if (app.run) return;
        T.seen0 = JSON.stringify(app.S.seenTypes || {});
        /* Námsleiðin's next session, "Lota 1 af 20" (core/intro.js); off
           the path, a Lota dagsins. */
        if (onPath()) app.startPath();
        else {
          const plan = app.todayPlan ? app.todayPlan() : null;
          if (!plan || !plan.n) return;
          app.startRun(TOPIC.TODAY, plan.n);
        }
        T.demo = !!app.run;
      },
      leave(keep) {
        if (!T.demo) return;
        T.demo = false;
        if (keep || !app.run || app.run.i > 0) return;
        app.endRun(true);
        if (T.seen0) { app.S.seenTypes = JSON.parse(T.seen0); app.save(); }
      },
      target: () => document.querySelector("#runbar .runline"),
    },
  };
}

/* The parts of the first question that #151's pointers point at. Before
   the answer: the worked example (only on a type's first card), the 📖 link
   in the line over the question (only where a Lesefni page teaches it),
   Vísbending (only on the types that have one) and 🚩. After it: the
   verdict with its explanation. */
const QUESTION_TARGETS = {
  example: () => document.querySelector("#task .card .workedex"),
  lesson: () => document.querySelector("#task .eyebrow .lessonlink"),
  hint: () => document.querySelector("#task #hint:not([disabled])"),
  flag: () => document.querySelector("#task .eyebrow .reportflag"),
  explain: () => document.querySelector("#verdict .verdict"),
};

/* The phases of the first run that are spent inside its Lota dagsins:
   pointers on the first question ("question", "explain"), the pupil
   answering it ("answering", "ended"), and the rest of the session
   ("playing"). The intro is over when the session is (`runOver`). */
const IN_SESSION = ["question", "answering", "ended", "explain", "playing"];

/* #152: the phases after the first finished Lota dagsins — waiting for its
   badge windows to close, then its pointers and its last card. */
const AFTER = ["waiting", "after"];

/* ---------- small pieces ---------------------------------------------------------- */

const visible = (el) => {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/* A chalk line under a heading, drawn by hand rather than ruled. */
const UNDERLINE = `<svg class="tourline" viewBox="0 0 220 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <path d="M3 6 C 40 2, 78 9, 118 5 S 190 3, 217 6" /></svg>`;

const TRAY = `<div class="tray" aria-hidden="true"><i class="chalk"></i><i class="chalk y"></i><i class="sponge"></i></div>`;

/** The highest year the administrator's ceiling stands for, or null. */
const capYearOf = (S) => (S.allowed ? presetOf(S.allowed) : null);

/* ---------- the tour ---------------------------------------------------------------- */

export function createTour(app) {
  /* `phase`: null (nothing showing), "card" (welcome, intro, result,
     replay), "placing" (the round is on the board; nothing of the tour is on
     the screen), "steps", or one of IN_SESSION: the first Lota dagsins. */
  const fresh = () => ({
    phase: null, replay: false, year: null, yearSaid: false, step: 0, steps: [],
    result: null, levels0: null, held: [], demo: false, seen0: null,
    /* #151: the first Lota dagsins the tour ends in (its topic and start),
       its first question, and the pointers that question has. */
    run: null, q: null, qsteps: [], qi: 0,
    /* `applied`: the year whose preset this run has set, or null;
       `pendingYear`: the year pressed on the result card, set on the way out. */
    applied: null, pendingYear: null,
    /* #152: what the steps after the first Lota dagsins say (`whatChanged`),
       and which of them is on the screen. */
    after: null, ai: 0,
    /* #153: the pointer on the screen: its id, the view to go back to, and
       what waits for it (the Orðakort and the session after it). */
    pointer: null,
    /* Námsleiðin: the module on the screen (Kynning 2 or 3), its steps and where. */
    module: null,
    root: null, cleanup: null,
  });
  let T = fresh();
  let STEPS = stepsFor(app, T);
  /* #152: the mastery of every ring when a Lota dagsins that the steps
     after it are owed for began, to say afterwards which rings moved. Kept
     apart from `T`: the intro is over (`runOver`) before they are shown. */
  let before = null;

  /* ---- the overlay: one root, drawn over everything, the page inert ---- */

  function mount(html, cls) {
    unmount();
    hideTip();
    const root = document.createElement("div");
    root.className = "tour " + cls;
    root.id = "tour";
    root.innerHTML = html;
    document.body.appendChild(root);
    const wrap = document.querySelector(".wrap");
    if (wrap) { wrap.inert = true; wrap.setAttribute("aria-hidden", "true"); }
    const key = (e) => {
      /* A sheet of the app's own on top (there is none while a card is up,
         but be sure): it has the keyboard. */
      if (document.querySelector(".scrim")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        /* #153: Escape puts one pointer away; "Sleppa kynningunni" all of them. */
        if (T.phase === "pointer") closePointer(); else end("skipped");
        return;
      }
      if (e.key !== "Tab") return;
      const stops = [...root.querySelectorAll("button:not([disabled])")].filter(visible);
      if (!stops.length) return;
      const at = stops.indexOf(document.activeElement);
      const to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at === stops.length - 1 ? 0 : at + 1);
      e.preventDefault();
      stops[to].focus();
    };
    document.addEventListener("keydown", key, true);
    T.root = root;
    T.cleanup = () => {
      document.removeEventListener("keydown", key, true);
      if (wrap) { wrap.inert = false; wrap.removeAttribute("aria-hidden"); }
    };
    root.querySelectorAll("[data-skip]").forEach((b) => { b.onclick = () => end("skipped"); });
    return root;
  }

  function unmount() {
    if (T.cleanup) T.cleanup();
    if (T.root) T.root.remove();
    T.root = null; T.cleanup = null;
  }

  /** A card: a small blackboard in the middle of the screen. */
  function card({ title, body, extra = "", actions, skip = true, wide = false }) {
    const root = mount(`<div class="tourscrim">
      <div class="tourcard blackboard${wide ? " wide" : ""}" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="tour-h" aria-describedby="tour-d">
        <h2 id="tour-h">${esc(title)}</h2>${UNDERLINE}
        <div id="tour-d" class="tourtext">${body}</div>
        ${extra}
        ${actions ? `<div class="touractions">${actions}</div>` : ""}
        ${skip ? `<button type="button" class="tourskip" data-skip>${esc(TEXT.skip)}</button>` : ""}
        ${TRAY}
      </div></div>`, "tourcards");
    T.phase = "card";
    return root;
  }

  const focusFirst = (root, sel = "button.go") => {
    const b = root.querySelector(sel) || root.querySelector("button");
    if (b) b.focus();
  };

  /* ---- 1. the welcome, and the year ---- */

  function yearButtons({ pressed = null, tag = null } = {}) {
    const cap = capYearOf(app.S);
    return PRESETS.map((p) => {
      const over = cap != null && p.year > cap;
      return `<button type="button" class="touryear" data-year="${p.year}" aria-pressed="${p.year === pressed}"
        ${over ? "disabled" : ""} aria-label="${esc(p.nm)}${p.year === tag ? esc(", " + TEXT.result.tag) : ""}">
        ${p.year}.<small>bekkur</small>${p.year === tag ? `<em>${esc(TEXT.result.tag)}</em>` : ""}</button>`;
    }).join("");
  }

  function showWelcome() {
    const W = TEXT.welcome;
    const c = W.chant;
    const chant = `<p class="tourchant" aria-hidden="true">${esc(c[0])} <b>${esc(c[1])}</b>, ${esc(c[2])} <b>${esc(c[3])}</b>, ${
      esc(c[4])} <b>${esc(c[5])}</b>, ${esc(c[6])} <b>${esc(c[7])}</b>.</p>`;
    const root = card({
      title: W.title,
      body: `${chant}<p>${esc(W.body)}</p>`,
      extra: `<h3 class="tourask" id="tour-ask">${esc(W.ask)}</h3>
        <div class="touryears" role="group" aria-labelledby="tour-ask">
          ${yearButtons()}
          <button type="button" class="touryear wide" data-year="">${esc(W.unknown)}</button>
        </div>`,
    });
    root.querySelectorAll(".touryear").forEach((b) => {
      b.onclick = () => {
        const y = Number(b.dataset.year) || null;
        T.year = y; T.yearSaid = !!y;
        if (y && setYear(y)) T.applied = y;
        showIntro();
      };
    });
    /* The card itself, not the first year: a ring round "8." would read as
       an answer already given. A screen reader says the heading and the
       text; Tab goes to the years. */
    root.querySelector(".tourcard").focus();
  }

  /** Set the pupil's own switches to a year (core/policy.js applyPreset), on
      the same objects the editor under Stillingar edits. Put back if the
      administrator's ceiling leaves nothing of it. */
  function setYear(year) {
    const S = app.S;
    S.policy ||= { skills: {}, types: {}, levels: {}, attrs: {}, safeVocab: null };
    const view = { skills: S.enabled, types: (S.policy.types ||= {}), levels: (S.policy.levels ||= {}) };
    const before = JSON.stringify(view);
    if (!applyPreset(view, year)) return false;
    if (policyProblem(S.allowed || null, chosenPolicy(S))) {
      const old = JSON.parse(before);
      for (const dim of ["skills", "types", "levels"]) {
        for (const k of Object.keys(view[dim])) delete view[dim][k];
        Object.assign(view[dim], old[dim]);
      }
      return false;
    }
    app.reloadPolicy();
    app.refreshRanges();
    renderSettings(app);
    /* The picker under the card shows the categories of the year. */
    if (!app.run && !app.cur) app.next();
    app.save();
    return true;
  }

  /* ---- 2. the placement round ---- */

  /** The round as it would be asked now: its state and the types per skill. */
  /* A new pupil's round asks the first rooms the introduction opens —
     nouns, adjectives, verbs (core/intro.js PLACEMENT_REACH) — not one or
     two questions on every category; the others get their level from it. */
  const roundPolicy = () => introGate(fullPolicy(app.S), app.S, { reach: PLACEMENT_REACH });

  function planRound() {
    const P = roundPolicy();
    const types = placementTypes(TASKS, P);
    app.refreshRanges();
    const st = startPlacement({ skills: Object.keys(types), ranges: app.sess.range, year: T.year });
    return { st, types, extra: 0 };
  }

  function showIntro() {
    const I = TEXT.intro;
    const round = planRound();
    /* Nothing can be asked (an administrator who allows only what the round
       leaves out): straight to the pointers. */
    if (!round.st.plan.length) return showSteps(0);
    const root = card({
      title: I.title,
      body: `<p><b>${esc(I.lead(round.st.plan.length))}</b> ${esc(I.body)}</p><p>${esc(I.how)}</p>`,
      actions: `<button type="button" class="go" id="tour-go">${esc(I.go)}</button>
        <button type="button" class="ghost" id="tour-pass">${esc(I.pass)}</button>
        ${T.replay ? "" : `<button type="button" class="ghost" id="tour-back">${esc(I.back)}</button>`}`,
    });
    $("tour-go").onclick = () => startRound(round);
    $("tour-pass").onclick = () => showSteps(0);
    if ($("tour-back")) $("tour-back").onclick = showWelcome;
    focusFirst(root);
  }

  function startRound(round) {
    unmount();
    T.phase = "placing";
    /* What the round's own answers do to the saved levels on the way is put
       back if it ends without placing anything. */
    T.levels0 = JSON.stringify(app.S.difficulty || {});
    app.runDone = null;
    app.startRun(PLACEMENT_TOPIC, round.st.plan.length, null,
      { review: false, placement: round, label: PLACEMENT_LABEL });
    if (!app.run) showSteps(0);
  }

  /** control/session.js `pickTask`: the next question of the round — the skill the plan
      says, at the level the staircase stands at. A slot nothing can be built
      for is dropped, so the round is as long as what can be asked. */
  function pick() {
    const r = app.run, pl = r.placement;
    for (;;) {
      const q = placementQuestion(pl.st);
      if (!q) { r.n = Math.max(r.i, pl.st.plan.length + pl.extra); return null; }
      /* The live level IS the level asked: the card says so, and the answer
         is filed at it (core/mastery.js). The saved level is written when
         the round is over. */
      app.sess.diff[q.skill] = q.level;
      if (app.sess.warm) delete app.sess.warm[q.skill];
      const policy = narrowPolicy(roundPolicy(), { skills: [q.skill], types: pl.types[q.skill] || [] });
      const view = makeView({ S: app.S, sess: app.sess, policy, inRun: true });
      let b = null;
      for (let k = 0; k < 4 && !b; k++) b = nextTask(app.lex, view, rng);
      if (b) {
        applyEffects(app, b.effects);
        /* No second try (core/answer.js `retryAllowed` reads this): the
           first answer is the one the round learns from. */
        b.task.placement = true;
        r.n = pl.st.plan.length + pl.extra;
        return b.task;
      }
      pl.st = placementDrop(pl.st);
    }
  }

  /** app.js `finish`: one answer of the round, once per question. */
  function answered(ok) {
    const r = app.run, pl = r && r.placement;
    if (!pl) return;
    if (typeof ok !== "boolean") pl.extra++;      // not graded: asked, but no step
    pl.st = placementAnswer(pl.st, ok);
    r.n = pl.st.plan.length + pl.extra;
    if (r.i >= r.n) {
      /* After the session controller has written "Sjá samantekt →" on the
         button (control/session.js `runAnswered`). */
      const b = $("check");
      if (b) queueMicrotask(() => queueMicrotask(() => {
        if (/^(Áfram|Sjá samantekt)/.test(b.textContent)) b.textContent = TEXT.last;
      }));
    }
  }

  /** The × of the round's line: leave the questions, not the first run. */
  function quitPlacement() {
    const r = app.run;
    if (!r || !r.placement) return;
    const k = r.placement.st.hist.length;
    const Q = TEXT.quit;
    const sheet = openSheet(Q.title, `
      <p>${esc(k >= MIN_ANSWERS ? Q.enough(k, r.n) : T.replay ? Q.fewKept(k, r.n) : Q.few(k, r.n))}</p>
      <div class="answer"><button type="button" class="go" id="tourquit-no">${esc(Q.stay)}</button>
        <button type="button" class="ghost" id="tourquit-yes">${esc(Q.go)}</button></div>`);
    sheet.el.querySelector("#tourquit-no").onclick = () => sheet.close();
    sheet.el.querySelector("#tourquit-yes").onclick = () => {
      sheet.close();
      if (app.run === r) app.endRun(true);
    };
    sheet.el.querySelector("#tourquit-no").focus();
  }

  /** control/session.js `endRun`: the round is over (finished, left, or out of
      questions). Write what it found, and say so. */
  function placementOver(r) {
    const S = app.S, pl = r.placement;
    /* The session is already gone from the app (`endRun`), so from here the
       first run is on a card again — before anything asks `heal`. A round
       with no first run around it cannot be started from the interface; if
       one ends, its levels are written and nothing more is shown. */
    const mine = T.phase === "placing";
    if (mine) T.phase = "card";
    const P = fullPolicy(S);
    const result = placementResult(pl.st, {
      others: SKILL_IDS.filter((id) => P.skill(id)), ranges: app.sess.range,
    });
    if (result.placed) applyPlacement(S, result, { sess: app.sess });
    else if (T.levels0) {
      S.difficulty = JSON.parse(T.levels0);
      Object.assign(app.sess, visitLevels(S, todayKey()));
    }
    app.refreshRanges();
    /* The badges the answers won wait with the others (see `hold`). */
    const held = app.sess.heldBadges || [];
    app.sess.heldBadges = [];
    hold([...(r.badges || []), ...held]);
    T.result = result;
    if (mine) noteTour(S, T.replay ? (S.tour ? S.tour.st : "done") : "open",
      { day: todayKey(), placed: result.placed ? 1 : null, year: T.replay ? undefined : T.year });
    app.save();
    app.next();                        // the picker, under the card
    if (mine) showResult();
  }

  /* ---- 3. what it found ---- */

  function levelsHTML(result) {
    const P = effectivePolicy(app.S);
    const top = Math.max(MIN, Math.min(MAX, P.maxLevel ?? MAX));
    const rows = SKILLS.filter((s) => result.levels[s.id]).map((s) => {
      const band = shownBand(result.levels[s.id].level, top);   // 4.5 shows as 4 (review S5)
      const ticks = Array.from({ length: top }, (_, k) => `<i class="${k < band ? "on" : ""}"></i>`).join("");
      return `<li><span class="sr-only">${esc(TEXT.result.level(s.nm, band, top))}</span>
        <span class="tln" aria-hidden="true"><i>${s.ico}</i> ${esc(s.nm)}</span>
        <span class="tlm" aria-hidden="true">${ticks}</span>
        <span class="tlv" aria-hidden="true">${band}</span></li>`;
    });
    return `<p class="tourcap" aria-hidden="true"><span>${esc(TEXT.result.capLeft)}</span><span>${esc(TEXT.result.cap(top))}</span></p>
      <ul class="tourlevels" aria-label="${esc(TEXT.result.listLabel)}">${rows.join("")}</ul>`;
  }

  function showResult() {
    const R = TEXT.result, result = T.result;
    const placed = !!(result && result.placed);
    const said = T.yearSaid ? T.year : null;
    const sug = T.replay ? null : suggestYear(result, { chosen: said, cap: capYearOf(app.S) });
    /* The year: nothing to choose when the pupil said one and the round
       agrees; otherwise the years as buttons, the pupil's own (or, with
       none said, the suggested one) pressed. */
    let yearHTML = "", pressed = null;
    if (!T.replay) {
      if (said && (!sug || sug === said)) yearHTML = `<p class="touryearline">${R.same(said)}</p>`;
      else {
        pressed = said || sug || PRESETS[0].year;
        const line = said ? R.higher(sug) : sug ? R.suggest(sug) : esc(R.choose);
        yearHTML = `<p class="touryearline" id="tour-yl">${line}</p>
          <div class="touryears" role="group" aria-labelledby="tour-yl">${yearButtons({ pressed, tag: sug })}</div>`;
      }
    }
    const root = card({
      title: placed ? R.title : T.replay ? R.keptTitle : R.noneTitle,
      body: `<p>${esc(placed ? R.body : T.replay ? R.kept : R.none)}</p>`,
      extra: (placed ? levelsHTML(result) : "") + yearHTML,
      actions: `<button type="button" class="go" id="tour-go">${esc(R.go)}</button>`,
      wide: placed,
    });
    let chosen = pressed;
    root.querySelectorAll(".touryear").forEach((b) => {
      b.onclick = () => {
        chosen = Number(b.dataset.year);
        root.querySelectorAll(".touryear").forEach((x) => x.setAttribute("aria-pressed", x === b));
      };
    });
    /* The year pressed is set when the pupil goes on — and also when they
       skip from here: it is on the screen as chosen. */
    T.pendingYear = () => {
      T.pendingYear = null;
      if (chosen && chosen !== T.applied && setYear(chosen)) { T.applied = chosen; T.year = chosen; }
    };
    $("tour-go").onclick = () => { if (T.pendingYear) T.pendingYear(); showSteps(0); };
    focusFirst(root);
  }

  /* ---- 4. the pointers ---- */

  function showSteps(at) {
    if (T.pendingYear) T.pendingYear();
    T.steps = TOUR_STEPS.filter((id) => !STEPS[id].when || STEPS[id].when());
    go(at, 1);
  }

  /** Show step `at`; if its element is not on the page, the next one in the
      direction of travel. Past the last one the tour is done. */
  function go(at, dir) {
    const leaving = T.phase === "steps" ? STEPS[T.steps[T.step]] : null;
    if (leaving && leaving.leave) leaving.leave(false);
    for (let i = at; i >= 0 && i < T.steps.length; i += dir) {
      const s = STEPS[T.steps[i]];
      s.enter();
      const el = s.target();
      if (visible(el)) { T.step = i; return drawStep(); }
      if (s.leave) s.leave(false);
    }
    if (dir < 0) return go(0, 1);
    end("done");
  }

  function drawStep() {
    const id = T.steps[T.step], s = STEPS[id];
    const last = T.step === T.steps.length - 1, line = id === "line";
    drawPointer({
      id, W: TEXT.steps[id], target: s.target,
      count: TEXT.of(T.step + 1, T.steps.length),
      next: line ? TEXT.start : last ? TEXT.finish : TEXT.next,
      onNext: () => (line ? startQuestion() : last ? end("done", { keep: true }) : go(T.step + 1, 1)),
      onLater: line ? () => end("done") : null,
      onPrev: T.step > 0 ? () => go(T.step - 1, -1) : null,
      skip: !line,
    });
    T.phase = "steps";
  }

  /** One small board on the shade, with a ring round `target()`. */
  function drawPointer({ id, W, target, eyebrow = TEXT.eyebrow, count, next, onNext, onLater = null, onPrev = null, skip = true }) {
    const root = mount(`<div class="tourshade"></div>
      <div class="tourring" aria-hidden="true"></div>
      <div class="tourtip blackboard" role="dialog" aria-modal="true" aria-labelledby="tour-h" aria-describedby="tour-d">
        <p class="toureyebrow"><span>${esc(eyebrow)}</span><b>${esc(count)}</b></p>
        <h2 id="tour-h">${esc(W.title)}</h2>
        <p id="tour-d" class="tourtext">${esc(W.body)}</p>
        <div class="touractions">
          <button type="button" class="go" id="tour-next">${esc(next)}</button>
          ${onLater ? `<button type="button" class="ghost" id="tour-later">${esc(TEXT.later)}</button>` : ""}
          ${onPrev ? `<button type="button" class="ghost" id="tour-prev">${esc(TEXT.back)}</button>` : ""}
        </div>
        ${skip ? `<button type="button" class="tourskip" data-skip>${esc(TEXT.skip)}</button>` : ""}
        <i class="tourarrow" aria-hidden="true"></i>
      </div>`, "tourpoint");
    root.dataset.step = id;
    $("tour-next").onclick = onNext;
    if (onLater) $("tour-later").onclick = onLater;
    if (onPrev) $("tour-prev").onclick = onPrev;

    const ring = root.querySelector(".tourring"), tip = root.querySelector(".tourtip");
    const el = target();
    /* Instantly, not smoothly: the ring is measured in the next frame, and
       nothing should glide for a pupil who asked for no motion. */
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
    /* Where the small board goes: under its element if it fits there, else
       over it, else beside it (a phone on its side is wide and low). If it
       fits nowhere — a small phone, an element in the middle of the window —
       the page is moved once, so the element stands at the top and the
       board has the rest of the window under it. */
    let nudged = false;
    const place = () => {
      const t = target();
      if (!visible(t) || !tip.isConnected) return;
      let r = t.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      const pad = 6, gap = 16;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const fits = (q) => ({
        below: q.bottom + pad + gap + th <= vh - 8,
        above: q.top - pad - gap - th >= 8,
        right: q.right + pad + gap + tw <= vw - 8 && th <= vh - 16,
        left: q.left - pad - gap - tw >= 8 && th <= vh - 16,
      });
      let f = fits(r);
      if (!nudged && !f.below && !f.above && !f.right && !f.left) {
        nudged = true;
        window.scrollBy(0, r.top - pad - 8);
        r = t.getBoundingClientRect();
        f = fits(r);
      }
      const left = Math.max(4, r.left - pad), right = Math.min(vw - 4, r.right + pad);
      const top = Math.max(4, r.top - pad), bottom = Math.min(vh - 4, r.bottom + pad);
      Object.assign(ring.style, { left: left + "px", top: top + "px",
        width: Math.max(0, right - left) + "px", height: Math.max(0, bottom - top) + "px" });
      const side = f.below ? "below" : f.above ? "above" : f.right ? "right" : f.left ? "left" : "";
      const cx = (left + right) / 2, cy = (top + bottom) / 2;
      const clampX = (x) => Math.max(12, Math.min(vw - tw - 12, x));
      const clampY = (y) => Math.max(8, Math.min(vh - th - 8, y));
      const x = side === "right" ? right + gap : side === "left" ? left - gap - tw : clampX(cx - tw / 2);
      const y = side === "below" ? bottom + gap : side === "above" ? top - gap - th
        : side ? clampY(cy - th / 2) : clampY(vh);
      Object.assign(tip.style, { left: x + "px", top: clampY(y) + "px" });
      for (const c of ["below", "above", "right", "left"]) tip.classList.toggle(c, c === side);
      tip.style.setProperty("--ax", Math.max(22, Math.min(tw - 22, cx - x)) + "px");
      tip.style.setProperty("--ay", Math.max(22, Math.min(th - 22, cy - clampY(y))) + "px");
    };
    place();
    requestAnimationFrame(place);
    const onMove = () => place();
    addEventListener("resize", onMove);
    addEventListener("scroll", onMove, true);
    const cleanup = T.cleanup;
    T.cleanup = () => {
      removeEventListener("resize", onMove);
      removeEventListener("scroll", onMove, true);
      if (cleanup) cleanup();
    };
    $("tour-next").focus({ preventScroll: true });
  }

  /* ---- 5. the first question of the first Lota dagsins (#151) ---- */

  /** "Byrja að æfa": the tab tour is done, and the pupil stays in the
      session it started — the intro now goes on inside it, to its summary. */
  function startQuestion() {
    unmount();
    STEPS.line.leave(true);
    if (!app.run || !app.cur) return end("done", { keep: true });
    /* Written now, so a reload in the middle of the session does not offer
       the whole first run again. */
    noteTour(app.S, "done", { day: todayKey(), year: T.replay ? undefined : T.year, after: 1 });
    app.save(true);
    runStarted(app.run);
    T.run = { topic: app.run.topic, startedAt: app.run.startedAt }; T.q = app.cur;
    T.qsteps = QUESTION_STEPS.filter((id) => id !== "explain" && visible(QUESTION_TARGETS[id]()));
    T.phase = "question";
    if (!T.qsteps.length) return toAnswer();
    drawQuestionStep(0);
  }

  function drawQuestionStep(i) {
    /* A part gone from the page since the list was made: passed over. */
    while (i < T.qsteps.length && !visible(QUESTION_TARGETS[T.qsteps[i]]())) i++;
    if (i >= T.qsteps.length) return toAnswer();
    T.qi = i;
    const id = T.qsteps[i], last = i === T.qsteps.length - 1;
    drawPointer({
      id, W: TEXT.steps[id], target: QUESTION_TARGETS[id], eyebrow: TEXT.firstQuestion,
      count: TEXT.of(i + 1, T.qsteps.length + 1),
      next: last ? TEXT.toAnswer : TEXT.next,
      onNext: () => (last ? toAnswer() : drawQuestionStep(i + 1)),
      onPrev: i > 0 ? () => drawQuestionStep(i - 1) : null,
    });
    T.phase = "question";
  }

  /** The pointers are put away and the pupil answers. */
  function toAnswer() {
    unmount();
    T.phase = "answering";
    focusQuestion();
  }

  /** app.js `finish` and control/session.js `armNext`: a question has ended
      (Áfram is armed). The first one gets its last pointer, at the
      explanation under the verdict — once what the answer adds under it is
      there. */
  function questionEnded() {
    if (T.phase !== "answering" || !sameRun(app.run) || app.cur !== T.q) return;
    if (app.cur.retrying) return;
    T.phase = "ended";
    const q = T.q;
    setTimeout(() => {
      if (T.phase !== "ended" || app.cur !== q) return;
      if (!visible(QUESTION_TARGETS.explain())) return toPlaying();
      drawPointer({
        id: "explain", W: TEXT.steps.explain, target: QUESTION_TARGETS.explain, eyebrow: TEXT.firstQuestion,
        count: TEXT.of(T.qsteps.length + 1, T.qsteps.length + 1),
        next: TEXT.onward, onNext: toPlaying,
      });
      T.phase = "explain";
    }, 0);
  }

  /** The rest of the session is the pupil's own; the intro waits for its
      summary (`runOver`), holding the badges as it has all along. */
  function toPlaying() {
    unmount();
    T.phase = "playing";
    const b = $("check");
    if (b && !b.disabled) b.focus();
    else focusQuestion();
  }

  /** control/session.js `endRun`: the session the intro went on in is over.
      What waited goes into its badges: celebrated with the summary (item
      61), or — a session left before its first answer has no summary —
      opened at once by `endRun`. */
  function runOver(r) {
    if (!IN_SESSION.includes(T.phase) || !sameRun(r)) return;
    const held = T.held;
    unmount();
    setBadgeGate(null);
    T = fresh();
    STEPS = stepsFor(app, T);
    for (const b of held) if (!r.badges.some((x) => x.id === b.id)) r.badges.push(b);
  }

  /** Is this the session the intro goes on in? Not by identity: the session
      controller replaces `app.run` with a new object as it goes
      (tasks/session.js `nextQuestion`). */
  function sameRun(r) {
    return !!(r && T.run && r.topic === T.run.topic && r.startedAt === T.run.startedAt);
  }

  /** The keyboard to the question (or to what stands for it). */
  function focusQuestion() {
    const el = document.querySelector(
      "#task input[type=text]:not([disabled]), #task textarea:not([disabled]), #todaystart, #runstart, #check");
    if (el) el.focus({ preventScroll: !app.run });
  }

  /* ---- 6. after the first finished Lota dagsins (#152) ---- */

  /** The mastery of every ring that can be answered, by node. */
  function ringLevels() {
    const out = {};
    for (const c of mapOf(app.S, Date.now(), effectivePolicy(app.S)).cats)
      for (const g of c.groups) for (const n of g.nodes) if (!n.locked) out[n.id] = n.mastery.level;
    return out;
  }

  /** control/session.js `startRun` (and `startQuestion`): a Lota dagsins
      begins. If the steps after it are owed, note where every ring stands. */
  function runStarted(r) {
    /* #153: a session the pupil began: pointers may come again after it. */
    if (r && !T.phase) quiet = false;
    if (!r || r.topic !== PATH.id || !afterDue(app.S)) return;
    if (before && before.startedAt === r.startedAt) return;
    try { before = { startedAt: r.startedAt, levels: ringLevels() }; } catch { before = null; }
  }

  /** What the step at Færnikort says and points at: the categories that
      rose a step and the map has not shown yet; else the rings whose mark
      moved in the session (or, with no note of where they stood — the page
      was loaded in the middle of it — the rings it practised); else
      nothing, which is said too. */
  function whatChanged(r) {
    const view = mapOf(app.S, Date.now(), effectivePolicy(app.S));
    const rises = view.cats.filter((c) => c.rise).map((c) => ({ id: c.id, nm: c.nm, from: c.rise.from, to: c.rise.to }));
    const was = before && before.startedAt === r.startedAt ? before.levels : null;
    const nodes = view.cats.flatMap((c) => c.groups.flatMap((g) => g.nodes)).filter((n) => !n.locked);
    const rings = was
      ? nodes.filter((n) => n.id in was && was[n.id] !== n.mastery.level).map((n) => n.id)
      : nodes.filter((n) => n.last != null && n.last >= r.startedAt).map((n) => n.id);
    const W = TEXT.steps.changed;
    const line = rises.length === 1 ? W.rise(rises[0].nm, rises[0].from, rises[0].to)
      : rises.length ? W.rises(rises.length, rises[0].nm, rises[0].from, rises[0].to)
      : rings.length ? (was ? W.moved : W.practised) : W.none;
    return { rises, rings, line };
  }

  /** control/session.js `endRun`, after the summary is drawn and its badge
      windows are queued. A finished Lota dagsins, and the steps after the
      first one owed: they come when the last window is closed. */
  function afterRun(r, done) {
    heal();
    if (T.phase || !r || r.topic !== PATH.id || !done || done.early || r.i < r.n) return false;
    /* Námsleiðin: Kynning 2 or 3 is owed (core/intro.js MODULES). */
    if (!afterDue(app.S) && moduleNow()) {
      T = fresh(); STEPS = stepsFor(app, T);
      T.phase = "waiting";
      const mine = T;
      whenBadgesDone(() => {
        if (T !== mine || T.phase !== "waiting") return;
        T = fresh(); STEPS = stepsFor(app, T);
        if (app.run || !moduleNow()) return;
        showModule(/** @type {"k2"|"k3"} */ (moduleNow()));
      });
      return true;
    }
    if (!afterDue(app.S)) return false;
    T = fresh();
    STEPS = stepsFor(app, T);
    T.phase = "waiting";
    T.after = {
      ...whatChanged(r),
      xp: done.xp || 0, badges: (done.badges || []).length,
      /* Námsleiðin: the room the session opened, if any. */
      room: done.opened && done.opened.rooms && done.opened.rooms[0] || null,
    };
    before = null;
    const mine = T.after;
    whenBadgesDone(() => {
      if (T.phase !== "waiting" || T.after !== mine) return;
      if (app.run || !app.runDone || !document.querySelector("#task .summary")) {
        /* Something else took the board in the meantime: next time. */
        T = fresh(); STEPS = stepsFor(app, T);
        return;
      }
      setBadgeGate(hold);
      quiet = true;
      drawAfter(0);
    });
    return true;
  }

  /* What each step after the first Lota dagsins points at, and opens. */
  const AFTER_TARGETS = {
    summary: () => document.querySelector("#task .summary .sumhead"),
    changed: () => {
      const a = T.after;
      /* Námsleiðin: the room the first session opened. */
      const fresh = a && a.room ? document.querySelector(`#skillmap .smlane[data-skill="${a.room}"] .smhead`) : null;
      if (fresh) return fresh;
      const lane = a && a.rises.length ? document.querySelector(`#skillmap .smlane[data-skill="${a.rises[0].id}"] .smhead`) : null;
      const ring = a && a.rings.length ? document.querySelector(`#skillmap .smnode[data-node="${a.rings[0]}"]`) : null;
      return lane || ring || document.querySelector("#skillmap .smboardhead");
    },
    won: () => document.querySelector("#mycard .mycard"),
  };

  function enterAfter(id) {
    if (id === "summary") app.openView("practice");
    if (id === "changed") {
      app.openView("map");
      /* The rings that moved, marked (a ring drawn again loses it). */
      for (const n of T.after.rings) document.querySelector(`#skillmap .smnode[data-node="${n}"]`)?.classList.add("tourmoved");
    }
    if (id === "won") {
      app.openView("progress");
      /* The badges, not a pane looked at before. */
      document.querySelectorAll("#panepick button").forEach((x) => x.setAttribute("aria-selected", x.dataset.pane === "badges"));
      ["badges", "stats", "words"].forEach((p) => { const el = $("pane-" + p); if (el) el.hidden = p !== "badges"; });
    }
  }

  /** Step `i` of AFTER_STEPS; one whose element is not there is passed over. */
  function drawAfter(i, dir = 1) {
    for (; i >= 0 && i < AFTER_STEPS.length; i += dir) {
      const id = AFTER_STEPS[i];
      if (id === "tomorrow") return showTomorrow();
      enterAfter(id);
      if (visible(AFTER_TARGETS[id]())) break;
    }
    if (i < 0) return drawAfter(0, 1);
    T.ai = i;
    const id = AFTER_STEPS[i], a = T.after;
    const W = id === "changed" ? { title: TEXT.steps.changed.title,
      body: a.room ? TEXT.steps.changed.room(skillName(a.room)) : a.line }
      : id === "won" ? { title: TEXT.steps.won.title, body: TEXT.steps.won.body(wonNow()) }
      : TEXT.steps[id];
    drawPointer({
      id, W, target: AFTER_TARGETS[id], eyebrow: TEXT.afterEyebrow,
      count: TEXT.of(i + 1, AFTER_STEPS.length),
      next: TEXT.next,
      onNext: () => drawAfter(i + 1, 1),
      onPrev: i > 0 ? () => drawAfter(i - 1, -1) : null,
    });
    T.phase = "after";
  }

  /** What the step at Merki og framvinda says. */
  function wonNow() {
    const level = overallLevel(app.S.xp).level;
    const more = WON_MORE.map((f) => f(level)).filter((x) => typeof x === "string" && x);
    return { xp: T.after.xp, badges: T.after.badges, level, rank: overallRank(level), more };
  }

  /** The last card: Lota dagsins waits for tomorrow — or a topic now. */
  function showTomorrow() {
    const W = TEXT.steps.tomorrow;
    T.ai = AFTER_STEPS.length - 1;
    const root = card({
      title: W.title,
      body: `<p>${esc(W.body)}</p>`,
      actions: `<button type="button" class="go" id="tour-go">${esc(TEXT.finish)}</button>
        <button type="button" class="ghost" id="tour-pick">${esc(W.pick)}</button>
        <button type="button" class="ghost" id="tour-prev">${esc(TEXT.back)}</button>`,
    });
    root.dataset.step = "tomorrow";
    T.phase = "after";
    $("tour-go").onclick = () => end("done");
    $("tour-pick").onclick = () => {
      end("done");
      /* Námsleiðin's next session. */
      if (!app.run) { app.runDone = null; app.next(); app.openView("practice"); }
      if (!app.run && app.startPath) app.startPath();
    };
    $("tour-prev").onclick = () => drawAfter(AFTER_STEPS.length - 2, -1);
    focusFirst(root);
  }

  /* ---- 7. one pointer per feature, when it becomes relevant (#153) ----

     The intro goes on past its first day: each feature in core/placement.js
     POINTERS gets one pointer, the first time it is relevant to the pupil —
     shown once, written in `S.tour.pointers` at once (so it is shown on no
     other device either), and never to a pupil who skipped the intro.

       mine     Villurnar mínar is in the picker: the first error pattern
       duel     there is somebody in the group to challenge (GET /duels says
                the pupil is on the board, not held for review, and names
                somebody): the duel room in Skólastofan
       words    the first Orðakort is about to open before a session the
                pupil chose (`beforeCard`): a card saying what it is and
                where Orðin mín are, and then the Orðakort
       endless  Endalaus lota (#147) is open: the ∞ chip in the picker,
                once the pupil reaches its level (core/run.js ENDLESS)
       writing  the teacher has switched the check of Ritun vikunnar on for
                the group (GET /writing): the offer in the picker

     All but `words` are looked for at rest (`atRest`): the picker on the Æfa
     tab, nothing running, no window open or waiting (badges included), the
     page in sight and, on a server, the first look for a live round done;
     at most one in a visit — after one, or after the intro's own steps (a
     dozen of them just read), the next waits until a session has begun. While one is up, badge windows wait for it
     and `active()` is true, so a new version is not loaded under it. */

  /* Shown in this visit, and no session begun since. */
  let quiet = false;
  /* GET /writing: asked once a visit, for a pupil still owed its pointer. */
  let writingAsked = false;
  let restTimer = null;

  /** Who duels are open to: GET /duels said so. */
  const duelsOpen = () => {
    const info = app.duelInfo;
    return !!(app.server && info && info.shown && !info.review && (info.canChallenge || []).length);
  };

  /** Where each pointer looked for at rest points, and when it is due. */
  /* Námsleiðin (core/intro.js FEATURES): a feature's pointer waits until
     the path has opened it. */
  const opened = (id) => !app.featureOpen || app.featureOpen(id);
  const pointerAt = {
    today: {
      view: "practice",
      target: () => document.querySelector("#task #todaystart"),
      due: () => opened("today") && !!(app.S.intro && app.S.intro.n != null),
    },
    mine: {
      view: "practice",
      target: () => document.querySelector("#task .runpick .topic.mine"),
      due: () => opened("mine"),
    },
    duel: {
      view: "class",
      target: () => document.querySelector("#duelroom .duelform"),
      due: () => opened("duel") && duelsOpen(),
    },
    endless: {
      view: "practice",
      target: () => document.querySelector("#task .runpick .sizeb.endless:not([disabled])"),
      due: () => opened("endless") && endlessOpen(app.S),
    },
    writing: {
      view: "practice",
      target: () => document.querySelector("#task .runpick .writebox"),
      due: () => opened("writing") && app.writingCheck === true,
    },
  };

  const learner = () => !(app.profile && app.profile.role && app.profile.role !== "learner");
  const noTour = () => typeof window !== "undefined" && !!window.FALLASKOLI_NO_TOUR;
  const anyDue = () => POINTERS.some((id) => pointerDue(app.S, id)) || !!moduleNow();
  /** Námsleiðin: the module owed now, for a learner whose tour is done. */
  function moduleNow() {
    if (!app.S || !learner() || noTour()) return null;
    const t = app.S.tour;
    if (!t || t.st === "open") return null;
    return moduleDue(app.S, fullPolicy(app.S));
  }

  /** Nothing going on, nothing open: a pointer may be shown. */
  function calm() {
    heal();
    /* On a server, not before the first look for a live round: a pupil who
       reloads in one is taken back into it (ui/live.js `pollLive`). */
    const liveUnknown = !!(app.server && app.profile && app.profile.role === "learner" && !app.liveSeen);
    return !T.phase && !noTour() && learner() && !liveUnknown && document.visibilityState !== "hidden"
      && !app.run && !app.drill && !app.duelRun && !app.liveRun && !app.streak && !app.cardOpen
      && !document.querySelector(".scrim, [role=dialog], #tour");
  }

  /** ui/session.js `renderPicker`, and the server's answers about duels and
      Ritun: the board may be at rest. Looked at once the moment has passed
      and any badge window is closed. */
  function atRest() {
    if (restTimer || quiet || noTour() || !anyDue()) return;
    restTimer = setTimeout(() => {
      restTimer = null;
      whenBadgesDone(() => setTimeout(tryPointer, 0));
    }, 0);
  }

  function tryPointer() {
    if (quiet || !calm() || app.runDone || app.writing) return;
    const view = $("view-practice");
    if (!view || view.hidden || !document.querySelector("#task .runpick")) return;
    /* Námsleiðin: a module owed and not shown (left before it, or on
       another device) comes first. */
    const k = moduleNow();
    if (k) return showModule(k);
    /* Ritun: is the check on for the group? Asked once a visit. */
    if (!writingAsked && app.server && app.server.writingStatus && pointerDue(app.S, "writing")) {
      writingAsked = true;
      app.server.writingStatus()
        .then((st) => { app.writingCheck = !!(st && st.check); if (app.writingCheck) atRest(); })
        .catch(() => {});
    }
    for (const id of POINTERS) {
      const P = pointerAt[id];
      if (!P || !pointerDue(app.S, id) || !P.due()) continue;
      if (P.view !== "practice") app.openView(P.view);
      if (!visible(P.target())) {
        if (P.view !== "practice") app.openView("practice");
        continue;
      }
      return showPointer(id, P.target, { back: P.view !== "practice" ? "practice" : null });
    }
  }

  /** control/session.js `withCard`, on the way into a session the pupil
      chose: an Orðakort is about to open. The first time, a card says what
      it is and where Orðin mín are, and `go` opens the Orðakort when it is
      put away. True if it did. Not from "Kynnast nýju orði" under Orðin
      mín, where no session follows: the caller passes nothing there. */
  function beforeCard(go) {
    if (quiet || !pointerDue(app.S, "words") || !calm()) return false;
    showPointer("words", null, { then: go, next: TEXT.next });
    return true;
  }

  /** control/session.js `startPath`: a path session is about to begin. If it
      is a room's first session, a card says what the room is, and `go`
      starts the session when it is put away. True if it did. Not for the
      first room: Kynning 1 leads into it. */
  function beforePath(st, go) {
    if (T.phase || st.away || st.next <= 1 || noTour() || !learner() || !calm()) return false;
    const skillOf = (id) => (CATALOGUE.find((t) => t.id === id) || {}).skill;
    const had = new Set(st.path.slice(0, st.next - 1).flat().map(skillOf));
    const room = st.nextTypes.map(skillOf).find((x) => x && !had.has(x));
    if (!room) return false;
    const sk = SKILLS.find((x) => x.id === room);
    T = fresh();
    STEPS = stepsFor(app, T);
    T.phase = "pointer";
    T.pointer = { id: "room", back: null, then: go };
    setBadgeGate(hold);
    const W = TEXT.steps.room;
    const root = card({
      title: W.title(skillName(room)),
      body: `<p>${esc(W.body(sk ? sk.ds.toLowerCase() : skillName(room)))}</p>`,
      actions: `<button type="button" class="go" id="tour-next">${esc(TEXT.start)}</button>`,
      skip: false,
    });
    root.dataset.step = "room";
    $("tour-next").onclick = () => closePointer();
    focusFirst(root);
    return true;
  }

  /* ---- Námsleiðin's modules: Kynning 2 and Kynning 3 (core/intro.js) ----

     Each a short run of cards and pointers, shown after the path session
     that owes it (`afterRun`) or, if that was missed, the next time the
     board is at rest. Shown or skipped, it is written (`noteModule`) and
     never comes again, on any device. */
  const progressPane = (pane) => {
    app.openView("progress");
    document.querySelectorAll("#panepick button").forEach((x) => x.setAttribute("aria-selected", x.dataset.pane === pane));
    ["badges", "stats", "words"].forEach((p) => { const el = $("pane-" + p); if (el) el.hidden = p !== pane; });
  };
  const toPicker = () => {
    if (!app.run && app.runDone) { app.runDone = null; app.next(); }
    app.openView("practice");
  };
  const MODULE_STEPS = {
    k2: [
      { id: "k2intro" },
      { id: "k2progress", enter: () => progressPane("badges"), target: () => tabButton("progress") },
      { id: "k2lessons", enter: () => app.openView("lessons"), target: () => tabButton("lessons") },
      { id: "k2sizes", enter: toPicker, target: () => document.querySelector("#task .runpick .runsize") },
      { id: "k2class", enter: () => app.openView("class"), target: () => tabButton("class"), when: () => hasClass(app) },
      { id: "k2end" },
    ],
    k3: [
      { id: "k3intro" },
      { id: "k3words" },
      { id: "k3rescue" },
      { id: "k3endless" },
      { id: "k3end" },
    ],
  };

  function showModule(k) {
    T = fresh();
    STEPS = stepsFor(app, T);
    T.phase = "module";
    T.module = { k, list: MODULE_STEPS[k].filter((x) => !x.when || x.when()) };
    quiet = true;
    setBadgeGate(hold);
    drawModule(0, 1);
  }

  function moduleText(id) {
    const W = TEXT.mod[id];
    const badges = Object.keys(app.S.badges || {}).length;
    const body = id === "k2progress" ? W.body(badges) : id === "k3endless" ? W.body(endlessOpen(app.S)) : W.body;
    return { title: W.title, body };
  }

  function drawModule(i, dir) {
    const m = T.module, list = m.list;
    for (; i >= 0 && i < list.length; i += dir) {
      const x = list[i];
      if (!x.target) break;
      if (x.enter) x.enter();
      if (visible(x.target())) break;
    }
    if (i < 0) return drawModule(0, 1);
    if (i >= list.length) return endModule();
    m.i = i;
    const x = list[i], last = i === list.length - 1;
    const W = moduleText(x.id);
    const eyebrow = m.k === "k2" ? TEXT.mod.k2eyebrow : TEXT.mod.k3eyebrow;
    const count = TEXT.of(i + 1, list.length);
    const onNext = () => (last ? endModule() : drawModule(i + 1, 1));
    const onPrev = i > 0 ? () => drawModule(i - 1, -1) : null;
    if (x.target) {
      drawPointer({ id: x.id, W, target: x.target, eyebrow, count, next: last ? TEXT.finish : TEXT.next, onNext, onPrev });
    } else {
      if (m.k === "k2" && x.id === "k2intro") toPicker();
      const root = card({
        title: W.title,
        body: `<p class="toureyebrow"><span>${esc(eyebrow)}</span><b>${esc(count)}</b></p><p>${esc(W.body)}</p>`,
        actions: `<button type="button" class="go" id="tour-next">${esc(last ? TEXT.finish : TEXT.next)}</button>
          ${onPrev ? `<button type="button" class="ghost" id="tour-prev">${esc(TEXT.back)}</button>` : ""}`,
      });
      root.dataset.step = x.id;
      $("tour-next").onclick = onNext;
      if (onPrev) $("tour-prev").onclick = onPrev;
      focusFirst(root);
    }
    T.phase = "module";
  }

  /** The module is over, shown to its end or skipped: written, and back to Æfa. */
  function endModule() {
    if (T.phase !== "module") return;
    const was = T;
    noteModule(app.S, was.module.k);
    /* Kynning 3 has said what the Orðakort and Endalaus lota are. */
    if (was.module.k === "k3") { notePointer(app.S, "words"); if (endlessOpen(app.S)) notePointer(app.S, "endless"); }
    unmount();
    setBadgeGate(null);
    T = fresh();
    STEPS = stepsFor(app, T);
    app.reloadPolicy && app.reloadPolicy();
    app.save(true);
    if (!app.run) { app.runDone = null; app.next(); app.openView("practice"); }
    /* Kynning 2 opens the badge windows: those held while it was up now. */
    if (was.held.length && !app.run) {
      const { show, quiet: q } = badgeWindows(was.held, app.badgeStats);
      if (show.length) { queueBadges(show, focusQuestion, q); return; }
    }
    focusQuestion();
  }

  /** Draw pointer `id`: round `target()`, or — with no target — a card in
      the middle of the screen. Written in the record first, so a pointer
      that cannot be drawn is not tried again and again; and if drawing
      fails, it is put away at once (what waited for it still comes), so
      the page is never left inert under nothing. */
  function showPointer(id, target, { back = null, then = null, next = TEXT.ok } = {}) {
    T = fresh();
    STEPS = stepsFor(app, T);
    T.phase = "pointer";
    T.pointer = { id, back, then };
    notePointer(app.S, id);
    app.save(true);
    setBadgeGate(hold);
    try {
      const W = TEXT.steps[id];
      if (target) {
        drawPointer({
          id, W, target, eyebrow: TEXT.pointerEyebrow, count: "",
          next, onNext: () => closePointer(),
        });
      } else {
        const root = card({
          title: W.title,
          body: `<p>${esc(W.body)}</p>`,
          actions: `<button type="button" class="go" id="tour-next">${esc(next)}</button>`,
        });
        root.dataset.step = id;
        $("tour-next").onclick = () => closePointer();
        focusFirst(root);
      }
    } catch (e) {
      console.warn("Ábendingin náðist ekki upp:", e);
      T.phase = "pointer";
      closePointer();
      return;
    }
    T.phase = "pointer";
  }

  /** The pointer is put away (its button, Escape, or "Sleppa kynningunni" —
      `skip`: none of the others comes either). Back to where the pupil was,
      the badges that waited, and what waited for it. */
  function closePointer({ skip = false } = {}) {
    if (T.phase !== "pointer") return;
    const was = T;
    /* One a visit: the next waits until a session has been begun. */
    quiet = true;
    unmount();
    setBadgeGate(null);
    T = fresh();
    STEPS = stepsFor(app, T);
    if (skip && notePointersSkipped(app.S)) app.save(true);
    const p = was.pointer || {};
    if (p.back) app.openView(p.back);
    if (was.held.length) {
      const { show, quiet: q } = badgeWindows(was.held, app.badgeStats);
      if (show.length) queueBadges(show, p.then || focusQuestion, q);
      else if (p.then) p.then(); else focusQuestion();
      return;
    }
    if (p.then) p.then(); else focusQuestion();
  }

  /* ---- the badges that wait ---- */

  /* The round's session can be taken away from under the tour — "Núllstilla
     allt" or an imported state, reached through a 📖 link's tabs. Then there
     is no first run going on any more, and nothing must be held for it. */
  function heal() {
    /* …and so can the first Lota dagsins the intro goes on in. */
    const gone = T.phase === "placing" ? !(app.run && app.run.placement)
      : IN_SESSION.includes(T.phase) ? !sameRun(app.run)
      /* …and the summary the steps after it go on from (a session begun). */
      : AFTER.includes(T.phase) || T.phase === "module" ? !!app.run
      /* …and a pointer (#153) is not over a session or a round of any kind. */
      : T.phase === "pointer" ? !!(app.run || app.duelRun || app.liveRun || app.drill) : false;
    if (!gone) return;
    unmount();
    setBadgeGate(null);
    T = fresh();
    STEPS = stepsFor(app, T);
  }

  /** ui/dom.js `setBadgeGate`: taken, while the tour is on the screen. */
  function hold(list) {
    heal();
    if (!T.phase) return false;
    for (const b of list || []) if (b && !T.held.some((x) => x.id === b.id)) T.held.push(b);
    return true;
  }

  /* ---- the end ---- */

  /**
   * The first run is over. `how`: "done", "skipped", or "closed" (the replay
   * card's Loka: nothing is written). `keep`: the session of the last
   * pointer goes on — the pupil pressed "Byrja að æfa".
   */
  function end(how, { keep = false } = {}) {
    if (!T.phase) return;
    if (T.phase === "module") return endModule();
    if (T.phase === "pointer") return closePointer({ skip: how === "skipped" && (!T.pointer || T.pointer.id !== "room") });
    const was = T;
    if (how !== "closed" && was.pendingYear) was.pendingYear();
    const step = was.phase === "steps" ? STEPS[was.steps[was.step]] : null;
    unmount();
    if (step && step.leave) step.leave(keep);
    /* Left during the round with Escape cannot happen (no overlay then);
       left from a card or a pointer, any session of the tour's is gone. */
    const S = app.S;
    /* #152: the steps after the first Lota dagsins are over when they have
       been shown or skipped — and the record of the intro is otherwise as
       it was. Skipping the intro (a replay's too) skips them as well. */
    if (was.after) noteAfterShown(S);
    else if (how !== "closed" && !(was.replay && how === "skipped"))
      noteTour(S, how, { day: todayKey(), year: was.replay ? undefined : was.year });
    if (!was.after && how === "skipped") noteAfterShown(S);
    /* #153: a replay left with "Sleppa kynningunni" ends the pointers too (a
       first run left so is "skipped", which has none). */
    if (was.replay && how === "skipped") notePointersSkipped(S);
    setBadgeGate(null);
    T = fresh();
    STEPS = stepsFor(app, T);
    app.save(true);

    if (!app.run) app.openView("practice");
    if (how === "skipped" && !was.replay && !was.after) {
      const n = $("notice");
      if (n) {
        n.innerHTML = `<div class="notice" role="status">${esc(TEXT.skipped)}</div>`;
        setTimeout(() => { if (n.textContent.includes(TEXT.skipped.slice(0, 20))) n.innerHTML = ""; }, 12000);
      }
    }
    const focusBack = focusQuestion;
    /* The badges that waited: in a session they belong to its summary;
       otherwise their windows open now, within the usual ceiling. */
    if (was.held.length) {
      if (app.run) {
        was.held.forEach((b) => { if (!app.run.badges.some((x) => x.id === b.id)) app.run.badges.push(b); });
      } else {
        const { show, quiet } = badgeWindows(was.held, app.badgeStats);
        if (show.length) { queueBadges(show, focusBack, quiet); return; }
      }
    }
    focusBack();
  }

  /* ---- the way in ---- */

  function begin({ replay = false } = {}) {
    if (T.phase) return;
    T = fresh();
    STEPS = stepsFor(app, T);
    T.replay = replay;
    T.phase = "card";
    quiet = true;
    setBadgeGate(hold);
    /* A new pupil: the program opens one room at a time (core/intro.js). */
    if (!replay) {
      noteTour(app.S, "open", { day: todayKey() });
      startIntro(app.S);
      app.save();
      /* The board under the card was drawn before the introduction began:
         drawn again, it offers what the introduction has opened. */
      app.reloadPolicy();
      if (!app.run) app.next();
    }
    app.openView("practice");
    /* From the top: "Sýna kynninguna aftur" is at the bottom of a long tab. */
    if (typeof window !== "undefined" && window.scrollY > 0) window.scrollTo(0, 0);
    if (!replay) return showWelcome();
    const R = TEXT.replay;
    const root = card({
      title: R.title,
      body: `<p>${esc(R.body)}</p>`,
      actions: `<button type="button" class="go" id="tour-go">${esc(R.go)}</button>
        <button type="button" class="ghost" id="tour-again2">${esc(R.again)}</button>
        <button type="button" class="ghost" id="tour-close">${esc(R.close)}</button>`,
      skip: false,
    });
    $("tour-go").onclick = () => showSteps(0);
    $("tour-again2").onclick = showIntro;
    $("tour-close").onclick = () => end("closed");
    focusFirst(root);
  }

  return {
    /** Is any part of the first run going on (the round included)? */
    active: () => { heal(); return !!T.phase; },
    /** Open it by itself for a new pupil. True if it opened. */
    maybeStart() {
      /* The browser tests drive a fresh state through hundreds of checks
         that have nothing to do with the first run; they say so. */
      if (typeof window !== "undefined" && window.FALLASKOLI_NO_TOUR) return false;
      heal();
      if (T.phase || app.run || app.duelRun || app.drill || app.liveRun) return false;
      if (!shouldOfferTour(app.S, { role: app.profile ? app.profile.role : null })) return false;
      begin();
      return true;
    },
    /** "Sýna kynninguna aftur" under Stillingar. */
    replay() {
      const note = $("tour-note");
      heal();
      if (app.run || app.duelRun || app.drill || app.liveRun) { if (note) note.textContent = TEXT.busy; return false; }
      if (T.phase) return false;
      if (note) note.textContent = "";
      begin({ replay: true });
      return true;
    },
    wire() {
      const b = $("tour-again");
      if (b) b.onclick = () => this.replay();
    },
    pick, answered, placementOver, quitPlacement, questionEnded, runOver, runStarted, afterRun,
    atRest, beforeCard, beforePath,
  };
}
