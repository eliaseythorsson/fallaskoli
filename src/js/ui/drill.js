/* The rescue drill's strip on the blackboard: the offer, the drill in
   progress, and the result. One element, `#drillbar`, above the question; it
   is empty when there is nothing to say. Rules and numbers live in
   core/wordhealth.js; this file only draws them. */

import { eventOK } from "./feature-gate.js";
import { DRILL, recentOf } from "../core/wordhealth.js";
import { $, esc } from "./dom.js";
import { pct } from "../core/html.js";
import { answersText, wordRecord } from "../core/wordknowledge.js";


function dots(marks) {
  const cells = [];
  for (let i = 0; i < DRILL.max; i++) {
    const m = marks[i];
    const cls = m === 1 ? "ok" : m === 0 ? "no" : i < DRILL.min ? "due" : "opt";
    cells.push(`<i class="${cls}" title="${i + 1}"></i>`);
  }
  return `<span class="drilldots" aria-hidden="true">${cells.join("")}</span>`;
}

/** #150: how many words of the offer after Endalaus lota get a button. */
export const RESCUE_SHOWN = 3;

/** "og 2 til viðbótar" — the words of that offer past RESCUE_SHOWN. @param {number} k */
const moreText = (k) => `og ${k} til viðbótar`;

/**
 * #150: the strip offering the rescue drill on several words at once, after
 * Endalaus lota: the first RESCUE_SHOWN by name, each with its button, and
 * how many more there are.
 * @param {{key: string, lemma: string}[]} words
 */
export function rescueListHTML(words) {
  const shown = words.slice(0, RESCUE_SHOWN);
  const more = words.length - shown.length;
  return `<div class="drillstrip offer rescuelist" data-guide="practice.rescue" role="status"><span class="drillico">⚠️</span>
      <div class="drilltext"><b>Þessi orð eru í hættu: ${shown.map((w) => `<em>${esc(w.lemma)}</em>`).join(", ")}${
        more ? ` ${moreText(more)}` : ""}</b>
        <span class="drillneed">Björgunaræfing: ${DRILL.min}–${DRILL.max} spurningar um eitt orð.
          Veldu orð og bjargaðu því — það gefur XP, merki og stig í <b>Orðaforða</b>.</span></div>
      ${shown.map((w, i) => `<button type="button" class="${i ? "ghost" : "go"}" data-rescue="${esc(w.key)}">Bjarga orðinu <em>${esc(w.lemma)}</em></button>`).join("")}
      <button type="button" class="ghost" id="drillno">Ekki núna</button></div>`;
}

export function renderDrillBar(app) {
  const el = $("drillbar");
  if (!el) return;
  const d = app.drill;

  if (d) {
    const left = Math.max(0, DRILL.min - d.n);
    const need = d.n >= DRILL.min
      ? `Orðinu er bjargað ef meira en helmingur svaranna er réttur — í síðasta lagi eftir ${DRILL.max} spurningar.`
      : `${left} ${left === 1 ? "spurning" : "spurningar"} í viðbót að minnsta kosti. Orðinu er bjargað ef meira en helmingur svaranna er réttur.`;
    el.innerHTML = `<div class="drillstrip active" role="status">
      <span class="drillico">🛟</span>
      <div class="drilltext"><b>Björgun: <em>${esc(d.entry.o)}</em></b>
        <span class="drillnums">${d.n ? `${d.c} rétt af ${d.n} (${pct(d.c / d.n)}%)` : "Fyrsta spurningin"}</span>
        ${dots(d.marks)}
        <span class="drillneed">${need}</span></div>
      <button type="button" class="ghost" id="drillstop">Hætta</button></div>`;
    $("drillstop").onclick = () => app.stopDrill();
    return;
  }

  if (app.drillDone) {
    const r = app.drillDone;
    el.innerHTML = r.passed
      ? `<div class="drillstrip win" role="status"><span class="drillico">🛟</span>
          <div class="drilltext"><b>Orðinu <em>${esc(r.lemma)}</em> bjargað!</b>
          <span class="drillnums">${r.c} rétt af ${r.n} · +${r.xp} XP${r.firstForWord ? "" : " (bjargað áður — hálf umbun)"}</span>
          <span class="drillneed">Það telur aftur í <b>Orðaforða</b> á stigatöflunni. Haltu því við og það gefur meira.</span></div>
          <button type="button" class="ghost" id="drillclose">Loka</button></div>`
      : `<div class="drillstrip endure" role="status"><span class="drillico">🪨</span>
          <div class="drilltext"><b>Seigla — ${r.n} spurningar um <em>${esc(r.lemma)}</em></b>
          <span class="drillnums">${r.c} rétt af ${r.n} · +${r.xp} XP fyrir að gefast ekki upp</span>
          <span class="drillneed">Orðið er enn erfitt. Reyndu aftur á morgun — það verður léttara.</span></div>
          <button type="button" class="ghost" id="drillclose">Loka</button></div>`;
    $("drillclose").onclick = () => { app.drillDone = null; renderDrillBar(app); };
    return;
  }

  /* Námsleiðin: the offer of a rescue drill comes with its explanation
     (ui/feature-gate.js); the word stays offered underneath. */
  if (app.drillOffer && !eventOK(app, "rescue.offered")) { el.innerHTML = ""; return; }

  /* #150: after Endalaus lota, the words that were hard in it — one strip,
     a button for each of the first RESCUE_SHOWN, and one "Ekki núna" for
     them all. The rest come back when a drill on one of these ends. */
  if (app.drillOffer && app.drillOffer.words && app.drillOffer.words.length > 1) {
    el.innerHTML = rescueListHTML(app.drillOffer.words);
    el.querySelectorAll("[data-rescue]").forEach((b) => {
      b.onclick = () => app.startDrill(/** @type {HTMLElement} */ (b).dataset.rescue);
    });
    $("drillno").onclick = () => { app.drillOffer = null; renderDrillBar(app); };
    return;
  }

  if (app.drillOffer) {
    const o = app.drillOffer;
    const rec = wordRecord(app.S, o.key);
    const r = recentOf(rec);
    el.innerHTML = `<div class="drillstrip offer" data-guide="practice.rescue" role="status"><span class="drillico">⚠️</span>
      <div class="drilltext"><b><em>${esc(o.lemma)}</em> er orð í hættu</b>
        <span class="drillnums">${answersText(r.seen)}, ${pct(r.acc)}% rétt nýlega</span>
        <span class="drillneed">Björgunaræfing: ${DRILL.min}–${DRILL.max} spurningar um þetta eina orð.
          Bjargaðu því og fáðu XP, merki og stig í <b>Orðaforða</b>.</span></div>
      <button type="button" class="go" id="drillgo">Bjarga orðinu</button>
      <button type="button" class="ghost" id="drillno">Ekki núna</button></div>`;
    $("drillgo").onclick = () => app.startDrill(o.key);
    $("drillno").onclick = () => { app.drillOffer = null; renderDrillBar(app); };
    return;
  }

  el.innerHTML = "";
}
