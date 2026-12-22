/* Námsleiðin: how each feature is EXPLAINED — the one obvious place (#283).

   core/features.js says what the features are and core/guide-tuning.js what
   is said of them (TEXTS.features: the short form; TEXTS.shows: the words
   of each beat). This file says, feature by feature, what the pupil is
   SHOWN: which real place they are taken to, which real elements the ring
   settles on — often two or three, one after the other — and which of the
   pupil's own numbers go into the sentence.

       SHOWS[featureId] = (ctx) => beats | null

   `ctx`: { skill }  the flokkur of the sitting the moment belongs to
          { here }   true when the moment is shown where its element already
                     is (an event under a verdict): nothing navigates
          { badges } the badges just won (the event "badge.won")
   A beat is the player's (ui/guide.js `play`): { kind, target, title, text,
   prepare? }. `prepare` puts on the screen what the beat points at, when its
   turn comes. `null`: nothing special can be shown now — the generic
   rendering is used (core/guide-flow.js `momentBeats`: the feature's short
   words on its declared target, or as a card when that is not on the screen).

   At most three beats a feature; the tour of the tabs has one a tab.
   tests/ui/feature-gates.test.js holds every feature to an entry here.

   What comes AFTER an explanation (the practice duel the einvigi moment
   offers) is `AFTER[featureId]`, run once the moment is written down. */

import { TEXTS } from "../core/guide-tuning.js";
import { fillText, goalWords } from "../core/guide.js";
import { overallLevel, skillLevel } from "../core/progress.js";
import { todayKey, weekStreak, fullPolicy } from "../core/state.js";
import { standing } from "../core/guide-record.js";
import { skillsToCome } from "../core/guide-flow.js";
import { activePatterns } from "../core/diagnosis.js";
import { ENDLESS, endlessOpen } from "../core/run.js";
import { BADGES } from "../core/badges.js";
import { PRACTICE_DUEL } from "../core/duel.js";
import { storedLevel } from "../core/difficulty.js";
import { classGoalHTML } from "./classgoal.js";
import { featureOn } from "./feature-gate.js";

const F = TEXTS.features, W = TEXTS.shows;

/** A spotlight beat of a feature: `key` picks its words in TEXTS.shows. */
function spot(feature, key, target, values = {}, more = {}) {
  const w = (W[feature] || {})[key] || { text: F[feature].text };
  return { kind: "spotlight", target, title: w.nm || F[feature].nm, text: fillText(w.text, values), feature, ...more };
}

const q = (sel) => (typeof document !== "undefined" ? /** @type {?HTMLElement} */ (document.querySelector(sel)) : null);
const num = (n) => Number(n || 0).toLocaleString("is-IS");

/**
 * @param {any} app
 * @param {{ home: () => void }} h  `home`: the home screen (the picker) drawn again, quietly
 */
export function createShows(app, h) {
  const view = (v) => () => app.openView(v);
  const home = () => { app.openView("practice"); h.home(); };
  const pane = (v, p) => () => {
    app.openView(v);
    const b = q(`#panepick button[data-pane="${p}"]`);
    if (b) b.click();
  };
  const lane = (skill, part) => () => (skill ? q(`#skillmap .smlane[data-skill="${skill}"] ${part}`) : null) || q(`#skillmap .smlane:not(.waits) ${part}`);

  /* Bekkjarfélagar in Skólastofan: the badges the others in the group have
     won (review N1). Explained in the words of Einvígi or of Merki,
     whichever opens it second. */
  const roster = (alone) => spot("einvigi", alone ? "rosterAlone" : "roster", "class.roster", {}, { open: false });

  /** @type {Record<string, (ctx: any) => ?any[]>} */
  const SHOWS = {
    /* The guide's own welcome is the first run (ui/sitting.js `welcome`). */
    namsleidin: () => null,

    /* The Færnikort, where the result of the sitting landed: the flokkur
       just practised, one of its rings, and where the map is found. */
    faernikort(ctx) {
      const lvl = ctx.skill ? skillLevel(((app.S.skills || {})[ctx.skill] || {}).xp || 0).level : 1;
      return [
        spot("faernikort", "lane", lane(ctx.skill, ".smhead"), { level: lvl }, { prepare: view("map"), open: false }),
        spot("faernikort", "node", lane(ctx.skill, ".smnode:not(.locked)"), {}, { open: false }),
        spot("faernikort", "tab", "tab.map", {}, { open: false }),
      ];
    },

    /* The tabs, one at a time (Lesefni is explained with them). */
    flipar() {
      const tab = (v) => () => q(`nav.tabs button[data-view="${v}"]`);
      return [spot("flipar", "intro", "tabs", {}, { open: false, prepare: home }),
        ...["practice", "lessons", "progress", "class", "settings"].map((v) =>
          spot("flipar", v === "class" && !app.server ? "classAlone" : v, tab(v), {}, { open: false }))];
    },
    lesefni: () => [],

    /* XP: what this session earned, where it adds up, and what it is for. */
    xp() {
      const L = overallLevel(app.S.xp || 0);
      const earned = app.runDone ? app.runDone.xp : null;
      return [
        ...(earned != null ? [spot("xp", "earned", "summary.xp", { xp: num(earned) }, { open: false })] : []),
        spot("xp", "total", "header.xp", { total: num(app.S.xp) }, { open: false }),
        spot("xp", "level", "header.level", { level: L.level, next: L.level + 1, left: num(L.need - L.into) }, { open: false }),
      ];
    },

    /* Þyngd: the flokkur's own, on the Færnikort, then the header's meter. */
    thyngd(ctx) {
      const band = ctx.skill ? Math.round(storedLevel(app.S, ctx.skill)) : null;
      return [
        spot("thyngd", "band", lane(ctx.skill, ".smband"), { band: band || 1 }, { prepare: view("map"), open: false }),
        /* …and the meter in the header, which shows it in every question. */
        spot("thyngd", "header", "header.thyngd", {}, { open: false }),
      ];
    },

    /* The second try, under the verdict that offers it; at its place on the
       path it is told as a card (there is no verdict to point at). */
    annad_taekifaeri(ctx) {
      return ctx.here ? [spot("annad_taekifaeri", "here", "question.retry", {}, { open: false })] : null;
    },
    upprifjun(ctx) {
      if (ctx.here) return [{ kind: "card", title: F.upprifjun.nm, text: W.upprifjun.later.text, feature: "upprifjun" }];
      return [spot("upprifjun", "due", "header.due", {}, { open: false, prepare: home })];
    },

    /* The daily goal on the board, and the weeks in a row in the header. */
    dagsmarkmid() {
      const d = (app.S.days || {})[todayKey()] || { a: 0 };
      return [
        spot("dagsmarkmid", "goal", "practice.goal", goalWords(app.S.goal, d.a || 0), { open: false, prepare: view("practice") }),
        spot("dagsmarkmid", "weeks", "header.weeks", { days: app.S.weekGoal || 4, n: weekStreak(app.S) }, { open: false }),
      ];
    },

    /* The pupil's own error pattern, by name, and where it is practised. */
    villurnar_minar() {
      const act = activePatterns(app.S, 1, (p) => !app.patternUsable || app.patternUsable(p.id));
      if (!act.length) return [{ kind: "card", title: F.villurnar_minar.nm, text: W.villurnar_minar.none.text, feature: "villurnar_minar" }];
      return [
        spot("villurnar_minar", "pattern", "practice.patterns", { pattern: act[0].nm }, { open: false, prepare: home }),
        spot("villurnar_minar", "mine", "practice.mine", {}, { open: false }),
      ];
    },
    thrjar_i_rod: (ctx) => (ctx.here ? [spot("thrjar_i_rod", "here", "question.three", {}, { open: false })]
      : [{ kind: "card", title: F.thrjar_i_rod.nm, text: W.thrjar_i_rod.later.text, feature: "thrjar_i_rod" }]),

    /* Lota dagsins and Blandað, on the home screen. */
    lota_dagsins() {
      const plan = app.todayPlan ? app.todayPlan() : null;
      return [spot("lota_dagsins", "today", "practice.today", { n: plan && plan.n ? plan.n : 10 }, { open: false, prepare: home })];
    },
    blandad: () => [spot("blandad", "mixed", "practice.mixed", {}, { open: false })],

    /* "The others come on the guide" only while some flokkur is still to
       open (review N6). */
    lotuval: () => [
      spot("lotuval", skillsToCome(standing(app.S, fullPolicy(app.S), todayKey())) ? "topics" : "topicsAll",
        () => q("#task .topics"), {}, { open: false, prepare: home }),
      spot("lotuval", "sizes", "practice.sizes", {}, { open: false }),
    ],
    endalaus_lota: () => [spot("endalaus_lota", endlessOpen(app.S) ? "open" : "locked", "practice.endless",
      { level: ENDLESS.level }, { open: false, prepare: home })],

    /* Badges: the one just won, then where they all live. */
    merki(ctx) {
      const owned = Object.entries(app.S.badges || {}).sort((a, b) => String(b[1].last || "").localeCompare(String(a[1].last || "")));
      const last = (ctx.badges && ctx.badges[0]) || (owned.length ? BADGES.find((b) => b.id === owned[0][0]) : null);
      const w = W.merki[last ? "won" : "none"];
      const badge = last ? (() => {
        const box = document.createElement("div");
        box.className = "gbadge";
        const ico = document.createElement("span"); ico.className = "gbadge-ico"; ico.textContent = last.ico; ico.setAttribute("aria-hidden", "true");
        const txt = document.createElement("span");
        const nm = document.createElement("b"); nm.textContent = last.nm;
        const ds = document.createElement("small"); ds.textContent = last.ds || "";
        txt.append(nm, ds);
        box.append(ico, txt);
        return box;
      })() : null;
      return [
        { kind: "card", title: w.nm || F.merki.nm, text: w.text, extra: badge ? [badge] : [], feature: "merki" },
        spot("merki", "pane", "progress.badges", { n: owned.length }, { open: false, prepare: pane("progress", "badges") }),
        /* The classmates' badges in Skólastofan come on the screen with
           Merki when Einvígi was explained before it (see einvigi). */
        ...(featureOn(app, "einvigi") && !ctx.here ? [{ ...roster(!app.server), prepare: view("class") }] : []),
      ];
    },

    /* Duels: the room, then the offer of a practice duel (AFTER below). */
    /* Without a server there are no classmates: other words, the same
       practice duel (review M6). With one, what else of the room of the
       group is on the screen is pointed at with them, each in its own words:
       the leaderboard (on a server), the group's goal (when it has one this
       week) — and the features those beats belong to are explained by them
       (ui/sitting.js `showMoment`), only when they were really there (review
       N1). The list of classmates' badges is pointed at when it is on the
       screen, i.e. once Merki has been explained; if Merki comes later, its
       own explanation points at the list. The practice duel's card, which
       leads somewhere, stays last. */
    einvigi() {
      const alone = !app.server;
      const w = W.einvigi[alone ? "practiceAlone" : "practice"];
      return [
        spot("einvigi", alone ? "roomAlone" : "room", "class.duel", {}, { open: false, prepare: view("class") }),
        ...(alone ? [] : [spot("stigatafla", "board", "class.board", {}, { open: false })]),
        ...(alone || !classGoalHTML(app.classGoal) ? [] : [spot("hopmarkmid", "goal", "class.goal", {}, { open: false })]),
        ...(featureOn(app, "merki") ? [roster(alone)] : []),
        { kind: "card", title: w.nm, text: fillText(w.text, { n: PRACTICE_DUEL.n }), feature: "einvigi", offer: "practice",
          next: TEXTS.practiceDuel.go, alt: TEXTS.practiceDuel.later, prepare: home },
      ];
    },
    /* The leaderboard, the first time it is drawn for the pupil (on a
       server, after Einvígi): where it is. With the group's goal when that
       is there too and not explained yet, so the two never wait for each
       other. */
    stigatafla: (ctx) => [
      spot("stigatafla", "board", "class.board", {}, { open: false, ...(ctx.here ? {} : { prepare: view("class") }) }),
      ...(app.server && classGoalHTML(app.classGoal) && !featureOn(app, "hopmarkmid")
        ? [spot("hopmarkmid", "goal", "class.goal", {}, { open: false })] : []),
    ],
    /* The group's goal, the first time a goal is drawn for the pupil. */
    hopmarkmid: (ctx) => [spot("hopmarkmid", "goal", "class.goal", {}, { open: false, ...(ctx.here ? {} : { prepare: view("class") }) })],
    lidaeinvigi: () => [spot("lidaeinvigi", "strip", "practice.teamduel", {}, { open: false, prepare: home })],
    lifandi_umferd: () => [spot("lifandi_umferd", "strip", "practice.live", {}, { open: false })],
    /* The assignment is on the board already (it is never held back): the
       spotlight is on its box. */
    verkefni: () => [spot("verkefni", "strip", "practice.assign", {}, { open: false })],
    ritun_vikunnar: () => [spot("ritun_vikunnar", "offer", "practice.writing", {}, { open: false, prepare: home })],

    stillingar: () => [
      spot("stillingar", "material", () => q("#view-settings [data-guide='settings.material'] .sec"), {}, { open: false, prepare: view("settings") }),
      ...(q("[data-guide='settings.goal']") ? [spot("stillingar", "goal", "settings.goal", {}, { open: false })] : []),
      spot("stillingar", "transfer", "settings.transfer", {}, { open: false }),
    ],

    /* The words: the pane, and the six in learning. */
    ordin_min: () => [
      spot("ordin_min", "pane", "progress.wordspane", {}, { open: false, prepare: pane("progress", "words") }),
      spot("ordin_min", "words", "progress.words", {}, { open: false }),
    ],
    ordakort: () => [spot("ordakort", "card", () => q("[data-guide='progress.wordcard']") || q("#mywords"), {},
      { open: false, prepare: pane("progress", "words") })],
    /* Offered now: on the offer itself. At their place on the path, with
       nothing to point at: a card that says where the offer will come. */
    bjorgun: () => (app.drillOffer ? [spot("bjorgun", "strip", "practice.rescue", {}, { open: false, prepare: home })]
      : [{ kind: "card", title: F.bjorgun.nm, text: W.bjorgun.later.text, feature: "bjorgun" }]),
    erfid_ord: (ctx) => (ctx.here ? [spot("erfid_ord", "here", "question.hardword", {}, { open: false })]
      : [{ kind: "card", title: F.erfid_ord.nm, text: W.erfid_ord.later.text, feature: "erfid_ord" }]),
  };

  /** What follows an explanation, once it is written down.
      @type {Record<string, (result: any) => void>} */
  const AFTER = {
    /* "Byrja æfingaeinvígi" on the last card of the duels' explanation. */
    einvigi(result) {
      const last = result && result.results && result.results[result.results.length - 1];
      if (result && result.done && last && last.how === "next" && app.startPracticeDuel) app.startPracticeDuel();
    },
  };

  return { SHOWS, AFTER };
}

/** The feature ids that have a show of their own (for the tests). */
export const SHOWN = Object.freeze(["namsleidin", "faernikort", "flipar", "lesefni", "xp", "thyngd", "annad_taekifaeri",
  "upprifjun", "dagsmarkmid", "villurnar_minar", "thrjar_i_rod", "lota_dagsins", "blandad", "lotuval", "endalaus_lota",
  "merki", "einvigi", "stigatafla", "hopmarkmid", "lidaeinvigi", "lifandi_umferd", "verkefni", "ritun_vikunnar", "stillingar", "ordin_min", "ordakort", "bjorgun",
  "erfid_ord"]);
