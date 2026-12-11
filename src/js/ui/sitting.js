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
     (the `start` moment) → "Byrja á áfanga 1"

   `startGuide` is called as the welcome opens, so a pupil who closes the
   page in the middle of it is on the guide all the same, and is welcomed
   again until the map has been shown. There is no placement round. A pupil
   with progress from before the guide existed has no record and meets none
   of this; nor does a teacher or an administrator — except as the throwaway
   pupil of the preview, who meets all of it, as a pupil would (`guided`).

   ---- a sitting, three beats ---------------------------------------------------

     before    the sitting's `before` moment, if it has one and it has not
               been explained: a spotlight per feature, from the feature's
               own words and target (core/guide-flow.js `momentBeats`); then,
               when the sitting offers its flokkur's Lesefni page, the offer:
               "Lesa fyrst" opens the page with a line that waits to start
               the practice, "Beint í æfingu" starts it. Never forced.
     practice  `planSitting` + `startRun(TOPIC.GUIDE …)`. The flokkur's first
               sitting places it (`beginPlacing`). On the very first question
               some parts of a question are pointed at, once, and the rest on
               the first question of the next sitting (core/guide-tuning.js
               QUESTION_PARTS, "feature:_parts" and "feature:_parts2").
     after     the summary, with one button: "Áfram". Then the sitting's
               `after` moment, shown where the result landed, and back to
               the home screen, where the map shows the next stop.

   Only a practice played to the end advances (core/guide-record.js
   `noteSession`); a poor result advances all the same; leaving midway does
   not. After a long break the sitting is a refresher: nothing new, no
   moments, not a step.

   ---- the features, one at a time (#283) --------------------------------------------

   A moment is shown by `showMoment(id, ctx)`: the beats of each feature it
   explains are that feature's entry in ui/guide-shows.js (the real place,
   the real elements, the pupil's own numbers), or the generic rendering
   where it has none to show now. While it shows, the surfaces of its
   features are on the screen (ui/feature-gate.js `reveal`); when it ends it
   is written down (core/guide-queue.js `noteShown`) and they stay.

   `event(name, ctx)` is the ONE dispatcher of what the features declare as
   their events (core/features.js): whoever makes the thing happen reports
   it through ui/feature-gate.js `eventOK`, and the rules are the queue's
   (core/guide-queue.js `fire`): explained already → go on; needs not met →
   silent; a feature shown at rest → queued; one shown where its element is
   → shown now, after the answer, if the sitting has room.

   `atRest` is called whenever the home screen is drawn: the oldest moment
   that waits (`dueAtRest`: a place on the path that passed unshown, then
   what events asked for) is shown there — one, and only while this sitting
   has room; then the year if it is due; then, when the last sitting is
   done, the closing card on the finished map, with the one badge of
   Námsleiðin. Leiðarvísir (#284) holds the map after that: `journey()`
   gives it the element.

   Every word a pupil reads here is TEXTS in core/guide-tuning.js. */

import { $, setBadgeGate, queueBadges, whenBadgesDone, stopConfetti } from "./dom.js";
import { todayKey, fullPolicy, chosenPolicy, badgeContext } from "../core/state.js";
import { checkBadges } from "../core/badges.js";
import { fire, noteShown, dueAtRest, restful, HOW } from "../core/guide-queue.js";
import { featureOn, reveal, syncGates, watchGates } from "./feature-gate.js";
import { createShows } from "./guide-shows.js";
import { PRESETS, applyPreset, presetOf, policyProblem } from "../core/policy.js";
import { TEXTS } from "../core/guide-tuning.js";
import { fillText, momentId } from "../core/guide.js";
import { standing, guideOf, startGuide, markExplained, wasOffered, noteOffered } from "../core/guide-record.js";
import { sittingScript, momentBeats, partBeats, partsRound, closingText, mapStanding, yearDue } from "../core/guide-flow.js";
import { planSitting } from "../core/today.js";
import { isNewPupil, beginPlacing, endPlacing, yearOffer } from "../core/placement.js";
import { TOPIC } from "../core/run.js";
import { skillById } from "../core/skills.js";
import { renderSettings } from "./panels.js";
import { markQuestionParts } from "./render.js";
import { renderDuelBar } from "./duel.js";
import { renderLiveBar } from "./live.js";
import { previewAsked } from "./guide-preview.js";

const W = TEXTS.welcome, ST = TEXTS.sitting, Y = TEXTS.year, C = TEXTS.closing;

/** A test that is about something else switches the guide off
    (tools/browser-test.mjs and others). For tests only: the administrator's
    preview does NOT use it (review I3) — see `guided` below. */
const switchedOff = () => typeof window !== "undefined" && !!(/** @type {any} */ (window).FALLASKOLI_NO_GUIDE);

/** The year the pupil's own switches are set to, or null. */
/** The features whose surface is a strip drawn when news arrives from the server. */
const STRIPS = ["einvigi", "lidaeinvigi", "lifandi_umferd"];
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
       parts      { at: "before" | "after", round } | null: the pointers at
                  the parts of a question still to show in this session */
  /*   here       the moment being explained where its element is (an event)
       ctx        what an event said of its moment, kept until it is shown
       shown      how many moments each stretch has shown: for the tests */
  const T = { welcoming: false, starting: false, reading: null, parts: null, held: [], here: null, ctx: {}, log: [] };

  const today = () => todayKey();
  const full = () => fullPolicy(app.S);
  const where = () => standing(app.S, full(), today());
  const isPupil = () => !app.profile || !app.profile.role || app.profile.role === "learner";
  /** A throwaway pupil of the administrator's preview is on (ui/guide-preview.js). */
  const previewing = () => !!(app.guidePreview && app.guidePreview.active);
  /**
   * Does the guide play for whoever the program holds? For a pupil, yes; for
   * the throwaway pupil of the preview, yes, exactly as for a pupil (only
   * saving is off, in ui/guide-preview.js) — whoever the tester is. Not for
   * a teacher's or an administrator's own progress, nor for the tester's own
   * progress on a page opened with `?guide=preview` (its first run would
   * cover the panel), nor under the tests' switch.
   */
  const guided = () => !switchedOff() && !!app.guide && (previewing() || (isPupil() && !previewAsked()));
  const atRest = () => !app.run && !app.drill && !app.duelRun && !app.liveRun && !app.streak && !app.cardOpen;

  /* While the first run is on the screen no badge window opens over it; the
     badges are kept (they are in the cabinet already) and shown when it ends. */
  /* Nor before Merki has been explained: the badge is won and kept, the
     event is reported, and the window comes with the explanation. */
  setBadgeGate((badges, onClose) => {
    if (T.welcoming) { T.held.push(...badges); return true; }
    if (featureOn(app, "merki")) return false;
    event("badge.won", { badges });
    if (typeof onClose === "function") onClose();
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

  /** The home screen drawn under an explanation that points at it: the
      summary is put away, nothing else changes. */
  function drawHome() {
    if (!atRest()) return;
    app.runDone = null;
    app.next();
  }
  const { SHOWS, AFTER } = createShows(app, { home: drawHome });

  /* ---- the first run ---------------------------------------------------------- */

  /** Should the first run open by itself? */
  function welcomeDue() {
    if (!guided()) return false;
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

  /**
   * welcome → the year → the map → the first sitting.
   * @param {{ askYear?: boolean }} [o]  askYear: welcome and ask the year
   *   even when one is set (the preview's throwaway pupil at point 0 has
   *   the year the tester chose, and is to see what a new pupil sees)
   */
  async function welcome(o = {}) {
    if (T.welcoming) return;
    T.welcoming = true;
    try {
      if (startGuide(app.S, today())) app.save();
      /* From this moment the guide holds back what is not explained yet:
         the gates were put in step at start-up, when there was no record
         and so nothing to hold back (review I1). Before the welcome is
         painted, so nothing closed shows behind it or after it is closed. */
      app.refresh();
      app.openView("practice");
      if (atRest()) app.next();                           // the home screen of a pupil on the guide, under the card
      /* 1. The welcome and the year. A year already set (the page was
         closed after it was chosen) is not asked for again. */
      if (yearOf(app.S) == null || o.askYear) {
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
  function maybeStart(o = {}) {
    if (!welcomeDue()) return false;
    welcome(o);
    return true;
  }

  /* ---- a teaching moment --------------------------------------------------------- */

  /** The features a moment explains (ids), the leading one first. */
  function featuresOf(moment, st = where()) {
    const m = st.path ? st.path.moments.find((x) => x.id === moment) : null;
    return m ? m.features : [String(moment).replace(/^feature:/, "")];
  }

  /**
   * Show one teaching moment and write it down as explained. The beats are
   * queued by the player, so it never shows over another; during a session
   * a spotlight does not leave the board.
   * @param {string} moment  a moment id ("feature:xp")
   * @param {{ skill?: ?string, here?: boolean }} [ctx]  see ui/guide-shows.js
   * @param {{ scheduled?: boolean }} [o]  scheduled: the path's own moment
   *   of the sitting, shown in its beat (it is not counted as a waiting one)
   */
  async function showMoment(moment, ctx = {}, o = {}) {
    const st = where();
    if (!moment || !st.on || guideOf(app.S).told.has(moment)) return false;
    const ids = featuresOf(moment, st);
    const c = { ...(T.ctx[moment] || {}), ...ctx };
    /* What is being explained is on the screen while it is. */
    const hide = reveal(app, ids);
    /* The strips of what others started (a challenge, a team duel, a live
       round) are drawn when their news arrives, not with the home screen:
       drawn again now, they show what is being explained — and, after it,
       what was kept underneath until then. */
    const strips = () => {
      if (!ids.some((id) => STRIPS.includes(id))) return;
      if (!app.duelRun) renderDuelBar(app);
      if (!app.liveRun) renderLiveBar(app);
    };
    strips();
    let result = null;
    /** @type {any[]} */ const beats = [];
    /* Another feature's beat inside this moment (the leaderboard and the
       group's goal in the explanation of Einvígi, when they are there):
       on the screen while it plays, and explained once it has been shown —
       only then (review N1). */
    let hideMore = () => {};
    try {
      for (const b of momentBeats(st.path, moment)) {
        const own = b.feature && SHOWS[b.feature] ? SHOWS[b.feature](c) : null;
        beats.push(...(own || [c.here ? { ...b, open: false } : b]));
      }
      hideMore = reveal(app, othersIn(beats, ids));
      T.log.push({ moment, n: st.n, question: questionOpen(), here: !!c.here, scheduled: !!o.scheduled, beats: beats.length,
        features: [...new Set(beats.map((b) => b.feature).filter(Boolean))] });
      if (beats.length) result = await app.guide.play(beats);
    } finally {
      /* Shown is shown, also when it was closed with ✕: nobody is asked twice. */
      noteShown(app.S, full(), moment, today(), { scheduled: !!o.scheduled, free: HOW[ids[0]] === "now" });
      const reached = result ? result.results.length : 0;
      for (const f of othersIn(beats.slice(0, reached), ids)) markExplained(app.S, f, today());
      delete T.ctx[moment];
      hideMore();
      hide();
      strips();
      app.save();
      app.refresh();
      if (app.syncTabs) app.syncTabs();
    }
    for (const id of ids) if (AFTER[id]) AFTER[id](result);
    return true;
  }

  /** The features of these beats that are not the moment's own (`ids`). */
  function othersIn(beats, ids) {
    return [...new Set(beats.map((b) => b.feature).filter((f) => f && !ids.includes(f) && momentId(f) === `feature:${f}`))];
  }

  /** Is a question on the board that has not been answered? */
  function questionOpen() {
    return !!app.cur && typeof document !== "undefined" && !document.querySelector("#verdict .verdict:not(.neutral)");
  }

  /**
   * THE dispatcher: something a feature declares as its event has happened
   * (core/features.js `event`; reported through ui/feature-gate.js
   * `eventOK`). Returns what the queue's rules make of it:
   *   "open"    the feature is explained (or there is no guide): go on
   *   "silent"  not now — the thing works underneath, its surface stays away
   *   "queued"  its explanation waits for the app to be at rest
   *   "show"    it is being explained right here: show the surface
   * @param {string} name @param {object} [ctx]
   */
  function event(name, ctx) {
    if (!guided() || !app.S) return "open";
    const rec = app.S.guide;
    const had = rec && rec.pend ? Object.keys(rec.pend).length : 0;
    const r = fire(app.S, full(), name, today());
    if (r.state === "open" || !r.moment) return "open";
    if (ctx) T.ctx[r.moment] = { ...(T.ctx[r.moment] || {}), ...ctx };
    if (r.state === "queued") {
      if ((app.S.guide.pend ? Object.keys(app.S.guide.pend).length : 0) !== had) app.save();
      /* It may be due at once: the home screen may be what is up. */
      setTimeout(rest, 0);
      return "queued";
    }
    if (r.state !== "show") return "silent";
    if (T.here === r.moment) return "show";
    /* One thing at a time; and what a teacher started waits for the answer. */
    if (T.here || T.welcoming || (app.guide.busy() && !T.starting)) return "silent";
    if (HOW[/** @type {string} */ (r.feature)] === "now" && (questionOpen() || T.starting)) return "silent";
    T.here = r.moment;
    const hide = reveal(app, featuresOf(r.moment));
    /* After the caller has drawn what is to be pointed at. */
    setTimeout(async () => {
      try { await showMoment(/** @type {string} */ (r.moment), { here: true }); } finally { T.here = null; hide(); }
    }, 0);
    return "show";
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
        await showMoment(sc.before, { skill: sc.skill }, { scheduled: true });
        app.openView("practice");
        drawHome();
        /* What the moment led to (the practice duel) has the board now. */
        if (!atRest()) return;
      }
      /* A sitting with nothing to ask (features only): its moments are it. */
      if (!sc.practice) {
        if (sc.after) await showMoment(sc.after, { skill: sc.skill }, { scheduled: true });
        if (!atRest()) return;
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
    if (g.away) return;
    /* Round 1 on the first sitting's first question; round 2 on the first
       question of the first later sitting with nothing before its practice
       (core/guide-flow.js `partsRound`, core/guide-tuning.js QUESTION_PARTS). */
    const round = partsRound(app.S, where());
    if (round) T.parts = { at: "before", round };
  }

  /** A question of the session is on the board. */
  function questionShown() {
    if (!T.parts || T.parts.at !== "before" || !app.run || !app.run.guide) return;
    T.parts = { ...T.parts, at: "after" };
    const beats = partBeats("before", T.parts.round).filter((b) => app.guide.find(b.target));
    if (beats.length) app.guide.play(beats.map((b) => ({ ...b, open: false })));
  }

  /** A question has ended: its verdict is under it. */
  function questionEnded() {
    markQuestionParts();
    if (!T.parts || T.parts.at !== "after" || !app.run || !app.run.guide) return;
    const round = T.parts.round;
    T.parts = null;
    noteOffered(app.S, round === 1 ? "parts" : "parts2", today());
    app.save();
    const beats = partBeats("after", round).filter((b) => app.guide.find(b.target));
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
    /* Where to change it is said once Stillingar has been explained. */
    const change = featureOn(app, "stillingar") ? ` ${Y.change}` : "";
    const r = await app.guide.card({
      title: fillText(higher ? Y.higherTitle : Y.suggestTitle, { y: year }),
      text: fillText(higher ? Y.higherText : Y.suggestText, { y: year }) + change,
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
        await showMoment(g.after, { skill: g.skill }, { scheduled: true });
      }
      if (counted && atRest()) await maybeYear();
    } finally { T.starting = false; }
    /* What the moment led to (the practice duel) has the board now. */
    if (!atRest()) { app.runDone = null; return; }
    goHome();
  }

  /* ---- at rest ------------------------------------------------------------------------------ */

  /** The moment as core/guide-queue.js `restful` judges it. */
  function momentNow() {
    const doc = document;
    const practice = $("view-practice");
    return {
      busy: !atRest(), question: !!app.cur,
      playing: T.welcoming || T.starting || !!T.here || app.guide.busy(),
      modal: !!doc.querySelector(".scrim, .sheet, #toast"),
      board: practice && !practice.hidden && !app.runDone && doc.querySelector("#task .runpick") ? "picker" : "other",
    };
  }

  /** The last guided sitting is done and the closing has not been shown. */
  const closingDue = (st) => st.on && st.finished && !!st.path && st.path.m > 0 && !wasOffered(app.S, "closing");

  /**
   * The end of the guide: a closing card on the finished map, the one badge
   * of Námsleiðin, and — when it is so — the sentence that new types keep
   * arriving (core/guide-flow.js `closingText`).
   */
  async function closing() {
    const st = where();
    if (!closingDue(st)) return false;
    noteOffered(app.S, "closing", today());
    const won = app.sess ? checkBadges({ ...badgeContext(app.S, app.sess), when: "guide", guideDone: true },
      app.S.badges, app.sess.badgeAwards, undefined, (app.S.periods ||= {})) : [];
    won.forEach((b) => app.awardBadge(b, today()));
    app.save();
    app.refresh();
    const badge = won[0] ? [fillText(C.badge, { badge: `${won[0].ico} „${won[0].nm}“` })] : [];
    await app.guide.map({
      path: st.path, standing: mapStanding(app.S, st), title: C.title,
      text: [...closingText(st), ...badge], next: C.next,
    });
    /* …and where everything can be looked up from now on (#284). */
    if (app.guide.find("header.lookup")) await app.guide.spotlight("header.lookup", { title: TEXTS.lookup.title, text: C.lookup });
    return true;
  }

  /**
   * The home screen has been drawn (ui/session.js `renderPicker`): the app
   * is at rest, which is where what waited is shown. One thing: the oldest
   * moment that waits, if this sitting has room for it (core/guide-queue.js
   * `dueAtRest`); else the year if it is due; else the closing of the guide.
   */
  function rest() {
    if (!guided() || !app.S || !restful(momentNow())) return;
    const st = where();
    if (!st.on || !st.path) return;
    const due = dueAtRest(app.S, full(), today());
    const year = !due && yearDue(app.S, st);
    if (!due && !year && !closingDue(st)) return;
    T.starting = true;
    /* After the screen that called is drawn, never in the middle of it. */
    setTimeout(async () => {
      let shown = false;
      try {
        T.starting = false;
        if (!restful(momentNow())) return;
        T.starting = true;
        if (due) shown = await showMoment(due);
        else {
          /* The year is asked once; with nothing to offer that was the once
             and nothing was shown, so the closing is not kept waiting for
             the next time the home screen is drawn (review: a pupil with
             every sitting done got no closing card at load). */
          if (year) shown = await maybeYear();
          if (!shown) shown = await closing();
        }
      } finally { T.starting = false; }
      /* Back home, drawn with what has just opened — unless what was shown
         led somewhere (the practice duel). */
      if (shown && atRest()) { app.openView("practice"); drawHome(); }
    }, 0);
  }

  /**
   * The map of the pupil's journey as an element, for a page that holds it
   * (Leiðarvísir, #284) once it has left the home screen; null for a pupil
   * with no guide to show (no record, or everything opened).
   * @param {{ compact?: boolean, heading?: string, level?: number, scroll?: boolean }} [opts]
   */
  function journey(opts = {}) {
    const st = where();
    if (!st.on || !st.path || !app.guide) return null;
    return app.guide.mapElement(st.path, mapStanding(app.S, st), opts);
  }

  watchGates(app);

  /** The name of a flokkur, for the screens that draw a sitting. */
  const skillName = (id) => { const s = id ? skillById(id) : null; return s ? s.nm : ""; };

  return {
    maybeStart, welcome, begin, startPractice, showMoment, afterSummary, maybeYear,
    runStarted, questionShown, questionEnded, runOver, viewOpened, atRest: rest,
    event, journey, closing,
    /** A feature's own explanation as beats, or null if it has none or
        nothing to point at just now. It changes nothing: Leiðarvísir's
        "Sýna mér" plays it again (ui/leidarvisir.js). */
    shows: (id, ctx = {}) => { try { return SHOWS[id] ? SHOWS[id](ctx) : null; } catch { return null; } },
    /** Put every `data-feature` element in step (after the state changed). */
    sync: () => syncGates(app),
    /** The moments shown since the page opened, in order: for the tests. */
    log: () => T.log.slice(),
    /** Is anything of the first run or of a sitting's beats on the screen? */
    active: () => T.welcoming || T.starting || !!T.here || !!(app.guide && app.guide.busy()),
    reading: () => !!T.reading,
    skillName,
  };
}
