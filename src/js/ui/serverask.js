/* The screen's part of a server-graded question (issue #48; one loop, #126).
 *
 * `serverAnswer` is the loop every screen with a server-graded answer uses —
 * the practice card and the Orðakort's free-text steps (ui/wordcard.js):
 *
 *   1. "Les svarið yfir …" — the box and the button are locked while the
 *      server reads (control/serverask.js: one automatic retry, the browser's
 *      patience on each try). A second click does nothing.
 *   2. The first reading, with something left to do: the checklist and the
 *      ONE follow-up question. The box opens again; the pupil revises once
 *      and sends it the same way — or keeps the answer as it is.
 *   3. The final judgement goes to the screen once, to be settled and drawn.
 *      "Not judged" also leaves server-graded questions out for the rest of
 *      the visit — control/serverask.js does that, not the screen.
 *
 * The words of 1 and 2 are here (`SAY`, `reviseHTML`), the same on every
 * screen. A screen supplies only where they go, and its own final step.
 *
 * On the practice card (`awaitServer`) a renderer collects the answer and
 * calls `judge` as for any question; a server-graded task says
 * `pending: "server"`, and `conclude` (ui/answer-flow.js) hands it here instead of
 * settling it. The question the pupil has moved away from (skipped, the
 * session ended) while the server was reading is dropped when the reading
 * arrives: nothing is settled for it, as for any question left unanswered. */

import { serverQuestion, noReader } from "../control/serverask.js";
import { $, fmt, esc } from "./dom.js";
import { linksText, LINK_WORD_LEN, LINK_HOW_LEN } from "../tasks/wordcard.js";
import { storyIconHTML } from "./storyicons.js";

const asks = new WeakMap();

const SAME_AGAIN = "Þetta er sama svarið og áðan. Breyttu því — eða smelltu á <b>Halda svarinu</b>.";

/** The inputs of the question card, and its button. */
function lock(on) {
  document.querySelectorAll("#task textarea, #task input, #check, #keepanswer")
    .forEach((el) => { el.disabled = on; });
}

/**
 * The boxes of "three related words" (#38): a row per word, the word and
 * how it connects. Used on the Orðakort and in practice.
 * @param {string} lemma @param {number} n
 */
export function linksFormHTML(lemma, n) {
  return `<ol class="linkrows">${Array.from({ length: n }, (_, k) => `<li class="linkrow">
    <input type="text" class="linkword" maxlength="${LINK_WORD_LEN}" autocomplete="off" spellcheck="false"
      aria-label="Orð ${k + 1}" placeholder="Orð ${k + 1}">
    <input type="text" class="linkhow" maxlength="${LINK_HOW_LEN}" autocomplete="off"
      aria-label="Hvernig tengist orð ${k + 1} orðinu ${esc(lemma)}?" placeholder="Hvernig tengist það orðinu ${esc(lemma)}?">
  </li>`).join("")}</ol>`;
}

/** What the rows hold, as the one text the server reads, or null until
    every word is there (tasks/wordcard.js `linksText`). @param {ParentNode} root */
export function linksFrom(root) {
  const rows = [...root.querySelectorAll(".linkrow")].map((li) => ({
    word: /** @type {HTMLInputElement} */ (li.querySelector(".linkword")).value,
    how: /** @type {HTMLInputElement} */ (li.querySelector(".linkhow")).value,
  }));
  return { rows, text: linksText(rows) };
}

/** The checklist: a point whose id is a part of the story map (Frásögn,
    issue #40) has its icon, so the parts a story has are the icons ticked. */
export function checklistHTML(list) {
  if (!list || !list.length) return "";
  return `<ul class="checklist" style="list-style:none;padding-left:0">${list.map((p) => `<li class="${p.met ? "met" : "open"}">
    <span aria-hidden="true">${p.met ? "✓" : "○"}</span>
    <span class="sr-only">${p.met ? "Komið:" : "Vantar:"}</span> ${storyIconHTML(p.id) && storyIconHTML(p.id) + " "}${fmt(p.label || "")}</li>`).join("")}</ul>`;
}

/** The verdict of a settled server-graded question. */
export function serverVerdictHTML(j) {
  const d = j.detail || {};
  const xp = j.xp ? `<span class="xpop">+${j.xp} XP</span>` : "";
  const why = d.xpRevise ? "XP fyrir að ljúka spurningunni og fyrir að bæta svarið." : "XP fyrir að ljúka spurningunni.";
  if (j.verdict === "notjudged") {
    return `<div class="verdict neutral">${xp}
      <h3>Ekki tókst að lesa svarið yfir</h3>
      <p>Það er ekki þér að kenna. ${why} Svarið telst hvorki rétt né rangt.</p>
      <p class="streakline">Enter fyrir næstu.</p></div>`;
  }
  return `<div class="verdict ${j.ok ? "ok" : "no"}">${xp}
    <h3>${j.ok ? "Aðalatriðið er komið" : "Aðalatriðið vantar enn"}</h3>
    ${checklistHTML(d.checklist)}
    <p class="streakline">${why} Enter fyrir næstu.</p></div>`;
}

/* ---------- the one loop, on any screen (#126) ----------------------------- */

/** What the pupil is told while the server reads, and between readings: the
    same words on every screen that has a server-graded answer. */
export const SAY = Object.freeze({
  reading: `<span class="reading">Les svarið yfir …</span>`,
  empty: "Skrifaðu svarið í reitinn.",
  same: SAME_AGAIN,
  revise: "Þú mátt bæta svarið einu sinni: breyttu því og sendu aftur — eða haltu því eins og það er.",
});

/** The first reading, with something left to do: the checklist, the ONE
    follow-up question and what the pupil may do now. */
export function reviseHTML(j) {
  const d = j.detail || {};
  return `<h3>Svarið var lesið yfir</h3>
    ${checklistHTML(d.checklist)}
    ${d.ask ? `<p class="ask"><b>${fmt(d.ask)}</b></p>` : ""}
    <p class="servernote">${SAY.revise}</p>`;
}

/**
 * A server-graded answer on a screen: the practice card (`awaitServer`
 * below) and the Orðakort's free-text step (ui/wordcard.js). The waiting,
 * the one revision, "the same answer again" and the end are here, once; a
 * screen says only where things go:
 *
 *   ui.say(html)          a short line: reading, or why nothing happened
 *   ui.revise(html, keep) the first reading (`reviseHTML`) and a "Halda
 *                         svarinu" button that calls `keep()`
 *   ui.lock(on)           the boxes and buttons, while the server reads
 *   ui.final(j, kept)     the final judgement, once: settle and draw it
 *   ui.here()             optional: is the screen still on this question?
 *
 * `q` is control/serverask.js `serverQuestion`, which also leaves
 * server-graded questions out for the rest of the visit when the grader
 * did not answer. Returns `send(response)` for the screen's button.
 */
export function serverAnswer(q, ui) {
  const show = (/** @type {any} */ r, kept) => {
    if (r.pending === "revise") {
      ui.revise(reviseHTML(r), () => { const k = q.keep(); if (k) show(k, true); });
      return;
    }
    if (r.pending) { ui.say(r.verdict === "same" ? SAY.same : SAY.empty); return; }
    ui.lock(true);
    ui.final(r, kept);
  };
  return async (/** @type {any} */ response) => {
    if (q.phase === "reading" || q.phase === "done") return;
    ui.say(SAY.reading);
    ui.lock(true);
    const r = await q.send(response);
    if (!r || (ui.here && !ui.here())) return;
    ui.lock(false);
    show(r, false);
  };
}

/**
 * A server-graded answer on the practice card, that `judge` sent to the
 * server. `done(j)` settles the final judgement (ui/answer-flow.js `conclude`)
 * and is called once.
 */
export async function awaitServer(app, task, j, done) {
  let send = asks.get(task);
  if (!send) {
    const q = serverQuestion(task, { read: app.serverRead || noReader, pupil: app });
    send = serverAnswer(q, {
      say(html) {
        const note = document.querySelector("#verdict .servernote");
        if (note) note.innerHTML = html;
        else $("verdict").innerHTML = `<div class="verdict neutral"><p>${html}</p></div>`;
      },
      revise(html, keep) {
        $("verdict").innerHTML = `<div class="verdict neutral revise">${html}</div>`;
        /* Beside the button, as "Sýna svarið" of a second try (ui/answer-flow.js). */
        const go = $("check");
        if (go && !$("keepanswer")) go.insertAdjacentHTML("afterend",
          `<button type="button" class="ghost" id="keepanswer">Halda svarinu</button>`);
        $("keepanswer").onclick = keep;
        const note = document.querySelector("#verdict .servernote");
        if (note) note.id = "servernote";
        const box = document.querySelector("#task textarea, #task input[type=text]");
        if (box) { box.setAttribute("aria-describedby", "servernote"); box.focus(); }
      },
      lock,
      final(jf) {
        const keep = $("keepanswer");
        if (keep) keep.remove();
        done(jf);
      },
      here: () => app.cur === task,
    });
    asks.set(task, send);
  }
  await send(j.given);
}
