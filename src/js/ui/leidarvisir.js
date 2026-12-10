/* Leiðarvísir: the pupil's look-up page for how the program works (#284,
   spec section 8). It replaces what "Sýna kynninguna aftur" was.

   The page is DRAWN from core/guide-lookup.js `lookupModel`, which is
   worked out from the same declarations as the guide: the features
   (core/features.js), the question types (core/catalogue.js) and the one
   tuning file (core/guide-tuning.js). Nothing about a feature or a type is
   written here, so the page cannot go stale. Its words are TEXTS.lookup.

   ---- where it is ---------------------------------------------------------------

   A view of its own (`#view-lookup`, app.js `VIEWS`) with NO tab: six tabs
   fill a 390 px phone exactly. Every pupil reaches it from two calm places,
   with or without a guide record:

     the header   the button "Leiðarvísir" under the program's name
                  (`#lookup-open`, `data-guide="header.lookup"`: the guide
                  can point at it)
     Stillingar   the first thing on the tab (`#lookup-entry`)

   and the program from `app.leidarvisir.open({ section })`.

   ---- the interface (`app.leidarvisir`) -----------------------------------------

     open({ section?, query? })   open the page; `section` is "app", "types"
                                  or "path" (scrolled to, its heading
                                  focused); `query` fills the search box
     close()                      back to the tab that was open before
     isOpen()
     render()                     draw it again (app.js `DRAW.lookup`)
     model()                      the model the page shows now, unfiltered
     replay(featureId)            "Sýna mér": leave the page, go to the
                                  feature's place and play its explanation.
                                  → Promise<boolean> (false: not open for
                                  the pupil, or nothing to play)
     example(typeId, { seed? })   "Sýna dæmi": a real question of the type
                                  with its worked example, in a card of the
                                  player. → Promise<{ how, shown }>

   NEITHER ACTION CHANGES THE PUPIL'S STATE. `replay` plays beats through
   the player (ui/guide.js `play`) and never calls `markExplained`; a
   feature that is not open for the pupil is not played at all. `example`
   is the player's card preview — the type's own builder and renderer, look
   only, no effects applied — so an unmet type's example can be read ahead
   without the type becoming met or its worked example counting as seen.
   tools/leidarvisir-test.mjs holds both byte for byte.

   The page is built with elements, never from strings. */

import { TEXTS } from "../core/guide-tuning.js";
import { fillText } from "../core/guide.js";
import { featureOpen } from "../core/guide-record.js";
import { momentBeats } from "../core/guide-flow.js";
import { lookupModel, filterLookup, foundText } from "../core/guide-lookup.js";
import { fullPolicy, todayKey } from "../core/state.js";
import { TARGETS } from "./guide-targets.js";
import { hideTip } from "./dom.js";

const T = TEXTS.lookup;
const VIEW = "lookup";
/** The sections, in the order of the page. */
const SECTIONS = /** @type {const} */ (["app", "types", "path"]);

/**
 * What "Sýna mér" plays for a feature: the player's beats. THE one place
 * that says so. Now the generic beat (the feature's own name, explanation
 * and spotlight target, core/guide-flow.js `momentBeats`); when the
 * per-feature explanations of ui/sitting.js `SHOWS` (#283) can be had
 * without marking the moment explained, this is the line to switch.
 * @param {any} app @param {string} featureId
 */
const beatsOf = (app, featureId) => {
  const own = app.sitting && app.sitting.shows ? app.sitting.shows(featureId) : null;
  return own && own.length ? own : momentBeats(null, `feature:${featureId}`);
};

/**
 * @param {string} tag @param {Record<string, any>} [attrs] @param {...(Node|string|null|false|undefined)} kids
 * @returns {HTMLElement}
 */
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

const STATE_CLASS = { open: "", explained: "is-open", met: "is-open", sitting: "is-later", soon: "is-later",
  event: "is-later", later: "is-later", today: "is-later", door: "is-later", never: "is-later" };

/** @param {string} state @param {string} text */
const stateEl = (state, text) => (text ? h("span", { class: `lv-state ${STATE_CLASS[state] || ""}`, text }) : null);

/**
 * @param {any} app  the program (app.js)
 */
export function createLeidarvisir(app) {
  let query = "";
  /** The flokkar that are unfolded (ids). */
  const unfolded = new Set();
  /** The view that was open before the page. */
  let cameFrom = "practice";
  /** @type {?import("../core/guide-lookup.js").LookupModel} */
  let shown = null;

  const root = () => document.getElementById(VIEW);
  const viewEl = () => document.getElementById("view-" + VIEW);
  const isOpen = () => { const v = viewEl(); return !!v && !v.hidden; };
  const model = () => lookupModel(app.S, fullPolicy(app.S), todayKey(), { targets: TARGETS });

  /* ---- the two actions ---- */

  async function replay(featureId) {
    if (!app.guide || !featureOpen(app.S, featureId)) return false;
    const beats = beatsOf(app, featureId);
    if (!beats.length) return false;
    /* Leave the page for the feature's place — but never in the middle of
       a session, where the question has the screen (the player then shows
       the explanation as a card). */
    if (!document.body.classList.contains("insession")) {
      const at = app.guide.where(beats[0].target);
      if (isOpen() || at.view) app.openView(at.view || (cameFrom === VIEW ? "practice" : cameFrom));
    }
    await app.guide.play(beats.map((b) => ({ ...b, eyebrow: T.title })));
    return true;
  }

  async function example(typeId, { seed = 1 } = {}) {
    if (!app.guide) return { how: "closed", shown: false };
    const all = (shown || model()).skills.flatMap((s) => s.types);
    const t = all.find((x) => x.id === typeId) || { id: typeId, name: typeId, text: "" };
    let k = seed, how = "alt", any = false;
    while (how === "alt") {
      const can = !!app.guide.preview(typeId, { seed: k });
      any = any || can;
      ({ how } = await app.guide.card({
        eyebrow: T.exampleEyebrow, title: t.name,
        text: can ? [t.text] : [t.text, T.noExample].filter(Boolean),
        preview: can ? { type: typeId, seed: k } : null,
        next: T.back, alt: can ? T.another : null,
      }));
      k++;
    }
    return { how, shown: any };
  }

  /* ---- the page ---- */

  function featureGroupEl(g) {
    return h("li", { class: `lv-group ${STATE_CLASS[g.state] || ""}`, "data-moment": g.moment, "data-state": g.state },
      /* `data-lv`, not `data-feature`: that one belongs to the gate
         (ui/feature-gate.js), which would hide the row of a feature not
         yet explained — and this page lists them all. */
      ...g.features.map((f, i) => h("div", { class: "lv-item", "data-lv": f.id },
        h("div", { class: "lv-item-b" },
          h("h4", { class: "lv-name" }, h("span", { text: f.name }), i === 0 ? " " : null, i === 0 ? stateEl(g.state, g.stateText) : null),
          h("p", { class: "lv-text", text: f.text }),
          f.whereText ? h("p", { class: "lv-where", text: f.whereText }) : null),
        f.show ? h("button", { type: "button", class: "ghost small lv-act", "data-show": f.id,
          "aria-label": fillText(T.showSaid, { what: f.name }), text: T.show,
          onclick: () => replay(f.id) }) : null)));
  }

  function typeEl(t) {
    return h("li", { class: `lv-item lv-type ${STATE_CLASS[t.state] || ""}`, "data-type": t.id, "data-state": t.state },
      h("div", { class: "lv-item-b" },
        h("h5", { class: "lv-name" }, h("span", { text: t.name }), " ", stateEl(t.state, t.stateText)),
        t.text ? h("p", { class: "lv-text", text: t.text }) : null),
      h("button", { type: "button", class: "ghost small lv-act", "data-example": t.id,
        "aria-label": fillText(T.exampleSaid, { what: t.name }), text: T.example,
        onclick: () => example(t.id) }));
  }

  function skillEl(s, searching) {
    const open = searching || unfolded.has(s.skill);
    const id = `lv-skill-${s.skill}`;
    const list = h("ul", { class: "lv-list", id, hidden: !open }, ...s.types.map(typeEl));
    const btn = h("button", { type: "button", class: "lv-fold", "aria-expanded": open ? "true" : "false", "aria-controls": id,
      onclick: () => {
        const now = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", now ? "true" : "false");
        list.hidden = !now;
        if (!searching) { if (now) unfolded.add(s.skill); else unfolded.delete(s.skill); syncAll(); }
      } },
    s.ico ? h("span", { class: "lv-ico", "aria-hidden": "true", text: s.ico }) : null,
    h("span", { class: "lv-fold-n", text: s.name }),
    h("span", { class: "lv-fold-c", text: searching
      ? (s.types.length === 1 ? T.countOne : fillText(T.count, { n: s.types.length })) : s.countText }),
    h("span", { class: "lv-chev", "aria-hidden": "true", text: "›" }));
    return h("div", { class: "lv-skill", "data-skill": s.skill }, h("h4", { class: "lv-skill-h" }, btn), list);
  }

  /** The words of "Opna alla flokka" / "Loka öllum flokkum", as things stand. */
  function syncAll() {
    const b = /** @type {?HTMLElement} */ (document.getElementById("lv-all"));
    if (!b || !shown) return;
    const all = shown.skills.length > 0 && shown.skills.every((s) => unfolded.has(s.skill));
    b.textContent = all ? T.closeAll : T.openAll;
    b.dataset.all = all ? "1" : "0";
  }

  function sectionHead(key, lead) {
    return [h("h3", { class: "lv-h", id: `lv-h-${key}`, tabindex: "-1", text: T.sections[key] }),
      lead ? h("p", { class: "lv-sub", text: lead }) : null];
  }

  /** Everything under the search box: drawn again whenever the query changes. */
  function drawBody() {
    const body = document.getElementById("lv-body");
    if (!body) return;
    const full = (shown = model());
    const searching = query.trim() !== "";
    const m = searching ? filterLookup(full, query) : full;
    const found = document.getElementById("lv-found");
    if (found) found.textContent = searching ? foundText(m) : "";
    const parts = [];
    if (m.features.length) {
      parts.push(h("section", { class: "lv-sec", id: "lv-app", "aria-labelledby": "lv-h-app" },
        ...sectionHead("app", searching ? "" : T.appLead),
        h("ul", { class: "lv-list lv-features" }, ...m.features.map(featureGroupEl))));
    }
    if (m.skills.length) {
      parts.push(h("section", { class: "lv-sec", id: "lv-types", "aria-labelledby": "lv-h-types" },
        ...sectionHead("types", searching ? "" : T.typesLead),
        searching ? null : h("p", { class: "lv-tools" }, h("button", { type: "button", class: "ghost small", id: "lv-all",
          onclick: () => {
            const all = full.skills.every((s) => unfolded.has(s.skill));
            if (all) unfolded.clear(); else full.skills.forEach((s) => unfolded.add(s.skill));
            drawBody();
            const again = document.getElementById("lv-all");
            if (again) again.focus({ preventScroll: true });
          } })),
        h("div", { class: "lv-skills" }, ...m.skills.map((s) => skillEl(s, searching)))));
    }
    if (!searching && (m.map || m.note)) {
      parts.push(h("section", { class: "lv-sec", id: "lv-path", "aria-labelledby": "lv-h-path" },
        ...sectionHead("path", m.map ? T.pathLead : ""),
        m.map ? app.guide.mapElement(m.map.path, m.map.standing, { heading: false, level: 3 })
          : h("p", { class: "lv-note", text: m.note })));
    }
    body.replaceChildren(...parts);
    /* The row that jumps to a section offers only the sections there are. */
    for (const key of SECTIONS) {
      const b = document.querySelector(`#lv-jump [data-section="${key}"]`);
      if (b) /** @type {HTMLElement} */ (b).hidden = !document.getElementById(`lv-${key}`);
    }
    syncAll();
  }

  /** Scroll to a section and put the focus on its heading. */
  function goSection(key) {
    const head = /** @type {?HTMLElement} */ (document.getElementById(`lv-h-${key}`));
    if (!head) return false;
    head.scrollIntoView({ block: "start", behavior: "auto" });
    head.focus({ preventScroll: true });
    return true;
  }

  function render(arg = null) {
    const el = root();
    if (!el) return;
    hideTip();
    if (arg && typeof arg.query === "string") query = arg.query;
    const input = /** @type {HTMLInputElement} */ (h("input", { type: "search", id: "lv-q", class: "lv-q", autocomplete: "off",
      spellcheck: "false", placeholder: T.searchHint, "aria-describedby": "lv-found" }));
    input.value = query;
    const clear = h("button", { type: "button", class: "ghost small lv-clear", text: T.clear, hidden: !query,
      onclick: () => { query = ""; input.value = ""; clear.hidden = true; drawBody(); input.focus(); } });
    input.addEventListener("input", () => { query = input.value; clear.hidden = !query; drawBody(); });
    el.replaceChildren(h("div", { class: "lv" },
      h("div", { class: "lv-side" },
        h("h2", { class: "lv-title", id: "lv-title", tabindex: "-1", text: T.title }),
        h("p", { class: "lv-lead", text: T.lead }),
        h("div", { class: "lv-search", role: "search" },
          h("label", { for: "lv-q", text: T.search }),
          h("div", { class: "lv-search-row" }, input, clear),
          h("p", { class: "lv-found", id: "lv-found", role: "status", "aria-live": "polite" })),
        h("nav", { class: "lv-jump", id: "lv-jump", "aria-label": T.jump },
          ...SECTIONS.map((key) => h("button", { type: "button", class: "lv-jumpb", "data-section": key, text: T.sections[key],
            onclick: () => { if (query) { query = ""; input.value = ""; clear.hidden = true; drawBody(); } goSection(key); } })))),
      h("div", { class: "lv-body", id: "lv-body" })));
    drawBody();
    if (arg && arg.section && !goSection(arg.section)) goSection("app");
  }

  function open({ section = null, query: q = null } = {}) {
    const now = [...document.querySelectorAll("section.view")].find((v) => !(/** @type {HTMLElement} */ (v)).hidden);
    const from = now ? now.id.replace(/^view-/, "") : "practice";
    if (from !== VIEW) cameFrom = from;
    app.openView(VIEW, { section, query: typeof q === "string" ? q : "" });
    if (!section) {
      scrollTo(0, 0);
      const title = document.getElementById("lv-title");
      if (title) title.focus({ preventScroll: true });
    }
  }

  function close() { if (isOpen()) app.openView(cameFrom === VIEW ? "practice" : cameFrom); }

  /* ---- the two ways in: the header's button, and the top of Stillingar ---- */

  const headBtn = document.getElementById("lookup-open");
  if (headBtn) {
    headBtn.replaceChildren(h("span", { class: "helpq", "aria-hidden": "true", text: "?" }), h("span", { text: T.open }));
    headBtn.onclick = () => (isOpen() ? close() : open());
  }
  const entry = document.getElementById("lookup-entry");
  if (entry) {
    entry.replaceChildren(
      h("div", { class: "lv-entry-b" },
        h("h2", { class: "sec first", text: T.settingsTitle }),
        h("p", { class: "sub", text: T.settingsText })),
      h("button", { type: "button", class: "ghost", id: "lookup-entry-go", text: T.settingsGo, onclick: () => open() }));
  }

  return { open, close, isOpen, render, model, replay, example };
}
