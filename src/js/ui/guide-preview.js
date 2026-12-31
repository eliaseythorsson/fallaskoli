/* The administrator's preview of Námsleiðin (#285, spec #278 section 6):
   the owner's tool for testing the guide one sitting at a time.

   It is reached two ways:

     - on a server, by the administrator: the button at the bottom of
       Stillingar (ui/guide-controls.js);
     - opened from a file, with no server: `?guide=preview` after the
       address,  dist/fallaskoli-v<version>.html?guide=preview

   and it is a small panel in the corner of the page. Without either, this
   file puts nothing on the page.

   ---- a throwaway pupil at any point of any year ------------------------------

   Choose a year (8, 9, 10) and a point — a sitting of the guided part, or
   past the last one a session of Ný tegund í dag — and press "Setja
   prufunemanda hér". The program is then in the hands of a THROWAWAY pupil
   who stands exactly there: a new pupil of that year whose record says the
   sittings before that point were played and their moments explained
   (core/guide-control.js `throwawayPupil`, made with the record's own
   writers). Everything the program shows — the map, the gate, the picker,
   the labels of the Færnikort, the sitting itself — is what that pupil
   would see, because it is all read from `app.S` like any pupil's — and
   the guide plays for it exactly as for a pupil (ui/sitting.js `guided`):
   the welcome at point 0, the moments before and after, explanations
   triggered by events, what waits for rest, the closing card, the gates.
   Only saving is off. "Spila næsta kynningaráfanga" starts the sitting that is next from
   its first beat (or, past the guided part, a mixed session carrying the
   day's new types).

   NOTHING OF IT IS SAVED. While the preview is on, `app.save` does nothing:
   no write to the browser's storage, none to the server, so nothing to
   sync. The real progress is saved in full before the swap (and the swap
   is refused while the server has not confirmed it), kept aside untouched,
   and put back by "Hætta forskoðun" — or simply by reloading the page,
   which starts from what is saved. Answers given as the throwaway pupil
   are not sent to the calibration count either.

   For the code that builds on `S.guide` (the sitting, #282): there is
   nothing to do. To put a state up from a test or the console:

       await app.guidePreview.enter(8, 4)   // year 8, four sittings done
         → { ok: true, year, n, m, extra, max, line }
         → { ok: false, why: "year" | "unsaved" | "busy" }
       app.guidePreview.active               // { year, n, m, extra, max } or null
       app.guidePreview.leave()              // the real progress back; true if one was on
       app.guidePreview.points(8)            // { m, extra, max }: how far `n` can go
       app.guidePreview.open() / .close()    // the panel

   `n` is the number of steps DONE: 0 … m−1 puts the pupil before sitting
   n+1; m is the end of the guided part; m+k is k sessions of Ný tegund í dag
   later; max is when nothing is left to arrive.

   ---- the player's tools, as before (#281) -------------------------------------

     - the map of the journey for the year and point chosen, whole in a
       dialog (the compact one is the home screen's own, of the throwaway
       pupil);
     - a spotlight on every target a feature declares, one after another
       (a target that is not on the screen comes as a card, as it would for
       a pupil);
     - a card with a real question of a type on the path.

   These only show; they need no throwaway pupil and change nothing.

   The panel's own words are for whoever is testing, not for a pupil. */

import { computePath } from "../core/guide.js";
import { standingAfter, mapModel } from "../core/guide-map.js";
import { createPolicy, presetPolicy } from "../core/policy.js";
import { FEATURES } from "../core/features.js";
import { TEXTS } from "../core/guide-tuning.js";
import { catalogueEntry } from "../core/catalogue.js";
import { fullPolicy, newSession, todayKey } from "../core/state.js";
import { standing } from "../core/guide-record.js";
import { throwawayPupil, previewPoints } from "../core/guide-control.js";
import { mapStanding } from "../core/guide-flow.js";
import { planSitting } from "../core/today.js";
import { TOPIC } from "../core/run.js";
import { targetOf } from "./guide-targets.js";
import { redrawAll } from "./guide-controls.js";

const YEARS = [8, 9, 10];

/** Is the preview asked for by the address? Also read by app.js before the first run. */
export const previewAsked = () => typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("guide") === "preview";

/* The tester's own progress on a page opened with `?guide=preview` meets no
   guide (its first run would cover the panel): ui/sitting.js `guided` asks
   `previewAsked`. The throwaway pupil meets all of it. */

/** The spotlights of every declared target, as beats for `guide.play`. */
export function targetBeats() {
  return FEATURES.map((f) => ({
    kind: "spotlight", target: f.target,
    title: TEXTS.features[f.id].nm, text: TEXTS.features[f.id].text,
    eyebrow: `${f.target} · ${(targetOf(f.target) || {}).when || "?"}`,
  }));
}

/** What a point is called in the list: the step that is next there. */
export function pointLabel(n, { m, max }) {
  if (n < m) return `Kynningaráfangi ${n + 1} af ${m}`;
  if (n >= max) return "Allt komið (ekkert nýtt eftir)";
  return `Ný tegund í dag, ${n - m + 1}. hópur af ${max - m}`;
}

/**
 * The preview: what it can do, and (when the address asks) its panel.
 * @param {any} app  the program (app.js); `app.guide` is the player
 * @returns {?object} see the head; null when there is no player
 */
export function wireGuidePreview(app) {
  if (!app.guide) return null;
  const guide = app.guide;
  const el = (tag, attrs = {}, ...kids) => {
    const x = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "text") x.textContent = v; else if (k === "class") x.className = v; else x.setAttribute(k, v === true ? "" : v);
    }
    x.append(...kids.filter(Boolean));
    return x;
  };

  /* ---- the throwaway pupil ---- */

  /** The real progress and what was switched off, while a preview is on. */
  let real = null;
  /** @type {?{ year: number, n: number, m: number, extra: number, max: number }} */
  let active = null;
  const POINTS = new Map();
  const points = (year) => {
    if (!POINTS.has(year)) POINTS.set(year, previewPoints(year));
    return POINTS.get(year);
  };

  /** Hand the program a state: nothing running, a new session, all drawn again. */
  function put(S) {
    guide.close();
    app.S = S;
    app.run = null; app.runDone = null; app.streak = null; app.streakOffer = null;
    app.drill = null; app.drillOffer = null; app.drillDone = null;
    app.sess = newSession(S);
    redrawAll(app);
  }

  async function enter(year, n) {
    const t = throwawayPupil(Number(year), n, todayKey());
    if (!t) return { ok: false, why: "year" };
    /* A duel or a live round is with other people: not to be dropped. */
    if (app.duelRun || app.liveRun) return { ok: false, why: "busy" };
    if (!real) {
      /* The real progress, saved whole before it is put aside. */
      await app.save(true);
      if (!app.isSaved()) return { ok: false, why: "unsaved" };
      real = { S: app.S, save: app.save, calInfo: app.calInfo };
      app.save = () => Promise.resolve();
      app.calInfo = null;
    }
    /* The tester's own name and reading settings; nothing else of theirs. */
    t.S.profile = { ...real.S.profile };
    t.S.settings = { ...t.S.settings, ...real.S.settings };
    t.S.goal = real.S.goal;
    active = { year: Number(year), n: t.n, m: t.m, extra: t.extra, max: t.max };
    put(t.S);
    app.fillLearning();
    state.year = active.year; state.done = active.n;
    sync();
    /* As for a pupil: a throwaway pupil at the very start is welcomed
       (ui/sitting.js); what waits for rest is shown by the home screen. */
    if (app.sitting) app.sitting.maybeStart({ askYear: true });
    return { ok: true, ...active, line: lineNow() };
  }

  function leave() {
    if (!real) return false;
    const was = real;
    real = null; active = null;
    app.save = was.save;
    app.calInfo = was.calInfo;
    put(was.S);
    sync();
    return true;
  }

  /** The line of the pupil the program now holds ("Kynningaráfangi 5 af 19 · Næst: …"). */
  function lineNow() {
    const st = standing(app.S, fullPolicy(app.S), todayKey());
    if (!st.on || !st.path) return "";
    return mapModel(st.path, mapStanding(app.S, st)).line;
  }

  /** Start what is next for the throwaway pupil: the next sitting from its
      first beat, as the home screen's main button starts it (the moment
      before, the Lesefni offer, then the practice); past the guided part, a
      mixed session carrying the day's new types. */
  function play() {
    if (!active) return false;
    const plan = planSitting(app.S, fullPolicy(app.S), todayKey());
    app.openView("practice");
    if (plan && plan.guide && plan.guide.kind === "sitting" && app.sitting) {
      guide.close();
      app.run = null; app.runDone = null;
      app.next();
      app.sitting.begin();
    } else if (plan) app.startRun(TOPIC.GUIDE, plan.n, null, { guide: plan.guide, plan });
    else app.startRun(TOPIC.MIXED, 10);
    return true;
  }

  /* ---- the look-only tools: a path and a standing for the year and point chosen ---- */

  const state = { year: 8, done: 2, path: null, standing: null };
  let panel = null, yearSel, pointSel, typeSel, note, status, enterBtn, playBtn, leaveBtn;

  function compute() {
    state.path = computePath(createPolicy(null, presetPolicy(state.year)));
    const pts = points(state.year);
    state.done = Math.max(0, Math.min(pts.max, state.done));
    state.standing = standingAfter(state.path, Math.min(state.done, state.path.m));
  }

  /** The panel's fields and lines, from `state` and `active`. */
  function sync() {
    compute();
    if (!panel) return;
    const pts = points(state.year);
    yearSel.value = String(state.year);
    pointSel.replaceChildren(...Array.from({ length: pts.max + 1 }, (_, n) =>
      el("option", { value: String(n), text: pointLabel(n, pts) })));
    pointSel.value = String(state.done);
    note.textContent = mapModel(state.path, state.standing).line;
    const types = [...state.path.sittings.flatMap((s) => s.types), ...state.path.rest.flatMap((g) => g.types)];
    const next = state.path.sittings[state.done];
    const keep = next && next.types[0] ? next.types[0] : types[0];
    typeSel.replaceChildren(...types.map((id) => el("option", { value: id, text: `${(catalogueEntry(id) || {}).nm || id} (${id})` })));
    if (keep) typeSel.value = keep;
    panel.classList.toggle("is-on", !!active);
    status.textContent = active
      ? `Prufunemandi: ${active.year}. bekkur · ${pointLabel(active.n, active)}. Ekkert vistast.`
      : "Þín eigin framvinda er á skjánum.";
    enterBtn.textContent = active ? "Færa prufunemanda hingað" : "Setja prufunemanda hér";
    playBtn.hidden = !active;
    /* What it starts: a guided sitting, or past the guided part a lota (the
       owner's D8: a guided sitting is never called a lota). */
    playBtn.textContent = active && active.n >= active.m ? "Spila næstu lotu" : "Spila næsta kynningaráfanga";
    leaveBtn.hidden = !active;
  }

  const showMap = () => { if (!state.path) compute(); return guide.map({ path: state.path, standing: state.standing, next: TEXTS.player.close }); };
  const showCard = () => (typeSel || open()) && guide.card({
    title: (catalogueEntry(typeSel.value) || {}).nm || typeSel.value,
    text: "Svona lítur ný tegund spurninga út. Í sýnidæminu sést hvernig slíkri spurningu er svarað.",
    preview: { type: typeSel.value }, next: TEXTS.player.read, alt: TEXTS.player.skip,
  });

  const WHY = {
    unsaved: "Framvindan þín er ekki öll vistuð enn. Reyndu aftur eftir augnablik.",
    busy: "Ljúktu einvíginu eða lifandi umferðinni fyrst.",
    year: "Þessi bekkur er ekki til.",
  };

  function build() {
    const btn = (text, fn, cls = "ghost") => { const b = el("button", { type: "button", class: cls, text }); b.onclick = fn; return b; };
    yearSel = el("select", { "aria-label": "Bekkur" },
      ...YEARS.map((y) => el("option", { value: String(y), text: `${y}. bekkur` })));
    pointSel = el("select", { "aria-label": "Hvar á leiðinni", class: "gpv-point" });
    typeSel = el("select", { "aria-label": "Tegund spurningar" });
    note = el("span", { class: "gpv-note" });
    status = el("p", { class: "gpv-status", role: "status" });
    enterBtn = btn("Setja prufunemanda hér", async () => {
      enterBtn.disabled = true;
      const r = await enter(state.year, state.done);
      enterBtn.disabled = false;
      if (!r.ok) status.textContent = WHY[r.why] || "Þetta gekk ekki.";
    }, "go gpv-enter");
    playBtn = btn("", play, "ghost gpv-play");
    leaveBtn = btn("Hætta forskoðun", leave, "ghost gpv-leave");
    /* Folded, the panel is a small chip in the corner — its name and the
       button that unfolds it — so that a phone's screen is the pupil's
       (review nit: unfolded it covers about a third of a 390 px screen). */
    const fold = btn("Minnka", () => {
      const min = panel.classList.toggle("is-min");
      fold.textContent = min ? "Stækka" : "Minnka";
      fold.setAttribute("aria-expanded", String(!min));
    }, "ghost gpv-fold");
    fold.setAttribute("aria-expanded", "true");
    const shut = btn("Loka", close, "ghost gpv-shut");

    yearSel.onchange = () => { state.year = Number(yearSel.value); sync(); };
    pointSel.onchange = () => { state.done = Number(pointSel.value) || 0; sync(); };

    panel = el("aside", { class: "gpv", "aria-label": "Forskoðun Námsleiðarinnar" },
      el("div", { class: "gpv-head" }, el("b", {}, el("span", { class: "gpv-long", text: "Námsleiðin · " }), "forskoðun"), fold, shut),
      status,
      el("div", { class: "gpv-body" },
        el("div", { class: "gpv-row" },
          el("label", {}, "Bekkur ", yearSel),
          el("label", {}, "Staður ", pointSel),
          note),
        el("div", { class: "gpv-row" }, enterBtn, playBtn, leaveBtn),
        el("div", { class: "gpv-row gpv-tools" },
          btn("Kortið", showMap),
          btn("Kastljós á hvert mark", () => guide.play(targetBeats())),
          el("label", {}, "Tegund ", typeSel),
          btn("Spjald með spurningu", showCard))));
  }

  function open() {
    if (!panel) build();
    if (!panel.isConnected) document.body.appendChild(panel);
    panel.hidden = false;
    sync();
    return true;
  }

  /** Put the panel away. A preview that is on is left first: with no panel
      there would be nothing on the page saying whose progress this is. */
  function close() {
    leave();
    if (panel) panel.remove();
  }

  if (previewAsked()) open();

  return {
    enter, leave, play, points, open, close,
    get active() { return active ? { ...active } : null; },
    get shown() { return !!panel && panel.isConnected; },
    get path() { if (!state.path) compute(); return state.path; },
    get standing() { if (!state.path) compute(); return state.standing; },
    /** The year and point the look-only tools show. @param {number} year @param {number} done */
    set(year, done) { state.year = year; state.done = done; sync(); },
    showMap, showCard,
  };
}
