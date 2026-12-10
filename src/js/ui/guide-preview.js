/* Námsleiðin's player, to be looked at without the rest of the guide (#281).

   Open the program with `?guide=preview` after its address:

       dist/fallaskoli-v<version>.html?guide=preview

   and a small panel stands in the corner. It computes the path for the year
   chosen, puts a throwaway standing on it ("so many sittings done") and
   shows, with the real player (ui/guide.js) on the real page:

     - the map of the journey, compact above the board and whole in a dialog;
     - a spotlight on every target a feature declares, one after another
       (a target that is not on the screen comes as a card, as it would for
       a pupil);
     - a card with a real question of a type on the path.

   Nothing is saved and nothing of the pupil's is changed. Without the flag
   this file does nothing at all. The administrator's preview (#285) will
   take its place; it is kept simple.

   The panel's own words are for whoever is testing, not for a pupil. */

import { computePath } from "../core/guide.js";
import { standingAfter, mapModel } from "../core/guide-map.js";
import { createPolicy, presetPolicy } from "../core/policy.js";
import { FEATURES } from "../core/features.js";
import { TEXTS } from "../core/guide-tuning.js";
import { catalogueEntry } from "../core/catalogue.js";
import { targetOf } from "./guide-targets.js";

const YEARS = [8, 9, 10];

/** Is the preview asked for? Also read by app.js before the first run. */
export const previewAsked = () => typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("guide") === "preview";

/* The old first run would cover the page of a pupil with nothing answered. */
if (previewAsked()) /** @type {any} */ (window).FALLASKOLI_NO_TOUR = true;

/** The spotlights of every declared target, as beats for `guide.play`. */
export function targetBeats() {
  return FEATURES.map((f) => ({
    kind: "spotlight", target: f.target,
    title: TEXTS.features[f.id].nm, text: TEXTS.features[f.id].text,
    eyebrow: `${f.target} · ${(targetOf(f.target) || {}).when || "?"}`,
  }));
}

/**
 * Put the panel on the page, if the address asks for it.
 * @param {{ guide: ReturnType<typeof import("./guide.js").createGuide> }} app
 * @returns {?object} what the panel can do, for a test: { path, standing, set }
 */
export function wireGuidePreview(app) {
  if (!previewAsked() || !app.guide) return null;
  const guide = app.guide;
  const el = (tag, attrs = {}, ...kids) => {
    const x = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") x.textContent = v; else if (k === "class") x.className = v; else x.setAttribute(k, v);
    }
    x.append(...kids);
    return x;
  };
  const state = { year: 8, done: 2, path: null, standing: null };

  const yearSel = el("select", { "aria-label": "Bekkur" },
    ...YEARS.map((y) => el("option", { value: String(y), text: `${y}. bekkur` })));
  const doneIn = el("input", { type: "number", min: "0", value: "2", "aria-label": "Lotur búnar" });
  const typeSel = el("select", { "aria-label": "Tegund spurningar" });
  const note = el("span", { class: "gpv-note" });
  const btn = (text, fn) => { const b = el("button", { type: "button", class: "ghost", text }); b.onclick = fn; return b; };
  const home = el("div", { class: "gpv-home" });

  function compute() {
    state.path = computePath(createPolicy(null, presetPolicy(state.year)));
    state.done = Math.max(0, Math.min(state.path.m, state.done));
    state.standing = standingAfter(state.path, state.done);
    doneIn.max = String(state.path.m);
    doneIn.value = String(state.done);
    const model = mapModel(state.path, state.standing);
    note.textContent = model.line;
    const types = [...state.path.sittings.flatMap((s) => s.types), ...state.path.rest.flatMap((g) => g.types)];
    const next = state.path.sittings[state.done];
    const keep = next && next.types[0] ? next.types[0] : types[0];
    typeSel.replaceChildren(...types.map((id) => el("option", { value: id, text: `${(catalogueEntry(id) || {}).nm || id} (${id})` })));
    if (keep) typeSel.value = keep;
    /* The compact map, where the home screen will have it: over the board. */
    home.replaceChildren(guide.mapElement(state.path, state.standing, { compact: true, onOpen: showMap }));
  }
  const showMap = () => guide.map({ path: state.path, standing: state.standing, next: TEXTS.player.close });
  const showCard = () => guide.card({
    title: (catalogueEntry(typeSel.value) || {}).nm || typeSel.value,
    text: "Svona lítur ný tegund spurninga út. Sýnidæmið sýnir hvernig hún er leyst.",
    preview: { type: typeSel.value }, next: TEXTS.player.read, alt: TEXTS.player.skip,
  });

  yearSel.onchange = () => { state.year = Number(yearSel.value); compute(); };
  doneIn.onchange = () => { state.done = Number(doneIn.value) || 0; compute(); };

  const panel = el("aside", { class: "gpv", "aria-label": "Forskoðun Námsleiðarinnar" },
    el("b", { text: "Námsleiðin · forskoðun" }),
    el("label", {}, "Bekkur ", yearSel),
    el("label", {}, "Lotur búnar ", doneIn),
    note,
    btn("Kortið", showMap),
    btn("Kastljós á hvert mark", () => guide.play(targetBeats())),
    el("label", {}, "Tegund ", typeSel),
    btn("Spjald með spurningu", showCard));
  document.body.appendChild(panel);
  const board = document.querySelector("#view-practice .blackboard");
  if (board && board.parentNode) board.parentNode.insertBefore(home, board);
  compute();

  return {
    get path() { return state.path; },
    get standing() { return state.standing; },
    /** @param {number} year @param {number} done */
    set(year, done) { state.year = year; state.done = done; yearSel.value = String(year); compute(); },
    showMap, showCard,
  };
}
