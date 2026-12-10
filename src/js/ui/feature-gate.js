/* "Is this feature open?" — the one way the screens ask it (#283, spec #278 §4).

   A feature of Námsleiðin (core/features.js) works from the first day, but
   its SURFACE — a tab, a counter in the header, a strip, an offer, a window —
   stays off the screen until the feature has been explained. Two ways to
   say that a piece of the screen is a feature's surface:

     data-feature="<id>"      on the element, in src/body.html or in the HTML
                              a renderer writes. `syncGates` hides it (the
                              `hidden` attribute) while the feature is closed
                              and shows it when it opens; `watchGates` does
                              that for whatever is drawn later, so a renderer
                              needs no code of its own.
     featureOn(app, "<id>")   where code decides: whether an offer is made,
                              a window opened, a button wired.

   `featureOn` is core/guide-record.js `featureOpen` — yes without a guide
   record, yes with everything opened, yes once the moment is explained —
   and yes, besides, while the feature's own explanation is on the screen
   (`reveal`): a spotlight must be able to show what it is explaining.

   An event (core/features.js `event`) is reported with `eventOK`: it tells
   the sitting (ui/sitting.js `event`), which applies the queue's rules
   (core/guide-queue.js), and answers whether the surface may be shown now.

   tests/ui/feature-gates.test.js reads the source: every feature has a gate
   (one of the two forms above, with its id) and an explanation, so a
   feature cannot be added without both. */

import { featureOpen } from "../core/guide-record.js";
import { featureOfEvent } from "../core/guide-queue.js";

/** The features whose explanation is on the screen now. */
const showing = new Set();

/** Is the feature's surface to be on the screen? @param {any} app @param {string} id */
export const featureOn = (app, id) => showing.has(id) || featureOpen(app && app.S, id);

/** Put every `data-feature` element under `root` in step with its feature. */
export function syncGates(app, root = typeof document !== "undefined" ? document : null) {
  if (!root || !root.querySelectorAll) return;
  const set = (/** @type {any} */ el) => {
    const off = !featureOn(app, el.dataset.feature);
    if (el.hidden !== off && (off || el.dataset.gated)) el.hidden = off;
    /* Only what the gate hid is shown again by it: an element hidden for
       its own reasons stays so. */
    if (off) el.dataset.gated = "1"; else delete el.dataset.gated;
  };
  if (/** @type {any} */ (root).dataset && /** @type {any} */ (root).dataset.feature) set(root);
  root.querySelectorAll("[data-feature]").forEach(set);
  /* The bar of tabs: with only Æfa to show there is nothing to choose
     between, so no bar. */
  const nav = typeof document !== "undefined" ? /** @type {?HTMLElement} */ (document.querySelector("nav.tabs")) : null;
  if (nav) nav.hidden = !nav.querySelector("button[data-feature]:not([hidden])");
}

/** The explanation of these features is on the screen: their surfaces show.
    Returns the function that ends it. @param {any} app @param {string[]} ids */
export function reveal(app, ids) {
  const mine = ids.filter((id) => !showing.has(id));
  mine.forEach((id) => showing.add(id));
  syncGates(app);
  return () => { mine.forEach((id) => showing.delete(id)); syncGates(app); };
}

/** Keep whatever is drawn from now on in step (one observer for the page). */
export function watchGates(app) {
  if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
  syncGates(app);
  new MutationObserver((list) => {
    for (const m of list)
      for (const n of m.addedNodes) if (n.nodeType === 1) syncGates(app, /** @type {any} */ (n));
  }).observe(document.body, { childList: true, subtree: true });
}

/**
 * Something a feature declares as its event has happened (or is about to be
 * shown). True: its surface may be on the screen — the feature is open, or
 * it is being explained right here. False: not yet; the thing itself still
 * works underneath.
 * @param {any} app @param {string} event  core/features.js `event`
 * @param {object} [ctx]  for the explanation: what was just won, offered …
 */
export function eventOK(app, event, ctx) {
  if (!app || !app.sitting || !app.sitting.event) return true;
  /* While the feature's own explanation is up (`reveal`) — also the one
     that waited for rest — what it points at is drawn. */
  const id = featureOfEvent(event);
  if (id && showing.has(id)) return true;
  const s = app.sitting.event(event, ctx);
  return s === "open" || s === "show";
}
