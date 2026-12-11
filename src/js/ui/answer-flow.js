// The way an answer goes, from the moment a renderer has judged it.
/* Every renderer collects its response, judges it (`judge`, or `judgeTry`
   for a box that allows a second try) and turns away what is not an answer
   (empty, hedged, the same try again: `say`). What happens to an answer
   then is the same for every question type, and it is here, behind one
   call:

     answer(app, t, j, draw, retry)

   - the second try of a box that offered one: `endRetry` — what the retry
     is worth is written, the answer drawn, Áfram armed;
   - a first miss of a type that allows a second try (`retry` given, and
     core/answer.js `retryAllowed`): `offerRetry` — the miss is settled and
     the rule drawn in place of the answer, the box stays open;
   - anything else: `conclude` — settled, drawn, and ended (`app.finish`).

   `draw` puts the renderer's own verdict on the screen. Two paths settle
   without `conclude`, on purpose: the end of a second try (`endRetry`: the
   miss was the question's outcome; a second try is never a second record,
   diagnosis or badge) and the bonus sentence (ui/render-more.js: not a
   question; the one above it has ended). */

import { judge, settle, judgeRetry, retryAllowed, hideAnswer } from "../core/answer.js";
import { awaitServer, serverVerdictHTML } from "./serverask.js";
import { eventOK } from "./feature-gate.js";
import { $, fmt } from "./dom.js";

export const whyBox = (text, label = "af hverju") =>
  text ? `<div class="why"><b>${label}</b>${fmt(text)}</div>` : "";

/* How long this answer took, measured by the clock that discards absence. Only
   the first call after each task gets the time — a table writes several records
   and must not count the time six times over. */
function spend(app) {
  if (app.cur && app.cur._spent) return 0;
  if (app.cur) app.cur._spent = true;
  return app.clock ? app.clock.elapsed() : 0;
}

/**
 * The one path from a judgement to the pupil's state.
 *
 * `settle` (core/answer.js) writes the records, the tally and the difficulty;
 * `draw` then puts the verdict on the screen — after, because the verdict
 * shows the run as it stands with this answer in it — and `app.finish` ends
 * the question: diagnosis, badges, saving, Enter.
 *
 * The clock is read only when the judgement has a record that carries the
 * time: a table with no right cell never counted its time, and reading the
 * clock is what resets it.
 *
 * A server-graded answer (`pending: "server"`, core/answer.js) is not
 * settled yet: it goes to ui/serverask.js, which has it read, offers the one
 * revision, and comes back here with the final judgement — settled once, its
 * verdict drawn by ui/serverask.js, and then `draw(j)` for whatever the
 * renderer adds (locking its box).
 */
function conclude(app, task, j, draw) {
  if (j.pending === "server") {
    awaitServer(app, task, j, (jf) => conclude(app, task, jf, () => {
      $("verdict").innerHTML = serverVerdictHTML(jf);
      draw(jf);
    }));
    return;
  }
  const took = j.effects.some((e) => e.timed) ? spend(app) : 0;
  /* A first answer to a fresh question is offered to the anonymous
     count (app.js `noteAnswer` decides whether it goes anywhere). Here, on
     the one path, so a second try (`endRetry`) is never counted. */
  if (app.noteAnswer) app.noteAnswer(task, j);
  const extra = settle(app.S, app.sess, task, j, { ms: took });
  /* A duel keeps the answer itself: the server grades it. */
  if (task.duel && app.duelAnswer) app.duelAnswer(task, j.given);
  /* …and so does a live round's: sent now, the verdict hidden
     until the question closes on every screen (ui/live.js). */
  if (task.live && app.liveAnswer) app.liveAnswer(task, j.given);
  draw();
  app.finish(extra);
}

/* ---------- a second try ------------------------------
 *
 * Which types offer one, and what is recorded, is decided and explained in
 * core/answer.js (`retryAllowed`, `judgeRetry`). The screen's part:
 *
 *   1. First miss: `offerRetry` settles it through `conclude` — the miss is
 *      written, diagnosed and queued for review now, as any miss is — but
 *      instead of the answer it draws the rule (the *af hverju* line, with
 *      the answer taken out of it) and, through `app.finish`, the name of the
 *      error pattern. The box stays open and keeps the focus; "Athuga" stays
 *      "Athuga"; "Sýna svarið" gives up and reveals.
 *   2. The second try, or "Sýna svarið": `endRetry` writes what the retry is
 *      worth (half XP if right; never a second record), draws the answer —
 *      the pupil's form and the right one side by side, in the paradigm
 *      where one is shown — and only then arms Áfram.
 *
 * The verdict is a live region (`role="status"`): the prompt is
 * written into it, so a screen reader says "Ekki alveg — reyndu aftur", and
 * the box points at the prompt (`aria-describedby`) when it takes the focus. */

/** A message that does not end the question (empty, hedged, the same try
    again). During a retry it goes under the prompt rather than over it. */
function say(t, html) {
  const note = t.retrying && $("retrynote");
  if (note) note.innerHTML = html;
  else $("verdict").innerHTML = `<div class="verdict neutral"><p>${html}</p></div>`;
}

/* What the retry prompt says when the second try is the first one again. */
const SAME_AGAIN = "Þetta er sama svarið og áðan. Breyttu því — eða smelltu á <b>Sýna svarið</b>.";

/**
 * After a first wrong answer: if the type allows a second try, settle the
 * miss, draw the prompt in place of the answer, and return true — the
 * caller stops there. Otherwise false, and the caller concludes as before.
 *
 * @param {object} o
 *   response  the first response, to tell a new try from the same one
 *   why       the rule to show (default `t.why`); the answer is taken out
 *   label     its label (default "af hverju")
 *   note      HTML of a note that names what was off and not the answer
 *   prompt    the first line of the prompt, when "Lestu regluna …" does not
 *             fit (Setningasmiðja: there is no rule, the cards are marked)
 *   inputs    the boxes that stay open; the first takes the focus
 *   lock      buttons to disable while the retry is open (the hint)
 *   onMiss    run while the miss is drawn, before `app.finish`
 *   reveal    draws the answer for the first try (used by "Sýna svarið")
 */
function offerRetry(app, t, j, o) {
  if (!retryAllowed(t, j)) return false;
  /* Námsleiðin: the second try comes with its explanation, right here
     under the verdict, or not yet (ui/feature-gate.js). */
  if (!eventOK(app, "retry.first")) return false;
  t.retried = true;
  t.retrying = { first: o.response };
  const why = hideAnswer(o.why === undefined ? t.why : o.why, t);
  /* "Lestu regluna" only when there is one to read. */
  const read = o.prompt || (why || o.note ? "Lestu regluna og skrifaðu svarið aftur." : "Skrifaðu svarið aftur.");
  conclude(app, t, j, () => {
    if (o.onMiss) o.onMiss();
    $("verdict").innerHTML = `<div class="verdict no retry" data-guide="question.retry">
      <h3>Ekki alveg — reyndu aftur</h3>
      <p id="retrynote">${read} Rétt svar í annarri tilraun gefur hálft XP.</p>
      ${o.note || ""}${whyBox(why, o.label || "af hverju")}</div>`;
  });
  (o.lock || []).forEach((b) => { if (b) b.disabled = true; });
  const go = $("check");
  if (go && !$("reveal")) go.insertAdjacentHTML("afterend",
    `<button type="button" class="ghost" id="reveal">Sýna svarið</button>`);
  $("reveal").onclick = () => endRetry(app, t, null, o.reveal);
  const inputs = (o.inputs || []).filter(Boolean);
  inputs.forEach((el) => el.setAttribute("aria-describedby", "retrynote"));
  if (inputs[0]) { inputs[0].focus(); inputs[0].select(); }
  /* On a phone the prompt lands under the box and the letter keys, below
     the screen. Scroll as little as shows all of it (the sentence, higher
     up, usually stays in view) — but never so far that the box goes. */
  const box = document.querySelector("#verdict .retry");
  if (box && inputs[0] && box.scrollIntoView) {
    box.scrollIntoView({ block: "nearest" });
    const r = inputs[0].getBoundingClientRect();
    if (r.top < 0) inputs[0].scrollIntoView({ block: "start" });
  }
  return true;
}

/**
 * End a question that had a second try. `j` is the second try's judgement
 * (`judgeRetry`), or null when the pupil asked to see the answer. `draw`
 * puts the answer on the screen; the lines `app.finish` added under the
 * miss — the error pattern, the lesson — are kept under it.
 */
function endRetry(app, t, j, draw) {
  if (!t.retrying) return;
  const kept = [...document.querySelectorAll("#verdict .diagline, #verdict .lessonhint")]
    .map((el) => el.outerHTML).join("");
  t.retrying = null;
  if (j) settle(app.S, app.sess, t, j);
  const rv = $("reveal");
  if (rv) rv.remove();
  document.querySelectorAll("#task [aria-describedby='retrynote']")
    .forEach((el) => el.removeAttribute("aria-describedby"));
  draw();
  const v = document.querySelector("#verdict .verdict");
  if (v && kept) {
    const tail = v.querySelector(":scope > .streakline:last-child");
    tail ? tail.insertAdjacentHTML("beforebegin", kept) : v.insertAdjacentHTML("beforeend", kept);
  }
  app.save();
  app.refresh();
  if (app.armNext) app.armNext();
}

/* The first judgement or the second try's, for the same box: `t.retrying`
   says which. */
export const judgeTry = (app, t, response) =>
  t.retrying ? judgeRetry(t, response, t.retrying.first, app) : judge(t, response, app);

/**
 * Where a judged answer goes: the end of a second try, a second try
 * offered, or the end of the question. Returns nothing; the caller stops.
 * @param {any} app @param {any} t  the question @param {any} j  its judgement
 * @param {() => void} draw  the renderer's verdict for this answer
 * @param {?object} [retry]  for a box that allows a second try: what
 *        `offerRetry` needs besides `reveal` (which is `draw`)
 */
export function answer(app, t, j, draw, retry = null) {
  if (t.retrying) return endRetry(app, t, j, draw);
  if (retry && offerRetry(app, t, j, { reveal: draw, ...retry })) return;
  conclude(app, t, j, draw);
}

/* `conclude`, `offerRetry` and `endRetry` stay inside: a renderer reaches
   them only through `answer`, so none can skip the end of a second try. */
export { say, SAME_AGAIN };
