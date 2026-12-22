/* Námsleiðin's player: the one module that SHOWS the guide (#281).

   It shows three kinds of beat and decides nothing about when: what to show
   comes in as data, from the sitting (#282) and the features (#283).

     spotlight   the screen dims slightly, a ring settles on a real element
                 of the page and the explanation sits beside it. Called
                 again, the ring glides to the next element.
     card        a plain explanation in the middle of the screen: a title, a
                 text, one or two buttons, and — if asked — a real question
                 of a type, drawn by that type's own builder and renderer.
     map         the map of the journey: the sittings as stops along a road,
                 grouped by skill (flokkur), done / next / later, with what
                 each brings. Also drawn outside a dialog (`mapElement`): in
                 full, or compact — one line and a thin bar — for the home
                 screen.

   and `play(beats)` shows a list of them one after another.

   ---- the interface ------------------------------------------------------------

     const guide = createGuide({ app })          // app.js does this: app.guide

     guide.spotlight(target, opts)  → Promise<{ how, found }>
     guide.card(opts)               → Promise<{ how }>
     guide.map(opts)                → Promise<{ how }>
     guide.play(beats)              → Promise<{ done, at, how, results }>
     guide.close(how?)              put away what is showing (and end its play)
     guide.busy()                   is anything showing or waiting?
     guide.find(target)             the element of a key, if it is on the screen
     guide.where(target)            { key, view, pane, when, here }: which tab to open first
     guide.goTo(target)             open that tab (and pane); true if the element is then there
     guide.mapElement(path, standing, opts)   the map as an element, for a page
     guide.preview(typeId, opts)    a question of a type as an element, look-only

   `how` says how a beat ended: "next" (the main button), "alt" (the second
   button), "closed" (the ✕, Escape, or `close()`), or "moved" (a spotlight
   that another spotlight replaced).

   Options every beat takes:
     title    its heading (required: it is the dialog's name)
     text     the explanation: a string, or an array of paragraphs
     next     the main button's words (default "Áfram")
     alt      a second button's words (default: none)
     eyebrow  the small line over the heading (default "Námsleiðin")
     count    "2 af 5", beside the eyebrow (default: none; `play` fills it
              for a run of spotlights)

   spotlight(target, …): `target` is a key of ui/guide-targets.js ("tab.map")
     or an element. `open: false` keeps the player from opening the key's tab
     first (it never does during a session). If the element is not on the
     screen the explanation is shown as a card, without a ring, and the
     result says `found: false`.
   card(…):  `preview: { type, example?, seed? }` shows a question of that
     type (and its worked example, unless `example: false`). `extra`: a list
     of elements put between the text and the buttons (the years of the
     welcome); `next: false` leaves the main button out, and the card's own
     controls end it with `close(how)` — `how` is then whatever they pass.
   map(…):   `path` (core/guide.js `computePath`) and `standing`
     (core/guide-map.js: { doneSteps, doneMoments, nextSitting }).
   play(beats): each beat is { kind: "spotlight"|"card"|"map", …the options
     above }, a spotlight's target as `target` (a key, an element, or a
     function that gives one when the beat's turn comes). `prepare`: a
     function called as the beat's turn comes, to put on the screen what it
     points at. A beat that ends "closed"
     ends the play: { done: false, at: its index }. A play never starts while
     anything else is showing: it waits its turn.

   Only one thing shows at a time. `spotlight`, `card` and `map` called while
   something is showing wait their turn too — except a spotlight called
   while a spotlight of its own is up and nothing else waits: the ring
   glides, and the earlier call resolves "moved".

   ---- how it behaves -------------------------------------------------------------

   Every beat is a dialog with a name and a description; the page behind it
   is inert; Tab stays inside; the main button has the focus; Escape closes;
   when the last beat goes the focus returns to where it was. Motion is the
   ring's glide and one short settling of the ring and of a card; the
   stylesheet's reduced-motion rule (src/head.html) stops both, and nothing
   here scrolls smoothly. The words on its own buttons are TEXTS.player and
   the map's are TEXTS.map (core/guide-tuning.js). The page is built with
   elements, never from strings: nothing a caller passes is read as HTML.

   ui/sitting.js is what calls it for a pupil (the welcome, the beats of a
   sitting); ui/guide-preview.js shows any beat to an administrator. */

import { hideTip } from "./dom.js";
import { TEXTS } from "../core/guide-tuning.js";
import { fillText } from "../core/guide.js";
import { mapModel } from "../core/guide-map.js";
import { catalogueEntry } from "../core/catalogue.js";
import { exampleFor, exampleKind } from "../core/examples.js";
import { seeded } from "../core/duel.js";
import { buildTask, makeView } from "../tasks/index.js";
import { renderPreview } from "./render.js";
import { targetOf, targetSelector } from "./guide-targets.js";

const P = TEXTS.player, M = TEXTS.map;

/* ---------- elements, not strings --------------------------------------------- */

/**
 * An element. `attrs`: `class`, `text`, `on<event>` handlers, anything else
 * an attribute (null and false are left out). Children: elements or strings.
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

const visible = (el) => {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const paragraphs = (text) => (Array.isArray(text) ? text : text ? [text] : []).map((t) => h("p", { text: t }));

let serial = 0;

/* ---------- the map, as elements -------------------------------------------------- */

const STATE_CLASS = { done: "is-done", next: "is-next", later: "is-later" };

function barEl(model, { label = true } = {}) {
  const bar = h("div", label
    ? { class: "gbar", role: "progressbar", "aria-label": model.progressText,
      "aria-valuemin": 0, "aria-valuemax": model.m, "aria-valuenow": model.done, "aria-valuetext": model.progressText }
    : { class: "gbar", "aria-hidden": "true" }, h("i"));
  /** @type {HTMLElement} */ (bar.firstChild).style.width = `${Math.round(100 * model.fraction)}%`;
  return bar;
}

function stopEl(stop) {
  return h("li", { class: `gstop ${STATE_CLASS[stop.state]}`, "aria-current": stop.state === "next" ? "step" : null,
    "data-n": stop.n },
  h("span", { class: "gdot", "aria-hidden": "true", text: stop.state === "done" ? "✓" : String(stop.n) }),
  h("div", { class: "gstop-b" },
    h("p", { class: "gstop-h" }, h("b", { text: stop.label }), " ", h("span", { class: "gstate", text: stop.stateText })),
    stop.typesText ? h("p", { class: "gstop-t", text: stop.typesText }) : null,
    stop.featuresText ? h("p", { class: "gstop-f", text: stop.featuresText }) : null));
}

function groupEl(group, level) {
  return h("li", { class: `ggroup ${STATE_CLASS[group.state]}`, "data-skill": group.skill || "" },
    h(`h${level}`, { class: "ggroup-h" },
      group.ico ? h("span", { class: "gico", "aria-hidden": "true", text: group.ico }) : null,
      h("span", { class: "ggroup-n", text: group.name }),
      /* A whole flokkur done is worth saying; otherwise its stops say it. */
      group.state === "done" ? " " : null,
      group.state === "done" ? h("span", { class: "gstate", text: group.stateText }) : null),
    h("ol", { class: "gstops" }, ...group.stops.map(stopEl)));
}

/**
 * The map of the journey as an element, to put on a page. Real text in real
 * lists: a flokkur is a heading, a sitting a list item that says its state
 * in words, and what it brings is written out.
 *
 * @param {import("../core/guide.js").Path} path
 * @param {?import("../core/guide-map.js").Standing} standing
 * @param {object} [opts]
 * @param {boolean} [opts.compact]   one line and a thin bar, for the home screen
 * @param {() => void} [opts.onOpen] compact: makes it a button ("Skoða alla leiðina")
 * @param {boolean} [opts.heading]   full: its own heading "Námsleiðin" (default true)
 * @param {number} [opts.level]      full: the heading's level (default 2; a flokkur is one below)
 * @param {boolean} [opts.scroll]    full: the road scrolls in a box of its own that the keyboard
 *                                   reaches, and "Kynningaráfangi N af M" stays in sight (for a dialog)
 * @returns {HTMLElement}
 */
export function mapElement(path, standing, { compact = false, onOpen = null, heading = true, level = 2, scroll = false } = {}) {
  const model = mapModel(path, standing);
  if (compact) {
    const line = h("span", { class: "gmini-line" },
      /* "Námsleiðinni er lokið" names the guide itself. */
      model.finished ? null : h("b", { class: "gmini-name gmini-title", text: model.title }),
      h(model.finished ? "b" : "span", { class: model.finished ? "gmini-name" : "gmini-now", text: model.label }),
      model.nextText ? h("span", { class: "gmini-next", text: model.nextText }) : null,
      onOpen ? h("span", { class: "gmini-open" }, h("span", { class: "sr-only", text: M.open }),
        h("span", { "aria-hidden": "true", text: "›" })) : null);
    return onOpen
      ? h("button", { type: "button", class: "gmini", "data-guide": "guide.map", onclick: () => onOpen() },
        line, barEl(model, { label: false }))
      : h("div", { class: "gmini", "data-guide": "guide.map" }, line, barEl(model));
  }
  const id = `gmap-${++serial}`;
  return h("section", { class: `gmap${model.finished ? " is-finished" : ""}`, "data-guide": "guide.map",
    "aria-labelledby": heading ? id : null, "aria-label": heading ? null : model.title },
  heading ? h(`h${level}`, { class: "gmap-title", id, text: model.title }) : null,
  h("p", { class: "gmap-line" }, h("b", { text: model.label }),
    model.nextText ? h("span", { text: model.nextText }) : null),
  barEl(model),
  ...(scroll ? [h("div", { class: "gmapbox", tabindex: "0", role: "group", "aria-label": M.road }, ...road())] : road()));
  function road() {
    return [
      h("ol", { class: "groad", "aria-label": scroll ? null : M.road },
        ...model.groups.map((g) => groupEl(g, Math.min(6, level + 1)))),
      model.afterText ? h("p", { class: "gmap-after", text: model.afterText }) : null,
    ];
  }
}

/* ---------- a question, to look at ------------------------------------------------- */

/**
 * A real question of a type, look-only: built by the type's builder, drawn
 * by its renderer (ui/render.js `renderPreview`), on a small board as in
 * Æfa. Nothing is written to the pupil's state. null when nothing of the
 * type can be built for this pupil.
 *
 * @param {object} app
 * @param {string} typeId
 * @param {{ example?: boolean, seed?: number }} [opts]  `example: false`
 *   leaves the worked example out; `seed` chooses the question (the same
 *   seed, the same question for the same pupil).
 * @returns {?HTMLElement}
 */
export function previewElement(app, typeId, { example = true, seed = 1 } = {}) {
  if (!app || !app.lex || !app.S || !app.sess) return null;
  const view = makeView({ S: app.S, sess: app.sess, inRun: true });
  let task = null;
  for (let k = 0; k < 8 && !task; k++) {
    const b = buildTask(app.lex, view, seeded(seed + 7919 * k), typeId);
    task = b && b.task;
  }
  if (!task) return null;
  const ex = example ? exampleFor(typeId, exampleKind(task)) : null;
  const card = renderPreview(app, task, { example: ex });
  if (!card) return null;
  const name = (catalogueEntry(typeId) || {}).nm || typeId;
  return h("figure", { class: "gpreview", "data-type": typeId },
    h("figcaption", {}, h("span", { text: P.preview }), h("b", { text: name })),
    h("div", { class: "blackboard gpreview-board", tabindex: "0", role: "group", "aria-label": `${P.preview}: ${name}` }, card));
}

/* ---------- the player ------------------------------------------------------------- */

/**
 * @param {{ app?: any }} [env]  `app`: the program (app.js). Used to open a
 *   tab (`app.openView`) and to build a question preview. Without it the
 *   player still shows spotlights on what is on the screen, cards and maps.
 */
export function createGuide({ app = null } = {}) {
  /* What is on the screen: the overlay, and the beat in it. One at a time. */
  /** @type {?{ root: HTMLElement, wrap: ?HTMLElement, returnTo: ?HTMLElement, onKey: (e: KeyboardEvent) => void,
       ring: ?HTMLElement, shade: ?HTMLElement, holds: number }} */
  let stage = null;
  /** @type {?{ kind: string, finish: (how: string) => void, direct: boolean }} */
  let beat = null;
  let chain = Promise.resolve();
  let waiting = 0;
  /** A play in progress, so `close()` can end it. */
  let stopPlay = null;

  /* ---- the stage: one root over the page, the page inert under it ---- */

  function openStage() {
    if (stage) { stage.holds++; return stage; }
    hideTip();
    const root = h("div", { class: "guide", id: "guide" });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) root.classList.add("calm");
    const active = /** @type {?HTMLElement} */ (document.activeElement);
    document.body.appendChild(root);
    const wrap = /** @type {?HTMLElement} */ (document.querySelector(".wrap"));
    if (wrap) { wrap.inert = true; wrap.setAttribute("aria-hidden", "true"); }
    const onKey = (e) => {
      if (!stage || !beat) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); beat.finish("closed"); return; }
      if (e.key !== "Tab") return;
      const stops = [...root.querySelectorAll("button:not([disabled]), [tabindex='0'], summary")].filter(visible);
      if (!stops.length) { e.preventDefault(); return; }
      const at = stops.indexOf(/** @type {Element} */ (document.activeElement));
      const to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at === stops.length - 1 ? 0 : at + 1);
      e.preventDefault();
      /** @type {HTMLElement} */ (stops[to]).focus();
    };
    document.addEventListener("keydown", onKey, true);
    stage = { root, wrap, returnTo: active && active !== document.body ? active : null, onKey, ring: null, shade: null, holds: 1 };
    return stage;
  }

  function closeStage() {
    if (!stage || --stage.holds > 0) return;
    const s = stage;
    stage = null;
    document.removeEventListener("keydown", s.onKey, true);
    if (s.wrap) { s.wrap.inert = false; s.wrap.removeAttribute("aria-hidden"); }
    s.root.remove();
    if (s.returnTo && s.returnTo.isConnected && s.returnTo.focus) s.returnTo.focus({ preventScroll: true });
  }

  function dropRing() {
    if (!stage) return;
    if (stage.ring) stage.ring.remove();
    if (stage.shade) stage.shade.remove();
    stage.ring = null; stage.shade = null;
  }

  /* ---- what every dialog has: a name, a text, buttons, a way out ---- */

  function dialogParts(o, done) {
    const n = ++serial;
    const hid = `guide-h-${n}`, did = `guide-d-${n}`;
    /* `next: false`: no main button — the card's own controls (`extra`) are
       the way on, and they end it with `close(how)`. */
    const go = o.next === false ? null
      : h("button", { type: "button", class: "go gnext", text: o.next || P.onward, onclick: () => done("next") });
    const body = [
      h("p", { class: "geyebrow" }, h("span", { text: o.eyebrow || TEXTS.labels.guide }),
        o.count ? h("b", { text: o.count }) : null),
      h("h2", { id: hid, text: o.title || TEXTS.labels.guide }),
      h("div", { id: did, class: "gtext" }, ...paragraphs(o.text)),
    ];
    const actions = h("div", { class: "gactions" }, go,
      o.alt ? h("button", { type: "button", class: "ghost galt", text: o.alt, onclick: () => done("alt") }) : null);
    const x = h("button", { type: "button", class: "gclose", "aria-label": P.close, onclick: () => done("closed") },
      h("span", { "aria-hidden": "true", text: "✕" }));
    return { hid, did, go, body, actions, x };
  }

  /* ---- a card in the middle of the screen (also a spotlight with nothing to ring) ---- */

  function showCard(o, extra, { wide = false, kind = "card" } = {}) {
    return new Promise((resolve) => {
      const s = /** @type {NonNullable<typeof stage>} */ (stage);
      dropRing();
      let over = false;
      const done = (how) => {
        if (over) return;
        over = true;
        scrim.remove();
        beat = null;
        resolve({ how });
      };
      const d = dialogParts(o, done);
      const cardEl = h("div", { class: `gcard${wide ? " wide" : ""}`, role: "dialog", "aria-modal": "true",
        "aria-labelledby": d.hid, "aria-describedby": d.did, "data-kind": kind },
      ...d.body, ...(extra || []), d.actions, d.x);
      const scrim = h("div", { class: "gscrim" }, cardEl);
      s.root.appendChild(scrim);
      beat = { kind, finish: done, direct: false };
      if (d.go) d.go.focus({ preventScroll: true });
      else { cardEl.setAttribute("tabindex", "-1"); cardEl.focus({ preventScroll: true }); }
    });
  }

  /* ---- a spotlight ---- */

  function find(target) {
    if (target && typeof target === "object") return visible(target) ? target : null;
    const all = document.querySelectorAll(targetSelector(target));
    for (const el of all) if (visible(el) && !el.closest("#guide")) return /** @type {HTMLElement} */ (el);
    return null;
  }

  const inSession = () => document.body.classList.contains("insession");

  function where(target) {
    const key = typeof target === "string" ? target : null;
    const t = key ? targetOf(key) : null;
    return { key, view: t ? t.view : null, pane: (t && t.pane) || null, when: t ? t.when : null, here: !!find(target) };
  }

  /** Open the tab (and pane) a key is on. Never during a session: the
      question has the screen. True if the element is on the screen then. */
  function goTo(target) {
    if (find(target)) return true;
    const w = where(target);
    if (!w.key || inSession()) return false;
    if (w.view && app && app.openView) app.openView(w.view);
    if (w.pane) {
      const b = /** @type {?HTMLElement} */ (document.querySelector(`#panepick button[data-pane="${w.pane}"]`));
      if (b) b.click();
    }
    return !!find(target);
  }

  function showSpot(target, o) {
    if (o.open !== false) goTo(target);
    const el = find(target);
    if (!el) return showCard(o, null, { kind: "spotlight" }).then((r) => ({ ...r, found: false }));
    return new Promise((resolve) => {
      const s = /** @type {NonNullable<typeof stage>} */ (stage);
      const glide = !!s.ring;
      if (!s.ring) {
        s.shade = h("div", { class: "gshade" });
        s.ring = h("div", { class: "gring settle", "aria-hidden": "true" });
        s.root.append(s.shade, s.ring);
      } else s.ring.classList.remove("settle");
      const ring = s.ring;
      let over = false;
      const done = (how) => {
        if (over) return;
        over = true;
        removeEventListener("resize", place);
        removeEventListener("scroll", place, true);
        tip.remove();
        beat = null;
        resolve({ how, found: true });
      };
      const d = dialogParts(o, done);
      const tip = h("div", { class: "gtip", role: "dialog", "aria-modal": "true",
        "aria-labelledby": d.hid, "aria-describedby": d.did, "data-target": typeof target === "string" ? target : "" },
      ...d.body, d.actions, d.x, h("i", { class: "garrow", "aria-hidden": "true" }));
      s.root.appendChild(tip);

      /* Instantly, not smoothly: the ring is measured straight away. */
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
      /* Where the explanation goes: under its element if it fits there, else
         over it, else beside it (a phone on its side is wide and low). If it
         fits nowhere — a small phone, an element in the middle of the
         window — the page is moved once, so the element stands at the top
         and the explanation has the rest of the window under it. It never
         covers its element while there is room anywhere. */
      let nudged = false;
      function place() {
        if (!visible(el) || !tip.isConnected) return;
        let r = el.getBoundingClientRect();
        const vw = document.documentElement.clientWidth, vh = window.innerHeight;
        const pad = 6, gap = 14;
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
          r = el.getBoundingClientRect();
          f = fits(r);
        }
        const left = Math.max(4, r.left - pad), right = Math.min(vw - 4, r.right + pad);
        const top = Math.max(4, r.top - pad), bottom = Math.min(vh - 4, r.bottom + pad);
        Object.assign(ring.style, { left: left + "px", top: top + "px",
          width: Math.max(0, right - left) + "px", height: Math.max(0, bottom - top) + "px" });
        const side = f.below ? "below" : f.above ? "above" : f.right ? "right" : f.left ? "left" : "";
        const cx = (left + right) / 2, cy = (top + bottom) / 2;
        const clampX = (x) => Math.max(10, Math.min(vw - tw - 10, x));
        const clampY = (y) => Math.max(8, Math.min(vh - th - 8, y));
        const x = side === "right" ? right + gap : side === "left" ? left - gap - tw : clampX(cx - tw / 2);
        const y = clampY(side === "below" ? bottom + gap : side === "above" ? top - gap - th
          : side ? cy - th / 2 : vh);
        Object.assign(tip.style, { left: x + "px", top: y + "px" });
        for (const c of ["below", "above", "right", "left"]) tip.classList.toggle(c, c === side);
        tip.style.setProperty("--ax", Math.max(20, Math.min(tw - 20, cx - x)) + "px");
        tip.style.setProperty("--ay", Math.max(20, Math.min(th - 20, cy - y)) + "px");
      }
      place();
      if (!glide) requestAnimationFrame(place);
      addEventListener("resize", place);
      addEventListener("scroll", place, true);
      beat = { kind: "spotlight", finish: done, direct: false };
      d.go.focus({ preventScroll: true });
    });
  }

  /* ---- a map, in a dialog ---- */

  function showMap(o) {
    /* The road can be longer than the window: its box scrolls, the keyboard
       reaches it, and it opens at the next stop. */
    const el = mapElement(o.path, o.standing || null, { heading: false, level: 2, scroll: true });
    const p = showCard({ ...o, title: o.title || TEXTS.labels.guide, eyebrow: o.eyebrow || " " }, [el],
      { wide: true, kind: "map" });
    const box = /** @type {HTMLElement} */ (el.querySelector(".gmapbox"));
    const next = /** @type {?HTMLElement} */ (el.querySelector(".gstop.is-next"));
    if (next) {
      /* At the top of the next stop's flokkur — unless the stop itself would
         then be out of sight (a long flokkur in a low window). */
      const top = (x) => x.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      const group = /** @type {HTMLElement} */ (next.closest(".ggroup") || next);
      const want = top(group);
      const lowest = top(next) + next.offsetHeight - box.clientHeight + 6;
      box.scrollTop = Math.max(0, Math.max(want, lowest) > top(next) ? top(next) - 6 : Math.max(want, lowest));
    }
    return p;
  }

  /* ---- one beat, whatever it is ---- */

  function show(b) {
    const kind = b && b.kind;
    /* What must be on the screen first (a tab opened, a strip drawn): the
       beat's own step, taken when its turn comes and not before. A target
       given as a function is looked for after it. */
    if (b && typeof b.prepare === "function") b.prepare();
    if (kind === "spotlight") return showSpot(typeof b.target === "function" ? b.target() : b.target, b);
    if (kind === "map") return showMap(b);
    if (kind === "card") {
      const pv = b.preview && app ? previewElement(app, b.preview.type, b.preview) : null;
      const extra = [...(pv ? [pv] : []), ...(Array.isArray(b.extra) ? b.extra.filter(Boolean) : [])];
      return showCard(b, extra.length ? extra : null, { wide: !!pv || !!b.wide });
    }
    return Promise.reject(new Error(`guide: no such kind of beat: ${kind}`));
  }

  /* ---- one at a time ---- */

  /** Run `job` when everything before it is over. */
  function enqueue(job) {
    waiting++;
    const run = chain.then(() => { waiting--; return job(); });
    chain = run.then(() => {}, () => {});
    return run;
  }

  /* A direct spotlight that another replaces hands its stage, ring and all,
     to the one that replaces it: each hand-over is counted here, and the
     call that was replaced takes one instead of tidying up. */
  let handovers = 0;
  function leave() {
    if (handovers > 0) { handovers--; return; }
    dropRing();
    closeStage();
  }

  /** A beat on a stage of its own (a direct call). */
  async function single(b) {
    openStage();
    try {
      const p = show(b);
      if (beat) beat.direct = true;
      return await p;
    } finally { leave(); }
  }

  function spotlight(target, opts = {}) {
    /* A spotlight of one's own is up and nothing waits: the ring glides. */
    if (beat && beat.kind === "spotlight" && beat.direct && !waiting && stage) {
      handovers++;
      beat.finish("moved");
      const p = showSpot(target, opts);
      if (beat) beat.direct = true;
      const run = p.finally(leave);
      /* Whatever is asked for next waits for this one too. */
      chain = chain.then(() => run).then(() => {}, () => {});
      return run;
    }
    return enqueue(() => single({ ...opts, kind: "spotlight", target }));
  }

  const card = (opts = {}) => enqueue(() => single({ ...opts, kind: "card" }));
  const map = (opts = {}) => enqueue(() => single({ ...opts, kind: "map" }));

  function play(beats) {
    const list = Array.isArray(beats) ? beats.filter(Boolean) : [];
    return enqueue(async () => {
      const results = [];
      if (!list.length) return { done: true, at: 0, how: "next", results };
      let stopped = false;
      stopPlay = () => { stopped = true; };
      openStage();
      try {
        /* A run of spotlights counts itself: "2 af 5". */
        const spots = list.filter((b) => b.kind === "spotlight").length;
        let k = 0;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b.kind === "spotlight") k++;
          const count = b.count || (b.kind === "spotlight" && spots > 1 ? fillText(P.count, { i: k, n: spots }) : null);
          const r = await show({ ...b, count });
          results.push(r);
          if (r.how === "closed" || stopped) return { done: false, at: i, how: r.how, results };
        }
        return { done: true, at: list.length, how: results[results.length - 1].how, results };
      } finally { stopPlay = null; dropRing(); closeStage(); }
    });
  }

  function close(how = "closed") {
    if (stopPlay) stopPlay();
    if (beat) beat.finish(how);
  }

  return {
    spotlight, card, map, play, close,
    busy: () => !!beat || !!stage || waiting > 0,
    find, where, goTo,
    mapElement,
    preview: (typeId, opts) => previewElement(app, typeId, opts),
  };
}
