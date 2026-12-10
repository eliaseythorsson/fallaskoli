/* Námsleiðin, played: a new pupil's first run and the three beats of a
   sitting (#282, spec #278 §3).

   The parts that can be reasoned about without a screen are in core/:
   core/guide.js computes the path, core/guide-record.js says where the
   pupil stands, core/guide-flow.js writes what a sitting shows
   (`sittingScript`), core/today.js plans its questions (`planSitting`) and
   core/placement.js places the skill in its first sitting. The player
   (ui/guide.js) shows any beat. This file is the thin part between them: it
   decides nothing about WHAT comes — it plays the script, in order, one
   thing at a time, and writes down what was shown.

   ---- the first run ----------------------------------------------------------

   A new pupil (nothing answered, no record) is welcomed once:

     welcome → the year → the map of the journey, with what Námsleiðin is
     (the `start` moment) → "Byrja á lotu 1"

   `startGuide` is called as the welcome opens, so a pupil who closes the
   page in the middle of it is on the guide all the same, and is welcomed
   again until the map has been shown. There is no placement round. A pupil
   with progress from before the guide existed has no record and meets none
   of this; nor does a teacher or an administrator.

   ---- a sitting, three beats ---------------------------------------------------

     before    the sitting's `before` moment, if it has one and it has not
               been explained: a spotlight per feature, from the feature's
               own words and target (core/guide-flow.js `momentBeats`); then,
               when the sitting offers its flokkur's Lesefni page, the offer:
               "Lesa fyrst" opens the page with a line that waits to start
               the practice, "Beint í æfingu" starts it. Never forced.
     practice  `planSitting` + `startRun(TOPIC.GUIDE …)`. The flokkur's first
               sitting places it (`beginPlacing`). On the very first question
               the parts of a question are pointed at, once
               (core/guide-tuning.js QUESTION_PARTS).
     after     the summary, with one button: "Áfram". Then the sitting's
               `after` moment, shown where the result landed, and back to
               the home screen, where the map shows the next stop.

   Only a practice played to the end advances (core/guide-record.js
   `noteSession`); a poor result advances all the same; leaving midway does
   not. After a long break the sitting is a refresher: nothing new, no
   moments, not a step.

   ---- for the tickets that follow ------------------------------------------------

   A moment is shown by `showMoment(id, ctx)`. What it shows is the generic
   rendering unless the feature has a show of its own in SHOWS below: #283
   adds an entry per feature whose explanation needs more than a spotlight
   on its target (and calls `app.sitting.showMoment` for a moment an event
   triggered — only one thing shows at a time, the player queues). `atRest`
   is called whenever the home screen is drawn: a moment whose place has
   passed unshown (core/guide-record.js `standing().owed`) is shown there,
   one at a time. Leiðarvísir (#284) replaces what "Sýna kynninguna aftur" was;
   nothing here replays.

   Every word a pupil reads here is TEXTS in core/guide-tuning.js. */

import { $, setBadgeGate, queueBadges, whenBadgesDone, stopConfetti } from "./dom.js";
import { todayKey, fullPolicy, chosenPolicy } from "../core/state.js";
import { PRESETS, applyPreset, presetOf, policyProblem } from "../core/policy.js";
import { TEXTS } from "../core/guide-tuning.js";
import { fillText } from "../core/guide.js";
import { standing, guideOf, startGuide, markExplained, wasOffered, noteOffered } from "../core/guide-record.js";
import { sittingScript, momentBeats, partBeats, mapStanding, yearDue } from "../core/guide-flow.js";
import { planSitting } from "../core/today.js";
import { isNewPupil, beginPlacing, endPlacing, yearOffer } from "../core/placement.js";
import { TOPIC } from "../core/run.js";
import { skillById } from "../core/skills.js";
import { renderSettings } from "./panels.js";
import { markQuestionParts } from "./render.js";

const W = TEXTS.welcome, ST = TEXTS.sitting, Y = TEXTS.year;

/** A test that is about something else switches the first run off
    (tools/browser-test.mjs and others). FALLASKOLI_NO_TOUR is the older
    name of the same switch, still set by ui/guide-preview.js. */
const switchedOff = () => typeof window !== "undefined" &&
  !!(/** @type {any} */ (window).FALLASKOLI_NO_GUIDE || /** @type {any} */ (window).FALLASKOLI_NO_TOUR);

/** The year the pupil's own switches are set to, or null. */
const yearOf = (S) => presetOf(chosenPolicy(S));
/** The highest year the administrator's ceiling allows, or null. */
const capYearOf = (S) => (S.allowed ? presetOf(S.allowed) : null);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}

export function createSitting(app) {
  /* What is going on, none of it saved:
       welcoming  the first run is on the screen (badge windows wait)
       starting   a sitting's before-beat is being played
       reading    { id }: the pupil is reading the Lesefni page a sitting offered
       parts      "before" | "after" | null: the pointers at the parts of a
                  question still to show in this session */
  const T = { welcoming: false, starting: false, reading: null, parts: null, held: [] };

  const today = () => todayKey();
  const full = () => fullPolicy(app.S);
  const where = () => standing(app.S, full(), today());
  const isPupil = () => !app.profile || !app.profile.role || app.profile.role === "learner";
  const atRest = () => !app.run && !app.drill && !app.duelRun && !app.liveRun && !app.streak && !app.cardOpen;

  /* While the first run is on the screen no badge window opens over it; the
     badges are kept (they are in the cabinet already) and shown when it ends. */
  setBadgeGate((badges) => {
    if (!T.welcoming) return false;
    T.held.push(...badges);
    return true;
  });
  function release() {
    T.welcoming = false;
    const held = T.held;
    T.held = [];
    if (held.length) queueBadges(held, () => {});
  }

  /** The home screen again: the picker, with the map showing the next stop. */
  function goHome() {
    app.runDone = null;
    if (app.run) return;
    app.openView("practice");
    app.next();
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }

  /* ---- the first run ---------------------------------------------------------- */

  /** Should the first run open by itself? */
  function welcomeDue() {
    if (switchedOff() || !isPupil() || !app.guide) return false;
    const v = guideOf(app.S);
    if (!v.exists) return isNewPupil(app.S);
    if (!v.on || v.met.size) return false;
    const st = where();
    return !!st.path && st.path.start.some((m) => st.owed.includes(m));
  }

  /** Set the pupil's own switches to a year (core/policy.js `applyPreset`),
      on the same objects the editor under Stillingar edits. Put back if the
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
    app.save();
    return true;
  }

  function yearButtons(onPick) {
    const cap = capYearOf(app.S);
    const group = el("div", { class: "gyears", role: "group", "aria-labelledby": "gyear-ask" });
    for (const p of PRESETS) {
      const over = cap != null && p.year > cap;
      group.append(el("button", { type: "button", class: "gyear", "data-year": p.year, disabled: over,
        "aria-label": fillText(W.year, { y: p.year }), onclick: () => onPick(p.year) },
      el("b", { text: `${p.year}.` }), el("small", { text: W.yearUnit })));
    }
    group.append(el("button", { type: "button", class: "gyear wide", "data-year": "", text: W.unknown, onclick: () => onPick(null) }));
    return [el("h3", { class: "gask", id: "gyear-ask", text: W.ask }), group];
  }

  /** welcome → the year → the map → the first sitting. */
  async function welcome() {
    if (T.welcoming) return;
    T.welcoming = true;
    try {
      if (startGuide(app.S, today())) app.save();
      app.openView("practice");
      if (atRest()) app.next();                           // the home screen of a pupil on the guide, under the card
      /* 1. The welcome and the year. A year already set (the page was
         closed after it was chosen) is not asked for again. */
      if (yearOf(app.S) == null) {
        let picked;
        const r = await app.guide.card({
          title: W.title, text: W.text, next: false, eyebrow: " ",
          extra: yearButtons((y) => { picked = y; app.guide.close("year"); }),
        });
        if (r.how !== "year") return;                     // closed: asked again next time
        if (picked) setYear(picked);
      }
      /* 2. The map of the journey, and what Námsleiðin is. */
      if (atRest()) app.next();                           // the home screen of the year, under the map
      const st = where();
      if (!st.on || !st.path || !st.next) return;
      const sc = sittingScript(app.S, full(), today());
      const r = await app.guide.map({
        path: st.path, standing: mapStanding(app.S, st), title: W.mapTitle,
        text: [TEXTS.features.namsleidin.text, fillText(W.mapText, { m: st.m, what: sc ? sc.what : "" })],
        next: fillText(W.start, { n: st.n }),
      });
      for (const m of st.path.start) markExplained(app.S, m, today());
      app.save();
      if (atRest()) app.next();
      release();
      if (r.how === "next") await begin();
    } finally { release(); }
  }

  /** At start-up and after "Núllstilla allt": welcome whoever is new. */
  function maybeStart() {
    if (!welcomeDue()) return false;
    welcome();
    return true;
  }

  /* ---- a teaching moment --------------------------------------------------------- */

  /* A feature whose explanation is more than a spotlight on its target
     declares how it is shown here: (ctx) → beats, or null for the generic
     rendering. `ctx`: { skill } — the flokkur of the sitting it belongs to.
     #283 adds the rest. */
  const SHOWS = {
    /* The Færnikort, with the flokkur just practised: where the result landed. */
    faernikort(ctx) {
      app.openView("map");
      const lane = ctx.skill ? document.querySelector(`#skillmap .smlane[data-skill="${ctx.skill}"] .smhead`) : null;
      const w = TEXTS.features.faernikort;
      return lane ? [{ kind: "spotlight", target: lane, title: w.nm, text: w.text, open: false }] : null;
    },
    /* Þyngd: the flokkur's own, not the first one on the map. */
    thyngd(ctx) {
      app.openView("map");
      const band = ctx.skill ? document.querySelector(`#skillmap .smlane[data-skill="${ctx.skill}"] .smband`) : null;
      const w = TEXTS.features.thyngd;
      return band ? [{ kind: "spotlight", target: band, title: w.nm, text: w.text, open: false }] : null;
    },
  };

  /**
   * Show one teaching moment and write it down as explained. The beats are
   * queued by the player, so it never shows over another; during a session
   * a spotlight does not leave the board.
   * @param {string} moment  a moment id ("feature:xp")
   * @param {{ skill?: ?string }} [ctx]
   */
  async function showMoment(moment, ctx = {}) {
    const st = where();
    if (!moment || !st.on || guideOf(app.S).told.has(moment)) return false;
    const generic = momentBeats(st.path, moment);
    /** @type {any[]} */ const beats = [];
    for (const b of generic) {
      const own = b.feature && SHOWS[b.feature] ? SHOWS[b.feature](ctx) : null;
      beats.push(...(own || [b]));
    }
    if (beats.length) await app.guide.play(beats);
    /* Shown is shown, also when it was closed with ✕: nobody is asked twice. */
    markExplained(app.S, moment, today());
    app.save();
    return true;
  }

  /* ---- before, and the practice ----------------------------------------------------- */

  /** The home screen's main button: the next sitting, from its first beat. */
  async function begin() {
    if (T.starting || !atRest() || app.guide.busy()) return;
    const sc = sittingScript(app.S, full(), today());
    if (!sc) return;
    T.starting = true;
    try {
      if (sc.before) {
        await showMoment(sc.before, { skill: sc.skill });
        app.openView("practice");
      }
      /* A sitting with nothing to ask (features only): its moments are it. */
      if (!sc.practice) {
        if (sc.after) await showMoment(sc.after, { skill: sc.skill });
        goHome();
        return;
      }
      if (sc.read) {
        const r = await app.guide.card({ title: sc.read.title, text: ST.readText, eyebrow: sc.label,
          next: TEXTS.player.read, alt: TEXTS.player.skip });
        if (r.how === "closed") return;
        if (r.how === "next") { openReading(sc); return; }
      }
      startPractice();
    } finally { T.starting = false; }
  }

  /** "Lesa fyrst": the page, with a line that waits to start the practice. */
  function openReading(sc) {
    T.reading = { id: sc.id };
    app.openView("lessons", sc.read.id);
    const view = $("view-lessons");
    closeReading(true);
    const bar = el("div", { class: "sitbar", id: "sitbar", role: "region", "aria-label": sc.label },
      el("p", {}, el("b", { text: sc.button }), el("span", { text: ST.readWaiting })),
      el("button", { type: "button", class: "go", id: "sitbar-go", text: `${ST.readGo} →`, onclick: () => startPractice() }));
    view.prepend(bar);
    /* On a phone the index of pages comes before the page: go to the page. */
    const body = $("lsnbody");
    if (body && body.getBoundingClientRect().top > window.innerHeight * 0.6) body.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }
  function closeReading(keep = false) {
    const bar = typeof document !== "undefined" ? document.getElementById("sitbar") : null;
    if (bar) bar.remove();
    if (!keep) T.reading = null;
  }

  /** The tabs call this when a view opens (app.js `openView`): the line
      under which a sitting waits belongs to Lesefni alone. */
  function viewOpened(view) {
    if (T.reading && view !== "lessons") closeReading();
  }

  /** The practice of the next sitting. */
  function startPractice() {
    closeReading();
    if (!atRest()) return;
    const plan = planSitting(app.S, full(), today());
    if (!plan) { goHome(); return; }
    app.startRun(TOPIC.GUIDE, plan.n, null, { guide: plan.guide, plan });
  }

  /* ---- hooks of the session (control/session.js, app.js) -------------------------------- */

  /** A session has begun. A sitting that is its flokkur's first places it. */
  function runStarted(run) {
    T.parts = null;
    const g = run && run.guide;
    if (!g || g.kind !== "sitting") return;
    if (g.place) {
      app.refreshRanges();
      beginPlacing(app.S, app.sess, g.place, { year: yearOf(app.S) });
    }
    if (!g.away && !wasOffered(app.S, "parts")) T.parts = "before";
  }

  /** A question of the session is on the board. */
  function questionShown() {
    if (T.parts !== "before" || !app.run || !app.run.guide) return;
    T.parts = "after";
    const beats = partBeats("before").filter((b) => app.guide.find(b.target));
    if (beats.length) app.guide.play(beats.map((b) => ({ ...b, open: false })));
  }

  /** A question has ended: its verdict is under it. */
  function questionEnded() {
    markQuestionParts();
    if (T.parts !== "after" || !app.run || !app.run.guide) return;
    T.parts = null;
    noteOffered(app.S, "parts", today());
    app.save();
    const beats = partBeats("after").filter((b) => app.guide.find(b.target));
    if (beats.length) app.guide.play(beats.map((b) => ({ ...b, open: false })));
  }

  /** The session is over, however it ended. */
  function runOver() {
    T.parts = null;
    endPlacing(app.sess);
    /* Nothing of the guide stays over a summary or the picker. */
    if (app.guide && app.guide.busy() && !T.welcoming && !T.starting) app.guide.close();
  }

  /* ---- after ------------------------------------------------------------------------------- */

  /** The year, offered once when the first three flokkar are done. */
  async function maybeYear() {
    const st = where();
    const skills = yearDue(app.S, st);
    if (!skills) return false;
    const chosen = yearOf(app.S);
    const year = yearOffer(app.S, { skills, chosen, cap: capYearOf(app.S) });
    /* Asked once: with nothing to offer, that was the once. */
    noteOffered(app.S, "year", today());
    app.save();
    if (!year) return false;
    const higher = chosen != null;
    const r = await app.guide.card({
      title: fillText(higher ? Y.higherTitle : Y.suggestTitle, { y: year }),
      text: fillText(higher ? Y.higherText : Y.suggestText, { y: year }),
      next: fillText(higher ? Y.higherYes : Y.suggestYes, { y: year }), alt: Y.no,
    });
    if (r.how === "next") setYear(year);
    return true;
  }

  /**
   * "Áfram" on the summary of a sitting: the after-beat, then home.
   * `done` is the summary's record (`app.runDone`): `done.sitting` is what
   * the session carried (core/today.js `planSitting`), `done.guide` what
   * finishing it meant (core/guide-record.js `noteSession`).
   */
  async function afterSummary() {
    const done = app.runDone;
    const g = done && done.sitting;
    stopConfetti();
    if (T.starting || !g) { goHome(); return; }
    T.starting = true;
    try {
      const counted = !!(done.guide && done.guide.kind === "sitting" && !done.guide.away);
      if (counted && g.after) {
        /* After the session's badge windows, never under them. */
        await new Promise((go) => whenBadgesDone(() => go(null)));
        await showMoment(g.after, { skill: g.skill });
      }
      if (counted) await maybeYear();
    } finally { T.starting = false; }
    goHome();
  }

  /**
   * The home screen has been drawn (ui/session.js `renderPicker`): the app
   * is at rest, which is where a moment that waited is shown. One at a
   * time, the oldest first: a moment whose place on the path has passed
   * without its being shown (the pupil left the summary by a tab), then the
   * year if it is due. #283 queues the moments its events trigger here too.
   */
  function rest() {
    if (T.welcoming || T.starting || switchedOff() || !atRest() || app.runDone || !app.guide || app.guide.busy()) return;
    const st = where();
    if (!st.on || !st.path) return;
    const owed = st.owed.find((m) => !st.path.start.includes(m));
    if (!owed && !yearDue(app.S, st)) return;
    T.starting = true;
    /* After the screen that called is drawn, never in the middle of it. */
    setTimeout(async () => {
      try {
        if (!atRest() || app.runDone) return;
        if (owed) { await showMoment(owed); app.openView("practice"); } else await maybeYear();
      } finally { T.starting = false; }
    }, 0);
  }

  /** The name of a flokkur, for the screens that draw a sitting. */
  const skillName = (id) => { const s = id ? skillById(id) : null; return s ? s.nm : ""; };

  return {
    maybeStart, welcome, begin, startPractice, showMoment, afterSummary, maybeYear,
    runStarted, questionShown, questionEnded, runOver, viewOpened, atRest: rest,
    /** Is anything of the first run or of a sitting's beats on the screen? */
    active: () => T.welcoming || T.starting || !!(app.guide && app.guide.busy()),
    reading: () => !!T.reading,
    skillName,
  };
}
