/* Námsleiðin at the very bottom of Stillingar (#285, spec #278 section 6).

   Two things, each only for whom it is meant; for everybody else the box
   (`#guide-controls`, src/body.html) stays empty:

   THE PUPIL'S WAY OUT, "Opna allt efni núna". Only for a pupil with a
   record of the guide that is holding things back (core/guide-control.js
   `bypassOffered`). A quiet link, and behind it two warnings, one after the
   other — each a card of the guide's own player (ui/guide.js), so each is a
   named dialog with the page inert behind it:

     1. opening everything at once is like drinking from a fire hydrant, and
        what Námsleiðin gives instead;
     2. only for somebody who has used the program before: every flokkur,
        every question type and every part of the program opens at once.

   On both, the main button — the one with the focus, the one Enter presses
   — KEEPS the guide; so does Escape and the ✕. Only the second button of
   the first card and then the second button of the second opens everything
   (core/guide-record.js `openEverything`): saved at once, and the page
   drawn again with nothing held back. There is no way back from here; a
   teacher or guardian has one (ui/guide-teacher.js), and the card says so.

   PUT BACK. While a teacher or guardian has put the pupil back the link is
   not there (it holds until they lift it: the owner's D6); a pupil who had
   opened everything before is told so in one calm line
   (TEXTS.control.bypass.held). A pupil who never opened anything is shown
   nothing.

   THE ADMINISTRATOR'S PREVIEW. A button that opens the panel of
   ui/guide-preview.js, for whoever has `canAdminUsers`. (Opened from a
   file, with no server and so no administrator, the panel comes with
   `?guide=preview` after the address.)

   The words are TEXTS.control.bypass (core/guide-tuning.js). */

import { $ } from "./dom.js";
import { TEXTS } from "../core/guide-tuning.js";
import { fillText } from "../core/guide.js";
import { todayKey } from "../core/state.js";
import { openEverything, guideOf } from "../core/guide-record.js";
import { bypassOffered } from "../core/guide-control.js";

const B = TEXTS.control.bypass;

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, String(v));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

/** Everything of the program that shows the state, drawn again: the
    header, the board when nothing is running on it, and the open tab. */
export function redrawAll(app) {
  app.reloadPolicy();
  app.refresh();
  const busy = app.run || app.drill || app.duelRun || app.liveRun || app.streak;
  if (!busy) app.next();
  const tab = /** @type {?HTMLElement} */ (document.querySelector('nav.tabs button[aria-selected="true"]'));
  if (tab && app.openView) app.openView(tab.dataset.view);
}

/**
 * The two warnings, then the opening. Resolves true when everything was
 * opened, false when the pupil kept the guide at either step.
 * @param {any} app
 */
export async function askToOpenEverything(app) {
  if (!app.guide || !bypassOffered(app.S, todayKey())) return false;
  const steps = [B.first, B.second];
  for (let i = 0; i < steps.length; i++) {
    const r = await app.guide.card({
      /* Only where there is a server can anybody put the pupil back. */
      title: steps[i].title, text: [...steps[i].text.slice(0, -1),
        [steps[i].text[steps[i].text.length - 1], app.server && steps[i].server].filter(Boolean).join(" ")],
      count: fillText(TEXTS.player.count, { i: i + 1, n: steps.length }),
      next: B.keep, alt: steps[i].go,
    });
    if (r.how !== "alt") return false;
  }
  /* Asked again: a teacher's decision may have arrived while the cards were up. */
  if (!bypassOffered(app.S, todayKey()) || !openEverything(app.S, todayKey())) return false;
  app.reloadPolicy();
  await app.save(true);
  return true;
}

/** Fill `#guide-controls`. Called whenever Stillingar is drawn (app.js). */
export function renderGuideControls(app, note = "") {
  const box = $("guide-controls");
  if (!box) return;
  const kids = [];
  if (bypassOffered(app.S, todayKey())) {
    kids.push(h("p", { class: "gbypass" }, h("button", { type: "button", class: "linkish", id: "guide-bypass", text: B.link,
      onclick: async () => {
        const opened = await askToOpenEverything(app);
        if (!opened) { const b = $("guide-bypass"); if (b) b.focus(); return; }
        /* Nothing is held back now: the switches, the picker and the header say so. */
        redrawAll(app);
        renderGuideControls(app, B.done);
        const said = $("guide-bypass-note");
        if (said) said.focus();
      } })));
  } else {
    const v = guideOf(app.S);
    if (v.exists && v.back && v.rec && v.rec.open)
      kids.push(h("p", { class: "sub gbypass-held", id: "guide-bypass-held", text: B.held }));
  }
  if (note) kids.push(h("p", { class: "sub gbypass-note", id: "guide-bypass-note", role: "status", tabindex: "-1", text: note }));
  if (app.guidePreview && app.rights && app.rights.canAdminUsers) {
    kids.push(h("p", { class: "gbypass" }, h("button", { type: "button", class: "ghost small", id: "guide-preview-open",
      text: "Forskoða Námsleiðina (umsjón)", onclick: () => app.guidePreview.open() })));
  }
  box.replaceChildren(...kids);
}
